# DRM Toast — Design 08 Top Banner (canonical)

> The site's ONE toast. Chosen 2026-12-15 from Toast Popup Designs (০৮ Top Banner),
> replacing the old copy pill toast (deleted). Do not invent another popup style.

## Where it lives (ownership)
All toast code is ONLY in `toast-popup/`: `toast-popup.html` (mount fragment,
injected by middleware), `toast-popup.css`, `toast-popup.js`, `README.md`.
No other folder may style or build a toast. Loaded on homepage + upload
(`?v=toast-01`, css after component css, js before homepage.js / upload.js).

## Design (exact)
Full-width banner dropping from the top: `top:0;left:0;right:0`, centred row,
gap 12px, padding 14px 16px, shadow `0 14px 36px rgba(0,0,0,.45)`,
animation drop .5s cubic-bezier(.2,1.15,.3,1) from translateY(-110%),
exit .35s fade + translateY(-110%).
- Success: gradient `#14532d → #16a34a 55% → #14532d`, check icon drawn (.45s).
- Error: gradient `#7f1d1d → #dc2626 55% → #7f1d1d`, icon bg `#ff4d4f`.
- Warning: gradient `#7c2d12 → #ea8a0c 55% → #7c2d12`, icon bg `#ff9f2e`, icon ink `#191919`.
- Icon: 34px circle, `rgba(255,255,255,.2)`, svg 20px.
- Title 700 14.5px white; sub 12.5px white opacity .72.
- Action (optional): white pill 700 13px, padding 9px 14px, ink = dark shade of type;
  click → done state bg `#052e16`, text `#4ade80` (e.g. View → Opened ✓), closes after 1.8s.
- Close: 32px circle, opacity .55 → 1 on hover.
- Auto-close 4.5s; hover pauses timer (min remaining 600ms). One toast at a time.
- Reduced motion respected.

## API
```js
DRMToast.show({type:"success",title:"Copy Successfully",
  sub:"Link copied to clipboard — ready to share.",
  action:{label:"View",doneLabel:"Opened ✓",onClick:fn}});
DRMToast.show("Chat deleted.");          // success
DRMToast.show("Pick a title first.","warning");
DRMToast.show("Message failed.","error");
DRMToast.dismiss();
```
Existing callers: email copy + `msgToast()` (homepage/notifications),
`toast()` (upload). They only call DRMToast — no toast markup/styles elsewhere.
(The in-chat dock notice `.msg-dock-notice` is a messages-component notice
inside the chat window, not the site toast.)
