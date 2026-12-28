-- 0013: Align categories to Twinkle PDF (Care, Feeding, Clothing, Toys, Accessories, Nutrition),
-- remove old unreferenced dummy products, and seed real Huggies catalog (23 live, Price Min, local stock 10)
-- plus 23 PDF draft placeholders (active = 0, price = 0, stock = 0).

-- 1. Rebuild products table with updated category CHECK constraint (safe inside D1 transaction)
CREATE TABLE products_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Care', 'Feeding', 'Clothing', 'Toys', 'Accessories', 'Nutrition')),
  price INTEGER NOT NULL CHECK (price >= 0),
  compare_at_price INTEGER,
  cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  min_age INTEGER NOT NULL DEFAULT 0 CHECK (min_age >= 0 AND min_age <= 5),
  max_age INTEGER NOT NULL DEFAULT 5 CHECK (max_age >= 0 AND max_age <= 5),
  material TEXT NOT NULL DEFAULT '',
  sizes_json TEXT NOT NULL DEFAULT '[]',
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  gallery_json TEXT NOT NULL DEFAULT '[]',
  net_weight TEXT NOT NULL DEFAULT '',
  expiry_date TEXT,
  is_bms INTEGER NOT NULL DEFAULT 0 CHECK (is_bms IN (0, 1)),
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Keep any products still referenced by historical orders (hidden, remapped to new categories)
INSERT INTO products_new (
  id, slug, name, category, price, compare_at_price, cost_price, stock,
  min_age, max_age, material, sizes_json, description, image_url, gallery_json,
  net_weight, expiry_date, is_bms,
  featured, active, sort_order, created_at, updated_at
)
SELECT
  id,
  slug,
  name,
  CASE
    WHEN category IN ('Nursery', 'Travel') THEN 'Accessories'
    WHEN category IN ('Diapering', 'Bath') THEN 'Care'
    ELSE category
  END,
  price,
  compare_at_price,
  cost_price,
  0,
  min_age,
  max_age,
  material,
  sizes_json,
  description,
  image_url,
  gallery_json,
  net_weight,
  expiry_date,
  is_bms,
  0,
  0,
  999,
  created_at,
  updated_at
FROM products
WHERE id IN (SELECT DISTINCT product_id FROM order_items WHERE product_id IS NOT NULL);

-- Remove variants for deleted dummy products
DELETE FROM product_variants
WHERE product_id NOT IN (SELECT id FROM products_new);

DROP TABLE products;
ALTER TABLE products_new RENAME TO products;

