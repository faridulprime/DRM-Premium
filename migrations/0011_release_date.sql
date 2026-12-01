-- 0011_release_date.sql — Add an optional release date to videos.
-- The Upload Studio "Release Date" picker stores an ISO calendar date
-- (YYYY-MM-DD). Nullable: older videos simply have no release date.
-- Additive and idempotent; no existing rows are changed.
ALTER TABLE videos ADD COLUMN release_date TEXT;
CREATE INDEX IF NOT EXISTS idx_videos_release_date ON videos(release_date);
