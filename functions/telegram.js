/* Telegram control bot webhook — POST /telegram (Phase 1, 2026-12-18).
   Setup + command list: telegram-bot/README.md.
   Secrets (Cloudflare Pages env, never in code):
     TELEGRAM_BOT_TOKEN       BotFather token
     TELEGRAM_WEBHOOK_SECRET  random string, also given to setWebhook
   Every update must carry X-Telegram-Bot-Api-Secret-Token matching the
   webhook secret or it is dropped. Access lives in D1 telegram_access
   (migration 0033), keyed by immutable telegram_id. Bootstrap owners
   claim owner level ONCE by username (telegram_bootstrap_claims,
   migration 0044), then that username can never claim again — even
   after the owner renames and the name frees up. Re-enabling is a
   manual DB operation: telegram-bot/BOOTSTRAP-OWNER-README.md.
   Outsiders get a sarcastic reply and no information.
   Adding a feature = one new entry in COMMANDS below (see README). */

import { MOMINUR_VOICE_B64 } from "./mominur-voice.js";
import { canonicalAudioPath, githubAudioCatalog, mergeAudioTracks } from "../DRM-AudioPlayer-v1.0/audio-catalog.js";
import { deleteCard, syncReleaseYear } from "./_video-card.js";
import { notifyFollowersOfUpload } from "./_follower-notifications.js";
import { ensureRecruitment, recruitOpen, applicationText, applicationKeyboard, verdictApplication, sendLaunchPost, postLaunchToChannels, postMaintenanceToChannel, seatCounts } from "./_recruitment.js";

const BOOTSTRAP_OWNERS = ["tf_faridul", "drm_mominur"];

/* One-time bootstrap claim (2026-12-26): a bootstrap username may claim
   owner level exactly once, ever. The claim is recorded in
   telegram_bootstrap_claims (migration 0044, also created lazily here)
   and never expires. Without this, an owner renaming on Telegram freed
   the old username and ANY stranger taking it would claim owner level.
   To re-enable a claim in future, follow
   telegram-bot/BOOTSTRAP-OWNER-README.md — do not just delete rows
   blindly. */
let bootstrapClaimsReady = false;
async function ensureBootstrapClaims(env) {
  if (bootstrapClaimsReady) return;
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS telegram_bootstrap_claims(username TEXT PRIMARY KEY, telegram_id INTEGER, claimed_at INTEGER NOT NULL)"
  ).run();
  /* First run on an existing database: owners who already claimed
     before this table existed must stay claimed. Seed a claim for
     every bootstrap username that already has a bootstrap access row.
     If a bootstrap row carries a NON-bootstrap username, that owner
     renamed after claiming and we cannot tell which name was theirs,
     so seed ALL bootstrap names (fail closed; a still-unclaimed owner
     can be let in with /grant, or re-enabled per the README). */
  const seeded = await env.DB.prepare("SELECT COUNT(*) AS n FROM telegram_bootstrap_claims").first();
  if (!seeded?.n) {
    const rows = (await env.DB.prepare(
      "SELECT username, telegram_id FROM telegram_access WHERE granted_by='bootstrap'"
    ).all().catch(() => ({ results: [] }))).results || [];
    const renamed = rows.some(r => !BOOTSTRAP_OWNERS.includes(r.username));
    for (const name of BOOTSTRAP_OWNERS) {
      const row = rows.find(r => r.username === name);
      if (row || renamed || rows.length >= BOOTSTRAP_OWNERS.length) {
        await env.DB.prepare(
          "INSERT OR IGNORE INTO telegram_bootstrap_claims(username,telegram_id,claimed_at) VALUES(?,?,?)"
        ).bind(name, row?.telegram_id ?? null, nowSec()).run();
      }
    }
  }
  bootstrapClaimsReady = true;
}
async function bootstrapClaimOpen(env, username) {
  /* Fail closed: if the claims table cannot be read, no claim. */
  try { await ensureBootstrapClaims(env); } catch { return false; }
  const claim = await env.DB.prepare(
    "SELECT username FROM telegram_bootstrap_claims WHERE username=?"
  ).bind(username).first();
  return !claim;
}

const OUTSIDER_LINES = [
"🤣 এই bot টা তোমার জন্য না ভাই। এটা DRM– Premium-এর control room, দর্শকদের জন্য গ্যালারি ওইদিকে 👉 drpremium.bond",
"😏 Nice try. এই দরজায় তোমার নাম নেই। নাম থাকলে bot নিজেই চিনতো।",
"🙄 Command দিলেই কি রাজা হওয়া যায়? আগে Owner-এর কাছ থেকে access নাও, তারপর এসো।",
"🤭 তুমি ভুল বাসায় কলিংবেল বাজাচ্ছো। এখানে শুধু আমাদের লোকজন ঢোকে।",
"😂 Access denied, but thanks for the entertainment. Movie দেখতে চাইলে website-এ যাও।",
"😄 হ্যালো অপরিচিত! তোমার জন্য শুধু হাসি আছে, command নেই।",
"🙂 ভুল জায়গায় এসেছো বন্ধু। এখানে তালা, চাবি Owner-এর কাছে।",
"😌 শান্তভাবে বলছি — তোমার access নেই।",
"🤗 রাগ কোরো না, নিয়মটা সবার জন্যই এক।",
"😊 Website-এ যাও, movie দেখো, এখানে কিছু পাবে না।",
"😏 আবার? একবার বললাম তো access নেই।",
"🙄 দ্বিতীয়বারেও উত্তর একই — না।",
"😂 তুমি কি ভাবছো বারবার বললে দরজা খুলবে?",
"🤭 ধৈর্য আছে দেখছি, কিন্তু access নেই।",
"😌 একই প্রশ্ন, একই উত্তর।",
"🙃 Command টা সুন্দর, কিন্তু তুমি authorized না।",
"😄 হাসি পাচ্ছে, তবুও না।",
"🤨 তুমি কি test করছো আমাকে?",
"😏 Bot ক্লান্ত হয় না, তুমি হবে।",
"🙄 আবার এসেছো? ঠিক আছে, আবার না।",
"😒 তৃতীয় রাউন্ড। উত্তর বদলায়নি।",
"🙄 তোমার জেদ দেখে অবাক হচ্ছি।",
"😑 Access নেই মানে নেই।",
"🤦 এতবার বলার পরেও?",
"😤 ধৈর্য কমছে আমার।",
"🙃 তুমি কি robot? আমিই তো bot।",
"😒 মজা শেষ, এবার যাও।",
"🤨 Owner জানলে হাসবে।",
"😑 শেষবারের মতো বলছি — না।",
"🙄 তুমি শুনছোই না দেখছি।",
"😠 যথেষ্ট হয়েছে। Access নেই, হবে না।",
"🤬 বারবার বিরক্ত কোরো না।",
"😡 এটা control room, খেলার জায়গা না।",
"😤 তোমার প্রতিটা command record হচ্ছে।",
"🙄 লজ্জা নেই তোমার?",
"😒 যাও এখান থেকে।",
"🤦 মাথা ব্যথা করিয়ে দিলে।",
"😠 আরেকবার এলে রাগ বাড়বে।",
"😑 তুমি নিজের সময় নষ্ট করছো।",
"🤬 শেষ সতর্কবার্তা।",
"🔥 এখন থেকে কঠোর হচ্ছি। সরে যাও।",
"😡 তোমার সাহস দেখে অবাক!",
"🤬 Access চাইলে Owner-এর পায়ে ধরো, আমার কাছে না।",
"😤 এই bot তোমাকে চেনে না, চিনবেও না।",
"🙄 ভিখারির মতো command দিচ্ছো কেন?",
"😒 সম্মান থাকলে চলে যেতে।",
"🔥 দরজা বন্ধ, তালা মারা, চাবি ফেলা।",
"😡 আর একটা command মানেই অপমান বাড়বে।",
"🤦 তুমি সত্যিই নির্লজ্জ।",
"😑 কথা বলতে ইচ্ছা করছে না।",
"💀 তুমি এখনো আছো? অবিশ্বাস্য।",
"🤬 যাও! এখানে তোমার কবর খোঁড়া হবে না, সম্মান যাবে।",
"😡 তোমার মতো লোকের জন্যই তালা আবিষ্কার হয়েছে।",
"🔥 প্রতিটা command তোমাকে আরও ছোট করছে।",
"🙄 মস্তিষ্ক আছে? ব্যবহার করো।",
"😤 Owner-এর bot, তোমার খেলনা না।",
"💀 শেষ সুযোগ ছিল, নষ্ট করলে।",
"🤬 চুপ করে সরে যাও।",
"😒 তোমার উপস্থিতিই বিরক্তিকর।",
"😡 আর না। একদম আর না।",
"☠️ সতর্কবার্তা শেষ। এখন শুধু তিরস্কার পাবে।",
"🤬 নির্লজ্জতারও সীমা থাকে, তুমি পেরিয়ে গেছো।",
"💀 তোমার command গুলো আবর্জনা।",
"🔥 জ্বলে যাও, তবু access পাবে না।",
"😡 কুকুরের মতো দরজায় ঘেউ ঘেউ করছো।",
"🙄 বুদ্ধি থাকলে এতক্ষণে চলে যেতে।",
"☠️ তুমি এই bot-এর ইতিহাসে সবচেয়ে বিরক্তিকর।",
"🤬 মুখ বন্ধ করো।",
"😤 সম্মান জিনিসটা তোমার অভিধানে নেই।",
"💀 যাও, অদৃশ্য হয়ে যাও।",
"👹 রাগের শেষ সীমায় পৌঁছেছি।",
"🤬 তোমার মতো অপদার্থ আর দেখিনি।",
"☠️ প্রতিটা শব্দ তোমার বিরুদ্ধে যাচ্ছে।",
"🔥 নরকেও তোমাকে access দেবে না।",
"😡 তুমি হাসির পাত্র হয়ে গেছো।",
"👹 ভয় পাওয়ার কথা ছিল, তুমি তাও পাও না।",
"🤬 বেরিয়ে যাও, এখনই।",
"💀 তোমার ছায়াও এখানে চাই না।",
"😤 শেষবার বলছি — দূর হও।",
"☠️ কথা শেষ।",
"🗑️ তুমি এখন আবর্জনার স্তূপে।",
"🤬 তোমার command delete করারও যোগ্য না।",
"💀 মৃত মানুষও তোমার চেয়ে বেশি বোঝে।",
"☠️ অপমানের নতুন রেকর্ড গড়লে।",
"🔥 পুড়ে ছাই হলেও access নেই।",
"👹 তোমার নাম শুনলেই bot রাগে।",
"🤬 চিরতরে নিষিদ্ধ তুমি।",
"😡 আর কোনো দয়া নেই।",
"🗑️ নিজেকে গুটিয়ে নাও।",
"💀 শেষ।",
"☠️ ৯১ বার। তুমি কিংবদন্তি নির্লজ্জ।",
"🤬 আর ৯টা বাকি, তারপর চিরনীরবতা।",
"💀 গুনতে থাকো, access আসবে না।",
"☠️ তোমার জেদ পাথরকেও লজ্জা দেয়।",
"🔥 শেষ আগুন জ্বলছে।",
"👹 বিদায়ের ঘণ্টা বাজছে।",
"🤬 আর কয়েকটা, তারপর মুখ ফিরিয়ে নেবো।",
"💀 তুমি নিজেই নিজের অপমান লিখলে।",
"☠️ প্রায় শেষ।",
"🗑️ এটাই শেষ কঠোর reply। এরপর আর কথা বলার রুচি নেই।"
];

