-- 0012_home_sections.sql — Owner-managed homepage sections (Latest Released, Top Rated, ...).
-- Each row is one homepage section: its title, how its cards are sorted, which
-- categories it pulls from, how many cards it shows (30 = 5 rows x 6), its display
-- order, and whether it is visible. Managed by the owner from the homepage edit
-- modal; rendered by app.js from GET /api/home-sections. Additive and idempotent.
CREATE TABLE IF NOT EXISTS home_sections (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  sort_by TEXT NOT NULL DEFAULT 'release_date',
  sort_dir TEXT NOT NULL DEFAULT 'desc',
  categories TEXT NOT NULL DEFAULT '["all"]',
  card_limit INTEGER NOT NULL DEFAULT 30,
  sort_order INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_home_sections_visible_order ON home_sections(visible, sort_order);
-- Seed the two sections Maria defined (2026-12-04). INSERT OR IGNORE so re-running is safe.
INSERT OR IGNORE INTO home_sections(id,title,sort_by,sort_dir,categories,card_limit,sort_order,visible,created_at,updated_at) VALUES
 ('sec_latest','Latest Released','release_date','desc','["all"]',30,1,1,unixepoch(),unixepoch()),
 ('sec_toprated','Top Rated','rating','desc','["all"]',30,2,1,unixepoch(),unixepoch());
-- Rating for uploaded videos, so Top Rated keeps working on new uploads.
-- (Ratings previously existed only on the demo movies JSON, not in this table.)
ALTER TABLE videos ADD COLUMN rating REAL;
CREATE INDEX IF NOT EXISTS idx_videos_rating ON videos(rating);
