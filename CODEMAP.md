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
4. **Before editing CSS**, read section 5 ("Who wins") — the file you expect to
   control a style is often NOT the file that wins live.
5. **Before changing a past fix**, read section 8 (Decision Log) — it records
   WHY each fix exists.
6. **After editing a CSS/JS file**, bump its version query (`?v=…`) in every HTML
   file that references it, or the live site will keep serving the cached copy.
7. **Verify live in a browser** (fresh load, settled state) before calling
   anything done. A commit alone is not a fix.

---

## 2. Pages (all HTML files)

| Page | File | Lines | URL | What it is |
|---|---|---|---|---|
| Homepage | `index.html` | 180 | `/` | Main site: cards, player, detail popup, register dialog |
| Movies | `movies.html` | 171 | `/movies` | Same layout as homepage, movies listing |
| Signup | `signup.html` | 160 | `/signup` | Sliding login/register card in a popup dialog |
| Admin | `admin.html` | 167 | `/admin` | Admin login + management panel |
| Upload Studio | `upload-studio.html` | 107 | `/upload-studio.html` | Create/manage posts, Release Date picker |
| Live Users | `live-users.html` | 100 | `/live-users.html` | Live users view |
| Profile | `profile.html` | 70 | `/profile.html` | User profile page |

**Live-only files (NOT in this repo — fetch them live when needed):**
`theme-mode.css`, `theme-mode.js`, and everything under `/assets/`
(`folder-system.*`, `home.*`, `scrollbar.*`, `list-manager.*`, `motion.*`,
`sizing/*`, `positioning/*`, `colors/*`).
The repo working copy is a PARTIAL snapshot; those files exist only on the live site.

---

## 3. Homepage — `index.html` (180 lines)

| Section | Lines | Notes |
|---|---|---|
| Head: fonts + theme bootstrap | 1–12 | Inline script (line 12) reads the saved theme before first paint |
| Stylesheets (load order) | 13–27 | See section 5 for the order and who wins |
| Visual Editor toggle + panel | 31–32 | Hidden site-builder editor (`#visualEditorPanel`) |
| **Header** — `.topbar` | 34–45 | Menu trigger, **brand** (34), search, header login form (36–41), account controls |
| Header brand (title + icon) | 34 | Icon = Heart Circle (pink→red gradient, white heart). Title = `DRM– Premium. </>` (text only). See section 8. |
| Profile complete bar | 49–50 | Welcome bar shown after profile setup |
| Sidebar | 56–66 | `.yt-sidebar` + backdrop |
| Profile drawer | 73–89 | Account menu drawer |
| **Tabs** — category bar | 96 | `.category-bar` / `#categoryTabs` (All, Movies, …). Note: "Movies" appears twice in the nav (known, unfixed). |
| Main | 98–124 | `#home` |
| Hero | 100–110 | **HIDDEN** — `theme.css:162 .hero{display:none!important}`. Do not "fix" the hero glow; there is no visible hero. |
| **Content** — browse / cards | 113–117 | `#browse`, `#videoRows` (cards are rendered by `app.js`), Load more, empty state |
| Reference / Articles / Books | 118–121 | Placeholder sections (empty) |
| Admin dashboard section | 122–124 | `#admin` — stats + activity (admin/owner only) |
| Register dialog (in-page) | 125–139 | `#registerDialog` — the OLD register form. Its footnote still uses an `<a>` (see section 8). |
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

**Homepage CSS — which file owns what (see also section 5):**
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
| Close button | 76 | `<span class="su-close" id="suClose">×</span>` — plain span, NOT a `<button>`. See section 8. |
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

## 5. Who wins (CSS load order — read this before editing any style)

Stylesheets load in this order (later = wins at equal specificity):

`styles.css` → `theme.css` → `/assets/…` → `theme-mode.css` → **`site-shell.css`** (loads LAST)

**Proven rules (each cost hours to learn):**
- **The card grid lives in `theme.css`, NOT `styles.css`.** A grid change in `styles.css` does nothing. (`theme.css:184` = 6 columns desktop.)
- **The header brand lives in `site-shell.css`, NOT `theme.css`.** `site-shell.css` loads last AND has higher-specificity brand rules. Brand text overrides must live in `site-shell.css` with specificity **0,0,7,4** or higher, plus a version bump.
- **Plain class rules on `<button>` often do NOT render live** on this site (cause never proven). The working fix pattern is: high-specificity selector (`html[data-theme="dark"] body…` or `html body.home-page…`) + `!important` on the key properties. Used for the admin login button, download buttons, trailer play button, signup buttons, pill buttons, and the brand text.
- **The `background` shorthand RESETS `background-clip` to `border-box`.** A gradient-text override that sets only `background: linear-gradient(…)` paints a SOLID RECTANGLE while `color:transparent` hides the glyphs. Overrides must use `background-image` AND re-assert `-webkit-background-clip:text;background-clip:text;color:transparent`.
- **A `filter:drop-shadow()` on hover can make text fade** on this site. Use `text-shadow` for hover depth, and force `-webkit-text-fill-color` (not just `color`) to hold a glyph's colour on hover.
- **`<a>` / `<button>` footnote links fade to pale/white on hover even with NO hover rule.** A plain `<span>` (with `role="link"`, `tabindex="0"`, delegated click + Enter/Space handlers) is the fix that works. The in-page register dialog still uses an `<a>` footnote — it has the same bug.

