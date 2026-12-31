# Ad Gateway / বিজ্ঞাপন গেটওয়ে

Own download gateway at **`/go`** (2026-12-18). Download buttons never
carry the raw link: public `/api/videos` returns only
`{id, quality, go}` where `go` is an HMAC-signed opaque token naming
the `video_links` row. The raw URL is released only by
`POST /api/go/<token>/resolve` after the countdown.

- `go.html/css/js` — premium countdown page (poster, title, quality,
  ring countdown, ad slot).
- **Download Receipt (4A, gallery uiux-errors-10h):** when the
  countdown ends (or staff/cap wait is 0) the page shows a receipt —
  **⬇ Open download** (green) + **Choose another quality** — instead
  of the old bare auto-redirect. Open resolves the selected quality
  into a new tab and the receipt stays, so a failed host or a wrong
  quality is one tap from recovery. The API returns every quality of
  the title with its own signed resolve token minted at the same
  `iat` (early resolve of any quality still gets 425); raw URLs are
  released only by resolve, at click time. Renewal responses carry
  fresh quality tokens too. Counting, cap cookie and ad injection
  are unchanged.
- **Deadline Ring (5A, gallery uiux-errors-10d):** the countdown is
  a deadline timestamp (`deadlineAt = now + wait`), ticked every
  100ms and re-read on `visibilitychange`/`focus`/`pageshow` — time
  in a background tab counts, returning shows the true remaining
  seconds or Ready. Ring is the gallery 112px / r48 / stroke 9 /
  dash 301. The deadline is set once; a recovery retry never resets
  it or reloads ads.
- **Ad cards full-bleed cover (2026-12-31, replacing 4A Fit Mat):**
  the creative fills the whole poster card edge to edge on mobile
  and PC; `ad-cards.js` `fitCover()` scales the fixed
  300x250/300x262 creative with cover math (ResizeObserver),
  overflow cropped, blank/broken = dark `#1c1c1d`. Ad badge and
  staff bypass unchanged.
- **Ad node reuse + measured columns (2A+3A, gallery
  site-big-errors-10):** grid changes move the existing ad card
  node (same iframe, `moveBefore` where supported so the creative
  does not reload; surplus/re-render-removed cards wait in a pool)
  instead of destroying/recreating it — the old all-card-ID
  signature is deleted. Placement measures the grid's actual
  column count (computed `grid-template-columns`: 2/4/5/6/8) and
  re-measures on window resize; one ad per row at staggered
  column cols/cols-1/cols-2, mobile gaps 12/7/13/6 unchanged.
- **Inline recovery (10B, 2026-12-26):** a network failure on the
  initial load or on resolve shows the warning-medallion card in
  `go.html`, auto-retries once after ~1.3s, then offers manual
  **Retry now** (+ Backup channel). Countdown/ads only run on a
  successful load, so a retry never restarts the wait or reloads
  ads; a non-network API error keeps the existing unavailable state.
- **Silent Renewal (8B, gallery uiux-errors-10f):** a resolve token
  older than 5 minutes no longer dead-ends in an expired error the
  button retries forever. The API returns `410 {renewed:true}` with
  a fresh resolve token for the **same link/quality** and the wait
  the current staff/cap state requires (staff/capped 0, otherwise
  the full countdown, enforced by the new token's `iat` — early
  resolve still gets 425; the expired token itself never returns
  the URL). `go.js` swaps the token silently, injects ads if this
  page load never showed them, re-runs that wait on the deadline
  ring and returns to the receipt (wait 0 retries the open at once).
  Bounded to 5 renewals per page load.
