-- 0038_password_reset_otps: email OTP password reset (2026-12-26).
-- One row per email; user_id is NULL for unknown emails so request
-- behaviour/rate limits stay uniform (no account enumeration).
-- The API also CREATEs IF NOT EXISTS lazily, so reset works even
-- before this file is applied; re-running is safe.
CREATE TABLE IF NOT EXISTS password_reset_otps (
  email TEXT PRIMARY KEY,
  user_id TEXT,
  code_hash TEXT NOT NULL,
  ip_hash TEXT,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_password_reset_otps_ip
  ON password_reset_otps(ip_hash, created_at);
