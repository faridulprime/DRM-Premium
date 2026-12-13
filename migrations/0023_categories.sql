-- Content categories (2026-12-14): slug on existing categories table +
-- category_slug on videos. videos.category (name) stays for homepage compat.
-- Apply to production D1 BEFORE deploying code that reads/writes slug.
ALTER TABLE categories ADD COLUMN slug TEXT;
ALTER TABLE videos ADD COLUMN category_slug TEXT;
UPDATE categories SET slug = lower(replace(replace(trim(name), ' ', '-'), '_', '-')) WHERE slug IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug);
INSERT OR IGNORE INTO categories(id, slug, name, sort_order) VALUES
  ('cat-movie', 'movie', 'Movie', 1),
  ('cat-anime', 'anime', 'Anime', 2),
  ('cat-web-series', 'web-series', 'Web Series', 3),
  ('cat-tv-show', 'tv-show', 'TV Show', 4),
  ('cat-documentary', 'documentary', 'Documentary', 5);
UPDATE videos SET category_slug = lower(replace(replace(trim(category), ' ', '-'), '_', '-')) WHERE category_slug IS NULL AND category IS NOT NULL;
