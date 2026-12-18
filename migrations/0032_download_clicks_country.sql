-- 0032_download_clicks_country: country for ad gateway click counting
-- (2026-12-18). Two-letter country from Cloudflare req.cf.country only;
-- no IP address is stored. Existing rows keep '' (unknown).
-- ALTER TABLE ADD COLUMN is not re-runnable once applied; the API
-- records without country until this is applied (fail-safe).
ALTER TABLE download_clicks ADD COLUMN country TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_download_clicks_country
  ON download_clicks(country, created_at);
