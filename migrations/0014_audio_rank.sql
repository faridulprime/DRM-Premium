-- 0014_audio_rank.sql — Owner star ranking for the header mini audio player (2026-12-04).
-- Adds an optional rank (1/2/3) to audio_tracks. NULL = unranked. Only one song
-- may hold each rank (enforced by the API, not by a DB constraint, because
-- assigning a rank clears it from any other song in the same request).
-- Play order: rank 1, rank 2, rank 3 first, then unranked songs by sort_order
-- (see GET /api/audio-tracks ORDER BY). The rank-1 song is what visitors hear
-- on entry (tracks[0] when there is no saved track_id).
-- Additive and idempotent: ALTER TABLE ... ADD COLUMN fails if the column
-- already exists, so only run once against a given database.
ALTER TABLE audio_tracks ADD COLUMN rank INTEGER;
CREATE INDEX IF NOT EXISTS idx_audio_tracks_rank ON audio_tracks(rank);
