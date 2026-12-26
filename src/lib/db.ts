import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { CategoryName, Product } from "@/data/products";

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

export interface ProductRow {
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
  active: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProductDTO extends Product {
  stock: number;
  compareAtPrice: number | null;
  gallery: string[];
  active: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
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

export function mapProductRow(row: ProductRow): ProductDTO {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    price: row.price,
    compareAtPrice: row.compare_at_price ?? null,
    stock: row.stock,
    minAge: row.min_age,
    maxAge: row.max_age,
    material: row.material,
    sizes: safeJsonStringArray(row.sizes_json),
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
