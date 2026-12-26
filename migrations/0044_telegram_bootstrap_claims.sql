-- 0044_telegram_bootstrap_claims: one-time bootstrap owner claim
-- (2026-12-26). A bootstrap username (@tf_faridul, @drm_mominur in
-- BOOTSTRAP_OWNERS, functions/telegram.js) may claim owner level
-- exactly once, ever. The claim row below closes the door
-- permanently: if the owner later renames on Telegram and a stranger
-- takes the freed username, that stranger gets NO access.
-- functions/telegram.js also creates this table lazily and seeds
-- claims for owners who already claimed before it existed, so code
-- may deploy before this migration. Re-running is safe.
-- How to re-enable a claim in future (manual, deliberate):
-- telegram-bot/BOOTSTRAP-OWNER-README.md — read it first.
CREATE TABLE IF NOT EXISTS telegram_bootstrap_claims (
  username TEXT PRIMARY KEY,
  telegram_id INTEGER,
  claimed_at INTEGER NOT NULL
);
