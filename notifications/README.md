# Notifications / নোটিফিকেশন

Bell panel, polling, moderation approve/reject — আলাদা ফাইলে ভাঙা হয়েছে।
The bell panel, polling and moderation approve/reject now live here.

## ফাইল / Files
- `notifications.html` — panel + detail dialog markup (middleware `<!--DRM-NOTIFICATIONS-->` placeholder-এ বসায়)
- `notifications.css` — panel/detail-এর সব CSS (homepage.css-এর পরে load হয়)
- `notifications.js` — load/render/poll/approve/reject/options logic (homepage.js-এর পরে load হয়)

## Dependencies
`notifications.js` homepage.js-এর `$`, `esc`, `msgPanelOpen`, `msgToast` ব্যবহার করে — তাই homepage.js আগে load হতে হবে। Bell button-টা header-এ (`header/header.html`), তার open-state CSS homepage.css-এ। API: `functions/api/[[path]].js`, DB: `migrations/0022_notifications.sql`।

Ownership (2026-12-15): this component is styled only from this folder; do not add its rules to shared/header/homepage CSS.
