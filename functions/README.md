# Functions (Cloudflare)

Must stay at the repo root — Cloudflare Pages requires it.

- `_middleware.js` — clean-URL routing (`pages` map), the `known` set
  of first path segments that are not usernames, fragment injection at
  the `<!--DRM-…-->` placeholders (clean asset paths, no `.html`), and
  the forced `site-shell.css/js` + `user-settings.js` versions.
  **The `/<username>` public-profile route must fall through to
  placeholder injection** — an early asset return leaves profile pages
  without drawer/toast/notifications/shell markup.
  New page = new folder + one `pages` line + the name in `known`
  (+ reserved username in the API). `/sitemap.xml` is generated here
  dynamically: static pages + published/approved content SEO pages
  (`/title/<slug>-<id>`, all categories), static-list fallback if D1
  fails, 1h cache. `/title/<slug>-<id>` is server-rendered here:
  meta/OG/canonical/JSON-LD (Movie/TVSeries/CreativeWork by category),
  5A Compact Hero + Sticky Download Bar (gallery uiux-errors-10g):
  96×144 poster, rating/genre, runtime/audio, quality badges,
  synopsis/cast below, download bar sticky at the bottom —
  highest quality green `⬇ DOWNLOAD`, others dark, quality + size
  inside every pill (empty size = quality only), signed `/go`
  links (raw links never exposed), link back to homepage detail
  (`/?v=<id>`). Detail Share
  copies this SEO URL. `title`/`content` are reserved usernames.
  `robots.txt` is a static root file pointing at it.
- `api/[[path]].js` — the whole API (`/api/*`). Notes for editors:
  the URL variable is `u` — never redeclare it. The avatar handler
  (`/api/admin/users/<id>/avatar`) must stay **before** the admin
  guard or guests/members get 401 and blank avatars. Login errors stay
  generic. Follower lists are owner-only and the following count is
  privacy-gated (see `public-profile/README.md`). Presence respects
  the Active Status setting; chat folders (spam/restricted) and
  message remove/report are enforced here. 6A: `peerVisibility` is
  the one server guard for peer surfaces (presence, profile, follow,
  thread/search, composer, reactions, unread/read-all, avatar, card
  react) — block separates both directions, restrict hides presence
  + contact from the restricted side; own-state cleanup and reports
  stay exempt. 8A: `_follower-notifications.js` notifies followers
  on upload approval/direct publish, batched into one unread row
  per uploader and mute/block-aware. Never expose secrets
  (e.g. the TMDB key) in API responses. Verification/notice email is
  sent by `sendVerificationEmail` through the **Resend API**
  (`RESEND_API_KEY`, from `verification@drmpremium.bond`) — the old
  `google-apps-script/` (`Code.gs`) was deleted completely
  2026-12-18; do not reintroduce it or a `DRM_OTP_TOKEN`.
- Logical rules (2026-12-18): public browse/`/api/videos` return only
  `published=1` **and** approved videos (folder counts too). Pending
  cards + download links are visible to Owner/Moderator (all) and to
  the uploader Admin (own only) — never to other Admins. An Admin edit
  always (re-)pends and unpublishes the video (approved → pending,
  rejected → pending; the request's `published` flag is ignored, so an
  Admin can never self-live a pending card); Owner/Moderator edits keep
  the current approval status. A moderation verdict only applies from
  `pending` (conditional UPDATE; repeat verdicts get 409 and send no
  duplicate notification). Thread reads return the newest page
  (`?limit=` ≤100, `?before=<created_at>:<id>` cursor, `has_more` /
  `next_cursor`); seen-marking happens only on the latest page.
  Conversations are per-peer latest + true unread (window functions,
  no global LIMIT). Caller-sized `IN (...)` lists are chunked at 50
  (`inQuery`) — D1 caps bound variables at 100. Login failures are
  throttled per account / IP / account+IP (`login_rate_limits`,
  migration `0030`; hashed keys only; fail-safe unthrottled until the
  migration is applied to production). A banned/suspended session is
  not signed in: `auth/me` returns `authenticated:false` +
  `restricted:true`, other APIs 423, presence is not published;
  `auth/access-state` + logout still work.
- Ad gateway: `GET /api/go/<token>` (title/quality/wait, never the
  raw URL) + `POST /api/go/<token>/resolve` (countdown enforced
  server-side, 425 if early; staff bypass; signed 10-minute
  `drm_ad_seen` frequency-cap cookie; views/downloads counted in
  `download_clicks`, migration `0031`, fail-safe until applied;
  country from `req.cf.country`, migration `0032`, no IP stored).
- Download stats: `GET /api/stats/downloads?days=7|30|90|0` —
  **Owner only**; totals + by day/content/link-quality/country
  aggregates for the `/stats` page (`stats/`).
  Public `/api/videos` video_links are `{id, quality, go}` only.
- Catalogue pagination + search (1A, gallery site-big-errors-10):
  `GET /api/videos` returns ONE page, never the whole table —
  envelope `{items,total,page,limit,offset,has_more,next_page}` with
  `page`/`limit` (≤60, default 24; `offset` overrides the page start),
  `q` (every word must match title/category/description/cast/
  storyline/year/quality names; ranked exact-title-first, weak
  searches also return a did-you-mean `suggestion`), `category` /
  `categories`, `filters` (JSON folder groups, ANDed, predicates
  mirror homepage `matchesFolder`), `ids` (caller order preserved,
  for Saved), `sort`/`dir` (featured default, release_date, rating,
  title, created_at), and `counts=<folder group>` returning
  `{group,total,counts}` for folder count pills. Rows stay
  SQL-filtered to `published=1` and approved; `reacted_by_me` is
  stamped on the returned page only. `GET /api/videos/:id` also
  returns server-scored `related[]` (shared cast/genre/category/year,
  `related_reason`) since the browser no longer holds the catalogue.
- Public list cache (speed phase 4, 2026-12-18): `GET /api/categories`
  is cached 20s in the isolate (`cachedPublicList`), keyed by version
  + list + `visibility=public` + role bucket
  (anonymous/user/admin/moderator/owner/other). Paginated
  `/api/videos` pages are not isolate-cached; anonymous page responses
  keep the 20s shared-cache permission, identity responses are
  no-store. Both payloads are role-invariant public data — videos
  stay SQL-filtered to `published=1` and approved, categories expose no
  owner fields — so no pending/admin/private row can enter an entry,
  and admin/moderation routes are never cached. Anonymous responses
  (no session user, no session cookie) carry
  `Cache-Control: public, max-age=0, s-maxage=20`; signed-in responses
  stay `no-store`. Every successful video/category/link write
  (create, edit, delete, backfill, moderation verdict, category
  create/rename/delete) calls `bumpPublicLists()` — version bump plus
  map clear — so this isolate serves no pre-write list to a request
  starting after the write; other isolates and any shared-cache copy
  converge within the 20s TTL. Do not add a per-user or pending field
  to these two payloads without removing them from this cache.
