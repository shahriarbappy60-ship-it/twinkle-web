-- Step 5: Atomic sequential invoice numbers (TW-INV-000001) & business settings

-- 1. Single-row atomic sequence counter
CREATE TABLE IF NOT EXISTS invoice_counters (
  name TEXT PRIMARY KEY,
  last_value INTEGER NOT NULL DEFAULT 0 CHECK (last_value >= 0),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 2. Nullable column first (SQLite ALTER TABLE cannot add inline UNIQUE)
ALTER TABLE orders ADD COLUMN invoice_no TEXT;

-- 3. Backfill existing orders strictly chronologically (created_at ASC, id ASC)
--    Using materialized CTE avoids SQLite row-by-row mutation bugs.
WITH base AS (
  SELECT COALESCE(MAX(CAST(SUBSTR(invoice_no, 8) AS INTEGER)), 0) AS offset
  FROM orders
  WHERE invoice_no LIKE 'TW-INV-%'
),
numbered AS (
  SELECT
    o.id,
    (SELECT offset FROM base) + ROW_NUMBER() OVER (ORDER BY o.created_at ASC, o.id ASC) AS seq
  FROM orders o
  WHERE o.invoice_no IS NULL
)
UPDATE orders
SET invoice_no = 'TW-INV-' || printf('%06d', numbered.seq)
FROM numbered
WHERE orders.id = numbered.id;

-- 4. Sync counter to the highest assigned invoice number (0 if orders table is empty)
INSERT INTO invoice_counters (name, last_value)
VALUES (
  'invoice',
  COALESCE((
    SELECT MAX(CAST(SUBSTR(invoice_no, 8) AS INTEGER))
    FROM orders
    WHERE invoice_no LIKE 'TW-INV-%'
  ), 0)
)
ON CONFLICT(name) DO UPDATE SET
  last_value = MAX(invoice_counters.last_value, excluded.last_value),
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');

-- 5. Enforce uniqueness across all assigned invoice numbers
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_invoice_no
  ON orders (invoice_no) WHERE invoice_no IS NOT NULL;

-- 6. Empty-by-default business profile fields (never invented; hidden when blank)
INSERT OR IGNORE INTO store_settings (key, value) VALUES
  ('business_name', ''),
  ('business_address', ''),
  ('business_phone', ''),
  ('business_dbid', '');
