# Messages

Messenger page + homepage chat panel/dock-এর সব CSS এখানে (`messages.css`)। অন্য folder থেকে `.msg-*` style করা যাবে না (emoji glyph/button emoji-picker-এর, messenger button header-এর)।

Chats panel-এর **Find people online** view-টা `online-people/` subfolder-এ (নিজের html/css/js + README) — 2026-12-17-এ পুরনো `/live-users` page ডিলিট করে ওখানে আনা হয়েছে।

## Chats three-dot menu = Chat settings (2026-12-17)

Facebook-এর মতো menu, কিন্তু প্রতিটা item আসলেই কাজ করে (fake toggle নেই):
Message sounds (নতুন message এলে pop sound), Do Not Disturb (sound + pop-up
বন্ধ), Pop-up new messages (auto dock খোলা), Active Status ON/OFF (off হলে
`/api/presence` presence publish করে না, online list থেকে সাথে সাথে সরে যায়),
Find people online, Open Inbox, Mark all as read, **Spam / Archived chats /
Restricted accounts / Blocked accounts** folder (একই panel-এর ভেতরে list,
count badge সহ), Message delivery settings (Read receipts, Enter to send,
Who can message you — Everyone / People you follow / No new messages; server
enforce করে), Help।

- Preference গুলো `DRMSettings` extra-তে account-sync হয় (`chatSounds`,
  `chatDnd`, `chatPopup`, `chatActiveStatus`, `chatReadReceipts`,
  `chatEnterToSend`, `chatWhoCanMessage`)।
- Folder flag: `conversation_flags` — muted/archived/blocked আগের,
  **spam/restricted migration 0027**-এ। API column না থাকলে defensive:
  folder খালি + `needsMigration`, action 503 — Chats ভাঙে না।
  Precedence: blocked > restricted > spam > archived।
- Spam/Restricted unread badge/sound/pop-up আনে না। Restricted sender
  জানতে পারে না। Blocked message/follow দুটোই বন্ধ।
- Row `…` menu-তে Move to Spam / Restrict আছে; dock head name menu-তে Facebook-এর মতো ঠিক ৭টা item (Open in Messenger / View profile / Mute notifications / Block / Archive chat / Delete chat / Report), Spam/Restrict নেই।
- Menu markup `homepage/homepage.html`, logic `homepage/homepage.js`,
  style এই folder-এর `messages.css` (`.msg-chat-menu*`)।

- Font (2026-12-17): Chats panel + Chat settings menu Facebook-এর stack —
  `"Segoe UI Historic","Segoe UI",Helvetica,Arial,sans-serif`। Dock, row
  menu, confirm, chat head, notice আর `/messages` page-ও একই stack-এ
  harmonize করা; form control গুলো `font-family:inherit` নেয়। Online
  People overlay গুলো (panel-এর বাইরে) নিজের css-এ একই stack বহন করে।
  Message sounds icon Facebook-এর filled path (viewBox `0 0 20 20`,
  `.msg-chat-menu-icon-fill` — বাকি line icon গুলো stroked-ই থাকে)।

Chats head action (2026-12-17): Options/See-all/New-message প্রতিটা Facebook মাপে **40×44px**, padding `6px 4px`, ভেতরে **32×32px** hover/open circle, 16px icon; actions-এর মাঝে gap নেই। Chat settings menu `#242526`, head ছাড়া সরাসরি row, প্রতিটা row 52px ও 36px grey icon circle-এ 20px icon, submenu chevron 24px SVG, back view-তে 36px circle arrow + 20px title।

Chats row exact (2026-12-17): height 72, padding/gap 8, avatar 56, name 15, preview 13 + time, seen 16 avatar right, hover ... 20 icon. Row hover-এ row background + ... circle; ...-তে hover/focus করলে row background সরে গিয়ে শুধু ... circle grey থাকে, seen avatar/unread dot ডানদিকে দেখা যায়, ... তার বাঁয়ে বসে।

Dock head name menu exact (2026-12-17): peer name click-এ Facebook card **344×302px** (mobile `min(344px,100vw-16px)`), bg `#252728`, radius 12, shadow `0 12px 28px rgba(0,0,0,.2),0 2px 4px rgba(0,0,0,.1)`, উপরে exact tail arrow name-এর দিকে। Item **328×36**, margin-inline 8, padding 8, divider margin 8। সব real: Open in Messenger `/messages?with=`, View profile `/<username>`, Mute/Unmute (`conversation_flags.muted` — badge/sound/pop-up বন্ধ), Block (confirm, dock বন্ধ), Archive/Unarchive (dock বন্ধ + toast), **Delete chat শুধু নিজের জন্য** (`message_removed` bulk-hide; অন্য পাশ দেখে, নতুন message-এ chat ফিরে আসে), Report user (dedupe + Owner/Moderator notification)।

