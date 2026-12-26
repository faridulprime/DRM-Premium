# Public Profile

Everything for the `/<username>` page: `public-profile.html` +
`public-profile.css` (page logic is inline in the HTML). The
`/<username>` route in `functions/_middleware.js` must fall through to
placeholder injection — never early-return, or the drawer, toast,
notifications and shell markup will be missing here.

Cover is 7A Poster Collage (gallery `uiux-errors-10e`): first 4
upload posters (`thumbnail_url` from the existing profile uploads)
in a 4-column collage under the frosted gradient; no uploads keeps
the previous black/radial cover (`.cover.is-empty`).

## Follow system and privacy
- Follower/following counts sit under the name; the intro/bio is
  directly below the counts.
- **Privacy:** anyone except the profile owner (guest, member, even
  staff) sees only the **follower count**, as plain non-clickable
  text. The following count and both follower/following lists are
  hidden. Only the owner sees both counts and can open both lists
  (avatar, name, @username, bio, Follow/Following button; row click
  opens that profile). Enforced in the API too:
  `GET /api/public-profile?u=` returns `following:null` to non-owners,
  `GET /api/follows` returns `403` to everyone except the owner, and
  follow/unfollow responses return `following_count:null`.
- Follow button: blue `#0866FF` with the supplied
  `assets/icons/follow-icon.svg` (16px, white) left of "Follow";
  Following state is grey `#3A3B3C` with ✓ (blue is Follow-state only).
  Message/search buttons are grey `#3A3B3C`; height 36px, radius 8px
  (search 14px), no glow. Own profile shows Edit profile instead.
  Guests clicking Follow or Message go to
  `/signup?returnTo=/<username>&intent=follow|message` (7A); after
  signup/login they return to this profile, and `intent=message`
  makes the Message button green (`#00e676`) with the gallery pulse
  (`.is-message-intent`, intent stripped from the URL after render).
  A new follow
  sends the followed user a "New follower" notification.
- Unfollow is 8A Unfollow Glass Sheet (gallery `uiux-errors-10b`):
  tapping Following (main button or a list row) opens the bottom
  glass sheet with avatar + name + @username; only its Unfollow
  button sends `DELETE /api/follows`. Keep following / backdrop /
  Escape cancel. No silent unfollow.
- API: `GET /api/public-profile?u=`, `GET /api/follows?u=&type=`,
  `POST`/`DELETE /api/follows` `{username}`.
  DB: `migrations/0026_user_follows.sql` (applied to production).

## Header on this page
- Left: global navigation menu button opening the drawer from
  `sidebar/` (`<!--DRM-SIDEBAR-->` injection) — Home, Movies,
  Settings Sync, Follow Us, DRM– Backup. Works for guests too.
- Right: notification bell (exact copy of the homepage desktop bell,
  `notifications/` component, 20px right edge on mobile). Signed-in
  only; hidden for guests.
- Guests instead see the Soft Capsule login form at the right edge
  (`homepage-login/` component; mobile: full-width row under
  menu+logo). Both fields empty → ✕ Wrong, then signup; success
  reloads the page. The form never reveals which field was wrong.
- Audio player (`DRM-AudioPlayer-v1.0/`, `<!--DRM-AUDIO-PLAYER-->`)
  shows for guests and signed-in users; it scrolls away with the page
  (no sticky player).
- Profile photos are public: the avatar endpoint sits **before** the
  admin guard in the API, so guests/members get the photo instead of
  401. No photo = `assets/icons/default-avatar.svg`.

## Profile search
The search icon beside Follow/Message opens a glass search box that
searches only this user's uploaded content **titles** (multi-word AND,
max 30; empty query = latest uploads). Result click opens the detail
on the homepage (`/?v=<id>`). API: `GET /api/public-profile/search?u=&q=`.

## Card actions (9A, gallery uiux-errors-10f)
Upload cards act in place: the cast row opens the `cast/` window on
this profile (`open(id, upload)`, `<!--DRM-CAST-->` + `cast.css`/
`cast.js` loaded here) and a pending card's Approve button publishes
via `POST /api/moderation/approve` without leaving the page
(✓ Approved + "Approved · live on homepage" + toast; failure keeps
the card pending with an error toast). Only a plain card tap still
navigates to `/?v=<id>`.

Mobile hunt 2026-12-17: dead About/Reels/Photos tabs removed; guest bell respects hidden; search close 36px true circle.

## More sheet (9A, gallery uiux-errors-10d)
The **More ▾** tab is a button opening the Frosted More Sheet:
Copy profile link, Share profile (Web Share, clipboard fallback),
Mute/Unmute `@username`, Block `@username` (tap-again-to-confirm),
Report profile. Mute/Block/Report reuse
`POST /api/messages/conversation-action` (`mute`/`unmute`/`block`/
`report`, same flags and moderator notification as Messenger);
`GET /api/public-profile` returns `viewer.is_muted` so the Mute row
opens in its real state. Guests tapping a safety row go to
`/signup?returnTo=/<username>`; on your own profile the safety rows
are hidden. After a block the profile is hidden from both sides
(existing `blockBetween` rule), so it 404s on next load.
