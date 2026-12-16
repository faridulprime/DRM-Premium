-- 0027_chat_folders.sql — Spam + Restricted chat folders (2026-12-17).
-- Facebook Chats three-dot menu: Spam and Restricted accounts join the
-- existing mute/archive/block flags on conversation_flags.
--   spam=1       -> conversation lives in the Spam folder, no unread badge
--   restricted=1 -> conversation lives in Restricted, no unread badge,
--                   no sound/pop-up (sender is not told)
-- Folder precedence in the API: blocked > restricted > spam > archived.
-- Additive only; existing rows keep spam=0, restricted=0.
-- ALTER TABLE ... ADD COLUMN is not re-runnable once applied.
-- Apply to production D1 before relying on Spam/Restricted actions; the
-- API reads these columns defensively and returns needsMigration until
-- then, so deploying code first does not break Chats.
ALTER TABLE conversation_flags ADD COLUMN spam INTEGER NOT NULL DEFAULT 0;
ALTER TABLE conversation_flags ADD COLUMN restricted INTEGER NOT NULL DEFAULT 0;
