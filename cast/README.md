# Cast / কাস্ট উইন্ডো

The cast window opened from a card's actor row (full TMDB cast + title
description). One component = this folder only.

## Files
- `cast.html` — `<dialog id="castDialog">` fragment; middleware injects it
  at `<!--DRM-CAST-->` (clean asset path `/cast/cast`, no `.html` — a
  `.html` path gets a Cloudflare 308 and the fetch fails).
- `cast.css` — the window's own CSS, loaded right after `homepage.css`.
  Includes the panel shadow system (see root README rule 8).
- `cast.js` — cast logic, loaded after `content-detail.js` and right
  before `homepage.js`. People without a photo show
  `assets/icons/default-avatar.svg` (no initial-letter fallback).

## Interface
`window.DRMCast`:
- `open(id)` — fill and open the window for a video id. Homepage card
  click delegation (`.card-cast`) calls this. uiux-errors-10 pick 9A
  Latest-Request Lock: each open takes a sequence number and a stale
  (earlier, slower) `/api/cast` response is ignored, so it can never
  overwrite a newer title's cast; loading shows the gallery skeleton
  bars.
- `html(title, year, poster, overview, cast)` — cast body HTML string.

## Dependencies
`cast.js` uses homepage.js's `$`, `drmDialogOpen()` and the
shared `DRMUtils.esc()` (`shared/utils.js`), plus the
`videos` / `pendingVideos` arrays (classic scripts, resolved at call
time), and fetches `/api/cast`. Card-click delegation, `[data-close]`
routing, `bindDialogScroll()` and `drmDialogOpen/Close()` stay in
`homepage/homepage.js` because player/detail/moderation share them.
The card actor-row markup/CSS (`card-cast`) belongs to `content-card/`.
