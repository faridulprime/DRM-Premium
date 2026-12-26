# Desktop-Upload

Desktop view of `/upload`, plus the shared markup and logic both
views run on. Mobile design lives in `../Mobile-Upload/` — see its
README before touching anything ≤760px.

| File | What |
|---|---|
| `desktop-upload.html` | Page markup for **both** views (shared header via `<!--DRM-HEADER-->`, toast via `<!--DRM-TOAST-POPUP-->`) |
| `desktop-upload.css` | Base + desktop + tablet (761–1240px single-column) CSS; also hides mobile-only elements on desktop |
| `desktop-upload.js` | Core: auth, data, render, badges/date/country, publish — **loads first** |
| `desktop-upload-automation.js` | Title suggestions/check; language/format/quality/title auto-detect from links |
| `desktop-upload-languages.js` | Languages panel (chips + audio formats) |
| `desktop-upload-poster-rail.js` | Alternative posters rail + mobile Poster Finder panel wiring (same `/api/poster-search`) |
| `desktop-upload-cast.js` | Actor suggestions, character photo crop, and init — **loads last** |
| `../poster-finder/` | Shared `/api/poster-search` client + standalone Poster Finder page (`/drmfinder`; `/poster-finder` remains an alias) |

## Rules
- Script load order must not change: `desktop-upload.js` → `/upload/poster-finder/poster-search.js` →
  `desktop-upload-automation.js` → `desktop-upload-languages.js` →
  `desktop-upload-poster-rail.js` → `desktop-upload-cast.js`. All
  classic scripts sharing one global/lexical scope (`state`, `$`,
  `render()`, …). Init (`renderAltRail();render();`) sits at the end
  of `desktop-upload-cast.js` because it loads last.
- Put a new function in the file whose subject it is.
- People without a photo show `assets/icons/default-avatar.svg`.
- `[hidden]` really hides; crop uses actual preview size; rail Title
  button targets titleInput.
- No overrides (owner rule, 2026-12-17): desktop layout rules are
  scoped `>760px` here at the root (`.studio` grid, tablet
  single-column) so they never leak into mobile; view-only elements
  declare `data-view="desktop"|"mobile"` in markup, defined once in
  this CSS. Never patch a leak in `mobile-upload.css`.
- Bump the `?v=` version in `desktop-upload.html` for every changed
  CSS/JS file, or the live page keeps the cached old one.

## Trailer link + inline validation (2A-modified / 9A, gallery `uiux-errors-10e`)
Below the quality link rows, shared by desktop + mobile (upload and
`?edit=` update mode): a **Trailer link** field, prefilled in edit
mode from `trailer_url`, sent as `trailer_url` in the publish
payload, and included in draft autosave. Optional, but non-empty
must be a YouTube video link (watch/shorts/embed/live/youtu.be).
Every non-empty link row validates as typed: an invalid row gets
the red frosted inline error under it, the Ready chip turns into
"⚠ Fix the highlighted link", progress/step credit and Upload stay
locked until fixed — Ready never lies.

## Duplicate Radar (9A, gallery `uiux-errors-10b`)
Under the video links, shared by desktop + mobile: empty form shows
neutral **Waiting** (the old static green "No duplicate found" pill
is deleted). Entered links debounce (600ms) to
`POST /api/videos/duplicate-check {links, exclude_id}` expecting
`{results:[{url,duplicate,title,quality}]}`; states are Checking… /
Duplicate found (names the existing card + quality) / No duplicate
(green only after a real check passes for every link). A failed or
incomplete check shows Check failed, never clear. Draft resume and
edit-mode prefill re-run the check (`exclude_id` = edited card).

## Poster Finder
The shared request client in `../poster-finder/poster-search.js` is loaded
before title suggestions and the alternate-poster rail. Desktop Title
suggestions, More posters, the mobile Finder panel and the standalone Finder
all use the same `/api/poster-search` request implementation. The standalone
page and its CSS/renderer live together in `../poster-finder/`.

