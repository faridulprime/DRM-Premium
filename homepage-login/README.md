# Homepage Login (Soft Capsule)

The header login form. Middleware injects `homepage-login.html` at
`<!--DRM-HOMEPAGE-LOGIN-->` (homepage header via `header/header.html`,
and the guest public-profile header). Styled only by
`homepage-login.css` + `login-feedback.css`, driven by
`homepage-login.js` + `login-feedback.js`. Only pages where the form
appears load these files (homepage header, guest public-profile
header). Signup/messages/profile/upload stopped loading them
2026-12-18 — no form markup there (upload hides the injected form).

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
- 9A OTP Frosted Timer Pill (gallery `uiux-errors-10c`): reset resend shows the 30s countdown ring with the button
  disabled, then the green Resend code button, plus the
  `✓ Code valid · 10:00` chip counting down to expiry. One driver:
  `DRMUtils.otpTimer` in `shared/utils.js`; styling stays here.
