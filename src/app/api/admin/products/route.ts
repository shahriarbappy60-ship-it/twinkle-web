import { requireAdmin } from "@/lib/auth";
import { productInputSchema, slugifyProduct } from "@/lib/cms-validation";
import { getDB, jsonError, mapProductRow, type ProductRow } from "@/lib/db";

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
    if (status === "low") where.push("stock <= 5");
    if (q) {
      where.push("(LOWER(name) LIKE ? OR LOWER(slug) LIKE ? OR LOWER(material) LIKE ?)");
      const like = `%${q}%`;
      binds.push(like, like, like);
    }

    const sql = `SELECT * FROM products${where.length ? ` WHERE ${where.join(" AND ")}` : ""} ORDER BY sort_order ASC, id DESC`;
    const { results } = await db.prepare(sql).bind(...binds).all<ProductRow>();

    return Response.json(
      { products: (results ?? []).map(mapProductRow) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/products failed:", err);
    return jsonError("Could not load products", 500);
  }
}

export async function POST(req: Request) {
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

    const insertRes = await db
      .prepare(
        `INSERT INTO products (
          slug, name, category, price, compare_at_price, stock,
          min_age, max_age, material, sizes_json, description,
          image_url, gallery_json, featured, active, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        slug,
        data.name,
        data.category,
        data.price,
        data.compareAtPrice,
        data.stock,
        data.minAge,
        data.maxAge,
        data.material,
        JSON.stringify(data.sizes),
        data.description,
        data.image,
        JSON.stringify(data.gallery ?? []),
        data.featured ? 1 : 0,
        data.active ? 1 : 0,
        data.sortOrder ?? 100
      )
      .run();

    const newId = insertRes.meta.last_row_id;
    const row = await db
      .prepare("SELECT * FROM products WHERE id = ? LIMIT 1")
      .bind(newId)
      .first<ProductRow>();

    return Response.json(
      { product: row ? mapProductRow(row) : null },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("POST /api/admin/products failed:", err);
    return jsonError("Could not create product", 500);
  }
}
