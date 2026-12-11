-- 0017_moderation: Moderator role + pending-approval upload workflow.
-- Adds approval_status to videos (admin uploads start 'pending', owner/moderator
-- uploads are 'approved' immediately) and a video_links table for the per-quality
-- download links collected on the Upload page (480P, 720P, 720P HEVC, 1080P,
-- 1080P HEVC, 2K, 4K). Additive and idempotent; no existing rows are changed.
ALTER TABLE videos ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'approved';
CREATE TABLE IF NOT EXISTS video_links (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  quality TEXT NOT NULL,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_video_links_video ON video_links(video_id);
