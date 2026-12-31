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
  Loaded right after `homepage.js`. Matching/ranking run server-side
  (1A, gallery site-big-errors-10): homepage sends `q` to
  `GET /api/videos` and paints the ranked page; `matches()`/`rank()`/
  `reason()` here still label result cards and filter staff pending
  cards locally.

## Interface
`window.DRMSearch`: `query()`, `matches(video)`, `rank(video)`, `reason(video)`,
`restoreQuery(params)`, `syncQuery(params)` — used by homepage.js's
`render()`, `renderMoviesPanel()`, `restoreHomeFilters()` and
`syncHomeFilterUrl()`. In return `search.js` uses homepage.js's `$`,
`render()`, `syncHomeFilterUrl()`, `renderMoviesPanel()`
(classic scripts, shared scope).

## 2A Relevance ranking (2026-12-26, gallery uiux-errors-10b)
`window.DRMSearch.rank(video)` scores a match (exact title 1000,
title-prefix 700, title-contains 500, all-words-in-title 400,
some-word-in-title 300, cast 200, genre/category 150, storyline 100,
other 50) and `reason(video)` names the strongest matched field
("Exact title" / "Title match" / "Cast match" / "Genre match" /
"Storyline match"). Homepage search mode and the Movies panel sort
by rank and show the count heading, reason chips (`#1 exact` on an
exact first hit) and `<mark class="search-mark">` title highlights;
those styles live at the end of `search.css`.

## What remains elsewhere
- The category filter (1A Frosted Category Pill, shares the URL as
  `?category=`) is homepage logic in `homepage/homepage.js`.
- 4A Did-you-mean (`.search-dym` frosted card styles at the end of
  `search.css`): on no/weak (non-title) search results the API
  returns a `suggestion` (same edit-distance rule, computed over the
  filtered scope server-side) and the homepage shows the closest
  real title; tapping it applies that title as the query.
  `DRMSearch.suggestion(pool)` remains for local pools.
- Other pages' own search boxes (signup, Chats panel, public-profile
  upload search) belong to those components; this one is homepage-only.

## Search icon design (canonical — reuse this exact icon everywhere)

The site search icon is Facebook's filled 16×16 magnifier. It is a
**fill-drawn** icon: `fill="currentColor"`, **never** add `stroke` /
`stroke-width` (a leftover stroke rule once made it look excessively
bold; root-fixed 2026-12-24 by deleting that rule, not overriding).

Exact SVG (viewBox `0 0 16 16`, width/height 16):

```html
<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M10.743 2.257a6 6 0 1 1-8.485 8.486 6 6 0 0 1 8.485-8.486zm-1.06 1.06a4.5 4.5 0 1 0-6.365 6.364 4.5 4.5 0 0 0 6.364-6.363z"/><path d="M10.39 8.75a2.94 2.94 0 0 0-.199.432c-.155.417-.23.849-.172 1.284.055.415.232.794.54 1.103a.75.75 0 0 0 1.112-1.004l-.051-.057a.39.39 0 0 1-.114-.24c-.021-.155.014-.356.09-.563.031-.081.06-.145.08-.182l.012-.022a.75.75 0 1 0-1.299-.752z"/><path d="M9.557 11.659c.038-.018.09-.04.15-.064.207-.077.408-.112.562-.092.08.01.143.034.198.077l.041.036a.75.75 0 1 0 1.06-1.06 1.881 1.881 0 0 0-1.103-.54c-.435-.058-.867.018-1.284.175-.189.07-.336.143-.433.2a.75.75 0 0 0 .624 1.356l.066-.027.12-.061z"/><path d="m13.463 15.142-.04-.044-3.574-4.192c-.599-.703.355-1.656 1.058-1.057l4.191 3.574.044.04c.058.059.122.137.182.24.249.425.249.96-.154 1.41l-.057.057c-.45.403-.986.403-1.411.154a1.182 1.182 0 0 1-.24-.182zm.617-.616.444-.444a.31.31 0 0 0-.063-.052c-.093-.055-.263-.055-.35.024l.208.232.207-.206.006.007-.22.257-.026-.024.033-.034.025.027-.257.22-.007-.007zm-.027-.415c-.078.088-.078.257-.023.35a.31.31 0 0 0 .051.063l.205-.204-.233-.209z"/></svg>
```

Where it is used: header mobile search toggle (`header/header.html`),
search submit (`search/search.html`), Chats search and Chats People
rows (`homepage/homepage.js`), signup search (`signup/signup.html`).
Colour comes from the parent's `color` (header pill icon `#b0b3b8`).

## Search field design (Facebook pill, 2026-12-24)

Captured from facebook.com computed styles: pill height 40px,
border-radius 50px, background `#3a3b3c` (focus `#4e4f50`), icon
16px at left inside (12px from pill edge), input padding
`7px 8px 9px`, font `"Segoe UI Historic","Segoe UI",Helvetica,Arial`
15px weight 400, text `#e2e5e9`, placeholder `#b0b3b8`, no border.
Desktop pill width 252px. Mobile: same pill full width, close ×
inside at right. All rules live in `search/search.css` only.

## One Query, Two Mirrors (4A, gallery uiux-errors-10c)

Header search (`#search`) and Movies panel search
(`#movieLibrarySearch`) are one query: typing in either mirrors
into the other instantly, either x clear (`#searchClear` desktop /
`#movieLibrarySearchClear`; mobile header keeps its close x)
empties both, and `restoreQuery()` starts both in sync. Logic in
`search/search.js` (`mirrorSearchQuery()`); the header input stays
the single source `DRMSearch.query()` reads.

## Slim-bar search mirror (5B, gallery site-big-errors-10)

The mobile slim bar carries a real search input
(`#slimSearchInput`, markup/open-close in `homepage.js`
`initSlimBar()`, bar layout in `header/header.css`, pill styles
at the end of `search.css`). It is a third mirror of the same
query: typing there dispatches into `#search` (render/URL sync
run once), header/Movies typing mirrors back via
`mirrorSearchQuery()`, its x clear (`#slimSearchClear`) empties
all three, and Enter only dismisses the keyboard — no scroll
dock, no scroll jump.
