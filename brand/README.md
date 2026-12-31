# Brand / ব্র্যান্ড

The site wordmark component: **Aurora Gradient** (title-designs-20 #11) —
"DRM– Premium. </>", animated gradient `#00e676→#22d3ee→#a78bfa→#f472b6`,
PC font Cascadia Code 17px/600, mobile font Trebuchet MS 15.5px/800,
`</>` at .82em, plus the `.brand-admin-suffix` pill (Messages / Suspended).

- `brand-title.css` — the only owner of `.brand-title` / `.bt-*` /
  `.brand-admin-suffix` rules. Moved here 2026-12-18 from
  `header/header.css`; the exact copies in
  `public-profile/public-profile.css` and
  `upload/poster-finder/poster-finder.css` and the suffix copy in
  `messages/messages.css` were deleted at the root.
- Every page showing the wordmark loads
  `/brand/brand-title.css?v=brand-5` before its page/header CSS:
  homepage, signup, messages, profile, public profile, upload,
  poster finder. Bump the version in all of them after editing.
- The wordmark markup itself stays inline where it appears (header
  fragment, page headers, headlines); only the CSS is one component.
  Page-scoped size tweaks load after this file in their page folder.
- `brand` is a reserved username (`functions/api/[[path]].js`) and a
  known segment in `functions/_middleware.js`, so `/brand` can never
  be a public profile.
