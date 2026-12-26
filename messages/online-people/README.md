# Online People — 7A Role-Aware Row

The Chats panel's online view, role-aware (gallery
`uiux-errors-10g` 7A): staff see **Find people online** (everyone),
a member sees **People you follow** who are online now — never the
staff-only dead-end error. The menu row and panel title switch with
the role (`msgOnlineTitle()` in `messages/messenger.js`).
The old `/live-users` page was deleted 2026-12-17; there is no separate
page — the list opens inside the Chats panel.

## Files
| File | Job |
|---|---|
| `online-people.html` | In-panel view + account sheet / Block List / dialog markup. Middleware injects the view at `<!--DRM-ONLINE-PEOPLE-->` and the part after the split marker at `<!--DRM-ONLINE-PEOPLE-OVERLAYS-->` (outside the panel, so overlays are not clipped) |
| `online-people.css` | All `.op-*` styles, only here. No other folder may style `.op-*` |
| `online-people.js` | List load/render, account sheet, Block List, account actions. Outside code calls only `window.DRMOnlinePeople.open() / close() / setQuery(q)` |

## Rules
- **Staff** (Owner/Moderator/Admin) keep the full list via
  `admin/active-users`, same as the old page. **Members** load
  `GET /api/messages/online-following`: people they follow who are
  online now, with banned/suspended and block/restrict (either
  direction) hidden server-side; no email/guest data, no account
  sheet, no Block List. Guests still see "Please sign in first."
- Row/name click opens that user's message dock (own row shows
  "This is you"; guest rows are disabled). Member rows show
  "@username · Active now" + a blue **Message** pill (gallery 7A).
  The staff row **…** opens the account sheet: Send Message for
  staff; role change, revoke sessions, suspend/ban/restore, account
  details, activity and copy email are Owner-only.
- **Block List** (Banned/Suspended tabs) shows only to the Owner.
- Search reuses the Chats panel search box (`homepage.js` passes the
  query via `setQuery()`).
- Presence: heartbeat 10s (in `homepage.js`, `/api/presence`), list
  refresh 10s while the view is open, online window **30 seconds**.
  Active Status OFF in Chat settings removes the user from this list
  server-side, not just in the UI.
- Rows match the Chats row language: 56px true-circle avatar
  (`assets/icons/default-avatar.svg` when no photo), 8px radius,
  15px name / 13px role text, `#3a3b3c` hover.
- Panel head/back and view switching belong to `homepage.js`
  (`msgPanelShowOnline()`); this component only knows its own view.
