# Public Profile

`/<username>` পেজের সবকিছু এখানে (`public-profile.html/css`, version `public-profile-20`)।

- নামের নিচে Facebook-ধাঁচে follower/following সংখ্যা। **Privacy (2026-12-16):** অন্য কেউ (guest বা signed-in, staff role-সহ) শুধু **follower সংখ্যাটাই** দেখে — plain text, click করা যায় না; **following সংখ্যা দেখা যায় না, কে কে follower/following তাও দেখা যায় না**। শুধু **profile-এর মালিক নিজে** (is_self) দুটো সংখ্যাই দেখে এবং দুটোতেই click করে list modal খুলতে পারে (avatar, নাম, @username, bio, Follow/Following বাটন; row-তে click করলে ওই profile)। Followers/Following tab-ও শুধু মালিকের জন্য। API-তেও enforce করা: `GET /api/public-profile?u=` অন্যদের জন্য `following:null` দেয়, `GET /api/follows` মালিক ছাড়া সবার জন্য `403` (list/count কিছুই leak হয় না), follow/unfollow response-এও `following_count:null`।
- Counts-এর ঠিক নিচেই **intro (bio)**।
- **Follow / ✓ Following** বাটন — Follow অবস্থায় text-এর বামে user-এর দেওয়া `assets/icons/follow-icon.svg` 16px সাদা icon (list modal-এর Follow বাটনেও), Following অবস্থায় আগের মতোই ✓ check (নিজের profile-এ Edit profile; guest click করলে signup)। নতুন follow হলে ওই user notification পায় (“New follower”)।
- API: `GET /api/public-profile?u=` (counts + viewer state), `GET /api/follows?u=&type=followers|following`, `POST`/`DELETE /api/follows` `{username}`।
- DB: migration `0026_user_follows.sql` (`user_follows` table) — production D1-তে applied 2026-12-16।

- Home বাটনের জায়গায় **search icon** — click করলে glass search box খোলে, শুধু ওই user-এর uploaded content-এর **title** থেকে খোঁজে (multi-word AND, সর্বোচ্চ ৩০টা); result-এ click করলে homepage-এ ওই content-এর detail খোলে (`/?v=<id>`)। API: `GET /api/public-profile/search?u=&q=` (খালি q = সর্বশেষ uploads)।

- Header-এর বামে **global navigation menu button** (homepage-এর মতোই) — click করলে Frosted Glass drawer খোলে (Home, Movies, Settings Sync, Follow Us, DRM– Backup)। Drawer-এর markup/style/logic সব `sidebar/` component থেকেই আসে (`<!--DRM-SIDEBAR-->` placeholder, middleware injection); logged-in/guest দুই অবস্থাতেই কাজ করে।

- Header-এর **ডান ধারে notification bell** — homepage desktop bell-এর exact copy design/tooltip, mobile-এও ডান ধারে 20px edge-এ; logic homepage-এর মতোই ( unread badge, panel, All/Unread filter, mark-all-read, detail, approve/reject, 15s polling) — `notifications/` component reuse (`notifications.css/js` + `<!--DRM-NOTIFICATIONS-->` placeholder), duplicate logic নেই। Signed-in user-ই শুধু দেখে; guest-এ hidden।

- Follow/Message/search বাটন: Follow নীল `#0866FF` (notification কাজের আগের exact design; selector `body.public-profile-page` দিয়ে pin করা যাতে পরে inject হওয়া site-shell override করতে না পারে), Following/Message/search ধূসর `#3A3B3C` (Following আগেও ধূসরই ছিল, নীল শুধু Follow অবস্থায়), radius 8px (search 14px), height 36px, **কোনো glow নেই**। 2026-12-16-এ `shared/site-shell.css`-এর পুরনো base button/link reset (সব বাটন transparent + radius 0 + text glow) ডিলিট করা হয়েছে — ওটাই notification/drawer injection-এর পর এই বাটনগুলোর design বদলে glow দিচ্ছিল; একই glow-এর copy header/homepage/search/sidebar CSS থেকেও সরানো হয়েছে।

- Guest অবস্থায় header-এর ডান ধারে **homepage-এর login field** (Soft Capsule, `homepage-login/` component + `<!--DRM-HOMEPAGE-LOGIN-->` placeholder; mobile-এ menu+logo-র নিচে full-width row)। Signed-in হলে form hidden, bell দেখা যায়। Login সফল হলে page reload হয়ে viewer state (Follow/bell) update হয়; দুই field খালি থাকলে homepage-এর মতোই ✕ Wrong দেখিয়ে signup-এ যায়।
- **Profile photo guest-এর জন্যও public:** avatar handler (`/api/admin/users/<id>/avatar`) API-তে admin guard-এর **আগে** থাকে — guard-এর পেছনে থাকায় guest/member 401 পেয়ে avatar ফাঁকা দেখাত (2026-12-16 fix)।
- Header-এ **audio player** (homepage-এর Soft Capsule-ই, `DRM-AudioPlayer-v1.0/` component + `<!--DRM-AUDIO-PLAYER-->` placeholder) — guest ও signed-in সবার জন্যই; desktop-এ brand আর ডান পাশের login form/bell-এর মাঝে, mobile-এ নিজের full-width row-তে।

- Guest অবস্থায় **Follow ও Message দুটো বাটনেই click করলে signup page** (2026-12-16; Follow আগেই যেত, Message link guest-এর জন্য `/signup`, signed-in হলে আগের মতোই `/messages?with=<id>`)। Header-এর audio player page-এর সাথে scroll হয়ে উপরে উঠে যায় (sticky/pinned নয়; 2026-12-17-এ বাতিল) — বিস্তারিত `DRM-AudioPlayer-v1.0/README.md`।
