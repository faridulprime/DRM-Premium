# Telegram Control Bot (@DRM_Office_Bot)

Remote control room for DRM– Premium, from Telegram. The webhook is a
Cloudflare Pages Function: `functions/telegram.js`, route `POST /telegram`.
Access/audit tables: migration `0033_telegram_bot.sql`
(`telegram_access`, `telegram_grants`, `telegram_audit`).

## Setup (one time)

1. **BotFather:** `/newbot` → name `DRM– Premium Control`, username e.g.
   `DRM_Office_Bot` (display name DRM– Office. </>). Copy the token — never commit it, never
   paste it in chat.
2. **Apply migration** `0033_telegram_bot.sql` to production D1
   (`drmdatabase`) before first use.
3. **Cloudflare Pages secrets** (project `drm-premium`, Production —
   and Preview if testing there):
   - `TELEGRAM_BOT_TOKEN` — the BotFather token
   - `TELEGRAM_WEBHOOK_SECRET` — a long random string you invent
4. **Deploy**, then register the webhook (replace both placeholders):

   ```
   curl "https://api.telegram.org/bot<TOKEN>/setWebhook" \
     -d "url=https://drmpremium.bond/telegram" \
     -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>" \
     -d "allowed_updates=[\"message\"]"
   ```

   The function rejects any update whose
   `X-Telegram-Bot-Api-Secret-Token` header does not match
   `TELEGRAM_WEBHOOK_SECRET`.
5. **First contact:** `@TF_Faridul` and `@DRM_Mominur` message the bot
   (`/start`). They auto-claim **owner** level, locked to their
   Telegram user id from then on. The claim is **one-time only**
   (`telegram_bootstrap_claims`, migration 0044): if a different
   Telegram account later takes one of those usernames — e.g. after
   the owner renames — it gets no access, ever. Re-enabling a claim
   (total lockout only) is a manual DB operation documented in
   **[BOOTSTRAP-OWNER-README.md](BOOTSTRAP-OWNER-README.md)** — read
   that file first; it is self-contained.

## Access levels

- **owner** — everything, including `/promote`, `/demote`, granting or
  revoking owner level. Bootstrap owners cannot be revoked by their
  bootstrap name, and their one-time claim never re-opens on its own
  (see [BOOTSTRAP-OWNER-README.md](BOOTSTRAP-OWNER-README.md)).
- **moderator** — everything else, including granting/revoking
  moderator level.
- **outsiders** — a rotating sarcastic reply, no information.

`/grant @tgusername [owner|moderator]` works before that person has
talked to the bot: the grant waits in `telegram_grants` and is claimed
(locked to their Telegram id) on first contact.

## Commands

| Command | Level | What it does |
|---|---|---|
| `/start`, `/help` | moderator | Command list |
| `/access` | moderator | Who has bot access (+ pending grants) |
| `/grant @tg [owner\|moderator]` | moderator* | Give bot access (*owner grant needs owner) |
| `/revoke @tg` | moderator* | Remove bot access (*owner revoke needs owner) |
| `/promote @site admin\|moderator\|user` | owner | Change a site account's role (site Owner protected; demoting to user kills sessions) |
| `/demote @site` | owner | Same as `/promote @site user` |
| `/user @site` | moderator | Cards added, last card + date, rating (active days last 30d ÷ 30 × 10), streak |
| `/msg @site text` | moderator | Sends a site inbox message from the Owner account + notification |
| `/topcat` | moderator | Top categories by gateway views/downloads |
| `/pending` | moderator | Pending uploads with short ids |
| `/approve <id>` / `/reject <id>` | moderator | Moderation verdict (only from pending; uploader notified) |
| `/report` | moderator | Today's views/downloads/uploads/pending/users + top downloads (Asia/Dhaka) |
| `/search title words` | moderator | Find cards by title (short ids for deletecard) |
| `/deletecard <id>` | owner | Delete a card + its links, confirm-button first |
| `/announce text` | owner | Notification to all site users |
| `/recruitment` | anyone | Recruitment 2027 launch post (cover + Apply button) |
| `/applications` | moderator | Pending Recruitment 2027 applications with Approve/Reject |
| `/launchpost` | owner | One-time launch broadcast to everyone who started the bot, plus one post to each official channel (@DRM_Premium, @DRM_Backup) where the bot is admin with Post Messages rights; deduped in `telegram_channel_launch`, never double-posts. The channel post also fires automatically on any `/start` while applications are open, or via `GET /telegram?channelpost=launch` (fixed content, once per channel, 5-minute failed-attempt cooldown) |
| `/audio` | owner | Playlist (design 07 Podium Sections): numbered 01.. same order as website, — TOP 3 — / — MORE TRACKS — separators, tap title opens 🥇🥈🥉 + Clear/Delete text buttons, rank swaps with the displaced track, Upload/Add-by-link buttons prefill the type bar |
| `/addaudio Title \| https://link` | owner | Add a track by link |
| send audio file | owner | Add track file to GitHub `audio/` (max 20 MB, needs `GITHUB_TOKEN` Pages secret: fine-grained, this repo only, Contents read/write) |

Every mutating command writes a `telegram_audit` row.

## Adding a feature

Add one entry to the `COMMANDS` registry in `functions/telegram.js`:

```js
mycommand: { level: "moderator", run: async ({ env, actor, args, rest }) => {
  // env.DB is D1; actor = {id, username, level}
  // return a string to reply (HTML parse mode), or null for silence
  return "done";
} },
```

Rules that keep Phase 2+ safe:

- Mutating commands call `audit(env, actor, "action", "detail")`.
- Time units differ per table: `videos.created_at` and
  `notifications.created_at` are **epoch ms**; `messages.created_at`,
  `download_clicks.created_at` and the telegram tables are **epoch
  seconds**.
- Never put the bot token (or any secret) in code or in this repo.
- Destructive actions should ask for confirmation first (inline
  keyboard) — Phase 2 audio delete will set that pattern.

## Planned (Phase 2+)

Site-down / copyright alerts. (Audio add/delete + star rating
landed 2026-12-25; file add/delete on GitHub needs the
`GITHUB_TOKEN` Pages secret, link add and rank work without it.) (Daily report, announcements, search and card
delete landed 2026-12-19; pending cards already carry poster,
quality-link copy/update and Approve/Reject/View Card buttons.)





## Future: coding from Telegram (owner decision, 2026-12-25)

The `GITHUB_TOKEN` Pages secret is a fine-grained token scoped to
**this repository only** with maximum repository permissions
(read/write). It exists so the bot can upload/delete audio files
in `audio/` today.

Owner decision recorded 2026-12-25: when we judge it necessary,
we will also do coding work from Telegram through this same token
(create/edit/delete files in this repo via the GitHub Contents
API). The token is only the key — each capability still needs its
own bot command in `functions/telegram.js`. Any future code
edit/delete command MUST have a confirmation step and an audit
row; never a one-tap destructive action. The token value lives
only as a Cloudflare Pages secret, never in this repo or chat.

## Bot setup (Owner only)

The setup endpoints require the webhook secret — without it they
return 403. To re-run setup, open in a browser (replace the
placeholder with the `TELEGRAM_WEBHOOK_SECRET` value from Cloudflare
Pages environment variables; never commit or share the real value):

- `https://drmpremium.bond/telegram?setup=all&secret=<TELEGRAM_WEBHOOK_SECRET>`
- `https://drmpremium.bond/telegram?setup=webhook&secret=<TELEGRAM_WEBHOOK_SECRET>`
- `https://drmpremium.bond/telegram?setup=photo&secret=<TELEGRAM_WEBHOOK_SECRET>`
