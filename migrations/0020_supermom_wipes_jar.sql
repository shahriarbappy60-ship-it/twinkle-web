-- 0020: Add Supermom Baby Wipes Canister Jar (120 pcs) as a live product (id 129)
-- using retail price (৳ 200) and placed at sort_order = 9 alongside all complete real-photo products.

INSERT OR REPLACE INTO products (
  id, slug, name, category, price, compare_at_price, cost_price, stock,
  min_age, max_age, material, sizes_json, description, image_url, gallery_json,
  net_weight, expiry_date, is_bms, featured, active, sort_order
) VALUES (
  129,
  'supermom-baby-wipes-canister-jar-120',
  'Supermom Baby Wipes Canister Jar (120 pcs)',
  'Care',
  200,
  NULL,
  0,
  10,
  0,
  5,
  'Alcohol-free · Hypoallergenic · Dermatologically tested',
  '["120 pcs"]',
  'Supermom Baby Wipes Canister Jar (120 pcs) — soft, durable, skin-friendly fabric enriched with gentle lotion to keep baby skin hydrated. Alcohol-free, hypoallergenic, dermatologically tested with a mild baby-safe scent. Suitable for newborns and sensitive skin.',
  '/products/supermom-baby-wipes-canister-jar-120.jpg',
  '["/products/supermom-baby-wipes-canister-jar-120-details.jpg"]',
  '120 pcs',
  NULL,
  0,
  1,
  1,
  9
);

INSERT OR REPLACE INTO product_variants (product_id, size, sku, stock, sort_order)
VALUES (129, '120 pcs', 'SUP-WIPES-JAR-120', 10, 0);
