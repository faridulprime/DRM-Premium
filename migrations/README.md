# Migrations (D1)

SQL migrations for the production D1 database. This copy holds
`0011`–`0028`; `manifest.json` lists the full fresh-database order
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
- Latest: `0028_message_remove_report.sql` (message remove/report).
  Before it: `0027_chat_folders.sql` (spam/restricted),
  `0026_user_follows.sql`, `0025_user_settings.sql`.
