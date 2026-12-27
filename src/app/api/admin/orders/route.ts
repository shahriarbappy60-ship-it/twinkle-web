import { requireAdmin } from "@/lib/auth";
import {
  ORDER_STATUS_VALUES,
  type GiftRibbon,
  type OrderStatus,
  type PaymentStatus,
  type ReturnStatus,
} from "@/lib/cms-validation";
import {
  buildSafeSqlLikePattern,
  getDB,
  jsonError,
  type AdminOrderDTO,
  type AdminOrderItemDTO,
} from "@/lib/db";

interface AdminOrderRow {
  id: number;
  order_no: string;
  invoice_no: string | null;
  access_token: string | null;
  status: OrderStatus;
  payment_status: PaymentStatus;
  return_status: ReturnStatus;
  restocked: number;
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
  admin_note: string;
  created_at: string;
  updated_at: string;
}

const VALID_ORDER_STATUSES = new Set<string>(ORDER_STATUS_VALUES);

export async function GET(req: Request) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const db = await getDB();
    const url = new URL(req.url);
    const status = url.searchParams.get("status")?.trim() || "all";
    if (status !== "all" && !VALID_ORDER_STATUSES.has(status)) {
      return jsonError("Invalid order status filter", 400);
    }

    const q = url.searchParams.get("q")?.trim().toLowerCase() || "";
    const rawLimitStr = url.searchParams.get("limit")?.trim() ?? "";
    const parsedLimit = rawLimitStr === "" ? 100 : Number(rawLimitStr);
    const limit =
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(Math.trunc(parsedLimit), 200)
        : 100;
    const rawOffsetStr = url.searchParams.get("offset")?.trim() ?? "";
    const parsedOffset = rawOffsetStr === "" ? 0 : Number(rawOffsetStr);
    const offset = Number.isFinite(parsedOffset) ? Math.max(Math.trunc(parsedOffset), 0) : 0;

    const where: string[] = [];
    const binds: string[] = [];

    if (status !== "all") {
      where.push("status = ?");
      binds.push(status);
    }
    if (q) {
      where.push(
        "(LOWER(order_no) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(invoice_no, '')) LIKE ? ESCAPE '\\' OR LOWER(customer_name) LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\')"
      );
      const like = buildSafeSqlLikePattern(q);
      binds.push(like, like, like, like);
    }

    const whereSql = where.length ? ` WHERE ${where.join(" AND ")}` : "";
    const [{ results: orderRows }, countRow, { results: statusRows }] = await Promise.all([
      db
        .prepare(`SELECT * FROM orders${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
        .bind(...binds, limit, offset)
        .all<AdminOrderRow>(),
      db
        .prepare(`SELECT COUNT(*) AS total FROM orders${whereSql}`)
        .bind(...binds)
        .first<{ total: number }>(),
      db
        .prepare("SELECT status, COUNT(*) AS cnt FROM orders GROUP BY status")
        .all<{ status: OrderStatus; cnt: number }>(),
    ]);

    const statusCounts: Record<string, number> = {
      all: 0,
      pending: 0,
      confirmed: 0,
      packed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const row of statusRows ?? []) {
      const cnt = Number(row.cnt ?? 0);
      statusCounts[row.status] = cnt;
      statusCounts.all += cnt;
    }

    const orders = orderRows ?? [];
    const totalCount = Number(countRow?.total ?? orders.length);

    if (orders.length === 0) {
      return Response.json(
        { orders: [], total: totalCount, limit, offset, hasMore: false, statusCounts },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const orderIds = orders.map((o) => o.id);
    const itemsByOrder = new Map<number, AdminOrderItemDTO[]>();
    const eventsByOrder = new Map<number, { status: string; note: string; at: string }[]>();

    // Chunk IN (...) safely below Cloudflare D1's 100-bound-parameter limit
    const CHUNK = 80;
    for (let i = 0; i < orderIds.length; i += CHUNK) {
      const chunk = orderIds.slice(i, i + CHUNK);
      const placeholders = chunk.map(() => "?").join(",");
      const [{ results: itemRows }, { results: eventRows }] = await Promise.all([
        db
          .prepare(
            `SELECT order_id, product_id, variant_id, product_name, size, qty, unit_price, unit_cost, is_gift
             FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`
          )
          .bind(...chunk)
          .all<{
            order_id: number;
            product_id: number | null;
            variant_id: number | null;
            product_name: string;
            size: string;
            qty: number;
            unit_price: number;
            unit_cost: number;
            is_gift: number;
          }>(),
        db
          .prepare(
            `SELECT order_id, status, note, created_at
             FROM order_events WHERE order_id IN (${placeholders}) ORDER BY created_at ASC, id ASC`
          )
          .bind(...chunk)
          .all<{ order_id: number; status: string; note: string; created_at: string }>(),
      ]);

      for (const it of itemRows ?? []) {
        const list = itemsByOrder.get(it.order_id) ?? [];
        list.push({
          productId: it.product_id,
          variantId: it.variant_id,
          name: it.product_name,
          size: it.size,
          qty: it.qty,
          price: it.unit_price,
          unitCost: it.unit_cost ?? 0,
          isGift: it.is_gift === 1,
        });
        itemsByOrder.set(it.order_id, list);
      }

      for (const ev of eventRows ?? []) {
        const list = eventsByOrder.get(ev.order_id) ?? [];
        list.push({ status: ev.status, note: ev.note, at: ev.created_at });
        eventsByOrder.set(ev.order_id, list);
      }
    }

    const dtos: AdminOrderDTO[] = orders.map((o) => ({
      id: o.id,
      orderNo: o.order_no,
      invoiceNo: o.invoice_no ?? "",
      accessToken: o.access_token ?? "",
      status: o.status,
      paymentStatus: o.payment_status,
      returnStatus: o.return_status,
      restocked: o.restocked === 1,
      name: o.customer_name,
      phone: o.phone,
      addr: o.address,
      area: o.area,
      pay: o.payment_method,
      sub: o.subtotal,
      delivery: o.delivery_fee,
      total: o.total,
      giftRibbon: o.gift_ribbon ?? "",
      giftNote: o.gift_note,
      adminNote: o.admin_note,
      createdAt: o.created_at,
      updatedAt: o.updated_at,
      items: itemsByOrder.get(o.id) ?? [],
      events: eventsByOrder.get(o.id) ?? [],
    }));

    return Response.json(
      {
        orders: dtos,
        total: totalCount,
        limit,
        offset,
        hasMore: offset + dtos.length < totalCount,
        statusCounts,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/orders failed:", err);
    return jsonError("Could not load orders", 500);
  }
}
