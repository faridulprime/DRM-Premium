-- 0040_user_settings_revision: revision counter for settings sync
-- (2026-12-26). Two devices saving at once must not silently
-- overwrite each other: the client sends the revision it based its
-- save on, a stale save is rejected 409 with the current settings,
-- and the client merges its local change onto the latest and
-- retries. ALTER TABLE ADD COLUMN is not re-runnable once applied;
-- the API fails safe to the legacy unconditional upsert until
-- applied.
ALTER TABLE user_settings ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
