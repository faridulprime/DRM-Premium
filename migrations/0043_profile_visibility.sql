-- Bio/location public-profile visibility toggles (2026-12-26). Default public.
ALTER TABLE user_profiles ADD COLUMN bio_public INTEGER NOT NULL DEFAULT 1;
ALTER TABLE user_profiles ADD COLUMN location_public INTEGER NOT NULL DEFAULT 1;
