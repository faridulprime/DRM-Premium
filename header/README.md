# Header / হেডার

The homepage header lives here. One component = this folder only.

## Files
- `header.html` — the whole header markup (menu button, logo, and the
  `<!--DRM-SEARCH-->`, `<!--DRM-AUDIO-PLAYER-->` slot, the guest flip button
  (Access/Get Started, design 05) and the
  `<!--DRM-AUTH-PANEL-->` slot (signup special panel), plus
  account controls:
  Owner badge / Upload / Messenger / Notification / Profile).
  `homepage/homepage.html` and `upload/Desktop-Upload/desktop-upload.html` contain only the
  `<!--DRM-HEADER-->` placeholder; middleware injects this markup.
- `header.css` — all header CSS. No other folder may style the header
  (the upload page hiding homepage-only parts is the one exception).
  Middleware inlines the critical part at `<!--DRM-HEADER-CSS-->` for
  first paint; the full file also loads as a late link.
- `header.js` — signed-in state restore in `<head>`, role badge /
  avatar after the header, and the guest flip button cycle
  (click opens `window.DRMOpenAuthPanel("signin")`, fallback
  `/signup`). Pages load it in both places.

## What still lives elsewhere
- Header click wiring (menu toggle, Messenger/notification panels,
  profile menu) is in `homepage/homepage.js`,
  wired to the sidebar/panels/drawer. Moving it risks init order.
- The upload page reuses this header; homepage-only parts (search,
  audio player, guest flip button, role badge, Upload/Messenger/Notification
  icons) are hidden by `upload/Desktop-Upload/desktop-upload.css` + `upload/Mobile-Upload/mobile-upload.css`, leaving menu, logo and
  profile. Menu/profile clicks use upload's own wiring with the shared
  ids `menuToggle` / `profileMenuToggle`.
- Other pages deliberately do not use this header: messages, profile,
  Poster Finder has a minimal brand + back header (public-profile
  uses this shared header),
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
- Brand title: **Hairline Wide** (#2) Segoe Light Spaced + Monogram D icon, icon draw + wave letters (no zoom), Chrome Silver effect 6; PC 15px, mobile 12.5px, `</>` .55em. `.brand-title-lg` = headline `clamp(22px,5.5vw,36px)`. Old Aurora/aperture deleted from brand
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
- 5B Slim-bar search (gallery site-big-errors-10): on mobile the
  slim bar's search button expands a real search input inside the
  bar itself (`.slim-bar.search-open` layout here: title + bell
  hidden, input takes the free space) and focuses it with
  `preventScroll`, so the page never jumps to the off-screen
  header input. Pill styles + query sync are owned by `search/`;
  desktop keeps scroll-to-top + header-input focus.
