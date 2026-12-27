-- Step 3: Gift box ribbon & per-item gift attribution on orders

ALTER TABLE orders ADD COLUMN gift_ribbon TEXT NOT NULL DEFAULT ''
  CHECK (gift_ribbon IN ('', 'indigo', 'periwinkle', 'blush', 'cloud'));

ALTER TABLE order_items ADD COLUMN is_gift INTEGER NOT NULL DEFAULT 0
  CHECK (is_gift IN (0, 1));

CREATE INDEX IF NOT EXISTS idx_order_items_gift ON order_items (order_id, is_gift);