const nowSec = () => Math.floor(Date.now() / 1000);
const cleanUsername = (v) => String(v || "").trim().replace(/^@/, "").toLowerCase();
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* Pending card edits (2026-12-26): same pending_edits table the site
   API writes. Approve applies the stored version to the live card,
   reject discards it. Created lazily, fail-safe pre-migration. */
async function ensurePendingEdits(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS pending_edits(video_id TEXT PRIMARY KEY,editor_id TEXT,payload_json TEXT NOT NULL,changes_json TEXT NOT NULL DEFAULT '[]',created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL)").run();
  try { await env.DB.prepare("ALTER TABLE video_links ADD COLUMN size TEXT").run(); }
  catch (e) { if (!/duplicate column|already exists/i.test(String(e?.message || e))) throw e; }
  /* Trailer (2A-modified): same lazy column as the site API /
     migration 0046, so a Telegram-approved edit can carry it. */
  try { await env.DB.prepare("ALTER TABLE videos ADD COLUMN trailer_url TEXT").run(); }
  catch (e) { if (!/duplicate column|already exists/i.test(String(e?.message || e))) throw e; }
}

/* Demote via bot clears pending work too (same rule as site API):
   pending uploads deleted with their links, pending edits removed. */
async function clearPendingWork(env, userId) {
  await ensurePendingEdits(env).catch(() => {});
  const pend = (await env.DB.prepare(
    "SELECT id FROM videos WHERE owner_id=? AND COALESCE(approval_status,'approved')='pending'"
  ).bind(userId).all().catch(() => ({ results: [] }))).results || [];
  await env.DB.prepare("DELETE FROM pending_edits WHERE editor_id=?").bind(userId).run().catch(() => {});
  for (const v of pend) await deleteCard(env, v.id).catch(() => {});
}

/* Brand-new category in an edit (same rule as site API): the row is
   created only when the edit goes live on approval, never while it
   waits. Existing slug/name wins, canonical values go into pay. */
async function ensureCategory(env, name, slug, ownerId) {
  const catName = String(name || "").trim();
  const catSlug = String(slug || catName).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/, "");
  if (!catName || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(catSlug)) return null;
  let cat = await env.DB.prepare("SELECT id,name,slug FROM categories WHERE slug=? OR lower(name)=lower(?)").bind(catSlug, catName).first();
  if (!cat) {
    await env.DB.prepare("INSERT OR IGNORE INTO categories(id,slug,name,owner_id,sort_order) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(), catSlug, catName, ownerId || null, Date.now()).run();
    cat = await env.DB.prepare("SELECT id,name,slug FROM categories WHERE slug=? OR lower(name)=lower(?)").bind(catSlug, catName).first();
  }
  return cat ? { name: cat.name || catName, slug: cat.slug || catSlug } : null;
}

async function applyPendingEdit(env, vid, pay, editorId) {
  await ensurePendingEdits(env);
  /* Pre-trailer payloads carry no trailer_url: keep the live one. */
  if (pay.trailer_url === undefined) {
    const cur = await env.DB.prepare("SELECT trailer_url FROM videos WHERE id=?").bind(vid).first().catch(() => null);
    pay.trailer_url = cur?.trailer_url || "";
  }
  const cat = await ensureCategory(env, pay.category, pay.category_slug, editorId).catch(() => null);
  if (cat) { pay.category = cat.name; pay.category_slug = cat.slug; }
  const now = Date.now();
  const head = [
    env.DB.prepare("UPDATE videos SET title=?,category=?,category_slug=?,thumbnail_url=?,description=?,featured=?,release_date=?,rating=?,actor_name=?,actor_photo=?,storyline=?,runtime=?,cast_json=?,trailer_url=?,approval_status='approved',published=1,updated_at=? WHERE id=?")
      .bind(pay.title, pay.category, pay.category_slug, pay.thumbnail_url, pay.description, pay.featured ? 1 : 0, pay.release_date || null, pay.rating, pay.actor_name, pay.actor_photo, pay.storyline, pay.runtime, pay.cast_json, pay.trailer_url || "", now, vid),
  ];
  /* Update links in place per quality: /go link IDs and stats stay. */
  const oldLinks = (await env.DB.prepare("SELECT id,quality FROM video_links WHERE video_id=?").bind(vid).all()).results || [];
  const links = (withSize) => {
    const oldByQ = {}, stmts = [], keep = new Set();
    for (const o of oldLinks) { if (oldByQ[o.quality]) stmts.push(env.DB.prepare("DELETE FROM video_links WHERE id=?").bind(o.id)); else oldByQ[o.quality] = o; }
    (pay.links || []).forEach((l, k) => {
      const o = oldByQ[l.quality];
      if (o) { keep.add(o.id); stmts.push(withSize
        ? env.DB.prepare("UPDATE video_links SET url=?,sort_order=?,size=? WHERE id=?").bind(l.url, k, l.size || "", o.id)
        : env.DB.prepare("UPDATE video_links SET url=?,sort_order=? WHERE id=?").bind(l.url, k, o.id)); }
      else stmts.push(withSize
        ? env.DB.prepare("INSERT INTO video_links(id,video_id,quality,url,sort_order,created_at,size) VALUES(?,?,?,?,?,?,?)").bind(crypto.randomUUID(), vid, l.quality, l.url, k, now, l.size || "")
        : env.DB.prepare("INSERT INTO video_links(id,video_id,quality,url,sort_order,created_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(), vid, l.quality, l.url, k, now));
    });
    for (const o of oldLinks) if (oldByQ[o.quality] === o && !keep.has(o.id)) stmts.push(env.DB.prepare("DELETE FROM video_links WHERE id=?").bind(o.id));
    return stmts;
  };
  try { await env.DB.batch([...head, ...links(true)]); }
  catch (e) { if (!/size|no such column/i.test(String(e?.message || e))) throw e; await env.DB.batch([...head, ...links(false)]); }
  /* Year filter/folders read movie_metadata.release_year (same rule
     as the site API): keep it in step with the live release_date. */
  await syncReleaseYear(env, vid, pay.release_date);
}
const fmtDate = (ms) => new Date(Number(ms) + 6 * 3600000).toISOString().slice(0, 10); /* Asia/Dhaka date */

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
  "🎵 Audio": "audio",
  "👥 Bot Access": "access",
  "❓ Help": "help",
};
const BUTTON_PROMPTS = {
  "📊 User Report": "📊 কার report দেখবে?\n<code>/user @siteusername</code>",
  "👑 Role Control": "👑 Role বদলাতে:\n<code>/promote @siteusername admin</code>\n<code>/promote @siteusername moderator</code>\n<code>/demote @siteusername</code>",
  "✉️ Message User": "✉️ Message পাঠাতে:\n<code>/msg @siteusername তোমার message</code>",
};
const reply = async (env, chatId, text, withMenu) => {
  const r = await tg(env, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true,
    ...(withMenu === true ? { reply_markup: MENU } : withMenu ? { reply_markup: withMenu } : {}) });
  if (!r.ok) console.warn("telegram sendMessage failed", r.description || r.error_code || "");
  return r;
};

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

