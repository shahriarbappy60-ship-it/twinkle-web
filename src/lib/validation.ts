import { z } from "zod";
import { normalizeBDPhone } from "./format";

export const checkoutSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(120, "Name is too long"),
  phone: z
    .string()
    .transform((v) => normalizeBDPhone(v))
    .refine((v) => /^01[3-9]\d{8}$/.test(v), "Enter a valid 11-digit BD mobile number"),
  addr: z.string().trim().min(10, "Enter your full address").max(400, "Address is too long"),
  area: z.enum(["in", "out"]),
  pay: z.enum(["Cash on delivery"], {
    error: "Only Cash on delivery is currently supported",
  }),
});

export const trackSchema = z.object({
  orderNo: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase().replace(/^TW[-\s]*/i, "").trim())
    .refine((v) => v.length >= 4, "Enter your order number"),
  phone: z
    .string()
    .transform((v) => normalizeBDPhone(v))
    .refine((v) => /^01[3-9]\d{8}$/.test(v), "Enter the mobile number used at checkout"),
});

export const trackTokenSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[0-9a-f]{32}$/, "Invalid order link token");

export type CheckoutInput = z.input<typeof checkoutSchema>;
