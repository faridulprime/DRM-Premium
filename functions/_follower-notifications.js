/* 8A Follower upload notifications (gallery site-big-errors-10):
   when an upload goes live (moderation approval, Telegram approval,
   or a direct Owner/Moderator publish), every follower gets ONE bell
   notification. Batched: further uploads from the same uploader fold
   into that same unread row while uploads keep arriving within an
   hour of the last one (count + latest title), instead of one bell
   per card. Mute-aware: a follower who muted (or blocked) the
   uploader in conversation_flags gets nothing, and neither does a
   follower the uploader blocked (6A separation). Never throws — a
   notification failure must not fail the approval itself. */
const BATCH_WINDOW_MS = 3600000; /* 1 hour, sliding from the last upload */

function batchBody(username, count, title) {
  const who = username ? "@" + username : "An uploader you follow";
  const latest = String(title || "").trim().slice(0, 80);
  if (count <= 1) return who + " uploaded \u201C" + latest + "\u201D.";
  return who + " uploaded " + count + " new titles. Latest: \u201C" + latest + "\u201D.";
}
function batchCount(body) {
  const m = /uploaded (\d+) new titles/.exec(String(body || ""));
  return m ? Math.max(1, Number(m[1]) || 1) : 1;
}

export async function notifyFollowersOfUpload(env, { ownerId, videoId, title } = {}) {
  const result = { notified: 0, batched: 0, skipped: 0 };
  if (!env?.DB || !ownerId || !videoId) return result;
  try {
    let followers;
    try {
      followers = (await env.DB.prepare(
        "SELECT f.follower_id AS id FROM user_follows f WHERE f.following_id=? AND f.follower_id<>?" +
        " AND NOT EXISTS (SELECT 1 FROM conversation_flags cf WHERE cf.user_id=f.follower_id AND cf.peer_id=f.following_id AND (cf.muted=1 OR cf.blocked=1))" +
        " AND NOT EXISTS (SELECT 1 FROM conversation_flags bf WHERE bf.user_id=f.following_id AND bf.peer_id=f.follower_id AND bf.blocked=1)"
      ).bind(ownerId, ownerId).all()).results || [];
    } catch {
      /* conversation_flags not installed yet: plain follower list. */
      followers = (await env.DB.prepare(
        "SELECT follower_id AS id FROM user_follows WHERE following_id=? AND follower_id<>?"
      ).bind(ownerId, ownerId).all()).results || [];
    }
    if (!followers.length) return result;
    const ids = [...new Set(followers.map((f) => f.id).filter(Boolean))];
    const owner = await env.DB.prepare("SELECT username FROM users WHERE id=?").bind(ownerId).first().catch(() => null);
    const now = Date.now();
    /* One lookup for every follower's open batch + exact-video dedupe,
       so a re-approval / publish toggle of the same card never
       notifies twice and a busy uploader costs O(1) queries. */
    const open = new Map(), already = new Set();
    try {
      const rows = (await env.DB.prepare(
        "SELECT id,user_id,video_id,body,created_at FROM notifications" +
        " WHERE actor_id=? AND type='follower_upload' AND user_id IN (SELECT value FROM json_each(?))" +
        " AND (video_id=? OR (read_at IS NULL AND created_at>=?)) ORDER BY created_at DESC"
      ).bind(ownerId, JSON.stringify(ids), videoId, now - BATCH_WINDOW_MS).all()).results || [];
      for (const r of rows) {
        if (r.video_id === videoId) already.add(r.user_id);
        if (!open.has(r.user_id) && Number(r.created_at) >= now - BATCH_WINDOW_MS) open.set(r.user_id, r);
      }
    } catch { /* notifications table shape unexpected: insert path below still tries */ }
    const insertStmt = (uid) => env.DB.prepare(
      "INSERT INTO notifications(id,user_id,type,video_id,title,body,actor_id,created_at) VALUES(?,?,?,?,?,?,?,?)"
    ).bind(crypto.randomUUID(), uid, "follower_upload", videoId, String(title || "").slice(0, 120), batchBody(owner?.username, 1, title), ownerId, now);
    const updates = [], inserts = [];
    for (const uid of ids) {
      if (already.has(uid)) { result.skipped++; continue; }
      const batch = open.get(uid);
      if (batch) {
        updates.push({ uid, stmt: env.DB.prepare(
          "UPDATE notifications SET video_id=?,title=?,body=?,created_at=? WHERE id=? AND read_at IS NULL"
        ).bind(videoId, String(title || "").slice(0, 120), batchBody(owner?.username, batchCount(batch.body) + 1, title), now, batch.id) });
      } else inserts.push(insertStmt(uid));
    }
    for (let i = 0; i < updates.length; i += 50) {
      const chunk = updates.slice(i, i + 50);
      const done = await env.DB.batch(chunk.map((u) => u.stmt));
      chunk.forEach((u, j) => {
        /* Read between lookup and update: the batch row is closed,
           so this upload gets its own fresh notification instead. */
        if (done?.[j]?.meta?.changes) result.batched++;
        else inserts.push(insertStmt(u.uid));
      });
    }
    for (let i = 0; i < inserts.length; i += 50) await env.DB.batch(inserts.slice(i, i + 50));
    result.notified = inserts.length;
  } catch (e) {
    console.warn("follower upload notify failed", String(e?.message || e));
  }
  return result;
}
