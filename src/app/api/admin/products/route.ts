import { assertSameOrigin, requireAdmin } from "@/lib/auth";
import { productInputSchema, slugifyProduct } from "@/lib/cms-validation";
import {
  buildSafeSqlLikePattern,
  fetchAdminVariantsByProductIds,
  getDB,
  jsonError,
  mapAdminProductRow,
  type ProductRow,
} from "@/lib/db";

export async function GET(req: Request) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const db = await getDB();
    const url = new URL(req.url);
    const category = url.searchParams.get("category")?.trim() || "";
    const q = url.searchParams.get("q")?.trim().toLowerCase() || "";
    const status = url.searchParams.get("status") || "all";

    const where: string[] = [];
    const binds: (string | number)[] = [];

    if (category && category !== "All") {
      where.push("category = ?");
      binds.push(category);
    }
    if (status === "active") where.push("active = 1");
    if (status === "draft") where.push("active = 0");
    if (status === "low") where.push("active = 1 AND stock <= 5");
    if (q) {
      where.push("(LOWER(name) LIKE ? ESCAPE '\\' OR LOWER(slug) LIKE ? ESCAPE '\\' OR LOWER(material) LIKE ? ESCAPE '\\')");
      const like = buildSafeSqlLikePattern(q);
      binds.push(like, like, like);
    }

    const sql = `SELECT * FROM products${where.length ? ` WHERE ${where.join(" AND ")}` : ""} ORDER BY sort_order ASC, id DESC`;
    const { results } = await db.prepare(sql).bind(...binds).all<ProductRow>();
    const rows = results ?? [];
    const variantsMap = await fetchAdminVariantsByProductIds(
      db,
      rows.map((r) => r.id)
    );

    return Response.json(
      { products: rows.map((r) => mapAdminProductRow(r, variantsMap.get(r.id) ?? [])) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/products failed:", err);
    return jsonError("Could not load products", 500);
  }
}

export async function POST(req: Request) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const body = await req.json().catch(() => null);
    const parsed = productInputSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid product details",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const data = parsed.data;
    const slug = data.slug || slugifyProduct(data.name);
    if (!slug) {
      return jsonError("Enter a valid product name or slug", 400);
    }

    const db = await getDB();
    const exists = await db
      .prepare("SELECT id FROM products WHERE slug = ? LIMIT 1")
      .bind(slug)
      .first<{ id: number }>();
    if (exists) {
      return jsonError(`A product with slug "${slug}" already exists.`, 409);
    }

    // Build authoritative variants list:
    // - Explicit variants from form/API take precedence
    // - Otherwise 0 sizes -> 1 '' variant with data.stock; 1 size -> 1 variant with data.stock; >1 sizes -> 0 each
    const normalizedVariants =
      data.variants && data.variants.length > 0
        ? data.variants.map((v, idx) => ({
            size: v.size.trim(),
            sku: v.sku.trim(),
            stock: v.stock,
            sortOrder: idx,
          }))
        : data.sizes.length === 0
          ? [{ size: "", sku: "", stock: data.stock, sortOrder: 0 }]
          : data.sizes.length === 1
            ? [{ size: data.sizes[0].trim(), sku: "", stock: data.stock, sortOrder: 0 }]
            : data.sizes.map((sz, idx) => ({ size: sz.trim(), sku: "", stock: 0, sortOrder: idx }));

    const sizesForJson = normalizedVariants.map((v) => v.size).filter(Boolean);
    const totalStock = normalizedVariants.reduce((sum, v) => sum + v.stock, 0);
    const isBms = Boolean(data.isBms);
    const effectiveCompareAtPrice = isBms ? null : (data.compareAtPrice ?? null);
    const effectiveFeatured = isBms ? 0 : (data.featured ? 1 : 0);

    const statements: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO products (
            slug, name, category, price, compare_at_price, cost_price, stock,
            min_age, max_age, material, sizes_json, description,
            image_url, gallery_json, net_weight, expiry_date, is_bms,
            featured, active, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          slug,
          data.name,
          data.category,
          data.price,
          effectiveCompareAtPrice,
          data.costPrice ?? 0,
          totalStock,
          data.minAge,
          data.maxAge,
          data.material,
          JSON.stringify(sizesForJson),
          data.description,
          data.image,
          JSON.stringify(data.gallery ?? []),
          data.netWeight ?? "",
          data.expiryDate ?? null,
          isBms ? 1 : 0,
          effectiveFeatured,
          data.active ? 1 : 0,
          data.sortOrder ?? 100
        ),
      ...normalizedVariants.map((v) =>
        db
          .prepare(
            `INSERT INTO product_variants (product_id, size, sku, stock, sort_order)
             VALUES ((SELECT id FROM products WHERE slug = ?), ?, ?, ?, ?)`
          )
          .bind(slug, v.size, v.sku, v.stock, v.sortOrder)
      ),
    ];

    await db.batch(statements);

    const row = await db
      .prepare("SELECT * FROM products WHERE slug = ? LIMIT 1")
      .bind(slug)
      .first<ProductRow>();

    if (!row) return jsonError("Could not create product", 500);
    const variantsMap = await fetchAdminVariantsByProductIds(db, [row.id]);

    return Response.json(
      { product: mapAdminProductRow(row, variantsMap.get(row.id) ?? []) },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes("unique") && msg.includes("slug")) {
      return jsonError("A product with this slug already exists.", 409);
    }
    console.error("POST /api/admin/products failed:", err);
    return jsonError("Could not create product", 500);
  }
}
