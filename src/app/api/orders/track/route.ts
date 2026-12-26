import { trackSchema } from "@/lib/validation";
import { getDB, jsonError } from "@/lib/db";

interface OrderRow {
  id: number;
  order_no: string;
  status: string;
  customer_name: string;
  phone: string;
  area: "in" | "out";
  payment_method: string;
  subtotal: number;
  delivery_fee: number;
  total: number;
  gift_note: string;
  created_at: string;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const parsed = trackSchema.safeParse({
      orderNo: url.searchParams.get("no") ?? "",
      phone: url.searchParams.get("phone") ?? "",
    });
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Check both fields", 400);
    }

    const db = await getDB();
    const order = await db
      .prepare(
        `SELECT id, order_no, status, customer_name, phone, area, payment_method, subtotal, delivery_fee, total, gift_note, created_at
         FROM orders WHERE order_no = ? AND phone = ? LIMIT 1`
      )
      .bind(parsed.data.orderNo, parsed.data.phone)
      .first<OrderRow>();

    if (!order) {
      return jsonError("No order matches those details", 404);
    }

    const [{ results: items }, { results: events }] = await Promise.all([
      db
        .prepare("SELECT product_id, product_name, size, qty, unit_price FROM order_items WHERE order_id = ?")
        .bind(order.id)
        .all<{ product_id: number | null; product_name: string; size: string; qty: number; unit_price: number }>(),
      db
        .prepare("SELECT status, note, created_at FROM order_events WHERE order_id = ? ORDER BY created_at ASC, id ASC")
        .bind(order.id)
        .all<{ status: string; note: string; created_at: string }>(),
    ]);

    return Response.json(
      {
        order: {
          no: order.order_no,
          status: order.status,
          name: order.customer_name,
          phone: order.phone,
          area: order.area,
          pay: order.payment_method,
          sub: order.subtotal,
          delivery: order.delivery_fee,
          total: order.total,
          giftNote: order.gift_note,
          date: new Date(order.created_at).toLocaleDateString("en-GB", {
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
          })),
          events: (events ?? []).map((ev) => ({
            status: ev.status,
            note: ev.note,
            at: ev.created_at,
          })),
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/orders/track failed:", err);
    return jsonError("Could not look up order", 500);
  }
}
