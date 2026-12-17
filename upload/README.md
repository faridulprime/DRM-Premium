# Upload / আপলোড

The upload page (`/upload`) and Poster Finder (`/drmfinder`; the old
`/poster-finder` URL also works). Staff only: Admin uploads stay
pending until a Moderator/Owner approves; Moderator/Owner uploads
publish. The header Upload button shows only to Admin/Moderator/Owner.

| File | What |
|---|---|
| `upload.html` | Page markup (shared header via `<!--DRM-HEADER-->`) |
| `upload.css` | All page CSS |
| `upload.js` | Core: auth, data, render, badges/date/country, publish — **loads first** |
| `upload-automation.js` | Title suggestions/check; language/format/quality/title auto-detect from links |
| `languages.js` | Languages panel (chips + audio formats) |
| `poster-rail.js` | Alternative posters rail |
| `cast.js` | Actor suggestions, character photo crop, and init — **loads last** |
| `drmfinder.html/css/js` | Poster Finder page (`/api/poster-search`) |

## Rules
- Script load order must not change: `upload.js` →
  `upload-automation.js` → `languages.js` → `poster-rail.js` →
  `cast.js`. All classic scripts sharing one global/lexical scope
  (`state`, `$`, `render()`, …). Init (`renderAltRail();render();`)
  sits at the end of `cast.js` because it loads last.
- Put a new function in the file whose subject it is.
- People without a photo show `assets/icons/default-avatar.svg`.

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

Mobile hunt 2026-12-17: single-column layout at ≤1240px; [hidden] really hides; crop uses actual preview size; rail Title button targets titleInput.
