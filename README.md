# DRM– Premium. </>

Premium movie website — https://drmpremium.bond (Cloudflare Pages).
Deploy exclusion (10B, 2027-01-01): dashboard build command
`node scripts/build-pages.mjs`, output directory `dist` — internal
paths (`migrations/`, `docs/`, `telegram-bot/`, `functions/`,
`scripts/`, `*.md`, `*.sql`) never reach the public output, and
`functions/_middleware.js` 404s them as a second layer. Until the
dashboard pair is set together the repo root is served and only the
middleware layer is active. The third-party push service worker was
removed the same day (9A): root `sw.js` is only a self-unregistering
kill switch — never reintroduce a remote-import service worker.
All user-facing site text is English. These READMEs may mix Bengali and English;
they are developer notes, not site text.

## কোথায় কী আছে / Where everything lives

প্রতিটা ফিচারের নিজের ফোল্ডার, নিজের html/css/js। কোনো জিনিস বদলাতে হলে শুধু
তার নিজের ফোল্ডারেই যাও, আর আগে ওই ফোল্ডারের README পড়ো।
One folder per feature, each with its own html/css/js. To change something,
go only to its own folder and read that folder's README first.

| Folder | কী / What | URL |
|---|---|---|
| `homepage/` | Homepage — `homepage.html/css/js`, `folders/folders-service.js`, `folders/folders-navigation.js`, `folders/folders-taxonomy.json`. Chat panel/dock markup lives in `homepage.html`; logic in `messages/messenger.js`, CSS in `messages/`; Website Builder in `site-builder/` | `/` |
| `brand/` | Wordmark component — `brand-title.css` (design 17 Terminal Cursor + suffix pill); every page showing the wordmark loads it, no copies | — |
| `header/` | Header — `header.html/css/js` (menu, logo, search slot, audio player slot, guest flip button Access/Get Started, Upload/Messenger/Notification/Profile) | — |
| `sidebar/` | Navigation drawer — desktop in `sidebar/desktop-sidebar/`, mobile in `sidebar/mobile-sidebar/` (Frosted Glass, **230px**) | — |
| `upload/` | Upload page: `Desktop-Upload/` (markup, logic, desktop CSS) + `Mobile-Upload/` (mobile Apple Inset CSS) + `poster-finder/` (shared poster-search client and standalone page) | `/upload`, `/drmfinder` (old `/poster-finder` also works) |
| `messages/` | `/messages` page + all chat CSS; "Find people online" view in `messages/online-people/` (no separate page) | `/messages` |
| `notifications/` | Notification bell panel — `notifications.html/css/js` | — |
| `emoji-picker/` | Emoji picker UI — `emoji-picker.css/js`; data (`emoji.json`, `order.json`, PNG artwork) lives in `assets/emoji/` | — |
| `profile/` | Own profile page (`/profile`, `profile.css`) + profile menu (`profile-menu.html/css/js`) + profile-complete bar (`profile-complete-bar.html/css/js`, injected into the homepage) | `/profile` |
| `public-profile/` | Public profile — `public-profile.html/css` (logic is inline in the HTML) | `/<username>` |
| `signup/` | Signup/Login page + the single site-wide auth panel (`auth-panel.html`, Patel curtain mobile) opened by the guest flip button on every header page | `/signup` |
| `DRM-AudioPlayer-v1.0/` | Soft Capsule audio player — html/css/js + `audio-catalog.js` | — |
| `audio/` | Song files (binary, added on GitHub) + `catalog.json` manifest; playlist auto-discovers them | `/audio/<file>` |
| `content-card/` | ALL content cards — `content-card.html/css/js` | — |
| `ad-gateway/` | Download ad gateway — countdown page + `ad-config.js` (the one ad config file); raw links never reach the browser | `/go` |
| `stats/` | Owner-only download stats — views/downloads by content, link/quality, country, day | `/stats` |
| `legal/` | Terms, Privacy and Copyright/DMCA policy (`legal/dmca.html`) — takedown, counter-notice, repeat infringer, §512(f) | `/terms` `/privacy` `/dmca` |
| `legal/` | Terms of Use + Privacy Policy — static premium pages, shared `legal.css` | `/terms`, `/privacy` |
| `robots.txt` | Crawler rules (private routes disallowed) + sitemap pointer; `/sitemap.xml` is dynamic in middleware (static pages + published content `/title/<slug>-<id>` SEO pages (all categories)) | `/robots.txt`, `/sitemap.xml` |
| `content-detail/` | ALL content detail windows — `content-detail.html/css/js` | — |
| `cast/` | Cast window — `cast.html/css/js` | — |
| `toast-popup/` | The site's only toast (Design 08 Top Banner) | — |
| `search/` | Homepage search — `search.html/css/js` | — |
| `shared/` | Site-wide runtime helpers (`utils.js` = `DRMUtils.esc`/`timeAgo`), Settings Sync (`user-settings.js`) | — |
| `assets/icons/` | `verified-blue.svg`, `follow-icon.svg`, `default-avatar.svg` (shown wherever a person has no profile photo) | — |
| `assets/fonts/`, `assets/emoji/` | Binary font / emoji files (on GitHub; a text-only local copy may not contain them) | — |
| `functions/` | Cloudflare API (`functions/api/[[path]].js`) + middleware (`functions/_middleware.js`) — must stay at repo root | `/api/*` |
| `migrations/` | D1 migrations `0011`–`0032` in this copy + `manifest.json` (full order from `0001`) | — |
| `docs/` | Design notes (`docs/TOAST-DESIGN.md`) | — |
| `.github/workflows/` | `audio-catalog.yml` — regenerates `audio/catalog.json` on audio pushes | — |
| `_headers` | Cloudflare cache rules — must stay at root | — |
| `favicon.svg`, `bimi.svg` | Favicon + email brand logo (`bimi.svg` is on GitHub; may be absent from a text-only local copy) | `/favicon.svg` |

