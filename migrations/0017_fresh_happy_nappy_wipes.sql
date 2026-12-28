-- 0017: Add Fresh Happy Nappy Baby Wipes (Pouch Pack, 120 pcs) as a live product (id 126)
-- using retail price (৳ 225) and placed at sort_order = 6 alongside all complete real-photo products.

INSERT OR REPLACE INTO products (
  id, slug, name, category, price, compare_at_price, cost_price, stock,
  min_age, max_age, material, sizes_json, description, image_url, gallery_json,
  net_weight, expiry_date, is_bms, featured, active, sort_order
) VALUES (
  126,
  'fresh-happy-nappy-baby-wipes-120',
  'Fresh Happy Nappy Baby Wipes (120 pcs)',
  'Care',
  225,
  NULL,
  0,
  10,
  0,
  5,
  'pH-balanced · Soft & durable pouch pack',
  '["120 pcs"]',
  'Fresh Happy Nappy Baby Wipes (Pouch Pack, 120 pcs) — soft and durable sheets for mild, gentle cleaning. pH-balanced formula with large 200 × 150 mm sheets.',
  '/products/fresh-happy-nappy-baby-wipes-120.jpg',
  '["/products/fresh-happy-nappy-baby-wipes-120-details.jpg"]',
  '120 pcs',
  NULL,
  0,
  1,
  1,
  6
);

INSERT OR REPLACE INTO product_variants (product_id, size, sku, stock, sort_order)
VALUES (126, '120 pcs', 'FRH-WIPES-120', 10, 0);
