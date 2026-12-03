BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version text PRIMARY KEY
);

SELECT NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version = '001_catalog') AS apply_migration
\gset
\if :apply_migration
CREATE TABLE products (
  id text PRIMARY KEY,
  name_en text NOT NULL,
  name_es text NOT NULL,
  description_en text NOT NULL,
  description_es text NOT NULL,
  category text NOT NULL,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE product_variants (
  id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES products(id),
  size text NOT NULL,
  color text NOT NULL,
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  stock integer NOT NULL CHECK (stock >= 0),
  UNIQUE (product_id, size, color)
);

INSERT INTO products (id, name_en, name_es, description_en, description_es, category)
VALUES
  ('essential-tee', 'Essential T-shirt', 'Camiseta esencial', 'A soft everyday T-shirt.', 'Una camiseta suave para cada día.', 'tops'),
  ('everyday-trousers', 'Everyday trousers', 'Pantalón diario', 'Relaxed trousers for everyday wear.', 'Un pantalón cómodo para el día a día.', 'bottoms'),
  ('canvas-tote', 'Canvas tote', 'Bolso de lona', 'A practical canvas bag.', 'Un bolso de lona práctico.', 'accessories');

INSERT INTO product_variants (id, product_id, size, color, price_cents, stock)
VALUES
  ('tee-s-black', 'essential-tee', 'S', 'black', 2499, 8),
  ('tee-m-black', 'essential-tee', 'M', 'black', 2499, 5),
  ('tee-m-white', 'essential-tee', 'M', 'white', 2599, 4),
  ('trousers-m-beige', 'everyday-trousers', 'M', 'beige', 4999, 3),
  ('trousers-l-black', 'everyday-trousers', 'L', 'black', 4999, 2),
  ('tote-one-beige', 'canvas-tote', 'one-size', 'beige', 1999, 12);

INSERT INTO schema_migrations (version) VALUES ('001_catalog');
\endif
COMMIT;