**Current live versions (2026-12-03):**
`app.js dufs-15`, `styles.css ducs-home-20`, `theme.css ducs-shell-30`,
`site-shell.css site-shell-19`, `site-shell.js site-shell-06`,
`signup.css su-28`, `signup.js su-15`, `upload-studio.js dufs-05`, `upload-studio.css dumc-05`, `admin.css ducs-admin-03`.

---

## 6. Shared components (one definition, used everywhere)

| Component | Lives in | Used on | Notes |
|---|---|---|---|
| Site title (`.drm-name`) | `site-shell.css` (~672) | Footer (all pages), signup heading, admin, live-users, upload-studio, profile, suspension, register eyebrow | `.drm-main` = silver gradient (dark-slate in light mode); `.drm-accent` = rose-red gradient `#FF1717 → #FF1742`. **Text only — NO icon** except in the header. Sizes differ per place; style is the same. |
| Header brand (icon + title) | `theme.css` (icon, ~486) + `site-shell.css` (text) + `app.js:132` (JS rewrite) | Header on all pages | Icon = Heart Circle, 3D floating depth (pink `#FF4D8D → #E01135`, white heart, deep red-tinted shadow, hover lift −2px). Title = `DRM– Premium. </>` (Manrope 800). **NO glow anywhere** — hover only deepens a dark drop-shadow (light depth). |
| Theme toggle pill | `theme-mode.js` + `theme-mode.css` (LIVE-ONLY) | All pages, fixed bottom-**right** | Moved to the right (site-shell.css override, ~687) because it covered the footer brand at bottom-left. Do NOT move it back to the left. |
| Demo movies | `demo-movies.json` (1.44 MB) | Homepage + `/movies` | 20 INVENTED example movies (nothing copied). Loaded by `app.js loadDemoMovies()`. Deleting the file removes the cards. Full-res poster masters are local only (`demo-posters/`, NOT pushed — the JSON embeds 640×960 WebP data URIs). |

---

## 7. API — `functions/api/[[path]].js` (572 lines)

| Area | Lines | Routes |
|---|---|---|
| Presence | 107 | `POST /api/presence` |
| Auth — register | 115, 136 | `POST /api/auth/register-otp`, `POST /api/auth/register-verify` (specific errors: "This email is already registered." / "This username is not available." — email checked first) |
| Auth — status/owner | 156, 157, 171 | `GET /api/auth/status`, `POST /api/auth/owner-otp`, `POST /api/auth/setup` |
| Auth — session | 195, 206–208 | `POST /api/auth/login` (→ homepage on success), `GET /api/auth/access-state`, `GET /api/auth/me`, `POST /api/auth/logout` |
| Public data | 278, 280 | `GET /api/videos`, `GET /api/settings` |
| Analytics | 281 | `POST /api/analytics/event` |
| Admin | 328, 537–558 | `/api/admin/dumc`, `/api/admin/users/:id/avatar`, `/api/admin/active-users`, `/api/admin/presence`, `/api/admin/analytics`, `/api/admin/videos` (GET/POST/PUT — PUT touches `release_date` only when the key is present) |

**Database:** Cloudflare D1 `drmdatabase`. `videos` table has a `release_date` column (migration `0011_release_date.sql`). Migrations are NOT automatic (`migrations/manifest.json`: `"automatic": false`).

---

## 8. Decision Log (why things are the way they are)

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
- **Section banners added (2026-12-03).** 59 `SECTION:` / `----` banners now mark every major section in `index.html`, `signup.html`, `app.js`, `signup.js`, `styles.css`, `site-shell.css`, `theme.css`. `signup.css` already had section comments. Search for a banner to find a section — it survives line-number drift.

---

## 9. Naming law

| Prefix / pattern | Meaning | Example |
|---|---|---|
| `.su-` | Signup page only | `.su-close`, `.su-container`, `.su-footnote-link` |
| `.drm-` | Shared DRM component | `.drm-name`, `.drm-main`, `.drm-accent`, `.drm-theme-switch` |
| `#su…` / `#signup…` | Signup page element IDs | `#suRegEmail`, `#signupDialog`, `#signupBrandName` |
| `ducs-` / `dufs-` / `dumc-` / `dume-` / `duss-` / `dups-` | Version tags: CSS / JS / Upload Studio / motion / sizing / positioning | `styles.css?v=ducs-home-20`, `app.js?v=dufs-15` |
| `su-NN` | Signup CSS/JS version | `signup.css?v=su-28`, `signup.js?v=su-15` |

**Rules:** a shared component gets ONE definition in ONE shared file (never copied per page). A page-specific style gets a page prefix (`.su-`). A name must tell a future reader where the code lives.

---

## 10. How to add a new section or page

1. Add the section to this map FIRST (page → section → file + lines).
2. Add a `SECTION:` banner in the code at the start of the section.
3. If it is a shared component, define it once in `site-shell.css` (CSS) or as a
   shared JS function — never copy it per page.
4. If it is page-specific, prefix it (`.su-` for signup, etc.).
5. Bump the version query (`?v=…`) on every changed CSS/JS file in every HTML
   file that references it.
6. Push as ONE batch (one approval), then verify live in a browser (fresh load,
   settled state, both themes) before reporting done.
7. Append the decision to section 8 if it changes how a past fix works.

---

*Map version: pilot — homepage + signup (2026-12-03, banners added).*
*Next: extend to movies, admin, upload-studio, live-users, profile the same way.*
