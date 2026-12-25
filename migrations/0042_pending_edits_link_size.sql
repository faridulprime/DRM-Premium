-- 0042_pending_edits_link_size (2026-12-26): Admin edit of a live
-- card waits in pending_edits (old version stays live until a
-- Moderator/Owner approves; re-editing updates the same row).
-- video_links.size is the uploader-entered file size shown inside
-- the download button. API/bot also create lazily (fail-safe).
CREATE TABLE IF NOT EXISTS pending_edits(
  video_id TEXT PRIMARY KEY,
  editor_id TEXT,
  payload_json TEXT NOT NULL,
  changes_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
ALTER TABLE video_links ADD COLUMN size TEXT;
