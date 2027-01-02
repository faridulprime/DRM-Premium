/* Recruitment Program 2027 — shared by the site API
   (functions/api/[[path]].js, /api/developer) and the Telegram
   control bot (functions/telegram.js) so the apply/verdict rules
   exist exactly once. Tables are created lazily here and also
   declared in migrations/0048_recruitment_applications.sql.
   Applications: 1–31 January 2027, Asia/Dhaka. The deadline is
   the end of 31 January in Dhaka = 2027-01-31T18:00:00Z. */
export const RECRUIT_DEADLINE_MS = Date.UTC(2027, 0, 31, 18, 0, 0);
export const RECRUIT_SEATS = { admin: 500, moderator: 50 };
export const recruitOpen = () => Date.now() < RECRUIT_DEADLINE_MS;
export const escHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let ready = false;
export async function ensureRecruitment(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS recruitment_applications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      position TEXT NOT NULL CHECK (position IN ('admin','moderator')),
      full_name TEXT NOT NULL,
      experience TEXT NOT NULL DEFAULT '',
      availability TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      telegram_username TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','approved','rejected','withdrawn')),
      created_at INTEGER NOT NULL,
      decided_at INTEGER,
      decided_by TEXT
    )`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_recruit_user ON recruitment_applications(user_id, created_at DESC)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_recruit_pending ON recruitment_applications(status, created_at)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_recruit_tg ON recruitment_applications(telegram_username, status)"),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS telegram_launch_sent (
      telegram_id INTEGER PRIMARY KEY,
      sent_at INTEGER NOT NULL
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS telegram_channel_launch (
      channel TEXT PRIMARY KEY,
      message_id INTEGER,
      sent_at INTEGER NOT NULL
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS telegram_channel_attempt (
      channel TEXT PRIMARY KEY,
      attempted_at INTEGER NOT NULL
    )`),
  ]);
  /* Launch-post format version: v1 was a summary caption, v2 is
     the exact full launch text. Existing channel rows are v1. */
  await env.DB.prepare("ALTER TABLE telegram_channel_launch ADD COLUMN version INTEGER NOT NULL DEFAULT 1").run().catch(() => {});
  await env.DB.prepare("ALTER TABLE telegram_channel_launch ADD COLUMN text_message_id INTEGER").run().catch(() => {});
  ready = true;
}

export async function seatCounts(env) {
  await ensureRecruitment(env);
  const rows = (await env.DB.prepare(
    "SELECT position, COUNT(*) AS n FROM recruitment_applications WHERE status='approved' GROUP BY position"
  ).all()).results || [];
  const approved = { admin: 0, moderator: 0 };
  for (const r of rows) if (r.position in approved) approved[r.position] = Number(r.n) || 0;
  return {
    admin: { total: RECRUIT_SEATS.admin, approved: approved.admin, remaining: Math.max(0, RECRUIT_SEATS.admin - approved.admin) },
    moderator: { total: RECRUIT_SEATS.moderator, approved: approved.moderator, remaining: Math.max(0, RECRUIT_SEATS.moderator - approved.moderator) },
  };
}

export async function notifyUsers(env, userIds, type, title, body, actorId) {
  const now = Date.now();
  for (const uid of [...new Set((userIds || []).filter(Boolean))]) {
    try {
      await env.DB.prepare(
        "INSERT INTO notifications(id,user_id,type,video_id,title,body,actor_id,created_at) VALUES(?,?,?,NULL,?,?,?,?)"
      ).bind(crypto.randomUUID(), uid, type, title, body || "", actorId || null, now).run();
    } catch (e) { console.warn("recruitment notify failed", String(e?.message || e)); }
  }
}

export async function staffSiteIds(env) {
  const rows = (await env.DB.prepare(
    "SELECT id FROM users WHERE role IN ('owner','moderator')"
  ).all().catch(() => ({ results: [] }))).results || [];
  return rows.map((r) => r.id);
}

/* ---- Telegram ---- */
export async function tgApi(env, method, payload) {
  if (!env.TELEGRAM_BOT_TOKEN) return { ok: false, description: "bot not configured" };
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    return await res.json().catch(() => ({ ok: false }));
  } catch (e) { return { ok: false, description: String(e?.message || e) }; }
}

export function applicationText(app, siteUsername) {
  const pos = app.position === "moderator" ? "Moderator" : "Administrator";
  return [
    `📥 <b>New ${pos} application</b>`,
    `👤 ${escHtml(app.full_name)} (@${escHtml(siteUsername || "?")} on the website)`,
    `📱 Telegram: @${escHtml(app.telegram_username)}`,
    `🧭 Category: ${escHtml(app.category || "—")}`,
    `🕐 Availability: ${escHtml(app.availability || "—")}`,
    `💼 Experience: ${escHtml(String(app.experience || "—").slice(0, 600))}`,
  ].join("\n");
}

