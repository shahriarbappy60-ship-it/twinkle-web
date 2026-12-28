-- 0021: Keep ONLY the 9 complete real-photo products (NB 36, NB 32, S 40, and 6 Wipes SKUs).
-- Removes all 22 dummy drafts (active = 0) and all 19 generic-photo Huggies SKUs.
-- Also removes orphaned media uploads no longer referenced by any product.
-- Historical order_items keep all snapshot columns intact if any existed.

UPDATE order_items
SET product_id = NULL, variant_id = NULL
WHERE product_id IS NOT NULL
  AND product_id NOT IN (102, 103, 106, 124, 125, 126, 127, 128, 129);

DELETE FROM product_variants
WHERE product_id NOT IN (102, 103, 106, 124, 125, 126, 127, 128, 129);

DELETE FROM products
WHERE id NOT IN (102, 103, 106, 124, 125, 126, 127, 128, 129);

DELETE FROM media
WHERE NOT EXISTS (
  SELECT 1 FROM products p
  WHERE p.image_url = '/api/media/' || media.id
     OR instr(p.gallery_json, '/api/media/' || media.id) > 0
);
