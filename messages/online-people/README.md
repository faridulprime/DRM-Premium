# Online People — "Find people online"

Chats panel-এর **Find people online** view: কে কে এখন online, তার premium list।
2026-12-17-এ পুরনো `/live-users` page ডিলিট করে সবকিছু এখানে আনা হয়েছে —
আলাদা page আর নেই, list-টা Chats panel-এর ভেতরেই খোলে।

## কোথায় কী

| File | কাজ |
|---|---|
| `online-people.html` | Panel-এর ভেতরের view + account sheet / Block List / dialog markup। Middleware inject করে: view যায় `<!--DRM-ONLINE-PEOPLE-->`-এ, split marker-এর পরের overlay অংশ যায় `<!--DRM-ONLINE-PEOPLE-OVERLAYS-->`-এ (panel-এর বাইরে, যাতে clip না হয়) |
| `online-people.css` | সব `.op-*` style শুধু এখানে। অন্য folder থেকে `.op-*` style করা যাবে না |
| `online-people.js` | List load/render, account sheet, Block List, সব account action। বাইরে থেকে শুধু `window.DRMOnlinePeople.open() / close() / setQuery(q)` |

## নিয়ম

- **Access আগের page-এর মতোই staff-only** (Owner/Moderator/Admin)। Member/guest
  click করলে panel-এর ভেতরেই message দেখায় — email/guest তথ্য সবার জন্য খোলা হয়নি।
- Person row/name click → সেই user-এর message dock খোলে (নিজের row হলে
  "This is you")। Row-এর **…** → account sheet: Send Message সবার জন্য;
  role change, revoke sessions, suspend/ban/restore, account details,
  activity, copy email — শুধু Owner-এর জন্য (আগের মতোই)।
- **Block List** button শুধু Owner দেখে (Banned/Suspended tabs)।
- Search: Chats panel-এর নিজের search box-ই online list filter করে
  (`homepage.js` query পাঠায় `setQuery()` দিয়ে)।
- Presence heartbeat এখানে নেই — `homepage.js` আগেই `/api/presence` beat করে।
  Chats menu থেকে **Active Status OFF** করলে সেই user এই list-এ আসে না
  (server-side gate, শুধু UI hide নয়)।
- Style panel-এর row language-এর সঙ্গে মেলানো (2026-12-17): 56px avatar,
  8px radius row, 15px name / 13px secondary role text, `#3a3b3c` hover —
  chat row-র পাশে বসলে একই পরিবার মনে হয়।
  List শুধু view খোলা থাকলেই 10s পরপর refresh হয়; presence heartbeat 10s,
  online window 30s (আগে 30s/90s ছিল)।
- Panel-এর head/title/back আর view বদলানো `homepage.js`-এর কাজ
  (`msgPanelShowOnline()`); এই component শুধু নিজের view-এর ভেতরটা জানে।
