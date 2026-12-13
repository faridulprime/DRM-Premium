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
