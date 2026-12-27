import {
  createOrderSchema,
  type GiftRibbon,
  type OrderStatus,
  type PaymentStatus,
  type ReturnStatus,
} from "@/lib/cms-validation";
import {
  getDB,
  getStoreSettings,
  jsonError,
  type PublicOrderDTO,
  type PublicProductRow,
  type PublicVariantRow,
} from "@/lib/db";
import { maskAddress, maskBDPhone } from "@/lib/privacy";
import {
  checkAndConsumeRateLimit,
  getTrustedClientIp,
  hashIdentifier,
  rateLimitErrorResponse,
} from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";

const ORDER_IP_LIMIT = 30;
const ORDER_IP_WINDOW_MS = 10 * 60 * 1000;
const ORDER_PHONE_HOURLY_LIMIT = 5;
const ORDER_PHONE_WINDOW_MS = 60 * 60 * 1000;

function generateOrderNo(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const digits = 100000 + (arr[0] % 900000);
  return String(digits);
}

function generateAccessToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

interface ExistingOrderRow {
  id: number;
  order_no: string;
  invoice_no: string | null;
  access_token: string | null;
  status: OrderStatus;
  payment_status: PaymentStatus;
  return_status: ReturnStatus;
  customer_name: string;
  phone: string;
  address: string;
  area: "in" | "out";
  payment_method: string;
  subtotal: number;
  delivery_fee: number;
  total: number;
  gift_ribbon: GiftRibbon;
  gift_note: string;
  created_at: string;
}

async function loadPublicOrderByIdempotencyKey(
  db: D1Database,
  idempotencyKey: string
): Promise<PublicOrderDTO | null> {
  const row = await db
    .prepare(
      `SELECT id, order_no, invoice_no, access_token, status, payment_status, return_status,
              customer_name, phone, address, area, payment_method, subtotal, delivery_fee, total, gift_ribbon, gift_note, created_at
       FROM orders WHERE idempotency_key = ? LIMIT 1`
    )
    .bind(idempotencyKey)
    .first<ExistingOrderRow>();

  if (!row) return null;

  const { results: items } = await db
    .prepare("SELECT product_id, product_name, size, qty, unit_price, is_gift FROM order_items WHERE order_id = ? ORDER BY id ASC")
    .bind(row.id)
    .all<{ product_id: number | null; product_name: string; size: string; qty: number; unit_price: number; is_gift: number }>();

  return {
    no: row.order_no,
    invoiceNo: row.invoice_no ?? undefined,
    accessToken: row.access_token ?? undefined,
    status: row.status,
    paymentStatus: row.payment_status,
    returnStatus: row.return_status,
    name: row.customer_name,
    phone: maskBDPhone(row.phone),
    addr: maskAddress(row.address),
    area: row.area,
    pay: row.payment_method,
    sub: row.subtotal,
    delivery: row.delivery_fee,
    total: row.total,
    giftRibbon: row.gift_ribbon ?? "",
    giftNote: row.gift_note,
    date: new Date(row.created_at).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    items: (items ?? []).map((it) => ({
      id: it.product_id ?? 0,
      name: it.product_name,
      size: it.size,
      qty: it.qty,
      price: it.unit_price,
      isGift: it.is_gift === 1,
    })),
  };
}

