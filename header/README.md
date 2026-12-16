# Header / হেডার

হোমপেজের হেডার এখন এই ফোল্ডারেই থাকে। The homepage header lives here now.

## ফাইল / Files

- `header.html` — হেডারের পুরো markup (menu button, logo, search, audio player, login form, account controls: upload/messenger/notification/profile icons)। `homepage/homepage.html`-এ শুধু `<!--DRM-HEADER-->` placeholder আছে; `functions/_middleware.js` সার্ভ করার সময় এখান থেকে markup বসিয়ে দেয় (server-side injection, build step নেই)।
- `header.css` — হেডারের সব CSS। Component ownership phase 1 (2026-12-15): homepage/theme/touch-targets/site-shell থেকে সব topbar/brand/search/account-control নিয়ম এখানে সরানো হয়েছে; অন্য কোনো folder header style করবে না (upload-এর page-specific hide/position ব্যতিক্রম)। Middleware শুধু critical অংশটা homepage-এ inline বসায় (first paint), পুরো ফাইল late link-এও load হয়।
- `header.js` — হেডারের init: `<head>`-এ signed-in state restore (আগের inline script) আর হেডারের পরে role badge/avatar/initial বসানো (আগের দ্বিতীয় inline script)। homepage.html দুই জায়গাতেই এই ফাইল load করে, ঠিক যেখানে inline script দুটো ছিল।

## এখনো অন্য জায়গায় যা আছে / What still lives elsewhere

- Header-এর click wiring (menu toggle, messenger/notification panel, profile drawer, header login submit, setSignedIn) এখনো `homepage/homepage.js`-এ — এগুলো sidebar/panel/drawer-এর সঙ্গে গভীরভাবে জড়িত, আলাদা করলে initialization order ভাঙার ঝুঁকি আছে। পরে ধাপে ধাপে সরানো হবে।
- Upload পেজ (`upload/upload.html`) এখন এই shared header-ই ব্যবহার করে (`<!--DRM-HEADER-->` placeholder + middleware injection, header.js দুই phase-এই load হয়)। Upload-এর আগের look রাখতে homepage-only অংশগুলো (search, audio player, login form, role badge, upload/messenger/notification icon) upload-এর নিজের CSS দিয়ে hidden; দৃশ্যমান থাকে শুধু menu, logo, profile icon — আগের মতোই, একই জায়গায়। Menu/profile click upload-এর নিজের drawer wiring-এই আছে (shared id `menuToggle`/`profileMenuToggle` ব্যবহার করে)।
- বাকি পেজগুলো ইচ্ছা করেই shared header নেয়নি (2026-12-14 audit): messages/profile/public-profile/drmfinder (Poster Finder)-এর header হলো minimal brand + back/suffix link — full homepage header বসালে look বদলে যেত আর search/audio/login/messenger/notification control-গুলো ওই পেজে unwired (homepage.js নেই) থেকে যেত। Signup-এর topbar দেখতে কাছাকাছি হলেও তার নিজের Sign In button, signupSearch আর signupMenuToggle wiring আছে; shared header বসালে Sign In হারাত আর login form unwired থাকত। এগুলো বদলাতে হলে আগে ওই পেজগুলোর জন্য header variant + wiring সিদ্ধান্ত লাগবে।

## নিয়ম / Rules

- হেডারের markup বদলাতে হলে শুধু `header.html` বদলাও; homepage.html-এ header markup আবার বসিও না।
- Placeholder দুটো (`<!--DRM-HEADER-->`, `<!--DRM-HEADER-CSS-->`) মুছো না — middleware এগুলো খুঁজেই injection করে।

## Component ownership rule

এক component = এক folder। Header-এর CSS শুধু `header/header.css`-এ থাকবে; `shared/`/`homepage/` থেকে topbar/brand/search/account-controls style করা নিষেধ। Shared ফাইলে শুধু token থাকতে পারে।

- Header profile avatar: exact **40×40px circle** on desktop and mobile; the signed-in user's image fills it edge-to-edge with `object-fit:cover` centred, initial-letter fallback on `#3a3b3c` when no image, plus Facebook-style 16px arrow badge (12px chevron, secondary `#3a3b3c` circle centred at 34,34 with header-colour cutout ring) at bottom-right. `header.css?v=header-10`.
- Header account icons (Owner badge / Upload / Messenger / Notification / Profile): **8px gap** between icons on desktop (Facebook account-controls measure: 4×40px + 3×8px = 184px); mobile icon row (Upload/Messenger/Notifications) also 8px, right-aligned so the 20px right edge is unchanged. `header.css?v=header-10`.
- Messenger icon: Facebook exact 20×20 (viewBox 16) filled path, active/open blue #5aa7ff on #243a52, aria-haspopup/expanded synced with Chats panel.
