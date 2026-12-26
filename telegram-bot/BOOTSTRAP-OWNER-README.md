# Bootstrap Owner Claim — How It Works & How To Re-Enable It

**Read this whole file before touching bootstrap access. It is the only
document you need for this topic.**

Bot: `@DRM_Office_Bot`. Code: `functions/telegram.js`.
Database: production D1 `drmdatabase` (Cloudflare dashboard → Workers &
Pages → D1 → `drmdatabase` → Console, or `wrangler d1 execute`).

---

## What "bootstrap owner" means

Two Telegram usernames are hard-coded in `functions/telegram.js`:

```js
const BOOTSTRAP_OWNERS = ["tf_faridul", "drm_mominur"];
```

The first time one of those usernames messages the bot, that Telegram
account automatically gets **owner level** (everything: `/promote`,
`/deletecard`, `/announce`, granting/revoking owner, …). Access is then
locked to the immutable **telegram_id**, not the username — renaming on
Telegram does not lose access, and the stored username label just
refreshes.

## The one-time rule (added 2026-12-26)

Each bootstrap username may claim owner level **exactly once, ever**.

- The claim is recorded in the D1 table **`telegram_bootstrap_claims`**
  (`username` PRIMARY KEY, `telegram_id`, `claimed_at` epoch seconds;
  migration `migrations/0044_telegram_bootstrap_claims.sql`, also
  created lazily by the code).
- Once a row exists for a username, that username can **never** claim
  again. This is permanent and has no expiry.
- Why: Telegram usernames are reusable. If the owner renames, the old
  name frees up. Before this rule, any stranger who took `@tf_faridul`
  and messaged the bot would have received full owner level. Now they
  get the outsider reply and nothing else.
- Owners who had already claimed before 2026-12-26 were seeded into
  the table automatically on first run (from `telegram_access` rows
  with `granted_by='bootstrap'`). If a bootstrap owner had already
  renamed by then, the code cannot tell which name was theirs, so it
  seeds **all** bootstrap names — fail closed. A still-unclaimed owner
  locked out this way can be let in with `/grant` (below) or by
  re-enabling the claim (below).
- Normal `/grant @username owner` is **not** affected by this table.
  Grants still work exactly as before and are the preferred way to add
  people.

## First: do you actually need to re-enable?

Almost never. Use these instead:

| Situation | Do this |
|---|---|
| Add a new owner/moderator | Existing owner/moderator sends `/grant @theirusername owner` (or `moderator`) in the bot. Activates on their first message. |
| Owner changed Telegram username | Nothing. Access follows telegram_id. |
| Owner lost their Telegram account, has a new one | Another owner/moderator `/grant`s the new username. Then `/revoke` the old one if needed (bootstrap names cannot be revoked by name; revoke by their current username — owner level required to revoke an owner). |
| Nobody has bot access at all (total lockout) | Re-enable the bootstrap claim — steps below. This is the only intended use. |

## How to re-enable a bootstrap claim (total lockout only)

> ⚠️ **Security warning.** Between deleting the claim row and the real
> owner claiming, **anyone** who holds that Telegram username and
> messages the bot becomes full owner. Only do this when the real
> owner personally holds the username right now, is ready to message
> the bot immediately, and you can watch it happen. Never leave a
> claim open "for later". Never do this because someone asked in chat
> claiming to be the owner — verify through a channel you already
> trust.

1. **Confirm the username.** The name must be in `BOOTSTRAP_OWNERS` in
   `functions/telegram.js` (`tf_faridul` or `drm_mominur`). To use a
   different name, edit that array, commit, push, and wait for the
   Cloudflare Pages deploy first.
2. **Check current state** in the D1 console:

   ```sql
   SELECT * FROM telegram_bootstrap_claims;
   SELECT telegram_id, username, level, granted_by FROM telegram_access;
   ```

3. **Remove any stale access row** holding that username under a
   different telegram_id (otherwise the claim is refused as
   "username claimed by a different telegram_id"):

   ```sql
   DELETE FROM telegram_access WHERE username = 'tf_faridul';
   ```

   (Replace `tf_faridul` with the name you are re-enabling. Skip if no
   such row. This removes that old account's bot access entirely.)
4. **Delete the claim row** — this is the switch that re-opens the
   one-time claim:

   ```sql
   DELETE FROM telegram_bootstrap_claims WHERE username = 'tf_faridul';
   ```

5. **Claim immediately.** The real owner, from the Telegram account
   that holds `@tf_faridul`, messages `@DRM_Office_Bot` (e.g.
   `/start`). They get owner level, locked to their telegram_id, and
   a fresh claim row is written automatically — the door closes behind
   them again.
6. **Verify** in the D1 console that both rows now exist with the
   correct telegram_id:

   ```sql
   SELECT * FROM telegram_bootstrap_claims;
   SELECT telegram_id, username, level, granted_by FROM telegram_access;
   ```

   `granted_by` should read `bootstrap` for the new row. Also send
   `/access` in the bot and confirm the list looks right.
7. If the claim does not happen within minutes, **close it again**
   (re-insert the claim row) and investigate — do not leave it open:

   ```sql
   INSERT OR IGNORE INTO telegram_bootstrap_claims(username, telegram_id, claimed_at)
   VALUES ('tf_faridul', NULL, unixepoch());
   ```

## Fresh database (new deployment from scratch)

No special step: with empty `telegram_access` and
`telegram_bootstrap_claims`, each bootstrap username claims owner
level on first contact, once. Apply migrations in order (see
`migrations/manifest.json`); `0044` creates the claims table, and the
code also creates it lazily if the migration has not run yet.

## What not to do

- Do not delete the whole `telegram_bootstrap_claims` table to "reset"
  things — that re-opens **every** bootstrap name at once.
- Do not add usernames to `BOOTSTRAP_OWNERS` casually; every name in
  that array is a standing owner-level door until claimed.
- Do not put the bot token or webhook secret in this repo (see
  `telegram-bot/README.md`).
