# DRM Premium — Next Tasks
Last updated: 2026-11-29
Target application branch: `main`

## Application: Universal Design Systems

1. DUSS v0.8 static smoke run #20 and browser audit run #11 passed. Five-page/seven-viewport coverage has zero horizontal overflow and zero visible targets below 44px in the tested states.
2. Native 200% browser zoom has not been tested; the 720px viewport is only a layout-width proxy. Long Bengali/Latin strings and real user-font/zoom settings still need dedicated stress cases.
3. Review SVG/glyph optical alignment using rendered screenshots; do not infer optical equivalence from CSS dimensions.
4. Continue DUSS audit for remaining page-specific buttons, badges, cards/grids, tables, pagination, dialogs, toast and tooltip after mapping all consumers.
5. DUCS contrast calculation engine is covered by 16 unit tests; 106 source-level candidate pairs are registered (101 meet thresholds, five boundary pairs need contextual review). Source-backed Live Users role and hover/active-state pairs were added and passed run #45675604695. Continue with remaining page-specific states, overlays and forced-colors browser checks.
6. Expand DUPS beyond current header/drawer stacking assertions to positioned components, stacking contexts, anchors and collision fallbacks.
7. Expand DUME beyond the shared mobile drawer controller to Profile, Live Users modal effects, Site Builder and dialogs; add rapid open/close and resize-during-transition tests.

## Application: DUMC movie library

1. [DONE — feature branch] DUFS taxonomy (12 sections / 230 folders), additive migration 0009, authenticated Owner/Admin folder/movie APIs, Upload Studio explorer/editor, audio/subtitle reference endpoints, and SQLite/CI tests are committed on `main`.
2. Observe the DUFS GitHub Actions validation run and fix any failing migration, manifest, API or browser-script checks.
3. Verify Preview D1 identity, backup and applied migration history; then apply migration 0009 to the intended non-production database and verify the schema/seed counts. Do not guess the target database from the manifest.
4. Configure a dedicated movie media bucket and authenticated upload/download pipeline; then test real audio and subtitle objects. Current endpoints only register existing object keys or HTTPS URLs.
5. Run authenticated browser acceptance for folder browsing, custom folders, movie metadata, multiple classifications and video-create folder assignment.
6. Keep any database migration or production deployment behind a separate release decision.


## Application: API and Website Builder review

1. Inspect the actual Cloudflare edge/WAF/rate-limit rules for unauthenticated `POST /api/presence` and `POST /api/analytics/event`; repository source does not include this account configuration.
2. Measure legitimate 30-second heartbeat and tab-event traffic before selecting endpoint-specific limits; avoid blocking users behind shared NATs.
3. Define privacy-preserving analytics event deduplication and retention/aggregation rules. No analytics cleanup path was found in the inspected Pages catch-all API source.
4. [DONE] Replace the shared 20 KB header-only body guard with incremental stream byte counting. Regression tests cover absent and understated Content-Length; CI run #45710504527 passed. Remaining public-endpoint abuse controls still require Cloudflare edge/WAF inspection and legitimate traffic measurement.
5. If edge protections are absent or insufficient, design bounded controls and route-level regression tests before changing runtime behavior.
6. Maintain the separation between unpublished Builder JSON (`/api/builder/draft`) and separately persisted live style settings (`/api/builder/style`, legacy `/api/admin/settings`).
7. Add application regression tests for authentication, registration OTP, role management, presence, analytics, profile images and Builder style/draft flows. Partial coverage added: `/api/admin/active-users` and `/api/admin/users` explicitly deny Admin, Member and anonymous sessions; role-mutation tests verify Admin cannot PATCH/DELETE accounts and Owner cannot demote/delete their own account. CI runs #45710985236 and #45711380191 passed. Registration/login negative-input validation is now covered (malformed email, username/password and non-six-digit verification code; tests assert rejection before DB access); CI run #45711524120 passed. The remaining flows are not yet covered.

## DUPS follow-up — 2026-11-26

- Restricted Users modal z-index now uses the existing DUPS layer token; browser assertions cover computed fixed positioning, token agreement and viewport centering at seven viewport widths. Passed in Chromium run #45676504120 at all seven viewport widths; this remains a targeted check.
- Remaining DUPS work: audit other positioned elements and ancestor stacking contexts; inspect real anchor relationships and collision/fallback behavior; validate safe-area, native zoom and dynamic overlay interactions. Do not infer full positioning-system completion from this targeted migration.

- DUPS targeted follow-up passed: Homepage fixed overlay token/stack checks, responsive Website Builder inspector positioning/layer checks, and Live Users Restricted Users modal center/layer checks are covered by Chromium run #45677034569. Remaining DUPS tasks are the wider positioned-selector/ancestor-context inventory, real anchor collision/fallback behavior, safe-area and native zoom validation.

- DUPS targeted browser coverage expanded and passed in run #45677961245: mobile Homepage login-status anchor gap/right offset and Live Users sticky dialog-header layer, alongside previous Homepage overlays, Builder inspector and Restricted Users modal checks. Continue with evidence-led inventory and containing-block/stacking-context review; do not infer full DUPS completion.

