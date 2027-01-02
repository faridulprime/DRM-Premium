# countdown/

Reusable page countdown overlay (example_5 Editorial / Slate): blurs the
whole page and shows a fixed countdown until the end time in
`countdown.js`, then removes itself automatically. After the end time
the script is a no-op.

## Use on a page

Add only these two tags to the page:

```html
<link rel="stylesheet" href="/countdown/countdown.css?v=countdown-1">
<script src="/countdown/countdown.js?v=countdown-1" defer></script>
```

Optional per-page overrides on the script tag: `data-end="2027-01-03T03:02:39+06:00"`,
`data-title="Opening soon."`, `data-message="..."`.

## Remove

Delete this whole `countdown/` folder. Pages still carrying the two tags
render normally (the missing CSS/JS simply 404).

## Current install

`/developer` (`developer/developer.html`), ending
2027-01-03 03:02:39 Asia/Dhaka (4 hours from 2027-01-02 23:02:39).