export async function POST(req: Request) {
  let db: D1Database | null = null;
  let idempotencyKey: string | undefined;

  try {
    db = await getDB();

    // 1. Per-IP rate limit (30 requests / 10 min using CF-Connecting-IP only)
    const clientIp = getTrustedClientIp(req);
    const ipHash = await hashIdentifier(clientIp);
    const ipRl = await checkAndConsumeRateLimit(db, {
      key: `order-ip:${ipHash}`,
      limit: ORDER_IP_LIMIT,
      windowMs: ORDER_IP_WINDOW_MS,
    });
    if (!ipRl.allowed) {
      return rateLimitErrorResponse(
        "Too many order requests from this connection. Please wait and try again.",
        ipRl.retryAfterSeconds
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid checkout details",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const input = parsed.data;
    idempotencyKey = input.idempotencyKey;

    // 2. Cloudflare Turnstile human verification (fail closed)
    const turnstileRes = await verifyTurnstileToken({
      token: input.turnstileToken,
      expectedAction: "checkout",
      remoteIp: clientIp,
    });
    if (!turnstileRes.ok) {
      return jsonError(turnstileRes.error || "Verification failed", turnstileRes.status);
    }

    if (idempotencyKey) {
      const existing = await loadPublicOrderByIdempotencyKey(db, idempotencyKey);
      if (existing) {
        return Response.json(
          { order: existing, deduplicated: true },
          { status: 200, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    // 3. Per-phone limit: max 5 successful orders per hour per mobile number
    const oneHourAgoIso = new Date(Date.now() - ORDER_PHONE_WINDOW_MS).toISOString();
    const phoneStats = await db
      .prepare(
        "SELECT COUNT(*) AS cnt, MIN(created_at) AS oldest FROM orders WHERE phone = ? AND created_at >= ?"
      )
      .bind(input.phone, oneHourAgoIso)
      .first<{ cnt: number; oldest: string | null }>();
    if ((phoneStats?.cnt ?? 0) >= ORDER_PHONE_HOURLY_LIMIT) {
      const oldestMs = phoneStats?.oldest ? Date.parse(phoneStats.oldest) : Date.now();
      const retryAfter = Math.max(
        1,
        Math.ceil((oldestMs + ORDER_PHONE_WINDOW_MS - Date.now()) / 1000)
      );
      return rateLimitErrorResponse(
        "Hourly order limit reached for this mobile number. Please wait before placing another order.",
        retryAfter
      );
    }

    const productIds = Array.from(new Set(input.items.map((it) => it.productId)));
    const placeholders = productIds.map(() => "?").join(",");

    const [{ results: productRows }, { results: variantRows }, settings] = await Promise.all([
      db
        .prepare(`SELECT id, name, price, active FROM products WHERE id IN (${placeholders})`)
        .bind(...productIds)
        .all<Pick<PublicProductRow, "id" | "name" | "price"> & { active: number }>(),
      db
        .prepare(`SELECT id, product_id, size, stock FROM product_variants WHERE product_id IN (${placeholders})`)
        .bind(...productIds)
        .all<PublicVariantRow>(),
      getStoreSettings(db),
    ]);

    const productMap = new Map<number, { id: number; name: string; price: number; active: number }>();
    for (const row of productRows ?? []) {
      productMap.set(row.id, row);
    }

    const variantsByProduct = new Map<number, PublicVariantRow[]>();
    for (const v of variantRows ?? []) {
      const list = variantsByProduct.get(v.product_id) ?? [];
      list.push(v);
      variantsByProduct.set(v.product_id, list);
    }

    let subtotal = 0;
    const qtyByVariant = new Map<number, { productId: number; productName: string; size: string; stock: number; qty: number }>();
    const resolvedItems: {
      productId: number;
      variantId: number;
      name: string;
      size: string;
      qty: number;
      unitPrice: number;
      isGift: boolean;
    }[] = [];

    for (const item of input.items) {
      const p = productMap.get(item.productId);
      if (!p || p.active !== 1) {
        return jsonError("One or more items are no longer available.", 409);
      }

      const pVariants = variantsByProduct.get(item.productId) ?? [];
      const reqSize = item.size.trim();
      const matched =
        pVariants.find((v) => v.size === reqSize) ??
        (reqSize === "" && pVariants.length === 1 && pVariants[0].size === "" ? pVariants[0] : undefined);

      if (!matched) {
        return jsonError(
          reqSize
            ? `Selected size "${reqSize}" is unavailable for ${p.name}.`
            : `Please select a size for ${p.name}.`,
          409
        );
      }

      const prev = qtyByVariant.get(matched.id);
      const nextQty = (prev?.qty ?? 0) + item.qty;
      qtyByVariant.set(matched.id, {
        productId: p.id,
        productName: p.name,
        size: matched.size,
        stock: matched.stock,
        qty: nextQty,
      });

      subtotal += p.price * item.qty;
      resolvedItems.push({
        productId: p.id,
        variantId: matched.id,
        name: p.name,
        size: matched.size,
        qty: item.qty,
        unitPrice: p.price,
        isGift: Boolean(item.isGift),
      });
    }

    for (const vInfo of qtyByVariant.values()) {
      if (vInfo.stock < vInfo.qty) {
        const label = vInfo.size ? `${vInfo.productName} (${vInfo.size})` : vInfo.productName;
        return jsonError(
          vInfo.stock === 0
            ? `${label} is currently out of stock.`
            : `Only ${vInfo.stock} left for ${label}.`,
          409
        );
      }
    }

    const deliveryFee =
      subtotal >= settings.free_delivery_min
        ? 0
        : input.area === "in"
          ? settings.delivery_fee_in
          : settings.delivery_fee_out;
    const total = subtotal + deliveryFee;

    let orderNo = generateOrderNo();
    for (let attempt = 0; attempt < 6; attempt++) {
      const existing = await db
        .prepare("SELECT id FROM orders WHERE order_no = ? LIMIT 1")
        .bind(orderNo)
        .first<{ id: number }>();
      if (!existing) break;
      orderNo = generateOrderNo();
    }
    const accessToken = generateAccessToken();

    // Single atomic D1 batch:
    // 1. Insert order
    // 2. Decrement per-variant stock (CHECK stock >= 0 rolls back entire batch on shortage)
    // 3. Insert order_items via NOT NULL subqueries verifying product active=1, variant exists, and price unchanged
    // 4. Sync cached products.stock = SUM(product_variants.stock)
    // 5. Insert initial order_events row
    const statements: D1PreparedStatement[] = [];

    const hasGiftItems = resolvedItems.some((it) => it.isGift);
    const effectiveGiftRibbon: GiftRibbon = hasGiftItems ? input.giftRibbon : "";

    // Increment invoice sequence counter atomically inside the same D1 batch transaction
    statements.push(
      db.prepare(
        `UPDATE invoice_counters
         SET last_value = last_value + 1,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE name = 'invoice'`
      )
    );

    statements.push(
      db
        .prepare(
          `INSERT INTO orders (
             order_no, invoice_no, access_token, idempotency_key, status, payment_status, return_status, restocked,
             customer_name, phone, address, area, payment_method, subtotal, delivery_fee, total, gift_ribbon, gift_note
           ) VALUES (
             ?,
             (SELECT 'TW-INV-' || printf('%06d', last_value) FROM invoice_counters WHERE name = 'invoice'),
             ?, ?, 'pending', 'unpaid', 'none', 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
           )`
        )
        .bind(
          orderNo,
          accessToken,
          idempotencyKey ?? null,
          input.name,
          input.phone,
          input.addr,
          input.area,
          input.pay,
          subtotal,
          deliveryFee,
          total,
          effectiveGiftRibbon,
          input.giftNote
        )
    );

    for (const [variantId, vInfo] of qtyByVariant.entries()) {
      statements.push(
        db
          .prepare(
            "UPDATE product_variants SET stock = stock - ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND product_id = ?"
          )
          .bind(vInfo.qty, variantId, vInfo.productId)
      );
    }

    for (const it of resolvedItems) {
      statements.push(
        db
          .prepare(
            `INSERT INTO order_items (
               order_id, product_id, variant_id, product_name, size, qty, unit_price, unit_cost, is_gift
             ) VALUES (
               (SELECT id FROM orders WHERE order_no = ?),
               ?,
               (SELECT pv.id FROM product_variants pv
                  JOIN products p ON p.id = pv.product_id
                 WHERE pv.id = ? AND pv.product_id = ? AND p.active = 1),
               (SELECT p.name FROM products p
                  JOIN product_variants pv ON pv.product_id = p.id
                 WHERE pv.id = ? AND pv.product_id = ? AND p.active = 1 AND p.price = ?),
               (SELECT pv.size FROM product_variants pv
                 WHERE pv.id = ? AND pv.product_id = ?),
               ?,
               (SELECT p.price FROM products p
                  JOIN product_variants pv ON pv.product_id = p.id
                 WHERE pv.id = ? AND pv.product_id = ? AND p.active = 1 AND p.price = ?),
               (SELECT p.cost_price FROM products p
                  JOIN product_variants pv ON pv.product_id = p.id
                 WHERE pv.id = ? AND pv.product_id = ? AND p.active = 1),
               ?
             )`
          )
          .bind(
            orderNo,
            it.productId,
            it.variantId,
            it.productId,
            it.variantId,
            it.productId,
            it.unitPrice,
            it.variantId,
            it.productId,
            it.qty,
            it.variantId,
            it.productId,
            it.unitPrice,
            it.variantId,
            it.productId,
            it.isGift ? 1 : 0
          )
      );
    }

    for (const pid of productIds) {
      statements.push(
        db
          .prepare(
            `UPDATE products
             SET stock = COALESCE((SELECT SUM(pv.stock) FROM product_variants pv WHERE pv.product_id = products.id), 0),
                 updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE id = ?`
          )
          .bind(pid)
      );
    }

    statements.push(
      db
        .prepare(
          "INSERT INTO order_events (order_id, status, note) VALUES ((SELECT id FROM orders WHERE order_no = ?), 'pending', 'Order placed')"
        )
        .bind(orderNo)
    );

    await db.batch(statements);

    const assignedInvoice = await db
      .prepare("SELECT invoice_no FROM orders WHERE order_no = ? LIMIT 1")
      .bind(orderNo)
      .first<{ invoice_no: string | null }>();

    const createdDate = new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    const publicOrder: PublicOrderDTO = {
      no: orderNo,
      invoiceNo: assignedInvoice?.invoice_no ?? undefined,
      accessToken,
      status: "pending",
      paymentStatus: "unpaid",
      returnStatus: "none",
      name: input.name,
      phone: maskBDPhone(input.phone),
      addr: maskAddress(input.addr),
      area: input.area,
      pay: input.pay,
      sub: subtotal,
      delivery: deliveryFee,
      total,
      giftRibbon: effectiveGiftRibbon,
      giftNote: input.giftNote,
      date: createdDate,
      items: resolvedItems.map((it) => ({
        id: it.productId,
        name: it.name,
        size: it.size,
        qty: it.qty,
        price: it.unitPrice,
        isGift: it.isGift,
      })),
    };

    return Response.json(
      { order: publicOrder },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();
    if (db && idempotencyKey && lower.includes("unique") && lower.includes("idempotency")) {
      const existing = await loadPublicOrderByIdempotencyKey(db, idempotencyKey).catch(() => null);
      if (existing) {
        return Response.json(
          { order: existing, deduplicated: true },
          { status: 200, headers: { "Cache-Control": "no-store" } }
        );
      }
    }
    if (lower.includes("constraint")) {
      return jsonError("Stock or item availability changed during checkout. Please review your bag.", 409);
    }
    console.error("POST /api/orders failed:", err);
    return jsonError("Could not place order", 500);
  }
}
