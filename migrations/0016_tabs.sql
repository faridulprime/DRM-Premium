-- 0016_tabs.sql — Add Tab: owner-managed strip tabs (2026-12-05).
-- tabs holds the custom tabs shown in the All/Movies strip between "All" and
-- "Movies". kind is 'filter' (show videos from a category) or 'link' (go to a
-- URL). target is the category name (filter) or the URL (link). icon is an
-- override keyword (NULL = auto-pick from the label, same keyword rules as
-- categoryTabIcon in app.js). "All" and "Movies" are NOT rows here — they stay
-- hardcoded in app.js renderCategoryTabs. Managed by the owner from the Add Tab
-- dialog (tab-editor.js tab-01); GET /api/tabs is public (visible only for
-- guests, all rows for the owner), all writes are owner-only
-- (functions/api/[[path]].js).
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
