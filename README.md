# DRM– Premium. </>

Premium movie website — https://drmpremium.bond (Cloudflare Pages, no build step).

## কোথায় কী আছে / Where everything lives

প্রতিটা ফিচারের নিজের ফোল্ডার, নিজের html/css/js। নতুন কেউ এলে এই টেবিলটাই যথেষ্ট — কোনো জিনিস বদলাতে হলে শুধু তার নিজের ফোল্ডারেই যাও।
One folder per feature, each with its own html/css/js. To change something, go only to its own folder.

| Folder | কী / What | URL |
|---|---|---|
| `homepage/` | হোমপেজ — homepage.html/css/js, folder-system.js, home-folders.js | `/` |
| `header/` | হেডার — header.html/css/js (menu, title, upload/messenger/notification/profile বাটন) | — |
| `homepage-login/` | হোমপেজ Login (Soft Capsule) — homepage-login.html/css/js + login-feedback.css/js, হেডারে বসে | — |
| `sidebar/` | সাইডবার — desktop drawer `sidebar/desktop-sidebar/`-তে, মোবাইল drawer `sidebar/mobile-sidebar/`-তে (Frosted Glass, **230px** চওড়া, মেনু বাটনের নিচে) | — |
| `upload/` | Upload — upload.html/css/js + upload-automation.js, languages.js, poster-rail.js, cast.js; Poster Finder — drmfinder.html/css/js | `/upload`, `/drmfinder` (পুরনো `/poster-finder` URL-ও চলে) |
| `messages/` | Messenger — messages.html/css/js; Chats panel-এর "Find people online" view `messages/online-people/`-তে (আলাদা page নেই) | `/messages` |
| `notifications/` | নোটিফিকেশন panel — notifications.html/css/js | — |
| `emoji-picker/` | Emoji picker — emoji-picker.css/js + emoji-order.json | — |
| `profile/` | নিজের প্রোফাইল — profile.html/css/js | `/profile` |
| `public-profile/` | পাবলিক প্রোফাইল — public-profile.html/css | `/<username>` |
| `signup/` | Signup/Login — signup.html/css/js | `/signup` |
| `DRM-AudioPlayer-v1.0/` | Audio player (Soft Capsule) — audio-player.css/js + audio-catalog.js (গানের তালিকা বানায়, API import করে) | — |
| `audio/` | গান — MP3 ফাইল (binary, GitHub দিয়ে যোগ হয়; playlist auto-discover হয়) | `/audio/<file>.mp3` |
| `content-card/` | সব কনটেন্ট কার্ড — content-card.html/css/js (ভবিষ্যতে anime-card.*, series-card.* ইত্যাদিও এখানেই) | — |
| `content-detail/` | সব কনটেন্ট ডিটেইল উইন্ডো — content-detail.html/css/js (ভবিষ্যতে anime-detail.*, series-detail.* ইত্যাদিও এখানেই) | — |
| `cast/` | কাস্ট উইন্ডো — cast.html/css/js | — |
| `toast-popup/` | Toast popup (Design 08 Top Banner) — toast-popup.html/css/js, সাইটের একমাত্র toast | — |
| `search/` | সার্চ — search.html/css/js | — |
| `shared/` | সবার জন্য shared — শুধু token আর base: theme.css, site-shell.css/js, theme-mode, motion.js, scrollbar, sizing/positioning tokens, colors (token mapping), taxonomy.json, user-settings.js (Settings Sync) | — |
| `assets/icons/` | Logo (drm-logo.svg), verified badge, follow icon + default-avatar.svg (silhouette shown wherever a person has no profile photo) | — |
| `assets/fonts/` | Font files (binary) | — |
| `assets/emoji/` | Emoji PNG (binary) | — |
| `functions/` | Cloudflare API (`functions/api/[[path]].js`) + middleware (`functions/_middleware.js`) — **রুটেই থাকতে হবে** | `/api/*` |
| `migrations/` | D1 database migrations (নাম বদলানো যাবে না) | — |
| `docs/` | Design notes | — |
| `_headers` | Cache rules (Cloudflare-এর ফাইল, রুটেই থাকবে) | — |
| `favicon.svg` / `bimi.svg` | Favicon + email brand logo | `/favicon.svg` |
| `.gitignore` | Git ignore rules | — |

## যা আর নেই / Deleted — do not reintroduce

- **UI Customization** (brush বাটন, preference system, Color Hacker) — 2026-12-15 পুরোপুরি ডিলিট। Site default dark design-এ চলে। Settings Sync (`shared/user-settings.js`) আলাদা জিনিস, ওটা আছে।
- **Visual editor pen** (owner/moderator floating pen, Website Editor panel, section-edit mode) — 2026-12-15 পুরোপুরি ডিলিট।
- **`_redirects`** — 2026-12-15 ডিলিট, কোনো page পুরনো ঠিকানা ব্যবহার করে না।
- **`src/`** — ডিলিট; audio-catalog.js এখন `DRM-AudioPlayer-v1.0/` ফোল্ডারে।
- **Live Users page (`/live-users`)** — 2026-12-17 ডিলিট। Online list এখন Chats panel-এর "Find people online"-এ, code `messages/online-people/`-তে।

## নিয়ম / Rules

1. **এক component = এক folder।** Component-এর CSS/JS শুধু তার নিজের folder-এ থাকবে; অন্য folder থেকে কোনো component-কে style করা যাবে না। `shared/`-এ থাকবে শুধু রঙ/মাপের token আর সবার base নিয়ম। এটাই সবচেয়ে বড় নিয়ম — ভাঙলেই "কোড বদলালাম কিন্তু দেখা যাচ্ছে না" ধরনের সমস্যা হয়।
2. URL কখনো বদলাবে না — নতুন পেজ মানেই নতুন ফোল্ডার + `functions/_middleware.js`-এর `pages` map-এ এক লাইন (clean URL, `.html` ছাড়া) + `known` set-এ নামটা।
3. `functions/` আর `_headers` রুটেই থাকবে (Cloudflare-এর নিয়ম)।
4. Migration ফাইলের নাম/ভেতরের লেখা বদলানো যাবে না।
5. Component আলাদা করার সময় আগে তার ফোল্ডারের README পড়ো — কোড এখন কোথায় আছে লেখা আছে।
6. সব কনটেন্ট কার্ড `content-card/` ফোল্ডারেই থাকবে — নতুন কার্ড (anime-card, series-card…) মানেই ওই ফোল্ডারে নতুন html/css/js ফাইল, নতুন top-level ফোল্ডার নয়। বিস্তারিত: `content-card/README.md`।
7. সব কনটেন্ট ডিটেইল উইন্ডো `content-detail/` ফোল্ডারেই থাকবে — নতুন ডিটেইল (anime-detail, series-detail…) মানেই ওই ফোল্ডারে নতুন html/css/js ফাইল, নতুন top-level ফোল্ডার নয়। বিস্তারিত: `content-detail/README.md`।
