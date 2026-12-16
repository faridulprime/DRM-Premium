# Search / সার্চ

Homepage search lives here. One component = this folder only; do not
add its rules to shared/header/homepage CSS.

## Files
- `search.html` — the search form (`.yt-search`, `#search`,
  `#searchSubmit`). `header/header.html` holds only the
  `<!--DRM-SEARCH-->` placeholder; middleware injects this file into
  the header (clean asset path `/search/search`, no `.html`).
- `search.css` — search rules, linked right after the inline header
  style in `homepage.html` so first paint is unchanged. Search icon is
  the filled 16×16 icon (same paths as Chats search), no glow.
- `search.js` — input listener (140ms debounce), submit button, `?q=`
  URL restore/sync, and video matching (title/category/genre/actor/
  cast/year/storyline/language/country/quality, multi-word AND).
  Loaded right after `homepage.js`. Filtering is client-side; there is
  no search API endpoint.

## Interface
`window.DRMSearch`: `query()`, `matches(video)`,
`restoreQuery(params)`, `syncQuery(params)` — used by homepage.js's
`render()`, `renderMoviesPanel()`, `restoreHomeFilters()` and
`syncHomeFilterUrl()`. In return `search.js` uses homepage.js's `$`,
`render()`, `syncHomeFilterUrl()`, `renderLimit`, `RENDER_BATCH`
(classic scripts, shared scope).

## What remains elsewhere
- The category filter (`#categoryFilter`, shares the URL as
  `?category=`) is homepage logic in `homepage/homepage.js`.
- Other pages' own search boxes (signup, Chats panel, public-profile
  upload search) belong to those components; this one is homepage-only.
