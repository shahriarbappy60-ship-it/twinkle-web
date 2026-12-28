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
  netWeight?: string;
  expiryDate?: string | null;
  isBms?: boolean;
  variants?: CatalogVariant[];
}

const DIAPER_NAME_RE = /\b(diaper|diapers|pull-?up|pull-?ups|nappy|nappies)\b/i;
const WEIGHT_SIZE_RE = /\b\d+(\s*[-–—]\s*\d+)?\s*kg\b/i;

/**
 * Identifies diaper / pull-up products inside Care (or legacy Diapering)
 * so weight-dependent sizes are never auto-selected by age.
 * Excludes non-diaper items such as Travel "Diaper backpack".
 */
export function isDiaperProduct(
  product: Pick<Product, "category" | "name" | "slug" | "sizes">
): boolean {
  const cat = String(product.category);
  if (cat === "Diapering") return true;
  if (cat !== "Care") return false;
  if (DIAPER_NAME_RE.test(`${product.name} ${product.slug}`)) return true;
  return product.sizes.some((sz) => WEIGHT_SIZE_RE.test(sz));
}

export const CARE_SUBFILTERS = [
  { id: "all", label: "All" },
  { id: "nb", label: "NB" },
  { id: "s", label: "S" },
  { id: "m", label: "M" },
  { id: "l", label: "L" },
  { id: "xl", label: "XL" },
  { id: "xxl", label: "XXL" },
  { id: "bath", label: "Wipes & Skin" },
] as const;

export const NUTRITION_SUBFILTERS = [
  { id: "all", label: "All" },
  { id: "food", label: "Food & Cereals" },
  { id: "milk", label: "Milk" },
  { id: "gear", label: "Feeding Gear" },
] as const;

const BATH_RE = /\b(bath|towel|wash|shampoo|soap|lotion|oil|wipe|wipes|rash cream|cream|washcloth|tub|sponge|comb|brush)\b/i;
const MILK_RE = /\b(milk|formula|lactogen|nan\b|s-?26|enfamil|similac|aptamil|cow'?s milk|(?:infant|baby)\s*stage\s*[1-4])\b/i;
const FEEDING_GEAR_RE = /\b((?:bottle|nipple|teat|sippy|cup|bowl|spoon|fork|plate|bib|warmer|feeder|pacifier|pump)s?|brush(?:es)?|steriliz\w*)\b/i;

export function matchesCategorySubfilter(
  product: Pick<Product, "category" | "name" | "slug" | "sizes" | "description">,
  category: string,
  subfilter: string
): boolean {
  if (!subfilter || subfilter === "all") return true;
  const hay = `${product.name} ${product.slug} ${product.description}`;
  if (category === "Care") {
    const diaperLike = isDiaperProduct(product) || /\b(wipe|wipes|changing mat|diaper cream|rash cream)\b/i.test(hay);
    if (subfilter === "diapers") return diaperLike;
    if (subfilter === "bath") return BATH_RE.test(hay) || !diaperLike;
    const sizeMatch = subfilter.toLowerCase();
    if (["nb", "s", "m", "l", "xl", "xxl"].includes(sizeMatch)) {
      const sizeHay = `${product.sizes.join(" ")} ${product.name}`.toUpperCase();
      return new RegExp(`\\b${sizeMatch.toUpperCase()}\\b`).test(sizeHay);
    }
    return true;
  }
  if (category === "Nutrition") {
    const isGear = FEEDING_GEAR_RE.test(hay);
    const isMilk = MILK_RE.test(hay);
    if (subfilter === "gear") return isGear;
    if (subfilter === "milk") return isMilk && !isGear;
    if (subfilter === "food") return !isGear && !isMilk;
    return true;
  }
  return true;
}

/**
 * Excludes BMS-regulated items and Nutrition items from Gift Box eligibility.
 */
export function isGiftBoxEligible(
  product: Pick<CatalogProduct, "price" | "category" | "isBms">
): boolean {
  if (product.isBms) return false;
  if (product.category === "Nutrition") return false;
  return product.price < 3000;
}

/**
 * Parses a YYYY-MM-DD expiry date as UTC midnight; returns null if missing or invalid.
 */
function parseExpiryUtc(expiryDate?: string | null): Date | null {
  if (!expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate.trim())) return null;
  const [y, m, d] = expiryDate.trim().split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return dt;
}

function getDhakaTodayParts(now: Date): { year: number; month: number; day: number } {
  const bdtMs = now.getTime() + 6 * 60 * 60 * 1000;
  const bdt = new Date(bdtMs);
  return {
    year: bdt.getUTCFullYear(),
    month: bdt.getUTCMonth() + 1,
    day: bdt.getUTCDate(),
  };
}

