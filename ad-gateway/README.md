# Ad Gateway / বিজ্ঞাপন গেটওয়ে

Own download gateway at **`/go`** (2026-12-18). Download buttons never
carry the raw link: public `/api/videos` returns only
`{id, quality, go}` where `go` is an HMAC-signed opaque token naming
the `video_links` row. The raw URL is released only by
`POST /api/go/<token>/resolve` after the countdown.

- `go.html/css/js` — premium countdown page (poster, title, quality,
  ring countdown, ad slot, Continue button). Auto-redirects when the
  countdown ends; the button is the manual fallback.
- `ad-config.js` — **the one config file**: countdown seconds,
  frequency cap, and the Adsterra/Monetag interstitial + social-bar
  script URLs. Both script URLs are empty until an ad account exists;
  empty = no ad script loads, gateway is countdown-only. Paste the
  network's script URL there, bump `?v=go-01` in `go.html`, done.
  `countdownSeconds` must match `GO_COUNTDOWN_SECONDS` in
  `functions/api/[[path]].js` — the API enforces the wait server-side
  (early resolve gets 425), so editing only the client changes nothing.
- Staff bypass: Owner/Admin/Moderator resolve instantly, no countdown.
- Frequency cap: after a resolved download the API sets a signed
  `drm_ad_seen` cookie (10 minutes); inside that window the next
  download skips the countdown. One wait per 10 minutes per device.
- Click counting: gateway views + resolved downloads go to
  `download_clicks` (migration `0031`, fail-safe until applied —
  counting is skipped, downloads still work). No IP, no raw URL stored.
- Pending/rejected videos resolve only for staff; everyone else 404.
- `go` and `ad-gateway` are reserved usernames and known middleware
  segments, so `/go` can never be a public profile.
- The Neon Ring download animation in `content-detail/` is unchanged;
  it now opens the `/go` page in a new tab instead of the raw link.
