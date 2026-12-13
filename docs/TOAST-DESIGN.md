# DRM Toast — the site's canonical toast notification

> **Read this first if Maria asks for a toast notification anywhere on the site.**
> This document defines the ONE toast design she approved and loves. Any new
> toast notification must copy this UI and design exactly — do not invent a
> different popup, banner, tooltip, or alert style. If she says "the toast",
> "that toast", or "the popup that appears when you copy", she means THIS one.

---

## 1. What it is (in plain words)

A small, premium, minimal popup that floats up **a little below the element
that was clicked** to confirm a completed action, then fades away on its own.
It is a **Toast** (also called a Toast Notification; Google's Material Design
calls the same pattern a **Snackbar**). It is **NOT** a tooltip (a tooltip
appears on hover to explain something) and **NOT** a notice/banner (those
stay on the page). A toast appears after a click, confirms the action, and
disappears by itself.

**First use (2026-12-03):** clicking the Email icon in the sidebar
("Follow Us") copies `info@drmpremium.bond` to the clipboard and shows this
toast. Maria called it "অসাধারণ সুন্দর" (beautifully done) and asked for this
design to be saved as the standard.

---

## 2. What it looks like

- **Shape:** a dark, rounded **pill / capsule** (fully rounded ends,
  `border-radius: 999px`), appearing **just below the element that was
  clicked** (10px gap, centred on it).
- **Background:** near-black glass — `rgba(17,17,17,.94)` with a thin
  light border (`rgba(255,255,255,.14)`), a soft drop shadow, and a slight
  backdrop blur. It reads the same in dark mode and light mode.
- **Left:** a small **green circle** (`#16a34a`, 22px) with a white
  checkmark `✓` inside it.
- **Text (two lines, left-aligned, next to the check):**
  - Line 1 (bold white, 13px): the action, e.g. **`Email copied`**.
  - Line 2 (muted light grey, 11.5px): the detail, e.g.
    **`info@drmpremium.bond`**.
- **Behaviour:** slides down a few pixels and fades in over 0.25s, stays
  visible for **2.6 seconds**, then fades out on its own. No button, no
  close `×`, no click needed to dismiss it. It never blocks the page
  (`pointer-events: none`).

---

## 3. Visual specification (exact values)

| Property | Value |
|---|---|
| Position | **Anchored to the clicked element:** `top` = the element's bottom edge + 10px gap, `left` = the element's horizontal centre (toast centred on it with `translateX(-50%)`). Clamped inside the viewport (at least 16px from every edge). If there is no room below the element, it appears just **above** it instead. When no anchor element is given, it falls back to top-centre (`top: 22px`, `left: 50%`). The position is set by JavaScript (`drmShowCopyToast`), not by the CSS defaults. |
| z-index | `10000` (above everything, including dialogs) |
| Max width | `calc(100vw - 32px)` (never touches the screen edges) |
| Padding | `11px 18px 11px 14px` |
| Border radius | `999px` (full pill) |
| Background | `rgba(17,17,17,.94)` |
| Border | `1px solid rgba(255,255,255,.14)` |
| Shadow | `0 12px 32px rgba(0,0,0,.35)` |
| Backdrop blur | `blur(8px)` (with `-webkit-backdrop-filter`) |
| Layout | `display: flex`, `align-items: center`, `gap: 10px` |
| Check circle | 22×22px, `border-radius: 50%`, background `#16a34a`, white `✓`, 13px bold |
| Title | white `#fff`, bold 13px, `Manrope` / `Hind Siliguri`, `letter-spacing: .01em` |
| Detail | `rgba(255,255,255,.65)`, 500 weight, 11.5px, same font |
| Text block | column, `line-height: 1.25`, left-aligned |
| Show animation | `opacity` + `transform` over `0.25s ease`; hidden state is `translate(-50%,-8px)`, shown state is `translate(-50%,0)` |
| Visible duration | **2600 ms**, then the `drm-show` class is removed (fades out) |
| Hidden state | `opacity: 0`, `visibility: hidden`, `pointer-events: none` |

---

## 4. Exact CSS (copy this — do not restyle it)

Lives in `site-shell.css` (shared stylesheet, loads last). Version:
`site-shell-21` (2026-12-03). If you edit it, bump the version query.

