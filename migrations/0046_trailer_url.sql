-- 0046_trailer_url (2026-12-26): optional YouTube trailer per card
-- (2A-modified, gallery uiux-errors-10e). videos.trailer_url holds
-- ONE canonical https://www.youtube.com/watch?v=<id> URL rebuilt
-- server-side from the extracted ID (watch / youtu.be / Shorts /
-- embed accepted on upload create + edit), or NULL/'' for no
-- trailer. The card shows its centre glass play button only when
-- this is set. API/bot also add the column lazily (fail-safe), so
-- code may deploy before this is applied. ALTER TABLE ADD COLUMN
-- is not re-runnable once applied.
ALTER TABLE videos ADD COLUMN trailer_url TEXT;
