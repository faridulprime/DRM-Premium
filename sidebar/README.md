# Sidebar / সাইডবার

হোমপেজের সাইডবার এখন এই ফোল্ডারেই থাকে। The homepage sidebar lives here now.

## ফাইল / Files

- `sidebar.html` — সাইডবারের পুরো markup (backdrop, nav links, You section, Follow Us social icons, Telegram backup link)। `homepage/homepage.html`-এ শুধু `<!--DRM-SIDEBAR-->` placeholder আছে; `functions/_middleware.js` সার্ভ করার সময় এখান থেকে markup বসিয়ে দেয় (server-side injection, build step নেই)।
- `sidebar.css` — সাইডবারের নিজস্ব backup-link style (আগে `homepage/homepage.css`-এ ছিল, হুবহু সরানো)। homepage.html এটা homepage.css-এর ঠিক পরেই load করে, তাই cascade order আগের মতোই।
- `sidebar.js` — ছোট init: active link-এ `aria-current` বসায়। homepage.js-এর ঠিক আগে load হয়।

## এখনো অন্য জায়গায় যা আছে / What still lives elsewhere

- Sidebar-এর click wiring (menu toggle, backdrop click, link active state, social icon copy/open) এখনো `homepage/homepage.js`-এ — এগুলো header/profile drawer-এর সঙ্গে জড়িত, আলাদা করলে initialization order ভাঙার ঝুঁকি আছে। পরে ধাপে ধাপে সরানো হবে।
- সাইডবারের মূল style (`yt-sidebar`, `side-link`, `side-icon`, backdrop) এখনো `shared/theme.css` আর `shared/site-shell.css`-এ — এগুলো সব পেজের shared shell, অন্য পেজের sidebar copy-ও এগুলো ব্যবহার করে।
- Upload পেজের hidden drawer copy এখনো `upload/upload.html`-এ আছে — পরে এই ফোল্ডারের sidebar ব্যবহারে আনা হবে।

## নিয়ম / Rules

- সাইডবারের markup বদলাতে হলে শুধু `sidebar.html` বদলাও; homepage.html-এ sidebar markup আবার বসিও না।
- `<!--DRM-SIDEBAR-->` placeholder মুছো না — middleware এটা খুঁজেই injection করে।

## Mobile main menu / মোবাইল মেইন মেনু

- `mobile-main-menu/mobile-main-menu.html|css|js` — mobile (<=760px) main menu drawer, Design 02 Frosted Glass (floating, 244px + 10px inset). Named by what a newcomer searches for: it is the main menu, on mobile — inside the `sidebar/` feature folder because it is the same drawer, restyled for mobile; desktop sidebar unchanged. Markup header fragment is injected by middleware at `<!--DRM-MOBILE-MAIN-MENU-->` in `sidebar.html`; open/close/backdrop logic stays in homepage.js + sidebar.js.
