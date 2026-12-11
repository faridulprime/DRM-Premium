-- 0020: message replies + reactions (2026-12-12, Facebook Messenger exact copy).
-- reply_to_id: which message a message replies to (same conversation).
-- message_reactions: one reaction per user per message (PK enforces it).
ALTER TABLE messages ADD COLUMN reply_to_id TEXT;
CREATE TABLE IF NOT EXISTS message_reactions (
  message_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  emoji TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (message_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reactions_message ON message_reactions(message_id);
