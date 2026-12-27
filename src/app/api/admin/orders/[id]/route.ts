import { requireAdmin } from "@/lib/auth";
import {
  canTransitionOrderStatus,
  canTransitionReturnStatus,
  orderPatchSchema,
  type OrderStatus,
  type PaymentStatus,
  type ReturnStatus,
} from "@/lib/cms-validation";
import { getDB, jsonError } from "@/lib/db";

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Order placed",
  confirmed: "Order confirmed",
  packed: "Packed & ready",
  shipped: "Handed to courier",
  delivered: "Delivered",
  cancelled: "Order cancelled (stock restored)",
};

const RETURN_LABELS: Record<ReturnStatus, string> = {
  none: "No return",
  requested: "Return requested",
  received_sellable: "Return received (sellable — stock restored)",
  received_damaged: "Return received (damaged — not restocked)",
  rejected: "Return rejected",
};

interface OrderCurrentRow {
  id: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  return_status: ReturnStatus;
  restocked: number;
  admin_note: string;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return jsonError("Invalid order ID", 400);
    }

    const body = await req.json().catch(() => null);
    const parsed = orderPatchSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid update", 400);
    }

    const db = await getDB();
    const existing = await db
      .prepare(
        "SELECT id, status, payment_status, return_status, restocked, admin_note FROM orders WHERE id = ? LIMIT 1"
      )
      .bind(id)
      .first<OrderCurrentRow>();

    if (!existing) return jsonError("Order not found", 404);

    const data = parsed.data;
    const nextStatus = data.status ?? existing.status;
    const nextPaymentStatus = data.paymentStatus ?? existing.payment_status;
    const nextReturnStatus = data.returnStatus ?? existing.return_status;
    const nextNote = data.adminNote ?? existing.admin_note;

    if (!canTransitionOrderStatus(existing.status, nextStatus)) {
      return jsonError(
        `Cannot move order from "${existing.status}" to "${nextStatus}".`,
        409
      );
    }

    if (
      data.returnStatus !== undefined &&
      !canTransitionReturnStatus(nextStatus, existing.return_status, nextReturnStatus)
    ) {
      return jsonError(
        nextStatus !== "shipped" && nextStatus !== "delivered"
          ? `Returns apply only to shipped or delivered orders (current: "${nextStatus}").`
          : `Cannot move return status from "${existing.return_status}" to "${nextReturnStatus}".`,
        409
      );
    }

    const isCancelling = existing.status !== "cancelled" && nextStatus === "cancelled";
    const isRestockingSellableReturn =
      existing.return_status !== "received_sellable" &&
      nextReturnStatus === "received_sellable";

    const statusChanged = nextStatus !== existing.status;
    const returnChanged = nextReturnStatus !== existing.return_status;
    const paymentChanged = nextPaymentStatus !== existing.payment_status;

    const eventParts: string[] = [];
    if (statusChanged) eventParts.push(STATUS_LABELS[nextStatus]);
    if (returnChanged) eventParts.push(RETURN_LABELS[nextReturnStatus]);
    if (paymentChanged) eventParts.push(`Payment marked ${nextPaymentStatus}`);
    const defaultEventNote = eventParts.join(" · ");
    const eventNote = data.eventNote?.trim() || defaultEventNote;

    if (isCancelling) {
      // Single atomic batch: restock ONLY if o.restocked = 0 AND pre-shipped status inside SQL
      const statements: D1PreparedStatement[] = [
        db
          .prepare(
            `UPDATE product_variants
             SET
               stock = stock + COALESCE((
                 SELECT SUM(oi.qty)
                 FROM order_items oi
                 JOIN orders o ON o.id = oi.order_id
                 WHERE oi.order_id = ?
                   AND o.restocked = 0
                   AND o.status IN ('pending', 'confirmed', 'packed')
                   AND (
                     oi.variant_id = product_variants.id
                     OR (oi.variant_id IS NULL AND oi.product_id = product_variants.product_id AND oi.size = product_variants.size)
                   )
               ), 0),
               updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE id IN (
               SELECT pv.id
               FROM order_items oi
               JOIN orders o ON o.id = oi.order_id
               JOIN product_variants pv ON (
                 pv.id = oi.variant_id
                 OR (oi.variant_id IS NULL AND pv.product_id = oi.product_id AND pv.size = oi.size)
               )
               WHERE oi.order_id = ?
                 AND o.restocked = 0
                 AND o.status IN ('pending', 'confirmed', 'packed')
             )`
          )
          .bind(id, id),
        db
          .prepare(
            `UPDATE products
             SET
               stock = COALESCE((SELECT SUM(pv.stock) FROM product_variants pv WHERE pv.product_id = products.id), 0),
               updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE id IN (
               SELECT DISTINCT oi.product_id
               FROM order_items oi
               JOIN orders o ON o.id = oi.order_id
               WHERE oi.order_id = ?
                 AND oi.product_id IS NOT NULL
                 AND o.restocked = 0
                 AND o.status IN ('pending', 'confirmed', 'packed')
             )`
          )
          .bind(id),
        db
          .prepare(
            `UPDATE orders
             SET status = 'cancelled',
                 restocked = 1,
                 payment_status = ?,
                 admin_note = ?,
                 updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE id = ?
               AND status = ?
               AND restocked = 0
               AND status IN ('pending', 'confirmed', 'packed')`
          )
          .bind(nextPaymentStatus, nextNote, id, existing.status),
        db
          .prepare(
            `INSERT INTO order_events (order_id, status, note)
             SELECT id, 'cancelled', ?
             FROM orders
             WHERE id = ?
               AND status = 'cancelled'
               AND restocked = 1
               AND NOT EXISTS (
                 SELECT 1 FROM order_events WHERE order_id = orders.id AND status = 'cancelled'
               )`
          )
          .bind(eventNote || STATUS_LABELS.cancelled, id),
      ];

      const results = await db.batch(statements);
      if ((results[2]?.meta?.changes ?? 0) !== 1) {
        return jsonError("Order was already cancelled or modified concurrently.", 409);
      }

      return Response.json(
        {
          ok: true,
          id,
          status: "cancelled",
          paymentStatus: nextPaymentStatus,
          returnStatus: existing.return_status,
          restocked: true,
          adminNote: nextNote,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    if (isRestockingSellableReturn) {
      // Single atomic batch: restock sellable return ONLY if restocked = 0 and shipped/delivered
      const statements: D1PreparedStatement[] = [
        db
          .prepare(
            `UPDATE product_variants
             SET
               stock = stock + COALESCE((
                 SELECT SUM(oi.qty)
                 FROM order_items oi
                 JOIN orders o ON o.id = oi.order_id
                 WHERE oi.order_id = ?
                   AND o.restocked = 0
                   AND o.status IN ('shipped', 'delivered')
                   AND o.return_status IN ('none', 'requested')
                   AND (
                     oi.variant_id = product_variants.id
                     OR (oi.variant_id IS NULL AND oi.product_id = product_variants.product_id AND oi.size = product_variants.size)
                   )
               ), 0),
               updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE id IN (
               SELECT pv.id
               FROM order_items oi
               JOIN orders o ON o.id = oi.order_id
               JOIN product_variants pv ON (
                 pv.id = oi.variant_id
                 OR (oi.variant_id IS NULL AND pv.product_id = oi.product_id AND pv.size = oi.size)
               )
               WHERE oi.order_id = ?
                 AND o.restocked = 0
                 AND o.status IN ('shipped', 'delivered')
                 AND o.return_status IN ('none', 'requested')
             )`
          )
          .bind(id, id),
        db
          .prepare(
            `UPDATE products
             SET
               stock = COALESCE((SELECT SUM(pv.stock) FROM product_variants pv WHERE pv.product_id = products.id), 0),
               updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE id IN (
               SELECT DISTINCT oi.product_id
               FROM order_items oi
               JOIN orders o ON o.id = oi.order_id
               WHERE oi.order_id = ?
                 AND oi.product_id IS NOT NULL
                 AND o.restocked = 0
                 AND o.status IN ('shipped', 'delivered')
                 AND o.return_status IN ('none', 'requested')
             )`
          )
          .bind(id),
        db
          .prepare(
            `UPDATE orders
             SET status = ?,
                 return_status = 'received_sellable',
                 restocked = 1,
                 payment_status = ?,
                 admin_note = ?,
                 updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE id = ?
               AND status = ?
               AND return_status = ?
               AND restocked = 0
               AND status IN ('shipped', 'delivered')`
          )
          .bind(
            nextStatus,
            nextPaymentStatus,
            nextNote,
            id,
            existing.status,
            existing.return_status
          ),
        db
          .prepare(
            `INSERT INTO order_events (order_id, status, note)
             SELECT id, ?, ?
             FROM orders
             WHERE id = ?
               AND return_status = 'received_sellable'
               AND restocked = 1
               AND NOT EXISTS (
                 SELECT 1 FROM order_events WHERE order_id = orders.id AND note = ?
               )`
          )
          .bind(
            nextStatus,
            eventNote || RETURN_LABELS.received_sellable,
            id,
            eventNote || RETURN_LABELS.received_sellable
          ),
      ];

      const results = await db.batch(statements);
      if ((results[2]?.meta?.changes ?? 0) !== 1) {
        return jsonError("Return was already processed or order changed concurrently.", 409);
      }

      return Response.json(
        {
          ok: true,
          id,
          status: nextStatus,
          paymentStatus: nextPaymentStatus,
          returnStatus: "received_sellable",
          restocked: true,
          adminNote: nextNote,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // Standard guarded update (forward status step, damaged/rejected/requested return without restock, paymentStatus, adminNote)
    const statements: D1PreparedStatement[] = [
      db
        .prepare(
          `UPDATE orders
           SET status = ?,
               payment_status = ?,
               return_status = ?,
               admin_note = ?,
               updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE id = ?
             AND status = ?
             AND return_status = ?`
        )
        .bind(
          nextStatus,
          nextPaymentStatus,
          nextReturnStatus,
          nextNote,
          id,
          existing.status,
          existing.return_status
        ),
    ];

    if (eventNote) {
      statements.push(
        db
          .prepare(
            `INSERT INTO order_events (order_id, status, note)
             SELECT id, ?, ?
             FROM orders
             WHERE id = ? AND status = ? AND return_status = ?`
          )
          .bind(nextStatus, eventNote, id, nextStatus, nextReturnStatus)
      );
    }

    const results = await db.batch(statements);
    if ((results[0]?.meta?.changes ?? 0) !== 1) {
      return jsonError("Order changed concurrently. Please refresh.", 409);
    }

    return Response.json(
      {
        ok: true,
        id,
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        returnStatus: nextReturnStatus,
        restocked: existing.restocked === 1,
        adminNote: nextNote,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("PATCH /api/admin/orders/[id] failed:", err);
    return jsonError("Could not update order", 500);
  }
}
