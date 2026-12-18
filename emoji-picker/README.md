# Emoji picker

Shared Facebook-style emoji picker for the chat dock (homepage) and
`/messages`. Data: `/assets/emoji/emoji.json` + PNG artwork (GitHub
binaries); messages store plain Unicode. Category order data is
`/assets/emoji/order.json` beside `emoji.json`. The picker loads both
files from `/assets/emoji/`; keep this folder focused on picker UI code.

Exact measurements: **340×313** popover (301px card + 12px tail arrow),
card background `#252728`, radius 12px. Search row 340×36,
padding-inline 8px; "Search emoji" filters by name. Grid area 340×265,
8 emoji per row; sections Recently Used (localStorage, only when
non-empty), then Smileys & People, Animals & Nature, Food & Drink,
Activities, Travel & Places, Objects, Symbols, Flags. The bottom
category bar smooth-scrolls to sections with scroll-spy highlight.
Inserting an emoji dispatches an `input` event so the send-button
ready state updates.

Shadow: the panel shadow system (`0 12px 28px rgba(0,0,0,.35),
0 2px 8px rgba(0,0,0,.25)` + 1px `rgba(255,255,255,.08)` ring); the
tail's drop-shadow matches. On mobile the picker is fixed and centred
at `min(340px,100vw-16px)` with a viewport-safe height, so it never
clips outside the screen or the full-width mobile dock.

Mobile hunt 2026-12-17: load failure shows retry message; search input 16px; short-landscape picker capped to dvh.
