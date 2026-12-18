/* Telegram control bot webhook — POST /telegram (Phase 1, 2026-12-18).
   Setup + command list: telegram-bot/README.md.
   Secrets (Cloudflare Pages env, never in code):
     TELEGRAM_BOT_TOKEN       BotFather token
     TELEGRAM_WEBHOOK_SECRET  random string, also given to setWebhook
   Every update must carry X-Telegram-Bot-Api-Secret-Token matching the
   webhook secret or it is dropped. Access lives in D1 telegram_access
   (migration 0033), keyed by immutable telegram_id. Bootstrap owners
   claim owner level on first contact by username, then stay locked to
   that telegram_id. Outsiders get a sarcastic reply and no information.
   Adding a feature = one new entry in COMMANDS below (see README). */

import { MOMINUR_VOICE_B64 } from "./mominur-voice.js";

const BOOTSTRAP_OWNERS = ["tf_faridul", "drm_mominur"];

const OUTSIDER_LINES = [
  "🤣 এই bot টা তোমার জন্য না ভাই। এটা DRM– Premium-এর control room, দর্শকদের জন্য গ্যালারি ওইদিকে 👉 drpremium.bond",
  "😏 Nice try. এই দরজায় তোমার নাম নেই। নাম থাকলে bot নিজেই চিনতো।",
  "🙄 Command দিলেই কি রাজা হওয়া যায়? আগে Owner-এর কাছ থেকে access নাও, তারপর এসো।",
  "🤭 তুমি ভুল বাসায় কলিংবেল বাজাচ্ছো। এখানে শুধু আমাদের লোকজন ঢোকে।",
  "😂 Access denied, but thanks for the entertainment. Movie দেখতে চাইলে website-এ যাও।",
];

const nowSec = () => Math.floor(Date.now() / 1000);
const cleanUsername = (v) => String(v || "").trim().replace(/^@/, "").toLowerCase();
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmtDate = (ms) => new Date(ms).toISOString().slice(0, 10);

async function tg(env, method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json().catch(() => ({}));
}
const MENU = {
  keyboard: [
    [{ text: "⏳ Pending Uploads" }, { text: "🏆 Top Categories" }],
    [{ text: "👥 Bot Access" }, { text: "📊 User Report" }],
    [{ text: "👑 Role Control" }, { text: "✉️ Message User" }],
    [{ text: "🎵 Audio" }, { text: "❓ Help" }],
  ],
  resize_keyboard: true,
};
const BUTTON_COMMANDS = {
  "⏳ Pending Uploads": "pending",
  "🏆 Top Categories": "topcat",
  "👥 Bot Access": "access",
  "❓ Help": "help",
};
const BUTTON_PROMPTS = {
  "📊 User Report": "📊 কার report দেখবে?\n<code>/user @siteusername</code>",
  "👑 Role Control": "👑 Role বদলাতে:\n<code>/promote @siteusername admin</code>\n<code>/promote @siteusername moderator</code>\n<code>/demote @siteusername</code>",
  "✉️ Message User": "✉️ Message পাঠাতে:\n<code>/msg @siteusername তোমার message</code>",
  "🎵 Audio": "🎵 Audio add/delete + star rating Phase 2-তে আসছে।",
};
const reply = (env, chatId, text, withMenu) =>
  tg(env, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true,
    ...(withMenu === true ? { reply_markup: MENU } : withMenu ? { reply_markup: withMenu } : {}) });

async function audit(env, actor, action, detail) {
  try {
    await env.DB.prepare(
      "INSERT INTO telegram_audit(id,telegram_id,username,action,detail,created_at) VALUES(?,?,?,?,?,?)"
    ).bind(crypto.randomUUID(), actor.id, actor.username || "", action, String(detail || "").slice(0, 500), nowSec()).run();
  } catch (e) { console.warn("telegram audit failed", String(e?.message || e)); }
}

/* Log a bot-sent message and, at most once per 3 hours per target,
   report delivery to the sender. Telegram gives bots no seen receipt
   and no online status; last_active_at is the closest honest signal. */
