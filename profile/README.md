# Profile

Three things live here:
- The own-profile page at `/profile` (`profile.html` + `profile.js`,
  styled by `profile.css`).
- The profile-complete bar (`profile-complete-bar.html/css/js`):
  middleware injects the fragment into the homepage at the
  profile-complete placeholder; the homepage loads its CSS/JS and
  calls `window.DRMProfileCompleteBar.show()` after registration.
  Moved out of `homepage.html/js` + `profile.css` 2026-12-18, so the
  homepage no longer loads the whole own-profile page CSS.
- The header profile menu as one component in this folder:
  `profile-menu.html` (markup fragment), `profile-menu.css` (styles),
  `profile-menu.js` (logic). Middleware injects the fragment wherever
  `<!--DRM-PROFILE-MENU-->` appears (today: the homepage); the page
  loads `profile-menu.css` + `profile-menu.js` and talks to the menu
  only through `window.DRMProfileMenu`
  (`setIdentity` / `setSignedIn` / `open` / `close`) and the
  `drm-profile-menu:logout` event. No other folder may style or drive
  `.profile-drawer` / `#profileDrawer` (the menu toggle button itself
  belongs to `header/`). Never paste the menu markup into a page or
  override its rules from another folder — update the root code here.
  Never write a placeholder marker literally inside an HTML comment in
  any fragment: its closing dashes end the comment early and the rest
  renders as stray text on the page (fixed 2026-12-18).

## Profile menu (pure Facebook-style)
360px card (mobile `100vw-16px`), background `#242526`, radius 8,
Segoe font stack, panel shadow. Contents, top to bottom: profile card
(36px avatar + name only), divider,
**See Full Profile** grey pill — both the name row and the pill visit
the signed-in user's own public profile (`/<username>`, set from the
session username in `profile-menu.js` `setIdentity`; `/profile` only
as fallback when the username is unknown), **Settings & privacy**
(opens the real Settings Sync popup), **Help & support** (slide
subview: back arrow + title, Telegram contact), **Report a problem**
(Telegram backup channel, `CTRL B` label; Ctrl/Cmd+B works when signed
in), **Display & accessibility** (slide subview with real Reduce
motion / Larger text toggles, account-synced via `DRMSettings`),
**Log out** (the real logout flow). Subviews slide in from the right;
Escape goes back first, then closes; the menu always resets to the
main view on open.
Deleted from the menu — do not re-add: Inbox row, About/Date of Birth/
Gender/Location details, email tap-to-copy, @username, close button,
footer links, and the old Soft Neumorphic / Frosted Glass designs.
When replacing this design, delete the old one whole; never blend.

Avatars without a photo show `assets/icons/default-avatar.svg`.

- Gender (`#gender`) is the shared dropdown component (`/dropdown/`, design 02 Apple Frosted) with a hidden `name="gender"` form input; load/save use `genderDropdown.value`. No native `<select>`.
