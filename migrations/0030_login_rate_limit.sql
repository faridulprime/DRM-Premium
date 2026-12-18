-- 0030_login_rate_limit: login failure throttle buckets (2026-12-18).
-- One row per bucket: account, IP, and account+IP pair. bucket_key is a
-- SHA-256 hash (acct:/ip:/pair: prefix); raw IPs and identifiers are never
-- stored. The API is fail-safe until this is applied to production D1:
-- if the table is missing, login works exactly as before (no throttle).
-- Apply to production D1 to turn the throttle on. Re-running is safe.
CREATE TABLE IF NOT EXISTS login_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_login_rate_limits_updated
  ON login_rate_limits(updated_at);
