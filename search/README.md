# Search / সার্চ

হোমপেজের সার্চ এখন এই ফোল্ডারেই থাকে।
Homepage search now lives in this folder.

## ফাইল / Files

- `search.html` — সার্চ ফর্ম (`.yt-search`, `#search`, `#searchSubmit`)।
  আগে `header/header.html`-এর ভেতরে ছিল; এখন সেখানে `<!--DRM-SEARCH-->`
  placeholder আছে আর `functions/_middleware.js` সার্ভার-সাইডে এই ফাইলটা
  হেডারের ভেতরে বসিয়ে দেয় (ASSETS.fetch `/search/search`, `.html` ছাড়া
  clean path — `.html` দিলে Cloudflare 308 redirect দেয়, fetch ব্যর্থ হয়)।
- `search.css` — হেডারের critical CSS থেকে হুবহু সরানো সার্চ নিয়ম
  (`.topbar .yt-search…`)। `homepage.html`-এ inline header style-এর ঠিক
  পরেই link করা, তাই cascade order ও first paint আগের মতোই।
- `search.js` — সার্চের আসল logic, `homepage/homepage.js` থেকে সরানো:
  input listener (140ms debounce render), submit button, `?q=` URL
  restore/sync, আর video match করা। `homepage.js`-এর ঠিক পরেই load হয়।

## Interface / যোগাযোগ

`search.js` দেয় `window.DRMSearch`: `query()`, `matches(video)`,
`restoreQuery(params)`, `syncQuery(params)` — `homepage.js`-এর `render()`,
`renderMoviesPanel()`, `restoreHomeFilters()`, `syncHomeFilterUrl()` এগুলো
ব্যবহার করে। উল্টো দিকে `search.js` ব্যবহার করে `homepage.js`-এর `$`,
`render()`, `syncHomeFilterUrl()`, `renderLimit`, `RENDER_BATCH`
(classic script, shared lexical scope)।

## যা এখনো এখানে আসেনি / What remains elsewhere

- `shared/site-shell.css` ও `shared/theme.css`-এর `.global-search` /
  `.yt-search` override নিয়ম — এগুলো অন্য পেজের সার্চের (online-people,
  signup) সঙ্গেও ভাগ করা, আর site-shell দেরিতে load হয়ে cascade-এ জেতে;
  সরালে দেখতে বদলে যেতে পারে। পরে আলাদা ধাপে।
- Category filter (`#categoryFilter`) — সার্চের সঙ্গে URL ভাগ করে
  (`?q=` + `?category=`) কিন্তু নিজে আলাদা component; logic
  `homepage.js`-এই আছে।
- অন্য পেজের নিজস্ব সার্চ ফর্ম (signup; online-people Chats panel-এর search-ই ব্যবহার করে) — ওগুলো ওই পেজেরই,
  এই component শুধু হোমপেজের।
- API-তে আলাদা search endpoint নেই; ফিল্টার client-side হয়
  (`functions/api/[[path]].js` অপরিবর্তিত)।

Ownership (2026-12-15): this component is styled only from this folder; do not add its rules to shared/header/homepage CSS.
