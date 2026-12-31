# Content Card / কনটেন্ট কার্ড

## ⚠️ Rule — read this first

**This `content-card/` folder holds ALL content cards on the site.**
One card type = one set of html/css/js files inside this folder. Future
card types must **never** get a new top-level folder — e.g. an anime card
would be `anime-card.html/css/js` here, a series card `series-card.*` here.
If a new card needs middleware injection, add its clean path
`/content-card/<type>-card` in `functions/_middleware.js` and one line to
the file list below.

## Files
- `content-card.html` — `<template id="drmContentCardTemplate">` fragment;
  middleware injects it at `<!--DRM-CONTENT-CARD-->` (clean path
  `/content-card/content-card`). JS fills the `{{...}}` placeholders.
- `content-card.css` — the card's own CSS, loaded right after
  `homepage.css`. No other folder may style the card.
- `content-card.js` — render logic, loaded right before `homepage.js`.

## Interface
`window.DRMContentCard`: `html(video)` (card HTML string), `fit(img)`
(sets `--card-ar` from the poster's real ratio), `fitAll(root?)`,
`trailerId(url)`, `openTrailer(id, title, openerEl)`.
Trailer (2A-modified): when `video.trailer_url` is a real YouTube
URL the poster centre shows the premium glass play button
(`.card-trailer-play`); click opens the centred frosted modal
player (`.trailer-backdrop`/`.trailer-modal`, YouTube-nocookie
embed, autoplay, close/backdrop/Esc) and never opens the detail.
No trailer = no play button (the old hover-only fake play disc is
deleted). 1A Auto-Duck Cinema (gallery `uiux-errors-10g`): opening
the trailer calls `DRMAudioPlayer.duckForTrailer()` (music fades
out and pauses, toast "Music paused for trailer" only if it was
playing); close/backdrop/Esc calls `resumeAfterTrailer()` (resumes
at the same volume if it was playing, toast "Trailer closed —
music resumed ♪"). A trailer replacing an open trailer carries
the duck over without a resume/re-duck flicker.

## Dependencies
Uses the shared `DRMUtils.esc()` (`shared/utils.js`) and
homepage.js's `thumb()`, and reads
`window.__currentUser` (pending-card Approve button). The template is
read lazily on first render, so cards do not render without middleware
injection. Card/cast-row/Approve click handlers stay in
`homepage/homepage.js` (`.video-card`, `.card-cast`, `.pending-approve`)
because they are wired to the detail popup, cast window and moderation.
The upload page's live preview card is separate markup in `upload/`.

## Current design
PC design 01 Aurora Glass, mobile design 19 Bubble Pop. Grid: homepage ≥1920px 8 per row (6B), PC 6, 1025–1240px 5, 761–1024px 4 (1A Stepped),
mobile 2 per row; mobile title reserves 2 lines (2A). Real data only — no fake numbers.
Badges, one per corner, never two in one corner: rating top-left,
quality type top-right (e.g. `4K WEB-DL`, from the quality field /
description / title; no data = no badge), content type bottom-left,
category bottom-right. Views appear only when the API provides
`views`/`view_count`, stacked above the type badge. Title, meta and the
lead actor's photo/name sit below the poster; an actor without a photo
shows `assets/icons/default-avatar.svg`. The old site-wide glow is
deleted — do not add text/button glow back.

Poster loading: the poster img is eager (no `loading=lazy`, no
`fetchpriority=low`). Lazy+low left below-fold sections (Top Rated)
solid black until hover/scroll triggered the load — do not re-add.
Poster sizing: stored `thumbnail_url` is usually TMDB `w500`
(sometimes external). For TMDB URLs only,
`posterSrc()` in `content-card.js` swaps the `/t/p/<size>/` segment
and emits `srcset` w185/w342/w500 capped at the stored width (src
w342, `sizes="(max-width:760px) 46vw, 16vw"`, `decoding=async`), so
phones/small screens download a smaller file and nothing ever loads
larger than before. Non-TMDB URLs pass through untouched; TMDB has
no documented WebP format parameter, so none is used. The img
`onerror` removes `srcset` before swapping in the placeholder.

## Live Mirror react (1A, gallery uiux-errors-10c)

The same card in several sections syncs heart + count instantly:
reacting paints every `.card-react` instance of that id
(optimistic, then the server reply repaints all), and a session
mirror registry in `content-card.js` makes later re-renders paint
the mirrored state instead of the stale list payload.

## Report sheet (1A, gallery uiux-errors-10d)
Card context-menu **Report** opens the Frosted Report Sheet in place
(reason chips: Broken link / Wrong quality / Wrong title / Spam /
Other, card preview with the chosen reason, Cancel / Submit report)
and POSTs `{reason}` to `/api/videos/:id/report`. The old homepage
reload with a dead `report` parameter is deleted — nothing reads it.
The API stores `video_reports` (migration `0045`, also created
lazily), dedupes one report per identity+card per 24h
(`already:true`), accepts the session user or the signed guest
cookie, and notifies Owner/Moderators (`video_report`). Success and
failure feedback stay inside the sheet; the page never reloads.

## Long-press click swallow (4A, gallery site-big-errors-10)

A successful 550ms touch long-press opens the card context menu
and arms a one-click swallow (capture listener registered before
the heart/trailer handlers in `content-card.js`): the click fired
when the finger lifts is consumed whole, so it cannot open the
detail, toggle the heart, start the trailer, or close the menu.
Normal taps and right-click are untouched; if no release click
fires, the swallow expires 700ms after touchend/touchcancel.
