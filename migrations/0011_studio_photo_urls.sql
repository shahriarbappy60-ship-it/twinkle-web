-- 0011: Sync legacy SVG seed URLs for products 7, 9, and 12 to studio JPG assets

UPDATE products SET image_url = '/products/p7.jpg' WHERE id = 7 AND image_url = '/products/p7.svg';
UPDATE products SET image_url = '/products/p9.jpg' WHERE id = 9 AND image_url = '/products/p9.svg';
UPDATE products SET image_url = '/products/p12.jpg' WHERE id = 12 AND image_url = '/products/p12.svg';