/**
 * Returns true if expiryDate is earlier than today (Asia/Dhaka midnight).
 */
export function isExpired(expiryDate?: string | null, now = new Date()): boolean {
  const exp = parseExpiryUtc(expiryDate);
  if (!exp) return false;
  const { year, month, day } = getDhakaTodayParts(now);
  const todayDhaka = Date.UTC(year, month - 1, day);
  return exp.getTime() < todayDhaka;
}

/**
 * Returns true if expiryDate falls strictly within the next minMonths calendar months (Asia/Dhaka).
 * Clamps month-end days safely (e.g. Aug 31 + 6 months -> Feb 28/29).
 */
export function isExpirySoon(
  expiryDate?: string | null,
  minMonths = 6,
  now = new Date()
): boolean {
  const exp = parseExpiryUtc(expiryDate);
  if (!exp) return false;
  const { year, month, day } = getDhakaTodayParts(now);
  const totalMonths = (month - 1) + minMonths;
  const targetYear = year + Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const threshold = Date.UTC(targetYear, targetMonthIndex, Math.min(day, maxDay));
  return exp.getTime() < threshold;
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

  if (isDiaperProduct(product)) {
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
          reason: isDiaperProduct(product) ? "Pick diaper size (by weight)" : "Pick a size",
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

/**
 * Returns category-appropriate care & safety guidance instead of generic wash copy.
 */
export function getProductCareText(category: string, material: string): string {
  const mat = material.trim();
  const prefix = mat ? `${mat}. ` : "";
  switch (category) {
    case "Clothing":
      return `${prefix}Gentle wash before first use. Wash with mild detergent and dry in shade.`;
    case "Feeding":
      return `${prefix}Wash thoroughly with warm soapy water and rinse well after every feed. Sterilize bottles and teats before use.`;
    case "Accessories":
      return `${prefix}Wash fabrics before first use and wipe bags or nets gently with a damp cloth. Check airflow and seams regularly.`;
    case "Nursery":
      return `${prefix}Wash fabrics before first use and check mattress or crib fit. Keep loose bedding out of sleep space.`;
    case "Care":
      return `${prefix}Store sealed in a cool, dry place. Check pack for baby weight range or bath water warmth before use; never leave a child alone in water.`;
    case "Nutrition":
      return `${prefix}Keep sealed in a cool, dry place away from sunlight. Always check batch and expiry date, follow label instructions, and consult your pediatrician for infant feeding guidance.`;
    case "Bath":
      return `${prefix}Check water warmth first and rinse/air-dry items after use. Never leave a child alone in water.`;
    case "Diapering":
      return `${prefix}Store sealed in a cool, dry place. Check pack for baby weight range and discontinue if irritation occurs.`;
    case "Toys":
      return `${prefix}Wipe clean with a damp cloth before play. Inspect regularly and supervise young children.`;
    case "Travel":
      return `${prefix}Wipe clean with a soft damp cloth and air-dry fully. Check straps, buckles, and airflow before each outing.`;
    default:
      return `${prefix}Follow product packaging instructions and safety labels before use.`;
  }
}

/**
 * Returns rounded discount percentage (1–99) when compareAtPrice exceeds price.
 * Always returns null for BMS-regulated products.
 */
export function getDiscountPercent(
  price: number,
  compareAtPrice?: number | null,
  isBms?: boolean
): number | null {
  if (isBms) return null;
  if (!compareAtPrice || compareAtPrice <= price || price <= 0) return null;
  const pct = Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
  return pct >= 1 && pct <= 99 ? pct : null;
}

export interface ChecklistSummary {
  buyableIds: number[];
  buyableCount: number;
  soldOutCount: number;
  unavailableCount: number;
  subtotal: number;
}

/**
 * Computes Hospital Checklist subtotal & actionable count excluding sold-out and missing items.
 */
export function computeChecklistSummary(
  catalogProducts: CatalogProduct[],
  selectedIds: number[]
): ChecklistSummary {
  const productMap = new Map(catalogProducts.map((p) => [p.id, p]));
  const buyableIds: number[] = [];
  let soldOutCount = 0;
  let unavailableCount = 0;
  let subtotal = 0;

  for (const id of selectedIds) {
    const product = productMap.get(id);
    if (!product) {
      unavailableCount += 1;
      continue;
    }
    if (getTotalStock(product) <= 0) {
      soldOutCount += 1;
      continue;
    }
    buyableIds.push(id);
    subtotal += product.price;
  }

  return {
    buyableIds,
    buyableCount: buyableIds.length,
    soldOutCount,
    unavailableCount,
    subtotal,
  };
}
