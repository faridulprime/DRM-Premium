/* Shared video-card operations used by BOTH the site API
   (functions/api/[[path]].js) and the Telegram bot
   (functions/telegram.js), so the two paths can never drift apart
   again (2026-12-26). Underscore file: not a route. */

/* Delete a card and everything that references it, in one batch, so
   no orphan links/reactions/notifications/metadata/folder rows or
   pending edits survive. download_clicks is deliberately KEPT:
   stats history must not shrink when a card is deleted (deleted
   cards show as "(deleted content)" in stats). */
export async function deleteCard(env, videoId) {
  const stmts = ["video_links", "card_reactions", "notifications", "movie_metadata", "movie_folder_assignments", "pending_edits"]
    .map(t => env.DB.prepare("DELETE FROM " + t + " WHERE video_id=?").bind(videoId));
  stmts.push(env.DB.prepare("DELETE FROM videos WHERE id=?").bind(videoId));
  try { await env.DB.batch(stmts); }
  catch (e) {
    /* Optional tables may be missing in some environments: delete
       each on its own, ignoring missing-table errors, then the card. */
    for (const st of stmts.slice(0, -1)) await st.run().catch(() => {});
    await stmts[stmts.length - 1].run();
  }
}

/* Keep movie_metadata.release_year in step with the card's
   release_date whenever an edit goes live (direct edit or
   pending-edit approval, website or Telegram). Clearing the date
   clears the year, so the year filter/folders never keep the card
   under its old year. Fail-safe if the movie-library migration is
   not applied yet. */
export async function syncReleaseYear(env, videoId, releaseDate) {
  const year = /^\d{4}/.test(String(releaseDate || "")) ? Number(String(releaseDate).slice(0, 4)) : null;
  const ts = Math.floor(Date.now() / 1000);
  try {
    await env.DB.prepare(
      "INSERT INTO movie_metadata(video_id,release_year,created_at,updated_at) VALUES(?,?,?,?) " +
      "ON CONFLICT(video_id) DO UPDATE SET release_year=excluded.release_year,updated_at=excluded.updated_at"
    ).bind(videoId, year, ts, ts).run();
  } catch (e) { /* movie library not installed yet */ }
}
