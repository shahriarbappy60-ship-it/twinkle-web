import type { Product } from "@/data/products";

export interface CatalogVariant {
  id: number;
  size: string;
  stock: number;
}

export interface CatalogProduct extends Product {
  stock: number;
  compareAtPrice?: number | null;
  gallery?: string[];
  variants?: CatalogVariant[];
}

export function normalizeSizeLabel(size: string): string {
  return size
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, "");
}

/**
 * Exact stage tokens aligned with AGES (0..5):
 * 0: 0-3 m, 1: 3-6 m, 2: 6-12 m, 3: 1-2 y, 4: 2-3 y, 5: 3-5 y
 */
const AGE_STAGE_SIZE_TOKENS: Record<number, readonly string[]> = {
  0: ["0-3m", "nb", "newborn"],
  1: ["3-6m"],
  2: ["6-12m"],
  3: ["1-2y"],
  4: ["2-3y"],
  5: ["3-5y", "4-5y"],
};

export function getVariantStock(product: Pick<CatalogProduct, "stock" | "variants">, size?: string): number {
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const cleanSize = (size ?? "").trim();
    const match =
      product.variants.find((v) => v.size === cleanSize) ??
      (cleanSize === "" && product.variants.length === 1 && product.variants[0].size === ""
        ? product.variants[0]
        : undefined);
    return match ? match.stock : 0;
  }
  return typeof product.stock === "number" ? product.stock : 0;
}

export function getTotalStock(product: Pick<CatalogProduct, "stock" | "variants">): number {
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    return product.variants.reduce((sum, v) => sum + v.stock, 0);
  }
  return typeof product.stock === "number" ? product.stock : 0;
}

export function getInStockSizesCount(product: Pick<CatalogProduct, "sizes" | "stock" | "variants">): number {
  if (product.sizes.length === 0) {
    return getTotalStock(product) > 0 ? 1 : 0;
  }
  return product.sizes.filter((sz) => getVariantStock(product, sz) > 0).length;
}

/**
 * Matches an age stage (0..5) ONLY to an unambiguous, in-stock size.
 * - Size-less items resolve to "".
 * - Diapering sizes depend on baby weight, so never auto-matched.
 * - Never substitutes a neighboring size or sizes[0].
 */
export function matchAgeAppropriateSize(
  product: CatalogProduct,
  ageStage: number | null
): { status: "ready"; size: string } | { status: "needs_choice" | "sold_out"; reason: string } {
  if (getTotalStock(product) <= 0) {
    return { status: "sold_out", reason: "Sold out" };
  }

  if (product.sizes.length === 0) {
    return { status: "ready", size: "" };
  }

  if (product.category === "Diapering") {
    return { status: "needs_choice", reason: "Pick diaper size (by weight)" };
  }

  if (ageStage === null) {
    if (product.sizes.length === 1 && normalizeSizeLabel(product.sizes[0]) === "onesize") {
      const sz = product.sizes[0];
      return getVariantStock(product, sz) > 0
        ? { status: "ready", size: sz }
        : { status: "sold_out", reason: `${sz} sold out` };
    }
    return { status: "needs_choice", reason: "Pick a size" };
  }

  const tokens = AGE_STAGE_SIZE_TOKENS[ageStage] ?? [];
  const matches = product.sizes.filter((sz) => tokens.includes(normalizeSizeLabel(sz)));

  if (matches.length !== 1) {
    if (product.sizes.length === 1 && normalizeSizeLabel(product.sizes[0]) === "onesize") {
      const sz = product.sizes[0];
      return getVariantStock(product, sz) > 0
        ? { status: "ready", size: sz }
        : { status: "sold_out", reason: `${sz} sold out` };
    }
    return { status: "needs_choice", reason: "Pick a size" };
  }

  const matched = matches[0];
  if (getVariantStock(product, matched) <= 0) {
    return { status: "sold_out", reason: `${matched} sold out` };
  }

  return { status: "ready", size: matched };
}

/**
 * Gift Box default size helper:
 * Preselects a size ONLY if it clearly matches the chosen age and is in stock.
 * Diaper sizes depend on weight, so always returns null (requires choice).
 */
export function pickGiftBoxInitialSize(product: CatalogProduct, ageStage: number): string | null {
  const res = matchAgeAppropriateSize(product, ageStage);
  return res.status === "ready" ? res.size : null;
}

export interface BulkAddResolvedItem {
  product: CatalogProduct;
  size: string;
}

export interface BulkAddSkippedItem {
  productId: number;
  name: string;
  slug?: string;
  reason: string;
}

export interface BulkAddPlan {
  ready: BulkAddResolvedItem[];
  skipped: BulkAddSkippedItem[];
}

/**
 * Resolves bulk additions (Checklist / Care) strictly using live catalog items:
 * adds ONLY age-appropriate or explicitly chosen stocked sizes; skips and clearly lists
 * anything sold out, unavailable, or requiring a size/weight choice.
 */
export function resolveBulkAddPlan(
  catalogProducts: CatalogProduct[],
  targetIds: number[],
  options: {
    ageStage: number | null;
    explicitSizes?: Record<number, string>;
    fallbackNames?: Record<number, string>;
  }
): BulkAddPlan {
  const productMap = new Map(catalogProducts.map((p) => [p.id, p]));
  const ready: BulkAddResolvedItem[] = [];
  const skipped: BulkAddSkippedItem[] = [];

  for (const id of targetIds) {
    const product = productMap.get(id);
    if (!product) {
      skipped.push({
        productId: id,
        name: options.fallbackNames?.[id] || `Item #${id}`,
        reason: "Currently unavailable",
      });
      continue;
    }

    if (getTotalStock(product) <= 0) {
      skipped.push({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        reason: "Sold out",
      });
      continue;
    }

    const explicit = options.explicitSizes?.[id];
    if (explicit !== undefined) {
      const clean = explicit.trim();
      const validChoice =
        (product.sizes.length === 0 && clean === "") ||
        (product.sizes.length > 0 && product.sizes.includes(clean));
      if (!validChoice) {
        skipped.push({
          productId: product.id,
          name: product.name,
          slug: product.slug,
          reason: product.category === "Diapering" ? "Pick diaper size (by weight)" : "Pick a size",
        });
        continue;
      }
      if (getVariantStock(product, clean) <= 0) {
        skipped.push({
          productId: product.id,
          name: product.name,
          slug: product.slug,
          reason: clean ? `${clean} sold out` : "Sold out",
        });
        continue;
      }
      ready.push({ product, size: clean });
      continue;
    }

    const matched = matchAgeAppropriateSize(product, options.ageStage);
    if (matched.status === "ready") {
      ready.push({ product, size: matched.size });
    } else {
      skipped.push({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        reason: matched.reason,
      });
    }
  }

  return { ready, skipped };
}
