# Homepage

The `/` page. Read the root README first — most homepage surfaces are
components injected from their own folders.

## Files
- `homepage.html` — page markup plus the middleware placeholders
  (`<!--DRM-HEADER-->`, `<!--DRM-HEADER-CSS-->`, `<!--DRM-SIDEBAR-->`,
  `<!--DRM-NOTIFICATIONS-->`, `<!--DRM-CONTENT-CARD-->`,
  `<!--DRM-CONTENT-DETAIL-->`, `<!--DRM-CAST-->`,
  `<!--DRM-ONLINE-PEOPLE-->`, `<!--DRM-TOAST-POPUP-->`,
  `<!--DRM-PROFILE-MENU-->`) and the Chats panel / message dock markup. Never delete a
  placeholder or paste fragment markup in its place.
  **Before pushing, verify this file is non-empty** — a truncated
  homepage once blanked the site.
- `homepage.css` — homepage-only CSS. Component CSS lives in each
  component's folder; do not style components from here.
- `homepage.js` — homepage logic: render/sections/filters, header
  click wiring, Chats panel + dock logic,
  presence heartbeat (10s). Classic script sharing scope with the
  component scripts loaded around it — load order matters.
- `folders/service.js` — movie-library API client and taxonomy loader.
- `folders/navigation.js` — folder/category navigation, filtering and home folder sections.
- `folders/taxonomy.json` — feature-owned movie folder taxonomy.

Content comes only from the real `/api/videos` — there are no demo
cards or fake trailers. Search matching is in `search/`; cards in
`content-card/`; the detail window in `content-detail/`; chat CSS in
`messages/`; the profile menu (markup/CSS/logic) in `profile/profile-menu.*` —
this page only carries its placeholder and calls
`window.DRMProfileMenu`.

- Category filter (`#categoryFilter`) is the shared dropdown component (`/dropdown/`, design 02 Apple Frosted); options rebuild from real categories with slug values, `?category=` deep-link kept. No native `<select>`.
