import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { CategoryName, Product } from "@/data/products";
import type { GiftRibbon, OrderStatus, PaymentStatus, ReturnStatus } from "./cms-validation";

export interface RuntimeEnv {
  DB?: D1Database;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET?: string;
  TURNSTILE_HOSTNAMES?: string;
}

export async function getRuntimeEnv(): Promise<RuntimeEnv> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    return (ctx.env as unknown as RuntimeEnv) ?? {};
  } catch {
    return {
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
      SESSION_SECRET: process.env.SESSION_SECRET,
      TURNSTILE_SITE_KEY:
        process.env.TURNSTILE_SITE_KEY ?? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
      TURNSTILE_SECRET: process.env.TURNSTILE_SECRET,
      TURNSTILE_HOSTNAMES: process.env.TURNSTILE_HOSTNAMES,
    };
  }
}

export async function getDB(): Promise<D1Database> {
  const env = await getRuntimeEnv();
  if (!env.DB) {
    throw new Error("D1 database binding (DB) is not available.");
  }
  return env.DB;
}

export const PUBLIC_PRODUCT_COLUMNS =
  "id, slug, name, category, price, compare_at_price, stock, min_age, max_age, material, sizes_json, description, image_url, gallery_json, net_weight, expiry_date, is_bms, featured";

export interface PublicProductRow {
  id: number;
  slug: string;
  name: string;
  category: CategoryName;
  price: number;
  compare_at_price: number | null;
  stock: number;
  min_age: number;
  max_age: number;
  material: string;
  sizes_json: string;
  description: string;
  image_url: string;
  gallery_json: string;
  net_weight: string;
  expiry_date: string | null;
  is_bms: number;
  featured: number;
}

