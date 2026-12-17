# Mobile-Upload

Mobile view (≤760px) of `/upload`: design **02 Apple Inset** exactly
as extracted by the owner in `Apple_Inset_Design_02.zip` (base CSS +
`.v2` overrides mapped to real upload classes/ids; demo JS not used,
real logic kept in `../Desktop-Upload/`).

| File | What |
|---|---|
| `mobile-upload.css` | The whole mobile design, one `@media(max-width:760px)` block; loaded by `desktop-upload.html` with `media="(max-width:760px)"` after `desktop-upload.css` |

There is no mobile HTML/JS on purpose: one DOM and one logic set in
`../Desktop-Upload/` serve both views, so ids and features can never
drift apart. Mobile-only elements (Poster Finder panel, TMDB auto
box, pending note, footer, mobile hints) are in that markup,
hidden on desktop, shown here. Mobile head reads "DRM– Begin. </>"
(white + blue split, `.head-mob`) with no lede under it (owner,
2026-12-17); desktop keeps "Upload Studio" + its lede.

Design: black page, sticky borderless topbar with back-link text,
drawer/profile as in-flow margin-12 radius-14 cards (not side
drawers), head → rail/progress → Title → Video Links → Details
(+ TMDB auto box) → Languages/cast → live preview → final/publish →
Poster Finder panel (same `/api/poster-search` as `/drmfinder`,
wired in `desktop-upload-poster-rail.js`) → footer. Inset `#1c1c1e`
radius-18 cards at 16px side inset, borderless `#2c2c2e` radius-11
inputs at 14px, chips/format buttons 38px, publish normal-flow
`#0a84ff` radius-13, modals bottom sheets, suggestions in-flow (not
absolute dropdown), language chips direct (no dropdown button), rail
`.on` step + `<kbd>` tip, poster gradient/meta line, alt-poster
labels, always-visible pending note, Finder "Copy poster". The first
Apple Inset attempt was deleted whole — do not blend it back.

## Cascade warning — do not remove the scoping
External `!important` rules defeat this design on the real page
(owner, 2026-12-17: "এরকম হয়নি"): `shared/site-shell.css` forced
`body{padding-top:0}` (head slid under the fixed topbar) and
`#1c1c1d` page bg (not black), `header.css` forced topbar
padding/gap, and `search.css` / audio-player.css /
homepage-login.css `display:flex!important` put search + player +
login inside the mobile topbar. Mobile rules are scoped
`html[data-theme] body.upload-page … !important` to win that cascade
on this page only — removing the scoping silently breaks the design
again. Bump `mobile-upload.css?v=` in `desktop-upload.html` on every
change.
