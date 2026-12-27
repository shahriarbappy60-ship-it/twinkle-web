import { requireAdmin } from "@/lib/auth";
import type { OrderStatus, PaymentStatus, ReturnStatus } from "@/lib/cms-validation";
import { extractBusinessProfile, getDB, getStoreSettings, jsonError } from "@/lib/db";
import {
  buildRevenueSummary,
  isValidCustomDateBounds,
  resolveRevenueDateBounds,
  type RevenueOrderInput,
} from "@/lib/revenue";

interface RawOrderRow {
  id: number;
  order_no: string;
  invoice_no: string | null;
  customer_name: string;
  phone: string;
  area: "in" | "out";
  status: OrderStatus;
  payment_method: string;
  payment_status: PaymentStatus;
  return_status: ReturnStatus;
  subtotal: number;
  delivery_fee: number;
  total: number;
  created_at: string;
}

interface RawItemAggRow {
  order_id: number;
  item_count: number;
  product_cost: number;
  missing_cost_lines: number;
}

export async function GET(req: Request) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const url = new URL(req.url);
    const rawRange = url.searchParams.get("range");
    const rawFrom = url.searchParams.get("from");
    const rawTo = url.searchParams.get("to");

    const validRanges = new Set(["today", "7d", "month", "last_month", "all", "custom"]);
    const normalizedRange = (rawRange ?? "").trim().toLowerCase();
    if (normalizedRange && !validRanges.has(normalizedRange)) {
      return jsonError("Invalid date range filter.", 400);
    }

    if (normalizedRange === "custom" && !isValidCustomDateBounds(rawFrom, rawTo)) {
      return jsonError("Please enter valid start and end dates (YYYY-MM-DD).", 400);
    }

    const bounds = resolveRevenueDateBounds(rawRange, rawFrom, rawTo);

    const db = await getDB();
    const conditions: string[] = [];
    const bindings: string[] = [];

    if (bounds.startIso) {
      conditions.push("created_at >= ?");
      bindings.push(bounds.startIso);
    }
    if (bounds.endIsoExclusive) {
      conditions.push("created_at < ?");
      bindings.push(bounds.endIsoExclusive);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const [{ results: orderRows }, settings] = await Promise.all([
      db
        .prepare(
          `SELECT id, order_no, invoice_no, customer_name, phone, area, status, payment_method, payment_status, return_status, subtotal, delivery_fee, total, created_at
           FROM orders ${whereClause}
           ORDER BY created_at DESC, id DESC`
        )
        .bind(...bindings)
        .all<RawOrderRow>(),
      getStoreSettings(db),
    ]);

    const aggByOrder = new Map<number, RawItemAggRow>();
    if (orderRows.length > 0) {
      // Chunk IN (...) safely below D1's bound parameter limit
      const CHUNK = 80;
      for (let i = 0; i < orderRows.length; i += CHUNK) {
        const ids = orderRows.slice(i, i + CHUNK).map((o) => o.id);
        const placeholders = ids.map(() => "?").join(",");
        const { results: itemAggs } = await db
          .prepare(
            `SELECT
              order_id,
              SUM(qty) AS item_count,
              SUM(qty * COALESCE(unit_cost, 0)) AS product_cost,
              SUM(CASE WHEN COALESCE(unit_cost, 0) <= 0 THEN 1 ELSE 0 END) AS missing_cost_lines
             FROM order_items
             WHERE order_id IN (${placeholders})
             GROUP BY order_id`
          )
          .bind(...ids)
          .all<RawItemAggRow>();
        for (const agg of itemAggs) {
          aggByOrder.set(agg.order_id, agg);
        }
      }
    }

    const inputs: RevenueOrderInput[] = orderRows.map((o) => {
      const agg = aggByOrder.get(o.id);
      return {
        id: o.id,
        orderNo: o.order_no,
        invoiceNo: o.invoice_no,
        customerName: o.customer_name,
        phone: o.phone,
        area: o.area,
        status: o.status,
        paymentMethod: o.payment_method,
        paymentStatus: o.payment_status,
        returnStatus: o.return_status ?? "none",
        subtotal: o.subtotal,
        deliveryFee: o.delivery_fee,
        total: o.total,
        createdAt: o.created_at,
        itemCount: Number(agg?.item_count ?? 0),
        productCost: Number(agg?.product_cost ?? 0),
        missingCostLines: Number(agg?.missing_cost_lines ?? 0),
      };
    });

    const report = buildRevenueSummary(inputs, bounds);
    return Response.json(
      {
        ...report,
        business: extractBusinessProfile(settings),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/revenue failed:", err);
    return jsonError("Could not load revenue report", 500);
  }
}
