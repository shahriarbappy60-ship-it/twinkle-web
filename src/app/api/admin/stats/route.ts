import { requireAdmin } from "@/lib/auth";
import { getDB, jsonError } from "@/lib/db";

export async function GET() {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const db = await getDB();
    const [prodStats, orderStats, lowStockRes, recentOrdersRes] = await Promise.all([
      db
        .prepare(
          `SELECT
            COUNT(*) AS total_products,
            SUM(CASE WHEN active = 1 THEN 1 ELSE 0 END) AS active_products,
            SUM(CASE WHEN stock <= 5 AND active = 1 THEN 1 ELSE 0 END) AS low_stock_count,
            SUM(CASE WHEN stock = 0 AND active = 1 THEN 1 ELSE 0 END) AS out_of_stock_count
           FROM products`
        )
        .first<{
          total_products: number;
          active_products: number;
          low_stock_count: number;
          out_of_stock_count: number;
        }>(),
      db
        .prepare(
          `SELECT
            COUNT(*) AS total_orders,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_orders,
            SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed_orders,
            SUM(CASE WHEN status = 'packed' THEN 1 ELSE 0 END) AS packed_orders,
            SUM(CASE WHEN status = 'shipped' THEN 1 ELSE 0 END) AS shipped_orders,
            SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered_orders,
            SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders,
            SUM(CASE WHEN status != 'cancelled' AND payment_status NOT IN ('refunded', 'failed') AND return_status NOT IN ('received_sellable', 'received_damaged') THEN total ELSE 0 END) AS total_revenue,
            SUM(CASE WHEN status != 'cancelled' AND payment_status = 'paid' AND return_status NOT IN ('received_sellable', 'received_damaged') THEN total ELSE 0 END) AS collected_revenue
           FROM orders`
        )
        .first<{
          total_orders: number;
          pending_orders: number;
          confirmed_orders: number;
          packed_orders: number;
          shipped_orders: number;
          delivered_orders: number;
          cancelled_orders: number;
          total_revenue: number | null;
          collected_revenue: number | null;
        }>(),
      db
        .prepare(
          "SELECT id, name, category, stock, price, image_url FROM products WHERE active = 1 AND stock <= 10 ORDER BY stock ASC, id ASC LIMIT 6"
        )
        .all<{ id: number; name: string; category: string; stock: number; price: number; image_url: string }>(),
      db
        .prepare(
          "SELECT id, order_no, invoice_no, customer_name, phone, status, total, created_at FROM orders ORDER BY created_at DESC, id DESC LIMIT 6"
        )
        .all<{
          id: number;
          order_no: string;
          invoice_no: string | null;
          customer_name: string;
          phone: string;
          status: string;
          total: number;
          created_at: string;
        }>(),
    ]);

    return Response.json(
      {
        stats: {
          totalProducts: prodStats?.total_products ?? 0,
          activeProducts: prodStats?.active_products ?? 0,
          lowStockCount: prodStats?.low_stock_count ?? 0,
          outOfStockCount: prodStats?.out_of_stock_count ?? 0,
          totalOrders: orderStats?.total_orders ?? 0,
          pendingOrders: orderStats?.pending_orders ?? 0,
          totalRevenue: orderStats?.total_revenue ?? 0,
          collectedRevenue: orderStats?.collected_revenue ?? 0,
        },
        statusCounts: {
          all: orderStats?.total_orders ?? 0,
          pending: orderStats?.pending_orders ?? 0,
          confirmed: orderStats?.confirmed_orders ?? 0,
          packed: orderStats?.packed_orders ?? 0,
          shipped: orderStats?.shipped_orders ?? 0,
          delivered: orderStats?.delivered_orders ?? 0,
          cancelled: orderStats?.cancelled_orders ?? 0,
        },
        lowStock: lowStockRes.results ?? [],
        recentOrders: recentOrdersRes.results ?? [],
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/stats failed:", err);
    return jsonError("Could not load stats", 500);
  }
}
