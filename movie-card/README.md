# Movie Card / মুভি কার্ড

হোমপেজের মুভি কার্ড — আলাদা ফাইলে ভাঙা হয়েছে।
The homepage movie card now lives here, split into its own files.

## ফাইল / Files
- `movie-card.html` — কার্ডের `<template id="drmMovieCardTemplate">` fragment; middleware `<!--DRM-MOVIE-CARD-->` placeholder-এ বসায় (ASSETS clean path `/movie-card/movie-card`)। `{{pendingClass}} {{id}} {{thumb}} {{tags}} {{title}} {{year}} {{description}} {{castRow}} {{pendingLine}}` placeholder গুলো JS ভরে দেয়।
- `movie-card.css` — কার্ডের নিজের CSS (badge/tag, poster ratio, dense typography, title glow, pending card, actor row, palette override), `homepage.css`-এর ঠিক পরে load হয়। Site-wide preference override গুলো `shared/theme.css`, `shared/site-shell.css`, `shared/ui-preferences.css`-এই আছে।
- `movie-card.js` — কার্ড render logic, `homepage.js`-এর ঠিক আগে load হয়।

## Interface
`window.DRMMovieCard`:
- `html(video)` → কার্ডের HTML string (আগের `videoCardHTML`)
- `fit(img)` → poster-এর আসল ratio অনুযায়ী `--card-ar` বসায় (আগের `fitCardMedia`)
- `fitAll(root?)` → সব কার্ড/related thumb-এ `fit` চালায় (আগের `fitAllCardMedia`)

## Dependencies
`movie-card.js` homepage.js-এর `esc()` আর `thumb()` ব্যবহার করে (classic script, call-এর সময় resolve হয়), আর পড়ে `window.DRMSiteUIPreferences` ও `window.__currentUser` (pending card-এর Approve বাটনের জন্য)। Template-টা প্রথম render-এ lazy পড়া হয়, তাই middleware injection ছাড়া (সরাসরি file খুললে) কার্ড render হবে না — header/sidebar-এর মতোই।

কার্ডে click / cast-row / Approve-এর handler এখনো `homepage/homepage.js`-এ (`.video-card`, `.card-cast`, `.pending-approve` delegation), কারণ ওগুলো detail popup, cast window আর moderation-এর সঙ্গে জড়ানো। Upload পেজের live preview কার্ড (`upload/upload.html`) আলাদা — ওটা পরে এক করা যাবে।