```css
/* Copy toast (2026-12-03): a small premium minimal popup shown when the email
   icon is clicked. Dark glass pill, top-centre, fades in and out on its own. */
.drm-copy-toast{position:fixed;top:22px;left:50%;z-index:10000;transform:translate(-50%,-8px);display:flex;align-items:center;gap:10px;max-width:calc(100vw - 32px);padding:11px 18px 11px 14px;border-radius:999px;background:rgba(17,17,17,.94);border:1px solid rgba(255,255,255,.14);box-shadow:0 12px 32px rgba(0,0,0,.35);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .25s ease,transform .25s ease,visibility .25s}
.drm-copy-toast.drm-show{opacity:1;visibility:visible;transform:translate(-50%,0)}
.drm-copy-toast .drm-copy-check{flex:0 0 auto;width:22px;height:22px;border-radius:50%;background:#16a34a;color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;line-height:1}
.drm-copy-toast .drm-copy-text{display:flex;flex-direction:column;line-height:1.25;text-align:left}
.drm-copy-toast .drm-copy-title{color:#fff;font:700 13px 'Manrope','Hind Siliguri',sans-serif;letter-spacing:.01em}
.drm-copy-toast .drm-copy-addr{color:rgba(255,255,255,.65);font:500 11.5px 'Manrope','Hind Siliguri',sans-serif}
```

---

## 5. Exact HTML (as generated by the JS)

The element is created once by JavaScript and appended to `document.body`.
There is no toast markup in any HTML file.

```html
<div id="drmCopyToast" class="drm-copy-toast" role="status" aria-live="polite">
  <span class="drm-copy-check" aria-hidden="true">✓</span>
  <span class="drm-copy-text">
    <span class="drm-copy-title">Email copied</span>
    <span class="drm-copy-addr">info@drmpremium.bond</span>
  </span>
</div>
```

---

## 6. Exact JavaScript (copy this pattern)

Lives in `app.js` (shared by the homepage and `/movies`), in the
`SECTION: Sidebar social icons` block. Version: `dufs-17` (2026-12-03).
If you edit it, bump the version query.

```js
let drmCopyToast=null,drmCopyTimer=null;
function drmShowCopyToast(addr,anchorEl){
 if(!drmCopyToast){
  drmCopyToast=document.createElement("div");
  drmCopyToast.id="drmCopyToast";drmCopyToast.className="drm-copy-toast";
  drmCopyToast.setAttribute("role","status");drmCopyToast.setAttribute("aria-live","polite");
  drmCopyToast.innerHTML='<span class="drm-copy-check" aria-hidden="true">✓</span><span class="drm-copy-text"><span class="drm-copy-title">Email copied</span><span class="drm-copy-addr"></span></span>';
  document.body.appendChild(drmCopyToast);
 }
 const addrEl=drmCopyToast.querySelector(".drm-copy-addr");
 if(addrEl)addrEl.textContent=addr;
 drmCopyToast.hidden=false;
 /* Position: a little BELOW the element that was clicked (not top-centre).
    Centred on the icon, clamped inside the viewport; if there is no room
    below, show it just above the icon instead. */
 if(anchorEl){
  const r=anchorEl.getBoundingClientRect();
  const gap=10;
  const tw=drmCopyToast.offsetWidth,th=drmCopyToast.offsetHeight;
  let cx=r.left+r.width/2;
  cx=Math.max(tw/2+16,Math.min(cx,window.innerWidth-tw/2-16));
  let top=r.bottom+gap;
  if(top+th>window.innerHeight-16)top=r.top-th-gap;
  top=Math.max(16,top);
  drmCopyToast.style.left=Math.round(cx)+"px";
  drmCopyToast.style.top=Math.round(top)+"px";
 }else{
  drmCopyToast.style.left="50%";
  drmCopyToast.style.top="22px";
 }
 /* Restart the show animation + the auto-hide timer. */
 drmCopyToast.classList.remove("drm-show");
 void drmCopyToast.offsetWidth;
 drmCopyToast.classList.add("drm-show");
 clearTimeout(drmCopyTimer);
 drmCopyTimer=setTimeout(()=>{drmCopyToast.classList.remove("drm-show");},2600);
}
async function drmCopyText(text){
 try{await navigator.clipboard.writeText(text);return true;}
 catch(e){
  /* Fallback for browsers without async clipboard (http / older). */
  try{
   const ta=document.createElement("textarea");
   ta.value=text;ta.setAttribute("readonly","");ta.style.position="fixed";ta.style.opacity="0";
   document.body.appendChild(ta);ta.select();
   const ok=document.execCommand("copy");
   document.body.removeChild(ta);
   return ok;
  }catch(e2){return false;}
 }
}
```

