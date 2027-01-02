-- 0049_telegram_channel_launch: one-time launch post to the
-- official Telegram channels (@DRM_Premium, @DRM_Backup) once the
-- bot is a channel admin with Post Messages rights. Also created
-- lazily by functions/_recruitment.js. Re-running is safe.
CREATE TABLE IF NOT EXISTS telegram_channel_launch (
  channel TEXT PRIMARY KEY,
  message_id INTEGER,
  sent_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS telegram_channel_attempt (
  channel TEXT PRIMARY KEY,
  attempted_at INTEGER NOT NULL
);
