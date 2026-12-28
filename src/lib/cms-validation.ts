import { z } from "zod";
import { normalizeBDPhone } from "./format";

export const CATEGORY_VALUES = [
  "Care",
  "Feeding",
  "Clothing",
  "Toys",
  "Accessories",
  "Nutrition",
] as const;

function isValidIsoDate(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const optionalExpiryDateSchema = z
  .union([z.string().trim(), z.null()])
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || isValidIsoDate(v), {
    message: "Expiry date must be in YYYY-MM-DD format",
  })
  .optional();

export const RIBBON_VALUES = [
  "indigo",
  "periwinkle",
  "blush",
  "cloud",
] as const;

export type GiftRibbon = "" | (typeof RIBBON_VALUES)[number];

export const ORDER_STATUS_VALUES = [
  "pending",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUS_VALUES)[number];

export const PAYMENT_STATUS_VALUES = [
  "unpaid",
  "paid",
  "partial",
  "refunded",
  "failed",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUS_VALUES)[number];

export const RETURN_STATUS_VALUES = [
  "none",
  "requested",
  "received_sellable",
  "received_damaged",
  "rejected",
] as const;

export type ReturnStatus = (typeof RETURN_STATUS_VALUES)[number];

/**
 * Strict linear status flow (no skipping):
 * pending -> confirmed -> packed -> shipped -> delivered
 * Cancel allowed only before shipped (pending, confirmed, packed).
 */
