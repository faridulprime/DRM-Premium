-- 0028: per-user message remove + message reports (2026-12-17, Facebook dock More menu).
-- message_removed: "Remove" hides a message for that user only; the other side still sees it.
-- message_reports: one report per user per message (UNIQUE dedupes repeat reports).
CREATE TABLE IF NOT EXISTS message_removed (
  user_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, message_id)
);
CREATE INDEX IF NOT EXISTS idx_message_removed_message ON message_removed(message_id);
CREATE TABLE IF NOT EXISTS message_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  reported_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (reporter_id, message_id)
);
CREATE INDEX IF NOT EXISTS idx_message_reports_message ON message_reports(message_id);
