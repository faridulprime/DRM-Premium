# Content Card / কনটেন্ট কার্ড

## ⚠️ নিয়ম / Rule — আগে এটা পড়ো

**এই `content-card/` ফোল্ডারেই ওয়েবসাইটের সব ধরনের কনটেন্ট কার্ড থাকবে।**
**This `content-card/` folder holds ALL content cards on the site.**

- এক ধরনের কার্ড = এই ফোল্ডারের ভেতরে এক সেট html/css/js ফাইল।
  One card type = one set of html/css/js files inside this folder.
- ভবিষ্যতে নতুন কার্ড যোগ হলে **নতুন top-level ফোল্ডার বানানো যাবে না** — ফাইলগুলো এখানেই তৈরি হবে।
  Future card types must **never** get a new top-level folder — their files go here.
- উদাহরণ / Examples:
  - মুভি কার্ড / Movie card → `content-card.html` + `content-card.css` + `content-card.js` (এখন আছে)
  - অ্যানিমে কার্ড / Anime card → `anime-card.html` + `anime-card.css` + `anime-card.js`
  - সিরিজ কার্ড / Series card → `series-card.html` + `series-card.css` + `series-card.js`
  - যেকোনো নতুন কার্ড / Any new card → `<type>-card.html` + `<type>-card.css` + `<type>-card.js`
- নতুন কার্ড যোগ করার সময়: middleware injection লাগলে `functions/_middleware.js`-এ তার clean path `/content-card/<type>-card` যোগ করো, আর এই README-র ফাইল তালিকায় এক লাইন যোগ করো।
  When adding a card: if it needs middleware injection, add its clean path `/content-card/<type>-card` in `functions/_middleware.js`, and add one line to the file list below.

---

হোমপেজের মুভি কার্ড — আলাদা ফাইলে ভাঙা হয়েছে।
The homepage movie card now lives here, split into its own files.

## ফাইল / Files
- `content-card.html` — কার্ডের `<template id="drmContentCardTemplate">` fragment; middleware `<!--DRM-CONTENT-CARD-->` placeholder-এ বসায় (ASSETS clean path `/content-card/content-card`)। `{{pendingClass}} {{id}} {{thumb}} {{tags}} {{title}} {{year}} {{description}} {{castRow}} {{pendingLine}}` placeholder গুলো JS ভরে দেয়।
- `content-card.css` — কার্ডের নিজের CSS (badge/tag, poster ratio, dense typography, title glow, pending card, actor row, palette override), `homepage.css`-এর ঠিক পরে load হয়। Site-wide override গুলো `shared/theme.css`, `shared/site-shell.css`-এই আছে।
- `content-card.js` — কার্ড render logic, `homepage.js`-এর ঠিক আগে load হয়।

## Interface
`window.DRMContentCard`:
- `html(video)` → কার্ডের HTML string (আগের `videoCardHTML`)
- `fit(img)` → poster-এর আসল ratio অনুযায়ী `--card-ar` বসায় (আগের `fitCardMedia`)
- `fitAll(root?)` → সব কার্ড/related thumb-এ `fit` চালায় (আগের `fitAllCardMedia`)

## Dependencies
`content-card.js` homepage.js-এর `esc()` আর `thumb()` ব্যবহার করে (classic script, call-এর সময় resolve হয়), আর পড়ে `window.__currentUser` (pending card-এর Approve বাটনের জন্য)। Template-টা প্রথম render-এ lazy পড়া হয়, তাই middleware injection ছাড়া (সরাসরি file খুললে) কার্ড render হবে না — header/sidebar-এর মতোই।

কার্ডে click / cast-row / Approve-এর handler এখনো `homepage/homepage.js`-এ (`.video-card`, `.card-cast`, `.pending-approve` delegation), কারণ ওগুলো detail popup, cast window আর moderation-এর সঙ্গে জড়ানো। Upload পেজের live preview কার্ড (`upload/upload.html`) আলাদা — ওটা পরে এক করা যাবে।
## Current design (2026-12-15)
V2: PC design 01 Aurora Glass, mobile design 19 Bubble Pop. Badges: rating top-left, **quality type top-right** (e.g. `4K WEB-DL` / `WEB-DL`, from quality field / description / title, premium glass on PC, white Bubble Pop pill on mobile), content type bottom-left (one badge per corner, no stacking in the same corner), category bottom-right, views stacked above the type badge when the API provides them. Title + meta + lead actor photo/name below. Views shown only when API provides views/view_count. Grid PC 6/row, mobile 2/row.
