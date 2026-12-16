-- 0026_user_follows.sql — follower/following system (2026-12-16).
-- One row per follow edge: follower_id follows following_id.
-- Public profile shows "N followers · N following" (Facebook-style,
-- under the name) with clickable lists; intro/bio sits right below.
-- Additive and idempotent; no existing rows are changed.
CREATE TABLE IF NOT EXISTS user_follows (
  follower_id TEXT NOT NULL,
  following_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);
CREATE INDEX IF NOT EXISTS idx_user_follows_following
  ON user_follows(following_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_follows_follower
  ON user_follows(follower_id, created_at DESC);
