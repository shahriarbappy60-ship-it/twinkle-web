export const HOSPITAL_GROUPS = [
  { label: "Diapering", ids: [101, 103] },
  { label: "Clothing", ids: [210, 213, 214] },
  { label: "Care & Bath", ids: [201, 202, 203, 204] },
  { label: "Heading Home", ids: [221, 222] },
] as const;

export const STAGE_NOTES = [
  "Soft layers and calm essentials for the first twelve weeks.",
  "Breathable outfits and gentle play as little hands reach out.",
  "Comfy movers and wipe-clean staples for sitting and crawling.",
  "Everyday tees, pull-ups and chunky wood play for first steps.",
  "Play-ready cotton and soft pyjamas for curious days.",
  "Comfortable nights and open-ended play up to five years.",
] as const;

export interface DeliveryFeeSettings {
  free_delivery_min: number;
  delivery_fee_in: number;
  delivery_fee_out: number;
}

export const DEFAULT_DELIVERY_FEES: DeliveryFeeSettings = {
  free_delivery_min: 3000,
  delivery_fee_in: 60,
  delivery_fee_out: 120,
};

export function getFaqItems(
  fees: DeliveryFeeSettings = DEFAULT_DELIVERY_FEES
): readonly (readonly [string, string])[] {
  const freeMin = fees.free_delivery_min.toLocaleString("en-IN");
  return [
    ["Is checkout live?", "Yes. We currently accept Cash on Delivery (COD) across Bangladesh. Every order receives a unique reference (TW-XXXXXX) and sequential invoice number (TW-INV-XXXXXX)."],
    ["When is delivery free?", `Automatically free across Bangladesh from ৳${freeMin}. Below that, ৳${fees.delivery_fee_in} inside Dhaka and ৳${fees.delivery_fee_out} outside.`],
    ["Do I need an account?", "No. Quick guest checkout is built in."],
    ["What is the return policy?", "7-day returns on unused clothing, toys, accessories, and nursery textiles with original tags. Opened hygiene, baby food, milk/formula, feeding, and personal-care items are excluded unless damaged, expired, defective, or incorrectly delivered."],
    ["Where is my data kept?", "Your bag, saved items, checklist, and Grow With Me date stay privately inside your browser. Placed orders are stored securely on our server for delivery, with masked tracking and invoice links."],
  ];
}

export const FAQ_ITEMS = getFaqItems(DEFAULT_DELIVERY_FEES);
