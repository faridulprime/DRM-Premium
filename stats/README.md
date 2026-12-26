# Stats / পরিসংখ্যান

Owner-only download stats at **`/stats`** (2026-12-18), linked from the
profile menu only when the signed-in user is the Owner.

- `stats.html/css/js` — premium page: total gateway views/downloads,
  conversion, countries, by-day chart + list (6A Tap Readout,
  gallery uiux-errors-10f, modified colours: tap a bar for day +
  downloads; unselected bars white tinting into a blue gradient as
  they get taller, tapped bar solid blue), top contents (card
  title + poster), by download link/quality, by country. Range:
  7 / 30 / 90 days / all time.
- Data: `GET /api/stats/downloads?days=N` — **Owner only** (403 for
  everyone else, including Admin/Moderator). Aggregates
  `download_clicks` (gateway `view` + resolved `download` rows).
- Country comes from Cloudflare `req.cf.country` (two-letter code,
  migration `0032`); **no IP address is stored**. Rows recorded
  before `0032` show as Unknown. Until `0032` is applied the API
  records without country and the country list stays empty —
  downloads and counting keep working (fail-safe).
- Earnings/CPM by country live in the Adsterra dashboard, not here;
  this page is our own click truth (which card, which link).
- `stats` is a reserved username and a known middleware segment, so
  `/stats` can never be a public profile. The page is `noindex`.
