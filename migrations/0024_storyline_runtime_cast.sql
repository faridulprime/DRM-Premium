-- Content detail richness (2026-12-14): storyline, runtime and full cast
-- on videos, auto-filled from TMDB on the Upload page and shown in the
-- content-detail window. Additive; no existing rows are changed.
-- storyline: TMDB overview text.
-- runtime: display string, e.g. '2h 15m' (TV: episode runtime).
-- cast_json: JSON array of up to 8 {name, character, photo} objects.
-- Apply to production D1 BEFORE relying on the new fields. The API code
-- falls back to the old columns if this migration has not run yet, so
-- deploying code first does not break /api/videos or upload.
ALTER TABLE videos ADD COLUMN storyline TEXT;
ALTER TABLE videos ADD COLUMN runtime TEXT;
ALTER TABLE videos ADD COLUMN cast_json TEXT;
