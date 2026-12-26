import { getDB, getStoreSettings, jsonError, mapProductRow, type ProductRow } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const db = await getDB();
    const url = new URL(req.url);
    const category = url.searchParams.get("category")?.trim() || "";
    const q = url.searchParams.get("q")?.trim().toLowerCase() || "";
    const featured = url.searchParams.get("featured");
    const inStock = url.searchParams.get("inStock");

    const where: string[] = ["active = 1"];
    const binds: (string | number)[] = [];

    if (category && category !== "All") {
      where.push("category = ?");
      binds.push(category);
    }
    if (featured === "1" || featured === "true") {
      where.push("featured = 1");
    }
    if (inStock === "1" || inStock === "true") {
      where.push("stock > 0");
    }
    if (q) {
      where.push("(LOWER(name) LIKE ? OR LOWER(material) LIKE ? OR LOWER(category) LIKE ? OR LOWER(description) LIKE ?)");
      const like = `%${q}%`;
      binds.push(like, like, like, like);
    }

    const sql = `SELECT * FROM products WHERE ${where.join(" AND ")} ORDER BY sort_order ASC, id DESC`;
    const [{ results }, settings] = await Promise.all([
      db.prepare(sql).bind(...binds).all<ProductRow>(),
      getStoreSettings(db),
    ]);

    return Response.json(
      {
        products: (results ?? []).map(mapProductRow),
        settings,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/products failed:", err);
    return jsonError("Could not load products", 500);
  }
}
