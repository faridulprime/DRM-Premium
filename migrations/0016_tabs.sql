-- 0016_tabs.sql — HISTORICAL (2026-12-05): Add Tab strip tabs.
-- The tab editor and /api/tabs were deleted 2026-12-18; this table is unused.
-- Kept only so applied-migration history stays intact. Do not build on it.
-- tabs holds the custom tabs shown in the All/Movies strip between "All" and
-- "Movies". kind is 'filter' (show videos from a category) or 'link' (go to a
-- URL). target is the category name (filter) or the URL (link). icon is an
--
-- Additive and idempotent; no existing rows are changed.
CREATE TABLE IF NOT EXISTS tabs (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  kind TEXT NOT NULL,
  target TEXT NOT NULL,
  icon TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tabs_sort ON tabs(sort_order, id);
