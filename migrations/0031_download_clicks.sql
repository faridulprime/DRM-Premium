-- 0031_download_clicks: ad gateway (/go) click counting (2026-12-18).
-- One row per gateway view and per resolved download. user_id is NULL
-- for guests; no IP or raw URL is stored. The API is fail-safe until
-- this is applied to production D1: counting is skipped, downloads
-- still work. Re-running is safe.
CREATE TABLE IF NOT EXISTS download_clicks (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  link_id TEXT NOT NULL,
  quality TEXT NOT NULL DEFAULT '',
  user_id TEXT,
  event TEXT NOT NULL DEFAULT 'download',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_download_clicks_video
  ON download_clicks(video_id, created_at);
CREATE INDEX IF NOT EXISTS idx_download_clicks_created
  ON download_clicks(created_at);
