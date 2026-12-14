# Content Detail / কনটেন্ট ডিটেইল

## ⚠️ নিয়ম / Rule — আগে এটা পড়ো

**এই `content-detail/` ফোল্ডারেই ওয়েবসাইটের সব ধরনের কনটেন্ট ডিটেইল উইন্ডো থাকবে** (কার্ডে ক্লিক করলে যে বড় window খোলে)।
**This `content-detail/` folder holds ALL content detail windows on the site** (the large window that opens when a card is clicked).

- এক ধরনের ডিটেইল = এই ফোল্ডারের ভেতরে এক সেট html/css/js ফাইল।
  One detail type = one set of html/css/js files inside this folder.
- ভবিষ্যতে নতুন ডিটেইল যোগ হলে **নতুন top-level ফোল্ডার বানানো যাবে না** — ফাইলগুলো এখানেই তৈরি হবে।
  Future detail types must **never** get a new top-level folder — their files go here.
- উদাহরণ / Examples:
  - কনটেন্ট ডিটেইল / Content detail → `content-detail.html` + `content-detail.css` + `content-detail.js` (এখন আছে)
  - অ্যানিমে ডিটেইল / Anime detail → `anime-detail.html` + `anime-detail.css` + `anime-detail.js`
  - সিরিজ ডিটেইল / Series detail → `series-detail.html` + `series-detail.css` + `series-detail.js`
  - যেকোনো নতুন ডিটেইল / Any new detail → `<type>-detail.html` + `<type>-detail.css` + `<type>-detail.js`
- নতুন ডিটেইল যোগ করার সময়: middleware injection লাগলে `functions/_middleware.js`-এ তার clean path `/content-detail/<type>-detail` যোগ করো, আর এই README-র ফাইল তালিকায় এক লাইন যোগ করো।
  When adding a detail window: if it needs middleware injection, add its clean path `/content-detail/<type>-detail` in `functions/_middleware.js`, and add one line to the file list below.
- কার্ডগুলো থাকে `content-card/` ফোল্ডারে, ডিটেইল উইন্ডো থাকে এখানে — দুটো আলাদা।
  Cards live in `content-card/`, detail windows live here — they are separate.

---

হোমপেজের মুভি ডিটেইল ডায়ালগ — আলাদা ফাইলে ভাঙা হয়েছে।
The homepage movie detail dialog now lives here, split into its own files.

## ফাইল / Files
- `content-detail.html` — `<dialog id="contentDetailDialog">` fragment (close বাটন + খালি `#detailBody`); middleware `<!--DRM-CONTENT-DETAIL-->` placeholder-এ বসায় (ASSETS clean path `/content-detail/content-detail`, `.html` ছাড়া — `.html` দিলে Cloudflare 308 redirect দেয়, fetch fail করে)।
- `content-detail.css` — ডায়ালগের নিজের CSS verbatim `homepage.css` থেকে (hero, grid, poster, chips, player, download বাটন, related grid, overscroll, hover glow, `.dl-backup`), `homepage.css`-এর ঠিক পরে load হয় যাতে cascade order একই থাকে। Site-wide override গুলো `shared/theme.css`, `shared/site-shell.css`-এই আছে।
- `content-detail.js` — detail logic (`detailHTML`, `openContentDetail`, `closeContentDetail`, `DL_QUALITIES`, `detailClosing` state, cancel/backdrop/close/download/related click binding), `content-card.js`-এর পরে ও `homepage.js`-এর ঠিক আগে load হয়।

## Interface
`window.DRMContentDetail`:
- `open(video)` → ডায়ালগ ভরে খোলে, URL-এ `?v=` বসায় (আগের `openContentDetail`)
- `close()` → animation সহ বন্ধ করে, `?v=` মুছে দেয় (আগের `closeContentDetail`)
- `init()` → cancel/backdrop/close/download/related binding; `homepage.js` ঠিক আগের জায়গাতেই call করে, তাই init order বদলায়নি
- `html(video)` → detail body-র HTML string (আগের `detailHTML`)

## Dependencies
`content-detail.js` homepage.js-এর `$`, `esc()`, `thumb()`, `releaseLabel()`, `drmDialogOpen()`, `drmDialogClose()`, `bindDialogScroll()` আর `videos` array ব্যবহার করে (classic script, call-এর সময় resolve হয়), আর related poster ratio-র জন্য `window.DRMContentCard.fitAll()`।

## যা এখনো homepage.js-এ আছে / What remains
- কার্ড click থেকে detail খোলা (`.video-card` delegation, deep-link `?v=`) আর `[data-close]` বাটনের routing — ওগুলো player/cast/moderation-এর সঙ্গে জড়ানো; এখন শুধু `window.DRMContentDetail.open/close` call করে।
- `bindDialogScroll()` আর `drmDialogOpen/Close()` — player ও cast-ও ব্যবহার করে, তাই shared হিসেবে homepage.js-এই আছে।
- Cast window (`castDialog`, `openCastWindow`) আলাদা component — এখনো homepage.html/js/css-এ, পরে ভাঙা যাবে।

## Data richness (2026-12-14)
- Detail window shows storyline, runtime pill and full cast row (up to 8 people, round photos, character names) when the video has them; sections hide when data is missing.
- Data comes from `videos.storyline`, `videos.runtime`, `videos.cast_json` (migration `0024_storyline_runtime_cast.sql`), auto-filled from TMDB at upload (`/api/movie-details` overview/runtime/cast). API falls back gracefully before the migration is applied.
- Download buttons: even grid. Related: capped-width auto-fill grid. Focus trap + Esc + aria labels in the dialog; focus returns to the clicked card on close.
## Current design (2026-12-15)
V2: PC design 09 Organic Leaf sheet, mobile design 19 Bubble Pop bottom sheet (th-clay); download button design 03 Neon Ring (circle-fill) on desktop AND mobile. Plain click plays the full animation (~1050ms) + 300ms before opening the link in a new tab (repeat clicks ignored while animating; middle/Cmd/Ctrl click opens normally at once). Poster left/top, facts, storyline, cast, Share, trailer, real download links, Telegram backup, Related.

Desktop (>760px) sheet is wider landscape (max 1180×680px): poster sits inset as a premium card (22px margin, radius 24, glass border/shine, deep shadow, glass rating/genre badges like the content card, poster-card badges one per corner (rating top-left, quality top-right — type bottom-left, genre bottom-right; views stack above the type when the API provides them)), one dialog-height tall so it is not zoom-cropped over the scroll height, and NOT sticky — scrolling down carries the poster card up with the content. Scrollbar completely hidden (still scrollable).

No "Download / পছন্দের quality বেছে নাও" heading text on desktop or mobile — an empty 24px spacer with the same margins keeps every position unchanged. Related shows up to 30 cards from Latest Released (newest `release_date` first, current title excluded).

Mobile (<=760px) poster is a tall portrait premium card starting below the close button (64px top padding), centered at ~70% width (max 280px), 2/3 aspect, radius 26/26/26/10 Bubble Pop corner, glass border/shine, deep shadow, white-pill corner badges inside; title follows below the card, and Related shows the same 30 Latest Released cards in a 3-per-row mobile grid, each related card carrying the same one-badge-per-corner set (rating/quality/type/genre, views only if provided).
