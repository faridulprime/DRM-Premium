# Homepage Login (Soft Capsule)

The header login form. Middleware injects `homepage-login.html` at
`<!--DRM-HOMEPAGE-LOGIN-->` (homepage header via `header/header.html`,
and the guest public-profile header). Styled only by
`homepage-login.css` + `login-feedback.css`, driven by
`homepage-login.js` + `login-feedback.js`. Only pages where the form
appears load these files (homepage header, guest public-profile
header). Signup/messages/profile/upload stopped loading them
2026-12-18 — no form markup there (upload hides the injected form).

- Guest header: flip button (design 05 Neon Terminal, owner pick
  2027-01-01) — whole-button neon flicker flip Access (red text,
  white pill) <-> Get Started (black text, green pill), then a blade
  sweep, then flip again; no reduced-motion gate. Mobile 33x102px,
  PC 36x110px. Click opens the login window: fields, Access button at
  the bottom, plain-text "Create A Account" (not a button) directly
  below it, then Forgot password. Signed-in header unchanged.
  Guest order: header -> audio -> search.
- Fields: Soft Capsule, **38px** high. Placeholder:
  **Email/Username** — either works, case-insensitively.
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
- Auth errors 2027-01-01: login window autofocus desktop only (8B),
  Tab trap inside, close returns focus to the flip button; reset is
  the same white/red design as signup reset (7A) with a Done button
  (no auto-close), caps pill on its password (2A), red ring on the
  wrong field (4A), timer pill white/red (6A).
