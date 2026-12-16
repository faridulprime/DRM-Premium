# DRM-Premium audio player (`DRM-AudioPlayer-v1.0/`)

Soft Capsule header player (design 07 V1.0). Markup lives in
`audio-player.html` (single source of truth — middleware injects it wherever
`<!--DRM-AUDIO-PLAYER-->` appears: the homepage header via
`header/header.html`, and the public-profile header for everyone, guest
included). Styled only by `audio-player.css`, driven by `audio-player.js`;
the GitHub catalog logic is `audio-catalog.js`. Do not add its rules to
shared/header/homepage/public-profile CSS.

## Songs are auto-discovered from GitHub `/audio/` (live)

The repo's root `audio/` folder is the source of truth for site-hosted
songs. They are served by Cloudflare Pages at
`https://drmpremium.bond/audio/<file>` — no R2 and no payment method needed.

- **Add a song:** put the file in `audio/` on GitHub `main`
  (e.g. `audio/my-song.mp3`; push-files is text-only, so audio files are
  added through GitHub directly). Supported: mp3, m4a, aac, ogg, opus,
  wav, flac, webm. No D1 row needed — it appears in the playlist
  automatically (title = file name).
- **Delete a song:** delete the file from `audio/` on GitHub. It
  disappears from the playlist too, even if a D1 `audio_tracks` row
  (rank/metadata) exists for it.
- **How fast:** `GET /api/audio-tracks` re-lists the folder through the
  GitHub API with a 15-second catalog TTL, ETag conditional revalidation
  and cache-bust headers, and the player fetches with `cache:"no-store"`
  plus a timestamp query (on page load and every playlist open). So an
  add/delete is live within about 15 seconds; reopening the playlist or
  reloading the page shows it.
- **D1 `audio_tracks`** now only carries Owner metadata: star rank
  (1/2/3), title/artist overrides, ordering, active flag, and external
  (non-`/audio/`) URLs, which are always kept. Ranking a newly discovered
  file materializes its row so the rank persists.
- **Outage safety:** if GitHub cannot be reached, the last successful
  listing is served; if none exists yet, D1 rows are served untouched —
  the playlist never empties because GitHub is down. A failed lookup is
  retried after 15s and never refreshes the stale listing's timestamp.

Rank popup: design 03 Soft Neumorphic, colour 01 Graphite Lift (picked
2026-12-16) — compact 168px pill, 44px raised circular wells on `#36393f`,
pressed-in inset shadow + filled star when selected, no title/status text,
padding 5px 10px.

Ownership (2026-12-15): this component is styled only from this folder.

- **Rate-limit fallback (2026-12-16):** unauthenticated `api.github.com`
  calls from Cloudflare Workers share egress IPs, so GitHub's 60/hour
  limit is effectively always exhausted at the edge (live symptom:
  `catalog.authoritative=false, files=0`). `audio-catalog.js` therefore
  tries, in order: the API (with an optional `GITHUB_TOKEN` Pages secret
  if set), this site's own deployed `/audio/catalog.json` via the Pages
  `ASSETS` binding (`catalog.source="site-manifest"`; no external egress,
  so it cannot be rate-limited), the github.com tree page's embedded
  JSON, then `audio/catalog.json` from raw.githubusercontent.com.
  `catalog.error` carries the last lookup failure for debugging. A GitHub Action
  (`.github/workflows/audio-catalog.yml`) regenerates that manifest on
  every push touching `audio/`, so add/delete stays automatic even if
  both GitHub endpoints are blocked from the edge. The API response's
  `catalog.source` says which path served the listing.

- Playlist scroll containment (2026-12-16): wheeling/touch-dragging over the open playlist scrolls only the playlist, never the page behind it (`overscroll-behavior:contain` + wheel/touch containment in JS, incl. short playlists and top/bottom edges; Ctrl+wheel zoom untouched).
- Choosing a song in the open playlist closes the playlist (2026-12-16; the owner star/rank button does not). Wheeling over the open volume popup adjusts only the volume (up = louder, one notch ≈ 5%), never scrolling the page behind it, even at 0/100% (Ctrl+wheel zoom untouched).

- Sticky player (2026-12-16): scrolling the page moves everything else up while the player stays at its header spot, desktop and mobile, homepage and public profile. JS pins the ready player `position:fixed` at its measured header position and leaves an invisible same-size spacer in the header flow (header layout/height unchanged); re-measured on viewport-width change and header height change (guest login row). A plain `position:sticky` inside the header cannot do this — it lets go once the header box scrolls past.
