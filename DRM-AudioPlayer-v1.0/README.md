# DRM-Premium audio player (`DRM-AudioPlayer-v1.0/`)

Soft Capsule header player. Markup lives in `audio-player.html` (single
source of truth — middleware injects it wherever `<!--DRM-AUDIO-PLAYER-->`
appears: the homepage header via `header/header.html`, and the
public-profile header for everyone, guests included). Styled only by
`audio-player.css`, driven by `audio-player.js`; the GitHub catalog logic
is `audio-catalog.js`. Do not add its rules to shared/header/homepage/
public-profile CSS.

Buffering (2A Frosted Buffer Ring, gallery uiux-errors-10d): while a
requested track buffers (`waiting`/`stalled`, or `play()` before
`HAVE_FUTURE_DATA`), a spinning ring circles Play and a `Loading…`
pill floats above the capsule; `playing`/`canplay`/pause/error clear
it, and tapping Play while buffering cancels instead of stacking
`play()` calls. A paused restore-load never shows it.

The player is normal header content: it scrolls away with the page.
The sticky/pinned player was cancelled 2026-12-17 — do not reintroduce it.

## Songs are auto-discovered from GitHub `/audio/` (live)

The repo's root `audio/` folder is the source of truth for site-hosted
songs, served by Cloudflare Pages at `https://drmpremium.bond/audio/<file>`.
No R2 (no payment method on Cloudflare — do not propose it).

- **Add a song:** put the file in `audio/` on GitHub `main` (binary files
  are added through GitHub directly). Supported: mp3, m4a, aac, ogg, opus,
  wav, flac, webm. No D1 row needed; title = file name.
- **Delete a song:** delete the file from `audio/` on GitHub. It disappears
  from the playlist even if a D1 `audio_tracks` row exists for it.
- **How fast:** `GET /api/audio-tracks` re-lists the folder with a
  15-second catalog TTL, ETag revalidation and cache-bust headers; the
  player fetches with `cache:"no-store"` plus a timestamp (page load and
  every playlist open). Add/delete is live within about 15 seconds.
- **D1 `audio_tracks`** only carries Owner metadata: star rank (1/2/3),
  title/artist overrides, ordering, active flag, and external
  (non-`/audio/`) URLs, which are always kept. Ranking a newly discovered
  file materializes its row so the rank persists.
- **Outage safety:** if GitHub cannot be reached, the last successful
  listing is served; if none exists yet, D1 rows are served untouched —
  the playlist never empties because GitHub is down. A failed lookup is
  retried after 15s and never refreshes the stale listing's timestamp.
- **Rate-limit fallback:** unauthenticated `api.github.com` calls from
  Cloudflare Workers share egress IPs, so GitHub's 60/hour limit is
  effectively always exhausted at the edge. `audio-catalog.js` therefore
  tries, in order: the API (with an optional `GITHUB_TOKEN` Pages secret
  if set), this site's own deployed `/audio/catalog.json` via the Pages
  `ASSETS` binding (`catalog.source="site-manifest"`), the github.com tree
  page's embedded JSON, then `audio/catalog.json` from
  raw.githubusercontent.com. `.github/workflows/audio-catalog.yml`
  regenerates that manifest on every push touching `audio/`.
  `catalog.source` in the API response says which path served the listing;
  `catalog.error` carries the last lookup failure.

## Behaviour

- Repeat default: All. Current/duration time labels are 11px.
- Playlist: wheeling/touch-dragging over the open playlist scrolls only
  the playlist, never the page behind it and never the volume
  (9A Isolated Glass Playlist, gallery `uiux-errors-10g` — the panel
  stops wheel propagation and the player's volume-wheel scope
  excludes it; wheel elsewhere on the player is still volume).
  Ctrl+wheel zoom untouched.
  Clicking a song plays it and closes the playlist; the owner star/rank
  button does not close it. Exception — 2A Toggle Row (gallery
  `uiux-errors-10f`): clicking the current song pauses/resumes at the
  same position (never restarts) and the panel stays open; the current
  row shows the gallery eq bars (animated only while playing) and a
  ❚❚/▶ toggle icon (`.is-current` = loaded track, `.is-playing` =
  actually playing).
- Volume: click-only (hover never opens); click pins, click again
  unpins. At 761–1240px (3B Inline Expanding Slider) the speaker
  stays in the capsule and click expands the slider inline inside
  the capsule (0→130px, .3s), widening the capsule; no vertical
  popup / in-popup mute in that range. Wheeling over the player
  changes only the volume
  (one notch = 5%), never the page scroll. Active icon `#5aa7ff` on
  dark-blue `#243a52` (icon and background must not both be `#5aa7ff`).
  The rejected volume designs (#3 iOS Fat Bar, #2 Mono White) stay deleted.
- Trailer duck (1A Auto-Duck Cinema, gallery `uiux-errors-10g`):
  `window.DRMAudioPlayer.duckForTrailer()` fades the music out
  (~350ms) and pauses it when the trailer modal opens;
  `resumeAfterTrailer()` on close resumes at the same volume
  (fade-in ~400ms) only if it was playing/loading to play. Was
  paused = untouched, nothing resumes. Manual play/pause or song
  pick during the duck cancels the resume; another tab taking
  playback (BroadcastChannel) drops the duck. The saved volume
  pref always stores the user's volume, never the duck envelope.
- Rank popup: design 03 Soft Neumorphic, colour 01 Graphite Lift —
  compact 168px pill, 44px wells on `#36393f`, no title/status text.
  Owner-only; clicking the same rank again clears it.
- Skip Notice (3A, gallery `uiux-errors-10h`): a track that fails
  to load still skips to the next unfailed track, but never
  silently — an error toast names the failed track and the one
  taking over, and its playlist row keeps the red **Unavailable**
  pill for the session (cleared only when that same track later
  loads). Toast only; no alert sound (`sound-effect/` untouched).
