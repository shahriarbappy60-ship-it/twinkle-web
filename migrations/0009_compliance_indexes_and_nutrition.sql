-- 0009: Compliance guardrails, performance indexes, idempotency hash, business email, and Nutrition starter SKUs

-- 1. Seed business_email and admin session revocation epoch in store_settings
INSERT OR IGNORE INTO store_settings (key, value) VALUES
  ('business_email', ''),
  ('admin_session_epoch', '1');

-- 2. Bind idempotency keys to normalized request payload hashes
ALTER TABLE orders ADD COLUMN idempotency_hash TEXT;

-- 3. Missing hot-path indexes for catalog sorting and admin/revenue order feeds
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_products_active_sort ON products (active, sort_order, id DESC);

-- 4. Seed 5 BMS-compliant starter Nutrition SKUs matching public/products/p29.svg..p33.svg
-- Note: Complementary foods start at 6m+ (min_age >= 2); infant formula & feeding bottle are marked is_bms = 1.
INSERT OR IGNORE INTO products (
  id, slug, name, category, price, compare_at_price, cost_price, stock,
  min_age, max_age, material, sizes_json, description, image_url, gallery_json,
  net_weight, expiry_date, is_bms, featured, active, sort_order
) VALUES
  (
    29, 'organic-rice-oat-cereal', 'Organic rice & oat cereal', 'Nutrition',
    540, NULL, 380, 20, 2, 4, 'Whole grain rice & oat flour', '[]',
    'Smooth first grain cereal for babies 6 months and up alongside continued breastfeeding.',
    '/products/p29.svg', '[]', '300 g', '2028-06-30', 0, 0, 1, 29
  ),
  (
    30, 'apple-mango-puree-jar', 'Apple & mango fruit puree', 'Nutrition',
    290, NULL, 200, 24, 2, 4, 'Steamed fruit blend, no added sugar', '[]',
    'Ready-to-serve fruit jar for babies 6 months and older. Check seal and expiry before serving.',
    '/products/p30.svg', '[]', '130 g', '2028-04-30', 0, 0, 1, 30
  ),
  (
    31, 'stage-1-infant-milk-formula', 'Stage 1 infant milk formula', 'Nutrition',
    1450, NULL, 1180, 15, 0, 1, 'Infant milk powder', '[]',
    'Stage 1 infant milk powder. Use only on pediatric advice and follow exact preparation and hygiene steps.',
    '/products/p31.svg', '[]', '400 g', '2028-09-30', 1, 0, 1, 31
  ),
  (
    32, 'anti-colic-feeding-bottle', 'Anti-colic feeding bottle', 'Nutrition',
    680, NULL, 450, 20, 0, 3, 'BPA-free PPSU & silicone teat', '[]',
    'Vented wide-neck feeding bottle with slow-flow teat. Sterilize thoroughly before every feed.',
    '/products/p32.svg', '[]', '180 ml', NULL, 1, 0, 1, 32
  ),
  (
    33, 'silicone-suction-bowl-spoon', 'Silicone suction bowl & spoon', 'Nutrition',
    590, NULL, 390, 22, 2, 5, 'Food-grade BPA-free silicone', '[]',
    'Stay-put suction bowl with a soft gum-safe spoon for independent 6m+ self-feeding.',
    '/products/p33.svg', '[]', '1 set', NULL, 0, 0, 1, 33
  );

INSERT OR IGNORE INTO product_variants (product_id, size, sku, stock, sort_order)
SELECT p.id, '', '', p.stock, 0
FROM products p
WHERE p.id IN (29, 30, 31, 32, 33)
  AND NOT EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id);
