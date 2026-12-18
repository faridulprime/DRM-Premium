# Poster Finder

This folder owns the reusable poster-search client and the standalone Poster Finder page.

## Files
- `poster-search.js` — the single client for `GET /api/poster-search`; exposes `window.DRMPosterSearch.search(query)`.
- `poster-finder.html` — standalone Finder page served by `/drmfinder` and the legacy `/poster-finder` alias.
- `poster-finder.css` — standalone page styling only.
- `poster-finder.js` — standalone page rendering and Copy/Open controls.

## Upload integrations
The same request client is loaded by `upload/Desktop-Upload/desktop-upload.html` before the Upload scripts:
- `desktop-upload-automation.js`: desktop Title suggestions and title verification/auto-detect.
- `desktop-upload-poster-rail.js`: More posters fallback and the mobile Upload Finder panel.
- The desktop and mobile Upload views intentionally share one DOM and one logic set.

## Rules
- Do not add another direct `/api/poster-search` fetch implementation. Use `DRMPosterSearch.search(query)`.
- Keep the helper script before any Upload script that calls it.
- Keep the clean URL aliases in `functions/_middleware.js` in sync when changing the standalone page path.
- The Finder returns poster URLs for staff to copy; it does not publish or modify a video by itself.
