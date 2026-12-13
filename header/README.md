# Header / হেডার

হোমপেজের হেডার এখন এই ফোল্ডারেই থাকে। The homepage header lives here now.

## ফাইল / Files

- `header.html` — হেডারের পুরো markup (menu button, logo, search, audio player, login form, account controls: brush/upload/messenger/notification/profile icons)। `homepage/homepage.html`-এ শুধু `<!--DRM-HEADER-->` placeholder আছে; `functions/_middleware.js` সার্ভ করার সময় এখান থেকে markup বসিয়ে দেয় (server-side injection, build step নেই)।
- `header.css` — হেডারের critical CSS (আগে homepage.html-এর inline `<style id="hdrCritical">`-এ ছিল)। Middleware এটাকে ঠিক আগের জায়গাতেই inline বসায়, তাই cascade order আর first paint/flicker আগের মতোই।
- `header.js` — হেডারের init: `<head>`-এ signed-in state restore (আগের inline script) আর হেডারের পরে role badge/avatar/initial বসানো (আগের দ্বিতীয় inline script)। homepage.html দুই জায়গাতেই এই ফাইল load করে, ঠিক যেখানে inline script দুটো ছিল।

## এখনো অন্য জায়গায় যা আছে / What still lives elsewhere

- Header-এর click wiring (menu toggle, messenger/notification panel, profile drawer, header login submit, setSignedIn) এখনো `homepage/homepage.js`-এ — এগুলো sidebar/panel/drawer-এর সঙ্গে গভীরভাবে জড়িত, আলাদা করলে initialization order ভাঙার ঝুঁকি আছে। পরে ধাপে ধাপে সরানো হবে।
- বাকি পেজগুলোর (upload/messages/live-users/profile/public-profile/signup/poster-finder) নিজস্ব header copy এখনো তাদের নিজের html ফাইলেই আছে — একটা একটা করে এই ফোল্ডারের header ব্যবহারে আনা হবে।
- Header-এর বাকি style `shared/site-shell.css`-এ আছে (সব পেজের shared shell)।

## নিয়ম / Rules

- হেডারের markup বদলাতে হলে শুধু `header.html` বদলাও; homepage.html-এ header markup আবার বসিও না।
- Placeholder দুটো (`<!--DRM-HEADER-->`, `<!--DRM-HEADER-CSS-->`) মুছো না — middleware এগুলো খুঁজেই injection করে।
