export type CategoryName =
  | "Clothing"
  | "Care"
  | "Nutrition"
  | "Nursery"
  | "Toys"
  | "Travel";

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
  { name: "Clothing", cover: "/products/p1.jpg" },
  { name: "Care", cover: "/products/p7.jpg" },
  { name: "Nutrition", cover: "/products/p29.svg" },
  { name: "Nursery", cover: "/products/p12.jpg" },
  { name: "Toys", cover: "/products/p10.svg" },
  { name: "Travel", cover: "/products/p15.svg" },
];

export const RIBBONS = [
  { id: "indigo", label: "Indigo", hex: "#485B95" },
  { id: "periwinkle", label: "Periwinkle", hex: "#677DB9" },
  { id: "blush", label: "Blush", hex: "#E7BAC2" },
  { id: "cloud", label: "Cloud", hex: "#CBD5EB" },
] as const;

export type RibbonId = (typeof RIBBONS)[number]["id"];

export const PRODUCTS: Product[] = [
  // Clothing (8)
  { id: 1, slug: "cotton-bodysuit-set", name: "Cotton bodysuit set", category: "Clothing", price: 890, minAge: 0, maxAge: 2, material: "100% combed cotton", sizes: ["0–3 m", "3–6 m", "6–12 m"], description: "Three soft everyday bodysuits with gentle snap buttons and flat seams.", image: "/products/p1.jpg", featured: true },
  { id: 2, slug: "knitted-baby-cap", name: "Knitted baby cap", category: "Clothing", price: 320, minAge: 0, maxAge: 1, material: "Soft cotton knit", sizes: ["0–3 m", "3–6 m"], description: "Lightweight ribbed knit cap for cool mornings and AC rooms. Remove indoors during sleep.", image: "/products/p2.jpg", featured: true },
  { id: 3, slug: "soft-sole-booties", name: "Soft-sole booties", category: "Clothing", price: 450, minAge: 0, maxAge: 2, material: "Cotton & suede sole", sizes: ["0–3 m", "3–6 m", "6–12 m"], description: "Stay-on booties with gentle elastic that hugs without leaving marks.", image: "/products/p3.jpg", featured: true },
  { id: 4, slug: "toddler-cotton-tee", name: "Toddler cotton tee", category: "Clothing", price: 520, minAge: 3, maxAge: 5, material: "Cotton jersey", sizes: ["1–2 y", "2–3 y", "3–5 y"], description: "Breathable everyday tee cut for easy play and warm afternoons.", image: "/products/p4.jpg" },
  { id: 16, slug: "summer-romper", name: "Summer romper", category: "Clothing", price: 640, minAge: 0, maxAge: 3, material: "Organic cotton", sizes: ["0–3 m", "3–6 m", "6–12 m", "1–2 y"], description: "Sleeveless cotton romper with smooth wooden shoulder buttons.", image: "/products/p16.svg" },
  { id: 24, slug: "cotton-pyjama-set", name: "Cotton pyjama set", category: "Clothing", price: 780, minAge: 3, maxAge: 5, material: "Brushed cotton", sizes: ["1–2 y", "2–3 y", "3–5 y"], description: "Two-piece sleep set with a soft covered waistband for quiet nights.", image: "/products/p24.svg" },
  { id: 25, slug: "ribbed-cotton-cardigan", name: "Ribbed cardigan", category: "Clothing", price: 980, minAge: 0, maxAge: 4, material: "Knit organic cotton", sizes: ["0–3 m", "3–6 m", "6–12 m", "1–2 y", "2–3 y"], description: "Layer-friendly knit cardigan with smooth round buttons.", image: "/products/p25.svg" },
  { id: 26, slug: "muslin-bib-set", name: "Muslin bib set, 3 pcs", category: "Clothing", price: 420, minAge: 0, maxAge: 3, material: "4-layer cotton muslin", sizes: [], description: "Soft crinkled bandana bibs with adjustable nickel-free snaps.", image: "/products/p26.svg" },

  // Care — Diapering & Bath (8)
  { id: 5, slug: "newborn-diapers-44", name: "Newborn diapers, 44 pcs", category: "Care", price: 780, minAge: 0, maxAge: 0, material: "Breathable soft core", sizes: ["NB (up to 5 kg)"], description: "Gentle tape diapers with a wetness indicator line.", image: "/products/p5.jpg", featured: true },
  { id: 6, slug: "pull-up-pants-32", name: "Pull-up pants, 32 pcs", category: "Care", price: 990, minAge: 2, maxAge: 4, material: "Stretchy waistband", sizes: ["M", "L", "XL"], description: "Easy pull-on pants for wiggly crawlers and busy movers.", image: "/products/p6.jpg" },
  { id: 17, slug: "unscented-baby-wipes", name: "Unscented wipes", category: "Care", price: 260, minAge: 0, maxAge: 5, material: "99% water, fragrance-free", sizes: [], description: "Gentle wipes with a moisture-lock flip lid.", image: "/products/p17.svg" },
  { id: 18, slug: "folding-changing-mat", name: "Folding changing mat", category: "Care", price: 690, minAge: 0, maxAge: 3, material: "Wipe-clean cotton", sizes: [], description: "Padded mat that folds flat into any everyday bag.", image: "/products/p18.svg" },
  { id: 7, slug: "hooded-bath-towel", name: "Hooded bath towel", category: "Care", price: 650, minAge: 0, maxAge: 4, material: "Thick cotton terry", sizes: [], description: "Plush towel with a cozy bear-ear hood for post-bath warmth.", image: "/products/p7.jpg" },
  { id: 8, slug: "baby-wash-shampoo", name: "Baby wash & shampoo", category: "Care", price: 540, minAge: 0, maxAge: 5, material: "Mild tear-free formula", sizes: [], description: "Gentle wash for hair and body. Read the label and patch test first.", image: "/products/p8.svg" },
  { id: 19, slug: "muslin-washcloths-4", name: "Muslin washcloths, 4 pcs", category: "Care", price: 390, minAge: 0, maxAge: 4, material: "Soft cotton muslin", sizes: [], description: "Four gentle woven squares for faces and bath time.", image: "/products/p19.svg" },
  { id: 20, slug: "baby-bath-tub", name: "Baby bath tub", category: "Care", price: 1650, minAge: 0, maxAge: 2, material: "BPA-free matte tub", sizes: [], description: "Rounded tub with drain plug. Never leave a child alone in water.", image: "/products/p20.svg" },

  // Toys (4)
  { id: 9, slug: "plush-bunny", name: "Plush bunny", category: "Toys", price: 750, minAge: 2, maxAge: 5, material: "Soft linen plush", sizes: [], description: "Huggable heirloom bunny with baby-safe stitched eyes.", image: "/products/p9.jpg" },
  { id: 10, slug: "stacking-rings", name: "Stacking rings", category: "Toys", price: 480, minAge: 2, maxAge: 3, material: "Natural beechwood", sizes: [], description: "Smooth matte pastel rings shaped for little grasping hands.", image: "/products/p10.svg" },
  { id: 11, slug: "wooden-puzzle", name: "Wooden puzzle", category: "Toys", price: 620, minAge: 3, maxAge: 5, material: "Solid painted wood", sizes: [], description: "Chunky animal blocks in calm non-toxic colors.", image: "/products/p11.svg" },
  { id: 21, slug: "cloth-crinkle-book", name: "Cloth crinkle book", category: "Toys", price: 420, minAge: 0, maxAge: 2, material: "Quilted cotton", sizes: [], description: "Soft fabric pages with gentle crinkle texture.", image: "/products/p21.svg" },

  // Nursery (4)
  { id: 12, slug: "muslin-swaddle-2", name: "Muslin swaddle, 2 pcs", category: "Nursery", price: 850, minAge: 0, maxAge: 1, material: "Organic muslin", sizes: [], description: "Airy breathable wraps for swaddling or stroller shade.", image: "/products/p12.jpg" },
  { id: 13, slug: "soft-night-light", name: "Soft night light", category: "Nursery", price: 1150, minAge: 0, maxAge: 5, material: "Soft BPA-free silicone", sizes: [], description: "Cordless warm dim light for calm night feeds.", image: "/products/p13.svg" },
  { id: 22, slug: "fitted-crib-sheet", name: "Fitted crib sheet", category: "Nursery", price: 720, minAge: 0, maxAge: 3, material: "Combed cotton", sizes: [], description: "Elasticated cotton sheet. Always check mattress fit.", image: "/products/p22.svg" },
  { id: 27, slug: "knit-cot-blanket", name: "Knit cot blanket", category: "Nursery", price: 1290, minAge: 0, maxAge: 4, material: "Waffle cotton knit", sizes: [], description: "Soft heirloom blanket for supervised naps and walks.", image: "/products/p27.svg" },

  // Travel (4)
  { id: 14, slug: "compact-stroller", name: "Compact stroller", category: "Travel", price: 8900, minAge: 1, maxAge: 4, material: "Light aluminum & canvas", sizes: [], description: "Foldable frame with a five-point safety harness.", image: "/products/p14.svg" },
  { id: 15, slug: "diaper-backpack", name: "Diaper backpack", category: "Travel", price: 1890, minAge: 0, maxAge: 4, material: "Water-resistant canvas", sizes: [], description: "Roomy, wipe-clean and effortlessly light.", image: "/products/p15.svg" },
  { id: 23, slug: "cotton-sun-canopy", name: "Cotton sun canopy", category: "Travel", price: 580, minAge: 0, maxAge: 4, material: "Cotton weave", sizes: [], description: "Light shade cloth. Keep fresh air flowing.", image: "/products/p23.svg" },
  { id: 28, slug: "soft-baby-carrier", name: "Soft baby carrier", category: "Travel", price: 2450, minAge: 0, maxAge: 3, material: "Cotton-linen", sizes: [], description: "Ergonomic soft carrier for hands-free closeness.", image: "/products/p28.svg" },

  // Nutrition (5)
  { id: 29, slug: "organic-rice-oat-cereal", name: "Organic rice & oat cereal", category: "Nutrition", price: 540, minAge: 2, maxAge: 4, material: "Whole grain rice & oat flour", sizes: [], description: "Smooth first grain cereal for babies 6 months and up alongside continued breastfeeding.", image: "/products/p29.svg", netWeight: "300 g", expiryDate: "2028-06-30", isBms: false },
  { id: 30, slug: "apple-mango-puree-jar", name: "Apple & mango fruit puree", category: "Nutrition", price: 290, minAge: 2, maxAge: 4, material: "Steamed fruit blend, no added sugar", sizes: [], description: "Ready-to-serve fruit jar for babies 6 months and older. Check seal and expiry before serving.", image: "/products/p30.svg", netWeight: "130 g", expiryDate: "2028-04-30", isBms: false },
  { id: 31, slug: "stage-1-infant-milk-formula", name: "Stage 1 infant milk formula", category: "Nutrition", price: 1450, minAge: 0, maxAge: 1, material: "Infant milk powder", sizes: [], description: "Stage 1 infant milk powder. Use only on pediatric advice and follow exact preparation and hygiene steps.", image: "/products/p31.svg", netWeight: "400 g", expiryDate: "2028-09-30", isBms: true },
  { id: 32, slug: "anti-colic-feeding-bottle", name: "Anti-colic feeding bottle", category: "Nutrition", price: 680, minAge: 0, maxAge: 3, material: "BPA-free PPSU & silicone teat", sizes: [], description: "Vented wide-neck feeding bottle with slow-flow teat. Sterilize thoroughly before every feed.", image: "/products/p32.svg", netWeight: "180 ml", expiryDate: null, isBms: true },
  { id: 33, slug: "silicone-suction-bowl-spoon", name: "Silicone suction bowl & spoon", category: "Nutrition", price: 590, minAge: 2, maxAge: 5, material: "Food-grade BPA-free silicone", sizes: [], description: "Stay-put suction bowl with a soft gum-safe spoon for independent 6m+ self-feeding.", image: "/products/p33.svg", netWeight: "1 set", expiryDate: null, isBms: false },
];
