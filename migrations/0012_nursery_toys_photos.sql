-- 0012: Upgrade Nursery & Toys product images (p10, p11, p13) to studio JPG photographs

UPDATE products SET image_url = '/products/p10.jpg' WHERE id = 10 AND image_url = '/products/p10.svg';
UPDATE products SET image_url = '/products/p11.jpg' WHERE id = 11 AND image_url = '/products/p11.svg';
UPDATE products SET image_url = '/products/p13.jpg' WHERE id = 13 AND image_url = '/products/p13.svg';
