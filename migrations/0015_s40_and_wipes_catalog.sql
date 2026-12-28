-- 0015: Remove Huggies Comfy Pants S (5 pcs), update Huggies Wonder Pants S (40 pcs)
-- with real studio photos & details, add Supermom & Kinder Baby Wipes (120 pcs) as live SKUs
-- using retail price (৳ 235 / ৳ 240), and remove the old empty baby-wipes draft (id 201).

-- 1. Remove Huggies Comfy Pants S (5 pcs) (id 104)
UPDATE order_items
SET product_id = NULL, variant_id = NULL
WHERE product_id = 104;

DELETE FROM product_variants
WHERE product_id = 104;

DELETE FROM products
WHERE id = 104;

-- 2. Remove old empty baby-wipes draft (id 201) if present
DELETE FROM product_variants
WHERE product_id = 201;

DELETE FROM products
WHERE id = 201;

-- 3. Update Huggies Wonder Pants S (40 pcs) (id 106) with real studio photos & details
UPDATE products
SET
  material = '5-in-1 comfort · Triple leak guard',
  description = 'Huggies Complete Comfort Wonder Pants for babies 4–8 kg (40 pcs) with 5-in-1 comfort, bubble softness & breathable core, up to 12 hours absorption, and triple leak guard for a 360° comfy fit.',
  image_url = '/products/huggies-wonder-pants-s-40.jpg',
  gallery_json = '["/products/huggies-wonder-pants-s-40-details.jpg"]',
  featured = 1,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 106;

-- 4. Add Supermom Premium Mild Baby Wipes (120 pcs) (id 124)
INSERT OR REPLACE INTO products (
  id, slug, name, category, price, compare_at_price, cost_price, stock,
  min_age, max_age, material, sizes_json, description, image_url, gallery_json,
  net_weight, expiry_date, is_bms, featured, active, sort_order
) VALUES (
  124,
  'supermom-premium-mild-baby-wipes-120',
  'Supermom Premium Mild Baby Wipes (120 pcs)',
  'Care',
  235,
  NULL,
  0,
  10,
  0,
  5,
  'pH-balanced · Alcohol, soap & paraben free',
  '["120 pcs"]',
  'Supermom Premium Mild Baby Wipes (120 pcs) — suitable from 0 months. pH-balanced formula with Aloe Vera extract and enriched with baby lotion. Alcohol, soap & paraben free for gentle everyday cleansing.',
  '/products/supermom-premium-mild-baby-wipes-120.jpg',
  '["/products/supermom-premium-mild-baby-wipes-120-details.jpg"]',
  '120 pcs',
  NULL,
  0,
  1,
  1,
  24
);

INSERT OR REPLACE INTO product_variants (product_id, size, sku, stock, sort_order)
VALUES (124, '120 pcs', 'SUP-WIPES-120', 10, 0);

-- 5. Add Kinder Baby Wet Wipes Pouch (120 pcs) (id 125)
INSERT OR REPLACE INTO products (
  id, slug, name, category, price, compare_at_price, cost_price, stock,
  min_age, max_age, material, sizes_json, description, image_url, gallery_json,
  net_weight, expiry_date, is_bms, featured, active, sort_order
) VALUES (
  125,
  'kinder-baby-wet-wipes-pouch-120',
  'Kinder Baby Wet Wipes Pouch (120 pcs)',
  'Care',
  240,
  NULL,
  0,
  10,
  0,
  5,
  'Aloe Vera & Vitamin E · Alcohol & paraben free',
  '["120 pcs"]',
  'Kinder Baby Wet Wipes Pouch (120 pcs) — gentle cleansing for delicate baby skin. Enriched with Aloe Vera Leaf Extract & Vitamin E in an alcohol-free and paraben-free formula. Microbiologically tested, thick soft sheets that retain moisture longer with a light refreshing fragrance in a convenient resealable pouch. Sheet size: 140 (±10) × 130 (±10) mm.',
  '/products/kinder-baby-wet-wipes-pouch-120.jpg',
  '["/products/kinder-baby-wet-wipes-pouch-120-details.jpg"]',
  '120 pcs',
  NULL,
  0,
  1,
  1,
  25
);

INSERT OR REPLACE INTO product_variants (product_id, size, sku, stock, sort_order)
VALUES (125, '120 pcs', 'KIN-WIPES-120', 10, 0);
