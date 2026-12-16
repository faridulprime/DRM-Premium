# Sidebar / সাইডবার

হোমপেজের সাইডবার এখন এই ফোল্ডারেই থাকে। The homepage sidebar lives here now.

## ফাইল / Files

- `sidebar.html` — সাইডবারের পুরো markup (backdrop, Home/Movies/Settings Sync links, Follow Us social icons, Telegram backup link)। `homepage/homepage.html`-এ শুধু `<!--DRM-SIDEBAR-->` placeholder আছে; `functions/_middleware.js` সার্ভ করার সময় এখান থেকে markup বসিয়ে দেয় (server-side injection, build step নেই)।
- `sidebar.css` — সাইডবারের সব style (desktop drawer, side-link, backdrop, social, backup)। Component ownership phase 1 (2026-12-15): homepage/theme/touch-targets/site-shell থেকে সব sidebar নিয়ম এখানে সরানো হয়েছে; অন্য কোনো folder sidebar style করবে না।
- `sidebar.js` — active link-এ `aria-current` বসায়; homepage ছাড়া অন্য পেজে (যেমন public profile `/<username>`) menu toggle/backdrop/outside-click/Escape/social icon-এর wiring-ও এখান থেকেই হয়, তাই drawer global system। Homepage-এ wiring এখনো homepage.js-এ (double-toggle এড়াতে sidebar.js সেখানে wiring করে না)।

## এখনো অন্য জায়গায় যা আছে / What still lives elsewhere

- Sidebar-এর click wiring (menu toggle, backdrop click, link active state, social icon copy/open) এখনো `homepage/homepage.js`-এ — এগুলো header/profile drawer-এর সঙ্গে জড়িত, আলাদা করলে initialization order ভাঙার ঝুঁকি আছে। পরে ধাপে ধাপে সরানো হবে।
- Signup পেজের নিজস্ব drawer copy এখনো `signup/signup.html`-এ আছে (You/About সহ) এবং `sidebar.css` load করে — পরে এই ফোল্ডারের sidebar ব্যবহারে আনা হবে। Upload-এর নিজস্ব `up-side-link` rail আছে, sidebar drawer নয়।

## নিয়ম / Rules

- সাইডবারের markup বদলাতে হলে শুধু `sidebar.html` বদলাও; homepage.html-এ sidebar markup আবার বসিও না।
- `<!--DRM-SIDEBAR-->` placeholder মুছো না — middleware এটা খুঁজেই injection করে।
- `functions/_middleware.js`-এ `/<username>` public-profile route কখনো asset response সরাসরি `return` করবে না — placeholder injection-এর মধ্য দিয়ে যেতে হবে, নাহলে `<!--DRM-SIDEBAR-->` থেকে যাবে আর menu button click-এ drawer খুলবে না।

## Mobile main menu / মোবাইল মেইন মেনু

- `mobile-main-menu/mobile-main-menu.html` + `mobile-main-menu-v2.css` (cache-bust filename, keep) + `mobile-main-menu.js` — mobile (<=760px) main menu drawer, Design 02 Frosted Glass (floating, 230px wide, top:58px below menu button). Named by what a newcomer searches for: it is the main menu, on mobile — inside the `sidebar/` feature folder because it is the same drawer, restyled for mobile; desktop sidebar unchanged. Markup header fragment is injected by middleware at `<!--DRM-MOBILE-MAIN-MENU-->` in `sidebar.html`; open/close/backdrop logic is in homepage.js (homepage) + sidebar.js (every other page). Drawer CSS is scoped to pages that load it (`.home-page`, `.public-profile-page`).

## Component ownership rule

এক component = এক folder। Sidebar/drawer-এর CSS শুধু `sidebar/`-তে থাকবে; `shared/`, `homepage/` বা অন্য folder থেকে `.yt-sidebar`/`.side-link`/backdrop style করা নিষেধ। Shared ফাইলে শুধু token (রঙ/মাপ variable) থাকতে পারে।
