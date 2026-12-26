import { requireAdmin } from "@/lib/auth";
import { orderPatchSchema } from "@/lib/cms-validation";
import { getDB, jsonError } from "@/lib/db";

const STATUS_LABELS: Record<string, string> = {
  pending: "Order placed",
  confirmed: "Order confirmed",
  packed: "Packed & ready",
  shipped: "Handed to courier",
  delivered: "Delivered",
  cancelled: "Order cancelled",
};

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
      .prepare("SELECT id, status, admin_note FROM orders WHERE id = ? LIMIT 1")
      .bind(id)
      .first<{ id: number; status: string; admin_note: string }>();
    if (!existing) return jsonError("Order not found", 404);

    const data = parsed.data;
    const nextStatus = data.status ?? existing.status;
    const nextNote = data.adminNote ?? existing.admin_note;

    const statements: D1PreparedStatement[] = [
      db
        .prepare(
          "UPDATE orders SET status = ?, admin_note = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
        )
        .bind(nextStatus, nextNote, id),
    ];

    if (data.status && data.status !== existing.status) {
      statements.push(
        db
          .prepare("INSERT INTO order_events (order_id, status, note) VALUES (?, ?, ?)")
          .bind(id, data.status, data.eventNote || STATUS_LABELS[data.status] || data.status)
      );
    }

    await db.batch(statements);

    return Response.json(
      { ok: true, id, status: nextStatus, adminNote: nextNote },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("PATCH /api/admin/orders/[id] failed:", err);
    return jsonError("Could not update order", 500);
  }
}