export function applicationKeyboard(app) {
  return { inline_keyboard: [[
    { text: "✅ Approve", callback_data: `appok:${app.id}` },
    { text: "🚫 Reject", callback_data: `appno:${app.id}` },
  ]] };
}

/* New application -> every telegram_access owner/moderator, with
   Approve/Reject buttons. Best-effort: a Telegram failure never
   fails the application itself. */
export async function notifyStaffTelegram(env, app, siteUsername) {
  try {
    const rows = (await env.DB.prepare(
      "SELECT telegram_id FROM telegram_access WHERE level IN ('owner','moderator')"
    ).all().catch(() => ({ results: [] }))).results || [];
    const text = applicationText(app, siteUsername);
    const kb = applicationKeyboard(app);
    await Promise.all(rows.map((r) => tgApi(env, "sendMessage", {
      chat_id: r.telegram_id, text, parse_mode: "HTML",
      disable_web_page_preview: true, reply_markup: kb,
    })));
  } catch (e) { console.warn("recruitment telegram notify failed", String(e?.message || e)); }
}

/* One verdict path for the website panel and the bot buttons.
   decision: 'approved' | 'rejected'. actorUserId is the site user
   id of the decider when known (null from Telegram).
   Approve never downgrades an owner/moderator, and the seat cap
   is enforced inside the claiming UPDATE so two simultaneous
   approvals cannot overshoot the last seat. */
export async function verdictApplication(env, id, decision, actorUserId) {
  await ensureRecruitment(env);
  const app = await env.DB.prepare(
    "SELECT a.*, u.username AS site_username, u.role AS site_role " +
    "FROM recruitment_applications a JOIN users u ON u.id=a.user_id WHERE a.id=?"
  ).bind(id).first();
  if (!app) return { ok: false, status: 404, error: "Application not found." };
  if (app.status !== "pending") return { ok: false, status: 409, error: `Already ${app.status}.`, app };
  const now = Date.now();
  let claim;
  if (decision === "approved") {
    claim = await env.DB.prepare(
      "UPDATE recruitment_applications SET status='approved', decided_at=?, decided_by=? " +
      "WHERE id=? AND status='pending' AND " +
      "(SELECT COUNT(*) FROM recruitment_applications WHERE position=? AND status='approved') < ?"
    ).bind(now, actorUserId || null, id, app.position, RECRUIT_SEATS[app.position]).run();
    if (!claim.meta.changes) {
      const again = await env.DB.prepare("SELECT status FROM recruitment_applications WHERE id=?").bind(id).first();
      if (again && again.status !== "pending") return { ok: false, status: 409, error: `Already ${again.status}.`, app };
      return { ok: false, status: 409, error: `All ${RECRUIT_SEATS[app.position]} ${app.position === "moderator" ? "Moderator" : "Administrator"} seats are filled.`, app };
    }
    /* Role: set to the applied position, never downgrade
       owner/moderator (an admin approved as moderator rises). */
    if (!["owner", "moderator"].includes(app.site_role)) {
      await env.DB.prepare("UPDATE users SET role=? WHERE id=? AND role NOT IN ('owner','moderator')")
        .bind(app.position, app.user_id).run();
    }
  } else {
    claim = await env.DB.prepare(
      "UPDATE recruitment_applications SET status='rejected', decided_at=?, decided_by=? WHERE id=? AND status='pending'"
    ).bind(now, actorUserId || null, id).run();
    if (!claim.meta.changes) return { ok: false, status: 409, error: "Already decided.", app };
  }
  /* Staff needs-action notifications for this applicant are done. */
  await env.DB.prepare(
    "UPDATE notifications SET read_at=? WHERE type='application' AND actor_id=? AND read_at IS NULL"
  ).bind(now, app.user_id).run().catch(() => {});
  const pos = app.position === "moderator" ? "Moderator" : "Administrator";
  await notifyUsers(env, [app.user_id], "application",
    decision === "approved" ? `Welcome — you are now ${pos === "Administrator" ? "an" : "a"} ${pos}` : "Application update",
    decision === "approved"
      ? `Your ${pos} application was approved. Your account now has ${pos} access on DRM– Premium.`
      : `Your ${pos} application was not selected this time. You may apply again at drmpremium.bond/developer before 31 January 2027.`,
    actorUserId || null);
  return { ok: true, app: { ...app, status: decision } };
}

