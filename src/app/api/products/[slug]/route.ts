import {
  fetchPublicVariantsByProductIds,
  getDB,
  jsonError,
  mapPublicProductRow,
  PUBLIC_PRODUCT_COLUMNS,
  type PublicProductRow,
} from "@/lib/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    let clean = "";
    try {
      clean = decodeURIComponent(slug).trim().toLowerCase();
    } catch {
      return jsonError("Invalid product slug", 400);
    }
    if (!clean) return jsonError("Missing product slug", 400);

    const db = await getDB();
    const row = await db
      .prepare(`SELECT ${PUBLIC_PRODUCT_COLUMNS} FROM products WHERE slug = ? AND active = 1 LIMIT 1`)
      .bind(clean)
      .first<PublicProductRow>();

    if (!row) return jsonError("Product not found", 404);

    const variantsMap = await fetchPublicVariantsByProductIds(db, [row.id]);

    return Response.json(
      { product: mapPublicProductRow(row, variantsMap.get(row.id) ?? []) },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/products/[slug] failed:", err);
    return jsonError("Could not load product", 500);
  }
}
