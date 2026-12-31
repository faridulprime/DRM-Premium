# Homepage

The `/` page (also `/index.html`), mapped in `functions/_middleware.js`.
Read the root README first — most homepage surfaces are components
injected from their own folders.

## Files
- `homepage.html` — page markup, the Chats panel / message dock markup,
  and exactly these middleware placeholders:
  `<!--DRM-HEADER-->`, `<!--DRM-HEADER-CSS-->`, `<!--DRM-SIDEBAR-->`,
  `<!--DRM-NOTIFICATIONS-->`, `<!--DRM-CONTENT-CARD-->`,
  `<!--DRM-CONTENT-DETAIL-->`, `<!--DRM-CAST-->`,
  `<!--DRM-ONLINE-PEOPLE-->`, `<!--DRM-ONLINE-PEOPLE-OVERLAYS-->`,
  `<!--DRM-TOAST-POPUP-->`, `<!--DRM-PROFILE-MENU-->`.
  Never delete a placeholder or paste fragment markup in its place.
  More placeholders arrive inside injected fragments (search, audio
  player and homepage login inside `header/header.html`; mobile sidebar
  inside `sidebar/desktop-sidebar/desktop-sidebar.html`) — the
  middleware resolves those too.
  **Never write a placeholder marker literally inside an HTML comment:**
  its closing dashes end the comment early and the rest of the comment
  renders as visible text under the header (this happened 2026-12-18).
  **Before pushing, verify this file is non-empty** — a truncated
  homepage once blanked the site.
- `homepage.css` — homepage-only CSS. Component CSS lives in each
  component's folder; do not style components from here.
- `homepage.js` — homepage logic: render/sections/filters, header
  click wiring, presence heartbeat (10s). Chats panel + dock logic
  lives in `messages/messenger.js` and the hidden Website Builder
  (`#siteBuilder`) in `site-builder/` (both moved out 2026-12-25).
  Classic scripts sharing scope — load order in `homepage.html`
  (homepage.js → site-builder.js → messenger.js) matters.
- `folders/` — the movie-library folder feature; see
  `folders/README.md`. `folders/folders-service.js` is the
  `/api/movie-library` client, `folders/folders-navigation.js` the folder
  navigation/grid, `folders/folders-taxonomy.json` the static taxonomy.

## What is on the page
- Content comes only from the real `/api/videos` (approved, published)
  plus `/api/categories` and `/api/settings` — no demo cards or fake
  trailers. Default sections are Latest Released and Top Rated.
- Server pagination + search (1A, gallery site-big-errors-10):
  the homepage never downloads the whole catalogue. `GET /api/videos`
  returns one page envelope `{items,total,page,limit,offset,has_more,
  next_page}` (limit ≤60, default 24); sections fetch their
  `card_limit` page with their sort/categories, search sends `q`
  (server-ranked exact-title-first, `suggestion` for did-you-mean),
  the category pill + folder groups send `category`/`filters`, Saved
  sends `ids` (24/page, Show more/less), the Movies panel pages
  newest-first (staff pending still merges locally), and folder count
  pills read `counts=<group>` via `window.DRMFolderCounts`. Show more
  fetches the next page (`offset`) and appends, so card counts per
  grid — and therefore ad placement counts — are unchanged. The
  `videos` array is only the cache of pages already fetched. First
  12 posters of the first grid stay eager; the rest are
  `loading=lazy` at the same w500/srcset quality (`cardsHTML()`).
- Cards are `content-card/`, the detail window `content-detail/`,
  search matching `search/`, chat CSS `messages/`.
- SEO head (2026-12-18): description, robots index/follow, canonical
  `https://drmpremium.bond/`, Open Graph + Twitter card, and JSON-LD
  WebSite (SearchAction `/?q=…`, wired in `search/search.js`) +
  Organization. Title: `DRM– Premium. </> — Movies, Anime & Web Series`.
  Custom brand tags (2026-12-18): meta keywords + JSON-LD `keywords`/
  `alternateName` (`drmpremium`, `DRM Premium`, `Free Movie Download`,
  `Free Anime Download`, `Web Series Download`, …); `/title/…` pages
  build keywords from title/year/category + brand tags. Honest note:
  Google ignores meta keywords for ranking — the real SEO weight is in
  the title, description, sitemap and content pages; keywords are kept
  for other engines/social scrapers that still read them.
- Brand title is the Terminal Cursor text wordmark
  (`DRM–` white, `Premium.` hacker green `#00e676`, `</>` grey,
  blinking cursor), styled in `header/header.css` — not an SVG logo.
  The hero markup exists but `.hero{display:none}` in `homepage.css`
  hides it, so the page opens on the content sections.