async function logSend(env, sender, target, kind, ok, detail) {
  try {
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO telegram_sends(id,sender_id,sender_username,target_id,target_username,kind,ok,detail,created_at) VALUES(?,?,?,?,?,?,?,?,?)"
    ).bind(id, sender.id, sender.username || "", target.id, target.username || "", kind, ok ? 1 : 0, String(detail || "").slice(0, 300), nowSec()).run();
    const last = await env.DB.prepare(
      "SELECT MAX(reported_at) AS r FROM telegram_sends WHERE target_id=? AND reported_at IS NOT NULL"
    ).bind(target.id).first();
    if (last?.r && nowSec() - last.r < 3 * 3600) return;
    const acc = await env.DB.prepare("SELECT last_active_at FROM telegram_access WHERE telegram_id=?").bind(target.id).first().catch(() => null);
    const active = acc?.last_active_at ? new Date(acc.last_active_at * 1000).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" }) : "unknown";
    await reply(env, sender.id,
      `📬 Delivery report — @${esc(target.username || target.id)}\n` +
      `${ok ? "✅ Delivered to Telegram" : "❌ Failed: " + esc(detail)}\n` +
      `👀 Seen: Telegram bots cannot see read receipts\n` +
      `🟢 Last active with bot: ${esc(active)}`);
    await env.DB.prepare("UPDATE telegram_sends SET reported_at=? WHERE id=?").bind(nowSec(), id).run();
  } catch (e) { console.warn("telegram logSend failed", String(e?.message || e)); }
}

async function notify(env, userId, type, videoId, title, body, actorId) {
  try {
    await env.DB.prepare(
      "INSERT INTO notifications(id,user_id,type,video_id,title,body,actor_id,created_at) VALUES(?,?,?,?,?,?,?,?)"
    ).bind(crypto.randomUUID(), userId, type, videoId || null, title, body || "", actorId || null, Date.now()).run();
  } catch (e) { console.warn("telegram notify failed", String(e?.message || e)); }
}

/* Resolve the sender's bot access, claiming bootstrap/pending grants.
   Returns {id, username, level} or null for outsiders. */
async function resolveAccess(env, from) {
  const id = from.id;
  const username = cleanUsername(from.username);
  const byId = await env.DB.prepare("SELECT * FROM telegram_access WHERE telegram_id=?").bind(id).first();
  if (byId) {
    if (username && byId.username !== username) {
      /* Username changed: keep access (locked to id), refresh the label
         unless another row already holds that username. */
      await env.DB.prepare("UPDATE telegram_access SET username=? WHERE telegram_id=?")
        .bind(username, id).run().catch(() => {});
      byId.username = username;
    }
    await env.DB.prepare("UPDATE telegram_access SET last_active_at=? WHERE telegram_id=?").bind(nowSec(), id).run().catch(() => {});
    return { id, username: byId.username || username, level: byId.level };
  }
  if (!username) return null;
  const byName = await env.DB.prepare("SELECT * FROM telegram_access WHERE username=?").bind(username).first();
  if (byName) return null; /* username claimed by a different telegram_id */
  let level = null, grantedBy = "";
  if (BOOTSTRAP_OWNERS.includes(username)) { level = "owner"; grantedBy = "bootstrap"; }
  else {
    const grant = await env.DB.prepare("SELECT * FROM telegram_grants WHERE username=?").bind(username).first();
    if (grant) { level = grant.level; grantedBy = grant.granted_by; }
  }
  if (!level) return null;
  await env.DB.prepare(
    "INSERT INTO telegram_access(telegram_id,username,level,granted_by,created_at) VALUES(?,?,?,?,?)"
  ).bind(id, username, level, grantedBy, nowSec()).run();
  await env.DB.prepare("DELETE FROM telegram_grants WHERE username=?").bind(username).run().catch(() => {});
  await audit(env, { id, username }, "claim_access", `${level} via ${grantedBy}`);
  return { id, username, level, claimed: true };
}

