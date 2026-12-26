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
drift apart. Mobile-only elements (Poster Finder panel, pending
note) are in that markup, hidden on desktop, shown here. Mobile head reads "DRM– Begin. </>"
(white + blue split, `.head-mob`) with no lede under it (owner,
2026-12-17); desktop keeps "Upload Studio" + its lede.

Design: black page, sticky borderless topbar with back-link text,
drawer/profile as in-flow margin-12 radius-14 cards (not side
drawers), head → rail/progress → Title → Video Links → Details →
Languages/cast → live preview → final/publish → Poster Finder
panel (same `/api/poster-search` as `/drmfinder`, wired in
`desktop-upload-poster-rail.js`). Every card is full width with the
original Apple Inset rhythm (owner, 2026-12-17): rail
`margin:14px 16px 2px; padding:13px`, every panel / final / preview
`margin:14px 16px 0; padding:15px`, `width:auto` +
`box-sizing:border-box`. No override patches (owner rule,
2026-12-17): the desktop `.studio` grid is scoped `>760px` in
`desktop-upload.css`, so the mobile flex column stretches cards
full width by default — never re-add an `align-items` patch here.
Inset `#1c1c1e`
radius-18 cards at 16px side inset, borderless `#2c2c2e` radius-11
inputs at 14px, chips/format buttons 38px, publish normal-flow
`#0a84ff` radius-13 full width, 44px high with 10px top/bottom
padding (owner, 2026-12-17), modals bottom sheets, suggestions in-flow (not
absolute dropdown), language chips direct (no dropdown button), rail 8A Frosted Step Rail (3-across; desktop rail 2-across,
tablet 6-across), poster gradient/meta line, alt-poster
labels, always-visible pending note, Finder "Copy poster". Link rows
are 8A Full-width (gallery `uiux-errors-10e`): quality chip + link
field full remaining width, 112px Size pill below it; Trailer link
label chip above its full-width field. Live
preview poster is portrait 2/3, `min(240px,72vw)` centred in its
card (owner, 2026-12-17), rating chip top-left, quality chip
top-right, poster badge bottom-right inside the portrait; desktop
preview unchanged. More posters is a 3-per-row portrait 2/3
thumbnail grid (tap to use, blue ring + ✓ on the selected poster,
label chip overlaid); its empty/loading state is one compact dashed
row, never a tall empty box (owner, 2026-12-17). All extra helper texts are gone on mobile at the root (owner,
2026-12-17), with no mobile `display:none` patch: desktop helper
markup (head lede, rail "Fast tip…", every panel subtitle `.sub`,
badge note, format note, final-title hint, crop-modal explainer,
actor-photo note, More-posters note, empty-state "Add a title to
see the card preview.") declares `data-view="desktop"` in the
shared markup — the single structural rule lives in
`desktop-upload.css` — and mobile-only helper markup (category
hint, TMDB auto box, footer) was deleted outright. Desktop keeps
its helpers unchanged. Headings, labels, placeholders, buttons,
status/error/warning/duplicate/check results, short empty states,
the pending note, the final title and the real meta line stay. The first Apple Inset attempt was deleted
whole — do not blend it back.

## Cascade warning — do not remove the scoping
The override sweep (2026-12-17) deleted the external `!important`
rules that used to defeat this design; there are none left to fight.
Mobile rules stay scoped `html[data-theme] body.upload-page …` so
they win over `header.css` / `search.css` / `homepage-login.css` by
specificity + load order on this page only — removing the scoping
silently breaks the design again. Do not re-add `!important` here;
fix the competing rule in its own folder (root rule 7). Bump
`mobile-upload.css?v=` in `desktop-upload.html` on every change.

- Quality dropdown and Category combobox come from `/dropdown/` (design 02 Apple Frosted); do not style them here.
