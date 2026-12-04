-- 0013_audio_player.sql — Mini audio player in the header (2026-12-04).
-- audio_tracks: the playlist (owner-managed via POST/PUT/DELETE /api/audio-tracks).
--   Songs themselves are MP3 files under /audio/ in the repo, served by
--   Cloudflare Pages at https://drmpremium.bond/audio/<file>.mp3 (no R2 —
--   Maria has no Cloudflare payment method).
-- audio_prefs: remembered play/pause + position + volume + current track.
--   key is "user:<id>" when logged in, else "ip:<sha256-hex of the IP>"
--   (the raw IP is never stored). Guests also keep a copy in localStorage.
-- Additive and idempotent.
CREATE TABLE IF NOT EXISTS audio_tracks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist TEXT,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audio_tracks_active_order ON audio_tracks(active, sort_order);
-- Placeholder track so the player is testable before Maria uploads her songs.
-- Replace this row with her real MP3s (see audio/README.md).
INSERT OR IGNORE INTO audio_tracks(id,title,artist,url,sort_order,active) VALUES
 ('track_placeholder','SoundHelix Song 1 (Placeholder)','SoundHelix','https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',1,1);
CREATE TABLE IF NOT EXISTS audio_prefs (
  key TEXT PRIMARY KEY,
  playing INTEGER NOT NULL DEFAULT 1,
  position REAL NOT NULL DEFAULT 0,
  volume REAL NOT NULL DEFAULT 0.8,
  track_id TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