Roles: guest, Member, Admin (uploads stay pending until approved), Moderator
(approves, above Admin), Owner (approves). The Upload button shows only to
Admin/Moderator/Owner. Pending cards/download links: Owner/Moderator see
all, an Admin only their own; an Admin edit re-pends + unpublishes the
video, and a verdict only applies from pending. Public lists show only
approved + published videos. There is no Cloudflare R2 (no payment method there) —
do not propose it.

## যা আর নেই / Deleted — do not reintroduce

History only; none of this exists in the current site:

- **UI Customization** (brush button, preference system) and the **visual
  editor floating pen** — deleted 2026-12-15. The site runs on its baked
  default dark design. Settings Sync (`shared/user-settings.js`) is separate
  and still exists.
- **Light mode**, the old site-wide text/button **glow**, demo cards and fake
  trailers — deleted. Do not bring them back.
- **YouTube ID / trailer player** — deleted entirely 2026-12-26 (upload/edit
  field, API storage, detail Trailer section, homepage player dialog,
  thumbnail fallback). Cards need download links only. Do not bring it back.
- **Who-can-message setting** — deleted 2026-12-26. Messaging is never
  blocked by a delivery setting; block still works.
- **`/live-users` page** — deleted 2026-12-17. The online list lives inside
  the Chats panel ("Find people online", code in `messages/online-people/`).
- **`/movies` and `/admin` as pages**, `_redirects`, `src/` — deleted.
  Clean URLs are mapped in `functions/_middleware.js`.
- **Sticky/pinned audio player** — cancelled 2026-12-17. The player scrolls
  away with the page.
- **`homepage/tab-editor.js`** (Add Tab editor) and the `/api/tabs` routes —
  deleted 2026-12-18. It was loaded nowhere and depended on the deleted
  edit-mode pen; the homepage category filter is the current system. The
  historical `tabs` table/migration 0016 remains in D1, unused.
- Initial-letter avatar fallbacks — replaced by `assets/icons/default-avatar.svg`.
- **`google-apps-script/`** (`Code.gs`) — deleted completely 2026-12-18.
  Verification and notice emails go through the **Resend API**
  (`sendVerificationEmail` in `functions/api/[[path]].js`, from
  `verification@drmpremium.bond`). Do not reintroduce Google Apps
  Script or a `DRM_OTP_TOKEN` anywhere.
