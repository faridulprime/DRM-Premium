# Messages

All chat CSS lives here (`messages.css`): the `/messages` page, the
homepage Chats panel and the message dock. No other folder may style
`.msg-*` (rendered emoji glyph sizing `.msg-emoji` lives here too
since 2026-12-25,
the composer emoji buttons `.msg-dock-emoji`/`.msg-emoji-btn` live
here since 2026-12-18, the header
Messenger button to `header/`). Chat panel/dock markup and logic live in
`homepage/homepage.html` + `messages/messenger.js` (moved out of `homepage.js` 2026-12-25); the `/messages` page
is `messages.html` + `messages.js` in this folder.
"Find people online" / "People you follow" (7A role-aware) is the
`online-people/` subfolder (own README) —
there is no `/live-users` page (deleted 2026-12-17).
Font everywhere in chat: `"Segoe UI Historic","Segoe UI",Helvetica,Arial,
sans-serif` (Bengali falls back to the system font, e.g. Nirmala UI on
Windows). People without a photo show `assets/icons/default-avatar.svg`.
Every floating chat panel/menu uses the panel shadow system
(root README rule 8).

## Chats panel
- Anchor: the panel starts right below the **Messenger icon**
  (JS `msgPlacePanel` in `messages/messenger.js`, same pattern as the
  notifications bell anchor) — mobile flush under the icon with no
  gap, 8px side gaps, overlaying the audio player/content; desktop
  icon bottom + 4px. Content-height with a JS max-height cap
  (12px left at the screen bottom), the list scrolls inside;
  recomputed on resize/rotate/scroll, clamped to the viewport.
  No fixed `top`/height in CSS — do not reintroduce one.
- Head actions (Options / See all / New message): **40×44px** each,
  padding `6px 4px`, inner **32×32px** hover/open circle, 16px icon,
  no gap between actions. Default background is transparent — only the
  inner circle greys on hover/open/press (never a square background).
- Conversation row: **72px** high, padding/gap 8px, avatar 56px true
  circle, name 15px, preview 13px with `· <time>` at the end. When the
  peer has read your last message, a 16px peer avatar sits at the right
  (hidden if their read receipts are off, server-enforced). Hover/focus
  shows the row `…` (exact 20px dots icon in a 36px circle); hovering
  the `…` itself clears the row hover background so only the `…` circle
  stays grey, while the seen avatar / unread dot stay visible.
- Row `…` menu includes Move to Spam / Restrict (with confirm).
- Per-peer drafts (4A, gallery uiux-errors-10): unsent composer text
  belongs to its peer only — saved live on input and on switch/close,
  restored on open (dock and `/messages` page), deleted on send
  (restored if the send fails). A peer with unsent text shows the
  gallery Draft pill (`.msg-draft-pill`, exact gallery `.pill` values)
  in the name row of both conversation lists. Identity reset clears
  all drafts.

## Chat settings (Chats three-dot menu)
Facebook-style menu; every item really works, no fake toggles:
Message sounds, Do Not Disturb (pauses sound + pop-up, badge stays),
Pop-up new messages, Active Status ON/OFF (OFF deletes the presence row
and `/api/presence` stops publishing — the user truly leaves the online
list), Find people online (staff) / People you follow (member, 7A
role-aware row), Open Inbox, Mark all as read,
Spam / Archived chats / Restricted accounts / Blocked accounts folders
(inside the same panel, with count badges), Message delivery settings
(Read receipts, Enter to send), Help.
Preferences account-sync via `DRMSettings` extra (`chatSounds`,
`chatDnd`, `chatPopup`, `chatActiveStatus`, `chatReadReceipts`,
`chatEnterToSend`). Folder flags live in
`conversation_flags` (spam/restricted from migration
`0027_chat_folders.sql`); precedence blocked > restricted > spam >
archived. Spam/Restricted bring no unread badge, sound or pop-up, and
the restricted sender is not told. Menu surface `#242526`, rows 52px,
36px grey icon circles with 20px icons.

## Message dock
- Desktop **338×455px** (inner column 328px), header exactly **48px**.
- Mobile (≤760px): full-screen sheet — width `100vw`, **50px empty at
  the top and 50px at the bottom**, height `calc(100dvh - 100px)`,
  radius 12. Thread scrolls; composer pinned at the sheet bottom.
  Emoji/GIF/Forward/head menus are width-capped so nothing clips.
- Send icon: exact filled path, 20px, "Press enter to send". Empty =
  disabled grey `#6f7276` + `not-allowed`; with text = accent `#0084ff`.
- Composer left icon group: **40×36px**, padding-inline 4px, one
  **32×36px** GIF button — 3B Honest Composer (gallery
  `uiux-errors-10f`): the fake voice/attach/sticker buttons and their
  "coming soon" notice are deleted whole; only working tools exist
  (GIF, emoji, send), same as the `/messages` full-page composer.
- GIF button opens a panel that takes a GIF **link** (https ending
  `.gif`); it is sent as a message and renders as an inline image,
  preview shows "GIF". There is no image-attachment backend, so GIF
  file upload and GIF search do not exist — do not claim they do.
- Thread peer avatar: **28×28px** true circle on the last message of a
  group, same-size spacer otherwise. A message containing only 👍
  renders as a 48px blue (`#0084ff`) thumbs-up sticker with no bubble;
  previews/quotes show "👍 Like". There is no like quick-send button.