CREATE INDEX IF NOT EXISTS idx_products_active_cat ON products (active, category, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_products_featured ON products (active, featured);
CREATE INDEX IF NOT EXISTS idx_products_active_sort ON products (active, sort_order, id DESC);

-- 2. Seed 23 REAL Huggies diaper packs (Live, Price Min BDT, test stock = 10 per pack)
INSERT OR REPLACE INTO products (
  id, slug, name, category, price, compare_at_price, cost_price, stock,
  min_age, max_age, material, sizes_json, description, image_url, gallery_json,
  net_weight, expiry_date, is_bms, featured, active, sort_order
) VALUES
  -- NB (Up to 5 kg)
  (101, 'huggies-dry-tape-nb-20', 'Huggies Dry Tape NB (20 pcs)', 'Care', 580, NULL, 0, 10, 0, 0, 'Breathable soft core · Tape diaper', '["NB (Up to 5 kg)"]', 'Huggies Dry Tape newborn diapers for babies up to 5 kg. Pack of 20 pcs.', '/products/huggies-dry-tape.jpg', '[]', '20 pcs', NULL, 0, 0, 1, 1),
  (102, 'huggies-dry-tape-nb-36', 'Huggies Dry Tape NB (36 pcs)', 'Care', 990, NULL, 0, 10, 0, 0, 'Xtra Dry Layer · Tape diaper', '["NB (Up to 5 kg)"]', 'Huggies Dry Tape newborn diapers (Up to 5 kg, 36 pcs) with Xtra Dry Layer for up to 2x faster absorption, dry protection, and a soft, gentle feel.', '/products/huggies-dry-tape-nb-36.jpg', '["/products/huggies-dry-tape-nb-36-details.jpg"]', '36 pcs', NULL, 0, 1, 1, 2),
  (103, 'huggies-natural-soft-pre-tape-nb-32', 'Huggies Natural Soft Pre Tape NB (32 pcs)', 'Care', 990, NULL, 0, 10, 0, 0, 'Cloud Soft Bed · Navel cut tape', '["NB (Up to 5 kg)"]', 'Huggies Natural Soft Premium Tape newborn diapers (0–5 kg, 32 pcs) with Cloud Soft Bed, navel cut design for newborns, and runny poo absorption.', '/products/huggies-natural-soft-nb-32.jpg', '["/products/huggies-natural-soft-nb-32-details.jpg"]', '32 pcs', NULL, 0, 1, 1, 3),

  -- S (4–8 kg)
  (104, 'huggies-comfy-pants-s-5', 'Huggies Comfy Pants S (5 pcs)', 'Care', 160, NULL, 0, 10, 0, 1, 'Soft stretchy waistband · Pants', '["S (4–8 kg)"]', 'Huggies Comfy Pants small trial pack for babies 4–8 kg. Pack of 5 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '5 pcs', NULL, 0, 0, 1, 4),
  (105, 'huggies-natural-soft-pre-tape-s-30', 'Huggies Natural Soft Pre Tape S (30 pcs)', 'Care', 995, NULL, 0, 10, 0, 1, 'Ultra-soft gentle liner · Tape diaper', '["S (4–8 kg)"]', 'Huggies Natural Soft Pre Tape diapers for babies 4–8 kg. Pack of 30 pcs.', '/products/huggies-natural-soft.jpg', '[]', '30 pcs', NULL, 0, 0, 1, 5),
  (106, 'huggies-wonder-pants-s-40', 'Huggies Wonder Pants S (40 pcs)', 'Care', 1045, NULL, 0, 10, 0, 1, 'Soft bubble bed · Pull-up pants', '["S (4–8 kg)"]', 'Huggies Wonder Pants for babies 4–8 kg. Pack of 40 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '40 pcs', NULL, 0, 0, 1, 6),
  (107, 'huggies-wonder-pants-s-86', 'Huggies Wonder Pants S (86 pcs)', 'Care', 2124, NULL, 0, 10, 0, 1, 'Soft bubble bed · Pull-up pants', '["S (4–8 kg)"]', 'Huggies Wonder Pants value pack for babies 4–8 kg. Pack of 86 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '86 pcs', NULL, 0, 0, 1, 7),

  -- M (5–12 kg)
  (108, 'huggies-comfy-pants-m-5', 'Huggies Comfy Pants M (5 pcs)', 'Care', 175, NULL, 0, 10, 1, 2, 'Soft stretchy waistband · Pants', '["M (5–12 kg)"]', 'Huggies Comfy Pants medium trial pack for babies 5–12 kg. Pack of 5 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '5 pcs', NULL, 0, 0, 1, 8),
  (109, 'huggies-comfy-pants-m-32', 'Huggies Comfy Pants M (32 pcs)', 'Care', 1220, NULL, 0, 10, 1, 2, 'Soft stretchy waistband · Pants', '["M (5–12 kg)"]', 'Huggies Comfy Pants for babies 5–12 kg. Pack of 32 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '32 pcs', NULL, 0, 0, 1, 9),
  (110, 'huggies-wonder-pants-m-32', 'Huggies Wonder Pants M (32 pcs)', 'Care', 915, NULL, 0, 10, 1, 2, 'Soft bubble bed · Pull-up pants', '["M (5–12 kg)"]', 'Huggies Wonder Pants for babies 5–12 kg. Pack of 32 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '32 pcs', NULL, 0, 1, 1, 10),
  (111, 'huggies-wonder-pants-m-50', 'Huggies Wonder Pants M (50 pcs)', 'Care', 1489, NULL, 0, 10, 1, 2, 'Soft bubble bed · Pull-up pants', '["M (5–12 kg)"]', 'Huggies Wonder Pants for babies 5–12 kg. Pack of 50 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '50 pcs', NULL, 0, 0, 1, 11),
  (112, 'huggies-wonder-pants-m-76', 'Huggies Wonder Pants M (76 pcs)', 'Care', 2499, NULL, 0, 10, 1, 2, 'Soft bubble bed · Pull-up pants', '["M (5–12 kg)"]', 'Huggies Wonder Pants value pack for babies 5–12 kg. Pack of 76 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '76 pcs', NULL, 0, 0, 1, 12),

  -- L (9–14 kg)
  (113, 'huggies-natural-soft-pre-tape-l-22', 'Huggies Natural Soft Pre Tape L (22 pcs)', 'Care', 850, NULL, 0, 10, 2, 3, 'Ultra-soft gentle liner · Tape diaper', '["L (9–14 kg)"]', 'Huggies Natural Soft Pre Tape diapers for babies 9–14 kg. Pack of 22 pcs.', '/products/huggies-natural-soft.jpg', '[]', '22 pcs', NULL, 0, 0, 1, 13),
  (114, 'huggies-wonder-comfy-pants-l-24', 'Huggies Wonder / Comfy Pants L (24 pcs)', 'Care', 1000, NULL, 0, 10, 2, 3, 'Soft stretchy waistband · Pants', '["L (9–14 kg)"]', 'Huggies Wonder / Comfy Pants for babies 9–14 kg. Pack of 24 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '24 pcs', NULL, 0, 0, 1, 14),
  (115, 'huggies-wonder-pants-l-30', 'Huggies Wonder Pants L (30 pcs)', 'Care', 1040, NULL, 0, 10, 2, 3, 'Soft bubble bed · Pull-up pants', '["L (9–14 kg)"]', 'Huggies Wonder Pants for babies 9–14 kg. Pack of 30 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '30 pcs', NULL, 0, 0, 1, 15),
  (116, 'huggies-wonder-pants-l-42', 'Huggies Wonder Pants L (42 pcs)', 'Care', 1399, NULL, 0, 10, 2, 3, 'Soft bubble bed · Pull-up pants', '["L (9–14 kg)"]', 'Huggies Wonder Pants for babies 9–14 kg. Pack of 42 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '42 pcs', NULL, 0, 1, 1, 16),
  (117, 'huggies-wonder-pants-l-64', 'Huggies Wonder Pants L (64 pcs)', 'Care', 2499, NULL, 0, 10, 2, 3, 'Soft bubble bed · Pull-up pants', '["L (9–14 kg)"]', 'Huggies Wonder Pants value pack for babies 9–14 kg. Pack of 64 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '64 pcs', NULL, 0, 0, 1, 17),

  -- XL (12–17 kg)
  (118, 'huggies-wonder-comfy-pants-xl-24', 'Huggies Wonder / Comfy Pants XL (24 pcs)', 'Care', 980, NULL, 0, 10, 3, 4, 'Soft stretchy waistband · Pants', '["XL (12–17 kg)"]', 'Huggies Wonder / Comfy Pants for toddlers 12–17 kg. Pack of 24 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '24 pcs', NULL, 0, 0, 1, 18),
  (119, 'huggies-wonder-comfy-pants-xl-34', 'Huggies Wonder / Comfy Pants XL (34 pcs)', 'Care', 1402, NULL, 0, 10, 3, 4, 'Soft stretchy waistband · Pants', '["XL (12–17 kg)"]', 'Huggies Wonder / Comfy Pants for toddlers 12–17 kg. Pack of 34 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '34 pcs', NULL, 0, 0, 1, 19),
  (120, 'huggies-wonder-comfy-pants-xl-56', 'Huggies Wonder / Comfy Pants XL (56 pcs)', 'Care', 2145, NULL, 0, 10, 3, 4, 'Soft stretchy waistband · Pants', '["XL (12–17 kg)"]', 'Huggies Wonder / Comfy Pants value pack for toddlers 12–17 kg. Pack of 56 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '56 pcs', NULL, 0, 0, 1, 20),

  -- XXL (15–25 kg)
  (121, 'huggies-wonder-pants-xxl-24', 'Huggies Wonder Pants XXL (24 pcs)', 'Care', 1165, NULL, 0, 10, 4, 5, 'Soft bubble bed · Pull-up pants', '["XXL (15–25 kg)"]', 'Huggies Wonder Pants for toddlers 15–25 kg. Pack of 24 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '24 pcs', NULL, 0, 0, 1, 21),
  (122, 'huggies-natural-soft-pants-xxl-18', 'Huggies Natural Soft Premium Pants XXL (18 pcs)', 'Care', 1230, NULL, 0, 10, 4, 5, 'Ultra-soft gentle liner · Pants', '["XXL (15–25 kg)"]', 'Huggies Natural Soft Premium Pants for toddlers 15–25 kg. Pack of 18 pcs.', '/products/huggies-natural-soft.jpg', '[]', '18 pcs', NULL, 0, 0, 1, 22),
  (123, 'huggies-dry-pants-xxl-36', 'Huggies Dry Pants XXL (32+4 pcs)', 'Care', 1740, NULL, 0, 10, 4, 5, 'Breathable dry core · Pants', '["XXL (15–25 kg)"]', 'Huggies Dry Pants bonus pack (32+4) for toddlers 15–25 kg. Pack of 36 pcs.', '/products/huggies-wonder-pants.jpg', '[]', '36 pcs', NULL, 0, 0, 1, 23);

-- 3. Seed 23 PDF draft placeholders (Hidden / active = 0, price = 0, stock = 0 — edit in Admin & toggle Live)
INSERT OR REPLACE INTO products (
  id, slug, name, category, price, compare_at_price, cost_price, stock,
  min_age, max_age, material, sizes_json, description, image_url, gallery_json,
  net_weight, expiry_date, is_bms, featured, active, sort_order
) VALUES
  -- Baby Care drafts (4)
  (201, 'baby-wipes', 'Baby wipes', 'Care', 0, NULL, 0, 0, 0, 5, '', '[]', 'Draft — add brand, pack details, price, stock, and photo in Admin.', '/products/p17.svg', '[]', '', NULL, 0, 0, 0, 101),
  (202, 'baby-lotion', 'Baby lotion', 'Care', 0, NULL, 0, 0, 0, 5, '', '[]', 'Draft — add brand, volume, price, stock, and photo in Admin.', '/products/p8.svg', '[]', '', NULL, 0, 0, 0, 102),
  (203, 'baby-shampoo', 'Baby shampoo', 'Care', 0, NULL, 0, 0, 0, 5, '', '[]', 'Draft — add brand, volume, price, stock, and photo in Admin.', '/products/p8.svg', '[]', '', NULL, 0, 0, 0, 103),
  (204, 'diaper-rash-cream', 'Diaper rash cream', 'Care', 0, NULL, 0, 0, 0, 4, '', '[]', 'Draft — add brand, weight, price, stock, and photo in Admin.', '/products/p8.svg', '[]', '', NULL, 0, 0, 0, 104),

  -- Baby Feeding drafts (5) — Feeding bottles marked is_bms = 1 per Bangladesh BMS Act 2013
  (205, 'feeding-bottles', 'Feeding bottles', 'Feeding', 0, NULL, 0, 0, 0, 3, '', '[]', 'Draft (BMS Act regulated) — add brand, size, price, stock, and photo in Admin.', '/products/p32.svg', '[]', '', NULL, 1, 0, 0, 111),
  (206, 'silicone-bibs', 'Silicone bibs', 'Feeding', 0, NULL, 0, 0, 2, 5, '', '[]', 'Draft — add material, price, stock, and photo in Admin.', '/products/p26.svg', '[]', '', NULL, 0, 0, 0, 112),
  (207, 'baby-bowls', 'Baby bowls', 'Feeding', 0, NULL, 0, 0, 2, 5, '', '[]', 'Draft — add material, price, stock, and photo in Admin.', '/products/p33.svg', '[]', '', NULL, 0, 0, 0, 113),
  (208, 'baby-spoons', 'Baby spoons', 'Feeding', 0, NULL, 0, 0, 2, 5, '', '[]', 'Draft — add material, price, stock, and photo in Admin.', '/products/p33.svg', '[]', '', NULL, 0, 0, 0, 114),
  (209, 'bottle-cleaning-brush', 'Bottle cleaning brush', 'Feeding', 0, NULL, 0, 0, 0, 3, '', '[]', 'Draft — add details, price, stock, and photo in Admin.', '/products/p32.svg', '[]', '', NULL, 0, 0, 0, 115),

  -- Baby Clothing drafts (5)
  (210, 'baby-romper', 'Baby romper', 'Clothing', 0, NULL, 0, 0, 0, 2, '', '[]', 'Draft — add sizes, fabric, price, stock, and photo in Admin.', '/products/p16.svg', '[]', '', NULL, 0, 0, 0, 121),
  (211, 'cotton-dresses', 'Cotton dresses', 'Clothing', 0, NULL, 0, 0, 0, 5, '', '[]', 'Draft — add sizes, fabric, price, stock, and photo in Admin.', '/products/p1.jpg', '[]', '', NULL, 0, 0, 0, 122),
  (212, 'baby-socks', 'Baby socks', 'Clothing', 0, NULL, 0, 0, 0, 3, '', '[]', 'Draft — add sizes, pack count, price, stock, and photo in Admin.', '/products/p3.jpg', '[]', '', NULL, 0, 0, 0, 123),
  (213, 'baby-caps', 'Baby caps', 'Clothing', 0, NULL, 0, 0, 0, 2, '', '[]', 'Draft — add sizes, fabric, price, stock, and photo in Admin.', '/products/p2.jpg', '[]', '', NULL, 0, 0, 0, 124),
  (214, 'baby-mittens', 'Baby mittens', 'Clothing', 0, NULL, 0, 0, 0, 1, '', '[]', 'Draft — add sizes, fabric, price, stock, and photo in Admin.', '/products/p2.jpg', '[]', '', NULL, 0, 0, 0, 125),

  -- Baby Toys drafts (5)
  (215, 'soft-toys', 'Soft toys', 'Toys', 0, NULL, 0, 0, 0, 5, '', '[]', 'Draft — add details, age range, price, stock, and photo in Admin.', '/products/p9.jpg', '[]', '', NULL, 0, 0, 0, 131),
  (216, 'baby-rattles', 'Baby rattles', 'Toys', 0, NULL, 0, 0, 0, 2, '', '[]', 'Draft — add material, age range, price, stock, and photo in Admin.', '/products/p10.jpg', '[]', '', NULL, 0, 0, 0, 132),
  (217, 'teething-toys', 'Teething toys', 'Toys', 0, NULL, 0, 0, 1, 2, '', '[]', 'Draft — add material, price, stock, and photo in Admin.', '/products/p10.jpg', '[]', '', NULL, 0, 0, 0, 133),
  (218, 'musical-toys', 'Musical toys', 'Toys', 0, NULL, 0, 0, 1, 5, '', '[]', 'Draft — add details, price, stock, and photo in Admin.', '/products/p11.jpg', '[]', '', NULL, 0, 0, 0, 134),
  (219, 'activity-mats', 'Activity mats', 'Toys', 0, NULL, 0, 0, 0, 3, '', '[]', 'Draft — add dimensions, price, stock, and photo in Admin.', '/products/p21.svg', '[]', '', NULL, 0, 0, 0, 135),

  -- Baby Accessories drafts (4)
  (220, 'baby-mosquito-net', 'Baby mosquito net', 'Accessories', 0, NULL, 0, 0, 0, 4, '', '[]', 'Draft — add size, details, price, stock, and photo in Admin.', '/products/p22.svg', '[]', '', NULL, 0, 0, 0, 141),
  (221, 'baby-towels', 'Baby towels', 'Accessories', 0, NULL, 0, 0, 0, 5, '', '[]', 'Draft — add fabric, size, price, stock, and photo in Admin.', '/products/p7.jpg', '[]', '', NULL, 0, 0, 0, 142),
  (222, 'swaddle-blankets', 'Swaddle blankets', 'Accessories', 0, NULL, 0, 0, 0, 2, '', '[]', 'Draft — add fabric, size, price, stock, and photo in Admin.', '/products/p12.jpg', '[]', '', NULL, 0, 0, 0, 143),
  (223, 'diaper-bags', 'Diaper bags', 'Accessories', 0, NULL, 0, 0, 0, 4, '', '[]', 'Draft — add capacity, material, price, stock, and photo in Admin.', '/products/p15.svg', '[]', '', NULL, 0, 0, 0, 144);

-- 4. Seed matching product_variants rows for all 46 products (1:1 stock parity)
INSERT INTO product_variants (product_id, size, sku, stock, sort_order) VALUES
  (101, 'NB (Up to 5 kg)', 'HUG-NB-DT-20', 10, 0),
  (102, 'NB (Up to 5 kg)', 'HUG-NB-DT-36', 10, 0),
  (103, 'NB (Up to 5 kg)', 'HUG-NB-NS-32', 10, 0),
  (104, 'S (4–8 kg)', 'HUG-S-CP-5', 10, 0),
  (105, 'S (4–8 kg)', 'HUG-S-NS-30', 10, 0),
  (106, 'S (4–8 kg)', 'HUG-S-WP-40', 10, 0),
  (107, 'S (4–8 kg)', 'HUG-S-WP-86', 10, 0),
  (108, 'M (5–12 kg)', 'HUG-M-CP-5', 10, 0),
  (109, 'M (5–12 kg)', 'HUG-M-CP-32', 10, 0),
  (110, 'M (5–12 kg)', 'HUG-M-WP-32', 10, 0),
  (111, 'M (5–12 kg)', 'HUG-M-WP-50', 10, 0),
  (112, 'M (5–12 kg)', 'HUG-M-WP-76', 10, 0),
  (113, 'L (9–14 kg)', 'HUG-L-NS-22', 10, 0),
  (114, 'L (9–14 kg)', 'HUG-L-WC-24', 10, 0),
  (115, 'L (9–14 kg)', 'HUG-L-WP-30', 10, 0),
  (116, 'L (9–14 kg)', 'HUG-L-WP-42', 10, 0),
  (117, 'L (9–14 kg)', 'HUG-L-WP-64', 10, 0),
  (118, 'XL (12–17 kg)', 'HUG-XL-WC-24', 10, 0),
  (119, 'XL (12–17 kg)', 'HUG-XL-WC-34', 10, 0),
  (120, 'XL (12–17 kg)', 'HUG-XL-WC-56', 10, 0),
  (121, 'XXL (15–25 kg)', 'HUG-XXL-WP-24', 10, 0),
  (122, 'XXL (15–25 kg)', 'HUG-XXL-NSP-18', 10, 0),
  (123, 'XXL (15–25 kg)', 'HUG-XXL-DP-36', 10, 0),
  (201, '', '', 0, 0),
  (202, '', '', 0, 0),
  (203, '', '', 0, 0),
  (204, '', '', 0, 0),
  (205, '', '', 0, 0),
  (206, '', '', 0, 0),
  (207, '', '', 0, 0),
  (208, '', '', 0, 0),
  (209, '', '', 0, 0),
  (210, '', '', 0, 0),
  (211, '', '', 0, 0),
  (212, '', '', 0, 0),
  (213, '', '', 0, 0),
  (214, '', '', 0, 0),
  (215, '', '', 0, 0),
  (216, '', '', 0, 0),
  (217, '', '', 0, 0),
  (218, '', '', 0, 0),
  (219, '', '', 0, 0),
  (220, '', '', 0, 0),
  (221, '', '', 0, 0),
  (222, '', '', 0, 0),
  (223, '', '', 0, 0);
