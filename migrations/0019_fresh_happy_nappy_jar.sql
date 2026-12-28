-- 0019: Add Fresh Happy Nappy Baby Wipes Jar (120 pcs) as a live product (id 128)
-- using retail price (৳ 180) and placed at sort_order = 8 alongside all complete real-photo products.

INSERT OR REPLACE INTO products (
  id, slug, name, category, price, compare_at_price, cost_price, stock,
  min_age, max_age, material, sizes_json, description, image_url, gallery_json,
  net_weight, expiry_date, is_bms, featured, active, sort_order
) VALUES (
  128,
  'fresh-happy-nappy-baby-wipes-jar-120',
  'Fresh Happy Nappy Baby Wipes Jar (120 pcs)',
  'Care',
  180,
  NULL,
  0,
  10,
  0,
  5,
  'pH-balanced · Soft & durable jar pack',
  '["120 pcs"]',
  'Fresh Happy Nappy Baby Wipes (Jar, 120 pcs) — soft and durable sheets for mild, gentle cleaning. pH-balanced, 0% alcohol-free formula in a convenient resealable jar.',
  '/products/fresh-happy-nappy-baby-wipes-jar-120.jpg',
  '["/products/fresh-happy-nappy-baby-wipes-jar-120-details.jpg"]',
  '120 pcs',
  NULL,
  0,
  1,
  1,
  8
);

INSERT OR REPLACE INTO product_variants (product_id, size, sku, stock, sort_order)
VALUES (128, '120 pcs', 'FRH-WIPES-JAR-120', 10, 0);
