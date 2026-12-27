-- Step 2: Per-size stock variants, unit_cost snapshot, payment_status,
-- return_status, idempotency_key, access_token, and once-only cancel/return restock.

-- 1. Cost price on products (internal only — never returned in public DTOs)
ALTER TABLE products ADD COLUMN cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0);

-- 2. Per-size stock variants
CREATE TABLE IF NOT EXISTS product_variants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  size TEXT NOT NULL DEFAULT '',
  sku TEXT NOT NULL DEFAULT '',
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  UNIQUE (product_id, size)
);

CREATE INDEX IF NOT EXISTS idx_product_variants_product
  ON product_variants (product_id, sort_order, id);

-- Backfill Rule 1:
-- - Size-less products (0 sizes): keep products.stock on default '' variant
-- - Single-size products (1 size): keep products.stock on that 1 variant
-- - Multi-size products (> 1 sizes): start every size variant at stock = 0
INSERT OR IGNORE INTO product_variants (product_id, size, stock, sort_order)
SELECT
  p.id,
  '',
  p.stock,
  0
FROM products p
WHERE NOT json_valid(p.sizes_json) OR json_array_length(p.sizes_json) = 0;

INSERT OR IGNORE INTO product_variants (product_id, size, stock, sort_order)
SELECT
  p.id,
  CAST(je.value AS TEXT),
  p.stock,
  CAST(je.key AS INTEGER)
FROM products p, json_each(p.sizes_json) je
WHERE json_valid(p.sizes_json) AND json_array_length(p.sizes_json) = 1;

INSERT OR IGNORE INTO product_variants (product_id, size, stock, sort_order)
SELECT
  p.id,
  CAST(je.value AS TEXT),
  0,
  CAST(je.key AS INTEGER)
FROM products p, json_each(p.sizes_json) je
WHERE json_valid(p.sizes_json) AND json_array_length(p.sizes_json) > 1;

-- Sync cached products.stock with SUM(product_variants.stock)
UPDATE products
SET stock = COALESCE(
  (SELECT SUM(pv.stock) FROM product_variants pv WHERE pv.product_id = products.id),
  0
);

-- 3. Order columns (ALTER TABLE without rebuilding orders table)
-- Note: SQLite ALTER TABLE ADD COLUMN cannot declare inline UNIQUE; use unique partial indexes below.
ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'unpaid'
  CHECK (payment_status IN ('unpaid', 'paid', 'partial', 'refunded', 'failed'));

ALTER TABLE orders ADD COLUMN return_status TEXT NOT NULL DEFAULT 'none'
  CHECK (return_status IN ('none', 'requested', 'received_sellable', 'received_damaged', 'rejected'));

ALTER TABLE orders ADD COLUMN restocked INTEGER NOT NULL DEFAULT 0
  CHECK (restocked IN (0, 1));

ALTER TABLE orders ADD COLUMN idempotency_key TEXT;
ALTER TABLE orders ADD COLUMN access_token TEXT;

UPDATE orders
SET access_token = lower(hex(randomblob(16)))
WHERE access_token IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency
  ON orders (idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_access_token
  ON orders (access_token) WHERE access_token IS NOT NULL;

-- 4. Order item variant link & unit_cost snapshot
ALTER TABLE order_items ADD COLUMN variant_id INTEGER;
ALTER TABLE order_items ADD COLUMN unit_cost INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost >= 0);

UPDATE order_items
SET variant_id = (
  SELECT pv.id
  FROM product_variants pv
  WHERE pv.product_id = order_items.product_id
    AND pv.size = order_items.size
  LIMIT 1
)
WHERE variant_id IS NULL AND product_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_order_items_variant ON order_items (variant_id);