- Hover/focus actions beside a bubble: react / reply / more, exact
  16px `#b0b3b8` icons, transparent buttons (grey circle only on
  hover/focus/open). Incoming actions on the right, outgoing on the left.
  Mobile (≤760px): actions are hidden until that message is tapped
  (`.actions-open` on its row; tapping elsewhere/another message closes).

## Dock head name menu
Clicking the peer name opens a **344×302px** card (`#252728`, radius 12,
panel shadow, tail arrow pointing at the name; mobile
`min(344px,100vw-16px)`) with exactly 7 real items: Open in Messenger
(`/messages?with=<id>`), View profile (`/<username>`), Mute/Unmute
notifications (`conversation_flags.muted` — badge/sound/pop-up off),
Block (confirm, dock closes), Archive/Unarchive chat (dock closes +
toast), Delete chat (**for me only** — bulk-hides via `message_removed`;
the other side still sees everything and a new message brings the chat
back), Report (dedupe + Owner/Moderator notification). Spam/Restrict
are not in this menu; they are in the row `…` menu.

## Message More menu — Remove / Forward / Report
The vertical `…` beside a message opens a **136.25×~121px** card above
the message (flips below if there is no space) with exactly:
- **Remove** — hides the message for me only (`message_removed`,
  migration `0028_message_remove_report.sql`, applied to production).
  Thread, Chats preview/unread, unread count, reply quotes and
  reactions all filter it; the other side still sees it.
- **Forward** — 5A frosted sheet (gallery `uiux-errors-10e`): Recent
  chats + People (`/api/messages/people-search`, 2+ chars, deduped
  against Recent) in both the dock picker and `/messages`, so a new
  follower with no chat yet can receive a forward. Sends through the
  normal send API; block/restrict rules apply server-side.
- **Report** — one report per reporter+message (`message_reports`);
  Owner/Moderators get a notification. Own messages cannot be reported.
The old Copy/Open/Delete menu items are deleted (a delete-for-everyone
API still exists but is not in the menu).

## Link Action Sheet (5B, gallery uiux-errors-10c)
URLs in a message bubble (dock + `/messages` page; previews/quotes
stay plain) render blue/bold tappable links. Tap opens the frosted
sheet — **↗ Open link / ⧉ Copy link / ➤ Forward…** — Forward reuses
the existing forward picker above, sending the link itself.

Thread history (2026-12-18): the dock and `/messages` load the newest
page first (50) and load older pages by cursor when scrolled to the
top; polling merges the latest page without dropping loaded history
or yanking the scroll position. The Chats list is per-peer latest
message + full unread count — one busy chat can no longer push other
conversations out of the list.

Mobile hunt 2026-12-17: confirm dialog lives outside Chats panel; row … visible on touch; body scroll locks while panel/dock open on mobile; Escape closes menus then panel/dock; composer inputs 16px. Mobile composer: tools and send are 40px; the field pill is slimmer at 36px (textarea padding 8px top/bottom) and sits 2px up so field, text, emoji, tools and send share one centre line (send has no margin-bottom on mobile; tool width stays 32px so the tools group fits exactly).

## 4A Glass Compose Sheet + 5A/5B (gallery uiux-errors-10b, 2026-12-26)
- **New message** (Chats panel head + `/messages` rail) opens the
  Glass Compose Sheet for every member: pill people search
  (`/api/messages/people-search`), Recent chats, online dots; tap a
  person → dock (panel) or thread (page). It no longer routes to
  Find people online (that stays in the three-dot menu, 7A role-aware).
  People-search hides banned, suspended, blocked and restricted
  accounts server-side (both directions); send enforces the same.
- **5A One Thread Two Sizes:** `/messages` renders the dock's exact
  rows/classes — hover/tap react/reply/more (Delete/Forward/Report),
  react pop + chips, reply chip + `reply_to_id`, grouping/time
  dividers, Seen avatar + "Seen · time" / Sent status, blue
  `#0084ff` bubble (amber page bubble deleted at the root) and an
  Active now chip.
- **5B Inbox Pro Rail:** conversation search, All / Unread /
  Archived pills (archived loads `?folder=archived`), unread-count
  chip + blue unread dot + bold preview, per-row `···` peer menu
  (Archive/Unarchive, Mute/Unmute, Block/Unblock with confirm) and
  an Undo toast for archive/mute/block.

## 4A Deep Jump Search + 7A Role-Aware Row (gallery uiux-errors-10g)
- **4A:** `/messages` conversation search is server-side across ALL
  messages in the thread (`GET /api/messages/thread-search?with=&q=&offset=`,
  newest-first, 50/page, honest total) — the old loaded-page dim rail
  is deleted. Results list with highlighted snippet; click (or ↑
  older / ↓ newer) loads the window around that message
  (`GET /api/messages/thread?with=&around=<id>`, 25+target+25, no
  Seen-marking) and rings it yellow. While jumped into history,
  polling does not yank back to the latest page; **↓ Latest** (or
  sending) returns, scrolling up loads older pages from the window.
  Participant-only pair, removed-for-me excluded; banned peer, block
  either way, or being restricted by the peer answer the generic
  not-found (a peer I restricted stays searchable in my folder).
- **7A:** the Chats three-dot row is role-aware — staff **Find people
  online** (full list), member **People you follow** (followed people
  online now, Message pill). See `online-people/README.md`.
