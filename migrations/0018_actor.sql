-- 0018_actor: Lead actor name + photo on videos, for the homepage card actor row
-- and the public cast window. Additive; no existing rows are changed.
-- actor_name: lead actor auto-filled from TMDB credits on the Upload page.
-- actor_photo: effective character photo URL (manual link wins, else TMDB default).
ALTER TABLE videos ADD COLUMN actor_name TEXT;
ALTER TABLE videos ADD COLUMN actor_photo TEXT;
