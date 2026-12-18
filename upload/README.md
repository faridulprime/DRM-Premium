# Upload / আপলোড

The upload page (`/upload`) and Poster Finder (`/drmfinder`; the old
`/poster-finder` URL also works). Staff only: Admin uploads stay
pending until a Moderator/Owner approves; Moderator/Owner uploads
publish. The header Upload button shows only to Admin/Moderator/Owner.

## Structure (2026-12-17, owner order)

```
upload/
  README.md                 this index — no loose code files here
  Desktop-Upload/           desktop view: markup, all logic, desktop CSS
  Mobile-Upload/            mobile view: Apple Inset design CSS
```

One DOM, one logic set, two designs. `/upload` serves
`Desktop-Upload/desktop-upload.html` for every screen size; it loads
`desktop-upload.css` always and `Mobile-Upload/mobile-upload.css`
only at ≤760px (`media` attribute + the `@media` block inside).
There is deliberately **no separate mobile HTML**: duplicating the
markup would duplicate every id and let the two views drift apart
and break. Mobile-only elements (Poster Finder panel, TMDB auto box,
pending note, footer) live in the same markup, hidden on desktop by
`desktop-upload.css` and shown by `mobile-upload.css`.

| Folder | README |
|---|---|
| `Desktop-Upload/` | markup, script load order, Poster Finder, category/TMDB/backfill rules |
| `Mobile-Upload/` | design 02 Apple Inset rules + cascade warning — read before editing mobile |

Completed upload (live or pending accepted) shows success briefly,
then leaves `/upload` for the homepage on both mobile and PC;
failure stays on `/upload` with the error. See
`Desktop-Upload/README.md`.
