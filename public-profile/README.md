# Public Profile

`/<username>` পেজের সবকিছু এখানে (`public-profile.html/css`, version `public-profile-02`)।

- নামের নিচে Facebook-ধাঁচে **“N followers · N following”** — দুটোতেই click করলে list modal খোলে (avatar, নাম, @username, bio, Follow/Following বাটন; row-তে click করলে ওই profile)।
- Counts-এর ঠিক নিচেই **intro (bio)**।
- **Follow / ✓ Following** বাটন (নিজের profile-এ Edit profile; guest click করলে signup)। নতুন follow হলে ওই user notification পায় (“New follower”)।
- API: `GET /api/public-profile?u=` (counts + viewer state), `GET /api/follows?u=&type=followers|following`, `POST`/`DELETE /api/follows` `{username}`।
- DB: migration `0026_user_follows.sql` (`user_follows` table) — production D1-তে applied 2026-12-16।
