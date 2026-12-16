# Functions (Cloudflare)

Must stay at the repo root — Cloudflare Pages requires it.

- `_middleware.js` — clean-URL routing (`pages` map), the `known` set
  of first path segments that are not usernames, fragment injection at
  the `<!--DRM-…-->` placeholders (clean asset paths, no `.html`), and
  the forced `site-shell.css/js` + `user-settings.js` versions.
  **The `/<username>` public-profile route must fall through to
  placeholder injection** — an early asset return leaves profile pages
  without drawer/toast/notifications/shell markup.
  New page = new folder + one `pages` line + the name in `known`.
- `api/[[path]].js` — the whole API (`/api/*`). Notes for editors:
  the URL variable is `u` — never redeclare it. The avatar handler
  (`/api/admin/users/<id>/avatar`) must stay **before** the admin
  guard or guests/members get 401 and blank avatars. Login errors stay
  generic. Follower lists are owner-only and the following count is
  privacy-gated (see `public-profile/README.md`). Presence respects
  the Active Status setting; chat folders (spam/restricted) and
  message remove/report are enforced here. Never expose secrets
  (e.g. the TMDB key) in API responses.
