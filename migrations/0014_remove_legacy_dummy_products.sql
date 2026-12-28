-- 0014: Permanently remove the 9 legacy dummy products (id < 100) that were kept hidden
-- after 0013 because historical order_items referenced their product_id.
-- order_items retains all snapshot columns (product_name, size, qty, unit_price, unit_cost, is_gift),
-- so invoices, orders, and revenue reports remain 100% intact.

UPDATE order_items
SET product_id = NULL, variant_id = NULL
WHERE product_id IN (SELECT id FROM products WHERE id < 100);

DELETE FROM product_variants
WHERE product_id IN (SELECT id FROM products WHERE id < 100);

DELETE FROM products
WHERE id < 100;
