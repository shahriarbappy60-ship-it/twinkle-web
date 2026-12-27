-- 0010: Ensure apple-mango-puree-jar exists even on existing DBs where id 30 was already occupied

INSERT INTO products (
  slug, name, category, price, compare_at_price, cost_price, stock,
  min_age, max_age, material, sizes_json, description, image_url, gallery_json,
  net_weight, expiry_date, is_bms, featured, active, sort_order
)
SELECT
  'apple-mango-puree-jar', 'Apple & mango fruit puree', 'Nutrition',
  290, NULL, 200, 24, 2, 4, 'Steamed fruit blend, no added sugar', '[]',
  'Ready-to-serve fruit jar for babies 6 months and older. Check seal and expiry before serving.',
  '/products/p30.svg', '[]', '130 g', '2028-04-30', 0, 0, 1, 30
WHERE NOT EXISTS (SELECT 1 FROM products WHERE slug = 'apple-mango-puree-jar');

INSERT OR IGNORE INTO product_variants (product_id, size, sku, stock, sort_order)
SELECT p.id, '', '', p.stock, 0
FROM products p
WHERE p.slug = 'apple-mango-puree-jar'
  AND NOT EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id);
