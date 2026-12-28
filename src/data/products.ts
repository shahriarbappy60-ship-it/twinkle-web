export type CategoryName =
  | "Care"
  | "Feeding"
  | "Clothing"
  | "Toys"
  | "Accessories"
  | "Nutrition";

export interface Product {
  id: number;
  slug: string;
  name: string;
  category: CategoryName;
  price: number;
  minAge: number;
  maxAge: number;
  material: string;
  sizes: string[];
  description: string;
  image: string;
  netWeight?: string;
  expiryDate?: string | null;
  isBms?: boolean;
  featured?: boolean;
}

export interface CategoryInfo {
  name: CategoryName;
  cover: string;
}

export const CATEGORIES: CategoryInfo[] = [
  { name: "Care", cover: "/products/p5.jpg" },
  { name: "Feeding", cover: "/products/p33.svg" },
  { name: "Clothing", cover: "/products/p1.jpg" },
  { name: "Toys", cover: "/products/p9.jpg" },
  { name: "Accessories", cover: "/products/p12.jpg" },
  { name: "Nutrition", cover: "/products/p29.svg" },
];

export const RIBBONS = [
  { id: "indigo", label: "Indigo", hex: "#485B95" },
  { id: "periwinkle", label: "Periwinkle", hex: "#677DB9" },
  { id: "blush", label: "Blush", hex: "#E7BAC2" },
  { id: "cloud", label: "Cloud", hex: "#CBD5EB" },
] as const;

export type RibbonId = (typeof RIBBONS)[number]["id"];

/**
 * Fallback static product definitions aligned with migration 0021 (9 complete real-photo SKUs).
 * Live storefront always loads active products from Cloudflare D1.
 */
