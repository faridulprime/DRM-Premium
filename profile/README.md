# Profile

The own-profile page at `/profile` (`profile.html` + `profile.js`,
styled by `profile.css`) lives here. The profile-complete bar and the
header profile menu moved to their own folders 2026-12-25:
`profile-complete-bar/` and `profile-menu/` (see their READMEs).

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
motion toggle + 7B Text size S/M/L/XL segmented with live preview,
account-synced via `DRMSettings` `displayTextSize`; site text scales
via the `--drm-text-scale` token in `shared/site-shell.css`),
**Log out** (the real logout flow). Subviews slide in from the right;
Escape goes back first, then closes; the menu always resets to the
main view on open.
Deleted from the menu — do not re-add: Inbox row, About/Date of Birth/
Gender/Location details, email tap-to-copy, @username, close button,
footer links, and the old Soft Neumorphic / Frosted Glass designs.
When replacing this design, delete the old one whole; never blend.

Avatars without a photo show `assets/icons/default-avatar.svg`.
Avatar upload is 6A auto-compress + crop/adjust (gallery
`uiux-errors-10e`): any-size JPG/PNG/WebP opens the frosted crop
sheet (drag/pinch/zoom, square stage, circular guide); canvas crops
to max 512px and steps quality/size down until <=2 MB, then the
existing save sends `avatar_data_url`. No >2 MB rejection.

- Reset settings is 7B Hold-to-Reset Ring + Undo (gallery
  `uiux-errors-10b`): hold the 118px ring 1.2s (tap does nothing),
  reset runs without a reload so unsaved profile edits survive, and
  the 7s Undo toast restores the previous settings snapshot
  (unsaved settings edits included) via `DRMSettings.reset()` /
  `DRMSettings.restore(prev)` in `shared/user-settings.js`.
- Gender (`#gender`) is the shared dropdown component (`/dropdown/`, design 02 Apple Frosted) with a hidden `name="gender"` form input; load/save use `genderDropdown.value`. No native `<select>`.

- Edit form load is 10A Skeleton + Locked Save (gallery
  `uiux-errors-10d`): skeleton shimmer mirrors the field grid, real
  fields hidden, Save + avatar controls disabled until
  `GET /api/profile` lands with real values. A failed load keeps
  everything locked and shows "Could not load profile." + Retry +
  "Save stays locked." The submit handler also refuses while
  unloaded, so blank initial fields can never overwrite the stored
  profile.
