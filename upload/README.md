# Upload / আপলোড

Upload Studio পেজ (`/upload`)। আগে সব এক ফাইলে ছিল, এখন ভাগ করা।

| ফাইল | কী আছে |
|---|---|
| `upload.html` | শুধু markup (header placeholder সহ) |
| `upload.css` | পেজের সব CSS (আগে inline `<style>`) |
| `upload.js` | মূল অংশ: auth, data, render, badges/date/country, publish — **সবার আগে লোড হয়** |
| `upload-automation.js` | Title suggestions/check, link থেকে language/format/quality/title auto-detect |
| `languages.js` | Languages panel (chips + audio formats) |
| `poster-rail.js` | Alternative posters rail |
| `cast.js` | Actor suggestions, character photo crop, আর init — **সবার শেষে লোড হয়** |
| `drmfinder.html` | Poster Finder পেজ (`/drmfinder`, পুরনো `/poster-finder` URL-ও চলে) — শুধু markup |
| `drmfinder.css` | Poster Finder-এর সব CSS |
| `drmfinder.js` | Poster Finder-এর search/copy logic (`/api/poster-search`) |

## নিয়ম / Rules

- Script load order বদলানো যাবে না: `upload.js` → `upload-automation.js` → `languages.js` → `poster-rail.js` → `cast.js`। সব classic script, একই global/lexical scope ভাগ করে (`state`, `$`, `render()` ইত্যাদি)।
- init (`renderAltRail();render();`) `cast.js`-এর শেষে, কারণ ওটা সবার শেষে লোড হয়।
- নতুন ফাংশন যোগ করলে যেই ফাইলের বিষয়, সেখানেই রাখো।

## Category / ক্যাটাগরি (2026-12-14)
- Details section-এ Category field: `/api/categories` থেকে dropdown, নতুন নাম type করলে upload-এর সময় instant তৈরি হয়।
- Title select করলে `/api/movie-details`-এর `suggested_category` auto-set হয় (TMDB: Animation+Japanese=Anime, Documentary genre=Documentary, TV=TV Show, নাহলে Movie)। User নিজে বদলালে manual choice থাকে; নতুন title নিলে reset।
- DB: migration `0023_categories.sql` (categories.slug + videos.category_slug, seed Movie/Anime/Web Series/TV Show/Documentary) — prod-এ আগে apply, তারপর code deploy।

## Storyline / Runtime / Cast (2026-12-14)
- `/api/movie-details` (TMDB) থেকে overview, runtime, top cast (সর্বোচ্চ ৮ জন, নাম+character+photo) auto আসে; publish-এর সময় `storyline`, `runtime`, `cast[]` পাঠানো হয়, API `videos.storyline/runtime/cast_json`-এ save করে (migration `0024_storyline_runtime_cast.sql`)।

## Backfill পুরনো ভিডিওর জন্য (2026-12-14)
- পুরনো ভিডিওতে storyline/runtime/cast না থাকলে Owner চালাতে পারবেন:
  `POST /api/admin/videos/<video-id>/backfill` (Owner login/session সহ)।
- TMDB থেকে শুধু **খালি** field ভরে: storyline, runtime, cast_json, আর খালি থাকলে actor_name/actor_photo। ভরা field ছোঁয় না।
- Body ঐচ্ছিক: `{"force":true}` দিলে overwrite, `{"title":"...","year":"2026"}` দিলে search override (stored final title থেকে base title+year নিজে বের করে)।
- Migration `0024` apply না থাকলে 409 ফেরত দেয়। সব ভরা থাকলে `alreadyComplete:true`।
- Note: `PUT /api/admin/videos/:id`-ও storyline/runtime/cast নেয়, কিন্তু YouTube ID বাধ্যতামূলক বলে link-only ভিডিওতে backfill-ই পথ।
