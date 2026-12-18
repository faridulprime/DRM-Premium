# Telegram Control Bot (Phase 1)

Remote control room for DRM– Premium, from Telegram. The webhook is a
Cloudflare Pages Function: `functions/telegram.js`, route `POST /telegram`.
Access/audit tables: migration `0033_telegram_bot.sql`
(`telegram_access`, `telegram_grants`, `telegram_audit`).

## Setup (one time)

1. **BotFather:** `/newbot` → name `DRM– Premium Control`, username e.g.
   `drm_premium_control_bot`. Copy the token — never commit it, never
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
   Telegram user id from then on. If a different Telegram account later
   takes one of those usernames, it gets no access.

## Access levels

- **owner** — everything, including `/promote`, `/demote`, granting or
  revoking owner level. Bootstrap owners cannot be revoked.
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

Audio add/delete via GitHub, playlist star rating, pending-upload
push notifications with Approve/Reject buttons, daily report, site
alerts, announcements.




