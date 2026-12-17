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
`box-sizing:border-box`. `.studio` must keep
`align-items:stretch` — the desktop grid's `align-items:start`
otherwise carries into the mobile flex column and shrinks cards to
fit-content. Inset `#1c1c1e`
radius-18 cards at 16px side inset, borderless `#2c2c2e` radius-11
inputs at 14px, chips/format buttons 38px, publish normal-flow
`#0a84ff` radius-13, modals bottom sheets, suggestions in-flow (not
absolute dropdown), language chips direct (no dropdown button), rail
`.on` step, poster gradient/meta line, alt-poster
labels, always-visible pending note, Finder "Copy poster". Live
preview poster is portrait 2/3, `min(240px,72vw)` centred in its
card (owner, 2026-12-17), rating chip top-left, quality chip
top-right, poster badge bottom-right inside the portrait; desktop
preview unchanged. More posters is a 3-per-row portrait 2/3
thumbnail grid (tap to use, blue ring + ✓ on the selected poster,
label chip overlaid); its empty/loading state is one compact dashed
row, never a tall empty box (owner, 2026-12-17). All extra helper texts are deleted on mobile
(owner, 2026-12-17) — not rendered here; that markup is shared
with desktop, which keeps every one: the head lede, the rail
"Fast tip: press Ctrl+K…" (`.rail-tip`), every panel subtitle
(`.sub`: Title "Suggestions come with posters…", Video Links
"One link per quality…", Details "Date, quality, country and
genre…", Languages "Pick languages; the final title writes
itself.", Poster Finder "Staff only. Search a movie name…"), the
badge note "Got the right title?…" (`.badgenote`), the category
mobile hint "Auto-detected from the title…" (`.hint-mob`), the
TMDB auto box "Auto-filled from TMDB:…" (`.up-auto`), the format
note "Languages and audio types auto-fill…" (`.fmtnote`), the
final-title hint "Edit the final title here…" (`.finalhint`),
the footer (`.up-foot`), the crop-modal explainer "Paste a photo
link…", the actor-photo note (`.actorsub`), the More-posters
note (`.altnote`) and the empty-state "Add a title to see the
card preview." (`.cardmeta` without its real `.meta-mob` line).
Headings, field labels, placeholders, button text, status /
error / warning / duplicate / check results, short empty states,
the pending note with its contact button, the final title and
the real meta line stay. The first Apple Inset attempt was deleted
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
