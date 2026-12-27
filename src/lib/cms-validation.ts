import { z } from "zod";
import { normalizeBDPhone } from "./format";

export const CATEGORY_VALUES = [
  "Clothing",
  "Diapering",
  "Bath",
  "Toys",
  "Nursery",
  "Travel",
] as const;

export const ORDER_STATUS_VALUES = [
  "pending",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUS_VALUES)[number];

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
    (v) => v.startsWith("/") || v.startsWith("https://") || v.startsWith("http://"),
    "Use a relative path (e.g. /products/p1.jpg) or an https:// URL"
  );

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
    stock: z.coerce.number().int().min(0, "Stock cannot be negative").max(100000),
    minAge: z.coerce.number().int().min(0).max(5),
    maxAge: z.coerce.number().int().min(0).max(5),
    material: z.string().trim().max(120).default(""),
    sizes: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    description: z.string().trim().max(800).default(""),
    image: safeImageUrl,
    gallery: z.array(safeImageUrl).max(8).optional().default([]),
    featured: z.boolean().default(false),
    active: z.boolean().default(true),
    sortOrder: z.coerce.number().int().min(0).max(10000).optional().default(100),
  })
  .refine((data) => data.maxAge >= data.minAge, {
    message: "Max age must be greater than or equal to min age",
    path: ["maxAge"],
  });

export const productPatchSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .transform((v) => slugifyProduct(v))
      .optional(),
    category: z.enum(CATEGORY_VALUES).optional(),
    price: z.coerce.number().int().min(1).max(500000).optional(),
    compareAtPrice: z
      .union([z.coerce.number().int().min(1).max(500000), z.literal(""), z.null()])
      .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : null))
      .optional(),
    stock: z.coerce.number().int().min(0).max(100000).optional(),
    minAge: z.coerce.number().int().min(0).max(5).optional(),
    maxAge: z.coerce.number().int().min(0).max(5).optional(),
    material: z.string().trim().max(120).optional(),
    sizes: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    description: z.string().trim().max(800).optional(),
    image: safeImageUrl.optional(),
    gallery: z.array(safeImageUrl).max(8).optional(),
    featured: z.boolean().optional(),
    active: z.boolean().optional(),
    sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .refine(
    (d) =>
      d.minAge === undefined || d.maxAge === undefined || d.maxAge >= d.minAge,
    { message: "Max age must be greater than or equal to min age", path: ["maxAge"] }
  );

export const createOrderSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(120),
  phone: z
    .string()
    .transform((v) => normalizeBDPhone(v))
    .refine((v) => /^01[3-9]\d{8}$/.test(v), "Enter a valid 11-digit BD mobile number"),
  addr: z.string().trim().min(10, "Enter your full address").max(400),
  area: z.enum(["in", "out"]),
  pay: z.enum(["Cash on delivery", "bKash (demo)", "Nagad (demo)", "Card (demo)", "bKash", "Nagad", "Card"]),
  giftNote: z.string().trim().max(240).optional().default(""),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        size: z.string().trim().max(40).optional().default(""),
        qty: z.coerce.number().int().min(1).max(50),
      })
    )
    .min(1, "Bag is empty")
    .max(30),
});

export const orderPatchSchema = z.object({
  status: z.enum(ORDER_STATUS_VALUES).optional(),
  adminNote: z.string().trim().max(500).optional(),
  eventNote: z.string().trim().max(240).optional(),
});

export const settingsSchema = z.object({
  free_delivery_min: z.coerce.number().int().min(0).max(100000),
  delivery_fee_in: z.coerce.number().int().min(0).max(5000),
  delivery_fee_out: z.coerce.number().int().min(0).max(5000),
  whatsapp_number: z.string().trim().max(24).default(""),
  shop_notice: z.string().trim().max(180).default(""),
});

export const loginSchema = z.object({
  password: z.string().min(1, "Enter your password").max(200),
});
