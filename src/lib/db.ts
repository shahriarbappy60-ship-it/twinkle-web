import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { CategoryName, Product } from "@/data/products";
import type { OrderStatus, PaymentStatus, ReturnStatus } from "./cms-validation";

export interface RuntimeEnv {
  DB?: D1Database;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
}

export async function getRuntimeEnv(): Promise<RuntimeEnv> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    return (ctx.env as unknown as RuntimeEnv) ?? {};
  } catch {
    return {
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
      SESSION_SECRET: process.env.SESSION_SECRET,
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
  "id, slug, name, category, price, compare_at_price, stock, min_age, max_age, material, sizes_json, description, image_url, gallery_json, featured";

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
}

/** Public-facing order DTO — strictly excludes adminNote, restocked, and item unitCost. */
export interface PublicOrderDTO {
  no: string;
  accessToken?: string;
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
}

export interface AdminOrderDTO {
  id: number;
  orderNo: string;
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
  if (productIds.length === 0) return map;

  const placeholders = productIds.map(() => "?").join(",");
  const { results } = await db
    .prepare(
      `SELECT id, product_id, size, stock FROM product_variants WHERE product_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC`
    )
    .bind(...productIds)
    .all<PublicVariantRow>();

  for (const r of results ?? []) {
    const list = map.get(r.product_id) ?? [];
    list.push({ id: r.id, size: r.size, stock: r.stock });
    map.set(r.product_id, list);
  }
  return map;
}

export async function fetchAdminVariantsByProductIds(
  db: D1Database,
  productIds: number[]
): Promise<Map<number, AdminVariantDTO[]>> {
  const map = new Map<number, AdminVariantDTO[]>();
  if (productIds.length === 0) return map;

  const placeholders = productIds.map(() => "?").join(",");
  const { results } = await db
    .prepare(
      `SELECT id, product_id, size, sku, stock, sort_order FROM product_variants WHERE product_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC`
    )
    .bind(...productIds)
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
    compareAtPrice: row.compare_at_price ?? null,
    stock,
    minAge: row.min_age,
    maxAge: row.max_age,
    material: row.material,
    sizes,
    variants,
    description: row.description,
    image: row.image_url,
    gallery: safeJsonStringArray(row.gallery_json),
    featured: row.featured === 1,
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
    compareAtPrice: row.compare_at_price ?? null,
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
    featured: row.featured === 1,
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
}

export const DEFAULT_SETTINGS: StoreSettings = {
  free_delivery_min: 3000,
  delivery_fee_in: 60,
  delivery_fee_out: 120,
  whatsapp_number: "",
  shop_notice: "",
};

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
    const parsed = raw !== undefined ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : fallback;
  };

  return {
    free_delivery_min: num("free_delivery_min", DEFAULT_SETTINGS.free_delivery_min),
    delivery_fee_in: num("delivery_fee_in", DEFAULT_SETTINGS.delivery_fee_in),
    delivery_fee_out: num("delivery_fee_out", DEFAULT_SETTINGS.delivery_fee_out),
    whatsapp_number: map.get("whatsapp_number") ?? "",
    shop_notice: map.get("shop_notice") ?? "",
  };
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return Response.json(
    details ? { error: message, details } : { error: message },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}
