-- 0025_user_settings.sql — per-account user settings (2026-12-14).
-- Logged-in users' preferences (audio, UI, language, notifications, sidebar)
-- as one JSON document. Guests keep settings only on their own device
-- (localStorage) — no guest rows, no server load. Additive and idempotent.
CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY,
  settings_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
