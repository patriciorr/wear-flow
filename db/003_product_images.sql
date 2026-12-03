BEGIN;

SELECT NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '003_product_images') AS apply_migration
\gset
\if :apply_migration
ALTER TABLE products ADD COLUMN image_key text;
INSERT INTO schema_migrations (version) VALUES ('003_product_images');
\endif

COMMIT;