export interface ProductRow extends PublicProductRow {
  cost_price: number;
  active: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface PublicVariantRow {
  id: number;
  product_id: number;
  size: string;
  stock: number;
}

export interface AdminVariantRow extends PublicVariantRow {
  sku: string;
  sort_order: number;
}

export interface PublicVariantDTO {
  id: number;
  size: string;
  stock: number;
}

export interface AdminVariantDTO extends PublicVariantDTO {
  sku: string;
  sortOrder: number;
}

/** Public-facing product DTO — strictly excludes costPrice, sku, and internal flags. */
export interface PublicProductDTO extends Product {
  stock: number;
  compareAtPrice: number | null;
  gallery: string[];
  netWeight: string;
  expiryDate: string | null;
  isBms: boolean;
  variants: PublicVariantDTO[];
}

/** Admin-facing product DTO — includes costPrice, sku, active, sortOrder, timestamps. */
export interface AdminProductDTO extends PublicProductDTO {
  costPrice: number;
  variants: AdminVariantDTO[];
  active: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicOrderItemDTO {
  id: number;
  name: string;
  size: string;
  qty: number;
  price: number;
  isGift: boolean;
}

/** Public-facing order DTO — strictly excludes adminNote, restocked, and item unitCost. */
export interface PublicOrderDTO {
  no: string;
  invoiceNo?: string;
  accessToken?: string;
  invoicePath?: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  returnStatus: ReturnStatus;
  name: string;
  phone: string;
  addr?: string;
  area: "in" | "out";
  pay: string;
  sub: number;
  delivery: number;
  total: number;
  giftRibbon: GiftRibbon;
  giftNote: string;
  date: string;
  items: PublicOrderItemDTO[];
  events?: { status: string; note: string; at: string }[];
}

export interface AdminOrderItemDTO {
  productId: number | null;
  variantId: number | null;
  name: string;
  size: string;
  qty: number;
  price: number;
  unitCost: number;
  isGift: boolean;
}

export interface AdminOrderDTO {
  id: number;
  orderNo: string;
  invoiceNo: string;
  accessToken: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  returnStatus: ReturnStatus;
  restocked: boolean;
  name: string;
  phone: string;
  addr: string;
  area: "in" | "out";
  pay: string;
  sub: number;
  delivery: number;
  total: number;
  giftRibbon: GiftRibbon;
  giftNote: string;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
  items: AdminOrderItemDTO[];
  events: { status: string; note: string; at: string }[];
}

function safeJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export async function fetchPublicVariantsByProductIds(
  db: D1Database,
  productIds: number[]
): Promise<Map<number, PublicVariantDTO[]>> {
  const map = new Map<number, PublicVariantDTO[]>();
  const uniqueIds = Array.from(new Set(productIds));
  if (uniqueIds.length === 0) return map;

  // Chunk IN (...) safely below Cloudflare D1's 100-bound-parameter limit
  const CHUNK = 80;
  for (let i = 0; i < uniqueIds.length; i += CHUNK) {
    const chunk = uniqueIds.slice(i, i + CHUNK);
    const placeholders = chunk.map(() => "?").join(",");
    const { results } = await db
      .prepare(
        `SELECT id, product_id, size, stock FROM product_variants WHERE product_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC`
      )
      .bind(...chunk)
      .all<PublicVariantRow>();

    for (const r of results ?? []) {
      const list = map.get(r.product_id) ?? [];
      list.push({ id: r.id, size: r.size, stock: r.stock });
      map.set(r.product_id, list);
    }
  }
  return map;
}

export async function fetchAdminVariantsByProductIds(
  db: D1Database,
  productIds: number[]
): Promise<Map<number, AdminVariantDTO[]>> {
  const map = new Map<number, AdminVariantDTO[]>();
  const uniqueIds = Array.from(new Set(productIds));
  if (uniqueIds.length === 0) return map;

  const CHUNK = 80;
  for (let i = 0; i < uniqueIds.length; i += CHUNK) {
    const chunk = uniqueIds.slice(i, i + CHUNK);
    const placeholders = chunk.map(() => "?").join(",");
    const { results } = await db
      .prepare(
        `SELECT id, product_id, size, sku, stock, sort_order FROM product_variants WHERE product_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC`
      )
      .bind(...chunk)
      .all<AdminVariantRow>();

    for (const r of results ?? []) {
      const list = map.get(r.product_id) ?? [];
      list.push({
        id: r.id,
        size: r.size,
        sku: r.sku,
        stock: r.stock,
        sortOrder: r.sort_order,
      });
      map.set(r.product_id, list);
    }
  }
  return map;
}

export function mapPublicProductRow(
  row: PublicProductRow,
  variants: PublicVariantDTO[] = []
): PublicProductDTO {
  const sizesFromVariants = variants.map((v) => v.size).filter((s) => s.length > 0);
  const sizes = variants.length > 0 ? sizesFromVariants : safeJsonStringArray(row.sizes_json);
  const stock =
    variants.length > 0
      ? variants.reduce((sum, v) => sum + v.stock, 0)
      : row.stock;

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    price: row.price,
    compareAtPrice: row.is_bms === 1 ? null : (row.compare_at_price ?? null),
    stock,
    minAge: row.min_age,
    maxAge: row.max_age,
    material: row.material,
    sizes,
    variants,
    description: row.description,
    image: row.image_url,
    gallery: safeJsonStringArray(row.gallery_json),
    netWeight: row.net_weight ?? "",
    expiryDate: row.expiry_date ?? null,
    isBms: row.is_bms === 1,
    featured: row.is_bms === 1 ? false : row.featured === 1,
  };
}

export function mapAdminProductRow(
  row: ProductRow,
  variants: AdminVariantDTO[] = []
): AdminProductDTO {
  const sizesFromVariants = variants.map((v) => v.size).filter((s) => s.length > 0);
  const sizes = variants.length > 0 ? sizesFromVariants : safeJsonStringArray(row.sizes_json);
  const stock =
    variants.length > 0
      ? variants.reduce((sum, v) => sum + v.stock, 0)
      : row.stock;

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    price: row.price,
    compareAtPrice: row.is_bms === 1 ? null : (row.compare_at_price ?? null),
    costPrice: row.cost_price ?? 0,
    stock,
    minAge: row.min_age,
    maxAge: row.max_age,
    material: row.material,
    sizes,
    variants,
    description: row.description,
    image: row.image_url,
    gallery: safeJsonStringArray(row.gallery_json),
    netWeight: row.net_weight ?? "",
    expiryDate: row.expiry_date ?? null,
    isBms: row.is_bms === 1,
    featured: row.is_bms === 1 ? false : row.featured === 1,
    active: row.active === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface StoreSettings {
  free_delivery_min: number;
  delivery_fee_in: number;
  delivery_fee_out: number;
  whatsapp_number: string;
  shop_notice: string;
  business_name: string;
  business_address: string;
  business_phone: string;
  business_email: string;
  business_dbid: string;
}

export const DEFAULT_SETTINGS: StoreSettings = {
  free_delivery_min: 3000,
  delivery_fee_in: 60,
  delivery_fee_out: 120,
  whatsapp_number: "",
  shop_notice: "",
  business_name: "",
  business_address: "",
  business_phone: "",
  business_email: "",
  business_dbid: "",
};

export interface BusinessProfile {
  name: string;
  address: string;
  phone: string;
  email: string;
  dbid: string;
}

export function extractBusinessProfile(settings: StoreSettings): BusinessProfile {
  return {
    name: settings.business_name.trim(),
    address: settings.business_address.trim(),
    phone: settings.business_phone.trim(),
    email: settings.business_email.trim(),
    dbid: settings.business_dbid.trim(),
  };
}

export async function getStoreSettings(db: D1Database): Promise<StoreSettings> {
  const { results } = await db
    .prepare("SELECT key, value FROM store_settings")
    .all<{ key: string; value: string }>();

  const map = new Map<string, string>();
  for (const r of results ?? []) {
    map.set(r.key, r.value);
  }

  const num = (key: string, fallback: number) => {
    const raw = map.get(key);
    const parsed = raw !== undefined && raw.trim() !== "" ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : fallback;
  };

  return {
    free_delivery_min: num("free_delivery_min", DEFAULT_SETTINGS.free_delivery_min),
    delivery_fee_in: num("delivery_fee_in", DEFAULT_SETTINGS.delivery_fee_in),
    delivery_fee_out: num("delivery_fee_out", DEFAULT_SETTINGS.delivery_fee_out),
    whatsapp_number: (map.get("whatsapp_number") ?? "").trim(),
    shop_notice: (map.get("shop_notice") ?? "").trim(),
    business_name: (map.get("business_name") ?? "").trim(),
    business_address: (map.get("business_address") ?? "").trim(),
    business_phone: (map.get("business_phone") ?? "").trim(),
    business_email: (map.get("business_email") ?? "").trim(),
    business_dbid: (map.get("business_dbid") ?? "").trim(),
  };
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return Response.json(
    details ? { error: message, details } : { error: message },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

const textEncoder = new TextEncoder();

/**
 * Truncates search terms below Cloudflare D1's 50-byte LIKE pattern limit
 * and escapes SQLite LIKE wildcards (`%`, `_`, `\`).
 */
export function buildSafeSqlLikePattern(raw: string, maxBytes = 46): string {
  const cleaned = raw.trim().toLowerCase().replace(/[\\%_]/g, "\\$&");
  if (!cleaned) return "%%";
  const bytes = textEncoder.encode(cleaned);
  if (bytes.length <= maxBytes) return `%${cleaned}%`;
  let end = cleaned.length;
  while (end > 0 && textEncoder.encode(cleaned.slice(0, end)).length > maxBytes) {
    end -= 1;
  }
  const truncated = cleaned.slice(0, end).replace(/\\$/, "");
  return `%${truncated}%`;
}

export interface LiveCatalogResult {
  ok: boolean;
  products: PublicProductDTO[];
  settings: StoreSettings;
  error?: string;
}

export interface LiveProductResult {
  ok: boolean;
  product: PublicProductDTO | null;
  related: PublicProductDTO[];
  settings: StoreSettings;
  error?: string;
}

export interface LiveSitemapProduct {
  slug: string;
  updatedAt: string;
}

/**
 * Loads live active products + variants + store settings directly from D1.
 * Never falls back to stale bundled prices/stock when DB fails or is unavailable.
 */
export async function loadLivePublicCatalog(): Promise<LiveCatalogResult> {
  try {
    const db = await getDB();
    const [{ results }, settings] = await Promise.all([
      db
        .prepare(
          `SELECT ${PUBLIC_PRODUCT_COLUMNS} FROM products WHERE active = 1 ORDER BY sort_order ASC, id DESC`
        )
        .all<PublicProductRow>(),
      getStoreSettings(db),
    ]);
    const rows = results ?? [];
    const variantsMap = await fetchPublicVariantsByProductIds(
      db,
      rows.map((r) => r.id)
    );
    return {
      ok: true,
      products: rows.map((row) => mapPublicProductRow(row, variantsMap.get(row.id) ?? [])),
      settings,
    };
  } catch (err) {
    console.error("loadLivePublicCatalog failed:", err);
    return {
      ok: false,
      products: [],
      settings: DEFAULT_SETTINGS,
      error: "Live catalog could not be loaded.",
    };
  }
}

export async function loadLivePublicProductBySlug(slug: string): Promise<LiveProductResult> {
  try {
    const clean = slug.trim().toLowerCase();
    if (!clean) {
      return { ok: true, product: null, related: [], settings: DEFAULT_SETTINGS };
    }
    const db = await getDB();
    const [row, settings] = await Promise.all([
      db
        .prepare(
          `SELECT ${PUBLIC_PRODUCT_COLUMNS} FROM products WHERE slug = ? AND active = 1 LIMIT 1`
        )
        .bind(clean)
        .first<PublicProductRow>(),
      getStoreSettings(db),
    ]);

    if (!row) {
      return { ok: true, product: null, related: [], settings };
    }

    const { results: relatedRows } = await db
      .prepare(
        `SELECT ${PUBLIC_PRODUCT_COLUMNS} FROM products
         WHERE active = 1 AND is_bms = 0 AND id != ?
           AND (category = ? OR (min_age <= ? AND max_age >= ?))
         ORDER BY CASE WHEN category = ? THEN 0 ELSE 1 END, sort_order ASC, id DESC
         LIMIT 4`
      )
      .bind(row.id, row.category, row.max_age, row.min_age, row.category)
      .all<PublicProductRow>();

    const allRows = [row, ...(relatedRows ?? [])];
    const variantsMap = await fetchPublicVariantsByProductIds(
      db,
      allRows.map((r) => r.id)
    );

    return {
      ok: true,
      product: mapPublicProductRow(row, variantsMap.get(row.id) ?? []),
      related: (relatedRows ?? []).map((r) => mapPublicProductRow(r, variantsMap.get(r.id) ?? [])),
      settings,
    };
  } catch (err) {
    console.error("loadLivePublicProductBySlug failed:", err);
    return {
      ok: false,
      product: null,
      related: [],
      settings: DEFAULT_SETTINGS,
      error: "Live product details could not be loaded.",
    };
  }
}

export async function loadLiveSitemapProducts(): Promise<{
  ok: boolean;
  items: LiveSitemapProduct[];
}> {
  try {
    const db = await getDB();
    const { results } = await db
      .prepare("SELECT slug, updated_at FROM products WHERE active = 1 ORDER BY sort_order ASC, id DESC")
      .all<{ slug: string; updated_at: string }>();
    return {
      ok: true,
      items: (results ?? []).map((r) => ({ slug: r.slug, updatedAt: r.updated_at })),
    };
  } catch (err) {
    console.error("loadLiveSitemapProducts failed:", err);
    return { ok: false, items: [] };
  }
}
