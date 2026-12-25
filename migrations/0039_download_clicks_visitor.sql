-- 0039_download_clicks_visitor: visitor_key for /go click dedupe
-- (2026-12-26). Same visitor (session user "u:<id>" or signed guest
-- cookie "guest:<id>") + same link + same event counts once per
-- 10 minutes. No IP stored. ALTER TABLE ADD COLUMN is not
-- re-runnable once applied; the API fails open to plain counting
-- until it is applied.
ALTER TABLE download_clicks ADD COLUMN visitor_key TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_download_clicks_visitor
  ON download_clicks(link_id, event, visitor_key, created_at);
