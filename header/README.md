# Header / হেডার

The homepage header lives here. One component = this folder only.

## Files
- `header.html` — the whole header markup (menu button, logo, and the
  `<!--DRM-SEARCH-->`, `<!--DRM-AUDIO-PLAYER-->` and
  `<!--DRM-HOMEPAGE-LOGIN-->` slots, plus account controls:
  Owner badge / Upload / Messenger / Notification / Profile).
  `homepage/homepage.html` and `upload/Desktop-Upload/desktop-upload.html` contain only the
  `<!--DRM-HEADER-->` placeholder; middleware injects this markup.
- `header.css` — all header CSS. No other folder may style the header
  (the upload page hiding homepage-only parts is the one exception).
  Middleware inlines the critical part at `<!--DRM-HEADER-CSS-->` for
  first paint; the full file also loads as a late link.
- `header.js` — signed-in state restore in `<head>` and role badge /
  avatar after the header. Pages load it in both places.

## What still lives elsewhere
- Header click wiring (menu toggle, Messenger/notification panels,
  profile menu, header login submit) is in `homepage/homepage.js`,
  wired to the sidebar/panels/drawer. Moving it risks init order.
- The upload page reuses this header; homepage-only parts (search,
  audio player, login form, role badge, Upload/Messenger/Notification
  icons) are hidden by `upload/Desktop-Upload/desktop-upload.css` + `upload/Mobile-Upload/mobile-upload.css`, leaving menu, logo and
  profile. Menu/profile clicks use upload's own wiring with the shared
  ids `menuToggle` / `profileMenuToggle`.
- Other pages deliberately do not use this header: messages, profile,
  public-profile and Poster Finder have minimal brand + back headers,
  and signup has its own topbar with its own wiring. Giving them this
  header would leave controls unwired (no homepage.js there).

## Rules
- Change header markup only in `header.html`; never paste it into a page.
- Never delete the `<!--DRM-HEADER-->` / `<!--DRM-HEADER-CSS-->`
  placeholders — middleware finds them to inject.
- Bump the `header.css?v=` / `header.js?v=` version in every page after
  editing (grep the old version).
- No overrides (root rule 7): no inline styles in `header.html`, no
  `!important` in `header.css`. `header.js` unhides
  the signed-in buttons (JS owns hidden state). Page-specific header
  designs (signup compact mobile bar, upload fixed/Apple Inset bar)
  are scoped by body class in those page folders and load after
  `header.css`; the /messages bar is `.msg-topbar` only, never
  `.topbar`. Html background is owned by `shared/site-shell.css`.

## Current design
- Brand title: design **17 Terminal Cursor** (title-examples-20) — text
  wordmark "DRM– Premium. </>", mono stack
  `ui-monospace,"SF Mono","Cascadia Code",Consolas,monospace`, weight 600,
  letter-spacing -.04em, header size **14.5px**, DRM– `#f5f6f7`,
  Premium/dot hacker green `#00e676`, `</>` `#65676b` .9em, cursor block .52em×.95em
  `#3fb68b` blinking `1.15s steps(1)` (off under Reduce motion /
  prefers-reduced-motion). `.brand-title-lg` = headline
  `clamp(25px,6.6vw,41px)`. Old SVG logo wordmark deleted from brand
  spots. The wordmark CSS itself lives in `brand/brand-title.css`
  (moved 2026-12-18; the public-profile/poster-finder copies were
  deleted) — every wordmark page loads that file, including this
  header's pages. Generic base (`*` box-sizing, `body` margin,
  `[hidden]`) lives in `shared/site-shell.css`, not here.
  (they do not load header.css).
- Profile avatar: exact **40×40px circle**, desktop and mobile,
  `object-fit:cover` centred. No photo = `assets/icons/default-avatar.svg`
  (there is no initial-letter fallback). Facebook-style 16px arrow badge
  at bottom-right (12px chevron in a `#3a3b3c` circle with a
  header-colour cutout ring).
- Account icons gap: **8px** on desktop; the mobile icon row
  (Upload/Messenger/Notifications) also uses 8px, right-aligned with a
  20px right edge. Mobile search–profile gap stays 12px.
- Messenger icon: exact filled 20×20 path; open/active state icon
  `#5aa7ff` on `#243a52`, `aria-expanded` synced with the Chats panel.
- Search icon: filled 16×16, same paths as the Chats search icon
  (styled by `search/search.css`).
- Upload button shows only to Admin/Moderator/Owner.
- 3A Scroll-Up Slim Glass Bar (2026-12-26, gallery uiux-errors-10b):
  52px frosted bar (`.slim-bar` at the end of `header.css`) that
  slides in on scroll up deep in the homepage and hides on scroll
  down / near the top; menu / search / bell shortcuts (bell mirrors
  the header bell's signed-in state and unread dot). Markup and
  wiring are homepage-only (`initSlimBar()` in `homepage/homepage.js`,
  like the rest of the header click wiring), so other header pages
  never render it.
