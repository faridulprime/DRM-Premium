# CODEMAP — DRM-Premium site map

> **For any AI (or person) who works on this site next.**
> Read this file FIRST. It tells you where every piece of code lives, which file
> actually controls it, and why past fixes were made the way they were.
> If you change a fix without reading the Decision Log below, you will very
> likely re-introduce a bug that took hours to find.
>
> **Line numbers are accurate as of 2026-12-03, after section banners were added.**
> The `SECTION:` banners in the code are the STABLE anchors — if a line number
> has drifted, search the file for the banner text (e.g. `SECTION: Header`) or
> for the element ID / function name instead.

---

## 1. How to find anything (the 30-second rule)

1. **Find the PAGE** in section 2 (homepage, signup, …).
2. **Find the SECTION** inside that page (header, tabs, content, footer, dialog, …).
3. The map gives you the **file + line range**. Go there directly — or search for
   the section's `SECTION:` banner in that file.
4. **Before editing CSS**, read section 10 ("Who wins") — the file you expect to
   control a style is often NOT the file that wins live.
5. **Before changing a past fix**, read section 13 (Decision Log) — it records
   WHY each fix exists.
6. **After editing a CSS/JS file**, bump its version query (`?v=…`) in every HTML
   file that references it, or the live site will keep serving the cached copy.
7. **Verify live in a browser** (fresh load, settled state) before calling
   anything done. A commit alone is not a fix.
8. **For any toast notification**, read `TOAST-DESIGN.md` first — it is the
   canonical DRM Toast design Maria approved. Copy it exactly; do not invent
   a new popup style.

---

## 2. Pages (all HTML files)

| Page | File | Lines | URL | What it is |
|---|---|---|---|---|
| Homepage | `index.html` | 180 | `/` | Main site: cards, player, detail popup, register dialog |
| Movies | `movies.html` | 187 | `/movies` | Same layout as homepage, movies listing (shares `app.js` + styles with homepage) |
| Signup | `signup.html` | 160 | `/signup` | Sliding login/register card in a popup dialog |
| Admin | `admin.html` | 179 | `/admin` | Admin login + management panel (Overview, Videos, Categories, Site) |
| Upload Studio | `upload-studio.html` | 122 | `/upload-studio.html` | Create/manage posts, Release Date picker |
| Live Users | `live-users.html` | 110 | `/live-users.html` | Live users view (owner only) |
| Profile | `profile.html` | 78 | `/profile.html` | User profile page |

**Live-only files (NOT in this repo — fetch them live when needed):**
`theme-mode.css`, `theme-mode.js`, and everything under `/assets/`
(`folder-system.*`, `home.*`, `scrollbar.*`, `list-manager.*`, `motion.*`,
`sizing/*`, `positioning/*`, `colors/*`, `dumc/movies-route.css`).
**Brought into the repo 2026-12-03** (were live-only, now in the repo +
bannered): `live-users.js`, `live-users.css`, `profile.js`, `profile.css`,
`dufs-manager.js`. They were verified byte-identical to the live site before
bannering, so the push changes nothing but the banner comments.
The repo working copy is a PARTIAL snapshot; those files exist only on the live site.

---

## 3. Homepage — `index.html` (180 lines)

| Section | Lines | Notes |
|---|---|---|
| Head: fonts + theme bootstrap | 1–12 | Inline script (line 12) reads the saved theme before first paint |
| Stylesheets (load order) | 13–27 | See section 10 for the order and who wins |
| Visual Editor toggle + panel | 31–32 | Hidden site-builder editor (`#visualEditorPanel`) |
| **Header** — `.topbar` | 34–45 | Menu trigger, **brand** (34), search, header login form (36–41), account controls |
| Header brand (title + icon) | 34 | Icon = Heart Circle (pink→red gradient, white heart). Title = `DRM– Premium. </>` (text only). See section 8. |
| Profile complete bar | 49–50 | Welcome bar shown after profile setup |
| Sidebar | 56–66 | `.yt-sidebar` + backdrop |
| Sidebar social icons | 66–73 | **"Follow Us" section** in the sidebar (2026-12-03): Email (`bxs-envelope`, click = copies `info@drmpremium.bond` + shows the premium copy toast), Facebook, Telegram — the same Patel-style icons as the signup dialog. **NO tooltips** (removed 2026-12-03). Styles in `site-shell.css` (`.drm-social-*`, `.drm-copy-toast`); JS in `app.js` (`initSidebarSocial()`). Boxicons CDN is loaded on this page + `/movies`. |
| Profile drawer | 73–89 | Account menu drawer |
| **Tabs** — category bar | 96 | `.category-bar` / `#categoryTabs` (All, Movies, …). Note: "Movies" appears twice in the nav (known, unfixed). |
| Main | 98–124 | `#home` |
| Hero | 100–110 | **HIDDEN** — `theme.css:162 .hero{display:none!important}`. Do not "fix" the hero glow; there is no visible hero. |
| **Content** — browse / cards | 113–117 | `#browse`, `#videoRows` (cards are rendered by `app.js`), Load more, empty state |
| Reference / Articles / Books | 118–121 | Placeholder sections (empty) |
| Admin dashboard section | 122–124 | `#admin` — stats + activity (admin/owner only) |
| Register dialog (in-page) | 125–139 | `#registerDialog` — the OLD register form. Its footnote still uses an `<a>` (see section 13). |
| Footer | 140 | `#about` — `#footerBrand` (`.drm-name`, text only, NO icon) + tagline |
| Player dialog | 142 | `#playerDialog` — video player (`#playerReleased` shows the release date) |
| Movie detail dialog | 144 | `#movieDetailDialog` — the popup with poster, trailer, download buttons |
| Site Builder section | 146 | Hidden builder UI (`#siteBuilder`) |
| Suspension screen | 147–170 | Account-suspended overlay (uses the shield icon, NOT the heart) |
| Scripts (load order) | 172–180 | motion-controller, **`app.js`**, folder-system.js, home.js, scrollbar.js, list-manager.js, site-shell.js |

**Homepage JS — `app.js` (713 lines, `?v=dufs-15`):**
| Area | Lines / function | What it does |
|---|---|---|
| Demo movies | 9 `loadDemoMovies()` | Loads `demo-movies.json` (20 invented example movies) |
| Player | 32 `play()`, 50 `closePlayer()` | Opens/closes the video player; sets `#playerReleased`; syncs `?v=` |
| Detail popup | 70 `detailHTML()`, 87 `openMovieDetail()`, 114 `closeMovieDetail()` | The movie detail dialog (hero, cast, trailer, download buttons) |
| Dialog scroll | 104 `bindDialogScroll()` | Wheel inside a dialog scrolls only the dialog |
| Settings + brand | 132 `applySettings()` | **Rewrites `#brandName` innerHTML (line ~136) — any brand text/class change MUST update this line too, or the new design reverts seconds after load.** Also sets `#footerBrand` (~137) and `document.title` (~142). |
| Cards | 181 `videoCardHTML()`, 193 `fitCardMedia()`, 201 `fitAllCardMedia()` | Card markup; poster-ratio sizing (`--card-ar`, max-height cap) |
| Tabs / render | 219 `renderCategoryTabs()`, 232 `render()` | Category tabs + card grid (6 per row, desktop) |
| Admin | 265–272 `sendTabView()`, `renderAdminActivity()`, `renderBars()`, `startAdminPresence()`, `loadAdminDashboard()`, `setSignedIn()` | Admin dashboard + presence heartbeat |
| Profile drawer | 290 `openProfileDrawer()`, 326 `closeProfileDrawer()` | Account menu drawer |
| Suspension | 356 `renderSuspensionClock()`, 367 `showSuspensionScreen()`, 379 `hideSuspensionScreen()`, 385 `checkAccountAccess()` | Account-suspended overlay + countdown |
| Register + login | 397 `requestRegistrationCode()`, 408 `submitRegistration()`, 417 `submitHeaderLogin()` | In-page register dialog + header login (login → stays on page; the /signup login redirects to `/`) |
| Init | 422 `init()` | All event listeners (sidebar, search, tabs, cards, dialogs); `restoreHomeFilters()` 489, `syncHomeFilterUrl()` 496 |
| Site Builder | 537–710 `sb*()` functions | The hidden Website Builder (owner only) |

**Homepage CSS — which file owns what (see also section 10):**
| File | Lines | Owns |
|---|---|---|
| `styles.css` | 324 | Base/home styles; demo + detail dialog styles (appended blocks); dialog footnote (`.register-footnote`) |
| `theme.css` | 1593 | **The card grid** (line 184: 6 columns; mobile rules below). Card hover zoom keyframes (~388). Hero hidden (162). |
| `site-shell.css` | 687 | **The header brand** (overrides). `.drm-name` component. Footer padding + theme-pill position. `#headerLoginForm[hidden]` fix. |

---

## 4. Signup page — `signup.html` (160 lines)

| Section | Lines | Notes |
|---|---|---|
| Head: fonts | 1–11 | Includes Montserrat (the card font) + Manrope (the brand font) |
| Stylesheets (load order) | 13–28 | Same base stack as homepage (13–26) + **`signup.css`** (27, `?v=su-28`) + Boxicons CDN (28) |
| **Header** — `.topbar` | 32–37 | Menu, **brand** (33, same as homepage), search, Sign In button |
| Sidebar | 41–50 | `#signupSidebar` |
| Main | 52–71 | `.signup-main`: intro (54–62, "Join DRM Premium" + open buttons), signed-in note (63–71) |
| Footer | 72 | Same `#footerBrand` (`.drm-name`) as homepage |
| **Signup dialog** | 74–153 | `#signupDialog` — auto-opens on load (signed-out only) |
| Close button | 76 | `<span class="su-close" id="suClose">×</span>` — plain span, NOT a `<button>`. See section 13. |
| Sliding card | 78–150 | `.su-container` — the "Code With Patel" sliding card |
| Register form | 81–111 | 4 fields: Email, Username, Password (eye toggle), **Password Repeat** (eye toggle); code group (hidden until SIGN UP); SIGN UP button; status; **footnote** (plain `<span>`, NOT `<a>`) |
| Login form | 112–130 | Email, Password (eye toggle), Sign In button |
| Toggle (red) panel | 131–145 | "Welcome Back" / "Hello, Movie Lover" panels; Sign In / Sign Up buttons. **The title inside this red panel is solid WHITE** (site-shell.css), not the gradient. |
| Success view | 146–150 | `#suSuccess` — dead code: `showSuccess()` is never called (registration redirects to `/` instead) |
| Tooltip portal | ~152 | `#suTooltip` — a single JS-positioned tooltip (one line, may extend outside the card) |
| Scripts | ~154–160 | motion-controller, **`signup.js`** (`?v=su-15`), site-shell.js |

**Signup JS — `signup.js` (280 lines, `?v=su-15`):**
| Area | Lines / function | What it does |
|---|---|---|
| Dialog open/close | 8 `setMode()`, 9 `openSignup()`, 26 `closeSignup()` | `openSignup()` focuses the visible form's email field right after `showModal()` (lines ~17–18) — **this is the close-button fix; do not remove it.** |
| Dialog scroll | 39 `bindDialogScroll()` | Same wheel rule as the movie dialogs |
| Register (2 steps) | 104 `requestRegCode()`, 136 `verifyRegCode()`, 157 `suRegAction()` | Step 1: SIGN UP sends the code, reveals the code field, button becomes VERIFY. Step 2: VERIFY → homepage on success. |
| Login | 159 `submitLogin()` | Successful login redirects immediately to `/` |
| Success | 176 `showSuccess()` | Defined but NEVER called (dead code) |
| Tooltips | 224 `suTipKey()`, 231 `suShowTip()`, 251 `suHideTip()` | Directional tooltips (Facebook left, Google above, Telegram right), one line, JS portal |
| Social icons | (end) | Delegated click/keydown on `#suContainer` — opens `data-href` (Facebook/Telegram); Google has no link |
| Password eyes | (end) | `.su-password-toggle` handler — toggles password↔text, swaps the eye icon |

**Signup CSS — `signup.css` (115 lines, `?v=su-28`):**
| Block | Lines | What it is |
|---|---|---|
| Page behind the dialog | 4–13 | The page the dialog sits on |
| Dialog | 14–19 | Movie-detail-style dialog (no border, no scrollbar, blurred backdrop) |
| Sliding card | 20–65 | The card, forms, red toggle panel, pill buttons, red glow |
| Mobile | 66–78 | ≤700px: no sliding panel, fade between full-width forms |
| Forced visibility | 79–87 | **High-specificity `!important` rules** — plain `.su-container` button/h1 rules do NOT render live on this site |
| Close button | 88–97 | Hover: stays black, deepens (text-shadow, NOT filter). All-states rule (90–97): outline/border/shadow/bg zeroed in normal/hover/focus/focus-visible/active. |
| Social icons | 98–106 | Bare glyphs, no border; hover = soft drop-shadow glow only |
| Tooltips | 107–115 | Base tooltip styles (positions are set by JS, not CSS) |

---

## 5. Movies page — `movies.html` (187 lines)

Nearly identical to the homepage (same header, sidebar, drawer, tabs, hero,
cards, dialogs, site builder, suspension screen) — it shares `app.js` and all
stylesheets with the homepage. The only differences: it loads the extra
`/assets/dumc/movies-route.css` and it has NO admin section and NO reference
sections. If you fix something in `app.js`, it affects BOTH pages.