export const ALLOWED_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export const ALLOWED_RETURN_TRANSITIONS: Record<ReturnStatus, readonly ReturnStatus[]> = {
  none: ["requested", "received_sellable", "received_damaged"],
  requested: ["received_sellable", "received_damaged", "rejected"],
  received_sellable: [],
  received_damaged: [],
  rejected: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return true;
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

export function canTransitionReturnStatus(
  orderStatus: OrderStatus,
  from: ReturnStatus,
  to: ReturnStatus
): boolean {
  if (from === to) return true;
  if (orderStatus !== "shipped" && orderStatus !== "delivered") return false;
  return ALLOWED_RETURN_TRANSITIONS[from].includes(to);
}

export function slugifyProduct(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

const safeImageUrl = z
  .string()
  .trim()
  .min(1, "Image URL is required")
  .refine(
    (v) => (v.startsWith("/") && !v.startsWith("//")) || v.startsWith("https://"),
    "Use a relative path (e.g. /products/p1.jpg) or an https:// URL"
  );

export const variantInputSchema = z.object({
  size: z.string().trim().min(1, "Size name is required").max(40),
  sku: z.string().trim().max(64).optional().default(""),
  stock: z.coerce.number().int().min(0, "Stock cannot be negative").max(100000),
});

function hasUniqueVariants(variants: { size: string }[] | undefined): boolean {
  if (!variants) return true;
  const seen = new Set<string>();
  for (const v of variants) {
    const key = v.size.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

function hasUniqueSizeStrings(sizes: string[] | undefined): boolean {
  if (!sizes) return true;
  const seen = new Set<string>();
  for (const s of sizes) {
    const key = s.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

export const productInputSchema = z
  .object({
    name: z.string().trim().min(2, "Enter product name").max(120),
    slug: z
      .string()
      .trim()
      .max(80)
      .optional()
      .transform((v) => (v ? slugifyProduct(v) : "")),
    category: z.enum(CATEGORY_VALUES),
    price: z.coerce.number().int().min(1, "Price must be at least ৳1").max(500000),
    compareAtPrice: z
      .union([z.coerce.number().int().min(1).max(500000), z.literal(""), z.null()])
      .optional()
      .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : null)),
    costPrice: z.coerce.number().int().min(0, "Cost cannot be negative").max(500000).optional().default(0),
    stock: z.coerce.number().int().min(0, "Stock cannot be negative").max(100000).optional().default(0),
    minAge: z.coerce.number().int().min(0).max(5),
    maxAge: z.coerce.number().int().min(0).max(5),
    material: z.string().trim().max(120).default(""),
    sizes: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    variants: z.array(variantInputSchema).max(20).optional(),
    description: z.string().trim().max(800).default(""),
    image: safeImageUrl,
    gallery: z.array(safeImageUrl).max(8).optional().default([]),
    netWeight: z.string().trim().max(40).optional().default(""),
    expiryDate: optionalExpiryDateSchema,
    isBms: z.boolean().optional().default(false),
    featured: z.boolean().default(false),
    active: z.boolean().default(true),
    sortOrder: z.coerce.number().int().min(0).max(10000).optional().default(100),
  })
  .refine((data) => data.maxAge >= data.minAge, {
    message: "Max age must be greater than or equal to min age",
    path: ["maxAge"],
  })
  .refine((data) => hasUniqueVariants(data.variants), {
    message: "Variant size names must be unique",
    path: ["variants"],
  })
  .refine((data) => hasUniqueSizeStrings(data.sizes), {
    message: "Size names must be unique",
    path: ["sizes"],
  })
  .refine(
    (data) =>
      data.isBms ||
      data.compareAtPrice == null ||
      data.compareAtPrice > data.price,
    {
      message: "Original price must be higher than selling price",
      path: ["compareAtPrice"],
    }
  );

export const productPatchSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .transform((v) => slugifyProduct(v))
      .pipe(z.string().min(1, "Enter a valid slug"))
      .optional(),
    category: z.enum(CATEGORY_VALUES).optional(),
    price: z.coerce.number().int().min(1).max(500000).optional(),
    compareAtPrice: z
      .union([z.coerce.number().int().min(1).max(500000), z.literal(""), z.null()])
      .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : null))
      .optional(),
    costPrice: z.coerce.number().int().min(0, "Cost cannot be negative").max(500000).optional(),
    stock: z.coerce.number().int().min(0, "Stock cannot be negative").max(100000).optional(),
    minAge: z.coerce.number().int().min(0).max(5).optional(),
    maxAge: z.coerce.number().int().min(0).max(5).optional(),
    material: z.string().trim().max(120).optional(),
    sizes: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    variants: z.array(variantInputSchema).max(20).optional(),
    description: z.string().trim().max(800).optional(),
    image: safeImageUrl.optional(),
    gallery: z.array(safeImageUrl).max(8).optional(),
    netWeight: z.string().trim().max(40).optional(),
    expiryDate: optionalExpiryDateSchema,
    isBms: z.boolean().optional(),
    featured: z.boolean().optional(),
    active: z.boolean().optional(),
    sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .refine(
    (d) =>
      d.minAge === undefined || d.maxAge === undefined || d.maxAge >= d.minAge,
    { message: "Max age must be greater than or equal to min age", path: ["maxAge"] }
  )
  .refine((d) => hasUniqueVariants(d.variants), {
    message: "Variant size names must be unique",
    path: ["variants"],
  })
  .refine((d) => hasUniqueSizeStrings(d.sizes), {
    message: "Size names must be unique",
    path: ["sizes"],
  })
  .refine(
    (d) =>
      d.isBms === true ||
      d.compareAtPrice == null ||
      d.price === undefined ||
      d.compareAtPrice > d.price,
    {
      message: "Original price must be higher than selling price",
      path: ["compareAtPrice"],
    }
  );

export const createOrderSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
  turnstileToken: z
    .string({ error: "Please complete human verification" })
    .trim()
    .min(1, "Please complete human verification")
    .max(2048),
  name: z
    .string({ error: "Enter your full name" })
    .trim()
    .min(2, "Enter your full name")
    .max(120, "Name is too long"),
  phone: z
    .string({ error: "Enter a valid 11-digit BD mobile number" })
    .transform((v) => normalizeBDPhone(v))
    .refine((v) => /^01[3-9]\d{8}$/.test(v), "Enter a valid 11-digit BD mobile number"),
  addr: z
    .string({ error: "Enter your full address" })
    .trim()
    .min(10, "Enter your full address")
    .max(400, "Address is too long"),
  area: z.enum(["in", "out"], {
    error: "Select a delivery area (Inside or Outside Dhaka)",
  }),
  pay: z.enum(["Cash on delivery"], {
    error: "Cash on delivery is the only supported payment method",
  }),
  giftRibbon: z.enum(["", ...RIBBON_VALUES]).optional().default(""),
  giftNote: z.string().trim().max(240, "Gift note is too long").optional().default(""),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive("Invalid product"),
        size: z.string().trim().max(40).optional().default(""),
        qty: z.coerce
          .number({ error: "Enter a valid quantity" })
          .int("Quantity must be a whole number")
          .min(1, "Quantity must be at least 1")
          .max(50, "Maximum 50 per item"),
        isGift: z.boolean().optional().default(false),
      }),
      { error: "Bag is empty" }
    )
    .min(1, "Bag is empty")
    .max(30, "Maximum 30 different items per order"),
});

export const orderPatchSchema = z.object({
  status: z.enum(ORDER_STATUS_VALUES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUS_VALUES).optional(),
  returnStatus: z.enum(RETURN_STATUS_VALUES).optional(),
  adminNote: z.string().trim().max(500).optional(),
  eventNote: z.string().trim().max(240).optional(),
});

export const settingsSchema = z.object({
  free_delivery_min: z.coerce.number().int().min(0).max(100000),
  delivery_fee_in: z.coerce.number().int().min(0).max(5000),
  delivery_fee_out: z.coerce.number().int().min(0).max(5000),
  whatsapp_number: z.string().trim().max(24).default(""),
  shop_notice: z.string().trim().max(180).default(""),
  business_name: z.string().trim().max(120).optional(),
  business_address: z.string().trim().max(280).optional(),
  business_phone: z.string().trim().max(32).optional(),
  business_email: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid business email")
    .optional(),
  business_dbid: z.string().trim().max(64).optional(),
});

export const loginSchema = z.object({
  password: z.string().min(1, "Enter your password").max(200),
});