- `ad-config.js` — **the one config file**: countdown seconds,
  frequency cap, Adsterra script URLs and Monetag `{zone, src}`
  entries (both networks live since 2026-12-18).
  Empty string / empty zone = that format is off. `countdownSeconds` must match
  `GO_COUNTDOWN_SECONDS` and `frequencyCapSeconds` must match
  `GO_CAP_SECONDS` in `functions/api/[[path]].js` — the API enforces
  the wait server-side (early resolve gets 425), so editing only the
  client changes nothing. After editing, bump `?v=go-NN` wherever the
  config/loader tags appear (`go.html`, `homepage/homepage.html`,
  `public-profile/public-profile.html`).
- **Popunder** (`popunderScriptUrl`) loads **only on `/go`** and only
  when the API returns a real wait — staff bypass and the cap window
  return `wait_seconds:0` and never load it. A `drm_popunder_at`
  localStorage stamp in `go.js` additionally caps it to once per
  10 minutes per device even if the visitor abandons the gateway
  before resolving.
- **Native Banner** (`nativeScriptUrl` + `nativeContainerId`) and
  **728x90 Banner** (`bannerScriptUrl` + `bannerKey`) show in the
  visible ad slot on the `/go` countdown page, under the same
  real-wait-only rule as the popunder. The banner scales down to fit
  mobile width (no overflow); its height shrinks with the scale.
- **Detail banner 300x250** (`detailBannerScriptUrl` +
  `detailBannerKey`) fills the empty desktop content-detail left
  column under the poster (beside Related on scroll), loaded by
  `detail-ad.js` (tag in `homepage/homepage.html` only). Desktop
  only — mobile (<=760px) never loads it and the slot stays hidden;
  staff bypass like every format; injected once per detail open.
- **Homepage/profile pop formats: none.** Adsterra Social Bar and
  Monetag In-Page Push were deleted 2026-12-31 (loader, config and
  page tags) after creatives in the in-grid ad cards fired
  popunders/redirects ("25 pop-ups blocked" / "Redirect blocked").
  Pop formats live only on `/go`. In-grid ad cards and the detail
  banner mount in sandboxed iframes with a pop/redirect guard
  (`ad-cards.js` / `detail-ad.js`): programmatic `window.open` and
  synthetic clicks are swallowed, top navigation needs a real user
  tap, and a real tap on a creative still opens the advertiser.
- **Monetag push service worker: removed 2027-01-01 (9A).** The root
  `sw.js` used to `importScripts()` a remote push script (zone
  `12519352`) controlling the whole origin; it is now a
  self-unregistering kill switch and `shared/site-shell.js`
  unregisters/clears caches for existing visitors. Do not
  reintroduce a remote-import service worker. Vignette/OnClick
  below are separate page scripts and do not depend on it.
- **Monetag Vignette** (`monetagVignette`, zone `12519369`) and
  **Monetag OnClick** (`monetagOnClick`, zone `12519371`) load only
  on `/go` on a real wait, same rule as the Adsterra popunder;
  OnClick additionally has a `drm_monetag_onclick_at` localStorage
  stamp capping it to once per 10 minutes per device.
- **Staff bypass (all formats, both networks):** Owner/Admin/
  Moderator never load any ad script. The homepage/profile loader reads the cached header
  role first and falls back to `/api/auth/me` when a signed-in hint
  has no role; on uncertainty it stays ad-free.
- Frequency cap: after a resolved download the API sets a signed
  `drm_ad_seen` cookie (10 minutes); inside that window the next
  download skips the countdown. One wait per 10 minutes per device.
- Click counting: gateway views + resolved downloads go to
  `download_clicks` (migration `0031`, fail-safe until applied —
  counting is skipped, downloads still work). Country (two-letter,
  `req.cf.country`, migration `0032`) is recorded for the Owner
  `/stats` page (`stats/`); no IP, no raw URL stored.
- Pending/rejected videos resolve only for staff; everyone else 404.
- `go` and `ad-gateway` are reserved usernames and known middleware
  segments, so `/go` can never be a public profile.
- The Neon Ring download animation in `content-detail/` is unchanged;
  it now opens the `/go` page in a new tab instead of the raw link.