- **Duplicate/dead files removed 2026-12-18** — `shared/taxonomy.json`
  (old DUMC copy; the one canonical taxonomy is
  `homepage/folders/folders-taxonomy.json`, 224 shared nodes field-identical,
  root renamed `MOVIE_LIBRARY_ROOT`, `00_SYSTEM` subtree already
  deleted by migration 0029), `emoji-picker/emoji-order.json`
  (byte-identical duplicate; the picker loads
  `assets/emoji/order.json`), `upload/index.html` (old Upload Studio
  page; `/upload` serves `upload/Desktop-Upload/desktop-upload.html`),
  `assets/js/pages/live-users.js` and `assets/js/pages/color-hacker.js`
  (loaded nowhere), `shared/mobile-ui-ux-fixes.css` (only loaded by the
  deleted `upload/index.html`), and `shared/scrolling/scrollbars.js/css`
  (JS had a `window.Custom scrollbar` syntax error and no element
  carried `data-drm-scrollbar`; its homepage/signup tags were removed).
  Do not reintroduce any of them.

## নিয়ম / Rules

1. **One component = one folder.** A component's CSS/JS lives only in its own
   folder; no other folder may style it. `shared/` holds site-wide runtime
   helpers and base tokens; feature-specific reusable code stays in that feature's folder. Breaking this causes "I changed the code but
   nothing moved" bugs (another folder's rule wins the cascade).
2. **Version bump:** after editing a CSS/JS file, bump its `?v=` version in
   every HTML file that loads it (grep the old version). Middleware forces
   `site-shell.css/js`, injects `shared/utils.js` (classic script before
   `</head>`, so `DRMUtils` exists before every page/component script)
   and `user-settings.js` — bump those constants in
   `functions/_middleware.js` too.
3. **Middleware placeholders** (`<!--DRM-HEADER-->`, `<!--DRM-SIDEBAR-->`, …)
   are how fragments get injected. Never delete a placeholder or paste the
   fragment markup into a page instead. Fragment paths are clean (no
   `.html`); a `.html` asset path gets a Cloudflare 308 and the fetch fails.
4. **New page = new folder** + one line in the `pages` map and the name in
   the `known` set in `functions/_middleware.js` (clean URL, no `.html`).
   The `/<username>` public-profile route must fall through to placeholder
   injection — never early-return an asset response there, or the drawer,
   toast, notifications and shell markup will be missing on profile pages.
5. **Deleting/renaming** is not finished when the folder is gone: sweep every
   call site, placeholder, reserved username, README line, then run the
   init/render path (a dangling call once blanked the homepage). When a
   design is replaced, delete the old design whole — never blend old + new.
6. Before pushing, verify `homepage/homepage.html` is non-empty and parses.
   A truncated homepage once blanked the whole site.
7. **No overrides.** Never beat an old rule with a stronger selector,
   stacked `!important`, or an exclusion patch (`:not(...)`). Find the root
   code and replace or delete it; fix the component in its own folder.
   Page-specific variants are scoped by body class in the page folder
   and load after the component CSS. The only justified `!important`
   left in the repo: `[hidden]` display, reduce-motion kills, and the
   signup OTP reduced-motion `animation-delay` (beats the inline delay
   JS sets per node) — each commented where it lives.
8. Every floating panel/popup/menu gets the panel shadow so it reads apart
   from the background: `box-shadow:var(--drm-panel-shadow)` — the one
   token, defined in `shared/site-shell.css` (middleware-injected into
   every page). Never copy the value into a component. Only exception:
   `dropdown/`'s gallery-exact Apple Frosted shadow (no ring) stays its
   own `--shadow` in `dropdown.css`.
9. **One shared helper, no copies:** HTML escaping is
   `DRMUtils.esc()` and relative time is `DRMUtils.timeAgo(value,
   {unit:"s"|"ms", …})`, both in `shared/utils.js` (middleware-injected
   before `</head>`). The 13 per-component `esc` copies and 4 time-ago
   variants were deleted 2026-12-18 — do not reintroduce a local copy.
   State the unit at every `timeAgo` call: messages timestamps are
   epoch **seconds**, notifications/upload timestamps are
   **milliseconds**. The server-side email escape in
   `functions/api/[[path]].js` stays separate (Workers cannot load the
   client file).
10. All content cards stay in `content-card/` and all detail windows in
   `content-detail/` — new types are new files there, never new top-level
   folders. See those READMEs.
11. Migration files are never renamed or edited after applying; add a new
   numbered file and a `manifest.json` entry instead.
