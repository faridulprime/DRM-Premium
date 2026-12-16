# Homepage Login (Soft Capsule)

The header login form. Middleware injects `homepage-login.html` at
`<!--DRM-HOMEPAGE-LOGIN-->` (homepage header via `header/header.html`,
and the guest public-profile header). Styled only by
`homepage-login.css` + `login-feedback.css`, driven by
`homepage-login.js` + `login-feedback.js`. Some other pages load the
CSS for shared field styling; the form itself only appears where the
placeholder is.

- Design: Soft Capsule; fields and button are **38px** high, desktop
  and mobile. Placeholder: **Email/Username** — either works,
  case-insensitively.
- Failure feedback is inside the button only: red ✕ **Wrong** (green
  ✓ **Done** on success, spinner while checking). It must **never**
  reveal whether the email/username or the password was wrong — that
  enables account enumeration.
- Both fields empty: ✕ Wrong first, then after ~1.4s go to `/signup`
  (typing cancels). One field empty, or an unknown typed email, stays
  on the page.
