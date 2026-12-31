# Content Detail / কনটেন্ট ডিটেইল

## ⚠️ Rule — read this first

**This `content-detail/` folder holds ALL content detail windows** (the
large window that opens when a card is clicked). One detail type = one
set of html/css/js files here; future types must **never** get a new
top-level folder (e.g. `anime-detail.*`, `series-detail.*` would live
here). Cards live in `content-card/`; detail windows live here.
If a new detail needs middleware injection, add its clean path
`/content-detail/<type>-detail` in `functions/_middleware.js` and one
line to the file list below.

## Files
- `content-detail.html` — `<dialog id="contentDetailDialog">` fragment;
  middleware injects it at `<!--DRM-CONTENT-DETAIL-->` (clean path
  `/content-detail/content-detail`, no `.html`).
- `content-detail.css` — the dialog's own CSS, loaded right after
  `homepage.css`. No other folder may style it.
- `content-detail.js` — detail logic, loaded after `content-card.js`
  and right before `homepage.js`.

## Interface
`window.DRMContentDetail`: `open(video)` (fills the dialog, pushes one
history entry with `?v=` for the sheet session — uiux-errors-10 2A:
browser Back closes the sheet and restores the page scroll,
related-title switches `replaceState` inside the same entry, and a
Forward landing on the leftover detail entry cleans it in place
instead of reopening, so there is no back-button trap),
`close()` (consumes the pushed entry via `history.back()`, animated
close, scroll/focus restored), `init()` (cancel/backdrop/
close/download/related binding; homepage.js calls it), `html(video)`.

## Dependencies
Uses homepage.js's `$`, `thumb()`, `releaseLabel()`, the shared
`DRMUtils.esc()` (`shared/utils.js`),
`drmDialogOpen/Close()`, `bindDialogScroll()` and the `videos` array,
plus `window.DRMContentCard.fitAll()` for related posters. Card-click
delegation, the `?v=` deep link and `[data-close]` routing stay in
`homepage/homepage.js`. The cast window is its own component in `cast/`.

## Data
Storyline, runtime and cast (up to 8 people) show when the video has
them; sections hide when data is missing. Data comes from
`videos.storyline`, `videos.runtime`, `videos.cast_json`
(migration `0024_storyline_runtime_cast.sql`), auto-filled from TMDB at
upload via `/api/movie-details`. Cast without a photo shows
`assets/icons/default-avatar.svg`.

## Current design
PC design 09 Organic Leaf, mobile design 19 Bubble Pop. The download
panel is uiux-errors-10 pick 3B Hero Action Glass Panel (owner pick
2026-12-26, exact gallery CSS): a glass sheet under the title, before
storyline — the old download section below cast/share is deleted, not
duplicated. Full-width DOWNLOAD rows, best quality first and green
(#00e676), quality + file size inside the row (empty size = quality
only). No links shows an honest "Download unavailable" sheet with a
Backup channel button (a failed detail load says it couldn't load
instead). Rows open the signed `/go` ad gateway (`ad-gateway/`),
never the raw link.
Edit pen design 02 Brand Green Disc: 40px green circle top-right,
left of the close button, shown only when the API detail response
says `can_edit` (Admin on own card; Moderator/Owner on any card).
It links to `/upload?edit=<id>` (prefilled edit mode, Update
button). An Admin update of a live card waits in `pending_edits`
for Moderator/Owner approval — the old version stays live.
Desktop sheet max 1180×680; the poster is an inset premium card that
scrolls up with the content (not sticky); the scrollbar is hidden but
scrolling works; a bottom fade + "More below" pill (4B) shows while
more content is below. Mobile poster is compact (3B: ~46% width,
max 190px, 2/3 aspect) so title + download fit the first screen. Badges one per corner
on the poster and on related cards: rating top-left, quality top-right
(real data only), type bottom-left, category bottom-right; views only
if the API provides them. Related is 3A True Related
(`scoreRelated()` in `content-detail.js`): shared cast/genre/
category/year score first with a reason chip on the card ("Same
cast" / "Same genre" / "Same category" / "Same year", `.rel-reason`
in `content-detail.css`); zero-score titles fill leftover slots as
Latest (newest `release_date` first, no chip), 30 cards, current
title excluded; mobile related grid is 2 per row. When the video
has a `trailer_url`, the poster centre carries the glass trailer
play button (`.detail-trailer-play`) opening the card-owned modal
player (`DRMContentCard.openTrailer`). Telegram backup link
(https://t.me/DRM_Backup) sits under the 3B download panel.
Desktop left column: poster card, then a 300x250 ad slot
(`.detail-ad`, hidden until `ad-gateway/detail-ad.js` confirms
desktop + non-staff; mobile never loads/shows it) filling the empty
space under the poster beside Related. Ad config lives only in
`ad-gateway/ad-config.js`.
Poster sizing: stored `thumbnail_url` is usually TMDB `w500`
(sometimes external). For TMDB URLs only,
`posterSrc()` in `content-detail.js` swaps the `/t/p/<size>/`
segment and emits `srcset` capped at the stored width — main poster
w342/w500 (w780 only if stored was `original`, which previously
loaded full-size), `sizes="(max-width:760px) min(46vw,190px),
372px"`, eager + `decoding=async`; related posters w185/w342,
`sizes="(max-width:760px) 30vw, 140px"`, still `loading=lazy` +
`decoding=async`. Nothing loads larger than before; non-TMDB URLs
pass through untouched; TMDB has no documented WebP format
parameter, so none is used. Cast photos stay TMDB `w185` (next
profile size down, w45, is too small for the 42px avatar at retina).