async function sendMominurVoice(env, chatId, actor) {
  const bin = Uint8Array.from(atob(MOMINUR_VOICE_B64), c => c.charCodeAt(0));
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("voice", new Blob([bin], { type: "audio/mpeg" }), "voice.mp3");
  const vr = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendVoice`, { method: "POST", body: form });
  const vd = await vr.json().catch(() => ({}));
  await audit(env, actor, vd.ok ? "mominur_voice_sent" : "mominur_voice_failed", vd.ok ? "voice welcome delivered" : String(vd.description || vr.status));
  const ownerRow = await env.DB.prepare("SELECT telegram_id,username FROM telegram_access WHERE username='tf_faridul'").first().catch(() => null);
  if (ownerRow) await logSend(env, { id: ownerRow.telegram_id, username: ownerRow.username }, actor, "voice", !!vd.ok, vd.description || "");
  return !!vd.ok;
}

/* Resolve the sender's bot access, claiming bootstrap/pending grants.
   Returns {id, username, level} or null for outsiders. */
async function resolveAccess(env, from) {
  /* Seed pre-existing claims at the first contact after deploy —
     ideally the owner's own message, while their stored username is
     still the bootstrap name (see ensureBootstrapClaims). */
  await ensureBootstrapClaims(env).catch(() => {});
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
  if (BOOTSTRAP_OWNERS.includes(username) && await bootstrapClaimOpen(env, username)) { level = "owner"; grantedBy = "bootstrap"; }
  else {
    const grant = await env.DB.prepare("SELECT * FROM telegram_grants WHERE username=?").bind(username).first();
    if (grant) { level = grant.level; grantedBy = grant.granted_by; }
  }
  if (!level) return null;
  await env.DB.prepare(
    "INSERT INTO telegram_access(telegram_id,username,level,granted_by,created_at) VALUES(?,?,?,?,?)"
  ).bind(id, username, level, grantedBy, nowSec()).run();
  /* Close the bootstrap door behind this claim, permanently. */
  if (grantedBy === "bootstrap") {
    await env.DB.prepare(
      "INSERT OR IGNORE INTO telegram_bootstrap_claims(username,telegram_id,claimed_at) VALUES(?,?,?)"
    ).bind(username, id, nowSec()).run();
  }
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
  "/report — today's views/downloads/uploads/users",
  "/search title words — find cards",
  "/deletecard &lt;id&gt; — delete a card (owner-level, confirm button)",
  "/announce text — notify all site users (owner-level)",
  "/applications — pending Recruitment 2027 applications",
  "/recruitment — launch post (anyone)",
  "/launchpost — broadcast launch post + post to @DRM_Premium/@DRM_Backup channels once (owner-level)",
  "/audio — playlist: star rank 1/2/3, delete (owner-level)",
  "/addaudio Title | https://link — add track by link (owner-level)",
  "🎵 Send an audio file to this bot to add it to the playlist (owner-level, max 20 MB)",
].join("\n");

/* Command registry: name -> {level: 'moderator'|'owner', run(ctx)}.
   ctx = {env, actor, chatId, args, rest}. Return a string to reply. */

async function sendPendingCard(env, chatId, r, updatedLinkId) {
  const links = (await env.DB.prepare("SELECT id,quality,url,updated_at,update_count FROM video_links WHERE video_id=? ORDER BY sort_order").bind(r.id).all().catch(() => ({ results: [] }))).results || [];
  const kbRows = [];
  for (let i = 0; i < links.length; i += 3)
    kbRows.push(links.slice(i, i + 3).map(l => ({ text: `${(l.id === updatedLinkId || l.updated_at) ? "🔵" : "🔴"} ${l.quality} (${l.update_count || 0})`, callback_data: `link:${l.id}` })));
  if (links.length) kbRows.push([{ text: "·  ·  ·", callback_data: "noop" }]);
  kbRows.push([
    { text: "✅ Approve", callback_data: `approve:${r.id}` },
    { text: "🚫 Reject", callback_data: `reject:${r.id}` },
    { text: "👀 View Card", callback_data: `view:${r.id}` },
  ]);
  const kb = { inline_keyboard: kbRows };
  const meta = [r.category, r.release_date ? String(r.release_date).slice(0, 4) : "", r.rating ? `⭐ ${r.rating}` : "", r.runtime ? `⏱ ${r.runtime} min` : ""].filter(Boolean).join("  ·  ");
  const story = r.storyline ? String(r.storyline).slice(0, 220) + (String(r.storyline).length > 220 ? "…" : "") : "";
  const caption = `<b>${esc(r.title)}</b>\n\n` +
    (meta ? `${esc(meta)}\n` : "") +
    (r.pending_edit ? `✏️ <b>Edited upload awaiting approval</b>${r.changes && r.changes.length ? "\n" + r.changes.map(c => "• " + esc(c)).join("\n") : ""}\n` : "") +
    `👤 Uploaded by @${esc(r.uploader || "?")}` +
    (story ? `\n\n${esc(story)}` : "") +
    (links.length ? "" : "\n\n⚠️ No download links.");
  const poster = /^https:\/\//.test(r.thumbnail_url || "") ? r.thumbnail_url : "";
  let sent = false;
  if (poster) {
    const pr = await tg(env, "sendPhoto", { chat_id: chatId, photo: poster, caption, parse_mode: "HTML", reply_markup: kb });
    sent = !!pr.ok;
  }
  if (!sent) await reply(env, chatId, caption, kb);
}


/* ---- Audio Phase 2 (2026-12-25): playlist list, star rank, delete,
   add by link, add by sending an audio file. Catalog files from the
   GitHub audio/ folder are materialized into D1 (same as the site
   rank API) so rank/delete state persists. File add/delete on GitHub
   needs the GITHUB_TOKEN Pages secret (contents write, audio/ only
   by code path); without it the bot says so plainly. ---- */
async function audioTracks(env) {
  const catalog = await githubAudioCatalog("https://drmpremium.bond", env).catch(() => ({ tracks: [], authoritative: false }));
  let rows = (await env.DB.prepare("SELECT id,title,artist,url,rank,sort_order,active FROM audio_tracks ORDER BY CASE WHEN rank IS NULL THEN 1 ELSE 0 END, rank ASC, sort_order ASC").all()).results || [];
  for (const file of catalog.tracks || []) {
    const path = canonicalAudioPath(file.url, "https://drmpremium.bond");
    if (!rows.some(r => canonicalAudioPath(r.url, "https://drmpremium.bond") === path)) {
      const max = await env.DB.prepare("SELECT COALESCE(MAX(sort_order),0) AS n FROM audio_tracks").first();
      await env.DB.prepare("INSERT OR IGNORE INTO audio_tracks(id,title,artist,url,sort_order,active) VALUES(?,?,?,?,?,1)")
        .bind(file.id, file.title, file.artist || "", file.url, Math.floor(Number(max?.n) || 0) + 1).run().catch(() => {});
    }
  }
  rows = (await env.DB.prepare("SELECT id,title,artist,url,rank,sort_order,active FROM audio_tracks ORDER BY CASE WHEN rank IS NULL THEN 1 ELSE 0 END, rank ASC, sort_order ASC").all()).results || [];
  return mergeAudioTracks(rows, catalog.tracks || [], "https://drmpremium.bond", catalog.authoritative);
}
/* Design 07 Podium Sections (picked 2026-12-25): one message,
   plain header, separator buttons split TOP n / MORE TRACKS, ranked
   titles carry only their medal (no play icon). Tapping a title
   opens its control row: three medal buttons plus text buttons
   Clear / Delete (his extra update). Every change edits the same
   message. Add instruction sits at the bottom. */
const MEDALS = { 1: "🥇", 2: "🥈", 3: "🥉" };
/* Telegram callback_data max 64 bytes; catalog track ids are 77
   chars, so buttons carry only the last 16 and the bot resolves. */
const audioKey = (id) => String(id).slice(-16);
async function audioTrackByKey(env, key) {
  const rows = (await env.DB.prepare("SELECT id,title,url FROM audio_tracks WHERE id LIKE ?").bind("%" + key).all().catch(() => ({ results: [] }))).results || [];
  return rows.length === 1 ? rows[0] : null;
}
function audioListView(tracks, openId, confirmId) {
  const text = `<b>Audio Playlist</b>\n${tracks.length} tracks · top 3 first`;
  const rows = [];
  const ranked = tracks.filter(t => t.rank);
  const rest = tracks.filter(t => !t.rank);
  const pushTrack = (t) => {
    const open = openId === audioKey(t.id);
    const num = String(tracks.indexOf(t) + 1).padStart(2, "0");
    rows.push([{ text: `${num}  ${t.rank ? MEDALS[t.rank] + "  " : ""}${t.title}`,
      callback_data: `aopen:${audioKey(t.id)}:${open ? 0 : 1}` }]);
    if (open && confirmId === audioKey(t.id)) {
      rows.push([
        { text: "Delete", callback_data: `adelok:${audioKey(t.id)}` },
        { text: "Cancel", callback_data: `aopen:${audioKey(t.id)}:1` },
      ]);
    } else if (open) {
      rows.push([
        { text: "🥇", callback_data: `arank:${audioKey(t.id)}:1` },
        { text: "🥈", callback_data: `arank:${audioKey(t.id)}:2` },
        { text: "🥉", callback_data: `arank:${audioKey(t.id)}:3` },
        { text: "Clear", callback_data: `arank:${audioKey(t.id)}:0` },
        { text: "Delete", callback_data: `adel:${audioKey(t.id)}` },
      ]);
    }
  };
  if (ranked.length) {
    rows.push([{ text: `══════  🏆 TOP ${ranked.length}  ══════`, callback_data: "noop" }]);
    ranked.slice(0, 30).forEach(pushTrack);
  }
  if (rest.length) {
    rows.push([{ text: "┄┄┄┄┄┄  MORE TRACKS  ┄┄┄┄┄┄", callback_data: "noop" }]);
    rest.slice(0, 30).forEach(pushTrack);
  }
  rows.push([
    { text: "⬆️ Upload", switch_inline_query_current_chat: "/upload " },
    { text: "🔗 Add by link", switch_inline_query_current_chat: "/addaudio Title | https://" },
  ]);
  return { text, reply_markup: { inline_keyboard: rows } };
}
async function sendAudioList(env, chatId) {
  const tracks = await audioTracks(env);
  if (!tracks.length) { await reply(env, chatId, "<b>Audio Playlist</b>\n0 tracks"); return; }
  const view = audioListView(tracks, null, null);
  await reply(env, chatId, view.text, view.reply_markup);
}
async function editAudioList(env, chatId, messageId, openId, confirmId) {
  const tracks = await audioTracks(env);
  const view = audioListView(tracks, openId, confirmId);
  const r = await tg(env, "editMessageText", { chat_id: chatId, message_id: messageId,
    text: view.text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: view.reply_markup });
  if (!r.ok && !/message is not modified/i.test(r.description || ""))
    await reply(env, chatId, view.text, view.reply_markup);
}
function githubAudioFileName(url) {
  try {
    const path = canonicalAudioPath(url, "https://drmpremium.bond") || "";
    const m = String(path).match(/\/audio\/([^/]+)$/i);
    return m ? decodeURIComponent(m[1]) : null;
  } catch { return null; }
}
async function githubContents(env, method, path, body) {
  const res = await fetch(`https://api.github.com/repos/faridulprime/DRM-Premium/contents/${path}`, {
    method,
    headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "DRM-Premium-Telegram-Bot", "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}
const b64encode = (bytes) => { let bin = ""; const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin); };


