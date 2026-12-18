-- Delivery reports for bot-sent messages (2026-12-19).
-- Telegram bots get send success/failure only: no seen/read receipt and
-- no online status. last_active_at is stamped when a user talks to the bot.
CREATE TABLE IF NOT EXISTS telegram_sends (
  id TEXT PRIMARY KEY,
  sender_id INTEGER NOT NULL,
  sender_username TEXT NOT NULL DEFAULT '',
  target_id INTEGER NOT NULL,
  target_username TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'message',
  ok INTEGER NOT NULL DEFAULT 0,
  detail TEXT NOT NULL DEFAULT '',
  reported_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_telegram_sends_target ON telegram_sends(target_id, created_at);
ALTER TABLE telegram_access ADD COLUMN last_active_at INTEGER;
