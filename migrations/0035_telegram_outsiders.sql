CREATE TABLE IF NOT EXISTS telegram_outsiders (telegram_id INTEGER PRIMARY KEY, username TEXT, hits INTEGER NOT NULL DEFAULT 0, last_at INTEGER);
