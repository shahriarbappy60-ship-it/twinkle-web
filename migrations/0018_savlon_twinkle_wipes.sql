-- 0018: Add Savlon Twinkle Baby Wipes Pouch (120 pcs) as a live product (id 127)
-- using retail price (৳ 259) and placed at sort_order = 7 alongside all complete real-photo products.

INSERT OR REPLACE INTO products (
  id, slug, name, category, price, compare_at_price, cost_price, stock,
  min_age, max_age, material, sizes_json, description, image_url, gallery_json,
  net_weight, expiry_date, is_bms, featured, active, sort_order
) VALUES (
  127,
  'savlon-twinkle-baby-wipes-120',
  'Savlon Twinkle Baby Wipes Pouch (120 pcs)',
  'Care',
  259,
  NULL,
  0,
  10,
  0,
  5,
  'Soft cotton · Alcohol & paraben free',
  '["120 pcs"]',
  'Savlon Twinkle Baby Wipes Pouch (120 pcs) — soft cotton wipes enriched with Aloe Vera and Vitamin E, mild fragrance, and pH-balanced alcohol-free & paraben-free formula. Dermatologically and microbiologically tested, convenient flip-top lid pouch. Made in Bangladesh.',
  '/products/savlon-twinkle-baby-wipes-120.jpg',
  '["/products/savlon-twinkle-baby-wipes-120-details.jpg"]',
  '120 pcs',
  NULL,
  0,
  1,
  1,
  7
);

INSERT OR REPLACE INTO product_variants (product_id, size, sku, stock, sort_order)
VALUES (127, '120 pcs', 'SAV-WIPES-120', 10, 0);