| Section | Lines | Notes |
|---|---|---|
| Visual Editor toggle + panel | 33 | Same owner-only editor as homepage |
| **Header** — `.topbar` | 36–47 | Same as homepage (brand, search, login form, account controls) |
| Profile complete bar | 51 | Same as homepage |
| Sidebar | 58 | Same as homepage |
| Profile drawer | 75 | Same as homepage |
| **Tabs** — category bar | 98 | Same category tabs as homepage (note: "Movies" appears twice in the nav — known, unfixed) |
| Main | 100–135 | `#home` |
| Hero | 102 | **HIDDEN** — `theme.css:162 .hero{display:none!important}` (same as homepage) |
| **Content** — browse / cards | 122–128 | `#browse`, `#videoRows` (cards rendered by `app.js`), Load more, empty state |
| Register dialog (in-page) | 132–146 | Same `#registerDialog` as homepage — its footnote still uses an `<a>` (see section 13) |
| Footer | 147 | Same `#footerBrand` (`.drm-name`) as homepage |
| Player dialog | 149 | Same `#playerDialog` |
| Movie detail dialog | 151 | Same `#movieDetailDialog` |
| Site Builder section | 153 | Same hidden builder UI |
| Suspension screen | 155 | Same account-suspended overlay |
| Scripts (load order) | 179–185 | motion-controller, **`app.js`**, folder-system.js, home.js, scrollbar.js, list-manager.js, site-shell.js |

**Movies JS/CSS:** none of its own — it uses `app.js` (see section 3) and the
shared stylesheets (see section 10). Its one extra stylesheet,
`/assets/dumc/movies-route.css`, is LIVE-ONLY (not in the repo).

---

## 6. Admin page — `admin.html` (179 lines)

The admin panel. Three gates in order: Loading → (if no admins) Owner setup →
(if not signed in as admin/owner) Admin login → Dashboard (4 tabs).
Only the **owner** sees the Site tab and the Live Users links.

| Section | Lines | Notes |
|---|---|---|
| **Header** — `.topbar` (`.admin-topbar`) | 28–44 | Menu, **brand** (33: `DRM– Premium. </>` + the word "Admin" as a suffix — `.brand-admin-suffix`), dashboard search, account controls (41–44: identity badge + pro badge) |
| Sidebar | 48–65 | `.yt-sidebar.admin-sidebar` — tab buttons: Overview (53), Videos (54), Categories (55), Site (56, owner only, hidden otherwise), Live Users link (57, owner only), logout area (61) |
| **Tabs** — dashboard sections | 69–74 | `.admin-category-bar` — the same 4 tabs as chips (Site + Live Users hidden for non-owners) |
| Main | 79–175 | `.admin-main` |
| Gate: Loading | 81 | "Admin System পরীক্ষা করা হচ্ছে…" |
| Gate: Owner setup | 83–88 | First-time owner account: email, username, password, 6-digit code; "ইমেইলে কোড পাঠান" sends the code |
| Gate: Admin login | 96–108 | `#login` — email + password, "Admin Login" title, SECURE pill, footnote with the `.drm-name` title (100) |
| Tab: Overview | 117–129 | `#tab-overview` — stats + activity (admin list, tab views) |
| Tab: Videos | 130–145 | `#tab-videos` — video list + the video form (title, category, YouTube ID, thumbnail, description, **Release Date** field, featured, published) |
| Tab: Categories | 146–151 | `#tab-categories` — category list + add/edit/delete |
| Tab: Site settings | 152–163 | `#tab-site` (owner only) — site settings form (accent colour, hero text, footer text, …) |
| Scripts | 176–179 | motion-controller, **`admin.js`**, site-shell.js |

**Admin JS — `admin.js` (137 lines, `?v=owner-badge-purple-01`):**
| Area | Lines / function | What it does |
|---|---|---|
| Role badges | 6 `setRoleBadge()` | Owner/Admin/Member badge classes (`.role-badge--owner` etc.) |
| API helper | 8 `api()` | `fetch("/api/" + path)` with JSON + error handling |
| Gate | 9 `show()`, 30 `status()` | Shows one gate/panel; `status()` checks `/api/auth/status` then `/api/auth/me` and routes to setup / login / dashboard |
| Theme | 31 `applyAdminTheme()`, 33 `applyAdminThemeFromSettings()` | Sets `--accent` / `--red` from the site settings |
| Refresh | 32 `refresh()` | Loads videos + categories, renders everything; owners also load settings and unhide the Site/Live Users links |
| Render | 36 `renderOverview()`, 49 `renderVideos()`, 53 `renderCategories()`, 57 `renderSettings()` | Renders each tab's content |
| Video edit/delete | 50 `editVideo()`, 51 `removeVideo()` | Fills the video form (incl. `release_date`); delete asks for confirmation |
| Category edit/delete | 54 `editCategory()`, 55 `removeCategory()` | Rename via `prompt()`; delete asks for confirmation |
| Presence | 59 `startAdminPresence()` | Heartbeat every 30s (`/api/presence` + `/api/admin/presence`); owners refresh analytics too |
| Tabs | 66 `validAdminTab()`, 67 `recordAdminTabView()`, 68 `syncAdminTabAccessibility()`, 82 `activateAdminTab()`, 92 `currentAdminTab()`, 93 `navigateAdminTab()` | Tab state lives in the URL hash (`#tab=overview` etc.); tab views are recorded as analytics events |
| Admin menu | 111 `openAdminMenu()`, 129 `closeAdminMenu()` | Sidebar open/close |

**Admin CSS — `admin.css` (288 lines, `?v=ducs-admin-03`):**
| Block | Lines | What it is |
|---|---|---|
| Layout | 7–12 | `.admin-main` (full width, no max-width) + headings |
| Gate panels | 15–22 | `.gate-panel` / `.panel` (loading, setup, login) |
| Buttons | 26–34 | `.primary` / `.outline` — **high-specificity `!important` rules** (plain `.admin-main button` rules do NOT render live on this site) |
| Form fields | 39–43 | Inputs, selects, textareas, checkboxes |
| Data rows | 51–57 | `.data-list` / `.data-row` (video + category rows) + `.row-actions` buttons |

---

## 7. Upload Studio — `upload-studio.html` (122 lines)

The creator workspace (owner/admin only). 6 views under one set of page tabs:
Create Post, Drafts, Manage Posts, Categories, Folders (DUFS), Media Library.
The Create Post form has 5 steps; step 05 is the Release Date picker.

| Section | Lines | Notes |
|---|---|---|
| **Header** — `.topbar` (`.studio-global-topbar`) | 23–29 | Menu, **brand** (26: `DRM– Premium. </>` + the word "Creator" as a suffix — `.brand-admin-suffix`), identity ("Checking access…" → role badge + email) |
| Sidebar | 33–44 | Same admin sidebar as the admin page |
| Main | 48–121 | `.main-area` |
| Studio heading | 50 | "Upload Studio" + "Create, organize and publish your content." + "Preview workspace" status pill |
| Page tabs | 54 | Create Post, Drafts (with count), Manage Posts, Categories, Folders, Media Library |
| View: Create Post | 56–94 | The 5-step form: step 01 type (video/article/link — only video can be saved yet), step 02 YouTube URL + title/description, step 03 cover image, step 04 organization (categories, folders, tags, slug), **step 05 Release Date** (71–82: Date/Month/Year dropdowns; day count follows month/year, Feb 28/29, leap years, 1888–current+1) |
| Live preview | 89 | Sticky preview panel: cover, title, description, "Released: …" line, `.drm-name` meta, device switch (Desktop/Tablet/Mobile) |
| View: Drafts | 95 | `#draftList` card grid (6 per row) + numbered pagination (12 per page) |
| View: Manage Posts | 97 | `#managedList` card grid + search + category tabs with live counts + numbered pagination |
| View: Categories | 99 | `#categoryList` — categories available to the account |
| View: Folders / DUFS | 101–107 | `#dumc-workspace` — DUFS folder tree + movie metadata |
| View: Media Library | 108 | Empty state: "Media Library storage requires an approved Cloudflare storage binding. For now, use HTTPS image URLs." |
| Footer | 110 | `.drm-name` + "UPLOAD STUDIO · Preview branch workspace" |
| Scripts | 115–121 | motion-controller, folder-system.js, **`upload-studio.js`**, **`dufs-manager.js`**, site-shell.js |

**Upload Studio JS — `upload-studio.js` (215 lines, `?v=dufs-05`):**
| Area | Lines / function | What it does |
|---|---|---|
| Studio menu | 6 `setStudioMenu()` | Sidebar open/close |
| API helper | 30 `api()` | Same pattern as `admin.js` |
| Routing | 35 `readStudioRoute()`, 53 `switchView()` | View + type + device live in the URL hash; `switchView()` shows one view |
| Live preview | 69 `updatePreview()` | Updates the preview panel on every keystroke (title, description, cover, "Released: …") |
| Release Date | 74 `daysInReleaseMonth()`, 83 `safeMarkdown()` is below, 87 `renderCategories()`… | Release-date helpers: `daysInReleaseMonth` (74), `formatReleaseDate` (~75), `releaseDateParts` (~76), `fillReleaseDays` (~77), `fillReleasePicker` (~78), `readReleasePicker` (~79), `setReleaseDateOpen` (~80), `clearReleaseDate` (~81) |
| Markdown + YouTube | 83 `safeMarkdown()`, ~84 `loadYouTube()` | Safe basic Markdown rendering (no raw HTML); YouTube URL → thumbnail preview (metadata API not connected) |
| Categories | 87 `renderCategories()` | Fills the category `<select>` |
| DUFS / folders | 93 `dumcCount()`, ~94 `dumcFind()`, ~95 `dumcNodeHTML()`, ~105 `selectDUFSNode()`, ~113 `renderDUFS()`, ~121 `loadDUFS()` | DUFS folder tree (count, find, render, select, load) |
| Post cards | 130 `postThumb()`, ~132 `fitPostCardCover()`, ~140 `fitAllPostCovers()`, 144 `postCardHTML()` | Card markup + poster-ratio sizing (same `--card-ar` pattern as the homepage, max-height 340px) |
| Pagination | 150 `paginationHTML()`, ~161 `paginationClick()` | Numbered pagination (12 per page, prev/next, jump-to-page) |
| Manage view | 171 `renderManage()` | Filtered list (search + category) + pagination |
| Refresh + save | 183 `refresh()`, 184 `savePost()`, 185 `renderDrafts()` | `refresh()` loads categories + videos + DUFS; `savePost()` POSTs to `/api/admin/videos` (only video posts can be saved; article/link are "being built in the next backend phase"; scheduled publishing is not enabled); drafts go to the Drafts view |
| Init + listeners | 187 `init()` | Checks admin/owner access, loads everything, wires all event listeners (tabs, device switch, release-date picker, search, pagination, save/reset) |

**Upload Studio CSS — `upload-studio.css` (302 lines, `?v=dumc-05`):**
The file already has good section comments (lines ~9, ~24, ~56, ~65, ~122,
~129, ~153, ~198, ~238). Key blocks:
| Block | Lines | What it is |
|---|---|---|
| Workspace surfaces | ~9–23 | Opaque, non-sticky creator surfaces (dark theme) |
| Typography | ~24–64 | Typography audit + final pass |
| Shared dark theme + nav | ~65–121 | The Live Users dark theme + universal navigation |
| Account identity | ~122–128 | Role badge vs email separation |
| Mobile | ~129–197 | Mobile UI system v2 (creator workspace sizing + form ergonomics) |
| DUMC | ~198–237 | DRM Universal Movie Section (folder system) |
| Release Date picker | ~238–252 | `.release-date-button`, `.release-date-picker` (Date/Month/Year columns), actions |
| Post card grid | ~253–302 | `.card-grid` (6 per row) + `.post-card` (cover, title, year, VIDEO tag, status) |

**DUFS Manager JS — `dufs-manager.js` (85 lines, `?v=dufs-05`):**
The folder-system manager used by the Upload Studio Folders view. Exposes
`window.DUFSLinkFolder` (used by `upload-studio.js savePost()` to link a new
post to a DUFS folder).
| Area | Lines / function | What it does |
|---|---|---|
| Helpers | 4 `displayDumcFolderName`, 6 `api()` | Folder name display (underscores → spaces); API via `window.DUFS.request` if present, else plain `fetch` |
| Tree helpers | 9 `flatten`, ~10 `count`, ~11 `find` | Flatten / count / find a folder node by id |
| Render tree | 14 `renderTree()` | Renders the DUFS folder tree (with search filter) |
| Editor | 33 `addEditor()` | The folder editor (add/edit folder, movie metadata) |
| Fill | 42 `fill()` | Fills the folder `<select>`s from the tree |
| Public API + bind | 74 `window.DUFSLinkFolder`, 76 `bind()` | Exposes the folder-link function; wires search, tree click, expand/collapse, add-folder |

---

## 8. Live Users page — `live-users.html` (110 lines)

Owner-only live view of who is online right now. Presence refreshes
automatically (online window: 90 seconds). The owner can open a user's drawer
and restrict (ban/suspend) an account from there.

| Section | Lines | Notes |
|---|---|---|
| **Header** — `.topbar` (`.live-topbar`) | 27–35 | Menu, **brand** (same as homepage: Heart Circle icon + `DRM– Premium. </>`), search, account controls |
| Sidebar | 39–50 | Same admin sidebar as the admin page |
| Main | 54–105 | `.live-layout` |
| Live panel | 56–74 | The main panel |
| Heading + live count | 58–64 | "Live Users" + LIVE pill + "Block List" button (63) + count line ("— ACTIVE NOW") |
| Search | 65–71 | Search by username or email (with clear button) |
| Live list | 72–76 | `#liveList` — the online users list (aria-live) |
| User drawer | 78–86 | `#liveUserDrawer` — account control panel for the selected user (owner) |
| Restrictions modal | 87–104 | `#liveRestrictionsModal` — "Restricted Users": Banned tab + Suspended tab (with counts) + list |
| Scripts | 106–110 | motion-controller, **`live-users.js`**, site-shell.js |

