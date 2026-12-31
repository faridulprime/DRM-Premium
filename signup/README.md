# Signup

The `/signup` page and the single site-wide auth panel. The old
`homepage-login/` panel and the dead homepage register dialog were
deleted permanently 2027-01-01 (owner order): every guest header
flip button (Access/Get Started) now opens this special panel.
All signup CSS lives in this folder; no other folder may style it.

- `auth-panel.html` — the panel fragment (dialog + reset dialog),
  middleware-injected at `<!--DRM-AUTH-PANEL-->` into the shared
  header (homepage, public profile) and `/signup`. Logic
  `signup.js` (`window.DRMOpenAuthPanel(mode)`), styles
  `signup.css` + `mobile-signup.css`; pages showing the header
  load all four. Auto-open + signed-in note run only on `/signup`
  (`body.signup-page`).
- `signup.html/css/js` — the page. Desktop keeps the sliding
  login/register design. This page has its own topbar and its own
  drawer copy in the HTML (it loads `sidebar/desktop-sidebar/
  desktop-sidebar.css`); it does not use the shared `header/`.
- `mobile-signup.css/js` — mobile (≤760px) design **02 Horizontal Curtain**
  (gallery `mobile-auth-10`) with Code With Patel colours: white pane,
  `#eee` inputs, red `rgb(255,13,13)` button, red Telegram strip at the
  bottom (design 07 Split Backup/Stack). On Sign In/Sign Up switch,
  everything in the form curtain-slides left/right EXCEPT the main button
  and the bottom Telegram strip, which stay fixed (button label
  crossfades in place). Compact mobile header and
  landing in the same colours. Desktop is unchanged by these files.
- Username autofill is disabled (`autocomplete="off"`) because Chrome
  filled the username field with the email address — do not remove it.
- The page must not raise the phone keyboard automatically on entry.
- Login errors stay generic (never reveal whether email/username or
  password was wrong).
- Sign-in takes Email/Username in one field (`#suLoginIdentifier`,
  sent as `identifier`) with a Forgot password?
  ghost button beside Sign In (6A). It opens the reset dialog
  (`#suResetDialog`, gallery sheet/field/green-button values),
  prefilled with the identifier when it is an email; same
  reset-otp/reset-verify flow.
- 7A return-to: `/signup?returnTo=/<username>&intent=follow|message`
  (only a plain profile path is honoured) sends the user back to that
  profile after signup, login, or when already signed in, carrying
  the intent for the Message pulse there.

Mobile hunt 2026-12-17: landscape dialog scrolls instead of clipping; inactive form visibility hidden; inputs 16px.
- 9A OTP Frosted Timer Pill (gallery `uiux-errors-10c`): register
  and reset resend show the 30s countdown ring with the button
  disabled, then the green Resend code button, plus the
  `✓ Code valid · 10:00` chip counting down to expiry. One driver:
  `DRMUtils.otpTimer` in `shared/utils.js`; styling stays here.
- Auth errors 1A–10A (8B) 2027-01-01: no glow anywhere, grey circle
  close; caps pill on every password field; inactive form/panel
  `inert`; status space reserved + red ring/`aria-invalid` on the
  wrong field; mobile keyboard hides the Telegram strip
  (`.su-kb-open`); wrong OTP keeps its digits, timer pill white/red;
  reset is one white/red design everywhere with a
  Done button, never auto-close; social icon row
  deleted (boxicons gone from this page); small field labels +
  username hint + inline SVG eye (`aria-pressed` from the start).
- Switch-line fix 2027-01-01: field labels/hint (10A) made the mobile
  form taller than the area above the Telegram strip, burying the
  Already/Don't-have-account switch under the strip until a field tap
  hid the strip. Now the main button + switch are bottom-anchored in
  both modes (same button Y, switch right below it), spacing is
  compact, dialog 688px, and `.su-kb-open` only fires when the
  viewport really shrinks (keyboard up), never on a plain field tap.
