-- 0021: conversation flags + reports (2026-12-12, Facebook Messenger exact copy).
-- Per-user flags on a conversation peer: mute / archive / block.
CREATE TABLE IF NOT EXISTS conversation_flags (
  user_id TEXT NOT NULL,
  peer_id TEXT NOT NULL,
  muted INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  blocked INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, peer_id)
);
CREATE TABLE IF NOT EXISTS user_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL,
  reported_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