/* ---- Launch post ---- */
/* Exact official launch text (DRM_Premium_Launch_Post.txt),
   word for word. 1617 characters: over Telegram's 1024 caption
   limit, under the 4096 message limit — so the cover photo goes
   first with no caption and the exact text follows as its own
   message with the buttons. Plain text (no parse_mode) so the
   "</>" in the brand name renders exactly as written. */
export const LAUNCH_TEXT = "THE OFFICIAL LAUNCH OF DRM– Premium. </>\nSome use technology. This is for those who shape it.\n\n804 days of building.\nOur dream project now stands complete: DRM– Premium. </>\n\nThis January, we open our first recruitment campaign, and with it, a collaboration founded on one principle: what you create should earn for you.\n\n500 Administrators. 50 Moderators.\n\nAdministrators earn the revenue generated by their own uploaded content.\n\nModerators earn the revenue from their own uploaded content. Beyond that, 65% of the platform's own revenue, excluding uploader earnings, forms a pool shared among all Moderators.\n\nApplications are open from 1 to 31 January 2027.\n\nHOW TO APPLY\n1. Create your free account: https://drmpremium.bond\n2. Log in and visit the Developer page: https://drmpremium.bond/developer\n3. Send your application with:\n• Position: Administrator or Moderator\n• Full name\n• Website username (as set at sign-up)\n• Previous experience and its duration\n• Daily availability\n• Intended content category\n• Telegram username\n\nBefore you apply: hide your Telegram profile picture and phone number. Applications that do not meet this requirement will be rejected by our developers.\n\nApplying, registering and joining are completely free. Anyone requesting payment for recruitment is a fraud.\n\n✈️ OFFICIAL TELEGRAM\nOfficial Channel: @DRM_Premium\nBackup Channel: @DRM_Backup\n\n✈️ LEADERSHIP & TEAM\nChief Executive Officer: @DRM_CEO\nLead Developer & Designer: @DRM_Coder\nContent Curator: @DRM_Mominur\n\nThe first chapter is open. Write your name into it.\n\nDRM– Premium. </>\nAuthorship has value. Here, it has a place.";

export async function sendLaunchPost(env, chatId) {
  const kb = { inline_keyboard: [
    [{ text: "🚀 Apply Now", url: "https://drmpremium.bond/developer" }],
    [{ text: "Official Channel", url: "https://t.me/DRM_Premium" },
     { text: "Backup Channel", url: "https://t.me/DRM_Backup" }],
  ] };
  const photo = await tgApi(env, "sendPhoto", {
    chat_id: chatId,
    photo: "https://drmpremium.bond/developer/cover.png",
  });
  const msg = await tgApi(env, "sendMessage", {
    chat_id: chatId, text: LAUNCH_TEXT,
    disable_web_page_preview: true, reply_markup: kb,
  });
  if (msg.ok) return { ...msg, photo_message_id: photo.ok ? photo.result?.message_id ?? null : null };
  /* Text failed: remove the orphan cover so a retry is clean. */
  if (photo.ok && photo.result?.message_id)
    await tgApi(env, "deleteMessage", { chat_id: chatId, message_id: photo.result.message_id }).catch(() => {});
  return msg;
}

/* Official channels the bot posts the launch announcement to once
   it has been added there as an admin with Post Messages rights.
   chat_id accepts the public @username for channels. */
export const LAUNCH_CHANNELS = ["@DRM_Premium", "@DRM_Backup"];

/* Post the launch announcement to each official channel exactly
   once. telegram_channel_launch is the dedupe claim: the row is
   claimed BEFORE sending, so concurrent triggers (owner command +
   automatic webhook trigger) cannot double-post; a failed send
   releases the claim so the next trigger retries. A channel where
   the bot is not an admin simply fails and stays retryable.
   Returns [{channel, status: 'posted'|'already'|'failed', error?}]. */
