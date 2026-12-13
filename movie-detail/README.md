# Movie Detail / মুভি ডিটেইল

হোমপেজের মুভি ডিটেইল ডায়ালগ — আলাদা ফাইলে ভাঙা হয়েছে।
The homepage movie detail dialog now lives here, split into its own files.

## ফাইল / Files
- `movie-detail.html` — `<dialog id="movieDetailDialog">` fragment (close বাটন + খালি `#detailBody`); middleware `<!--DRM-MOVIE-DETAIL-->` placeholder-এ বসায় (ASSETS clean path `/movie-detail/movie-detail`, `.html` ছাড়া — `.html` দিলে Cloudflare 308 redirect দেয়, fetch fail করে)।
- `movie-detail.css` — ডায়ালগের নিজের CSS verbatim `homepage.css` থেকে (hero, grid, poster, chips, player, download বাটন, related grid, overscroll, hover glow, `.dl-backup`), `homepage.css`-এর ঠিক পরে load হয় যাতে cascade order একই থাকে। Site-wide preference override গুলো `shared/theme.css`, `shared/site-shell.css`, `shared/ui-preferences.css`-এই আছে।
- `movie-detail.js` — detail logic (`detailHTML`, `openMovieDetail`, `closeMovieDetail`, `DL_QUALITIES`, `detailClosing` state, cancel/backdrop/close/download/related click binding), `movie-card.js`-এর পরে ও `homepage.js`-এর ঠিক আগে load হয়।

## Interface
`window.DRMMovieDetail`:
- `open(video)` → ডায়ালগ ভরে খোলে, URL-এ `?v=` বসায় (আগের `openMovieDetail`)
- `close()` → animation সহ বন্ধ করে, `?v=` মুছে দেয় (আগের `closeMovieDetail`)
- `init()` → cancel/backdrop/close/download/related binding; `homepage.js` ঠিক আগের জায়গাতেই call করে, তাই init order বদলায়নি
- `html(video)` → detail body-র HTML string (আগের `detailHTML`)

## Dependencies
`movie-detail.js` homepage.js-এর `$`, `esc()`, `thumb()`, `releaseLabel()`, `drmDialogOpen()`, `drmDialogClose()`, `bindDialogScroll()` আর `videos` array ব্যবহার করে (classic script, call-এর সময় resolve হয়), আর related poster ratio-র জন্য `window.DRMMovieCard.fitAll()`।

## যা এখনো homepage.js-এ আছে / What remains
- কার্ড click থেকে detail খোলা (`.video-card` delegation, deep-link `?v=`) আর `[data-close]` বাটনের routing — ওগুলো player/cast/moderation-এর সঙ্গে জড়ানো; এখন শুধু `window.DRMMovieDetail.open/close` call করে।
- `bindDialogScroll()` আর `drmDialogOpen/Close()` — player, cast, section editor-ও ব্যবহার করে, তাই shared হিসেবে homepage.js-এই আছে।
- Cast window (`castDialog`, `openCastWindow`) আলাদা component — এখনো homepage.html/js/css-এ, পরে ভাঙা যাবে।