async function siteUser(env, raw) {
  const username = cleanUsername(raw);
  if (!username) return null;
  return env.DB.prepare("SELECT id,username,role,email_verified FROM users WHERE username=? COLLATE NOCASE")
    .bind(username).first();
}
async function siteOwner(env) {
  return env.DB.prepare("SELECT id,username FROM users WHERE role='owner' LIMIT 1").first();
}

const HELP = [
  "🎛 <b>DRM– Premium Control</b>",
  "/pending — pending uploads",
  "/approve &lt;id&gt; · /reject &lt;id&gt;",
  "/user @siteusername — cards, last card, rating",
  "/topcat — top categories by views/downloads",
  "/msg @siteusername text — message a site account",
  "/access — who has bot access",
  "/grant @tgusername [owner|moderator]",
  "/revoke @tgusername",
  "/promote @siteusername admin|moderator|user (owner-level)",
  "/demote @siteusername (owner-level)",
].join("\n");

/* Command registry: name -> {level: 'moderator'|'owner', run(ctx)}.
   ctx = {env, actor, chatId, args, rest}. Return a string to reply. */
const COMMANDS = {
  start: { level: "moderator", run: async ({ actor }) =>
    `👑 Welcome, @${esc(actor.username)} — level: <b>${esc(actor.level)}</b>\n\n${HELP}` },
  help: { level: "moderator", run: async () => HELP },

  delivery: { level: "moderator", run: async ({ env }) => {
    const rows = (await env.DB.prepare(
      "SELECT target_username,kind,ok,created_at FROM telegram_sends ORDER BY created_at DESC LIMIT 10"
    ).all().catch(() => ({ results: [] }))).results || [];
    if (!rows.length) return "📬 No bot-sent messages logged yet.";
    return "📬 <b>Recent deliveries</b>\n" + rows.map(r =>
      `${r.ok ? "✅" : "❌"} @${esc(r.target_username)} · ${esc(r.kind)} · ${new Date(r.created_at * 1000).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}`
    ).join("\n") + "\n\n👀 Seen receipts are not available to Telegram bots.";
  } },

  access: { level: "moderator", run: async ({ env }) => {
    const rows = (await env.DB.prepare(
      "SELECT username,level,granted_by FROM telegram_access ORDER BY level,username").all()).results || [];
    const pending = (await env.DB.prepare(
      "SELECT username,level FROM telegram_grants ORDER BY username").all()).results || [];
    const lines = rows.map(r => `${r.level === "owner" ? "👑" : "🛡"} @${esc(r.username)} — ${esc(r.level)}`);
    for (const p of pending) lines.push(`⏳ @${esc(p.username)} — ${esc(p.level)} (pending first contact)`);
    return lines.length ? lines.join("\n") : "No bot access rows yet.";
  } },

  grant: { level: "moderator", run: async ({ env, actor, args }) => {
    const target = cleanUsername(args[0]);
    const level = (args[1] || "moderator").toLowerCase();
    if (!/^[a-z0-9_]{3,32}$/.test(target)) return "Usage: /grant @tgusername [owner|moderator]";
    if (!["owner", "moderator"].includes(level)) return "Level must be owner or moderator.";
    if (level === "owner" && actor.level !== "owner") return "⛔ Only owner-level can grant owner level.";
    const existing = await env.DB.prepare("SELECT * FROM telegram_access WHERE username=?").bind(target).first();
    if (existing) {
      if (existing.level === "owner" && actor.level !== "owner") return "⛔ Only owner-level can change an owner.";
      await env.DB.prepare("UPDATE telegram_access SET level=?,granted_by=? WHERE telegram_id=?")
        .bind(level, actor.username, existing.telegram_id).run();
    } else {
      await env.DB.prepare(
        "INSERT INTO telegram_grants(username,level,granted_by,created_at) VALUES(?,?,?,?) " +
        "ON CONFLICT(username) DO UPDATE SET level=excluded.level,granted_by=excluded.granted_by"
      ).bind(target, level, actor.username, nowSec()).run();
    }
    await audit(env, actor, "grant", `@${target} ${level}`);
    return existing
      ? `✅ @${esc(target)} is now <b>${esc(level)}</b>.`
      : `✅ @${esc(target)} granted <b>${esc(level)}</b> — it activates when they first message this bot.`;
  } },

  revoke: { level: "moderator", run: async ({ env, actor, args }) => {
    const target = cleanUsername(args[0]);
    if (!target) return "Usage: /revoke @tgusername";
    if (BOOTSTRAP_OWNERS.includes(target)) return "⛔ Bootstrap owners cannot be revoked.";
    const existing = await env.DB.prepare("SELECT * FROM telegram_access WHERE username=?").bind(target).first();
    if (existing && existing.level === "owner" && actor.level !== "owner")
      return "⛔ Only owner-level can revoke an owner.";
    const a = await env.DB.prepare("DELETE FROM telegram_access WHERE username=?").bind(target).run();
    const b = await env.DB.prepare("DELETE FROM telegram_grants WHERE username=?").bind(target).run();
    if (!a.meta.changes && !b.meta.changes) return `@${esc(target)} had no bot access.`;
    await audit(env, actor, "revoke", `@${target}`);
    return `🚪 @${esc(target)} bot access revoked.`;
  } },

  promote: { level: "owner", run: async ({ env, actor, args }) => {
    const role = (args[1] || "").toLowerCase();
    if (!["admin", "moderator", "user"].includes(role))
      return "Usage: /promote @siteusername admin|moderator|user";
    const target = await siteUser(env, args[0]);
    if (!target) return "Site user not found.";
    if (target.role === "owner") return "⛔ The site Owner role cannot be changed.";
    if (target.email_verified !== 1) return "⛔ Email not verified yet — role cannot change.";
    if (role === "user") {
      await env.DB.batch([
        env.DB.prepare("UPDATE users SET role='user' WHERE id=?").bind(target.id),
        env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(target.id),
      ]);
    } else {
      await env.DB.prepare("UPDATE users SET role=? WHERE id=?").bind(role, target.id).run();
    }
    await audit(env, actor, "promote", `@${target.username} ${target.role} -> ${role}`);
    const owner = await siteOwner(env);
    await notify(env, target.id, "message", null, "Your role changed",
      `You are now ${role === "user" ? "a Member" : role[0].toUpperCase() + role.slice(1)} on DRM– Premium.`, owner?.id);
    return `✅ @${esc(target.username)}: ${esc(target.role)} → <b>${esc(role)}</b>`;
  } },

  demote: { level: "owner", run: async (ctx) =>
    COMMANDS.promote.run({ ...ctx, args: [ctx.args[0], "user"] }) },

  user: { level: "moderator", run: async ({ env, args }) => {
    const target = await siteUser(env, args[0]);
    if (!target) return "Usage: /user @siteusername (site user not found)";
    const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM videos WHERE owner_id=?")
      .bind(target.id).first();
    const last = await env.DB.prepare(
      "SELECT title,created_at FROM videos WHERE owner_id=? ORDER BY created_at DESC LIMIT 1")
      .bind(target.id).first();
    /* videos.created_at is epoch ms. Rating: distinct active days in the
       last 30 days (Asia/Dhaka) / 30 * 10. Streak counts consecutive
       active days ending today or yesterday. */
    const since = Date.now() - 30 * 86400000;
    const days = (await env.DB.prepare(
      "SELECT DISTINCT date(created_at/1000,'unixepoch','+6 hours') AS d FROM videos " +
      "WHERE owner_id=? AND created_at>=? ORDER BY d DESC").bind(target.id, since).all()).results || [];
    const rating = (days.length / 30 * 10).toFixed(1);
    const daySet = new Set(days.map(r => r.d));
    let streak = 0;
    const cursor = new Date(Date.now() + 6 * 3600000);
    if (!daySet.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 1);
    while (daySet.has(cursor.toISOString().slice(0, 10))) { streak++; cursor.setUTCDate(cursor.getUTCDate() - 1); }
    return [
      `👤 <b>@${esc(target.username)}</b> (${esc(target.role)})`,
      `🃏 Cards added: <b>${Number(total.n)}</b>`,
      last ? `🆕 Last card: ${esc(last.title)}` : "🆕 Last card: —",
      last ? `📅 Last added: ${fmtDate(Number(last.created_at))}` : "📅 Last added: —",
      `⭐ Rating: <b>${rating}/10</b> (${days.length}/30 active days)`,
      `🔥 Streak: ${streak} day${streak === 1 ? "" : "s"}`,
    ].join("\n");
  } },

  msg: { level: "moderator", run: async ({ env, actor, args, rest }) => {
    const target = await siteUser(env, args[0]);
    const body = rest.replace(/^\S+\s*/, "").trim().slice(0, 2000);
    if (!target || !body) return "Usage: /msg @siteusername your message";
    const owner = await siteOwner(env);
    if (!owner) return "Site owner account not found.";
    if (target.id === owner.id) return "That is the Owner account itself.";
    /* messages.created_at is epoch seconds; notifications is ms. */
    await env.DB.prepare(
      "INSERT INTO messages(id,sender_id,recipient_id,body,created_at,read_at,reply_to_id) VALUES(?,?,?,?,?,NULL,NULL)"
    ).bind(crypto.randomUUID(), owner.id, target.id, body, nowSec()).run();
    await env.DB.prepare("UPDATE conversation_flags SET archived=0 WHERE user_id=? AND peer_id=?")
      .bind(target.id, owner.id).run().catch(() => {});
    await notify(env, target.id, "message", null, "New message", body.slice(0, 140), owner.id);
    await audit(env, actor, "msg", `@${target.username}: ${body.slice(0, 120)}`);
    return `✉️ Sent to @${esc(target.username)}'s site inbox.`;
  } },

  topcat: { level: "moderator", run: async ({ env }) => {
    /* download_clicks.created_at is epoch seconds; event view|download. */
    let rows = [];
    try {
      rows = (await env.DB.prepare(
        "SELECT COALESCE(NULLIF(v.category,''),'Uncategorized') AS category, " +
        "SUM(c.event='view') AS views, SUM(c.event='download') AS downloads " +
        "FROM download_clicks c JOIN videos v ON v.id=c.video_id " +
        "GROUP BY category ORDER BY downloads DESC, views DESC LIMIT 10").all()).results || [];
    } catch (e) {
      if (!/download_clicks|no such table/i.test(String(e?.message || e))) throw e;
    }
    if (!rows.length) return "📊 No download/view data yet.";
    const medals = ["🥇", "🥈", "🥉"];
    return "🏆 <b>Top categories</b>\n" + rows.map((r, i) =>
      `${medals[i] || `${i + 1}.`} ${esc(r.category)} — 👁 ${Number(r.views || 0)} · ⬇ ${Number(r.downloads || 0)}`
    ).join("\n");
  } },

  pending: { level: "moderator", run: async ({ env, chatId }) => {
    const rows = (await env.DB.prepare(
      "SELECT v.id,v.title,v.category,v.created_at,u.username AS uploader FROM videos v " +
      "LEFT JOIN users u ON u.id=v.owner_id " +
      "WHERE COALESCE(v.approval_status,'approved')='pending' ORDER BY v.created_at DESC LIMIT 20").all()).results || [];
    if (!rows.length) return "✅ Nothing pending. Queue is clean.";
    await reply(env, chatId, `⏳ <b>Pending uploads (${rows.length})</b>`);
    for (const r of rows) {
      await reply(env, chatId,
        `• <code>${esc(String(r.id).slice(0, 8))}</code> ${esc(r.title)} (${esc(r.category || "")}) by @${esc(r.uploader || "?")}`,
        { inline_keyboard: [[
          { text: "✅ Approve", callback_data: `approve:${r.id}` },
          { text: "🚫 Reject", callback_data: `reject:${r.id}` },
          { text: "👀 View Card", callback_data: `view:${r.id}` },
        ]] });
    }
    return null;
  } },

  approve: { level: "moderator", run: (ctx) => verdict(ctx, "approved") },
  reject: { level: "moderator", run: (ctx) => verdict(ctx, "rejected") },
};

