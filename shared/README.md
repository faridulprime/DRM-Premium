# Shared

Site-wide runtime helpers and design tokens. **No component may be styled from here** — if a
rule names a component (header, card, dock, drawer…), it belongs in
that component's folder. Breaking this is what caused the old
"changed the code but nothing moved" override wars.

- `utils.js` — **the** shared client helpers: `DRMUtils.esc(value)`
  (HTML/attribute escaping incl. single quote; null/undefined → "")
  `DRMUtils.verifiedBadge(role)` (staff verified badge, deduped
  2026-12-25), `DRMUtils.otpTimer(wrap)` (9A OTP Frosted Timer Pill
  countdown: 30s resend ring + 10:00 validity chip, register and
  both reset surfaces; markup/CSS stay in their owner folders) and
  `DRMUtils.timeAgo(value, {unit:"s"|"ms", style, suffix, days,
  justNow, dateFormat})`. Middleware injects it as a classic script
  before `</head>` on every HTML page, so it runs before defer,
  classic and inline page scripts alike — bump its version constant
  in `functions/_middleware.js` after editing. No component may keep
  its own esc/time-ago copy (13 + 4 duplicates deleted 2026-12-18).
  Units: messages `created_at`/`last_at` are epoch seconds;
  notifications `created_at` and upload `uploadedAt` are milliseconds
  — always state `unit` at the call site.
  `utils.js` also runs the site-wide tooltip controller and
  `site-shell.css` owns the one `[data-tip]` tooltip style
  (homepage/notifications copies deleted 2026-12-18): a tooltip
  shows after a 450ms hover/focus delay and **always auto-hides
  3 seconds after appearing, mobile and PC**; a new tooltip resets
  the timer. Native `title=` is converted to `data-tip` on first
  hover/focus (iframes keep `title`). Never add a CSS `:hover`
  tooltip — it sticks on touch. Signup social icons keep their own
  portal tooltip in `signup/`, with the same 3s timer.
- `theme.css`, `theme-mode.css/js`, `site-shell.css/js` — global theme and shell behavior.
  The site runs on its baked default dark design (header `#252728`,
  body `#1c1c1d`); there is no light mode and no UI Customization.
- `site-shell.css/js` — global shell rules and shared navigation/dialog helpers. `site-shell.css` owns the
  html background (`#1c1c1d`); page folders must not restyle `html`
  (homepage/mobile-upload scope their variant with `html:has(body…)`). Middleware forces their
  `?v=` versions (`functions/_middleware.js` constants) — bump there.
  The old base reset that made buttons transparent with text glow was
  deleted; do not re-add glow or transparent-button resets.
  `site-shell.css` owns the site-wide tap/hold feedback root:
  `-webkit-tap-highlight-color:transparent` on html + every
  interactive element (the browser default paints a square blue
  box ignoring border-radius), `touch-action:manipulation`, and
  buttons not text-selecting on hold. No component re-declares it
  (17 duplicates deleted 2027-01-01); press feedback is each
  component's own rounded `:active`/`:hover` background. The SEO
  `/title/` page returns before shell injection, so its inline
  style carries the same two declarations.
  `site-shell.css` also owns the generic base (`*` box-sizing,
  `body` margin, `[hidden]` force) — moved from `header/header.css`
  2026-12-18; middleware injects this file into every HTML page.
  `site-shell.css` also owns the 7B text-size tokens
  (`--drm-text-size`/`--drm-text-scale`, S/M/L/XL = 13/15/18/21px;
  the scale zooms the page because component text is px-sized) and
  the one panel-shadow token
  `--drm-panel-shadow` (every floating panel/popup/menu uses
  `box-shadow:var(--drm-panel-shadow)`; dropdown's gallery-exact
  no-ring shadow is the only exception, in `dropdown.css`).
  `user-settings.js` restores the desktop `sidebar-open` state only
  on pages that have a drawer (`#ytSidebar` / `#signupSidebar`).
- Movie-library taxonomy and API client live under `homepage/folders/`, not in shared.
- Reusable code used by only one feature belongs inside that feature's folder.
  Example: Upload's Poster Finder request client and standalone page live in
  `upload/poster-finder/`, not in global `shared/`.
- `user-settings.js` — **Settings Sync**. Guests: device-only
  (localStorage, no server calls). Signed-in: account-synced via
  `GET/POST/DELETE /api/user-settings` (migration
  `0025_user_settings.sql`), debounced; on a new device the user is
  asked once whether to keep device or account settings. 7A: the
  account copy is always the base and device changes are a persisted
  overlay diff on top (reload in "This device" mode never starts
  from defaults, one toggle never overwrites the account set);
  "Saved" shows only after the server confirms, a failed save keeps
  the overlay and offers Retry. Logout
  erases browser preferences. Passwords/tokens are never stored.
  Chat/notification/display preferences ride in its `extra` store.
  Reset (`DRMSettings.reset`) DELETEs the account copy with a JSON
  content-type + body — the API 415s non-JSON writes, and without the
  header the account copy silently survived every reset.
  Middleware injects this script before `</body>` — bump its version
  constant in `functions/_middleware.js` after editing.
  Preview trigger: `?settings-popup=1`.

Mobile hunt 2026-12-17: broad theme colour force deleted (body colour only); settings merge dialog Escape/backdrop = not now, body scroll locked while open.

- Dropdowns are not shared CSS: they belong to `/dropdown/` (design 02 Apple Frosted). Native `<select>` styling was deleted from shared theme/sizing at the root.

- **2A Dismiss Shield** (gallery uiux-errors-10c, in
  `shared/site-shell.js`): site-wide, the outside click that closes
  a menu/panel (main menu, profile drawer, notifications,
  messenger panel/pops, folder panels, card context menu,
  dropdowns, emoji picker, audio volume) is swallowed at window
  capture so nothing beneath activates; a synthetic body click
  then runs each component's own existing closer. Header toggles
  are exempt so panel switching stays one click.
