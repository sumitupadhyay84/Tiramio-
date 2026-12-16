-- Product catalog & stock availability tables. Safe to run repeatedly on new or existing databases.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  weight_grams INTEGER,
  price_paise INTEGER NOT NULL CHECK (price_paise >= 0),
  short_description TEXT NOT NULL DEFAULT '',
  badge TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '/images/tiramisu-hero.jpg',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  is_in_stock BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Upgrade pre-existing products tables without clobbering current stock flags.
ALTER TABLE products ALTER COLUMN weight_grams DROP NOT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS short_description TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS badge TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '/images/tiramisu-hero.jpg';
ALTER TABLE products ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_in_stock BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE products ADD COLUMN IF NOT EXISTS sort_order SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_products_active_sort ON products(active, sort_order, name);

CREATE TABLE IF NOT EXISTS product_stock_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_slug TEXT NOT NULL,
  previous_in_stock BOOLEAN,
  new_in_stock BOOLEAN NOT NULL,
  actor_id TEXT NOT NULL,
  bulk_scope TEXT NOT NULL DEFAULT 'single' CHECK (bulk_scope IN ('single', 'selected', 'all')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_stock_audit_created
  ON product_stock_audit_logs(product_slug, created_at DESC);

-- Seed core Dear Misu products while preserving existing admin is_in_stock / active states.
INSERT INTO products (slug, name, weight_grams, price_paise, short_description, badge, image_url, sort_order)
VALUES
  ('mini', 'Dear Misu Mini', NULL, 11900, 'Your personal pause. Just enough to make the day sweeter.', 'PERSONAL TREAT · SAVE ₹10', '/images/dearmisu-mini-card.webp', 1),
  ('classic', 'Dear Misu Classic', NULL, 17900, 'The just-right box for your favourite dessert moment.', 'MOST LOVED · SAVE ₹11', '/images/dearmisu-classic-card.webp', 2),
  ('share', 'Dear Misu Share Box', NULL, 23900, 'More layers, more spoons, more reasons to gather.', 'BEST VALUE · SAVE ₹21', '/images/dearmisu-share-card.webp', 3)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  weight_grams = EXCLUDED.weight_grams,
  price_paise = EXCLUDED.price_paise,
  short_description = EXCLUDED.short_description,
  badge = EXCLUDED.badge,
  image_url = EXCLUDED.image_url,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();
