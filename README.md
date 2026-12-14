# DRM– Premium. </>

Premium movie website — https://drmpremium.bond (Cloudflare Pages, no build step).

## কোথায় কী আছে / Where everything lives

প্রতিটা ফিচারের নিজের ফোল্ডার, নিজের html/css/js। নতুন কেউ এলে এই টেবিলটাই যথেষ্ট।
One folder per feature, each with its own html/css/js.

| Folder | কী / What | URL |
|---|---|---|
| `homepage/` | হোমপেজ — homepage.html/css/js, folders, tab editor | `/` |
| `header/` | হেডার — header.html/css/js | — |
| `homepage-login/` | হোমপেজ Login (Soft Capsule) — homepage-login.html/css/js, হেডারে বসে | — |
| `sidebar/` | সাইডবার — sidebar.html/css/js | — |
| `upload/` | Upload Studio — upload.html/css/js + automation; Poster Finder — drmfinder.html/css/js | `/upload`, `/drmfinder` (পুরনো `/poster-finder` URL-ও চলে) |
| `messages/` | Messenger — messages.html/css/js | `/messages` |
| `notifications/` | নোটিফিকেশন — notifications.html/css/js | — |
| `emoji-picker/` | Emoji picker — css/js + emoji-order.json | — |
| `profile/` | নিজের প্রোফাইল — profile.html/css/js | `/profile` |
| `public-profile/` | পাবলিক প্রোফাইল — public-profile.html/css | `/<username>` |
| `signup/` | Signup/Login — signup.html/css/js | `/signup` |
| `live-users/` | Live Users — live-users.html/css/js | `/live-users` |
| `DRM-AudioPlayer-v1.0/` | Mini audio player — audio-player.css/js | — |
| `audio/` | গান — MP3 ফাইল (binary, GitHub দিয়ে যোগ হয়; playlist auto-discover হয়) | `/audio/<file>.mp3` |
| `src/` | Server helper — audio-catalog.js (API import করে) | — |
| `content-card/` | সব কনটেন্ট কার্ড — movie-card.html/css/js (ভবিষ্যতে anime-card.*, series-card.* ইত্যাদিও এখানেই) | — |
| `content-detail/` | সব কনটেন্ট ডিটেইল উইন্ডো — movie-detail.html/css/js (ভবিষ্যতে anime-detail.*, series-detail.* ইত্যাদিও এখানেই) | — |
| `cast/` | কাস্ট উইন্ডো — cast.html/css/js | — |
| `search/` | সার্চ — search.html/css/js | — |
| `shared/` | সবার জন্য shared — site-shell, theme, colors, motion, scrollbar, taxonomy | — |
| `assets/icons/` | Logo + verified badge SVG | — |
| `assets/fonts/` | Font files (binary) | — |
| `assets/emoji/` | 3,645 emoji PNG (binary) | — |
| `functions/` | Cloudflare API + middleware — **রুটেই থাকতে হবে** | `/api/*` |
| `migrations/` | D1 database migrations (নাম বদলানো যাবে না) | — |
| `docs/` | Design notes | — |
| `_redirects` | URL → ফাইল rewrite (URL বদলায় না) | — |
| `_headers` | Cache rules | — |
| `favicon.svg` / `bimi.svg` | Favicon + email brand logo | `/favicon.svg` |
| `.gitignore` | Git ignore rules | — |

## নিয়ম / Rules

1. URL কখনো বদলাবে না — নতুন পেজ মানেই নতুন ফোল্ডার + `functions/_middleware.js`-এর `pages` map-এ এক লাইন (clean URL, `.html` ছাড়া) + `known` set-এ নামটা।
2. `functions/`, `_headers`, `_redirects` রুটেই থাকবে (Cloudflare-এর নিয়ম)।
3. Migration ফাইলের নাম/ভেতরের লেখা বদলানো যাবে না।
4. Component আলাদা করার সময় আগে তার ফোল্ডারের README পড়ো — কোড এখন কোথায় আছে লেখা আছে।
5. সব কনটেন্ট কার্ড `content-card/` ফোল্ডারেই থাকবে — নতুন কার্ড (anime-card, series-card…) মানেই ওই ফোল্ডারে নতুন html/css/js ফাইল, নতুন top-level ফোল্ডার নয়। বিস্তারিত: `content-card/README.md`।
6. সব কনটেন্ট ডিটেইল উইন্ডো `content-detail/` ফোল্ডারেই থাকবে — নতুন ডিটেইল (anime-detail, series-detail…) মানেই ওই ফোল্ডারে নতুন html/css/js ফাইল, নতুন top-level ফোল্ডার নয়। বিস্তারিত: `content-detail/README.md`।

## Component ownership (2026-12-15)

এক component = এক folder: component-এর CSS শুধু তার নিজের folder-এ থাকবে, অন্য folder থেকে style করা যাবে না। Phase 1: header + sidebar/drawer, Phase 2: search/login/audio/notifications/emoji, Phase 3: content-card/content-detail/messages/profile/public-profile/cast/signup/live-users/upload, Final phase: shared/global ফাইল audit সম্পন্ন — theme/site-shell-এ শুধু base (html/body/footer/role-badge/drm-name) + token, colors-এ শুধু token mapping, touch-targets/navigation/tabs ফাইল deleted।