Dock exact (2026-12-17): Facebook মাপে desktop dock **338×455px** (ভেতরের column 328px, দুই পাশে 5px inset), header ঠিক **48px**, body বাকি জায়গা (455−48=407px-এর ভেতরে composer সহ flex), body font Segoe stack 15px। Mobile-এ (≤760px, 2026-12-17 user order) dock full-screen sheet: width `100vw` (left/right 0, side gap নেই), top/bottom **50px** ফাঁকা, height `calc(100dvh - 100px)`, radius 12 সব কোণে, header 48px, thread scroll, composer sheet-এর নিচে pinned। Emoji picker mobile-এ fixed centred `min(340px,100vw-16px)` যাতে clip না হয়; GIF/Forward/head menu আগের max-width + JS clamp-এই fit করে। Minimized chat head আগের মতোই। Send icon dock + `/messages` দুই জায়গাতেই Facebook-এর exact filled path (viewBox 24, 20px), "Press enter to send"; খালি থাকলে disabled grey `#6f7276` + `not-allowed`, text থাকলে accent `#0084ff` + pointer। পুরনো stroke send icon আর `/messages`-এর text Send pill ডিলিট।

Dock message hover actions (2026-12-17): bubble-এর পাশে hover/focus-within-এ react/reply/more (incoming ডানে, outgoing বাঁয়ে), transparent বাটনে hover/focus/open-এ শুধু grey circle। Reply Facebook exact filled path (viewBox 16, 16px, `#b0b3b8`), more vertical dots exact filled path (viewBox 20, 16px, `#b0b3b8`), aria-label "More actions for message from <name>: <text>", aria-haspopup/expanded। More menu message-এর উপরে খোলে (জায়গা না থাকলে নিচে), `#242526` card radius 8 shadow; ভেতরে শুধু real item — Copy message, Open in Messenger, নিজের message-এ Delete message (fake Forward/Remove নেই)। পুরনো stroke reply/more icon আর always-grey circle ডিলিট। `/messages` page-এ hover action ছিল না, সেখানে বদলানোর কিছু নেই।

## Dock message More menu + GIF (2026-12-17)

Message hover-এর reply-এর ডান পাশের vertical `…` menu Facebook exact:
card **136.25×120.95**, message-এর উপরে 15px gap-এ খোলে (জায়গা না থাকলে
নিচে), `drop-shadow(rgba(0,0,0,.2) 0 0 6px)`, item **Remove / Forward /
Report** (120.25 wide, 35 high, margin-inline 8)। পুরনো Copy/Open/Delete
menu item ডিলিট (delete-for-everyone backend API আছে, menu-তে নেই)।

- **Remove** = শুধু নিজের জন্য hide (`message_removed`, migration **0028**,
  prod D1-তে applied+verified 2026-12-17)। Thread, Chats preview/unread,
  unread-count, reply quote — সব জায়গায় filter; অন্য পাশ ঠিকই দেখে।
  Confirm dialog আগে আসে।
- **Forward** = picker (search + existing chats), বেছে নিলে existing send
  API দিয়ে পাঠায় (blocked/who-can-message server rule প্রযোজ্য), toast
  "Forwarded."।
- **Report** = `message_reports`-এ একবারই (UNIQUE reporter+message,
  duplicate হলে "Already reported"), Owner/Moderator-দের notification
  (reporter, reported, message excerpt সহ)। নিজের message report হয় না।
- **React icon** exact supplied two-path, viewBox 20, 16px, `#b0b3b8`,
  aria-label "React with an emoji"।
- **GIF button** exact supplied path, viewBox 16, 20px,
  `rgba(0,112,246,.6)`, dock + `/messages` দুই composer-এই। Image-message
  backend নেই, তাই panel-এ GIF link (https, `.gif`) paste করলে সেটা
  message হিসেবে যায় আর bubble-এ inline image render হয়; preview-তে
  "GIF" দেখায়। File upload নেই (body limit 2000, attachment flow নেই)।
- **Composer left icon group** Facebook exact **136×36**, padding-inline
  4px, চারটা button প্রতিটা **32×36** (mic/image/sticker/GIF); input pill
  আগে shrink করে, mobile-এ group `min(136px,42vw)`।

## Thumbs-up sticker + thread avatar (2026-12-17)

- শুধু `👍` message dock + `/messages` দুই জায়গাতেই Facebook-এর exact
  দুই-path নীল (`#0084ff`) thumbs-up sticker হিসেবে render হয় — viewBox
  16, **48px**, bubble background নেই, aria-label "Like, thumbs up",
  title "Thumbs up sign"। Preview/quote/reply-chip-এ "👍 Like"।
  Composer-এ like quick-send button নেই (send arrow-এর exact empty/ready
  state অপরিবর্তিত রাখা হয়েছে, clutter যোগ হয়নি)।
- Thread-এ peer avatar ঠিক **28×28** circle, `object-fit:cover`, initial
  fallback একই মাপ — dock-এর mini avatar আর `/messages` thread-এর
  incoming row (group-এর শেষ message-এ, বাকিগুলোতে একই মাপের spacer)।

- Panel shadow system (2026-12-17): Chats panel, dock, chat settings, row/head/message menus, Forward/GIF pop cards, confirm card, react pop — সব floating panel-এ `0 12px 28px rgba(0,0,0,.35),0 2px 8px rgba(0,0,0,.25)` + 1px `rgba(255,255,255,.08)` ring, যাতে poster/background থেকে আলাদা বোঝা যায়।
