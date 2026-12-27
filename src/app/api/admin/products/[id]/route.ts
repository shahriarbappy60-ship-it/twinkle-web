import { assertSameOrigin, requireAdmin } from "@/lib/auth";
import { productPatchSchema } from "@/lib/cms-validation";
import {
  fetchAdminVariantsByProductIds,
  getDB,
  jsonError,
  mapAdminProductRow,
  type ProductRow,
} from "@/lib/db";

function extractUploadedMediaIds(urls: string[]): string[] {
  const ids = new Set<string>();
  for (const url of urls) {
    if (url.startsWith("/api/media/")) {
      const id = url.slice("/api/media/".length).trim();
      if (/^[a-zA-Z0-9._-]{8,80}$/.test(id)) ids.add(id);
    }
  }
  return Array.from(ids);
}

async function cleanupOrphanedMediaIds(db: D1Database, candidateUrls: string[]): Promise<void> {
  const ids = extractUploadedMediaIds(candidateUrls);
  for (const mediaId of ids) {
    const mediaPath = `/api/media/${mediaId}`;
    await db
      .prepare(
        `DELETE FROM media
         WHERE id = ?
           AND NOT EXISTS (
             SELECT 1 FROM products
             WHERE image_url = ? OR gallery_json LIKE ?
           )`
      )
      .bind(mediaId, mediaPath, `%"${mediaPath}"%`)
      .run()
      .catch(() => {});
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;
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

    const existingVariantsMap = await fetchAdminVariantsByProductIds(db, [id]);
    const existingVariants = existingVariantsMap.get(id) ?? [];

    // Guard inline single-stock PATCH on multi-size products
    if (data.stock !== undefined && data.variants === undefined && data.sizes === undefined && existingVariants.length > 1) {
      return jsonError("Multi-size products require per-size stock updates inside the product editor.", 409);
    }

    const sets: string[] = [];
    const binds: (string | number | null)[] = [];
    const push = (col: string, val: string | number | null) => {
      sets.push(`${col} = ?`);
      binds.push(val);
    };

    const effectiveIsBms = data.isBms !== undefined ? data.isBms : existing.is_bms === 1;

    if (data.name !== undefined) push("name", data.name);
    if (data.slug !== undefined) push("slug", data.slug);
    if (data.category !== undefined) push("category", data.category);
    if (data.price !== undefined) push("price", data.price);
    if (effectiveIsBms) {
      if (existing.compare_at_price !== null || data.compareAtPrice !== undefined || data.isBms === true) {
        push("compare_at_price", null);
      }
    } else if (data.compareAtPrice !== undefined) {
      push("compare_at_price", data.compareAtPrice);
    }
    if (data.costPrice !== undefined) push("cost_price", data.costPrice);
    if (data.minAge !== undefined) push("min_age", data.minAge);
    if (data.maxAge !== undefined) push("max_age", data.maxAge);
    if (data.material !== undefined) push("material", data.material);
    if (data.description !== undefined) push("description", data.description);
    if (data.image !== undefined) push("image_url", data.image);
    if (data.gallery !== undefined) push("gallery_json", JSON.stringify(data.gallery));
    if (data.netWeight !== undefined) push("net_weight", data.netWeight);
    if (data.expiryDate !== undefined) push("expiry_date", data.expiryDate);
    if (data.isBms !== undefined) push("is_bms", data.isBms ? 1 : 0);
    if (effectiveIsBms) {
      if (existing.featured !== 0 || data.featured !== undefined || data.isBms === true) {
        push("featured", 0);
      }
    } else if (data.featured !== undefined) {
      push("featured", data.featured ? 1 : 0);
    }
    if (data.active !== undefined) push("active", data.active ? 1 : 0);
    if (data.sortOrder !== undefined) push("sort_order", data.sortOrder);

    const variantStatements: D1PreparedStatement[] = [];

    if (data.variants !== undefined) {
      // Explicit per-size variant reconciliation (preserve matching variant IDs!)
      const defaultSku = existingVariants.find((v) => v.size === "")?.sku ?? "";
      const desired =
        data.variants.length > 0
          ? data.variants.map((v, idx) => ({
              size: v.size.trim(),
              sku: v.sku.trim(),
              stock: v.stock,
              sortOrder: idx,
            }))
          : [{ size: "", sku: defaultSku, stock: data.stock ?? existing.stock, sortOrder: 0 }];

      const desiredSizes = new Set(desired.map((v) => v.size));
      for (const oldVar of existingVariants) {
        if (!desiredSizes.has(oldVar.size)) {
          variantStatements.push(
            db.prepare("DELETE FROM product_variants WHERE id = ?").bind(oldVar.id)
          );
        }
      }

      const existingBySize = new Map(existingVariants.map((v) => [v.size, v]));
      for (const v of desired) {
        const match = existingBySize.get(v.size);
        if (match) {
          variantStatements.push(
            db
              .prepare(
                "UPDATE product_variants SET sku = ?, stock = ?, sort_order = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
              )
              .bind(v.sku, v.stock, v.sortOrder, match.id)
          );
        } else {
          variantStatements.push(
            db
              .prepare(
                "INSERT INTO product_variants (product_id, size, sku, stock, sort_order) VALUES (?, ?, ?, ?, ?)"
              )
              .bind(id, v.size, v.sku, v.stock, v.sortOrder)
          );
        }
      }

      const sizesJson = JSON.stringify(desired.map((v) => v.size).filter(Boolean));
      const totalStock = desired.reduce((s, v) => s + v.stock, 0);
      push("sizes_json", sizesJson);
      push("stock", totalStock);
    } else if (data.sizes !== undefined) {
      // Sizes array changed without explicit variants: preserve existing stocks by size, 0 for newly added sizes
      const desired =
        data.sizes.length > 0
          ? data.sizes.map((s, idx) => {
              const clean = s.trim();
              const prev = existingVariants.find((v) => v.size === clean);
              return {
                size: clean,
                sku: prev?.sku ?? "",
                stock: prev ? prev.stock : (data.sizes!.length === 1 && data.stock !== undefined ? data.stock : 0),
                sortOrder: idx,
              };
            })
          : [{ size: "", sku: "", stock: data.stock ?? existing.stock, sortOrder: 0 }];

      const desiredSizes = new Set(desired.map((v) => v.size));
      for (const oldVar of existingVariants) {
        if (!desiredSizes.has(oldVar.size)) {
          variantStatements.push(db.prepare("DELETE FROM product_variants WHERE id = ?").bind(oldVar.id));
        }
      }

      const existingBySize = new Map(existingVariants.map((v) => [v.size, v]));
      for (const v of desired) {
        const match = existingBySize.get(v.size);
        if (match) {
          variantStatements.push(
            db
              .prepare(
                "UPDATE product_variants SET stock = ?, sort_order = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
              )
              .bind(v.stock, v.sortOrder, match.id)
          );
        } else {
          variantStatements.push(
            db
              .prepare("INSERT INTO product_variants (product_id, size, sku, stock, sort_order) VALUES (?, ?, ?, ?, ?)")
              .bind(id, v.size, v.sku, v.stock, v.sortOrder)
          );
        }
      }

      const sizesJson = JSON.stringify(desired.map((v) => v.size).filter(Boolean));
      const totalStock = desired.reduce((s, v) => s + v.stock, 0);
      push("sizes_json", sizesJson);
      push("stock", totalStock);
    } else if (data.stock !== undefined) {
      // Single-variant / size-less stock update
      push("stock", data.stock);
      if (existingVariants.length === 1) {
        variantStatements.push(
          db
            .prepare(
              "UPDATE product_variants SET stock = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
            )
            .bind(data.stock, existingVariants[0].id)
        );
      } else if (existingVariants.length === 0) {
        variantStatements.push(
          db
            .prepare("INSERT INTO product_variants (product_id, size, stock, sort_order) VALUES (?, '', ?, 0)")
            .bind(id, data.stock)
        );
      }
    }

    if (sets.length === 0 && variantStatements.length === 0) {
      return Response.json(
        { product: mapAdminProductRow(existing, existingVariants) },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const statements: D1PreparedStatement[] = [...variantStatements];
    if (sets.length > 0) {
      sets.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
      statements.push(
        db
          .prepare(`UPDATE products SET ${sets.join(", ")} WHERE id = ?`)
          .bind(...binds, id)
      );
    }

    await db.batch(statements);

    const updated = await db
      .prepare("SELECT * FROM products WHERE id = ? LIMIT 1")
      .bind(id)
      .first<ProductRow>();

    if (!updated) return jsonError("Product not found", 404);

    // Best-effort cleanup of replaced media blobs no longer referenced anywhere
    const oldMediaUrls: string[] = [];
    if (data.image !== undefined && existing.image_url !== updated.image_url) {
      oldMediaUrls.push(existing.image_url);
    }
    if (data.gallery !== undefined && existing.gallery_json !== updated.gallery_json) {
      try {
        const prevGallery = JSON.parse(existing.gallery_json);
        if (Array.isArray(prevGallery)) {
          for (const g of prevGallery) {
            if (typeof g === "string") oldMediaUrls.push(g);
          }
        }
      } catch {
        // ignore invalid legacy JSON
      }
    }
    if (oldMediaUrls.length > 0) {
      await cleanupOrphanedMediaIds(db, oldMediaUrls);
    }

    const updatedVariantsMap = await fetchAdminVariantsByProductIds(db, [id]);

    return Response.json(
      { product: mapAdminProductRow(updated, updatedVariantsMap.get(id) ?? []) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes("unique") && msg.includes("slug")) {
      return jsonError("Slug is already in use.", 409);
    }
    console.error("PATCH /api/admin/products/[id] failed:", err);
    return jsonError("Could not update product", 500);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return jsonError("Invalid product ID", 400);
    }

    const db = await getDB();
    const existing = await db
      .prepare("SELECT id, image_url, gallery_json FROM products WHERE id = ? LIMIT 1")
      .bind(id)
      .first<{ id: number; image_url: string; gallery_json: string }>();
    if (!existing) {
      return jsonError("Product not found", 404);
    }

    const res = await db.prepare("DELETE FROM products WHERE id = ?").bind(id).run();
    if ((res.meta.changes ?? 0) === 0) {
      return jsonError("Product not found", 404);
    }

    const mediaCandidates = [existing.image_url];
    try {
      const parsed = JSON.parse(existing.gallery_json);
      if (Array.isArray(parsed)) {
        for (const u of parsed) if (typeof u === "string") mediaCandidates.push(u);
      }
    } catch {
      // ignore invalid legacy JSON
    }
    await cleanupOrphanedMediaIds(db, mediaCandidates);

    return Response.json({ ok: true, id }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("DELETE /api/admin/products/[id] failed:", err);
    return jsonError("Could not delete product", 500);
  }
}
