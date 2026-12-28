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
  { name: "Care", cover: "/products/huggies-wonder-pants.jpg" },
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
 * Fallback static product definitions aligned with migration 0013 (Huggies real SKUs, Price Min).
 * Live storefront always loads active products from Cloudflare D1.
 */
export const PRODUCTS: Product[] = [
  // Huggies — NB (Up to 5 kg)
  { id: 101, slug: "huggies-dry-tape-nb-20", name: "Huggies Dry Tape NB (20 pcs)", category: "Care", price: 580, minAge: 0, maxAge: 0, material: "Breathable soft core · Tape diaper", sizes: ["NB (Up to 5 kg)"], description: "Huggies Dry Tape newborn diapers for babies up to 5 kg. Pack of 20 pcs.", image: "/products/huggies-dry-tape.jpg", netWeight: "20 pcs" },
  { id: 102, slug: "huggies-dry-tape-nb-36", name: "Huggies Dry Tape NB (36 pcs)", category: "Care", price: 990, minAge: 0, maxAge: 0, material: "Xtra Dry Layer · Tape diaper", sizes: ["NB (Up to 5 kg)"], description: "Huggies Dry Tape newborn diapers (Up to 5 kg, 36 pcs) with Xtra Dry Layer for up to 2x faster absorption, dry protection, and a soft, gentle feel.", image: "/products/huggies-dry-tape-nb-36.jpg", netWeight: "36 pcs", featured: true },
  { id: 103, slug: "huggies-natural-soft-pre-tape-nb-32", name: "Huggies Natural Soft Pre Tape NB (32 pcs)", category: "Care", price: 990, minAge: 0, maxAge: 0, material: "Cloud Soft Bed · Navel cut tape", sizes: ["NB (Up to 5 kg)"], description: "Huggies Natural Soft Premium Tape newborn diapers (0–5 kg, 32 pcs) with Cloud Soft Bed, navel cut design for newborns, and runny poo absorption.", image: "/products/huggies-natural-soft-nb-32.jpg", netWeight: "32 pcs", featured: true },

  // Huggies — S (4–8 kg)
  { id: 104, slug: "huggies-comfy-pants-s-5", name: "Huggies Comfy Pants S (5 pcs)", category: "Care", price: 160, minAge: 0, maxAge: 1, material: "Soft stretchy waistband · Pants", sizes: ["S (4–8 kg)"], description: "Huggies Comfy Pants small trial pack for babies 4–8 kg. Pack of 5 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "5 pcs" },
  { id: 105, slug: "huggies-natural-soft-pre-tape-s-30", name: "Huggies Natural Soft Pre Tape S (30 pcs)", category: "Care", price: 995, minAge: 0, maxAge: 1, material: "Ultra-soft gentle liner · Tape diaper", sizes: ["S (4–8 kg)"], description: "Huggies Natural Soft Pre Tape diapers for babies 4–8 kg. Pack of 30 pcs.", image: "/products/huggies-natural-soft.jpg", netWeight: "30 pcs" },
  { id: 106, slug: "huggies-wonder-pants-s-40", name: "Huggies Wonder Pants S (40 pcs)", category: "Care", price: 1045, minAge: 0, maxAge: 1, material: "Soft bubble bed · Pull-up pants", sizes: ["S (4–8 kg)"], description: "Huggies Wonder Pants for babies 4–8 kg. Pack of 40 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "40 pcs" },
  { id: 107, slug: "huggies-wonder-pants-s-86", name: "Huggies Wonder Pants S (86 pcs)", category: "Care", price: 2124, minAge: 0, maxAge: 1, material: "Soft bubble bed · Pull-up pants", sizes: ["S (4–8 kg)"], description: "Huggies Wonder Pants value pack for babies 4–8 kg. Pack of 86 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "86 pcs" },

  // Huggies — M (5–12 kg)
  { id: 108, slug: "huggies-comfy-pants-m-5", name: "Huggies Comfy Pants M (5 pcs)", category: "Care", price: 175, minAge: 1, maxAge: 2, material: "Soft stretchy waistband · Pants", sizes: ["M (5–12 kg)"], description: "Huggies Comfy Pants medium trial pack for babies 5–12 kg. Pack of 5 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "5 pcs" },
  { id: 109, slug: "huggies-comfy-pants-m-32", name: "Huggies Comfy Pants M (32 pcs)", category: "Care", price: 1220, minAge: 1, maxAge: 2, material: "Soft stretchy waistband · Pants", sizes: ["M (5–12 kg)"], description: "Huggies Comfy Pants for babies 5–12 kg. Pack of 32 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "32 pcs" },
  { id: 110, slug: "huggies-wonder-pants-m-32", name: "Huggies Wonder Pants M (32 pcs)", category: "Care", price: 915, minAge: 1, maxAge: 2, material: "Soft bubble bed · Pull-up pants", sizes: ["M (5–12 kg)"], description: "Huggies Wonder Pants for babies 5–12 kg. Pack of 32 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "32 pcs", featured: true },
  { id: 111, slug: "huggies-wonder-pants-m-50", name: "Huggies Wonder Pants M (50 pcs)", category: "Care", price: 1489, minAge: 1, maxAge: 2, material: "Soft bubble bed · Pull-up pants", sizes: ["M (5–12 kg)"], description: "Huggies Wonder Pants for babies 5–12 kg. Pack of 50 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "50 pcs" },
  { id: 112, slug: "huggies-wonder-pants-m-76", name: "Huggies Wonder Pants M (76 pcs)", category: "Care", price: 2499, minAge: 1, maxAge: 2, material: "Soft bubble bed · Pull-up pants", sizes: ["M (5–12 kg)"], description: "Huggies Wonder Pants value pack for babies 5–12 kg. Pack of 76 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "76 pcs" },

  // Huggies — L (9–14 kg)
  { id: 113, slug: "huggies-natural-soft-pre-tape-l-22", name: "Huggies Natural Soft Pre Tape L (22 pcs)", category: "Care", price: 850, minAge: 2, maxAge: 3, material: "Ultra-soft gentle liner · Tape diaper", sizes: ["L (9–14 kg)"], description: "Huggies Natural Soft Pre Tape diapers for babies 9–14 kg. Pack of 22 pcs.", image: "/products/huggies-natural-soft.jpg", netWeight: "22 pcs" },
  { id: 114, slug: "huggies-wonder-comfy-pants-l-24", name: "Huggies Wonder / Comfy Pants L (24 pcs)", category: "Care", price: 1000, minAge: 2, maxAge: 3, material: "Soft stretchy waistband · Pants", sizes: ["L (9–14 kg)"], description: "Huggies Wonder / Comfy Pants for babies 9–14 kg. Pack of 24 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "24 pcs" },
  { id: 115, slug: "huggies-wonder-pants-l-30", name: "Huggies Wonder Pants L (30 pcs)", category: "Care", price: 1040, minAge: 2, maxAge: 3, material: "Soft bubble bed · Pull-up pants", sizes: ["L (9–14 kg)"], description: "Huggies Wonder Pants for babies 9–14 kg. Pack of 30 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "30 pcs" },
  { id: 116, slug: "huggies-wonder-pants-l-42", name: "Huggies Wonder Pants L (42 pcs)", category: "Care", price: 1399, minAge: 2, maxAge: 3, material: "Soft bubble bed · Pull-up pants", sizes: ["L (9–14 kg)"], description: "Huggies Wonder Pants for babies 9–14 kg. Pack of 42 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "42 pcs", featured: true },
  { id: 117, slug: "huggies-wonder-pants-l-64", name: "Huggies Wonder Pants L (64 pcs)", category: "Care", price: 2499, minAge: 2, maxAge: 3, material: "Soft bubble bed · Pull-up pants", sizes: ["L (9–14 kg)"], description: "Huggies Wonder Pants value pack for babies 9–14 kg. Pack of 64 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "64 pcs" },

  // Huggies — XL (12–17 kg)
  { id: 118, slug: "huggies-wonder-comfy-pants-xl-24", name: "Huggies Wonder / Comfy Pants XL (24 pcs)", category: "Care", price: 980, minAge: 3, maxAge: 4, material: "Soft stretchy waistband · Pants", sizes: ["XL (12–17 kg)"], description: "Huggies Wonder / Comfy Pants for toddlers 12–17 kg. Pack of 24 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "24 pcs" },
  { id: 119, slug: "huggies-wonder-comfy-pants-xl-34", name: "Huggies Wonder / Comfy Pants XL (34 pcs)", category: "Care", price: 1402, minAge: 3, maxAge: 4, material: "Soft stretchy waistband · Pants", sizes: ["XL (12–17 kg)"], description: "Huggies Wonder / Comfy Pants for toddlers 12–17 kg. Pack of 34 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "34 pcs" },
  { id: 120, slug: "huggies-wonder-comfy-pants-xl-56", name: "Huggies Wonder / Comfy Pants XL (56 pcs)", category: "Care", price: 2145, minAge: 3, maxAge: 4, material: "Soft stretchy waistband · Pants", sizes: ["XL (12–17 kg)"], description: "Huggies Wonder / Comfy Pants value pack for toddlers 12–17 kg. Pack of 56 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "56 pcs" },

  // Huggies — XXL (15–25 kg)
  { id: 121, slug: "huggies-wonder-pants-xxl-24", name: "Huggies Wonder Pants XXL (24 pcs)", category: "Care", price: 1165, minAge: 4, maxAge: 5, material: "Soft bubble bed · Pull-up pants", sizes: ["XXL (15–25 kg)"], description: "Huggies Wonder Pants for toddlers 15–25 kg. Pack of 24 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "24 pcs" },
  { id: 122, slug: "huggies-natural-soft-pants-xxl-18", name: "Huggies Natural Soft Premium Pants XXL (18 pcs)", category: "Care", price: 1230, minAge: 4, maxAge: 5, material: "Ultra-soft gentle liner · Pants", sizes: ["XXL (15–25 kg)"], description: "Huggies Natural Soft Premium Pants for toddlers 15–25 kg. Pack of 18 pcs.", image: "/products/huggies-natural-soft.jpg", netWeight: "18 pcs" },
  { id: 123, slug: "huggies-dry-pants-xxl-36", name: "Huggies Dry Pants XXL (32+4 pcs)", category: "Care", price: 1740, minAge: 4, maxAge: 5, material: "Breathable dry core · Pants", sizes: ["XXL (15–25 kg)"], description: "Huggies Dry Pants bonus pack (32+4) for toddlers 15–25 kg. Pack of 36 pcs.", image: "/products/huggies-wonder-pants.jpg", netWeight: "36 pcs" },
];
