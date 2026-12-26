-- 0045: card reports (1A Frosted Report Sheet, gallery uiux-errors-10d).
-- video_reports: one row per submitted card-menu report. reporter_id is
-- a user id, or "guest:<uuid>" for the server-signed guest cookie (same
-- identity as card_reactions). The API dedupes one report per
-- reporter+video per 24h and notifies Owner/Moderators; no UNIQUE here
-- so a later, different reason can still be reported after 24h.
-- CREATE TABLE/INDEX IF NOT EXISTS; re-running is safe. The API also
-- creates the table lazily, so code may deploy before this is applied.
CREATE TABLE IF NOT EXISTS video_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL,
  video_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_video_reports_video ON video_reports(video_id, created_at);
CREATE INDEX IF NOT EXISTS idx_video_reports_reporter ON video_reports(reporter_id, video_id, created_at);
