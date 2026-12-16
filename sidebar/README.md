# Sidebar / সাইডবার

একই drawer, দুই রূপ — desktop আর mobile আলাদা folder-এ, যাতে নতুন কেউ নাম দেখেই বোঝে কোনটা কোথায়।

## কাঠামো / Structure

- `desktop-sidebar/` — desktop drawer: `desktop-sidebar.html/css/js`। Markup `functions/_middleware.js` injection করে `<!--DRM-SIDEBAR-->` placeholder-এ (homepage + public profile)। Menu: Home / Movies / Settings Sync / Follow Us / DRM– Backup।
- `mobile-sidebar/` — mobile (<=760px) drawer: `mobile-sidebar.html/css/js`, Design 02 Frosted Glass (floating, **230px** wide, top:58px below menu button)। Brand header fragment middleware injection করে `<!--DRM-MOBILE-SIDEBAR-->` placeholder-এ, যেটা `desktop-sidebar.html`-এর ভেতরে আছে।

## নিয়ম / Rules

- এক component = এক folder। Sidebar/drawer-এর CSS শুধু `sidebar/`-তে থাকবে; অন্য folder থেকে `.yt-sidebar`/`.side-link`/backdrop style করা নিষেধ। Shared ফাইলে শুধু token থাকতে পারে।
- `<!--DRM-SIDEBAR-->` আর `<!--DRM-MOBILE-SIDEBAR-->` placeholder মুছো না — middleware এগুলো খুঁজেই injection করে।
- `functions/_middleware.js`-এ `/<username>` public-profile route কখনো asset response সরাসরি `return` করবে না — placeholder injection-এর মধ্য দিয়ে যেতে হবে, নাহলে drawer খুলবে না।
- Click wiring: homepage-এ `homepage/homepage.js`, অন্য পেজে `desktop-sidebar.js` (double-toggle এড়াতে)।
- Signup পেজের নিজস্ব drawer copy এখনো `signup/signup.html`-এ আছে এবং `desktop-sidebar.css` load করে। Upload-এর নিজস্ব `up-side-link` rail আছে, sidebar drawer নয়।
