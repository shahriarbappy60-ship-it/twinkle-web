import { requireAdmin } from "@/lib/auth";
import type { GiftRibbon, OrderStatus, PaymentStatus, ReturnStatus } from "@/lib/cms-validation";
import { getDB, jsonError, type AdminOrderDTO, type AdminOrderItemDTO } from "@/lib/db";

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

export async function GET(req: Request) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const db = await getDB();
    const url = new URL(req.url);
    const status = url.searchParams.get("status")?.trim() || "all";
    const q = url.searchParams.get("q")?.trim().toLowerCase() || "";
    const rawLimit = Number(url.searchParams.get("limit") ?? "100");
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 200) : 100;
    const rawOffset = Number(url.searchParams.get("offset") ?? "0");
    const offset = Number.isFinite(rawOffset) ? Math.max(Math.trunc(rawOffset), 0) : 0;

    const where: string[] = [];
    const binds: string[] = [];

    if (status && status !== "all") {
      where.push("status = ?");
      binds.push(status);
    }
    if (q) {
      where.push(
        "(LOWER(order_no) LIKE ? OR LOWER(COALESCE(invoice_no, '')) LIKE ? OR LOWER(customer_name) LIKE ? OR phone LIKE ?)"
      );
      const like = `%${q}%`;
      binds.push(like, like, like, like);
    }

    const whereSql = where.length ? ` WHERE ${where.join(" AND ")}` : "";
    const [{ results: orderRows }, countRow] = await Promise.all([
      db
        .prepare(`SELECT * FROM orders${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
        .bind(...binds, limit, offset)
        .all<AdminOrderRow>(),
      db
        .prepare(`SELECT COUNT(*) AS total FROM orders${whereSql}`)
        .bind(...binds)
        .first<{ total: number }>(),
    ]);
    const orders = orderRows ?? [];
    const totalCount = Number(countRow?.total ?? orders.length);

    if (orders.length === 0) {
      return Response.json(
        { orders: [], total: totalCount, limit, offset, hasMore: false },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const orderIds = orders.map((o) => o.id);
    const placeholders = orderIds.map(() => "?").join(",");
    const [{ results: itemRows }, { results: eventRows }] = await Promise.all([
      db
        .prepare(
          `SELECT order_id, product_id, variant_id, product_name, size, qty, unit_price, unit_cost, is_gift
           FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`
        )
        .bind(...orderIds)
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
        .bind(...orderIds)
        .all<{ order_id: number; status: string; note: string; created_at: string }>(),
    ]);

    const itemsByOrder = new Map<number, AdminOrderItemDTO[]>();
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

    const eventsByOrder = new Map<number, { status: string; note: string; at: string }[]>();
    for (const ev of eventRows ?? []) {
      const list = eventsByOrder.get(ev.order_id) ?? [];
      list.push({ status: ev.status, note: ev.note, at: ev.created_at });
      eventsByOrder.set(ev.order_id, list);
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
      { orders: dtos, total: totalCount, limit, offset, hasMore: offset + dtos.length < totalCount },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/orders failed:", err);
    return jsonError("Could not load orders", 500);
  }
}