- Guest login/signup is the signup special panel (`signup/auth-panel.html`),
  opened by the header flip button; this folder does not own it.
- Pending cards in the Movies panel: Owner/Moderator see all pending;
  an Admin sees only their own pending cards (API-scoped, links
  included). Banned and suspended accounts both get the full-screen
  restriction screen (ban = no countdown) and are treated as signed
  out everywhere else — never the signed-in UI with failing APIs.
- UI/UX fixes 10b (2026-12-26): **1A** each homepage section shows a
  shown/total count chip, green progress bar and Show more (+30, in
  place) / Show less under the grid (`sectionState` in `homepage.js`,
  `.sec-*` in `homepage.css`), so titles past `card_limit` are
  reachable; **2A** search mode ranks exact-title-first with a result
  count, reason chips and title highlight (ranking in `search/`);
  **3A** scroll-up slim glass bar (`initSlimBar()`, styles in
  `header/header.css`); **10A** pending Approve in the Movies panel is
  a two-step pill — first tap arms an inline confirm strip, a failure
  shows an error strip with Retry, never silence
  (`armPendingApproveButtons()` replaces the card's one-tap button).
- UI/UX fixes 10c (2026-12-26): **10A** Frosted Pending Queue Bar
  (`#pendingQueueBar` above `#moviesCards`, styles in `homepage.css`)
  shows staff the pending count with an All / Pending (n) filter;
  Pending mode is oldest first (`queueFilter`/`renderPendingQueueBar()`
  in `homepage.js`), and the bar hides + resets to All when the queue
  empties. **4A** Movies panel search mirrors the header search both
  ways with x clears (owned by `search/`, pill styles in
  `homepage.css` for the panel side).
- UI/UX fixes 10g (2026-12-26): **2A** pending cards in the Movies
  panel carry Twin Verdict Pills — green ✓ Approve (two-step confirm
  kept) + red-outline ✕ Reject (`armPendingVerdictButtons()` /
  `rejectPending()` in `homepage.js`, `.approve-pill`/`.reject-pill`
  in `homepage.css`, gallery exact values). Reject uses the
  notifications undo-toast delayed verdict (`notifVerdict` hooks in
  `notifications/notifications.js`): card leaves the queue at once,
  server reject sends after the 6s undo window, Undo or a failed
  send restores the exact card. No reason sheet.
- The profile menu (markup/CSS/logic) is `profile-menu/profile-menu.*` —
  this page only carries its placeholder and calls
  `window.DRMProfileMenu` (`setIdentity`/`setSignedIn`).
- Category filter is the 1A Frosted Category Pill
  (`#categoryPill`/`#categoryMenu` in `homepage.html`, `.cat-pill`/
  `.cat-menu` in `homepage.css`, `paintCategoryPill()` in
  `homepage.js`, gallery uiux-errors-10e): current category +
  chevron above the grid, All by default, tap opens the frosted
  menu (blue check on the selected row); options rebuild from real
  categories with slug values, `?category=` deep-link kept. The old
  hidden shared-dropdown state is deleted. Active filters show in
  the 6A Multi-Chip Filter Tray beside the pill (`#filterTray`,
  `.filter-chip`, `renderFilterTray()`, gallery uiux-errors-10g):
  category + one chip per folder group (genre/year/dubbed/country/
  collections/subtitles/industry) combine AND everywhere (grid,
  search, Movies panel); each chip's ✕ removes only its group, the
  count row shows the real AND result count, Reset filters clears
  all. Folder count pills count candidate AND category AND other
  active groups. Empty states name the active search/filter scope.
  It is not a native `<select>` — the only native select left on the
  page is `#sbPage` inside the hidden Website Builder.

## Deleted — do not reintroduce
- `homepage/tab-editor.js` (Add Tab editor) and the `/api/tabs`
  routes — deleted 2026-12-18. It was loaded nowhere and depended on
  the deleted edit-mode pen; the category dropdown above is the
  current system.
- `homepage/folder-system.js` and `homepage/home-folders.js` —
  replaced by `folders/folders-service.js` + `folders/folders-navigation.js`.
- Speed (2026-12-18): Messenger panel/dock CSS, online-people
  CSS/JS and emoji-picker CSS/JS are NOT in the homepage head —
  `ensureMsgAssets()` in `messages/messenger.js` loads them on first
  Messenger/dock open (initial referenced JS/CSS 572KB → 458KB).
  Do not re-add those tags to `homepage.html`. Broken shared-token
  links (`/shared/tokens/*`, 404) and the missing
  `drawer-controller.js` tag were deleted site-wide; the unused
  Outfit font family was removed from the Google Fonts request.