**Live Users JS — `live-users.js` (165 lines, `?v=phantom-dimension-01`):**
| Area | Lines / function | What it does |
|---|---|---|
| Sidebar menu | 5 `setLiveMenu()` | Sidebar open/close (mobile) |
| Overlay lifecycle | 33 `syncOverlayLifecycle()` | Shows/hides the backdrop, locks body scroll while any overlay (drawer / restrictions / dialog) is open |
| API helper | 67 `api()` | Same pattern as `admin.js` |
| Render | 74 `render()` | Filters the user list by the search box; updates the count + "UPDATED hh:mm" |
| Load + heartbeat | 78 `loadUsers()`, 79 `heartbeat()` | Loads active users + all accounts; heartbeat every 30s (`/api/presence` + `/api/admin/presence`); list refreshes every 15s |
| User drawer | 82 `openDrawer()`, 89 `closeDrawer()` | Opens the account-control drawer for the selected user |
| Restrictions | 93 `renderRestrictions()` | Banned + Suspended lists (with counts) |
| Details + activity | 120 `detailRows()`, ~121 `showDetails()`, ~122 `showActivity()` | Account details dialog; "Most Active Hours" (24-hour bar chart, last 90 days) |
| Account actions | 124 `changeRole()`, ~125 `revokeSessions()`, ~126 `restrictUser()`, ~127 `handleDrawerAction()` | Promote/demote admin, revoke all sessions, suspend 24h / ban permanently / restore access (with reason prompt; ban asks twice) |
| Init + listeners | 129 `init()` | Owner-only check, then heartbeat + load + 30s/15s timers; search, list click, drawer actions |

**Live Users CSS — `live-users.css` (369 lines, `?v=ducs-live-04`):**
| Block | Lines | What it is |
|---|---|---|
| Header | 5–11 | `.live-topbar` (fixed, 62px) + brand + back link |
| Layout + panel | 14–19 | `.live-layout` (2-column grid) + `.live-panel` (the main card) + heading + count line |
| Search | 23–24 | `.live-search` field |
| Live list | 31–41 | `.live-list` + user rows (with source highlight) |
| User drawer | 66–… | `.live-drawer-backdrop`, `.live-drawer-head`, drawer body + actions |

---

## 9. Profile page — `profile.html` (78 lines)

The user's own profile form (signed-in users). One form, one save button.
Profile details are NOT displayed publicly unless the user chooses to share
them.

| Section | Lines | Notes |
|---|---|---|
| **Header** — `.topbar` (`.profile-topbar`) | 25–30 | **Brand** (26: `.drm-name` text only, NO icon — the profile page has its own slim header) + "← Back to Home" link |
| Main | 33–77 | `.profile-shell` |
| Profile heading | 35–40 | "Profile" heading + subtext |
| Profile form | 41–75 | `#profileForm` — the whole form is one card |
| Avatar section | 43–52 | Avatar preview (initial or image), "Remove" button, file input (JPEG/PNG/WebP) |
| Profile fields | 59–66 | Full name (required), About you (bio, 500 chars), Date of birth, Gender, Location |
| Profile footer | 67–71 | "Your personal details are not displayed publicly…" + **Save profile** button |
| Scripts | 75–77 | **`profile.js`**, site-shell.js |

**Profile JS — `profile.js` (21 lines, `?v=profile-page-01`):**
| Area | Lines / function | What it does |
|---|---|---|
| Helpers | 4 `setStatus()`, 5 `showAvatar()`, 6 `fileToDataURL()` | Status message; avatar preview (image or initial); file → data URL |
| Load profile | 8 `loadProfile()` | `GET /api/profile` → fills the form (401 → redirect to `/`) |
| Avatar upload | 12 | File input: only JPG/PNG/WebP, max 2 MB; preview on select |
| Remove avatar | 13 | Marks the avatar for removal (takes effect on save) |
| Save profile | 15–20 | `PUT /api/profile` with full_name, bio, date_of_birth, gender, location (+ avatar data URL or remove_avatar) |

**Profile CSS — `profile.css` (110 lines, `?v=ducs-profile-02`):**
| Block | Lines | What it is |
|---|---|---|
| Header | 5–7 | `.profile-topbar` + brand + "← Back to Home" |
| Layout | 10–11 | `.profile-shell` (760px centred) + heading |
| Profile card | 15–18 | `.profile-card` (the form card) |
| Avatar | 17–19 | `.avatar-section` (88px round preview) + upload/remove buttons |
| Profile fields | 25–27 | `.profile-fields` (2-column grid) + field styles |
| Footer + Save | 35–38 | `.profile-footer` + `.save-profile` (green outline button) |

---

## 10. Who wins (CSS load order — read this before editing any style)

Stylesheets load in this order (later = wins at equal specificity):

`styles.css` → `theme.css` → `/assets/…` → `theme-mode.css` → **`site-shell.css`** (loads LAST)

**Proven rules (each cost hours to learn):**
- **The card grid lives in `theme.css`, NOT `styles.css`.** A grid change in `styles.css` does nothing. (`theme.css:184` = 6 columns desktop.)
- **The header brand lives in `site-shell.css`, NOT `theme.css`.** `site-shell.css` loads last AND has higher-specificity brand rules. Brand text overrides must live in `site-shell.css` with specificity **0,0,7,4** or higher, plus a version bump.
- **Plain class rules on `<button>` often do NOT render live** on this site (cause never proven). The working fix pattern is: high-specificity selector (`html[data-theme="dark"] body…` or `html body.home-page…`) + `!important` on the key properties. Used for the admin login button, download buttons, trailer play button, signup buttons, pill buttons, and the brand text.
- **The `background` shorthand RESETS `background-clip` to `border-box`.** A gradient-text override that sets only `background: linear-gradient(…)` paints a SOLID RECTANGLE while `color:transparent` hides the glyphs. Overrides must use `background-image` AND re-assert `-webkit-background-clip:text;background-clip:text;color:transparent`.
- **A `filter:drop-shadow()` on hover can make text fade** on this site. Use `text-shadow` for hover depth, and force `-webkit-text-fill-color` (not just `color`) to hold a glyph's colour on hover.
- **`<a>` / `<button>` footnote links fade to pale/white on hover even with NO hover rule.** A plain `<span>` (with `role="link"`, `tabindex="0"`, delegated click + Enter/Space handlers) is the fix that works. The in-page register dialog still uses an `<a>` footnote — it has the same bug.

**Current live versions (2026-12-04):**
`app.js dufs-32`, `styles.css ducs-home-24`, `theme.css ducs-shell-38`,
`site-shell.css site-shell-40`, `site-shell.js site-shell-08`,
`audio-player.js dap-08`,
`signup.css su-29`, `signup.js su-15`, `upload-studio.js dufs-07`, `upload-studio.css dumc-05`, `admin.css ducs-admin-03`, `admin.js owner-badge-purple-03`.

---

## 11. Shared components (one definition, used everywhere)

| Component | Lives in | Used on | Notes |
|---|---|---|---|
| Site title (`.drm-name`) | `site-shell.css` (~672) | Footer (all pages), signup heading, admin, live-users, upload-studio, profile, suspension, register eyebrow | `.drm-main` = silver gradient (dark-slate in light mode); `.drm-accent` = rose-red gradient `#FF1717 → #FF1742`. **Text only — NO icon** except in the header. Sizes differ per place; style is the same. |
| Section title (`.drm-section-title`) | `site-shell.css` + `app.js sectionTitleHTML()` | Homepage section `<h3>`s + the section-editor live preview | Same gradients as `.drm-name` (silver `.dst-main` + rose-red `.dst-accent`); last word rose-red, the rest silver; 15px like the old home-row h3. Any heading rendered through the helper gets the colours automatically. |
| Header brand (icon + title) | `theme.css` (icon, ~486) + `site-shell.css` (text) + `app.js:132` (JS rewrite) | Header on all pages | Icon = Heart Circle, 3D floating depth (pink `#FF4D8D → #E01135`, white heart, deep red-tinted shadow, hover lift −2px). Title = `DRM– Premium. </>` (Manrope 800). **NO glow anywhere** — hover only deepens a dark drop-shadow (light depth). |
| Theme toggle pill | `theme-mode.js` + `theme-mode.css` (LIVE-ONLY) | All pages, fixed bottom-**right** | Moved to the right (site-shell.css override, ~687) because it covered the footer brand at bottom-left. Do NOT move it back to the left. |
| DRM Toast (`.drm-copy-toast`) | `site-shell.css` (styles) + `app.js` (`drmShowCopyToast`, `drmCopyText`) | Any page (first use: sidebar Email icon) | **The site's canonical toast notification.** Small premium minimal dark-glass pill, green check + title + detail, auto-hides after 2.6s. **Position:** just below the clicked element (10px gap, centred on it, clamped to the viewport; above if no room below) — top-centre is only the fallback. Full spec + copy-paste code: **`TOAST-DESIGN.md`** (repo root) — read it before making any new toast. Do not invent a different popup/tooltip/banner. |
| Sidebar social icons (`.drm-social-*`) | `site-shell.css` (styles + copy toast) + `app.js` (`initSidebarSocial()`) | Homepage + Movies sidebars ("Follow Us") | Same Patel-style icons as the signup dialog (42px bare glyphs, hover = soft drop-shadow glow only). **NO tooltips** (removed 2026-12-03 — hovering shows nothing). **Email** (`bxs-envelope`, click = copies `info@drmpremium.bond` to the clipboard + shows the premium copy toast "Email copied" + the address, auto-hides after 2.6s), **Facebook** (`bxl-facebook`), **Telegram** (`bxl-telegram`) — clicking those two opens their link. Boxicons CDN must be loaded on any page that shows them. |
| Demo movies | `demo-movies.json` (1.44 MB) | Homepage + `/movies` | 20 INVENTED example movies (nothing copied). Loaded by `app.js loadDemoMovies()`. Deleting the file removes the cards. Full-res poster masters are local only (`demo-posters/`, NOT pushed — the JSON embeds 640×960 WebP data URIs). |

---

## 12. API — `functions/api/[[path]].js` (595 lines)

| Area | Lines | Routes |
|---|---|---|
| Presence | 107 | `POST /api/presence` |
| Auth — register | 115, 136 | `POST /api/auth/register-otp`, `POST /api/auth/register-verify` (specific errors: "This email is already registered." / "This username is not available." — email checked first) |
| Auth — status/owner | 156, 157, 171 | `GET /api/auth/status`, `POST /api/auth/owner-otp`, `POST /api/auth/setup` |
| Auth — session | 195, 206–208 | `POST /api/auth/login` (→ homepage on success), `GET /api/auth/access-state`, `GET /api/auth/me`, `POST /api/auth/logout` |
| Public data | 278, 280 | `GET /api/videos`, `GET /api/settings` |
| Home sections | 284–287 | `GET /api/home-sections` (public: visible only; owner: all, ordered by `sort_order`), `POST`, `PUT /:id` (accepts `sort_order`), `DELETE /:id` (owner only; `sectionOK` validates title 1–60 chars, sort_by in {release_date, rating, title}, categories array, card_limit 1–60) |
| Audio player | 296–301 | `GET /api/audio-tracks` (public: active tracks in `sort_order`), `POST` / `PUT` / `DELETE /api/audio-tracks` (owner only), `GET /api/audio-pref` (defaults playing/0/0.8/null), `POST /api/audio-pref` (validates playing, position ≥ 0, volume 0–1, track_id; key `user:<id>` when logged in else `ip:<sha256-hex>`) |
| Analytics | 281 | `POST /api/analytics/event` |
| Admin | 328, 537–558 | `/api/admin/dumc`, `/api/admin/users/:id/avatar`, `/api/admin/active-users`, `/api/admin/presence`, `/api/admin/analytics`, `/api/admin/videos` (GET/POST/PUT — PUT touches `release_date` only when the key is present) |

**Database:** Cloudflare D1 `drmdatabase`. `videos` table has a `release_date` column (migration `0011_release_date.sql`) and a `rating REAL` column plus the `home_sections` table (migration `0012_home_sections.sql`, seeded with Latest Released + Top Rated), plus `audio_tracks` + `audio_prefs` (migration `0013_audio_player.sql`, seeded with the placeholder track). Migrations are NOT automatic (`migrations/manifest.json`: `"automatic": false`).

---

## 13. Decision Log (why things are the way they are)