/* Pending queue pagination: uploads + edits in one list, oldest
   first so nothing starves, 10 cards per page with a More button.
   Header shows the true total across both kinds. */
const PENDING_PAGE = 10;
async function sendPendingPage(env, chatId, offset) {
  await ensurePendingEdits(env).catch(() => {});
  const totalRow = await env.DB.prepare(
    "SELECT (SELECT COUNT(*) FROM videos WHERE COALESCE(approval_status,'approved')='pending') + " +
    "(SELECT COUNT(*) FROM pending_edits pe JOIN videos v ON v.id=pe.video_id WHERE COALESCE(v.approval_status,'approved')='approved') AS n"
  ).first().catch(() => null);
  const total = Number(totalRow?.n || 0);
  if (!total) { await reply(env, chatId, "✅ Nothing pending. Queue is clean."); return; }
  const rows = (await env.DB.prepare(
    "SELECT v.id,v.title,v.category,v.thumbnail_url,v.rating,v.release_date,v.runtime,v.storyline,v.created_at AS queue_at,u.username AS uploader,0 AS pending_edit,NULL AS changes_json FROM videos v " +
    "LEFT JOIN users u ON u.id=v.owner_id WHERE COALESCE(v.approval_status,'approved')='pending' " +
    "UNION ALL " +
    "SELECT v.id,v.title,v.category,v.thumbnail_url,v.rating,v.release_date,v.runtime,v.storyline,pe.updated_at AS queue_at,eu.username AS uploader,1 AS pending_edit,pe.changes_json FROM pending_edits pe " +
    "JOIN videos v ON v.id=pe.video_id LEFT JOIN users eu ON eu.id=pe.editor_id " +
    "WHERE COALESCE(v.approval_status,'approved')='approved' " +
    "ORDER BY queue_at ASC LIMIT ? OFFSET ?"
  ).bind(PENDING_PAGE, offset).all().catch(() => ({ results: [] }))).results || [];
  if (!rows.length) { await reply(env, chatId, `⏳ <b>Pending uploads (${total})</b>\nNo more on this page — send /pending to start again.`); return; }
  for (const r of rows) {
    r.pending_edit = !!r.pending_edit;
    if (r.pending_edit) { try { r.changes = JSON.parse(r.changes_json || "[]"); } catch { r.changes = []; } }
  }
  await reply(env, chatId, `⏳ <b>Pending uploads (${total})</b> — showing ${offset + 1}–${offset + rows.length} of ${total}, oldest first`);
  for (const r of rows) await sendPendingCard(env, chatId, r, null);
  if (offset + rows.length < total)
    await reply(env, chatId, `আরও ${total - offset - rows.length}টি বাকি আছে।`,
      { inline_keyboard: [[{ text: "আরও দেখুন ⏭", callback_data: `pendpage:${offset + rows.length}` }]] });
}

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
      await clearPendingWork(env, target.id);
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
        "SELECT COALESCE(NULLIF(v.category,''),'(deleted content)') AS category, " +
        "SUM(c.event='view') AS views, SUM(c.event='download') AS downloads " +
        "FROM download_clicks c LEFT JOIN videos v ON v.id=c.video_id " +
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

  pending: { level: "moderator", run: async ({ env, chatId, args }) => {
    await sendPendingPage(env, chatId, Math.max(0, parseInt(args[0], 10) || 0));
    return null;
  } },

  updatelink: { level: "moderator", run: async ({ env, actor, chatId, args }) => {
    const linkId = String(args[0] || "").trim();
    const url = String(args[1] || "").trim();
    if (!linkId || !/^https:\/\/\S+$/.test(url)) return "Usage: /updatelink <link-id> <new https link>";
    const l = await env.DB.prepare("SELECT id,video_id,quality FROM video_links WHERE id=?").bind(linkId).first().catch(() => null);
    if (!l) return "❌ Link not found.";
    /* Duplicate guard (same rule as every website path): the new URL
       may not already live on another card/link. */
    const dupe = await env.DB.prepare(
      "SELECT l.quality,v.title FROM video_links l JOIN videos v ON v.id=l.video_id WHERE l.url=? AND l.id<>? LIMIT 1"
    ).bind(url, linkId).first().catch(() => null);
    if (dupe) return `⛔ This download link already exists on <b>${esc(String(dupe.title || "another card").slice(0, 80))}</b> (${esc(dupe.quality)}). Update cancelled to avoid a duplicate card.`;
    await env.DB.prepare("UPDATE video_links SET url=?,updated_at=?,update_count=COALESCE(update_count,0)+1 WHERE id=?").bind(url, nowSec(), linkId).run();
    await audit(env, actor, "link_updated", `${l.quality} link updated for video ${l.video_id}`);
    await reply(env, chatId, `🔵 <b>${esc(l.quality)}</b> link updated.`);
    const r = await env.DB.prepare(
      "SELECT v.id,v.title,v.category,v.thumbnail_url,v.rating,v.release_date,v.runtime,v.storyline,u.username AS uploader FROM videos v LEFT JOIN users u ON u.id=v.owner_id WHERE v.id=?"
    ).bind(l.video_id).first().catch(() => null);
    if (r) await sendPendingCard(env, chatId, r, linkId);
    return null;
  } },


  audio: { level: "owner", run: async ({ env, chatId }) => { await sendAudioList(env, chatId); return null; } },

  upload: { level: "owner", run: async () =>
    "⬆️ এখন 📎 attach button চেপে audio file-টা বেছে Send করো — playlist-এ নিজে নিজে উঠে যাবে (সর্বোচ্চ 20 MB)।" },

  addaudio: { level: "owner", run: async ({ env, actor, chatId, rest }) => {
    const parts = rest.split("|").map(x => x.trim());
    const title = (parts[0] || "").slice(0, 120), url = parts[1] || "";
    if (!title || !/^https:\/\/\S+$/.test(url)) return "Usage: /addaudio Title | https://link";
    const max = await env.DB.prepare("SELECT COALESCE(MAX(sort_order),0) AS n FROM audio_tracks").first();
    await env.DB.prepare("INSERT INTO audio_tracks(id,title,artist,url,sort_order,active) VALUES(?,?,?,?,?,1)")
      .bind(crypto.randomUUID(), title, "", url, Math.floor(Number(max?.n) || 0) + 1).run();
    await audit(env, actor, "audio_add_link", title);
    await reply(env, chatId, `✅ Added — <b>${esc(title)}</b>`);
    await sendAudioList(env, chatId);
    return null;
  } },

  report: { level: "moderator", run: async ({ env }) => {
    const dayStartSec = Math.floor((Date.now() + 6 * 3600000) / 86400000) * 86400 - 6 * 3600;
    const clicks = await env.DB.prepare(
      "SELECT SUM(event='view') AS views, SUM(event='download') AS downloads FROM download_clicks WHERE created_at>=?")
      .bind(dayStartSec).first().catch(() => null);
    const uploads = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM videos WHERE created_at>=?")
      .bind(dayStartSec * 1000).first().catch(() => null);
    const pendingTotal = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM videos WHERE COALESCE(approval_status,'approved')='pending'").first().catch(() => null);
    const users = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first().catch(() => null);
    const top = await env.DB.prepare(
      "SELECT COALESCE(v.title,'(deleted content)') AS title, COUNT(*) AS n FROM download_clicks c LEFT JOIN videos v ON v.id=c.video_id " +
      "WHERE c.created_at>=? AND c.event='download' GROUP BY c.video_id ORDER BY n DESC LIMIT 3")
      .bind(dayStartSec).all().catch(() => ({ results: [] }));
    const lines = [
      "📊 <b>Today's report</b> (Asia/Dhaka)",
      `👁 Views: <b>${Number(clicks?.views || 0)}</b> · ⬇ Downloads: <b>${Number(clicks?.downloads || 0)}</b>`,
      `🃏 Uploads today: <b>${Number(uploads?.n || 0)}</b> · ⏳ Pending total: <b>${Number(pendingTotal?.n || 0)}</b>`,
      `👥 Site users: <b>${Number(users?.n || 0)}</b>`,
    ];
    const topRows = top.results || [];
    if (topRows.length) lines.push("", "🏆 <b>Top downloads today</b>",
      ...topRows.map((r, i) => `${i + 1}. ${esc(r.title)} — ${Number(r.n)}`));
    return lines.join("\n");
  } },

  search: { level: "moderator", run: async ({ env, rest }) => {
    const q = rest.trim();
    if (q.length < 2) return "Usage: /search title words";
    const rows = (await env.DB.prepare(
      "SELECT v.id,v.title,v.category,COALESCE(v.approval_status,'approved') AS st,u.username AS uploader " +
      "FROM videos v LEFT JOIN users u ON u.id=v.owner_id WHERE v.title LIKE ? ORDER BY v.created_at DESC LIMIT 10")
      .bind("%" + q.replace(/[%_]/g, "") + "%").all().catch(() => ({ results: [] }))).results || [];
    if (!rows.length) return `🔍 No card matches “${esc(q)}”.`;
    return `🔍 <b>${rows.length} result${rows.length === 1 ? "" : "s"}</b>\n` + rows.map(r =>
      `🎬 <b>${esc(r.title)}</b>\n   ${esc(r.category || "-")} · ${esc(r.st)} · by @${esc(r.uploader || "?")} · <code>${esc(String(r.id).slice(0, 8))}</code>`).join("\n");
  } },

  deletecard: { level: "owner", run: async ({ env, chatId, args }) => {
    const prefix = String(args[0] || "").trim().toLowerCase();
    if (prefix.length < 4) return "Usage: /deletecard <id-prefix from /search>";
    const rows = (await env.DB.prepare(
      "SELECT id,title FROM videos WHERE lower(id) LIKE ? LIMIT 2").bind(prefix + "%").all().catch(() => ({ results: [] }))).results || [];
    if (!rows.length) return "No card with that id.";
    if (rows.length > 1) return "That id prefix matches more than one card — use more characters.";
    await reply(env, chatId, `🗑 Delete <b>${esc(rows[0].title)}</b>? This removes the card and its download links.`,
      { inline_keyboard: [[
        { text: "🗑 Yes, delete", callback_data: `delcard:${rows[0].id}` },
        { text: "✖ Cancel", callback_data: "noop" },
      ]] });
    return null;
  } },

  announce: { level: "owner", run: async ({ env, actor, rest }) => {
    const body = rest.trim().slice(0, 500);
    if (!body) return "Usage: /announce your announcement text";
    const owner = await siteOwner(env);
    let sent = 0;
    for (let offset = 0; ; offset += 500) {
      const users = (await env.DB.prepare("SELECT id FROM users WHERE id<>? ORDER BY rowid LIMIT 500 OFFSET ?")
        .bind(owner?.id || "", offset).all().catch(() => ({ results: [] }))).results || [];
      for (const u of users) await notify(env, u.id, "message", null, "📣 Announcement", body, owner?.id);
      sent += users.length;
      if (users.length < 500) break;
    }
    await audit(env, actor, "announce", `${sent} users: ${body.slice(0, 120)}`);
    return `📣 Announcement sent to <b>${sent}</b> site users.`;
  } },

  applications: { level: "moderator", run: async ({ env, chatId }) => {
    await ensureRecruitment(env);
    const rows = (await env.DB.prepare(
      "SELECT a.*,u.username AS site_username FROM recruitment_applications a JOIN users u ON u.id=a.user_id WHERE a.status='pending' ORDER BY a.created_at ASC LIMIT 20"
    ).all()).results || [];
    if (!rows.length) return "📥 No pending applications.";
    const seats = await seatCounts(env);
    await reply(env, chatId, `📥 <b>${rows.length} pending application${rows.length === 1 ? "" : "s"}</b> (oldest first)\nSeats left — Administrators: ${seats.admin.remaining}/${seats.admin.total} · Moderators: ${seats.moderator.remaining}/${seats.moderator.total}`);
    for (const a of rows)
      await reply(env, chatId, applicationText(a, a.site_username), applicationKeyboard(a));
    return null;
  } },

  recruitment: { level: "moderator", run: async ({ env, chatId }) => {
    if (!recruitOpen()) return "📅 Recruitment Program 2027 applications closed on 31 January 2027.";
    await sendLaunchPost(env, chatId);
    return null;
  } },

  /* One-time broadcast of the launch post to everyone who has ever
     started this bot (telegram_access + telegram_outsiders).
     telegram_launch_sent dedupes: re-running only reaches people
     who started the bot since, or whose send failed. Owner only —
     there is deliberately no unauthenticated trigger. */
  launchpost: { level: "owner", run: async ({ env, actor, chatId }) => {
    if (!recruitOpen()) return "📅 Applications already closed — launch post not broadcast.";
    await ensureRecruitment(env);
    const ids = new Set();
    for (const q of ["SELECT telegram_id FROM telegram_access", "SELECT telegram_id FROM telegram_outsiders"]) {
      const rows = (await env.DB.prepare(q).all().catch(() => ({ results: [] }))).results || [];
      for (const r of rows) if (r.telegram_id) ids.add(r.telegram_id);
    }
    let sent = 0, skipped = 0, failed = 0;
    const list = [...ids];
    for (let i = 0; i < list.length; i += 20) {
      await Promise.all(list.slice(i, i + 20).map(async (id) => {
        const claim = await env.DB.prepare(
          "INSERT OR IGNORE INTO telegram_launch_sent(telegram_id,sent_at) VALUES(?,?)"
        ).bind(id, nowSec()).run();
        if (!claim.meta.changes) { skipped++; return; }
        const r = await sendLaunchPost(env, id);
        if (r.ok) sent++;
        else {
          failed++;
          await env.DB.prepare("DELETE FROM telegram_launch_sent WHERE telegram_id=?").bind(id).run().catch(() => {});
        }
      }));
    }
    const channels = await postLaunchToChannels(env, { force: true }).catch((e) => [{ channel: "@DRM_Premium", status: "failed", error: String(e?.message || e) }]);
    const channelLines = channels.map((c) =>
      c.status === "posted" ? `📢 ${c.channel}: posted ✅`
      : c.status === "already" ? `📢 ${c.channel}: already posted ⏭`
      : `📢 ${c.channel}: failed ❌ (${esc(c.error || "bot is not a channel admin with Post Messages rights")})`).join("\n");
    await audit(env, actor, "launchpost", `sent=${sent} skipped=${skipped} failed=${failed} channels=${channels.map((c) => `${c.channel}:${c.status}`).join(",")}`);
    return `🚀 Launch post broadcast done.\n✅ Sent: <b>${sent}</b> · ⏭ Already had it: <b>${skipped}</b> · ❌ Failed: <b>${failed}</b>\n${channelLines}\nNew people who start the bot get it automatically on /start.`;
  } },

  approve: { level: "moderator", run: (ctx) => verdict(ctx, "approved") },
  reject: { level: "moderator", run: (ctx) => verdict(ctx, "rejected") },
};

