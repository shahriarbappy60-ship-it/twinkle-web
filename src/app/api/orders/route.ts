import { createOrderSchema } from "@/lib/cms-validation";
import { getDB, getStoreSettings, jsonError, type ProductRow } from "@/lib/db";

function generateOrderNo(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const digits = 100000 + (arr[0] % 900000);
  return String(digits);
}

export async function POST(req: Request) {
  try {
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
    const db = await getDB();

    // Consolidate quantities per productId for accurate stock check
    const qtyByProduct = new Map<number, number>();
    for (const item of input.items) {
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.qty);
    }
    const productIds = Array.from(qtyByProduct.keys());
    const placeholders = productIds.map(() => "?").join(",");

    const [{ results: productRows }, settings] = await Promise.all([
      db
        .prepare(`SELECT id, name, price, stock, active FROM products WHERE id IN (${placeholders})`)
        .bind(...productIds)
        .all<Pick<ProductRow, "id" | "name" | "price" | "stock" | "active">>(),
      getStoreSettings(db),
    ]);

    const productMap = new Map<number, Pick<ProductRow, "id" | "name" | "price" | "stock" | "active">>();
    for (const row of productRows ?? []) {
      productMap.set(row.id, row);
    }

    let subtotal = 0;
    const resolvedItems: {
      productId: number;
      name: string;
      size: string;
      qty: number;
      unitPrice: number;
    }[] = [];

    for (const [productId, totalQty] of qtyByProduct.entries()) {
      const p = productMap.get(productId);
      if (!p || p.active !== 1) {
        return jsonError("One or more items are no longer available.", 409);
      }
      if (p.stock < totalQty) {
        return jsonError(
          p.stock === 0
            ? `${p.name} is currently out of stock.`
            : `Only ${p.stock} left for ${p.name}.`,
          409
        );
      }
    }

    for (const item of input.items) {
      const p = productMap.get(item.productId)!;
      subtotal += p.price * item.qty;
      resolvedItems.push({
        productId: p.id,
        name: p.name,
        size: item.size,
        qty: item.qty,
        unitPrice: p.price,
      });
    }

    const deliveryFee =
      subtotal >= settings.free_delivery_min
        ? 0
        : input.area === "in"
          ? settings.delivery_fee_in
          : settings.delivery_fee_out;
    const total = subtotal + deliveryFee;

    let orderNo = generateOrderNo();
    for (let attempt = 0; attempt < 4; attempt++) {
      const existing = await db
        .prepare("SELECT id FROM orders WHERE order_no = ? LIMIT 1")
        .bind(orderNo)
        .first<{ id: number }>();
      if (!existing) break;
      orderNo = generateOrderNo();
    }

    // Conditional stock decrements + order insertion inside one D1 batch
    const statements: D1PreparedStatement[] = [];
    for (const [productId, totalQty] of qtyByProduct.entries()) {
      statements.push(
        db
          .prepare(
            "UPDATE products SET stock = stock - ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND active = 1 AND stock >= ?"
          )
          .bind(totalQty, productId, totalQty)
      );
    }

    statements.push(
      db
        .prepare(
          `INSERT INTO orders (order_no, status, customer_name, phone, address, area, payment_method, subtotal, delivery_fee, total, gift_note)
           VALUES (?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          orderNo,
          input.name,
          input.phone,
          input.addr,
          input.area,
          input.pay,
          subtotal,
          deliveryFee,
          total,
          input.giftNote
        )
    );

    const results = await db.batch(statements);

    // Ensure every stock decrement affected 1 row
    for (let i = 0; i < qtyByProduct.size; i++) {
      if ((results[i]?.meta?.changes ?? 0) !== 1) {
        return jsonError("Stock changed during checkout. Please review your bag.", 409);
      }
    }

    const orderInsertRes = results[qtyByProduct.size];
    const orderId = orderInsertRes?.meta?.last_row_id;
    if (!orderId) {
      return jsonError("Could not save order", 500);
    }

    const detailStatements: D1PreparedStatement[] = resolvedItems.map((it) =>
      db
        .prepare(
          "INSERT INTO order_items (order_id, product_id, product_name, size, qty, unit_price) VALUES (?, ?, ?, ?, ?, ?)"
        )
        .bind(orderId, it.productId, it.name, it.size, it.qty, it.unitPrice)
    );
    detailStatements.push(
      db
        .prepare("INSERT INTO order_events (order_id, status, note) VALUES (?, 'pending', 'Order placed')")
        .bind(orderId)
    );
    await db.batch(detailStatements);

    const createdDate = new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    return Response.json(
      {
        order: {
          no: orderNo,
          status: "pending",
          name: input.name,
          phone: input.phone,
          addr: input.addr,
          area: input.area,
          pay: input.pay,
          sub: subtotal,
          delivery: deliveryFee,
          total,
          giftNote: input.giftNote,
          date: createdDate,
          items: resolvedItems.map((it) => ({
            id: it.productId,
            name: it.name,
            size: it.size,
            qty: it.qty,
            price: it.unitPrice,
          })),
        },
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("POST /api/orders failed:", err);
    return jsonError("Could not place order", 500);
  }
}
