# Repository Structure

This repository is a static Cloudflare Pages site with a D1-backed API. Keep public page routes stable while grouping implementation assets by responsibility.

## Top-level layout

- Root HTML files are public entry points. Keep `index.html`, `admin.html`, `live-users.html`, `profile.html`, `signup.html`, and `DRM-Studio.html` at the repository root so their existing routes do not change.
- `assets/css/pages/` contains page-level and shared-shell stylesheets.
- `assets/js/pages/` contains page-level and shared browser scripts.
- `assets/colors/`, `assets/dufs/`, `assets/dulm/`, `assets/dusb/`, `assets/motion/`, `assets/positioning/`, and `assets/sizing/` contain focused design-system and feature modules. Keep these modules in their existing domain folders.
- `functions/` contains Cloudflare Pages Functions and API middleware.
- `migrations/` contains ordered D1 SQL migrations and the migration manifest.
- `scripts/` contains automated checks and validation utilities.
- `docs/` contains specifications, audits, and continuity notes.
- `audio/` contains audio assets; `src/` contains source modules; `design-previews/` contains standalone design experiments; `google-apps-script/` contains the mailer integration.

## Asset conventions

- HTML entry points should reference styles using absolute paths under `/assets/css/pages/`.
- HTML entry points should reference browser scripts using absolute paths under `/assets/js/pages/`.
- The Pages middleware injects the shared shell stylesheet and script from those canonical paths.
- `_redirects` retains HTTP 200 compatibility rewrites from the former root-level CSS/JS URLs to their new locations. Keep these while old bookmarks, cached HTML, or external references may still use the legacy paths.
- When adding a page, keep its HTML route at the root unless routing is deliberately redesigned. Put its CSS/JS in the corresponding asset folder and update the page references, tests, and workflow path filters.

## Change-safety rules

- Do not move or rename public HTML entry points as part of asset cleanup.
- Do not flatten the existing feature/design-system folders under `assets/`.
- Update test file paths and GitHub Actions `paths` filters whenever an asset moves.
- Preserve the existing cache-busting query strings when changing asset URLs.
- Run the sizing smoke test and browser audit before merging. A successful repository write is not a substitute for rendered browser verification.