- **Brand overrides in site-shell.css (0,0,7,4).** `theme.css` brand rules were beaten by `site-shell.css` (loads last, higher specificity). (2026-12-03)
- **app.js rewrites `#brandName`.** `applySettings()` (~line 132) replaces the brand spans a few seconds after load. Any brand text/class change MUST update that JS line, or the design flashes then reverts. (2026-12-03)
- **Grid in theme.css.** A 6-column rule in `styles.css` did nothing; the grid is owned by `theme.css:184`. (2026-12-02)
- **Close-button box = a focus ring, not a background.** `showModal()` auto-focuses the close `<span>` (the first focusable element), drawing a 1px `#EEF1F9` square border. `su-25` (transparent bg/border), `su-26` (`outline:none` + flex), `su-27` (box-shadow + min-size) all failed because they targeted background/border/shadow, not focus. **Fix (su-15, commit d3f1e18):** `openSignup()` moves focus to the visible form's email field right after `showModal()`. `su-28` CSS (all-states zeroing) stays as belt-and-braces. Tab-focus ring is INTENTIONAL (correct keyboard behaviour). Verified live 2026-12-03 07:19 +06, all 4 checks PASS. (2026-12-03)
- **Footnote link = plain `<span>`, not `<a>`/`<button>`.** On this site `<a>`/`<button>` footnote links fade to invisible on hover even with no hover rule. Only a `<span>` (delegated handlers) holds its colour. Applies to `/signup` (done) — the in-page register dialog still uses `<a>` and still has the bug. (2026-12-02)
- **Red-panel title is solid WHITE.** The `.drm-name` gradient is invisible on the red toggle panel, so the title there is white (ID-scoped rule, site-shell-18). (2026-12-03)
- **Theme pill at bottom-RIGHT.** It was bottom-left and covered the footer brand ("DRM–"). The 64px footer padding did not fix it (the pill is ~78–110px tall). (2026-12-03)
- **Hero is hidden.** `theme.css:162 .hero{display:none!important}`. The "blue glow under the main title" was never visible because there is no hero. Do not re-add hero styling without asking. (2026-12-02)
- **"Movies" appears twice in the top nav.** Pre-existing, known, fix offered but not yet decided. (2026-12-02)
- **Bengali strings do not byte-match a retype.** The word "স্বয়ংক্রিয়ভাবে" (and similar) looks identical when retyped but fails exact-match edits. Edit Bengali text with regex/substring matching anchored on ASCII parts, never by retyping. (2026-12-02)
- **Binary files cannot be pushed through the GitHub connector.** `push-files` is UTF-8 text only (max 2,000 files / 16 MiB). Posters are embedded as data URIs in `demo-movies.json` instead. (2026-12-02)
- **Sidebar social icons = the signup icons, shared (`.drm-social-*`).** The signup icons live in `signup.css` (`.su-social-*`), which the homepage does NOT load, so the sidebar uses a shared copy in `site-shell.css` + `app.js` — same 42px bare glyphs, same hover glow, same one-line tooltips. Boxicons CDN must be loaded on the homepage/movies pages too (it was only on signup). The email icon shows the address in its tooltip and opens `mailto:info@drmpremium.bond` on click; Facebook/Telegram open their links. Tooltip is a fixed portal to the RIGHT of the icon (the sidebar is on the left edge). (2026-12-03)
- **Sidebar social icons: NO tooltips; Email copies + toast (2026-12-03).** Maria changed her mind: hovering any of the three icons shows NOTHING. Facebook/Telegram still open their link on click. Email no longer opens `mailto:` — clicking it copies `info@drmpremium.bond` to the clipboard (`navigator.clipboard` with a textarea/`execCommand` fallback) and shows a small premium minimal toast (dark glass pill, top-centre, green check + "Email copied" + the address, auto-hides after 2.6s). The tooltip code/CSS (`drmTip*`, `.drm-tooltip`, `data-tip`) was removed entirely; the signup dialog's own tooltips (`su-tooltip`) are untouched.
- **DRM Toast is the canonical toast (2026-12-03).** Maria loves the copy toast's UI/design and wants it saved so any future AI copies it exactly. Full spec + copy-paste CSS/JS + reuse steps: **`TOAST-DESIGN.md`** (repo root). It is a Toast (Toast Notification; Material Design: Snackbar) — NOT a tooltip, NOT a banner/notice. Dark glass pill, green check + title + detail, 2.6s, auto-hide. Any new toast must copy this design; do not invent a new popup style.
- **DRM Toast position: anchored below the click (2026-12-03).** Maria asked for the toast to appear a little BELOW where she clicked, not at the top-centre. `drmShowCopyToast(addr, anchorEl)` now positions it 10px below the clicked element, centred on it, clamped to the viewport (above the element if there is no room below). Top-centre (`top: 22px`, `left: 50%`) is only the fallback when no anchor is given. `TOAST-DESIGN.md` and this map were updated to match.
- **"Create account" is now a plain link to /signup (2026-12-04, Maria's call).**
- **Signup card button Y-alignment (2026-12-04, Maria's call, signup.css su-29).**
- **Sign In placeholders (2026-12-04, Maria's call).**
- **Tab titles use the "DRM– {Word}. </>" pattern (2026-12-04, Maria's call; refined same day).**
- **Homepage ends at the movie cards (2026-12-04, Maria's call).** **Follow-up (same day, Maria's call, "কোনো কিছু ভাবতে হবে না"):** the Featured, Education and Entertainment category rows below the cards were also deleted. They came from videos in those categories (incl. the 3 seed demo videos demo1/demo2/demo3 in app.js: "The Art of Cinematic Storytelling"/Featured, "Learn Something New Today"/Education, "Creative Inspiration"/Entertainment). Fix is in `render()`: `filteredAll` now excludes videos whose category is Featured, Education or Entertainment, so those `.video-row` sections are never created, on any page. **Tabs follow-up (same day, commit dce28e46, Maria's call + screenshot): the three category TABS were what she meant, not the rows — the red box in her screenshot was around the Featured/Education/Entertainment tabs in the category bar.** `renderCategoryTabs()` was rewritten: those three tabs are filtered out, and "Movies" is no longer a filter button (the old `hasMovies` branching — button when Movies is a category, link when it is not — is deleted) and is ALWAYS a plain `<a href="/movies">` link. The click handler already returns early for `data-category="__movies__"`, so the link navigates and the ripple still runs; no handler change was needed. Active state: Movies tab is active on the /movies page, otherwise the active tab follows #categoryFilter. The #categoryFilter dropdown was left untouched. The 20 demo movies are all category "Movies", so the Movies row still shows. Everything visible below the #browse cards on index.html was deleted: the Reference, Articles and Books placeholder sections, the embedded Admin dashboard section, and the footer (#about). The page now ends where the cards end. The hidden dialogs (register, player, movie detail), Site Builder, suspension screen and scripts were kept — they are overlays/functionality, not visible page content. movies.html was NOT touched. app.js was guarded so it does not crash without the deleted elements: `applySettings()` now null-checks #footerBrand before setting its innerHTML, and `renderAdminActivity()` returns early if #adminActivity is missing (`loadAdminDashboard()` already returned early when #adminGuest/#adminStats were absent). Maria gave the pattern with three examples and asked Muse to work out the rest. Final titles: home "DRM– Homepage. </>", Movies "DRM– Movies. </>", signup "DRM– Begin. </>", Admin "DRM– Admin. </>", Live Users "DRM– Live Users. </>", Profile "DRM– Profile. </>", Upload Studio "DRM– Upload Studio. </>". This replaces the earlier "DRM– Premium. </> — Page" format (commit 7803c843) and the "Begin DRM– Premium. </>" signup title (commit 6b6f1e9e). app.js `applySettings()` `document.title` is now page-aware (was a fixed "DRM– Premium. </>"): /movies gets "DRM– Movies. </>", homepage gets "DRM– Homepage. </>".
- **Homepage sections: Latest Released + Top Rated (2026-12-04, commit 56aaed4f, Maria's call + screenshot).**
- **Education / Entertainment / Featured categories DELETED entirely (2026-12-04, commit c72cb8e8, app.js dufs-27; Maria's call: "আমি কোনো ক্যাটাগরি করব না").** Maria will not use these categories. Deleted from the production D1 (`drmdatabase`): all 3 rows from `categories` (cat-featured, cat-education, cat-entertainment) and all 3 videos in them from `videos` (demo1/demo2/demo3) — both tables now empty; the site's cards come from demo-movies.json (20 Movies). Code cleaned in app.js: the 3 seed demo videos removed (`demoVideos` is now `[]`), the `hiddenTabs` filter removed from `renderCategoryTabs()`, and the Featured/Education/Entertainment exclusion removed from `render()`'s `filteredAll`. No "Featured"/"Education"/"Entertainment" string remains in app.js. NOT deleted (different concept): the `featured` boolean flag on videos and the "Featured / Hero" checkbox in admin.html / "Featured" label in admin.js — those mark a video for hero promotion, they are not a category. The homepage `homePool` (all-categories pool) is unchanged in behaviour — it now simply sees only Movies videos until she adds other categories. **Refined (same day, Maria's call): the two sections draw from ALL categories, not only Movies.** The homepage branch now builds its pool (`homePool`) from all videos matching the search/active-category, WITHOUT the Featured/Education/Entertainment exclusion — so any category uploaded to the site can appear in Latest Released / Top Rated. The `filteredAll` exclusion stays in place for the /movies page grouping (which is unaffected). Videos with no release_date/rating sort last (empty date / rating 0). The red-boxed "Movies" `<h3>` is replaced by two fixed sections on the homepage only. `render()` now branches: when NOT on /movies it builds a "Latest Released" section (all videos sorted by `release_date` desc, first 30) and a "Top Rated" section (same videos sorted by `rating` desc, first 30 — cards may repeat across the two sections, by her choice). Each section is a `<section class="video-row home-row">` with a 15px `<h3>` (theme.css, slightly smaller than the 17px homepage h3). Load More is hidden on the homepage (sections are capped at 30). The /movies page keeps the old category-grouping behaviour. Data note: only 20 Movies videos exist right now (20 demo movies; the 3 API videos are the excluded Featured/Education/Entertainment seeds), so each section shows 20 cards until she uploads more — the 30-cap fills automatically as posts are added.
- **Dialog footnote + fields + duplicate Movies (2026-12-04, Maria approved "সব ঠিক করো").** (1) The in-page register dialog footnote "Admin Role" is now a `<span class="su-footnote-link">` (not an `<a>`) in all 4 spots — index.html + movies.html markup and app.js:404 (register-otp flow) + app.js:413 (post-verify reset) — with a delegated click/Enter/Space handler opening https://t.me/TF_Faridul and a green hover rule in styles.css, exactly like /signup. On this site `<a>`/`<button>` footnote links fade pale on hover; only the span holds its colour. (2) The dialog now has a Password Repeat field + eye toggles on both password fields (same as /signup), with "Passwords do not match." validation in both register functions. (3) Duplicate "Movies" tab removed: `renderCategoryTabs` only appends the hardcoded "Movies" link chip when "Movies" is not already a category (it always is, via the API/demo movies), so the tab now appears once; the active state on /movies follows the category chip when the link chip is absent.
- **Section banners added (2026-12-03).** 59 `SECTION:` / `----` banners in the pilot (homepage + signup) + 92 more for movies, admin, upload-studio, live-users, profile and their page JS/CSS + 31 more for the 5 brought-in live-only files — **182 total**. `signup.css` and `upload-studio.css` already had section comments. Search for a banner to find a section — it survives line-number drift. **Still live-only (not in the repo, cannot be bannered):** `theme-mode.*` and everything under `/assets/*`.
- **Homepage sections are owner-editable data, not hardcoded (2026-12-04, Maria's call; app.js dufs-29, site-shell.css site-shell-24).** "Latest Released" and "Top Rated" are now rows in D1 `home_sections` (migration `0012_home_sections.sql`, seeded with those two), rendered by `render()` from `GET /api/home-sections` — title, sort_by/sort_dir (release_date/rating/title), categories (["all"] = all), card_limit (default 30 = 5 lines × 6), sort_order, visible. If the fetch fails, `render()` falls back to the two built-in sections so the homepage never goes blank; if the owner deletes all sections, the empty state shows. Colour: `.drm-section-title` (site-shell.css) copies the `.drm-name` gradients verbatim — `sectionTitleHTML()` puts all words except the last in silver (`.dst-main`) and the last word in rose-red (`.dst-accent`); one-word titles are entirely rose-red — so any future heading rendered through it gets the colours automatically. Editing: the floating owner pen (`#visualEditorToggle`) is inert on the homepage — the DULM folder editor only starts on /movies (it needs `#dumcHomeCategories`) — so app.js wires the toggle directly: clicking it toggles section-edit mode (`body.section-editing`), which inserts a small pen (✎) at the end of every section title plus a "+ New Section" button; clicking a pen or the button opens `#sectionEditorDialog` (Patel-style dark card, index.html only) with live title preview, Sort by select, category checkboxes (dynamic list + "All" that checks/unchecks all), card limit, Move up/down (swaps sort_order via PUT), Visible toggle, Save (POST/PUT) and Delete (confirm first). Edit mode exits via the toggle again, `#veClose`, or Escape (not while the dialog is open). All writes use `credentials:"same-origin"`; a 403 shows "শুধু Owner এই কাজটি করতে পারবেন।". The /movies page rendering is unchanged. Rating: `videos.rating REAL` (migration 0012) so Top Rated keeps working on new uploads — Rating input (0–10, step 0.1, optional) added to the Upload Studio create form (step 02) and the Admin video form (prefilled on edit); the API already accepts it (`ratingValue()`). **Live browser verification still owed** (code + `node --check` only at push time).
- **Top Rated sort was inverted (2026-12-04, found by live browser check; app.js dufs-29).** `sortSectionItems` rating comparator used a descending base `(b.rating - a.rating)` multiplied by `dir` (-1 for desc), which double-inverted it to ascending (7.4 first, 9.0 last). Fixed to the ascending base `(a.rating - b.rating)` so `dir` flips it correctly (desc = highest first, asc = lowest first), matching the title comparator. The release_date comparator was already correct (explicit desc/asc branches). Lesson: when a comparator is multiplied by a direction sign, its base must be ASCENDING.
- **Home-section glow divider — Design 05 Center Orb (2026-12-04, Maria picked "DESIGN 05" from the section-glow-line-gallery).** A thin full-width line under each home-section title (`.sec-glow-line` in site-shell.css, app.js dufs-30), glowing high-low forever (`secGlowPulse` 2.6s) with a pulsing red diamond at its exact centre (`secOrbPulse`, scale .8→1.3). The line is a red gradient fading to transparent at both ends; the diamond is #ff1742 with a red halo. Inserted between the `<h3>` and the cards in the homepage section loop, so every section (including future ones) gets it automatically. Gallery artifact: `section-glow-line-gallery` (10 designs; Maria chose 05).
- **Design 05 refined — glow removed, dot travels (2026-12-04, Maria's call; site-shell.css site-shell-26).** The divider stays exactly as the gallery example EXCEPT the glow is cancelled: no box-shadow and no pulse on the line or the diamond. The red diamond (dot) now travels from one end of the line to the other and back, forever (`secDotTravel` 6s ease-in-out infinite alternate, left 5px → calc(100% - 5px), so it stays inside the line). The old `secGlowPulse` / `secOrbPulse` keyframes were deleted. The line itself (red gradient fading at both ends) is unchanged.
- **Unified Patel open/close animation + expand/collapse fix (2026-12-04, Maria's call; app.js dufs-31, site-shell.css site-shell-26, site-shell.js site-shell-07, theme.css ducs-shell-32).** One motion language copied from the /signup "Patel window" (signup.js, untouched as the reference): open 700ms expo-out `cubic-bezier(.16,1,.3,1)` (fade + rise + scale), close 350ms ease-in `cubic-bezier(.4,0,1,1)` (fade + sink + scale). Shared helper `window.DRMAnim` (site-shell.js: popOpen/popClose, drawerOpen/drawerClose, dialogOpen/dialogClose; skips animation for prefers-reduced-motion) + shared CSS component `.drm-motion-pop` / `.drm-drawer` and motion tokens in site-shell.css. Dialogs now call it (player, movie detail, register, section editor in app.js); the release-date picker and visual-editor panel / site builder pop in/out through it. Side drawers (sidebar, profile drawer) use the same 700/350 split via CSS transitions on the BASE selector (base = 350ms close, open class = 700ms open), so both expand and collapse animate; backdrop hide timers shortened 720ms → 370ms to match the 350ms close. **Bugs fixed:** (1) the profile-drawer BACKDROP had no opacity transition and no `.is-visible` rule, so it snapped in/out instantly while the drawer itself animated — added the fade (is-visible in 700ms, is-closing out 350ms) in theme.css; (2) version drift — admin/upload-studio/live-users/profile/signup pages were loading stale site-shell.css site-shell-19 and theme.css ducs-shell-30 while index/movies were on site-shell-24 / ducs-shell-31; all 7 pages now load site-shell-26 / ducs-shell-32. **Note:** the brief's stated root cause (transition only on `.is-open`, base forcing `transition:none!important`) did not match the current code — the base `.profile-drawer` / `.site-shell-profile-drawer` already carried a transition (theme.css:1483, site-shell.css:29) and the `transition:none!important` is only inside `@media(prefers-reduced-motion:reduce)`, which is kept. The real close-snap was the backdrop. **Not verified live:** the parent must check the open/close animation on every menu/drawer in the browser (desktop + mobile); the mobile path still delegates to the live-only `window.DRMMotion.drawer` (`/assets/motion`, not in this repo) and was not changed.

---
- **Mini audio player in the header (2026-12-04, Maria's call; `audio-player.js` dap-01, site-shell.css site-shell-27, API `audio-tracks`/`audio-pref`, migration 0013).** A compact horizontal player in the header between the search box and the login form (index.html + movies.html): round red play/pause button, song title + artist, clickable progress bar, next-track button, volume slider + mute, and 4 animated equalizer bars that only animate while `.is-playing`. Mobile (<=760px) collapses to play/pause + title only; mid widths (<=1240px) drop the volume controls first so search + login still fit. **Songs:** MP3 files under `/audio/` in the repo, served by Cloudflare Pages at `https://drmpremium.bond/audio/<file>.mp3` — NOT R2, because R2 needs a Cloudflare payment method and Maria has none (Google Drive was rejected: slow, unreliable streaming links; GitHub cannot host audio; S3 charges egress). The playlist is D1 `audio_tracks` (owner-managed via POST/PUT/DELETE `/api/audio-tracks`; public `GET /api/audio-tracks` returns active tracks in sort_order). Seeded with ONE placeholder track (`track_placeholder`, SoundHelix Song 1) so the player is testable — replace it with Maria's real MP3s when she uploads them (see `audio/README.md`). **Remembered forever:** play/pause + position + volume + current track. Logged-in users: account, D1 `audio_prefs` key `user:<id>`; guests: browser localStorage (primary) + server-side IP fallback, D1 key `ip:<sha256-hex>` (raw IP never stored). Default for a brand-new visitor: playing, position 0, volume 0.8. **Autoplay honesty:** browsers block autoplay with sound for new visitors, so on load the player attempts `audio.play()` and, if it fails with NotAllowedError, arms a one-time pointerdown/keydown listener that starts playback on the visitor's first click/tap anywhere; if the saved preference is paused, no autoplay is attempted at all. **Other behaviour:** resume from the saved position (clamped to duration after metadata loads); auto-advance to the next track on ended (wraps); position saved to localStorage every ~5s and to the server throttled ~15s while playing, plus immediately on pause/track change/beforeunload; volume changes saved debounced ~500ms; one tab plays at a time via `BroadcastChannel('drm-audio')` — a tab that yields pauses silently (without overwriting the stored "playing" preference) and syncs its title/track from the playing tab. A failed track URL advances to the next track; if all fail, the player stays paused on the title and never crashes the page. The player stays hidden until tracks load (`.is-ready`). **Not verified live:** the parent must check the player in the browser (desktop + mobile, both themes, logged-in + guest).
- **Audio player fixes — readable title, first-click play, next restarts single track (2026-12-04, found by live browser check; `audio-player.js` dap-04, site-shell.css site-shell-30).** (1) TITLE: the pill was `flex:0 1 340px` while the fixed controls ate ~322px, leaving ~18px for the title — it read "S...". Fixed by widening the pill to `flex:1 1 440px` with `max-width:480px` (the search is fixed at `flex:0 1 312px` and the login form `flex:0 1 auto`, neither grows, so the player is the only growable item and cannot squeeze them), giving `.dap-title` `min-width:120px`, shrinking `.dap-progress` to 72px and `.dap-volume` to 56px, and reducing the pill gap to 6px — title now has ~150–195px on desktop. The <=1240px (volume/mute hidden) and <=760px (play/pause + title only) rules are unchanged. (2) FIRST CLICK: `armFirstInteraction()`'s capture `pointerdown` fired before the Play button's `click`, called `attemptPlay()` (playback started), then `togglePlay()` saw `audio.paused===false` and paused it again — the first click cancelled itself. Fixed: the first-interaction handler now returns early (staying armed) when the event target is inside `.drm-audio-player`, and a new `disarmFirstInteraction()` helper (removes both pointerdown/keydown listeners) is called from the audio `play` event handler, so the fallback disarms the moment playback really starts. A click/tap anywhere OUTSIDE the player still starts playback; no autoplay attempt when the saved preference is paused. (3) NEXT WITH ONE TRACK: `setTrack` only reloaded when the src URL changed, so re-selecting the same track (Next wraps 1->0) left `currentTime` untouched and `attemptPlay()` on already-playing audio was a no-op. Fixed with an `else{audio.currentTime=0;}` on the src check — safe because init sets `audio.src` directly (never via `setTrack`) and the BroadcastChannel handler only calls `setTrackById` when the trackId differs, so the same-track path is only reached via Next / ended / error, all of which should restart from 0. **Not verified live:** the parent must check all three fixes in the browser.
- **Audio player title fix (2026-12-04; audio-player.js dap-04, site-shell.css site-shell-30).** The pill still showed "SoundHelix Song 1 (Placeholde…" — the " — SoundHelix" artist suffix was cut off. Fix: pill max-width 480px → 520px (player is the only growable topbar item; search is fixed 312px, login form flex:0 1 auto, so nothing is squeezed), and `setTitle()` now shows only the song title in the pill while the full "Title — Artist" string goes into the element's `title` attribute (hover tooltip). Play/next/persistence logic untouched.
- **Audio player: owner star ranking (top 3) + Previous/Playlist buttons + thinner volume thumb (2026-12-04; audio-player.js dap-04, site-shell.css site-shell-30).** D1 `audio_tracks` got a nullable `rank` column (migration 0014; 1/2/3 = top 3, NULL = unranked). `GET /api/audio-tracks` returns play order (rank 1, 2, 3 first, then unranked by sort_order) and includes `rank`; new owner-only `POST /api/audio-tracks/rank` {id, rank 1/2/3/null} clears that rank from any other song first (unique ranks, enforced server-side; 403 otherwise). Player: Previous button (before Next; wraps to last track) and Playlist button (after Next) added on index + movies. The playlist panel is a dropdown below the pill that opens/closes with the Patel animation (`window.DRMAnim.popOpen/popClose`, 700ms open / 350ms close); it lists every track (title, artist, duration when loaded, current track highlighted); a row click plays that track. Owner-only (detected via `GET /api/auth/me` role, fallback `window.DUFSOwner`): each row has a star box on its left (empty outline when unranked, filled star in the rank colour with the number when ranked); clicking it opens a mini window with three stars — gold #FFD700 = 1, silver #C0C0C0 = 2, bronze #CD7F32 = 3 — each with its number, current rank highlighted; clicking the same rank again clears it (toggle). Re-ranking re-fetches the track list and re-orders the in-memory array while the current track keeps playing (found by id). The rank-1 song is what visitors hear on entry (tracks[0] when there is no saved track_id); non-owners see no star boxes but hear the ranked order. Volume slider thumb thinned to a 10px red circle (WebKit + Firefox) on a 4px track; progress bar narrowed 72px to 60px so the two new buttons do not squeeze the title (min-width 120px kept).
- **Audio player fixes — long titles fit, panel animation hardened, track change plays (2026-12-04, found by live browser check; audio-player.js dap-05, site-shell.css site-shell-31).** (a) Long titles truncated again ("MONTAGEM ROYAL (ULTRA S…"): pill max-width 520px → 560px and title font 12px → 11.5px (player is the only growable topbar item; search fixed 312px, login form flex:0 1 auto); title now gets ~220px (~35 chars), so the longest real title (30 chars) fits. (b) Playlist panel "snapped" (no perceptible animation): hardened `openPlaylist()` to force a reflow (`void panel.offsetHeight;`) after `panel.hidden=false` and before `DRMAnim.popOpen`, so the first keyframe cannot be skipped; `closePlaylist()` now cancels any running animation before `popClose`, and `panel.hidden=true` is set ONLY inside `done()` (popClose onfinish). Durations/easings unchanged (700ms open / 350ms close, Patel), reduced-motion behaviour unchanged. (c) Previous / playlist row-click loaded the track PAUSED: `setTrack()` called `attemptPlay()` synchronously right after `audio.load()`, racing the just-reset element. New `playAfterLoad` flag: on a src change, the intent is recorded (`playAfterLoad=!!autoplay`), `audio.load()` runs, and playback starts from the `loadedmetadata` handler (`if(playAfterLoad||shouldPlay){playAfterLoad=false;attemptPlay();}`) once data is present; if `readyState>=1` already, `attemptPlay()` runs immediately. Same-track re-select still resets `currentTime=0` and plays immediately. The flag is cleared on user Pause (`togglePlay` else branch), on the audio "play" event, and when another tab takes over via BroadcastChannel (yield). `shouldPlay` semantics unchanged. (d) CORRECTION: the Previous button was moved (commit 350c271b) from before Play to immediately BEFORE Next — live order is now Play, Title, Progress, Prev, Next, Playlist, Mute, Volume; the earlier CODEMAP line saying "before Play" is corrected above.
- **Audio player fixes — track change actually plays + panel animation actually runs (2026-12-04, found by second live browser check 16:56 +06; audio-player.js dap-06, no CSS change).** (c) TRACK CHANGE STILL LOADED PAUSED — two root causes, and dap-05 only fixed the first while introducing the second: (H1) the original code called `audio.load()` then `attemptPlay()` synchronously, racing the just-reset element; (H2) dap-05 deferred `play()` to the `loadedmetadata` handler, but a `play()` from an async handler has no user activation, so the autoplay policy blocks it (NotAllowedError). Fix: `setTrack()` NO LONGER calls `audio.load()` at all (setting `audio.src` already triggers loading per the HTML spec) and calls `attemptPlay()` SYNCHRONOUSLY when `autoplay` is true — `setTrack` runs inside a click handler (prev/next/playlist row), so the `play()` promise is created WITH user activation and resolves when the new track is ready. The `playAfterLoad` flag + `loadedmetadata` retry stay as a harmless fallback; same-track branch (`currentTime=0` + immediate `attemptPlay()`) unchanged; `shouldPlay` semantics and BroadcastChannel behaviour unchanged. (b) PANEL ANIMATION GENUINELY DID NOT RUN — diagnosed, not guessed: (i) CONFIRMED as the cause — `DRMAnim.popOpen` returns null when `prefers-reduced-motion` matches, and `openPlaylist`'s `if(window.DRMAnim&&DRMAnim.popOpen)` was true, so the `else if(panel.animate)` fallback was UNREACHABLE; for close, `popClose` called `done()` immediately, hiding the panel instantly. That is the only code path that snaps in BOTH directions. (ii) RULED OUT — repo-wide search: the only `getAnimations().cancel()` calls are the three inside `openPlaylist`/`closePlaylist` themselves, all before the new animation starts; nothing else cancels panel animations. (iii) RULED OUT — no opacity/transform/transition (and no `!important` on those) on `.dap-playlist-panel` in site-shell.css; the reduced-motion CSS block does not touch the panel. Fix: `openPlaylist()`/`closePlaylist()` now call `panel.animate()` DIRECTLY with the exact Patel keyframes (700ms open `cubic-bezier(.16,1,.3,1)` fill both; 350ms close `cubic-bezier(.4,0,1,1)` fill forwards, `done()` — `panel.hidden=true` — ONLY on the close animation's `onfinish`), with reduced-motion checked explicitly at the call site via a new `panelReducedMotion()` helper (`matchMedia("(prefers-reduced-motion: reduce)")`). Reflow before open kept. NOTE for the next browser check: the live `matchMedia` state in the test environment could NOT be verified from here — earlier the same day the cloud browser animated the sidebar (~700ms, 14:24) and the divider dot travelled (14:29), so reduced-motion was OFF then; if the check session genuinely has reduced-motion forced ON, the snap is correct accessibility behaviour and the harness must disable it to observe the animation. Read `matchMedia("(prefers-reduced-motion: reduce)").matches` in the check and, as a control, confirm the sidebar still animates in the same session. **Not verified live:** the parent must browser-check both fixes (track change plays on prev/next/row-click; panel fades/slides both ways).
- **Audio player fix — pause before track switch so a playlist row-click plays while playing (2026-12-04, found by live browser check 17:01–17:04 +06, repeated 4×; audio-player.js dap-07, no CSS change).** OBSERVED PATTERN: Previous while playing WORKED (track changed, playing after ~1–2s buffering); row-click while PAUSED worked; row-click on a different track while PLAYING failed 3× — the clicked title loaded but stayed paused (Play icon, seek stuck at 0/1, no movement after 3–6s). Panel animation, title, and Previous position all PASSED in the same check. ROOT CAUSE (verified by reading `setTrack`): the src change is async, so the synchronous `attemptPlay()` right after `audio.src=t.url` runs while the element is STILL playing the old track — and `play()` on an already-playing element is a no-op (resolved promise, no new "play" event). The src change then takes effect and leaves the element paused on the new track; the only rescue is the async `loadedmetadata` retry (`playAfterLoad||shouldPlay`), which runs without user activation and does not rescue it in this path. FIX (src-change branch only): when `autoplay` is true AND the element is currently playing (`!audio.paused`), call `audio.pause()` FIRST, then set `audio.src`, then call `attemptPlay()` synchronously. Pausing first puts the element in the paused state, so the synchronous `play()` is a real playback initiation for the new track (the same state as the working row-click-while-paused case). No pause when `autoplay` is false (BroadcastChannel sync and the error handler pass false and must not interrupt playback); the "ended" auto-advance is unaffected (the element is paused at ended); the same-track branch (`currentTime=0` + immediate `attemptPlay()`) is unchanged; `playAfterLoad` + the `loadedmetadata` retry stay as fallback; `audio.load()` is still NOT called. Previous keeps working — it goes through the same branch and now also pauses first, which is a genuine initiation either way. **Not verified live:** the parent must browser-check row-click while playing (title changes AND seek advances, no extra Play click needed), plus Prev/Next while playing as a regression check.
- **Player position fixed across login states + animations always run (reduced-motion override) (2026-12-04, Maria's call from her own Chrome; audio-player.js dap-08, site-shell.css site-shell-32, site-shell.js site-shell-08, theme.css ducs-shell-33).** ISSUE 1 — PLAYER POSITION: Maria reported the player pill sits in the middle when signed out (login form visible to its right) and jumps to the far right when signed in. MECHANISM: the topbar is flex (no justify-content; search has `margin:0 auto`, player has `flex:1 1 440px` grow). When the login form hides (`display:none` on sign-in) it frees ~500px, so the search's auto margins recentre and the player grows/shifts right; the account-controls appearing (0px → ~72px) partly offsets it. FIX (desktop single-row only, `@media(min-width:1101px)`, so the wrapped ≤1100px and mobile ≤760px layouts are untouched): (1) the login form keeps its layout space when `[hidden]` (signed in) — it stays `display:flex` but becomes `visibility:hidden`, so it still occupies its natural width and the free space (hence the search's auto margins and the player's size/position) are identical in both states; the signed-out position is the reference and does not move. (2) `.account-controls` leaves the flex flow (`position:absolute; right:clamp(24px,5vw,84px); top:50%; transform:translateY(-50%)`, matching the topbar's padding) so its appearing/disappearing never changes the flex free space either; it stays at the far right in both states, its children still `[hidden]`-toggled by `setSignedIn` in app.js. The player flex is UNCHANGED (`flex:1 1 440px`): with the free space now identical in both states its grown width is already constant, so no flex change was needed (changing it would only risk the 761–1100px responsive range). ISSUE 2 — NO ANIMATION IN MARIA'S CHROME: the playlist panel AND the sidebar both snapped in her Chrome while animating fine in the cloud browser. ROOT CAUSE: her Windows/Chrome has `prefers-reduced-motion: reduce` on, so the site — which correctly respected it — skipped every animation. CORRECTION to the brief: the sidebar does NOT use `window.DRMAnim` — `drawerOpen`/`drawerClose` are defined in site-shell.js but have ZERO callers; the sidebar (and profile drawer) animate via CSS class toggles + CSS transitions (`transition:transform 700ms…` on `.yt-sidebar`, site-shell.css:157-158), and those were killed by `@media(prefers-reduced-motion:reduce){…transition:none!important}` in site-shell.css:160 and theme.css:819/847/862/1000/1090. FIX (owner explicitly requested the Patel animation, so animations now run regardless of the setting): (a) `DRMAnim.reduced()` in site-shell.js now returns `false` (fixes dialogs/popups via popOpen/popClose/dialogOpen/dialogClose); (b) `panelReducedMotion()` in audio-player.js now returns `false` (fixes the playlist panel's direct `panel.animate()`); (c) the reduced-motion `transition:none`/`animation:none` gates on the sidebar, sidebar backdrop and profile drawer were removed from site-shell.css:160 and theme.css:819/847/862/1000/1090 (each replaced by a comment saying why — do not re-add them). Durations/easings/keyframes unchanged (700ms open, 350ms close, Patel). LEFT ALONE deliberately: theme.css:293 (`scroll-behavior:auto`) and theme.css:440 (`transition-duration:0.01ms` on hover micro-interactions — thumbs, chips, buttons) are not Patel open/close animations and were not part of the report. NOTE: her Windows likely has Animation effects off (Settings > Accessibility > Visual effects > Animation effects); turning it back on would also restore animations everywhere, but the site now animates regardless per her explicit request. **Not verified live:** the parent must browser-check (in a reduced-motion-ON session) that the sidebar, playlist panel and a dialog all animate, and that the player pill's left edge/width are identical signed in vs signed out at desktop width.
- **Profile drawer opens/closes like the sidebar — slide + push (2026-12-04, Maria's call from her own Chrome; app.js dufs-32, theme.css ducs-shell-34, site-shell.css site-shell-33).** Maria: the homepage menu (sidebar) animates fine, but the profile drawer (#profileDrawer) "opens like a separate panel" — it APPEARS INSTANTLY (no slide, no intermediate position ever caught in 3 openings), NO backdrop/dimming, NO page squeeze (movie cards do not move at all). The sidebar by contrast PUSHES the page (cards shift right x≈22→235). ROOT CAUSE 1 — SLIDE: `openProfileDrawer` added `is-open` inside a single `requestAnimationFrame` with NO forced reflow, so the browser never committed the closed frame and rendered the final state directly with no transition to run. (The sidebar's working `openAccountMenu` does `void sidebar.offsetWidth` before toggling; the playlist panel had the same class of bug, fixed there with a forced reflow.) FIX: `openProfileDrawer` now mirrors `openAccountMenu` — reset to the closed frame (`is-open`/`is-visible` removed), force layout (`void panel.offsetWidth`), then apply the open state synchronously (no rAF); the `profileDrawerOpenFrame` variable is gone. The close keeps removing `is-open` synchronously (its 350ms transition lives on the base `.profile-drawer` rule, so it animates once the open state is properly committed). ROOT CAUSE 2 — SQUEEZE: two compounding defects. (a) `body.profile-drawer-open{padding-right:390px}` (theme.css:617) is ZEROED at desktop (≥761px) by site-shell.css `@media(min-width:761px)` (`html body.profile-drawer-open.profile-drawer-open{padding-right:0!important; transition:none!important}`), so the body-padding mechanism was dead; the squeeze was left to `main{margin-right:390px}` + `width:calc(100% - 390px)` in the same block, which never visibly moved the grid. (b) The base `body` had NO `padding-right` transition (only `padding-left`, theme.css:356), so even if padding-right applied, the close would snap — the Patel rule that the transition lives on the BASE selector (so both directions animate) was violated for padding-right. FIX: (i) base `body` transition now includes `padding-right 700ms` (theme.css:356) and base `.category-bar` transition now includes `right 700ms` (theme.css:357), so both directions animate; (ii) a new override block at the end of site-shell.css (`@media(min-width:761px)`, loads last so it wins) restores `body.profile-drawer-open{padding-right:390px}` + its transition and NEUTRALISES the main/category-bar right margins for the profile case (margin-right:0, main width back to 100%, category-bar `right:0`) so the 390px is the SINGLE squeeze mechanism and is not double-counted (body padding + main margin would be 780px). The both-open case (sidebar + profile) keeps main `margin-left:240px` + `width:calc(100% - 240px)` for the sidebar side and body padding-right:390px for the profile side (total 630px, no double-count). The drawer stays on the RIGHT, sliding in from the right (mirror image of the left sidebar); NO desktop backdrop was added — the distinguishing feature is the SLIDE + PUSH, and the sidebar itself has no dimming on desktop. Mobile (≤760px) untouched: `body.profile-drawer-open{padding-right:0!important; overflow:hidden}` still applies, the drawer overlays with its backdrop, and the JS reflow is width-agnostic. Focus/Escape/outside-click/backdrop-close behaviour unchanged. **Not verified live:** the parent must browser-check in Maria's Chrome (reduced-motion ON) that the profile drawer slides in 700ms / out 350ms AND pushes the page content left (cards narrow/shift), in both directions, and that the sidebar still works.
- **Profile drawer CLOSE synced with the page — one continuous motion (2026-12-04, Maria's call from her own Chrome; theme.css ducs-shell-35).** Maria confirmed the OPEN works properly, but the CLOSE was 'এলোমেলো' (messy/erratic) — on close the drawer looked like a SEPARATE PANEL, not the website's expanded area ('ক্লোজ হওয়ার সময় দেখে মনে হচ্ছে ড্রয়ার টা ওয়েবসাইটের এক্সপেন্ডেড এরিয়া নয় বরং আলাদা প্যানেল'). ROOT CAUSE — close timing/easing mismatch: the drawer slides out over 350ms cubic-bezier(.4,0,1,1) (base .profile-drawer rule), BUT the body padding-right went back to 0 over 700ms cubic-bezier(.16,1,.3,1) (base body transition, theme.css:356) and the category-bar right went back over 700ms cubic-bezier(.16,1,.3,1) (base .category-bar transition, theme.css:357) — so the drawer was gone in 350ms while the page kept expanding for another 350ms, and the motion curves were opposite (drawer ease-in accelerating, page ease-out decelerating), so they read as two separate motions. The OPEN was in sync (drawer + body + category-bar all 700ms/.16,1,.3,1), which is why it looked clean; the sidebar is 700ms both ways (in sync), which is why its close is clean. FIX (theme.css only): base `body` transition `padding-right` 700ms → 350ms cubic-bezier(.4,0,1,1) (theme.css:356, `padding-left` stays 700ms for the sidebar) and base `.category-bar` transition `right` 700ms → 350ms cubic-bezier(.4,0,1,1) (theme.css:357, `left` stays 700ms) — base = close, so the close is now 350ms/.4,0,1,1 for drawer + page together, while the open-state rules (theme.css:617/618, site-shell.css:950) still set 700ms/.16,1,.3,1 for the open. The close now reads as ONE continuous motion: as the drawer slides away right, the page expands into that same space at the same rate and easing — the drawer IS the website's expanded area. Close path audited: `panel.inert=true` and the synchronous focus return do not disturb the transition (inert/aria-hidden do not affect rendering); the 370ms `profileDrawerCloseTimer` (20ms buffer after the 350ms slide) still hides the backdrop only after the slide finishes; the backdrop is `display:none` on desktop so it cannot affect the desktop close. Visual audit: no border/shadow makes the drawer look detached — theme.css:1179 sets `border:0` + `box-shadow:none` and the finish rules set `background:var(--paper)` (same as the page), so the drawer blends into the page; the 'separate panel' feel was the timing mismatch alone, no styling change needed. Open untouched (void panel.offsetWidth + synchronous open state). **Not verified live:** the parent must browser-check in Maria's Chrome (reduced-motion ON) that the close now reads as one motion (drawer + page finishing together) and the open still works.
- **Profile drawer below header; header untouched like the sidebar (2026-12-04, Maria's call from her own Chrome; site-shell.css site-shell-34).** Maria: the profile menu had "gone up into the header area" and the header's position must not change at all, like the main menu. Two defects, both confirmed by a device-browser diagnostic (1920px, 2026-12-04 21:28-21:30 +06): (1) the drawer rendered at top y=0 (in the header zone) instead of y~64 below the header, even though theme.css:1313 sets .profile-drawer{top:64px!important} — re-asserted here in site-shell.css (last-loaded, specificity 0,2,2) so it cannot lose to the base top:0 rule; desktop 64px (var --duss-header-height-desktop = 4rem in /assets/sizing/tokens.css), mobile 86px. (2) The header narrowed by ~350px when the drawer opened (right edge 1920->1570, profile pill pushed left, audio player truncated) while the sidebar leaves it full width. Root cause: the header is position:relative (site-shell.css:73, "keep the page header in the same flow"), i.e. an in-flow child of body, so body padding-right:390px narrows it; the sidebar does not squeeze it because body padding-left stays 0 for the sidebar. Fix: exempt ONLY the header — width:auto + margin-right:-390px (exactly cancelling the body padding), animated in sync with the body padding (700ms open / 350ms close, same easings), so the header width stays exactly the viewport width throughout and never moves. Page content below (main, category-bar) still squeezes via body padding, as approved. Desktop only; mobile keeps its overlay (body padding-right:0). Open/close animation and page push untouched.
- **Profile drawer: header CONTENT full width, not just its background (2026-12-04, Maria's call from her own Chrome; site-shell.css site-shell-35).** Follow-up to the header fix above: the drawer top was FIXED (starts y~64, below the header) and the header bar's BACKGROUND spanned 0–1920, but the header's INNER CONTENT still squeezed — profile pill moved left x~1745–1795 → x~1370–1415 (~370px), audio player shifted left and its title truncated to "FUNK POWE", search compressed — while the sidebar leaves the header completely untouched. ROOT CAUSE: width:auto + margin-right:-390px (site-shell-34) extends the header's BORDER box (so its background paints 0–1920) but does NOT widen its CONTENT box, where the flex items lay out — the content box still followed the body's narrowed ~1530px content width (body.profile-drawer-open{padding-right:390px}), so the flex items squeezed even though the background was full-width. FIX (site-shell.css only): set the header WIDTH itself to calc(100% + var(--duss-profile-drawer-width,390px)) when body.profile-drawer-open (desktop, min-width:761px), and DROP margin-right:-390px entirely — it would double-count (a 1920px width plus a -390px margin = ~2310px, too wide). Box-sizing is border-box (styles.css:2 *{box-sizing:border-box}), so width:calc(100%+390px) makes the border box 1920px and the content box 1920−44px padding = 1876px — exactly the closed-state content width — so the flex items (pill, audio player, search) lay out full-width. Base width is 100% (not auto) so the width transition is interpolable (auto cannot animate); base transition is width 350ms cubic-bezier(.4,0,1,1) (close) and the open-state transition is width 700ms cubic-bezier(.16,1,.3,1) (open) — in sync with the body padding-right transition (700ms open / 350ms close, same easings, same trigger), so the used width stays exactly the viewport width throughout open and close and the header never moves. No horizontal scrollbar: the header's used width equals the layout viewport width at all times (containing block + 390px offset = viewport width), it starts at x=0 and ends exactly at the viewport edge, so nothing overflows the viewport; no overflow containment was added. The drawer-top guarantee (top:64px desktop / 86px mobile), the page content push (main, category-bar), the open/close animation, and the mobile overlay behaviour are all untouched; the header stays position:relative (not fixed) as designed. **Not verified live:** the parent must browser-check in Maria's Chrome (reduced-motion ON) that the profile pill stays at x~1745–1795, the audio title is full ("FUNK POWER (Ultra Slowed)"), the search is uncompressed, the drawer still starts below the header, the page content still pushes, and no horizontal scrollbar appears.

- **Profile drawer: push via main/category-bar margins like the sidebar; header untouched (2026-12-04; site-shell.css site-shell-36).** WHY THE WIDTH FIX FAILED: commit fd731af1 set the header `width:calc(100% + var(--duss-profile-drawer-width,390px))` when the drawer opens (base `width:100%`, `transition:width`). The rule WAS present in the served live CSS (curl-verified), yet in Maria's Chrome after a hard refresh the header content STILL squeezed (pill x~1758–1796 → x~1380–1420, audio title truncated to "FUNK POWE", search compressed) — and Maria herself confirmed "এখনো সমাধান হয়নি". The exact losing mechanism was NOT proven (the width rule is in the served bytes; it either lost the cascade to another header width rule or the containing-block computation did not produce 1920px in the live browser). Two header-compensation attempts have now failed (3d5dda94 margin — only fixed the border box; fd731af1 width — present but ineffective), so no further header width/margin compensation will be tried. NEW APPROACH — copy the working code: the sidebar leaves the header untouched because it pushes ONLY via main/category-bar margins and never uses body padding (site-shell.css:92 zeroes body padding-left:0 for the sidebar). The profile drawer now does the same: the 2f66999f override block (body padding-right:390px + main/category-bar margins zeroed) is DELETED, so the existing @media(min-width:761px) block above takes effect — body padding-right:0, `main{margin-right:390px}`, `main#home{width:calc(100% - 390px)}`, `.category-bar{margin-right:390px}`, with both-open margins (sidebar 240px left + profile 390px right = 630px). The header is a child of body, not of main, so it is naturally full width with NO compensation — the fd731af1 header width rules (base `width:100%` + `transition:width`, open `width:calc(100% + 390px)`) are REMOVED. The drawer-top guarantee (`top:64px` desktop / `86px` mobile) is kept. theme.css:617 still sets `body.profile-drawer-open{padding-right:390px}` but the site-shell.css:92 rule (specificity 0,2,2, loads last) overrides it to 0 on desktop; mobile already has padding-right:0 (theme.css:639). Main/category-bar margin transitions stay at the existing 700ms base (same as the sidebar's). **Not verified live:** the parent must browser-check in Maria's Chrome (reduced-motion ON) that the profile pill stays at x~1745–1795, the audio title is full, the search is uncompressed, the drawer still starts below the header (y~64), the page content still pushes/squeezes (cards narrow), the open/close animation is unchanged, and no horizontal scrollbar appears.

- **Profile drawer close STILL felt like a separate panel (2026-12-04 22:16; Maria's call).** The header was fixed (5ff5258e), but the CLOSE still read as detached. ROOT CAUSE (proven from the live CSS, not guessed): the push had moved from body padding to main/category-bar margins, but main's margin/width transition was still 700ms in the BASE rule (site-shell.css:89) and the category-bar's margin transition 700ms (site-shell.css:84) — so on close the drawer slid out in 350ms (Patel) while the page kept expanding for another 350ms. Same mismatch as 8e882b3b, now on the main margins. FIX (site-shell.css site-shell-37): unify the close to Patel 350ms everywhere — base `html body main` margin-left/margin-right/width/max-width ALL 350ms cubic-bezier(.4,0,1,1); base category-bar margin-left/margin-right 350ms; sidebar base transform 700ms → 350ms cubic-bezier(.4,0,1,1) (visibility delay 700ms → 350ms) so the sidebar also closes Patel-fast. Open-state rules (new, in the @media block): when EITHER drawer is open, main/category-bar transition at 700ms cubic-bezier(.16,1,.3,1) — so opens stay 700ms. The sidebar close is now 350ms (was 700ms) — snappier, Patel-consistent; the sidebar open is unchanged (700ms). The profile drawer transform itself was already 350ms close / 700ms open (theme.css) and is untouched. NOTE: `html,body{overflow-x:clip}` (theme.css:690) means a transient horizontal overflow during any close is clipped, never a scrollbar. **Not verified live:** the parent must browser-check in Maria's Chrome (reduced-motion ON) over several open/close cycles that the profile drawer AND the main sidebar both close as ONE motion with the page (drawer + page finish together, no separate-panel feel, no trailing page shift), that opens are unchanged, and that the header is still untouched.

- **Drawer system REBUILT from scratch (2026-12-04 22:31; Maria's call: "আগের সব স্টাইল ডিলিট করে নতুন করে সাজাও... কোথাও contradictory আছে").** The 0f8f5f09 close-sync fix did NOT work in Maria's Chrome — the close still felt like a separate panel. CONTRADICTIONS FOUND by audit (not guessed): (1) theme.css `body.profile-drawer-open{padding-right:390px}` said the page pushes via body padding; site-shell.css said `padding-right:0` — the header fix depended on the override winning. (2) theme.css `body.profile-drawer-open .category-bar{right:390px}` said the bar moves via `right`; site-shell.css said `right:auto` + margin. (3) theme.css had TWO `.profile-drawer.is-open` transition rules (opacity 520ms vs 700ms) — the later one won, but the code contradicted itself. (4) site-shell.css had `width:calc()` push rules for main that fought the base `width:100%` — and main's width was SHARED with the sidebar, so its transition could not be 350ms (profile close) and 700ms (sidebar close) at once; that shared-width timing conflict is why the close kept feeling detached. (5) Dead rules for elements that do not exist in the HTML (`.site-shell-profile-drawer`, `.drm-drawer`) and a dead `width:auto` rule that the calc rules overrode. REBUILD (theme.css ducs-shell-36, site-shell.css site-shell-38): DELETED theme.css body padding-right:390px rule, category-bar right:390px rule, and the duplicate drawer-transition block (opacity 520/700). DELETED site-shell.css width:calc() push rules. NEW MECHANISM — one pattern for BOTH drawers, single source of truth in the "Drawer System" block at the end of site-shell.css: drawers slide via transform only (sidebar left 240px, profile right 390px; open 700ms cubic-bezier(.16,1,.3,1), close 350ms cubic-bezier(.4,0,1,1), Patel); page pushes via main + category-bar MARGINS ONLY — main width is now `auto` in EVERY state (base `width:100%` → `auto`), so width never changes and needs no transition, which removes the shared-width timing conflict entirely; margins transition 700ms open / 350ms close with the same easings as the drawers, so drawer + page read as ONE motion. No body padding, no width calc, no header compensation. The sidebar transform (350ms base / 700ms open, site-shell.css:169-170) was already Patel-consistent and is untouched. The drawer is flat (no shadow/border, `var(--paper)` background) so it reads as part of the page, not a panel. **Not verified live:** the parent must browser-check in Maria's Chrome (reduced-motion ON) over several open/close cycles of BOTH drawers that each close reads as ONE motion with the page, opens are unchanged, the header is still untouched, and no horizontal scrollbar appears.

- **Main menu (sidebar) rebuilt the same way (2026-12-04 22:41; Maria's call: "হোমপেজ-এর মেইন মেনুটাও এভাবে ভেঙে নতুন করে সাজাও... এটাও ক্লোজ হওয়ার সময় ঝামেলা করছে").** CONTRADICTIONS FOUND by audit: (1) THE CLOSE BUG — the old sidebar transition (site-shell.css:169-170) omitted `opacity`, so on close opacity snapped 0 instantly and the sidebar VANISHED instead of sliding out with the page, while the page expanded separately — that was the close trouble. theme.css:334 defined an opacity fade (350ms) but site-shell.css:169 overrode the transition without opacity (higher specificity 0,2,2, loads last). (2) theme.css `body.sidebar-open{padding-left:240px}` (two places: line 160 and a media-query duplicate at 252) said the page pushes via body padding; site-shell.css said `padding-left:0` — the header depended on the override winning. (3) theme.css `body.sidebar-open .category-bar{left:240px}` said the bar moves via `left`; site-shell.css said `left:auto` + margin. (4) Sidebar transform was `-105%` in two places (theme.css:137, site-shell.css `.site-shell-sidebar`) vs `-110%` in theme.css:334. (5) `site-shell.js ensureSidebar()` creates a fallback `.site-shell-sidebar yt-sidebar` element ONLY when no `.yt-sidebar` exists — on the homepage the HTML `#ytSidebar` exists, so the fallback is dead there, but its `-105%` still contradicted the `-110%`. REBUILD (theme.css ducs-shell-37, site-shell.css site-shell-39): DELETED both body padding-left:240px rules, the category-bar left:240px rule, and the old sidebar transition @media block (opacity omitted). UNIFIED transform to `-110%` everywhere (theme.css:137, site-shell.css `.site-shell-sidebar`). ADDED the sidebar's definitive slide definition to the "Drawer System" block in site-shell.css (same pattern as the profile drawer): transform + opacity + visibility together, open 700ms cubic-bezier(.16,1,.3,1), close 350ms cubic-bezier(.4,0,1,1), Patel — so the sidebar now fades AND slides out with the page as ONE motion. The mobile sidebar is untouched (uses `mobile-open` + `mobileUniversalDrawerEnter` animation, theme.css). **Not verified live:** the parent must browser-check in Maria's Chrome (reduced-motion ON) over several open/close cycles of BOTH drawers that each opens AND closes as ONE motion with the page (drawer + page finish together, no vanish, no separate-panel feel, no trailing page shift), the header is still untouched, and no horizontal scrollbar appears.

- **Profile icon to the corner + cards centred (2026-12-04 22:57; Maria's call).** (1) Profile icon: measured in her Chrome — the pill's right edge was x≈1796, 124px from the 1920px viewport edge; the Upload "+" was to its right (right edge x≈1824, 96px from the edge). Cause: `.account-controls` was `position:absolute; right:clamp(24px,5vw,84px)` (=84px at 1920px) AND the pill was the LEFT child (Upload "+" right of it). Fix (site-shell.css site-shell-40, desktop >1100px only): `right:0` (flush to the corner) + flex `order` so the pill is the rightmost child (Upload "+" order:1, pill order:2). The pill now sits at the screen's right edge. (2) Cards asymmetric: measured left gap 24px, right gap 76px (52px difference). Cause (verified by two browser measurements + CSS): the `.cards` container fills main's content width, but the poster-ratio cards (252px, capped by max-height 380px × aspect ratio) are NARROWER than their 1fr grid columns (~297px) and were left-aligned, so ~45px of empty space sat to the right of the last card in its column. Fix (theme.css ducs-shell-38): `.cards{justify-items:center}` — each card is now centred in its column, so the left/right gaps are symmetric (poster-ratio sizes unchanged). **Not verified live:** the parent must browser-check in Maria's Chrome that the pill is at the right corner and the first/last card gaps are equal.
- **Header upload button = Maria's exact green cloud-upload SVG; profile icon 48px from edge, upload 20px left (2026-12-04 23:34; Maria's call + her own SVG code).** `#quickUploadButton` (index.html + movies.html) no longer shows the "＋" text — it now contains Maria's exact SVG verbatim (cloud outline + up arrow, stroke #00C878, stroke-width 3, viewBox 0 0 64 64, width/height 24). DO NOT modify her SVG (no stroke-width/size changes — she explicitly rejected a stroke-width 4 / 26px variant). `.nav-upload` is now `display:inline-flex;align-items:center;justify-content:center` (theme.css) so the SVG centres in the button. Positioning (desktop >1100px): `.account-controls` `right:0` → `right:48px` (site-shell.css) so the profile pill's right edge sits 48px from the header's right edge; gap 10px → 20px (theme.css) AND the dark home-page override `gap:4px!important` → `gap:20px!important` (site-shell.css:540) — that override beat the base gap on the homepage in dark mode, so both must change. theme.css ducs-shell-39, site-shell.css site-shell-41.
- **Upload icon glow — ALWAYS-ON was WRONG (2026-12-04 23:40; superseded same night).** The first glow was an always-on green `filter:drop-shadow(0 0 6px rgba(0,200,120,.8))` on `.nav-upload` (theme.css ducs-shell-40). Maria corrected it: the glow must be HOVER-ONLY, never always-on. The always-on green filter is REMOVED (theme.css ducs-shell-41 has no filter on `.nav-upload`).
- **Upload icon hover glow — CANCELLED by Maria (2026-12-04 23:52; commit 60b000a superseded).** Maria changed her mind: NO glow at all on the upload icon. The search-button-copy hover glow (box-shadow halo + SVG drop-shadow, site-shell-42) is REMOVED.
- **Theme pill (dark/light switch) moved to bottom-left (2026-12-05; Maria's call: "ডান পাশ থেকে বাম পাশে নিয়ে যাও").** `.drm-theme-switch` was `left:auto;right:12px` (bottom-right, site-shell-43); now `left:12px!important;right:auto!important` (site-shell-44). The live-only theme-mode.css base is already `position:fixed;left:12px;right:auto;bottom:9px` (44px wide, 78px tall; mobile 70px) — the site-shell rule only makes the left position explicit. NOTE: it was bottom-right because at bottom-left it covered the footer brand ("DRM–") — the homepage footer is deleted so it is clear there, but movies.html still has `<footer id="about">` with the brand, so the pill may cover it when scrolled to the very bottom there (the 64px `footer#about` padding-bottom is shorter than the 78px pill). Verify both pages after the move.
- **Upload button tooltip — "Upload Now", plain black text (2026-12-04 23:52; Maria's call: "glow বাতিল করো... tooltip অ্যাড করো... 'Upload Now' sadharon kalo text").** CSS-only `::after` tooltip on `#quickUploadButton` (site-shell.css): `content:"Upload Now"`, appears below the icon (`top:calc(100% + 8px)`, centred), plain white bubble (`background:#fff`) with plain black text (`color:#000`, 12px), `opacity:0` → `1` on `:hover` / `:focus-visible`, `pointer-events:none`, `z-index:50`. No `title` attribute (that would show the browser's own tooltip too). The link keeps `position:relative` so the tooltip anchors to it. site-shell.css site-shell-43.
- **Light mode DELETED completely (2026-12-05 01:31; Maria's call: "পুরোনো লাইট মোড একদম ডিলিট করে দাও আগে... শুধু কালার চেঞ্জ হবে").** The old light theme is gone: theme-mode.css went from 660 lines (285 `data-theme="light"` selectors) to 37 lines — the `:root[data-theme="light"]` variable block + all `html[data-theme="light"]` / `:root[data-theme="light"]` rules removed via a brace-matching script (146 rules from theme-mode.css, 14 from site-shell.css; orphaned light comments removed too). theme-mode.css now holds only `:root[data-theme="dark"]{color-scheme:dark}` + the floating theme-switch (pill) styles; site-shell.css keeps only dark/unthemed rules. The base theme is dark (theme.css:5 `:root{color-scheme:dark}`), so with no light rules, light mode now renders as DARK (not broken) until a new light mode is built. theme-mode.js (drm-theme-06) untouched — the toggle still works but light currently looks like dark. **Browser verification in Maria's Chrome 2026-12-05 01:36–01:37 +06: ALL 4 PASS** — dark mode intact (header, audio player, upload icon, profile pill, 6-across cards, section headings all normal), pill still bottom-left, switching to light keeps the page dark-looking (old pale light theme GONE), switching back to dark normal. The NEW light mode will be a COLOR-ONLY change (same layout/structure, new colors) — colors still to be decided by Maria. theme-mode.css drm-theme-17, site-shell.css site-shell-45.
- **New light mode — #E0E0E0 grey (2026-12-05 01:45; Maria's call; commit 991bd550).** Maria's anchor color: **#E0E0E0** (light grey); she said "তুমি মিলিয়ে নাও" (match the rest yourself). COLOR-ONLY rebuild: same layout/structure as the old light theme, just new colors. Method: restored the light rules from the pre-deletion files, then desaturated every blue-grey neutral in LIGHT rules only to a neutral grey of the SAME lightness (HSL saturation → 0, lightness kept; `#e6edf3` → `#E0E0E0` exactly). Vivid semantic/brand colors kept: success greens, error reds, info blue, purples, gold, brand rose-red #FF1717/#FF1742; rgba() and #ffffff unchanged; dark/unthemed rules untouched (verified: stripping hex colors makes old and new files byte-identical, same line counts). Note: #0F172A (dark slate, brand gradient) has HSL saturation 47% — inflated by its very low lightness — so it was force-desaturated to #1c1c1c like the other slate text colors. Result: theme-mode.css 660 lines, 285 light selectors, `--ducs-bg-canvas` = #E0E0E0, light body background #E0E0E0; site-shell.css light rules restored (14 selectors), brand slate gradient now neutral greys (#787878/#444444/#1c1c1c/#585858). theme-mode.css drm-theme-18, site-shell.css site-shell-46. **Browser verification in Maria's Chrome 2026-12-05 01:54 +06: ALL 3 PASS** — dark mode intact, pill bottom-left; new light mode renders as neutral light grey consistent with #E0E0E0 (grey, not blue-tinted/white/dark), header/cards light, text dark and readable, brand + "Released" keep rose-red accent, cards 6 across, old pale blue-grey theme GONE; switching back to dark normal. Note: while scrolled down in light mode, some lower "Latest Released" cards momentarily showed as blank grey space (likely lazy-loading, not a theme fault) — top rows and "Top Rated" rendered fully.
- **Category strip: NO separate background in either mode (2026-12-05 02:05; Maria's call + screenshot, red box around the All/Movies strip: "এখানে কোনো আলাদা ব্যাকগ্রাউন্ড থাকবে না, দুই মোডেই").** The All/Movies strip (`.category-bar`) had its own background band (light mode: `background:#E0E0E0!important` in theme-mode.css; dark: `var(--ducs-shell-category-bg, #0f0f0f)` in theme.css) plus a light-mode box-shadow, so it stood out from the page. Fix (site-shell.css, loads last): `html body .category-bar.category-bar{background:transparent!important;box-shadow:none!important;}` — specificity (0,2,2) beats the light rule (0,2,1); the strip now blends with the page background in dark AND light. The 1px border-bottom divider is kept (she asked about the background only). The chips themselves (All/Movies tabs) keep their own backgrounds — only the strip's band is gone. site-shell.css site-shell-47. **Browser verification in Maria's Chrome 2026-12-05 02:08–02:09 +06: DARK PASS (strip blends, no band), LIGHT FAIL (strip still a distinct white band), return-to-dark PASS.** Re-checked 02:16–02:17 on the #f8fafc background: strip still a separate pale blue-grey band with a soft shadow along its bottom edge in light mode. The transparent rule did NOT take effect on the strip in light mode — a diagnostic was run to find which element/rule makes it white; Maria's #E8E8E8 sweep (next entry) is the next attempt to resolve it.
- **Light background color changed #E0E0E0 → #f8fafc (2026-12-05 02:11; Maria's call: "ব্যাকগ্রাউন্ড কালার আগে যেই hex কোড দিলাম সেটর পরিবর্তে এটা হবে #f8fafc").** Maria replaced her anchor color: the light theme's paper/background is now #f8fafc (very light grey, near-white) instead of #E0E0E0. All 30 occurrences of #E0E0E0 in theme-mode.css light rules replaced with #f8fafc (25 uppercase + 5 lowercase; 0 left): `--ducs-bg-canvas`, `--paper`, `--ducs-shell-category-bg`, `--ducs-shell-header-bg`, `--ducs-shell-sidebar-bg`, `--ducs-home-page-bg`, light body background, etc. (now 57× #f8fafc total, incl. pre-existing). The desaturated neutral-grey surfaces/text and the rose-red accent are unchanged; only the paper/background anchor changed. Note: with the background now near-white, a white category strip would blend in — but the strip's transparent rule stays (Maria still wants no separate background). theme-mode.css drm-theme-19, site-shell.css site-shell-48 (comment only — the strip rule itself unchanged). **Browser verification in Maria's Chrome 2026-12-05 02:16–02:17 +06: background (a) PASS (new very light near-white, clearly lighter than #E0E0E0), (c) PASS (text readable, red accent, cards 6 across), dark mode PASS after toggling; strip (b) FAIL (still a separate pale blue-grey band with a soft shadow in light mode).** Note: the page loaded in LIGHT mode by default for that check because the browser's localStorage had light saved from the previous check — expected, not a bug. **Superseded within minutes by the #E8E8E8 sweep (next entry) — #f8fafc is gone from light rules.**
- **Light mode: ALL white / near-white → #E8E8E8 (2026-12-05 02:17; Maria's call: "লাইট মোড-এ যত জায়গায় সাদা বা সাদার কাছাকাছি কালার আছে সবগুলোরে #E8E8E8 এটা রিপ্লেস করে দাও। শুধু এইটুকু করো।").** Sweep of LIGHT rules only: every hex color with HSL lightness ≥ 92% replaced with #E8E8E8 (covers #ffffff, #f8fafc, #f7f7f7, #f2f2f2, #ededed, #f1f5f9, etc.; leaves #e6e6e6 (L~90%) and darker greys alone); rgba(255,255,255,α) → rgba(232,232,232,α) with alpha kept. Result: theme-mode.css 51 light rules changed, 103× #E8E8E8 (all in light rules), 0× #f8fafc / #ffffff left in light rules, body background #E8E8E8; site-shell.css 1 light rule changed (audio playlist panel rgba(255,255,255,.98) → rgba(232,232,232,.98)). Dark rules untouched (0× #E8E8E8 in dark); semantic colors and #353535 text unchanged; rose-red kept. This also replaces the #f8fafc background from the previous change, so the light background is now #E8E8E8. theme-mode.css drm-theme-20, site-shell.css site-shell-49. **Browser verification in Maria's Chrome still PENDING.**

## 14. Naming law

| Prefix / pattern | Meaning | Example |
|---|---|---|
| `.su-` | Signup page only | `.su-close`, `.su-container`, `.su-footnote-link` |
| `.drm-` | Shared DRM component | `.drm-name`, `.drm-main`, `.drm-accent`, `.drm-theme-switch` |
| `#su…` / `#signup…` | Signup page element IDs | `#suRegEmail`, `#signupDialog`, `#signupBrandName` |
| `ducs-` / `dufs-` / `dumc-` / `dume-` / `duss-` / `dups-` | Version tags: CSS / JS / Upload Studio / motion / sizing / positioning | `styles.css?v=ducs-home-20`, `app.js?v=dufs-15` |
| `su-NN` | Signup CSS/JS version | `signup.css?v=su-28`, `signup.js?v=su-15` |

**Rules:** a shared component gets ONE definition in ONE shared file (never copied per page). A page-specific style gets a page prefix (`.su-`). A name must tell a future reader where the code lives.

---

## 15. How to add a new section or page

1. Add the section to this map FIRST (page → section → file + lines).
2. Add a `SECTION:` banner in the code at the start of the section.
3. If it is a shared component, define it once in `site-shell.css` (CSS) or as a
   shared JS function — never copy it per page.
4. If it is page-specific, prefix it (`.su-` for signup, etc.).
5. Bump the version query (`?v=…`) on every changed CSS/JS file in every HTML
   file that references it.
6. Push as ONE batch (one approval), then verify live in a browser (fresh load,
   settled state, both themes) before reporting done.
7. Append the decision to section 13 if it changes how a past fix works.

---

*Map version: all 7 pages + all page JS/CSS (2026-12-03).*
*182 SECTION banners total (59 pilot + 92 pages + 31 brought-in files).*
*The 5 former live-only files are now in the repo, verified byte-identical to live before bannering.*
