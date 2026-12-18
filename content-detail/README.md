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
`window.DRMContentDetail`: `open(video)` (fills the dialog, sets `?v=`),
`close()` (animated close, clears `?v=`), `init()` (cancel/backdrop/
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
PC design 09 Organic Leaf, mobile design 19 Bubble Pop. Download
buttons are design 03 Neon Ring on desktop AND mobile: a plain click
plays the full animation (~1050ms) plus 300ms before opening the link
in a new tab, so everyone sees the design — do not optimise that delay
away. Repeat clicks during the animation are ignored; middle/Cmd/Ctrl
click opens normally at once. Buttons open the signed `/go` ad
gateway (`ad-gateway/`), never the raw link — public
`/api/videos` returns `{id, quality, go}` only.
Desktop sheet max 1180×680; the poster is an inset premium card that
scrolls up with the content (not sticky); the scrollbar is hidden but
scrolling works. Mobile poster is a tall portrait card (~70% width,
max 280px, 2/3 aspect) below the close button. Badges one per corner
on the poster and on related cards: rating top-left, quality top-right
(real data only), type bottom-left, category bottom-right; views only
if the API provides them. There is no "Download / …" heading (a
same-height spacer keeps positions unchanged). Related = 30 Latest
Released cards, newest `release_date` first, current title excluded;
mobile related grid is 3 per row. Telegram backup link
(https://t.me/DRM_Backup) sits under the download buttons.
Desktop left column: poster card, then a 300x250 ad slot
(`.detail-ad`, hidden until `ad-gateway/detail-ad.js` confirms
desktop + non-staff; mobile never loads/shows it) filling the empty
space under the poster beside Related. Ad config lives only in
`ad-gateway/ad-config.js`.
Poster sizing: stored `thumbnail_url` is usually TMDB `w500`
(sometimes external / YouTube `hqdefault`). For TMDB URLs only,
`posterSrc()` in `content-detail.js` swaps the `/t/p/<size>/`
segment and emits `srcset` capped at the stored width — main poster
w342/w500 (w780 only if stored was `original`, which previously
loaded full-size), `sizes="(max-width:760px) min(70vw,280px),
372px"`, eager + `decoding=async`; related posters w185/w342,
`sizes="(max-width:760px) 30vw, 140px"`, still `loading=lazy` +
`decoding=async`. Nothing loads larger than before; non-TMDB URLs
pass through untouched; TMDB has no documented WebP format
parameter, so none is used. Cast photos stay TMDB `w185` (next
profile size down, w45, is too small for the 42px avatar at retina).
