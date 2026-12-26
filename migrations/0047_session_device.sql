-- 0047_session_device (2026-12-26): Security Vault (3A Frosted
-- Security Vault, gallery uiux-errors-10g). sessions gains the
-- device label/kind and coarse location captured at sign-in so the
-- Settings sheet can list real active sessions (Windows · Chrome,
-- Dhaka, BD) and revoke other devices. Only the SHA-256 token hash
-- is stored, as before; no raw token, no raw IP. The API adds these
-- columns lazily and falls back to the original insert, so code may
-- deploy before this is applied. ALTER TABLE ADD COLUMN is not
-- re-runnable once applied.
ALTER TABLE sessions ADD COLUMN device_label TEXT;
ALTER TABLE sessions ADD COLUMN device_kind TEXT;
ALTER TABLE sessions ADD COLUMN location_label TEXT;
