# DRM-Premium songs (`/audio/`)

This folder holds the site's MP3 files. Cloudflare Pages serves them at `https://drmpremium.bond/audio/<file>.mp3` from the GitHub repository; no R2 is used.

## Add a song

Put a root-level `.mp3` file in this lowercase `audio/` folder and push it to the repository's `main` branch. The connected Cloudflare Pages project deploys `main`, and the public playlist discovers MP3 filenames from this folder automatically. Once the new asset has deployed, it appears in the playlist after the short edge-cache window (up to about one minute); opening the playlist refreshes its list. No D1 row is required just to make a new song appear.

Existing D1 `audio_tracks` rows remain authoritative for songs they already represent: their title, artist, active state, order, and Owner ranking are preserved. A matching inactive row intentionally keeps that file out of the public playlist. Newly discovered songs are listed after existing D1 tracks in filename order. If the Owner ranks a newly discovered song, the API saves a D1 row for that song so the rank persists.

Only `.mp3` files directly inside `audio/` are discovered. Keep filenames unique and avoid moving/renaming a song if it should retain the same playlist identity.
