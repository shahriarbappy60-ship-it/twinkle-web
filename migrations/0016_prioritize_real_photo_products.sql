-- 0016: Keep all complete real-photo products (with primary + detail infographic)
-- at the very top of the catalog (sort_order 1..5), followed by remaining live SKUs
-- in size sequence (NB → S → M → L → XL → XXL).

UPDATE products SET sort_order = 1 WHERE id = 102; -- Huggies Dry Tape NB (36 pcs)
UPDATE products SET sort_order = 2 WHERE id = 103; -- Huggies Natural Soft Pre Tape NB (32 pcs)
UPDATE products SET sort_order = 3 WHERE id = 106; -- Huggies Wonder Pants S (40 pcs)
UPDATE products SET sort_order = 4 WHERE id = 124; -- Supermom Premium Mild Baby Wipes (120 pcs)
UPDATE products SET sort_order = 5 WHERE id = 125; -- Kinder Baby Wet Wipes Pouch (120 pcs)

-- Shift remaining live SKUs after the complete real-photo products
UPDATE products SET sort_order = 10 WHERE id = 101;
UPDATE products SET sort_order = 11 WHERE id = 105;
UPDATE products SET sort_order = 12 WHERE id = 107;
UPDATE products SET sort_order = 13 WHERE id = 108;
UPDATE products SET sort_order = 14 WHERE id = 109;
UPDATE products SET sort_order = 15 WHERE id = 110;
UPDATE products SET sort_order = 16 WHERE id = 111;
UPDATE products SET sort_order = 17 WHERE id = 112;
UPDATE products SET sort_order = 18 WHERE id = 113;
UPDATE products SET sort_order = 19 WHERE id = 114;
UPDATE products SET sort_order = 20 WHERE id = 115;
UPDATE products SET sort_order = 21 WHERE id = 116;
UPDATE products SET sort_order = 22 WHERE id = 117;
UPDATE products SET sort_order = 23 WHERE id = 118;
UPDATE products SET sort_order = 24 WHERE id = 119;
UPDATE products SET sort_order = 25 WHERE id = 120;
UPDATE products SET sort_order = 26 WHERE id = 121;
UPDATE products SET sort_order = 27 WHERE id = 122;
UPDATE products SET sort_order = 28 WHERE id = 123;