- Responsive Builder inspector geometry is now verified relative to the revealed fixed Website Builder shell, including desktop/tablet and mobile top offsets; Chromium run #45678321298 passed. This remains static-page geometry validation, not full Builder interaction testing.

- Live Users closing smoke pseudo-elements now have a browser assertion for their local DUPS z-index tokens; run #45678490915 passed. Continue scanning remaining literal offsets and local stacking layers with selector/containing-block evidence.


- DUPS visual-editor fixed anchors migrated and covered by computed Chromium geometry/layer assertions: base toggle, panel, and desktop/compact edge offsets. Next batch: inspect Category Bar responsive top-anchor states and verify the Profile Completion overlay's actual containing block/offsets; do not alter the existing responsive coordinates without state-specific browser evidence.

- Profile Completion overlay now has tokenized 74px top, 50% viewport-center and zero-inset backdrop anchors, with computed Chromium geometry/coverage checks. Next: batch the remaining Category Bar responsive state offsets into explicit state-scoped DUPS anchor tokens and validate guest/signed-in/profile-menu states at their actual breakpoints.

- Responsive Homepage/Admin Category Bar top offsets are now tokenized without changing their 13 existing Homepage state-specific coordinates or Admin's 86px mobile value. Chromium checks three Homepage header visibility states at each mobile viewport. Next: complete the wider positioned-selector/ancestor-context inventory and investigate remaining Builder live-edit overlay layer and any untested profile/safe-area cases.

- Live Users fixed status notice now uses semantic DUPS center/bottom anchor tokens (50% / 18px); computed Chromium geometry and layer checks added across the existing viewport matrix. Continue with remaining absolute micro-anchors only where the live DOM/containing block is verified.

- Registration dialog close-control (17px/18px) and Live Users presence-dot (-1px/-1px) micro-anchors tokenized with computed Chromium checks. Continue remaining positioned selectors after validating their real containing blocks and lifecycle.

- Website Builder dynamic live-edit overlay now uses `--dups-offset-0` and a dedicated local layer-20 token; a DOM fixture checks relative/isolation containing block, absolute full-edge coverage and z-index. Next inspect the remaining fixed-shell and micro-positioned selectors where actual runtime DOM can be reproduced safely.

- Homepage hero corner decoration and full-bleed `::before` overlay now consume zero-inset DUPS tokens; Chromium checks the relative containing block and absolute edge geometry.
- Website Builder responsive inspector now consumes DUPS top/right/bottom anchors (66px/0/34px, compact top 112px); Chromium compares resolved token offsets against the fixed shell containing block at the existing viewport matrix.
- Admin Category Bar's final late `theme.css` override now sets and consumes the state-scoped DUPS top token; Chromium checks its computed fixed top against the token.
- Profile drawer Category Bar displacement now consumes a DUPS clearance token (390px desktop, 0px compact); Chromium toggles the drawer-open state and checks computed right offset against the token across the Homepage viewport matrix.
- Live Users detail-dialog sticky header now consumes a zero top-anchor token as well as its existing local layer token; Chromium checks computed sticky top and z-index at every existing Live Users viewport. Continue the remaining fixed/absolute selector audit with DOM-backed checks.

- Homepage login-status positioning now uses an explicit 8px desktop anchor and the existing header-status layer token (110); compact keeps its existing 4px gap/8px right offset. The first browser run exposed the effective theme-cascade layer (110) and that computed `calc()` values cannot be reliably parsed with `parseFloat`; assertions were corrected to compare rendered badge/header rectangles and the effective token. The browser fixture also needed to reveal the normally empty badge and measure against its actual `offsetParent` (`.top-actions` desktop, fixed header compact); the test now restores the original text immediately. Re-run Chromium before treating this batch as passed. Continue the remaining DUPS inventory with ancestor stacking-context, safe-area, native zoom and dynamic lifecycle evidence; do not infer system-wide completion.

- Live Users account drawer desktop/compact anchors now use semantic DUPS tokens, preserving the 51.1% / calc(54.4% - 90px) desktop placement and 50%/50% compact centering at the effective 760px breakpoint. The later 760px cascade override was found to supersede the earlier 700px rule; both now consume the same compact tokens while the Restricted Users modal retains its own center token. Added Chromium rendered-center and layer checks; confirm the audit passes before moving to remaining dynamic and safe-area cases.


- [ ] Apply the DUMC 0009 migration to the intended D1 environment after reviewing Wrangler's configured database binding and migration history.
- [ ] Deploy `feature/full-admin-panel` to a preview environment and browser-test the homepage DUMC browser (category selection, nested folders, search, pagination, empty states, mobile layout).
- [ ] Verify movie cards use cover URLs and playback links only; confirm video/audio/subtitle media uploads are not exposed. Only cover images may use upload storage.
- [ ] Confirm DUMC folder assignments from Upload Studio appear in the correct public homepage folders.
