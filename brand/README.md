# Brand / ব্র্যান্ড

The site wordmark component: **#2 Hairline Wide** — "DRM– Premium. </>",
Segoe UI 700 letterspaced, Monogram D icon (1.35em, draw loop with
fade), wave letters 2px, Chrome Silver gradient with solid-white
fallback, `</>` at .62em, plus the `.brand-admin-suffix` pill
(Messages / Suspended). Letters are aria-hidden with an sr-only
full name. Favicon, `logo.svg`, OG image and apple-touch icon are
the same Monogram D (title-error picks 2027-01-01).

- `brand-title.css` — the only owner of `.brand-title` / `.bt-*` /
  `.brand-admin-suffix` rules. Moved here 2026-12-18 from
  `header/header.css`; the exact copies in
  `public-profile/public-profile.css` and
  `upload/poster-finder/poster-finder.css` and the suffix copy in
  `messages/messages.css` were deleted at the root.
- Every page showing the wordmark loads
  `/brand/brand-title.css?v=brand-8` before its page/header CSS:
  homepage, signup, messages, profile, public profile, upload,
  poster finder. Bump the version in all of them after editing.
- The wordmark markup itself stays inline where it appears (header
  fragment, page headers, headlines); only the CSS is one component.
  Page-scoped size tweaks load after this file in their page folder.
- `brand` is a reserved username (`functions/api/[[path]].js`) and a
  known segment in `functions/_middleware.js`, so `/brand` can never
  be a public profile.

- `og-image.png` / `apple-touch-icon.png` at repo root are stored
  base64-encoded (binary cannot be pushed with current tooling);
  `functions/_middleware.js` decodes them to real PNG at serve time,
  same as `sound-effect/*.ogg`.
