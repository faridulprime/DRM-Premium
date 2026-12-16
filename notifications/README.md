# Notifications / নোটিফিকেশন

Bell panel, polling, moderation approve/reject — আলাদা ফাইলে ভাঙা হয়েছে।
The bell panel, polling and moderation approve/reject now live here.

## ফাইল / Files
- `notifications.html` — panel + detail dialog markup (middleware `<!--DRM-NOTIFICATIONS-->` placeholder-এ বসায়)
- `notifications.css` — panel/detail-এর সব CSS (homepage.css-এর পরে load হয়)
- `notifications.js` — load/render/poll/approve/reject/options logic (homepage.js-এর পরে load হয়)

## Dependencies
`notifications.js` self-contained (নিজের `notif$`/`notifEsc`/`notifToast`) — homepage ছাড়াও যেকোনো পেজে reuse হয়। Homepage-এ bell খুললে Messenger panel বন্ধ হয় (`msgPanelOpen` থাকলে) আর toast homepage-এর helper দিয়েই যায়। Bell button homepage-এ header-এ (`header/header.html`); public profile-এ একই button header-এর ডান ধারে, `data-notif-auto` সহ — signed-in হলে নিজে থেকে দেখা দেয় (guest-এ API 401, button hidden থাকে), badge/panel/mark-read/approve-reject সব একই logic, 15s polling-ও। Panel CSS `body:is(.home-page,.public-profile-page)` scope-এ। API: `functions/api/[[path]].js`, DB: `migrations/0022_notifications.sql`। Versions: css `notif-16`, js `notif-16`। Profile bell = homepage desktop bell-এর exact copy (markup + inline style + `data-tip` tooltip); css-এ `!important` লাগে site-shell-এর transparent button reset হারাতে (header.css-এর মতোই)। Badge: unread zero হলে badge একদম থাকবে না দুই পেজেই — badge-এর `display:grid` css-এ থাকে, inline style-এ নয় (inline display `[hidden]`-কে হারিয়ে লাল "0" দেখাত)। Bell click-এ mobile-এও desktop-এর exact feel: tap-highlight transparent, pressed = desktop hover grey, open = desktop open blue, transition নেই।

Ownership (2026-12-15): this component is styled only from this folder; do not add its rules to shared/header/homepage CSS.

Mobile (<=760px, 2026-12-16 screenshot): panel starts flush below the bell icon (JS sets top from the icon rect, header stays visible; 2026-12-17 fix — whole-header measurement dropped it under the audio player) — Notifications title + ... options, All/Unread pills, New + See all (resets filter/search), Earlier, rows with avatar + small type badge bottom-right (follow/upload/approved/rejected), text and short grey time (4h/1d). Search/mark-all logic stays in options menu. Desktop panel unchanged. Active bell icon `#5aa7ff` on dark-blue `#243a52`.

List layout (2026-12-16, owner's reference): 360px desktop card, mobile sheet below the bell icon, title + ..., All/Unread pills, New + See all, 56px avatar + 28px type badge, one flowing 15px text block, short time (blue when unread), row ... on hover (desktop). Logic unchanged.

Mobile panel header-এর নিচে content-height card — পুরো screen নেয় না; content যতটুকু ততটুকুই height, max-height cap (bell icon bottom থেকে screen bottom-এর 12px আগে) পেরোলে list ভেতরে scroll করে। (আগের full-screen block-এর `inset:0`-র `bottom:0` রয়ে গিয়ে panel screen-এর নিচ পর্যন্ত টেনে দিচ্ছিল — এখন `bottom:auto` + `height:fit-content`।)

Mobile panel (2026-12-16 owner screenshot): content-height card flush below the bell icon with an 8px gap on both screen sides, no top gap, and 12px rounded corners on all four corners; list scrolls inside past the max-height cap. Desktop panel unchanged.

Three-dot menu (2026-12-17): Mark all as read (owner-supplied check icon), Notification settings (owner-supplied gear icon; sub-view with working Unread badge + Auto-refresh toggles stored in DRMSettings extra `notifBadge`/`notifAutoRefresh`, account-synced), Open Notifications (resets filter/search, reloads list). Menu/settings close on outside click, panel close, or back.

Panel shadow system (2026-12-17): panel, options menu, settings sub-view, row menu, detail card — `0 12px 28px rgba(0,0,0,.35),0 2px 8px rgba(0,0,0,.25)` + 1px white .08 ring.

Panel anchor (2026-12-17): top is measured from the bell icon rect on every width (mobile flush, desktop +4px), recomputed on resize/rotate/scroll; panel overlays the audio player/content (z-index 1200), shadow system intact. Whole-header measurement deleted.
