import { requireAdmin } from "@/lib/auth";
import { productPatchSchema } from "@/lib/cms-validation";
import { getDB, jsonError, mapProductRow, type ProductRow } from "@/lib/db";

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
      return jsonError("Invalid product ID", 400);
    }

    const body = await req.json().catch(() => null);
    const parsed = productPatchSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid update payload",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const db = await getDB();
    const existing = await db
      .prepare("SELECT * FROM products WHERE id = ? LIMIT 1")
      .bind(id)
      .first<ProductRow>();
    if (!existing) return jsonError("Product not found", 404);

    const data = parsed.data;
    const nextMinAge = data.minAge ?? existing.min_age;
    const nextMaxAge = data.maxAge ?? existing.max_age;
    if (nextMaxAge < nextMinAge) {
      return jsonError("Max age must be greater than or equal to min age", 400);
    }

    if (data.slug && data.slug !== existing.slug) {
      const clash = await db
        .prepare("SELECT id FROM products WHERE slug = ? AND id != ? LIMIT 1")
        .bind(data.slug, id)
        .first<{ id: number }>();
      if (clash) {
        return jsonError(`Slug "${data.slug}" is already in use.`, 409);
      }
    }

    const sets: string[] = [];
    const binds: (string | number | null)[] = [];
    const push = (col: string, val: string | number | null) => {
      sets.push(`${col} = ?`);
      binds.push(val);
    };

    if (data.name !== undefined) push("name", data.name);
    if (data.slug !== undefined) push("slug", data.slug);
    if (data.category !== undefined) push("category", data.category);
    if (data.price !== undefined) push("price", data.price);
    if (data.compareAtPrice !== undefined) push("compare_at_price", data.compareAtPrice);
    if (data.stock !== undefined) push("stock", data.stock);
    if (data.minAge !== undefined) push("min_age", data.minAge);
    if (data.maxAge !== undefined) push("max_age", data.maxAge);
    if (data.material !== undefined) push("material", data.material);
    if (data.sizes !== undefined) push("sizes_json", JSON.stringify(data.sizes));
    if (data.description !== undefined) push("description", data.description);
    if (data.image !== undefined) push("image_url", data.image);
    if (data.gallery !== undefined) push("gallery_json", JSON.stringify(data.gallery));
    if (data.featured !== undefined) push("featured", data.featured ? 1 : 0);
    if (data.active !== undefined) push("active", data.active ? 1 : 0);
    if (data.sortOrder !== undefined) push("sort_order", data.sortOrder);

    if (sets.length === 0) {
      return Response.json(
        { product: mapProductRow(existing) },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    sets.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
    await db
      .prepare(`UPDATE products SET ${sets.join(", ")} WHERE id = ?`)
      .bind(...binds, id)
      .run();

    const updated = await db
      .prepare("SELECT * FROM products WHERE id = ? LIMIT 1")
      .bind(id)
      .first<ProductRow>();

    return Response.json(
      { product: updated ? mapProductRow(updated) : null },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("PATCH /api/admin/products/[id] failed:", err);
    return jsonError("Could not update product", 500);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return jsonError("Invalid product ID", 400);
    }

    const db = await getDB();
    const res = await db.prepare("DELETE FROM products WHERE id = ?").bind(id).run();
    if ((res.meta.changes ?? 0) === 0) {
      return jsonError("Product not found", 404);
    }

    return Response.json({ ok: true, id }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("DELETE /api/admin/products/[id] failed:", err);
    return jsonError("Could not delete product", 500);
  }
}
