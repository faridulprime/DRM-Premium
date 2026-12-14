# DRM-Premium songs (`/audio/`)

This folder holds the site's songs as MP3 files. They are served by
Cloudflare Pages at `https://drmpremium.bond/audio/<file>.mp3` — no R2 and no
payment method needed (Maria has no Cloudflare payment method).

How to add a song:

1. Put the MP3 file in this folder (e.g. `audio/my-song.mp3`) and push it
   with the site (push-files is text-only, so MP3s are added to the repo
   through GitHub directly, not through the push-files CLI).
2. Add a row to the D1 `audio_tracks` table (or ask the Owner to use
   `POST /api/audio-tracks`):
   `id` (any unique text id), `title`, `artist`, `url`
   (`https://drmpremium.bond/audio/my-song.mp3`), `sort_order`, `active=1`.
3. The header Soft Capsule player (`audio-player.js` + `audio-player.css`, design 07 V1.0) fetches the playlist from
   `GET /api/audio-tracks` and plays the tracks in `sort_order`.

Current tracks: the D1 `audio_tracks` table is the source of truth. The first
seeded row is a temporary placeholder (`track_placeholder`, SoundHelix Song 1)
so the player can be tested — replace it with Maria's real songs.

Ownership (2026-12-15): this component is styled only from this folder; do not add its rules to shared/header/homepage CSS.
