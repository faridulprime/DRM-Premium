-- 0033_telegram_bot: Telegram control bot access + audit (2026-12-18).
-- telegram_access is keyed by the immutable Telegram user id; username
-- is stored lowercase for display/lookup only. telegram_grants holds
-- pending grants made by @username before that person first talks to
-- the bot; the grant is claimed (moved into telegram_access, locked to
-- their telegram_id) on first contact. Bootstrap owners (@tf_faridul,
-- @drm_mominur) are claimed in code, not seeded here, so no telegram_id
-- is guessed. created_at is epoch seconds. Re-running is safe.
CREATE TABLE IF NOT EXISTS telegram_access (
  telegram_id INTEGER PRIMARY KEY,
  username TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT 'moderator' CHECK (level IN ('owner','moderator')),
  granted_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_telegram_access_username
  ON telegram_access(username) WHERE username <> '';
CREATE TABLE IF NOT EXISTS telegram_grants (
  username TEXT PRIMARY KEY,
  level TEXT NOT NULL DEFAULT 'moderator' CHECK (level IN ('owner','moderator')),
  granted_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS telegram_audit (
  id TEXT PRIMARY KEY,
  telegram_id INTEGER NOT NULL,
  username TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_telegram_audit_created
  ON telegram_audit(created_at DESC);