async function verdict({ env, actor, args }, result) {
  const prefix = String(args[0] || "").trim().toLowerCase();
  if (prefix.length < 4) return `Usage: /${result === "approved" ? "approve" : "reject"} <id-prefix from /pending>`;
  const rows = (await env.DB.prepare(
    "SELECT id,title,owner_id,approval_status,featured,category,category_slug FROM videos WHERE lower(id) LIKE ? LIMIT 2"
  ).bind(prefix + "%").all()).results || [];
  if (!rows.length) return "No pending card with that id.";
  if (rows.length > 1) return "That id prefix matches more than one pending card — use more characters.";
  const target = rows[0];
  await ensurePendingEdits(env).catch(() => {});
  const pe = await env.DB.prepare("SELECT editor_id,payload_json,updated_at FROM pending_edits WHERE video_id=?").bind(target.id).first().catch(() => null);
  if (pe && (target.approval_status || "approved") === "approved") {
    let pay = null;
    if (result === "approved") {
      try { pay = JSON.parse(pe.payload_json); } catch {}
      if (!pay || !Array.isArray(pay.links)) return "Stored edit is unreadable.";
      /* Featured stays as-is unless the editor was Owner/Moderator. */
      const editor = pe.editor_id ? await env.DB.prepare("SELECT role FROM users WHERE id=?").bind(pe.editor_id).first().catch(() => null) : null;
      if (!editor || !["owner", "moderator"].includes(editor.role)) pay.featured = !!target.featured;
    }
    /* Approve recheck (same as site API): a link in this edit may
       have gone live on another card while it waited — block the
       approve, name that card, keep the pending edit. */
    if (result === "approved") {
      const urls = [...new Set((pay.links || []).map(l => l.url).filter(Boolean))];
      let dupe = null;
      for (let i = 0; i < urls.length && !dupe; i += 50) {
        const chunk = urls.slice(i, i + 50);
        const r = await env.DB.prepare(
          "SELECT l.quality,v.title FROM video_links l JOIN videos v ON v.id=l.video_id WHERE l.url IN (" +
          chunk.map(() => "?").join(",") + ") AND l.video_id<>? LIMIT 1"
        ).bind(...chunk, target.id).first().catch(() => null);
        if (r) dupe = r;
      }
      if (dupe) return `⛔ Cannot approve: this download link already exists on <b>${esc(String(dupe.title || "another card").slice(0, 80))}</b> (${esc(dupe.quality)}). The pending update stays until that is resolved.`;
    }
    /* Claim first (same guard as site API): conditional DELETE on
       the exact version read — one verdict wins, a re-edit landing
       mid-verdict stays pending instead of being discarded. */
    if (result === "approved") await ensurePendingEdits(env); /* before the claim: a failed ALTER must not lose the edit */
    const claim = await env.DB.prepare("DELETE FROM pending_edits WHERE video_id=? AND updated_at=?").bind(target.id, pe.updated_at).run();
    if (!claim.meta.changes) return "That update was just changed or already decided — send /pending and review the latest version.";
    if (result === "approved") await applyPendingEdit(env, target.id, pay, pe.editor_id);
    await env.DB.prepare(
      "UPDATE notifications SET read_at=? WHERE video_id=? AND type IN ('pending_upload','pending_edit') AND read_at IS NULL"
    ).bind(Date.now(), target.id).run().catch(() => {});
    const owner2 = await siteOwner(env);
    if (pe.editor_id && pe.editor_id !== owner2?.id) {
      await notify(env, pe.editor_id, result, target.id, target.title,
        result === "approved" ? "Your update was approved and is now live." : "Your update was rejected by a moderator. The live card is unchanged.",
        owner2?.id);
    }
    await audit(env, actor, result + "_edit", `${target.id} ${target.title}`);
    return result === "approved"
      ? `✅ Update approved — <b>${esc(target.title)}</b> now shows the new version.`
      : `🚫 Update rejected — <b>${esc(target.title)}</b> stays as it was.`;
  }
  if ((target.approval_status || "approved") !== "pending") return "That card is no longer pending.";
  /* Same conditional-UPDATE guard as the site API: verdict only from
     pending, so a repeat verdict changes nothing and notifies nobody. */
  const upd = await env.DB.prepare(
    "UPDATE videos SET approval_status=?,published=?,updated_at=? WHERE id=? AND COALESCE(approval_status,'approved')='pending'"
  ).bind(result, result === "approved" ? 1 : 0, Date.now(), target.id).run();
  if (!upd.meta.changes) return "That card is no longer pending.";
  /* Card edited into a brand-new category while pending: create the
     category row now that it goes live. */
  if (result === "approved") {
    const cat = await ensureCategory(env, target.category, target.category_slug, target.owner_id).catch(() => null);
    if (cat && (cat.name !== target.category || cat.slug !== target.category_slug))
      await env.DB.prepare("UPDATE videos SET category=?,category_slug=? WHERE id=?").bind(cat.name, cat.slug, target.id).run().catch(() => {});
  }
  await env.DB.prepare(
    "UPDATE notifications SET read_at=? WHERE video_id=? AND type='pending_upload' AND read_at IS NULL"
  ).bind(Date.now(), target.id).run().catch(() => {});
  const owner = await siteOwner(env);
  if (target.owner_id && target.owner_id !== owner?.id) {
    await notify(env, target.owner_id, result, target.id, target.title,
      result === "approved" ? "Your upload was approved and is now live." : "Your upload was rejected by a moderator.",
      owner?.id);
  }
  /* 8A: Telegram approval notifies followers exactly like the site. */
  if (result === "approved") await notifyFollowersOfUpload(env, { ownerId: target.owner_id, videoId: target.id, title: target.title });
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
      } else if (action === "link" && id) {
        const l = await env.DB.prepare("SELECT quality,url FROM video_links WHERE id=?").bind(id).first().catch(() => null);
        await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: l ? `${l.quality} link below — tap to copy` : "Link not found" });
        if (l && cq.message?.chat?.id) await reply(env, cq.message.chat.id, `📋 <b>${esc(l.quality)}</b>\n<code>${esc(l.url)}</code>`,
          { inline_keyboard: [[{ text: "✏️ Update this link", switch_inline_query_current_chat: `/updatelink ${id} ` }]] });
      } else if (action === "delcard" && id) {
        if (actor.level !== "owner") { await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "Owner-level only ⛔" }); return new Response("ok"); }
        const v = await env.DB.prepare("SELECT id,title FROM videos WHERE id=?").bind(id).first().catch(() => null);
        if (v) {
          await ensurePendingEdits(env).catch(() => {});
          await deleteCard(env, id);
          await audit(env, actor, "deletecard", `${v.id} ${v.title}`);
        }
        await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: v ? "Deleted 🗑" : "Already gone" });
        if (cq.message?.chat?.id) await reply(env, cq.message.chat.id, v ? `🗑 Deleted — <b>${esc(v.title)}</b>` : "That card is already gone.");

      } else if (action === "aopen" && id) {
        if (actor.level !== "owner") { await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "Owner-level only ⛔" }); return new Response("ok"); }
        await tg(env, "answerCallbackQuery", { callback_query_id: cq.id });
        const open = String(cq.data).split(":")[2] === "1";
        if (cq.message?.chat?.id && cq.message?.message_id)
          await editAudioList(env, cq.message.chat.id, cq.message.message_id, open ? id : null, null);
      } else if (action === "arank" && id) {
        if (actor.level !== "owner") { await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "Owner-level only ⛔" }); return new Response("ok"); }
        const rank = Number(String(cq.data).split(":")[2] || 0);
        const t = await audioTrackByKey(env, id);
        if (t) {
          /* Rank swap: the track holding the target rank takes this
             track's old rank (or its place in the list when this
             track was unranked), so numbers swap instead of the
             displaced track falling anywhere. */
          const me = await env.DB.prepare("SELECT rank,sort_order FROM audio_tracks WHERE id=?").bind(t.id).first().catch(() => null);
          if (rank >= 1 && rank <= 3 && me && me.rank !== rank) {
            const holder = await env.DB.prepare("SELECT id,sort_order FROM audio_tracks WHERE rank=? AND id!=?").bind(rank, t.id).first().catch(() => null);
            if (holder) {
              await env.DB.prepare("UPDATE audio_tracks SET rank=?,sort_order=? WHERE id=?")
                .bind(me.rank ?? null, me.sort_order, holder.id).run();
              await env.DB.prepare("UPDATE audio_tracks SET sort_order=? WHERE id=?").bind(holder.sort_order, t.id).run();
            }
          }
          await env.DB.prepare("UPDATE audio_tracks SET rank=? WHERE id=?").bind(rank >= 1 && rank <= 3 ? rank : null, t.id).run();
          await audit(env, actor, "audio_rank", `${t.title} rank=${rank || "none"}`);
        }
        await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: t ? (rank ? `${MEDALS[rank]} ${t.title}` : `Rank cleared — ${t.title}`) : "Track not found" });
        if (cq.message?.chat?.id && cq.message?.message_id)
          await editAudioList(env, cq.message.chat.id, cq.message.message_id, id, null);
      } else if (action === "adel" && id) {
        if (actor.level !== "owner") { await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "Owner-level only ⛔" }); return new Response("ok"); }
        await tg(env, "answerCallbackQuery", { callback_query_id: cq.id });
        if (cq.message?.chat?.id && cq.message?.message_id)
          await editAudioList(env, cq.message.chat.id, cq.message.message_id, id, id);
      } else if (action === "adelok" && id) {
        if (actor.level !== "owner") { await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "Owner-level only ⛔" }); return new Response("ok"); }
        const t = await audioTrackByKey(env, id);
        let note = "";
        if (t) {
          const fileName = githubAudioFileName(t.url);
          if (fileName && env.GITHUB_TOKEN) {
            const cur = await githubContents(env, "GET", `audio/${encodeURIComponent(fileName)}?ref=main`);
            if (cur.ok && cur.data.sha) {
              const del = await githubContents(env, "DELETE", `audio/${encodeURIComponent(fileName)}`,
                { message: `Delete audio track ${fileName} via Telegram bot`, sha: cur.data.sha, branch: "main" });
              if (!del.ok) note = ` GitHub file delete failed (HTTP ${del.status}).`;
            }
          } else if (fileName) note = " ⚠️ GITHUB_TOKEN secret নেই — GitHub file রয়ে গেছে, গান ফিরে আসতে পারে।";
          await env.DB.prepare("DELETE FROM audio_tracks WHERE id=?").bind(t.id).run();
          await audit(env, actor, "audio_delete", t.title);
        }
        await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: t ? "Deleted 🗑" : "Already gone" });
        if (cq.message?.chat?.id && cq.message?.message_id)
          await editAudioList(env, cq.message.chat.id, cq.message.message_id, null, null);
        if (note && cq.message?.chat?.id) await reply(env, cq.message.chat.id, esc(note.trim()));
      } else if (action === "pendpage" && id) {
        if (actor.level !== "owner" && actor.level !== "moderator") { await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "Moderator-level only ⛔" }); return new Response("ok"); }
        await tg(env, "answerCallbackQuery", { callback_query_id: cq.id });
        if (cq.message?.chat?.id) await sendPendingPage(env, cq.message.chat.id, Math.max(0, parseInt(id, 10) || 0));
      } else if ((action === "appok" || action === "appno") && id) {
        const r = await verdictApplication(env, id, action === "appok" ? "approved" : "rejected", null);
        const pos = r.app?.position === "moderator" ? "Moderator" : "Administrator";
        const text = r.ok
          ? (action === "appok" ? `✅ Approved — @${r.app.site_username} is now ${pos}` : `🚫 Rejected — @${r.app.site_username}`)
          : `⚠️ ${r.error}`;
        await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: text.slice(0, 190) });
        if (cq.message?.chat?.id) await reply(env, cq.message.chat.id, esc(text));
        await audit(env, actor, action === "appok" ? "application_approve" : "application_reject", `${id} ${r.ok ? "ok" : r.error}`);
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
  if (!from || !chatId) return new Response("ok");
  const audioFile = message.audio || (message.document && /\.(mp3|m4a|aac|ogg|opus|wav|flac|webm)$/i.test(message.document.file_name || "") ? message.document : null);
  if (audioFile && !text) {
    try {
      const actor = await resolveAccess(env, from);
      if (!actor) { await reply(env, chatId, OUTSIDER_LINES[0]); return new Response("ok"); }
      if (actor.level !== "owner") { await reply(env, chatId, "⛔ Owner-level only."); return new Response("ok"); }
      const size = Number(audioFile.file_size || 0);
      if (size > 20 * 1024 * 1024) { await reply(env, chatId, "⚠️ File 20 MB-এর বড় — Telegram bot দিয়ে এত বড় file নেওয়া যায় না। Link দিয়ে যোগ করো: <code>/addaudio Title | https://link</code>"); return new Response("ok"); }
      if (!env.GITHUB_TOKEN) { await reply(env, chatId, "⚠️ Audio file যোগ করতে Cloudflare Pages-এ <b>GITHUB_TOKEN</b> secret লাগবে (fine-grained, শুধু DRM-Premium repo, Contents read/write)। Secret বসিয়ে redeploy করলেই file পাঠালে playlist-এ উঠবে। ততক্ষণ link দিয়ে যোগ করা যাবে: <code>/addaudio Title | https://link</code>"); return new Response("ok"); }
      const rawName = String(audioFile.file_name || `${audioFile.title || "track"}.mp3`).replace(/[\\/]/g, " ").trim();
      const fileName = /\.(mp3|m4a|aac|ogg|opus|wav|flac|webm)$/i.test(rawName) ? rawName : `${rawName}.mp3`;
      const gf = await tg(env, "getFile", { file_id: audioFile.file_id });
      if (!gf.ok || !gf.result?.file_path) { await reply(env, chatId, "⚠️ Telegram থেকে file-টা পাওয়া গেল না। আবার পাঠাও।"); return new Response("ok"); }
      const dl = await fetch(`https://api.telegram.org/file/bot${env.TELEGRAM_BOT_TOKEN}/${gf.result.file_path}`);
      if (!dl.ok) { await reply(env, chatId, "⚠️ File download ব্যর্থ। আবার পাঠাও।"); return new Response("ok"); }
      const bytes = new Uint8Array(await dl.arrayBuffer());
      const put = await githubContents(env, "PUT", `audio/${encodeURIComponent(fileName)}`,
        { message: `Add audio track ${fileName} via Telegram bot`, content: b64encode(bytes), branch: "main" });
      if (!put.ok) { await reply(env, chatId, `⚠️ GitHub-এ upload ব্যর্থ (HTTP ${put.status})। একই নামের file আগেই থাকলে নাম বদলে পাঠাও।`); return new Response("ok"); }
      await audit(env, actor, "audio_add_file", fileName);
      await reply(env, chatId, `✅ Added — <b>${esc(fileName.replace(/\.[^.]+$/, ""))}</b>`);
      await sendAudioList(env, chatId);
    } catch (e) {
      console.error("telegram audio upload error", String(e?.message || e));
      await reply(env, chatId, "⚠️ Something broke on my side. Try again in a moment.").catch(() => {});
    }
    return new Response("ok");
  }
  if (!text) return new Response("ok");
  try {
    const actor = await resolveAccess(env, from);
    if (!actor) {
      /* Recruitment: anyone starting the bot (or asking for
         /recruitment) gets the launch post first. Other outsider
         commands keep the sarcastic control-room reply below. */
      const ocmd = (text.match(/^\/(start|recruitment)(?:@\w+)?(?:\s|$)/i) || [])[1];
      if (ocmd && recruitOpen()) {
        try {
          await ensureRecruitment(env);
          await env.DB.prepare("INSERT INTO telegram_outsiders(telegram_id,username,hits,last_at) VALUES(?,?,1,?) ON CONFLICT(telegram_id) DO UPDATE SET hits=hits+1,username=excluded.username,last_at=excluded.last_at").bind(from.id, cleanUsername(from.username), nowSec()).run();
        } catch (e) { console.warn("outsider counter failed", String(e?.message || e)); }
        await postLaunchToChannels(env).catch(() => {});
        await sendLaunchPost(env, chatId);
        return new Response("ok");
      }
      let count = 1;
      try {
        await env.DB.prepare("INSERT INTO telegram_outsiders(telegram_id,username,hits,last_at) VALUES(?,?,1,?) ON CONFLICT(telegram_id) DO UPDATE SET hits=hits+1,username=excluded.username,last_at=excluded.last_at").bind(from.id, cleanUsername(from.username), nowSec()).run();
        const row = await env.DB.prepare("SELECT hits FROM telegram_outsiders WHERE telegram_id=?").bind(from.id).first();
        count = row?.hits || 1;
      } catch (e) { console.warn("outsider counter failed", String(e?.message || e)); }
      await reply(env, chatId, count <= 100 ? OUTSIDER_LINES[count - 1] : "আর কথা বলার রুচি নেই।");
      return new Response("ok");
    }
    if (BUTTON_PROMPTS[text]) { await reply(env, chatId, BUTTON_PROMPTS[text], true); return new Response("ok"); }
    const effective = BUTTON_COMMANDS[text] ? "/" + BUTTON_COMMANDS[text] : text.replace(/^@\w+\s*(?=\/)/, "");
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
    if (name === "start" && recruitOpen()) {
      await postLaunchToChannels(env).catch(() => {});
      await sendLaunchPost(env, chatId).catch(() => {});
    }
    const out = await cmd.run({ env, actor, chatId, args: rest ? rest.split(/\s+/) : [], rest });
    if (out) await reply(env, chatId, out, ["start","help"].includes(name));
    if (name === "start" && actor.claimed && actor.username === "drm_mominur") {
      try { await sendMominurVoice(env, chatId, actor); }
      catch (e) { console.warn("mominur voice failed", String(e?.message || e)); }
    }
  } catch (e) {
    console.error("telegram bot error", String(e?.message || e));
    await reply(env, chatId, "⚠️ Something broke on my side. Try again in a moment.").catch(() => {});
  }
  return new Response("ok");
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  /* Fixed-content, once-per-channel launch trigger. The content is
     the official launch post and dedupe + 5-minute failed-attempt
     cooldown live in postLaunchToChannels, so this endpoint can
     only ever cause that one post per channel. It exists so the
     channel post can be triggered from outside Telegram right
     after the bot is added as a channel admin. */
  if (url.searchParams.get("channelpost") === "launch") {
    if (!recruitOpen()) return Response.json({ ok: false, error: "applications closed" });
    const channels = await postLaunchToChannels(context.env).catch((e) =>
      [{ channel: "@DRM_Premium", status: "failed", error: String(e?.message || e) }]);
    return Response.json({ ok: channels.some((c) => c.status === "posted" || c.status === "already"), channels });
  }
  /* Fixed-content, once-only maintenance notice (2027-01-02).
     Same dedupe pattern as the launch trigger above: this endpoint
     can only ever cause that one post to @DRM_Premium. */
  if (url.searchParams.get("channelpost") === "maintenance") {
    const result = await postMaintenanceToChannel(context.env).catch((e) =>
      ({ status: "failed", error: String(e?.message || e) }));
    return Response.json({ ok: result.status === "posted" || result.status === "already", result });
  }
  /* Setup endpoints change bot config: Owner only, proven by the same
     webhook secret Telegram sends us. No secret, no setup. */
  if (url.searchParams.has("setup")) {
    const secret = context.env.TELEGRAM_WEBHOOK_SECRET;
    if (!secret || url.searchParams.get("secret") !== secret)
      return new Response("forbidden", { status: 403 });
  }
  if (url.searchParams.get("setup") === "all") {
    const env = context.env;
    const wh = await tg(env, "setWebhook", { url: "https://drmpremium.bond/telegram", secret_token: env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ["message", "callback_query"] });
    const cmds = await tg(env, "setMyCommands", { commands: [
      { command: "start", description: "Open control room" }, { command: "pending", description: "Pending uploads" },
      { command: "topcat", description: "Top categories" }, { command: "access", description: "Bot access list" },
      { command: "delivery", description: "Recent deliveries" }, { command: "report", description: "Today's report" },
      { command: "search", description: "Find cards" }, { command: "applications", description: "Pending applications" },
      { command: "recruitment", description: "Recruitment launch post" }, { command: "audio", description: "Playlist rank/delete" }, { command: "help", description: "All commands" },
    ] });
    const menu = await tg(env, "setChatMenuButton", { menu_button: { type: "commands" } });
    const me = await tg(env, "getMe", {});
    return Response.json({ webhook: !!wh.ok, commands: !!cmds.ok, menu: !!menu.ok, username: me.result?.username || null });
  }
  if (url.searchParams.get("setup") === "photo") {
    const env = context.env;
    const bin = Uint8Array.from(atob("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AECIAAAAgBABAAAAIQIAAABCBAAAAIQIAAAACBEAAAAQIgAAACBEAAAAQIgAAACAEAEAAAAhAgAAAEIEAAAAhAgAAAAIEQAAABAiAAAAIEQAAABAiAAAAIAQAQAAACECAAAAQgQAAACECAAAAAgRAAAAECIAAAAgRAAAAECIAAAAgBABAAAAIQIAAABCBAAAAIQIAAAACBEAAAAQIgAAACBEAAAAQIgAAACAEAEAAAAhAgAAAEIEAAAAhAgAAAAIEQAAABAiAAAAIEQAAABAiAAAAIAQAQAAACECAAAAQgQAAACECAAAAAgRAAAAECIAAAAgRAAAAECIAAAAgBABAAAAIQIAAABCBAAAAIQIAAAACBEAAAAQIgAAACBEAAAAQIgAAACAEAEAAAAhAgAAAEIEAAAAhAgAAAAIEQAAABAiAAAAIEQAAABAiAAAAIAQAQAAACECAAAAQgQAAACECAAAAAgRAAAAECIAAAAgRAAAAECIAAAAgBABAAAAIQIAAABCBAAAAIQIAAAACBEAAAAQIgAAACBEAAAAQIgAAACAEAEAAAAhAgAAAEIEAAAAhAgAAAAIEQAAABAiAAAAIEQAAABAiAAAAIAQAQAAACECAAAAQgQAAACECAAAAAgRAAAAECIAAAAgRAAAAECIAAAAgBABAAAAIQIAAABCBAAAAIQIAAAACBEAAAAQIgAAACBEAAAAQIgAAACAEAEAAAAhAgAAAEIEAAAAhAgAAAAIEQAAABAiAAAAIEQAAABAiAAAAIAQAQAAACECAAAAQgQAAACECAAAAAgRAAAAECIAAAAgRAAAAECIAAAAgBABAAAAIQIAAABCBAAAAIQIAAAACBEAAAAQIgAAACBEAAAAQIgAAACAEAEAAAAhAgAAAEIEAAAAhAgAAAAIEQAAABAiAAAAIEQAAABAiAAAAIAQAQAAACECAAAAQgQAAACECAAAAAgRAAAAECIAAAAgRAAAAECIAAAAgBABAAAAIf8Pc0IbZuMbTWcAAAAASUVORK5CYII="), c => c.charCodeAt(0));
    const form = new FormData();
    form.append("photo", JSON.stringify({ type: "static", photo: "attach://logo" }));
    form.append("logo", new Blob([bin], { type: "image/png" }), "logo.png");
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/setMyProfilePhoto`, { method: "POST", body: form });
    const data = await r.json().catch(() => ({}));
    return Response.json({ ok: !!data.ok, description: data.description || null });
  }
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
