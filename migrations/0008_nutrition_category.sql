-- 0008: Restructure categories to 6 balanced aisles:
-- Clothing, Care (merges Diapering + Bath), Nutrition, Nursery, Toys, Travel
-- Adds optional net_weight, expiry_date, and Bangladesh BMS Act 2013 compliance flag (is_bms).
--
-- IMPORTANT (Cloudflare D1 safety):
-- D1 executes migrations inside a transaction where `PRAGMA foreign_keys = OFF` is a no-op.
-- Dropping `products` can therefore cascade-delete `product_variants` rows.
-- We explicitly snapshot `product_variants` into `_pv_backup_0008` before rebuilding `products`
-- and restore every row (preserving exact `id`, `sku`, `stock`, timestamps) with INSERT OR IGNORE.

CREATE TABLE _pv_backup_0008 AS
SELECT id, product_id, size, sku, stock, sort_order, created_at, updated_at
FROM product_variants;

CREATE TABLE products_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Clothing', 'Care', 'Nutrition', 'Nursery', 'Toys', 'Travel')),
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
    WHEN category IN ('Diapering', 'Bath') THEN 'Care'
    ELSE category
  END,
  price,
  compare_at_price,
  cost_price,
  stock,
  min_age,
  max_age,
  material,
  sizes_json,
  description,
  image_url,
  gallery_json,
  '',
  NULL,
  0,
  featured,
  active,
  sort_order,
  created_at,
  updated_at
FROM products;

DROP TABLE products;
ALTER TABLE products_new RENAME TO products;

CREATE INDEX IF NOT EXISTS idx_products_active_cat ON products (active, category, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_products_featured ON products (active, featured);

INSERT OR IGNORE INTO product_variants (
  id, product_id, size, sku, stock, sort_order, created_at, updated_at
)
SELECT id, product_id, size, sku, stock, sort_order, created_at, updated_at
FROM _pv_backup_0008;

DROP TABLE _pv_backup_0008;