## Category
Details has a Category field fed by `/api/categories`; typing a new
name creates it instantly at upload. Selecting a title auto-sets the
`suggested_category` from `/api/movie-details` (TMDB: Animation +
Japanese = Anime, Documentary genre = Documentary, TV = TV Show,
otherwise Movie); a manual choice wins until a new title is picked.
DB: `migrations/0023_categories.sql` (seed: Movie, Anime, Web Series,
TV Show, Documentary).

## Storyline / runtime / cast
`/api/movie-details` (TMDB) auto-fills overview, runtime and top cast
(max 8, name + character + photo); publish sends `storyline`,
`runtime`, `cast[]` and the API saves them to `videos.storyline /
runtime / cast_json` (`migrations/0024_storyline_runtime_cast.sql`).

## Backfill for old videos
Owner only: `POST /api/admin/videos/<video-id>/backfill` (with Owner
session). Fills only **empty** fields from TMDB (storyline, runtime,
cast_json, and actor_name/actor_photo if empty); never overwrites
filled fields unless the body is `{"force":true}`. A
`{"title":"...","year":"2026"}` body overrides the search. Returns
409 if migration `0024` is not applied, `alreadyComplete:true` when
nothing is missing.

- Quality (`#fQuality`) is the shared dropdown component (`/dropdown/`, design 02 Apple Frosted): automation/restore set `qualityDropdown.value`, user pick sets `manualQuality`. Category (`#fCategory`) is its free-text combobox — typing a new category must keep working. No native `<select>`/`<datalist>`.

The header Logout POSTs `/api/auth/logout` with a JSON content-type +
body (the API 415s non-JSON writes; without it the session was never
cleared server-side).

## After a completed upload (owner rule, 2026-12-17)
When the publish request succeeds — published live **or** accepted as
pending approval — the success modal/toast shows briefly (~1.6s),
the Upload Now button stays locked (`state.redirecting`, no double
submit, typing cannot re-arm it), then the page leaves `/upload` for
the homepage (`location.href="/"`). The modal button reads
"Go to homepage" and goes immediately. This lives in the shared
publish handler in `desktop-upload.js`, so mobile and PC behave
identically. A failed upload never redirects: it stays on `/upload`
with the error modal and the button re-enabled.

## Draft recovery card (8B, 2026-12-26)
Autosave (`drm-upload-draft`) captures every field plus the exact
automation state — poster + poster rail, languages/formats, quality
(+ manual flag), badges, final-title override, category/manual
flags, link-detection sources — on input/change/click, at the end of
`render()` (async automation mutates state with no input event), and
on pagehide. On return nothing auto-restores: the 8B summary card
(poster, title, languages • quality, saved links, age) offers
**Resume exact draft** / **Discard**; autosave is paused while the
card is up so the blank form cannot overwrite the draft. An empty
form clears the key instead of saving a blank draft. Edit mode
(`?edit=`) never reads or writes the draft, and the whole studio
stays locked under the 8A Frosted Loading Veil (gallery
uiux-errors-10g, `#editVeil` + inert rail/main/preview, ring to
90% while loading, 100% on arrival) until prefill is fully
applied — early typing can never be overwritten. Prefill failure
keeps the lock with Retry / Back; the form never opens
half-loaded.

## Frosted Step Rail (8A, gallery `uiux-errors-10c`)
Rail steps are 1 Title, 2 Video Links, 3 Details, 4 Languages,
5 Cast, 6 Upload — the same numbering as the panel headings
(Cast is a numbered heading inside the Languages panel, Upload
heads the final section). Done (green ✓) uses the same real
checks as the progress %; current (blue) is the first unfinished
step or the last clicked step. Click scrolls to the section,
flashes it and focuses its first field, on desktop and mobile
(one DOM/logic set; only the column count differs per view).
