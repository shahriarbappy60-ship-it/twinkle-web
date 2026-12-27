import {
  buildSafeSqlLikePattern,
  fetchPublicVariantsByProductIds,
  getDB,
  getStoreSettings,
  jsonError,
  mapPublicProductRow,
  PUBLIC_PRODUCT_COLUMNS,
  type PublicProductRow,
} from "@/lib/db";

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
      where.push("featured = 1 AND is_bms = 0");
    }
    if (inStock === "1" || inStock === "true") {
      where.push("stock > 0");
    }
    if (q) {
      where.push("(LOWER(name) LIKE ? ESCAPE '\\' OR LOWER(material) LIKE ? ESCAPE '\\' OR LOWER(category) LIKE ? ESCAPE '\\' OR LOWER(description) LIKE ? ESCAPE '\\')");
      const like = buildSafeSqlLikePattern(q);
      binds.push(like, like, like, like);
    }

    const sql = `SELECT ${PUBLIC_PRODUCT_COLUMNS} FROM products WHERE ${where.join(" AND ")} ORDER BY sort_order ASC, id DESC`;
    const [{ results }, settings] = await Promise.all([
      db.prepare(sql).bind(...binds).all<PublicProductRow>(),
      getStoreSettings(db),
    ]);

    const rows = results ?? [];
    const variantsMap = await fetchPublicVariantsByProductIds(
      db,
      rows.map((r) => r.id)
    );

    return Response.json(
      {
        products: rows.map((row) => mapPublicProductRow(row, variantsMap.get(row.id) ?? [])),
        settings,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/products failed:", err);
    return jsonError("Could not load products", 500);
  }
}
