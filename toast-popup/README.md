# Toast Popup — Design 08 Top Banner

The site's **only** toast. All toast code lives in this folder:
`toast-popup.html` (mount fragment, middleware injects it at
`<!--DRM-TOAST-POPUP-->`), `toast-popup.css`, `toast-popup.js`.
No other folder may style or build a toast. Loaded on homepage,
public profile and upload. Design detail: `docs/TOAST-DESIGN.md`.

Full-width banner dropping from the top (green success / red error /
orange warning), icon + title + sub + optional action button
(View → Opened ✓) + close. Auto-closes after 4.5s; hover pauses the
timer; an action click shows the done state and closes after 1.8s.
One toast at a time; reduced motion respected. Long text wraps on
mobile; the close button is an exact circle.

```js
DRMToast.show({type:"success",title:"Copy Successfully",sub:"...",
  action:{label:"View",doneLabel:"Opened ✓",onClick:fn}});
DRMToast.show("Chat deleted.");          // success
DRMToast.show("Failed","error");
DRMToast.dismiss();
```

Callers only call `DRMToast` — no toast markup/styles elsewhere.
(The in-chat dock notice `.msg-dock-notice` is a messages-component
notice inside the chat window, not the site toast.)
