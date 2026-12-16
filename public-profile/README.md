# Public Profile

`/<username>` পেজের সবকিছু এখানে (`public-profile.html/css`, version `public-profile-10`)।

- নামের নিচে Facebook-ধাঁচে **“N followers · N following”** — দুটোতেই click করলে list modal খোলে (avatar, নাম, @username, bio, Follow/Following বাটন; row-তে click করলে ওই profile)।
- Counts-এর ঠিক নিচেই **intro (bio)**।
- **Follow / ✓ Following** বাটন (নিজের profile-এ Edit profile; guest click করলে signup)। নতুন follow হলে ওই user notification পায় (“New follower”)।
- API: `GET /api/public-profile?u=` (counts + viewer state), `GET /api/follows?u=&type=followers|following`, `POST`/`DELETE /api/follows` `{username}`।
- DB: migration `0026_user_follows.sql` (`user_follows` table) — production D1-তে applied 2026-12-16।

- Home বাটনের জায়গায় **search icon** — click করলে glass search box খোলে, শুধু ওই user-এর uploaded content-এর **title** থেকে খোঁজে (multi-word AND, সর্বোচ্চ ৩০টা); result-এ click করলে homepage-এ ওই content-এর detail খোলে (`/?v=<id>`)। API: `GET /api/public-profile/search?u=&q=` (খালি q = সর্বশেষ uploads)।

- Header-এর বামে **global navigation menu button** (homepage-এর মতোই) — click করলে Frosted Glass drawer খোলে (Home, Movies, Settings Sync, Follow Us, DRM– Backup)। Drawer-এর markup/style/logic সব `sidebar/` component থেকেই আসে (`<!--DRM-SIDEBAR-->` placeholder, middleware injection); logged-in/guest দুই অবস্থাতেই কাজ করে।

- Header-এর **ডান ধারে notification bell** — homepage desktop bell-এর exact copy design/tooltip, mobile-এও ডান ধারে 20px edge-এ; logic homepage-এর মতোই ( unread badge, panel, All/Unread filter, mark-all-read, detail, approve/reject, 15s polling) — `notifications/` component reuse (`notifications.css/js` + `<!--DRM-NOTIFICATIONS-->` placeholder), duplicate logic নেই। Signed-in user-ই শুধু দেখে; guest-এ hidden।