async function verdict({ env, actor, args }, result) {
  const prefix = String(args[0] || "").trim().toLowerCase();
  if (prefix.length < 4) return `Usage: /${result === "approved" ? "approve" : "reject"} <id-prefix from /pending>`;
  const rows = (await env.DB.prepare(
    "SELECT id,title,owner_id FROM videos WHERE lower(id) LIKE ? AND COALESCE(approval_status,'approved')='pending' LIMIT 2"
  ).bind(prefix + "%").all()).results || [];
  if (!rows.length) return "No pending card with that id.";
  if (rows.length > 1) return "That id prefix matches more than one pending card — use more characters.";
  const target = rows[0];
  /* Same conditional-UPDATE guard as the site API: verdict only from
     pending, so a repeat verdict changes nothing and notifies nobody. */
  const upd = await env.DB.prepare(
    "UPDATE videos SET approval_status=?,published=?,updated_at=? WHERE id=? AND COALESCE(approval_status,'approved')='pending'"
  ).bind(result, result === "approved" ? 1 : 0, Date.now(), target.id).run();
  if (!upd.meta.changes) return "That card is no longer pending.";
  await env.DB.prepare(
    "UPDATE notifications SET read_at=? WHERE video_id=? AND type='pending_upload' AND read_at IS NULL"
  ).bind(Date.now(), target.id).run().catch(() => {});
  const owner = await siteOwner(env);
  if (target.owner_id && target.owner_id !== owner?.id) {
    await notify(env, target.owner_id, result, target.id, target.title,
      result === "approved" ? "Your upload was approved and is now live." : "Your upload was rejected by a moderator.",
      owner?.id);
  }
  await audit(env, actor, result, `${target.id} ${target.title}`);
  return result === "approved"
    ? `✅ Approved — <b>${esc(target.title)}</b> is now live.`
    : `🚫 Rejected — <b>${esc(target.title)}</b>.`;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET) return new Response("not configured", { status: 503 });
  if (request.headers.get("x-telegram-bot-api-secret-token") !== env.TELEGRAM_WEBHOOK_SECRET)
    return new Response("forbidden", { status: 403 });
  let update;
  try { update = await request.json(); } catch { return new Response("bad request", { status: 400 }); }
  if (update.callback_query) {
    const cq = update.callback_query;
    try {
      const actor = await resolveAccess(env, cq.from);
      if (!actor) { await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "Access denied 🤣" }); return new Response("ok"); }
      const [action, id] = String(cq.data || "").split(":");
      if (action === "view" && id) {
        await tg(env, "answerCallbackQuery", { callback_query_id: cq.id });
        const v = await env.DB.prepare(
          "SELECT v.*,u.username AS uploader FROM videos v LEFT JOIN users u ON u.id=v.owner_id WHERE v.id=?"
        ).bind(id).first();
        const chat = cq.message?.chat?.id;
        if (v && chat) {
          const links = (await env.DB.prepare("SELECT quality FROM video_links WHERE video_id=?").bind(id).all().catch(() => ({ results: [] }))).results || [];
          const caption =
            `🎬 <b>${esc(v.title)}</b>\n` +
            `📂 ${esc(v.category || "-")}${v.year ? " · " + esc(v.year) : ""}${v.rating ? " · ⭐ " + esc(v.rating) : ""}\n` +
            `👤 by @${esc(v.uploader || "?")} · ${esc(v.approval_status || "approved")}\n` +
            (links.length ? `⬇️ ${links.map(l => esc(l.quality || "link")).join(", ")}\n` : "") +
            (v.storyline ? `\n${esc(String(v.storyline).slice(0, 600))}` : "");
          const kb = { inline_keyboard: [[
            { text: "✅ Approve", callback_data: `approve:${v.id}` },
            { text: "🚫 Reject", callback_data: `reject:${v.id}` },
          ]] };
          const poster = v.poster_url || v.thumbnail_url || v.image_url;
          if (poster && /^https:\/\//.test(poster)) {
            const pr = await tg(env, "sendPhoto", { chat_id: chat, photo: poster, caption, parse_mode: "HTML", reply_markup: kb });
            if (!pr.ok) await reply(env, chat, caption, kb);
          } else await reply(env, chat, caption, kb);
        }
      } else if ((action === "approve" || action === "reject") && id) {
        const out = await verdict({ env, actor, args: [id] }, action === "approve" ? "approved" : "rejected");
        await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: action === "approve" ? "Approved ✅" : "Rejected 🚫" });
        if (cq.message?.chat?.id) await reply(env, cq.message.chat.id, out);
      } else {
        await tg(env, "answerCallbackQuery", { callback_query_id: cq.id });
      }
    } catch (e) { console.error("telegram callback error", String(e?.message || e)); }
    return new Response("ok");
  }
  const message = update.message || update.edited_message;
  const from = message?.from, chatId = message?.chat?.id, text = String(message?.text || "").trim();
  if (!from || !chatId || !text) return new Response("ok");
  try {
    const actor = await resolveAccess(env, from);
    if (!actor) {
      const line = OUTSIDER_LINES[Math.abs(from.id + Math.floor(Date.now() / 60000)) % OUTSIDER_LINES.length];
      await reply(env, chatId, line);
      return new Response("ok");
    }
    if (BUTTON_PROMPTS[text]) { await reply(env, chatId, BUTTON_PROMPTS[text], true); return new Response("ok"); }
    const effective = BUTTON_COMMANDS[text] ? "/" + BUTTON_COMMANDS[text] : text;
    const match = effective.match(/^\/([a-z0-9_]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i);
    if (!match) { await reply(env, chatId, HELP, true); return new Response("ok"); }
    const name = match[1].toLowerCase();
    const rest = (match[2] || "").trim();
    const cmd = COMMANDS[name];
    if (!cmd) { await reply(env, chatId, `Unknown command /${esc(name)}.\n\n${HELP}`); return new Response("ok"); }
    if (cmd.level === "owner" && actor.level !== "owner") {
      await reply(env, chatId, "⛔ Owner-level only.");
      return new Response("ok");
    }
    const out = await cmd.run({ env, actor, chatId, args: rest ? rest.split(/\s+/) : [], rest });
    if (out) await reply(env, chatId, out, ["start","help"].includes(name));
    if (name === "start" && actor.claimed && actor.username === "drm_mominur") {
      try {
        const bin = Uint8Array.from(atob(MOMINUR_VOICE_B64), c => c.charCodeAt(0));
        const form = new FormData();
        form.append("chat_id", String(chatId));
        form.append("voice", new Blob([bin], { type: "audio/mpeg" }), "voice.mp3");
        const vr = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendVoice`, { method: "POST", body: form });
        const vd = await vr.json().catch(() => ({}));
        await audit(env, actor, vd.ok ? "mominur_voice_sent" : "mominur_voice_failed", vd.ok ? "voice welcome delivered" : String(vd.description || vr.status));
        const ownerRow = await env.DB.prepare("SELECT telegram_id,username FROM telegram_access WHERE username='tf_faridul'").first().catch(() => null);
        if (ownerRow) await logSend(env, { id: ownerRow.telegram_id, username: ownerRow.username }, actor, "voice", !!vd.ok, vd.description || "");
      } catch (e) {
        console.warn("mominur voice failed", String(e?.message || e));
        await audit(env, actor, "mominur_voice_failed", String(e?.message || e)).catch(() => {});
      }
    }
  } catch (e) {
    console.error("telegram bot error", String(e?.message || e));
    await reply(env, chatId, "⚠️ Something broke on my side. Try again in a moment.").catch(() => {});
  }
  return new Response("ok");
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.searchParams.get("setup") === "webhook") {
    const env = context.env;
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/setWebhook`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: "https://drmpremium.bond/telegram", secret_token: env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ["message", "callback_query"], drop_pending_updates: false }),
    });
    const data = await r.json().catch(() => ({}));
    return Response.json({ ok: !!data.ok, description: data.description || null });
  }
  return new Response("DRM– Premium Telegram control bot webhook.", { status: 200 });
}
