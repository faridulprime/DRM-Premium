# developer/ — Recruitment Program 2027

- `/developer` (middleware maps it to `developer/developer.html`):
  launch post page + application form, midnight-blue matching
  cover 01-DRM (`#050B18` / `#4A9DFF` / `#0E1A30`).
- `cover.png` is the 01-DRM cover stored **base64-encoded** (the
  GitHub tooling here cannot push binary, same pattern as
  `og-image.png`); middleware decodes `/developer/cover.png`.
- `launch-banner.css/.js` — slim dismissible homepage banner
  linking here; auto-hides after 31 January 2027 (Asia/Dhaka).
- API: `GET/POST /api/developer` (apply / withdraw / verdict) in
  `functions/api/[[path]].js`; shared rules (seats 500/50,
  deadline, verdict, Telegram notify, launch post) live in
  `functions/_recruitment.js`, also used by `functions/telegram.js`
  (`/recruitment`, `/applications`, `/launchpost`, appok/appno
  buttons, launch post on `/start`).
- Tables: `recruitment_applications`, `telegram_launch_sent`
  (migration `0048`, also lazy-created).
