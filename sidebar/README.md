# Sidebar / সাইডবার

One drawer, two forms — desktop and mobile in separate folders so the
name alone says which is which. Menu (both): Home / Movies /
Settings Sync / Follow Us / DRM– Backup.

## Structure
- `desktop-sidebar/` — desktop drawer (`desktop-sidebar.html/css/js`).
  Middleware injects the markup at `<!--DRM-SIDEBAR-->` (homepage +
  public profile). Its CSS is also loaded by the signup page (its own
  drawer copy). Messages/profile stopped loading it 2026-12-18 —
  they have no drawer markup, and the restored `sidebar-open` state
  pushed their `<main>` 240px right.
- `mobile-sidebar/` — mobile (≤760px) drawer (`mobile-sidebar.html/
  css/js`), Design 02 Frosted Glass: floating, **230px** wide,
  `top:58px` below the menu button, 34px frosted close disc in the
  corner. Middleware injects its brand header at
  `<!--DRM-MOBILE-SIDEBAR-->`, which sits inside
  `desktop-sidebar.html`.

## Rules
- One component = one folder. Drawer CSS lives only in `sidebar/`;
  no other folder may style `.yt-sidebar` / `.side-link` / the backdrop.
  `shared/` may hold tokens only.
- Never delete the `<!--DRM-SIDEBAR-->` / `<!--DRM-MOBILE-SIDEBAR-->`
  placeholders — middleware finds them to inject.
- The `/<username>` route in `functions/_middleware.js` must fall
  through to placeholder injection, never early-return an asset
  response, or the drawer will not open on profile pages.
- Click wiring: `homepage/homepage.js` on the homepage,
  `desktop-sidebar.js` on other pages (avoids double-toggle).
- The signup page still has its own drawer copy in `signup/signup.html`
  (it loads `desktop-sidebar.css`). The upload page has its own
  `up-side-link` rail, not this drawer. Do not "fix" either by wiring
  this drawer into them without checking their own wiring first.
