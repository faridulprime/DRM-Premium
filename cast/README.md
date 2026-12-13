# Cast / কাস্ট উইন্ডো

কার্ডের actor row-তে tap করলে যে cast window খোলে (TMDB full cast + title-এর description) — আলাদা ফাইলে ভাঙা হয়েছে।
The cast window opened from a card's actor row (full TMDB cast + title description), split into its own files.

## ফাইল / Files
- `cast.html` — `<dialog id="castDialog">` fragment (close বাটন + খালি `#castBody`); middleware `<!--DRM-CAST-->` placeholder-এ বসায় (ASSETS clean path `/cast/cast`, `.html` ছাড়া — `.html` দিলে Cloudflare 308 redirect দেয়, fetch fail করে)।
- `cast.css` — cast window-এর নিজের CSS verbatim `homepage.css` থেকে (`.cast-dialog`, `.cast-grid`, `.cast-member`, `.cast-poster`, `.cast-overview` ইত্যাদি), `homepage.css`-এর ঠিক পরে load হয় যাতে cascade order একই থাকে।
- `cast.js` — cast logic (`castHTML`, `openCastWindow` — `/api/cast` fetch, fallback cast/overview সহ), `movie-detail.js`-এর পরে ও `homepage.js`-এর ঠিক আগে load হয়।

## Interface
`window.DRMCast`:
- `open(id)` → video id দিয়ে cast window ভরে খোলে (আগের `openCastWindow`); homepage.js-এর card click delegation (`.card-cast`, দুই জায়গায়) এটা call করে
- `html(title, year, poster, overview, cast)` → cast body-র HTML string (আগের `castHTML`)

## Dependencies
`cast.js` homepage.js-এর `$`, `esc()`, `drmDialogOpen()` আর `videos` / `pendingVideos` array ব্যবহার করে (classic script, call-এর সময় resolve হয়), আর cast data-র জন্য `/api/cast` fetch করে।

## যা এখনো homepage.js-এ আছে / What remains
- কার্ড click থেকে cast খোলা (`.card-cast` delegation) আর `[data-close]` বাটনের routing — ওগুলো player/detail/moderation-এর সঙ্গে জড়ানো; এখন শুধু `window.DRMCast.open` call করে, close আগের মতোই generic `[data-close]` দিয়ে হয়।
- `bindDialogScroll()` আর `drmDialogOpen/Close()` — player, detail, section editor-ও ব্যবহার করে, তাই shared হিসেবে homepage.js-এই আছে।
- কার্ডের actor row-র markup/CSS (`card-cast`) content-card/movie-card component-এ আছে।

## জানা সমস্যা / Known issue
`openCastWindow`-এ `$( "castDialog" )` / `$( "castBody" )` লেখা আছে `#` ছাড়া, তাই `querySelector` element খুঁজে পায় না আর window খোলে না। Split-এ আচরণ হুবহু রাখা হয়েছে (verbatim move); ঠিক করতে হলে `$("#castDialog")` / `$("#castBody")` করতে হবে।
In `openCastWindow`, `$( "castDialog" )` / `$( "castBody" )` lack the `#`, so `querySelector` finds nothing and the window never opens. Behaviour was preserved verbatim in the split; fixing means using `$("#castDialog")` / `$("#castBody")`.