export const PRODUCTS: Product[] = [
  // Huggies — Diapers (complete real studio photos)
  { id: 102, slug: "huggies-dry-tape-nb-36", name: "Huggies Dry Tape NB (36 pcs)", category: "Care", price: 990, minAge: 0, maxAge: 0, material: "Xtra Dry Layer · Tape diaper", sizes: ["NB (Up to 5 kg)"], description: "Huggies Dry Tape newborn diapers (Up to 5 kg, 36 pcs) with Xtra Dry Layer for up to 2x faster absorption, dry protection, and a soft, gentle feel.", image: "/products/huggies-dry-tape-nb-36.jpg", netWeight: "36 pcs", featured: true },
  { id: 103, slug: "huggies-natural-soft-pre-tape-nb-32", name: "Huggies Natural Soft Pre Tape NB (32 pcs)", category: "Care", price: 990, minAge: 0, maxAge: 0, material: "Cloud Soft Bed · Navel cut tape", sizes: ["NB (Up to 5 kg)"], description: "Huggies Natural Soft Premium Tape newborn diapers (0–5 kg, 32 pcs) with Cloud Soft Bed, navel cut design for newborns, and runny poo absorption.", image: "/products/huggies-natural-soft-nb-32.jpg", netWeight: "32 pcs", featured: true },
  { id: 106, slug: "huggies-wonder-pants-s-40", name: "Huggies Wonder Pants S (40 pcs)", category: "Care", price: 1045, minAge: 0, maxAge: 1, material: "5-in-1 comfort · Triple leak guard", sizes: ["S (4–8 kg)"], description: "Huggies Complete Comfort Wonder Pants for babies 4–8 kg (40 pcs) with 5-in-1 comfort, bubble softness & breathable core, up to 12 hours absorption, and triple leak guard for a 360° comfy fit.", image: "/products/huggies-wonder-pants-s-40.jpg", netWeight: "40 pcs", featured: true },

  // Baby Wipes (complete real studio photos)
  { id: 124, slug: "supermom-premium-mild-baby-wipes-120", name: "Supermom Premium Mild Baby Wipes (120 pcs)", category: "Care", price: 235, minAge: 0, maxAge: 5, material: "pH-balanced · Alcohol, soap & paraben free", sizes: ["120 pcs"], description: "Supermom Premium Mild Baby Wipes (120 pcs) — suitable from 0 months. pH-balanced formula with Aloe Vera extract and enriched with baby lotion. Alcohol, soap & paraben free for gentle everyday cleansing.", image: "/products/supermom-premium-mild-baby-wipes-120.jpg", netWeight: "120 pcs", featured: true },
  { id: 125, slug: "kinder-baby-wet-wipes-pouch-120", name: "Kinder Baby Wet Wipes Pouch (120 pcs)", category: "Care", price: 240, minAge: 0, maxAge: 5, material: "Aloe Vera & Vitamin E · Alcohol & paraben free", sizes: ["120 pcs"], description: "Kinder Baby Wet Wipes Pouch (120 pcs) — gentle cleansing for delicate baby skin. Enriched with Aloe Vera Leaf Extract & Vitamin E in an alcohol-free and paraben-free formula. Microbiologically tested, thick soft sheets that retain moisture longer with a light refreshing fragrance in a convenient resealable pouch. Sheet size: 140 (±10) × 130 (±10) mm.", image: "/products/kinder-baby-wet-wipes-pouch-120.jpg", netWeight: "120 pcs", featured: true },
  { id: 126, slug: "fresh-happy-nappy-baby-wipes-120", name: "Fresh Happy Nappy Baby Wipes (120 pcs)", category: "Care", price: 225, minAge: 0, maxAge: 5, material: "pH-balanced · Soft & durable pouch pack", sizes: ["120 pcs"], description: "Fresh Happy Nappy Baby Wipes (Pouch Pack, 120 pcs) — soft and durable sheets for mild, gentle cleaning. pH-balanced formula with large 200 × 150 mm sheets.", image: "/products/fresh-happy-nappy-baby-wipes-120.jpg", netWeight: "120 pcs", featured: true },
  { id: 127, slug: "savlon-twinkle-baby-wipes-120", name: "Savlon Twinkle Baby Wipes Pouch (120 pcs)", category: "Care", price: 259, minAge: 0, maxAge: 5, material: "Soft cotton · Alcohol & paraben free", sizes: ["120 pcs"], description: "Savlon Twinkle Baby Wipes Pouch (120 pcs) — soft cotton wipes enriched with Aloe Vera and Vitamin E, mild fragrance, and pH-balanced alcohol-free & paraben-free formula. Dermatologically and microbiologically tested, convenient flip-top lid pouch. Made in Bangladesh.", image: "/products/savlon-twinkle-baby-wipes-120.jpg", netWeight: "120 pcs", featured: true },
  { id: 128, slug: "fresh-happy-nappy-baby-wipes-jar-120", name: "Fresh Happy Nappy Baby Wipes Jar (120 pcs)", category: "Care", price: 180, minAge: 0, maxAge: 5, material: "pH-balanced · Soft & durable jar pack", sizes: ["120 pcs"], description: "Fresh Happy Nappy Baby Wipes (Jar, 120 pcs) — soft and durable sheets for mild, gentle cleaning. pH-balanced, 0% alcohol-free formula in a convenient resealable jar.", image: "/products/fresh-happy-nappy-baby-wipes-jar-120.jpg", netWeight: "120 pcs", featured: true },
  { id: 129, slug: "supermom-baby-wipes-canister-jar-120", name: "Supermom Baby Wipes Canister Jar (120 pcs)", category: "Care", price: 200, minAge: 0, maxAge: 5, material: "Alcohol-free · Hypoallergenic · Dermatologically tested", sizes: ["120 pcs"], description: "Supermom Baby Wipes Canister Jar (120 pcs) — soft, durable, skin-friendly fabric enriched with gentle lotion to keep baby skin hydrated. Alcohol-free, hypoallergenic, dermatologically tested with a mild baby-safe scent. Suitable for newborns and sensitive skin.", image: "/products/supermom-baby-wipes-canister-jar-120.jpg", netWeight: "120 pcs", featured: true },
];