export async function postLaunchToChannels(env, { force = false } = {}) {
  await ensureRecruitment(env);
  const results = [];
  for (const channel of LAUNCH_CHANNELS) {
    /* Non-force triggers (public endpoint, /start) retry a failed
       channel at most once per 5 minutes, so repeated hits cannot
       hammer the Telegram API for a channel the bot cannot post to.
       The owner /launchpost command forces an immediate retry. */
    if (!force) {
      const att = await env.DB.prepare(
        "SELECT attempted_at FROM telegram_channel_attempt WHERE channel=?"
      ).bind(channel).first().catch(() => null);
      const done = await env.DB.prepare(
        "SELECT channel, version FROM telegram_channel_launch WHERE channel=?"
      ).bind(channel).first().catch(() => null);
      if (done && Number(done.version) >= 2) { results.push({ channel, status: "already" }); continue; }
      if (att && Date.now() / 1000 - att.attempted_at < 300) {
        results.push({ channel, status: "cooldown" }); continue;
      }
    }
    await env.DB.prepare(
      "INSERT INTO telegram_channel_attempt(channel,attempted_at) VALUES(?,?) ON CONFLICT(channel) DO UPDATE SET attempted_at=excluded.attempted_at"
    ).bind(channel, Math.floor(Date.now() / 1000)).run().catch(() => {});
    /* A v1 row is the old summary-caption post: claim the upgrade
       by flipping its version first (concurrent triggers then see
       v2 and skip), delete the old summary message, then post the
       exact text. If the send fails the row is removed below so
       the next trigger retries from scratch. */
    const prev = await env.DB.prepare(
      "SELECT message_id, text_message_id, version FROM telegram_channel_launch WHERE channel=?"
    ).bind(channel).first().catch(() => null);
    let claimed = false;
    if (!prev) {
      const claim = await env.DB.prepare(
        "INSERT OR IGNORE INTO telegram_channel_launch(channel,message_id,sent_at,version) VALUES(?,NULL,?,2)"
      ).bind(channel, Math.floor(Date.now() / 1000)).run();
      claimed = !!claim.meta.changes;
    } else if (Number(prev.version) < 2) {
      const claim = await env.DB.prepare(
        "UPDATE telegram_channel_launch SET version=2, sent_at=? WHERE channel=? AND version<2"
      ).bind(Math.floor(Date.now() / 1000), channel).run();
      claimed = !!claim.meta.changes;
    }
    if (!claimed) { results.push({ channel, status: "already" }); continue; }
    if (prev) {
      for (const mid of [prev.text_message_id, prev.message_id]) {
        if (mid) await tgApi(env, "deleteMessage", { chat_id: channel, message_id: mid }).catch(() => {});
      }
    }
    const r = await sendLaunchPost(env, channel);
    if (r.ok) {
      await env.DB.prepare("UPDATE telegram_channel_launch SET message_id=?, text_message_id=? WHERE channel=?")
        .bind(r.photo_message_id ?? null, r.result?.message_id ?? null, channel).run().catch(() => {});
      results.push({ channel, status: "posted", message_id: r.result?.message_id ?? null, photo_message_id: r.photo_message_id ?? null });
    } else {
      await env.DB.prepare("DELETE FROM telegram_channel_launch WHERE channel=?")
        .bind(channel).run().catch(() => {});
      results.push({ channel, status: "failed", error: r.description || "send failed" });
    }
  }
  return results;
}

/* Maintenance notice (2027-01-02, owner picked cover example 2):
   one short English post to the official channel, cover photo with
   the text as caption (under the 1024 caption limit). Deduped via
   telegram_channel_launch under a distinct key, claimed before
   sending so concurrent triggers cannot double-post; a failed send
   releases the claim so the next trigger retries. */
export async function postMaintenanceToChannel(env) {
  await ensureRecruitment(env);
  const key = "@DRM_Premium:maintenance-2027-01-02";
  const claim = await env.DB.prepare(
    "INSERT OR IGNORE INTO telegram_channel_launch(channel,message_id,sent_at,version) VALUES(?,NULL,?,2)"
  ).bind(key, Math.floor(Date.now() / 1000)).run();
  if (!claim.meta.changes) {
    const row = await env.DB.prepare("SELECT message_id FROM telegram_channel_launch WHERE channel=?").bind(key).first().catch(() => null);
    return { status: "already", message_id: row?.message_id ?? null };
  }
  const caption = "🔧 A short pause.\n\nDRM– Premium is temporarily offline while we prepare the Developer apply page.\n\nWe will be back in 3–4 hours — stronger, faster, and ready for you.\n\nThank you for your patience.\ndrmpremium.bond/developer";
  const r = await tgApi(env, "sendPhoto", {
    chat_id: "@DRM_Premium",
    photo: "https://drmpremium.bond/developer/maintenance-cover.png",
    caption,
  });
  if (!r.ok) {
    await env.DB.prepare("DELETE FROM telegram_channel_launch WHERE channel=?").bind(key).run().catch(() => {});
    return { status: "failed", error: r.description || "send failed" };
  }
  await env.DB.prepare("UPDATE telegram_channel_launch SET message_id=? WHERE channel=?")
    .bind(r.result?.message_id ?? null, key).run().catch(() => {});
  return { status: "posted", message_id: r.result?.message_id ?? null };
}
