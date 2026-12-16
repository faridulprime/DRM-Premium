# Emoji picker

Shared Facebook-style emoji system for the chat dock (homepage) and `/messages`.
Data: `/assets/emoji/emoji.json` + PNG artwork; messages store plain Unicode.

Picker exact Facebook measurements: **340×313** popover (301px card + 12px
tail arrow, exact supplied path, fill `#252728`), card background `#252728`,
radius 12px, shadow `0 12px 28px rgba(0,0,0,.2), 0 2px 4px rgba(0,0,0,.1)`.
Search row 340×36, padding-inline 8px, "Search emoji" pill filters by name.
Emoji grid area 340×265, 8 per row, sections Recently Used (localStorage,
only when non-empty) then Smileys & People, Animals & Nature, Food & Drink,
Activities, Travel & Places, Objects, Symbols, Flags. Bottom category bar
smooth-scrolls to sections with scroll-spy highlight. Mobile width
`min(340px,100vw-16px)`, height viewport-safe. Insert dispatches `input`
event so send-button ready state updates.
