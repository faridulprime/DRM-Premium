# Notifications / নোটিফিকেশন

The bell panel, polling and moderation approve/reject live here.
One component = this folder only; do not add its rules to
shared/header/homepage CSS.

## Files
- `notifications.html` — panel + detail dialog markup; middleware
  injects it at `<!--DRM-NOTIFICATIONS-->`.
- `notifications.css` — all panel/detail CSS, loaded after
  `homepage.css`. Panel rules are scoped to
  `body:is(.home-page,.public-profile-page)`.
- `notifications.js` — load/render/poll/approve/reject/options logic,
  loaded after `homepage.js`. Self-contained (own `notif$`/`notifEsc`/
  `notifToast`), so the same component serves the homepage bell and the
  public-profile bell — no duplicate logic.

API: `functions/api/[[path]].js`. DB: `migrations/0022_notifications.sql`.
Polling every 15s (unless the user turned Auto-refresh off, below).
- **6A New Pill Freeze:** while the panel is open, polling never
  re-renders the list (focus/scroll untouched); new items wait behind
  the `↑ N new` pill above the list and merge on pill tap (scroll to
  top). Badge/profile dot still update live. Opening the panel and
  action refreshes merge immediately.

## Behaviour
- **Panel anchor:** the panel top is measured from the **bell icon**
  rect on every width (mobile flush under the icon, desktop icon
  bottom + 4px), recomputed on resize/rotate/scroll. It overlays the
  audio player/content. Do not anchor it to the whole header — that
  dropped the panel under the audio player on mobile.
- **Mobile:** content-height card flush under the bell icon, 8px gap on
  both screen sides, no top gap, 12px rounded corners on all four
  corners; the list scrolls inside past the max-height cap. It never
  takes the whole screen.
- **Desktop:** 360px card, title + `…`, All/Unread/Needs-action
  segment (below), date-group
  headings (e.g. "Just now", "16 December 2025"), 56px avatar + 28px
  type badge, one flowing 15px text block (bold @username + regular
  text), short time (`4h`/`1d`, blue when unread), row `…` on hover.
  Actor without a photo shows `assets/icons/default-avatar.svg`.
- **Badge:** hidden at zero unread — the badge `display` lives in CSS,
  never inline (inline `display:grid` beat `[hidden]` and showed a
  red "0"). No blue tap flash on mobile; pressed = desktop hover grey,
  open = icon `#5aa7ff` on dark-blue `#243a52`.
- **Three-dot menu:** Mark all as read; Notification settings (in-panel
  sub-view with real **Unread badge** and **Auto-refresh** toggles,
  account-synced via `DRMSettings` extra `notifBadge` /
  `notifAutoRefresh`); Open Notifications (resets filter/search,
  reloads the full list). Menus close on outside click / panel close.
- Panel, options menu, settings sub-view, row menu and detail card all
  use the panel shadow system (root README rule 8).
- **Whole-row routing (5A, gallery uiux-errors-10):** clicking
  anywhere on a row routes by type and marks it read — follow →
  actor profile; pending upload/edit and rejected → moderation detail
  dialog (Approve/Reject/Undo unchanged, buttons stopPropagation and
  never route); `follower_upload` (8A new-upload, batched per
  uploader, mute-aware) and approved/other card notifications → card detail
  (`DRMContentDetail.open`, fallback `/?v=<id>`); message/reply →
  that peer's thread (dock on homepage, else `/messages?with=<id>`);
  other actor notifications → actor profile. Avatar and name are
  profile links inside the row. Title and row-menu Open route the
  same way.
- **Frosted Undo Toast (10A, gallery `uiux-errors-10e`):** Delete,
  Mark-all-read and Reject look instant but the server call is
  delayed 6s behind the frosted toast (timer bar); Undo cancels it
  before anything is sent — deleted row returns at its exact index,
  mark-all restores every previous `read_at`. Polling/search during
  the window cannot resurrect the row or unread state; pagehide
  still sends via `sendBeacon`; a second action commits the first;
  identity reset cancels without sending.
- The public-profile bell is an exact copy of the homepage desktop bell
  and shows only when signed in (guests get no bell). Opening the bell
  panel on the homepage closes the Messenger panel.

Mobile hunt 2026-12-17: row … visible on touch (36px), mobile close button in head, polling skips while a row menu is open.

## 6A Deep Search (gallery uiux-errors-10b, 2026-12-26)
Search runs server-side across **all** notifications:
`GET /api/notifications?q=<text>&unread=1&offset=<n>` matches
title/body/type, card title/category and actor username/name;
response adds `search_total` (every match) while `total` stays the
full count. The panel shows the gallery progress ring while
searching, a "N matches across all M notifications" line, `<mark>`
highlights, and an honest empty state only after the server
answers. "See previous" pages through server matches. The search
toggle/bar root `display:none` (unreachable on every width) was
deleted; the bar is the gallery pill on desktop and mobile.

## 10A Needs-Action Segment (gallery uiux-errors-10g, 2026-12-26)
Owner/Moderator (the roles pending/report notifications are sent
to) see a third segment beside All/Unread: **Needs action** with a
live yellow count. It lists still-actionable pending upload/edit
notifications (read or not — decided ones drop out by state) plus
unread report-family rows. `GET /api/notifications?action=1`
filters server-side across all notifications (same predicate as
`notifNeedsAction()` in `notifications.js`); every response also
carries `action_total` for the count, kept live through polling,
verdicts, mark read/unread, delete and mark-all (undo restores).
Non-staff never see the segment. Segment styles are the gallery
`.seg` values at the root `.notif-filters`/`.notif-pill` rules.

## 8A Honest Label (gallery uiux-errors-10h)

The old header "See all" reset the list to 8 rows — deleted. Below
the list a blue toggle says exactly what it does: **Show all N
notifications** (N = the current view's true total: full total,
server unread count, or search/action match count) fetches every
remaining page of that view and shows all N; **Show less** returns
to the first 8. Filter/search/segment never changes from the
toggle. All/Unread/Needs-action segments and See-previous batch
loading are unchanged.
