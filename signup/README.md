# Signup

The `/signup` page (signup + login) and the homepage register dialog.
All signup CSS lives in this folder; no other folder may style it.

- `signup.html/css/js` — the page. Desktop keeps the sliding
  login/register design. This page has its own topbar and its own
  drawer copy in the HTML (it loads `sidebar/desktop-sidebar/
  desktop-sidebar.css`); it does not use the shared `header/`.
- `mobile-signup.css/js` — mobile (≤760px) design **07 Midnight Orbit**:
  compact 43px pill fields, progress dots, password strength, compact
  mobile header and minimal landing, strong backdrop blur. Desktop is
  unchanged by these files.
- Username autofill is disabled (`autocomplete="off"`) because Chrome
  filled the username field with the email address — do not remove it.
- The page must not raise the phone keyboard automatically on entry.
- Login errors stay generic (never reveal whether email/username or
  password was wrong).

Mobile hunt 2026-12-17: landscape dialog scrolls instead of clipping; inactive form visibility hidden; inputs 16px.
