# Migrations (D1)

SQL migrations for the production D1 database. This copy holds
`0011`–`0033`; `manifest.json` lists the full fresh-database order
from `0001` with each file's purpose.

Rules:
- Never rename or edit a migration after it has been applied. Add a
  new numbered file and a `manifest.json` entry (next order number).
- `manifest.json` is documentation only — it does **not** record what
  is applied to any database. Never infer applied state from it;
  check the database itself.
- `ALTER TABLE … ADD COLUMN` migrations are not re-runnable once
  applied. Several API paths read new columns defensively
  (`needsMigration`) so code can deploy before the migration, but the
  feature stays off until it is applied.
- Latest: `0033_telegram_bot.sql` (Telegram control bot access/audit;
  webhook needs it applied plus bot secrets — see
  `telegram-bot/README.md`). Before it:
  `0032_download_clicks_country.sql` (country column for
  Owner /stats; API records without country until applied).
  Before it: `0031_download_clicks.sql` (ad gateway click counting;
  fail-safe uncounted until applied). Before it:
  `0030_login_rate_limit.sql` (login failure throttle buckets;
  the API is fail-safe unthrottled until it is applied to production).
  Before it: `0029_movie_library_schema_names.sql` (data-preserving
  rename of the former collection schema),
  `0028_message_remove_report.sql`, `0027_chat_folders.sql`,
  `0026_user_follows.sql`, `0025_user_settings.sql`.
- `0009_dumc_movie_library.sql` and `0010_dumc_release_years_1956_1959.sql` remain immutable historical migration files only. Their old filenames are required by already-applied D1 migration history; the live schema and runtime no longer use those names.
