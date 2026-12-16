# Notifications / নোটিফিকেশন

Bell panel, polling, moderation approve/reject — আলাদা ফাইলে ভাঙা হয়েছে।
The bell panel, polling and moderation approve/reject now live here.

## ফাইল / Files
- `notifications.html` — panel + detail dialog markup (middleware `<!--DRM-NOTIFICATIONS-->` placeholder-এ বসায়)
- `notifications.css` — panel/detail-এর সব CSS (homepage.css-এর পরে load হয়)
- `notifications.js` — load/render/poll/approve/reject/options logic (homepage.js-এর পরে load হয়)

## Dependencies
`notifications.js` self-contained (নিজের `notif$`/`notifEsc`/`notifToast`) — homepage ছাড়াও যেকোনো পেজে reuse হয়। Homepage-এ bell খুললে Messenger panel বন্ধ হয় (`msgPanelOpen` থাকলে) আর toast homepage-এর helper দিয়েই যায়। Bell button homepage-এ header-এ (`header/header.html`); public profile-এ একই button header-এর ডান ধারে, `data-notif-auto` সহ — signed-in হলে নিজে থেকে দেখা দেয় (guest-এ API 401, button hidden থাকে), badge/panel/mark-read/approve-reject সব একই logic, 15s polling-ও। Panel CSS `body:is(.home-page,.public-profile-page)` scope-এ। API: `functions/api/[[path]].js`, DB: `migrations/0022_notifications.sql`। Versions: css `notif-05`, js `notif-06`। Profile bell = homepage desktop bell-এর exact copy (markup + inline style + `data-tip` tooltip); css-এ `!important` লাগে site-shell-এর transparent button reset হারাতে (header.css-এর মতোই)।

Ownership (2026-12-15): this component is styled only from this folder; do not add its rules to shared/header/homepage CSS.