**Rule:** the toast is shown ONLY when the copy actually succeeds
(`drmCopyText` returns `true`). If the copy fails, no toast appears.
**Rule:** always pass the clicked element as `anchorEl` so the toast
appears just below it. Pass nothing (or `null`) only if there is no
clicked element — then it falls back to top-centre.

---

## 7. How to reuse it for a new toast (step by step)

1. **Do not change the CSS.** The `.drm-copy-toast` rules above are the
   design. Reuse them as-is.
2. **Copy the JS functions** (`drmShowCopyToast`, `drmCopyText`) into the
   page's script, or call the existing ones if the page already loads
   `app.js`.
3. **Change only the two text lines** for the new action:
   - `.drm-copy-title` — the short action, e.g. `Link copied`,
     `Saved`, `Email copied`.
   - `.drm-copy-addr` — the detail, e.g. the copied link, the file name,
     the email address.
   Keep the same wording pattern: a short past-tense action + the exact
   thing that was copied/saved.
4. **Keep the timing:** 0.25s in/out, 2600 ms visible, auto-hide, no
   dismiss button.
5. **Keep the position and shape:** just below the clicked element (10px
   gap, centred on it, clamped to the viewport), dark glass pill, green
   check. Do not move it to a corner or to the top-centre, and do not make
   it a rectangle. Always pass the clicked element as the anchor.
6. **Trigger it only after the action succeeds** (copy/save actually
   worked), never before.
7. **Bump the version query** (`?v=…`) on any CSS/JS file you change, push
   as one batch, and verify live in a browser before calling it done
   (see `CODEMAP.md` section 15).

---

## 8. Wording convention

- Title: short, past tense, no period — `Email copied`, `Link copied`,
  `Saved`. Never the raw technical phrase `Copied email to clipboard`
  (Maria asked for a premium, beautiful wording instead).
- Detail: the exact value, in full — `info@drmpremium.bond`, a URL, a
  file name. Never truncate it.
- Language: match the page/user language. The first toast is in English.

---

## 9. Where it lives

| Piece | File | Notes |
|---|---|---|
| CSS (`.drm-copy-toast`) | `site-shell.css` (v `site-shell-22`) | Shared, loads last. Search for `SECTION: Sidebar social icons`. The `top: 22px` / `left: 50%` in the CSS are only the fallback — the real position is set by JS (see §3). |
| JS (`drmShowCopyToast`, `drmCopyText`, `drmCopyEmail`) | `app.js` (v `dufs-18`) | Shared by homepage + `/movies`. Search for `SECTION: Sidebar social icons`. |
| Trigger (email icon) | `index.html` + `movies.html` (sidebar "Follow Us") | `data-copy="info@drmpremium.bond"` on the envelope icon. |
| This document | `TOAST-DESIGN.md` (repo root) | The canonical reference. Link it from `CODEMAP.md`. |

**Verified live 2026-12-03 09:19 +06** (cloud browser, dark mode): hovering
any sidebar icon shows no tooltip; clicking Email shows this toast
(`Email copied` / `info@drmpremium.bond`) and it fades away on its own
after ~5 seconds. All 4 checks passed.

**Position changed 2026-12-03 (Maria's call):** the toast used to appear at
the top-centre of the screen. She asked for it to appear **a little below
the place she clicked** instead. It is now anchored just below the clicked
icon (10px gap, centred on it, clamped to the viewport; above the icon if
there is no room below). Top-centre is now only the fallback.

---

*If Maria asks for "the toast", "that toast", "the copy popup", or "the
notification that appears when you click" — she means this DRM Toast.
Copy this design. Do not design a new one.*
