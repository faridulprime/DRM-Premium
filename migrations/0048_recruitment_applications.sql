-- 0048_recruitment_applications: Recruitment Program 2027
-- (500 Administrators + 50 Moderators, applications 1-31 Jan 2027
-- Asia/Dhaka, /developer page). Also created lazily by
-- functions/_recruitment.js so the feature works before this runs.
-- created_at/decided_at are epoch milliseconds. Re-running is safe.
CREATE TABLE IF NOT EXISTS recruitment_applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  position TEXT NOT NULL CHECK (position IN ('admin','moderator')),
  full_name TEXT NOT NULL,
  experience TEXT NOT NULL DEFAULT '',
  availability TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  telegram_username TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','withdrawn')),
  created_at INTEGER NOT NULL,
  decided_at INTEGER,
  decided_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_recruit_user
  ON recruitment_applications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recruit_pending
  ON recruitment_applications(status, created_at);
CREATE INDEX IF NOT EXISTS idx_recruit_tg
  ON recruitment_applications(telegram_username, status);

-- One-time /launchpost broadcast dedupe: a telegram_id present here
-- has already received the launch post from the broadcast.
CREATE TABLE IF NOT EXISTS telegram_launch_sent (
  telegram_id INTEGER PRIMARY KEY,
  sent_at INTEGER NOT NULL
);
