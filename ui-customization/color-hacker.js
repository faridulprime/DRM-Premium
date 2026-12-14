/* Settings + UI Customization — owner-only controls (2026-12-05, Maria's call).
   Version: ch-dark-only-3 — Aristotle Taxonomy Sidebar (design 03 from the
   settings-layout-designs gallery, picked by Maria 2026-12-07: "3 number").
   Left sidebar taxonomy (Colour System / Palettes / Advanced / Presets),
   editor content on the right. All theme logic is unchanged; only the dialog
   presentation moved from the Precision Minimal single column to the sidebar
   layout. Loaded on index.html + movies.html only. See site-shell.css
   site-shell-92 and CODEMAP.md §13.
   HOW IT WORKS
   - On load it paints the saved theme: localStorage fast path, then GET /api/theme
     (public). The theme is written into a <style id="drmThemeVars"> element with
     a single dark-mode rule.
   - When the owner is logged in AND edit mode is on (pen clicked — body gets
     .section-editing on the homepage, .dulm-editing on /movies), a "Settings"
     button appears in the header right after the search form. The separate
     "UI Customization" launcher appears for the authenticated Owner without
     requiring edit mode. window.DRMAnim is used for window animations
     when available.
   - Picking a colour repaints the LIVE page instantly (preview). Nothing is saved
     until Save changes (POST /api/theme). Cancel / red close / backdrop / Escape
     reverts the preview to the last saved theme and closes without saving. */
(() => {
  "use strict";

  /* ---------- Token definitions (must match site-shell.css + the API + D1) ---------- */
  const TOKEN_DEFS = [
    {key:"accent", label:"Accent", group:"primary", sub:"core"},
    {key:"accent2", label:"Gradient end", group:"primary", sub:"core"},
    {key:"bg", label:"Background", group:"primary", sub:"surface"},
    {key:"ink", label:"Text", group:"primary", sub:"surface"},
    {key:"badge_bg", label:"Badge background", group:"advanced"},
    {key:"border", label:"Border", group:"advanced"},
    {key:"success", label:"Success (green)", group:"advanced"},
    {key:"danger", label:"Danger (red)", group:"advanced"},
    {key:"warning", label:"Warning (amber)", group:"advanced"},
    {key:"info", label:"Info (blue)", group:"advanced"},
    {key:"heart_start", label:"Heart gradient start", group:"advanced"},
    {key:"heart_end", label:"Heart gradient end", group:"advanced"},
    {key:"star_gold", label:"Star — gold (rank 1)", group:"advanced"},
    {key:"star_silver", label:"Star — silver (rank 2)", group:"advanced"},
    {key:"star_bronze", label:"Star — bronze (rank 3)", group:"advanced"},
    {key:"hover", label:"Hover colour", group:"advanced"},
  ];
  const TOKEN_KEYS = TOKEN_DEFS.map(d => d.key);
  /* Built-in defaults — MUST equal the live CSS (site-shell.css site-shell-65),
     the API THEME_DEFAULTS and the D1 seed rows. Used for Reset and as the
     fallback when the API has no row. */
  const DEFAULTS = {
    dark:{accent:"#FF1717",accent2:"#FF1742",bg:"#0D0D0D",ink:"#F3F0ED",badge_bg:"rgba(10,10,14,.78)",border:"rgba(235,238,245,.10)",success:"#16a34a",danger:"#ef8383",warning:"#dfbd8d",info:"#3b82f6",heart_start:"#FF4D8D",heart_end:"#E01135",star_gold:"#FFD700",star_silver:"#C0C0C0",star_bronze:"#CD7F32",hover:"#F3F0ED"}
  };
  /* The five built-in presets (seeded in D1). Only owner-saved presets get a delete ×. */
  const BUILTIN_PRESET_IDS = new Set(["preset-original-red","preset-sapphire-blue","preset-ff2626","preset-emerald-teal","preset-sunset-orange"]);
  const BUILTIN_PRESETS = [
    ["preset-original-red","Original Red","#FF1717","#FF1742"],
    ["preset-sapphire-blue","Sapphire Blue","#3B82F6","#60A5FA"],
    ["preset-ff2626","#FF2626","#FF2626","#FF5252"],
    ["preset-emerald-teal","Emerald Teal","#0D9488","#2DD4BF"],
    ["preset-sunset-orange","Sunset Orange","#EA580C","#FB923C"]
  ].map(([id,name,accent,accent2]) => ({id,name,mode:"dark",tokens:{...DEFAULTS.dark,accent,accent2}}));
  const LS_KEY = "drm-theme";
  const VAR_PREFIX = "--drm-";

  /* ---------- State ---------- */
  let theme = {dark:{...DEFAULTS.dark}};
  let savedTheme = JSON.parse(JSON.stringify(theme)); /* last saved theme (Cancel reverts to this) */
  let presets = [];
  let dialog = null, dialogBuilt = false, closeKeepsTheme = false, appliedPresetId = null;
  let gradientTouched = false; /* true once Maria edits Gradient end by hand this session */
  let rowEls = {}; /* token key -> {color, hex} */
  let toastEl = null, toastTimer = null, presetNameEl = null;

  const $ = (s, r) => (r || document).querySelector(s);
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- Colour helpers ---------- */
  function parseColor(v){
    if(typeof v !== "string") return null;
    const s = v.trim();
    let m = /^#([0-9a-f]{3})$/i.exec(s);
    if(m){const h = m[1]; return {r:parseInt(h[0]+h[0],16), g:parseInt(h[1]+h[1],16), b:parseInt(h[2]+h[2],16), a:1};}
    m = /^#([0-9a-f]{6})$/i.exec(s);
    if(m){return {r:parseInt(m[1].slice(0,2),16), g:parseInt(m[1].slice(2,4),16), b:parseInt(m[1].slice(4,6),16), a:1};}
    m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(0|1|0?\.\d+)\s*)?\)$/i.exec(s);
    if(m){return {r:+m[1], g:+m[2], b:+m[3], a:m[4] === undefined ? 1 : +m[4]};}
    return null;
  }
  function colorOK(v){
    const c = parseColor(v);
    return !!c && c.r <= 255 && c.g <= 255 && c.b <= 255 && c.a >= 0 && c.a <= 1;
  }
  function toHex(v){
    const c = parseColor(v);
    if(!c) return "#000000";
    const h = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
    return "#" + h(c.r) + h(c.g) + h(c.b);
  }
  function rgbToHsl(r, g, b){
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if(max === min) return {h:0, s:0, l};
    const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h;
    if(max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if(max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
    return {h, s, l};
  }
  function hslToRgb(h, s, l){
    h = ((h % 360) + 360) % 360 / 360;
    if(s === 0) {const v = Math.round(l * 255); return {r:v, g:v, b:v};}
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = t => {
      if(t < 0) t += 1; if(t > 1) t -= 1;
      if(t < 1/6) return p + (q - p) * 6 * t;
      if(t < 1/2) return q;
      if(t < 2/3) return p + (q - p) * (2/3 - t) * 6;
      return p;
    };
    return {r:Math.round(f(h + 1/3) * 255), g:Math.round(f(h) * 255), b:Math.round(f(h - 1/3) * 255)};
  }
  function lightenHex(hex, points){
    const c = parseColor(hex);
    if(!c) return null;
    const hsl = rgbToHsl(c.r, c.g, c.b);
    hsl.l = Math.min(0.92, hsl.l + points / 100);
    const rgb = hslToRgb(hsl.h, hsl.s, hsl.l);
    return toHex("#" + [rgb.r, rgb.g, rgb.b].map(n => n.toString(16).padStart(2, "0")).join(""));
  }

  /* ---------- Apply the theme (live repaint) ---------- */
  function themeVarsCSS(t){
    const tk = t.dark || DEFAULTS.dark;
    const parts = TOKEN_KEYS.map(k => VAR_PREFIX + k.replace(/_/g, "-") + ":" + (tk[k] || DEFAULTS.dark[k])).join(";");
    return 'html[data-theme="dark"]{' + parts + "}";
  }
  function applyTheme(){
    let style = $("#drmThemeVars");
    if(!style){
      style = document.createElement("style");
      style.id = "drmThemeVars";
      document.head.appendChild(style);
    }
    style.textContent = themeVarsCSS(theme);
  }
  function sanitizeTheme(t){
    const out = {dark:{...DEFAULTS.dark}};
    const src = t && t.dark;
    if(src && typeof src === "object"){
      for(const k of TOKEN_KEYS) if(colorOK(src[k])) out.dark[k] = String(src[k]).trim();
    }
    return out;
  }
  async function loadTheme(){
    try{
      const raw = localStorage.getItem(LS_KEY);
        if(raw){theme = sanitizeTheme(JSON.parse(raw)); savedTheme = clone(theme); applyTheme();try{localStorage.setItem(LS_KEY,JSON.stringify(theme));}catch(e){}}
    }catch(e){/* localStorage unavailable or corrupt — CSS defaults still apply */}
    try{
      const r = await fetch("/api/theme", {credentials:"same-origin", cache:"no-store"});
      const d = await r.json().catch(() => ({}));
      if(r.ok && d.dark){
        theme = sanitizeTheme(d);
        savedTheme = clone(theme);
        applyTheme();
        try{localStorage.setItem(LS_KEY, JSON.stringify(theme));}catch(e){}
      }
    }catch(e){/* offline / API down — keep the fast-path theme */}
  }

  /* ---------- DRM Toast (same design as TOAST-DESIGN.md, own element/text) ---------- */
  let chToast = null, chToastTimer = null;
  function chShowToast(title, detail, anchorEl){
    if(!chToast){
      chToast = document.createElement("div");
      chToast.id = "colorHackerToast";
      chToast.className = "drm-copy-toast";
      chToast.setAttribute("role", "status");
      chToast.setAttribute("aria-live", "polite");
      chToast.innerHTML = '<span class="drm-copy-check" aria-hidden="true">✓</span><span class="drm-copy-text"><span class="drm-copy-title"></span><span class="drm-copy-addr"></span></span>';
      document.body.appendChild(chToast);
    }
    chToast.querySelector(".drm-copy-title").textContent = title;
    chToast.querySelector(".drm-copy-addr").textContent = detail;
    if(anchorEl){
      const r = anchorEl.getBoundingClientRect(), gap = 10;
      const tw = chToast.offsetWidth, th = chToast.offsetHeight;
      let cx = r.left + r.width / 2;
      cx = Math.max(tw / 2 + 16, Math.min(cx, window.innerWidth - tw / 2 - 16));
      let top = r.bottom + gap;
      if(top + th > window.innerHeight - 16) top = r.top - th - gap;
      chToast.style.left = Math.round(cx) + "px";
      chToast.style.top = Math.max(16, Math.round(top)) + "px";
    }else{
      chToast.style.left = "50%";
      chToast.style.top = "22px";
    }
    chToast.classList.remove("drm-show");
    void chToast.offsetWidth;
    chToast.classList.add("drm-show");
    clearTimeout(chToastTimer);
    chToastTimer = setTimeout(() => chToast.classList.remove("drm-show"), 2600);
  }

  /* ---------- "Settings" header button (owner + edit mode only) ---------- */
  let chBtn = null;
  function isOwner(){
    /* app.js derives this flag only from the authoritative /api/auth/me response. */
    return window.DUFSOwner === true;
  }
  function isEditMode(){
    if(document.body.classList.contains("section-editing")) return true; /* homepage (app.js) */
    if(document.body.classList.contains("dulm-editing")) return true;    /* /movies (DULM) */
    if(window.DULM && window.DULM.editing) return true;
    return false;
  }
  function headerSearchForm(){
    return document.querySelector("header.topbar form.global-search");
  }

  /* ---------- Owner-only UI Customization v2.0 launcher ---------- */
  let uiCustomizationBtn = null;
  let uiCustomizationDialog = null;
  let uiCustomizationFrame = null;
  let uiFullscreenHost = null;
  let uiFullscreenHidden = [];
  let uiFullscreenScrollY = 0;
  function openUiCustomization(){
    if(!isOwner()) return;
    if(!uiCustomizationDialog){
      uiCustomizationDialog = document.createElement("dialog");
      uiCustomizationDialog.id = "drmUiCustomizationDialog";
      uiCustomizationDialog.setAttribute("aria-label", "DRM Premium UI Customization v2.0");
      const frame = document.createElement("iframe");
      uiCustomizationFrame = frame;
      frame.title = "DRM Premium UI Customization v2.0";
      frame.src = "/ui-customization/ui-customization.html?v=ui-dark-only-39";
      frame.loading = "eager";
      frame.setAttribute("allowtransparency", "true");
      frame.setAttribute("allowfullscreen", "");
      frame.setAttribute("allow", "fullscreen");
      /* Loading veil + close button: a slow/failed iframe must never leave
         the owner staring at a blank dimmed page with no way out. */
      const veil = document.createElement("div");
      veil.className = "drm-ui-customization-veil";
      veil.setAttribute("role", "status");
      veil.setAttribute("aria-live", "polite");
      veil.innerHTML = '<div class="drm-ui-customization-spinner" aria-hidden="true"></div><p>Loading UI Customization…</p>';
      const veilClose = document.createElement("button");
      veilClose.type = "button";
      veilClose.className = "drm-ui-customization-veil-close";
      veilClose.setAttribute("aria-label", "Close UI Customization");
      veilClose.textContent = "×";
      veilClose.addEventListener("click", () => { if (uiCustomizationDialog.open) uiCustomizationDialog.close(); });
      veil.appendChild(veilClose);
      const veilTimer = setTimeout(() => {
        const note = veil.querySelector("p");
        if (note) note.textContent = "Still loading… check your connection, or close and reopen.";
      }, 10000);
      frame.addEventListener("load", () => {
        clearTimeout(veilTimer);
        veil.remove();
        try {
          const child = frame.contentDocument;
          if (!child) return;
          for (const element of [child.documentElement, child.body].filter(Boolean)) {
            element.style.setProperty("background", "transparent", "important");
            element.style.setProperty("background-color", "transparent", "important");
            element.style.setProperty("background-image", "none", "important");
            element.style.setProperty("filter", "none", "important");
          }
        } catch (_) {}
      });
      uiCustomizationDialog.appendChild(frame);
      uiCustomizationDialog.appendChild(veil);
      document.body.appendChild(uiCustomizationDialog);
      uiCustomizationDialog.addEventListener("cancel", event => {
        event.preventDefault();
        try { uiCustomizationFrame?.contentWindow?.postMessage({type:"drm-ui-customization-request-close"}, window.location.origin); } catch (_) {}
      });
      uiCustomizationDialog.addEventListener("close", () => {
        if(!uiFullscreenHost){
          document.documentElement.style.overflow = "";
          document.body.style.overflow = "";
          window.DRMRestoreUIPreferences?.();
        }
      });
    }
    const wasOpen = uiCustomizationDialog.open;
    if(!wasOpen && !uiFullscreenHost){
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
      uiCustomizationDialog.showModal();
    }
    /* The dialog/iframe are reused across opens, so tell the iframe to
       resynchronise with the saved profile on every open — otherwise
       discarded edits resurrect and other-tab saves stay stale (2026-12-08).
       On the very first open the iframe may not be listening yet; its own
       initial load covers that case. */
    if(!wasOpen){
      const frame = uiCustomizationDialog.querySelector("iframe");
      try { frame?.contentWindow?.postMessage({type:"drm-ui-customization-opened"}, window.location.origin); } catch (_) {}
    }
  }
  window.addEventListener("message", event => {
    if(event.origin !== window.location.origin || !uiCustomizationDialog) return;
    const frame = uiCustomizationFrame;
    if(event.source !== frame?.contentWindow) return;
    if(event.data?.type === "drm-ui-fullscreen-scroll-top"){ window.scrollTo({top:0,behavior:"smooth"}); return; }
    if(event.data?.type === "drm-ui-fullscreen-wheel"){ window.scrollBy(0, Number(event.data.deltaY) || 0); return; }
    if(event.data?.type === "drm-ui-fullscreen"){
      if(event.data.on && !uiFullscreenHost){
        uiFullscreenScrollY = window.scrollY;
        uiFullscreenHost = document.createElement("div");
        uiFullscreenHost.id = "drmUiFullscreenHost";
        uiFullscreenHost.style.cssText = "position:relative;width:100%;background:#0b0c10;transition:opacity .35s ease;opacity:0";
        document.body.appendChild(uiFullscreenHost);
        uiFullscreenHidden = [...document.body.children].filter(el => el !== uiFullscreenHost && el.tagName !== "SCRIPT")
          .map(el => [el, el.style.display]);
        for(const [el] of uiFullscreenHidden) el.style.display = "none";
        frame.style.cssText = "display:block;width:100%;border:0;transition:height .35s ease";
        frame.style.height = Math.max(window.innerHeight, Number(event.data.height) || 0) + "px";
        uiFullscreenHost.appendChild(frame);
        if(uiCustomizationDialog.open) uiCustomizationDialog.close();
        document.documentElement.style.overflow = "auto";
        document.body.style.overflow = "auto";
        window.scrollTo(0, 0);
        requestAnimationFrame(() => { uiFullscreenHost.style.opacity = "1"; });
      } else if(event.data.on && uiFullscreenHost){
        frame.style.height = Math.max(window.innerHeight, Number(event.data.height) || 0) + "px";
      } else if(!event.data.on && uiFullscreenHost){
        frame.removeAttribute("style");
        uiCustomizationDialog.appendChild(frame);
        for(const [el, display] of uiFullscreenHidden) el.style.display = display;
        uiFullscreenHidden = [];
        uiFullscreenHost.remove(); uiFullscreenHost = null;
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
        if(!uiCustomizationDialog.open) uiCustomizationDialog.showModal();
        window.scrollTo(0, uiFullscreenScrollY);
      }
      return;
    }
    if(event.data?.type === "drm-ui-customization-preview" && event.data.preferences) window.DRMApplyUIPreferences?.(event.data.preferences, {preview:true});
    if(event.data?.type === "drm-ui-customization-commit" && event.data.preferences) window.DRMCommitUIPreferences?.(event.data.preferences);
    if(event.data?.type === "drm-ui-customization-revert"){
      /* The iframe sends the authoritative saved preferences; commit them as
         the baseline instead of trusting the parent's possibly stale copy. */
      if(event.data.preferences) window.DRMCommitUIPreferences?.(event.data.preferences);
      else window.DRMRestoreUIPreferences?.();
    }
    if(event.data && event.data.type === "drm-ui-customization-close"){
      if(uiFullscreenHost){
        frame.removeAttribute("style");
        uiCustomizationDialog.appendChild(frame);
        for(const [el, display] of uiFullscreenHidden) el.style.display = display;
        uiFullscreenHidden = [];
        uiFullscreenHost.remove(); uiFullscreenHost = null;
        window.scrollTo(0, uiFullscreenScrollY);
      } else if(uiCustomizationDialog.open) uiCustomizationDialog.close();
    }
  });
  function syncUiCustomizationButton(){
    if(!isOwner()){
      if(uiCustomizationBtn) uiCustomizationBtn.hidden = true;
      if(uiCustomizationDialog && uiCustomizationDialog.open) uiCustomizationDialog.close();
      return;
    }
    if(!uiCustomizationBtn){
      uiCustomizationBtn = document.getElementById("uiCustomizationBtn") || document.createElement("button");
      uiCustomizationBtn.type = "button";
      uiCustomizationBtn.id = "uiCustomizationBtn";
      uiCustomizationBtn.setAttribute("aria-label", "Open UI Customization Design Studio version 2.0");
      uiCustomizationBtn.setAttribute("aria-haspopup", "dialog");
      uiCustomizationBtn.setAttribute("data-tip","UI Customization");uiCustomizationBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4l5 5-8 8H7v-5l8-8zM5 19c-1 1-2 1-2 1s0-1 1-2"/></svg>';
      if(!uiCustomizationBtn.dataset.bound){uiCustomizationBtn.dataset.bound="1";uiCustomizationBtn.addEventListener("click", openUiCustomization);}
    }
    /* Mobile homepage: brush lives in the icon row; never yank it out. */
    if(uiCustomizationBtn.closest && uiCustomizationBtn.closest("#mobileIconRow")){ uiCustomizationBtn.hidden = false; return; }
    const player = $("#headerRoleBadge") || $("#drmAudioPlayer");
    const anchor = player || headerSearchForm();
    if(!anchor) return; /* Header is still rendering; auth/DOM observers retry. */
    if(!uiCustomizationBtn.isConnected || (player && uiCustomizationBtn.previousElementSibling !== player)){
      anchor.insertAdjacentElement("afterend", uiCustomizationBtn);
    }
    uiCustomizationBtn.hidden = false;
  }

  function syncButton(){
    syncUiCustomizationButton();
    const show = isOwner() && isEditMode();
    if(show){
      if(!chBtn){
        chBtn = document.createElement("button");
        chBtn.type = "button";
        chBtn.id = "colorHackerBtn";
        chBtn.textContent = "Settings";
        chBtn.setAttribute("aria-label", "Settings — manage the website colours");
        chBtn.addEventListener("click", openDialog);
      }
      if(!chBtn.isConnected){
        const form = headerSearchForm();
        if(form) form.insertAdjacentElement("afterend", chBtn);
        else return; /* header not rendered yet — a later sync will place it */
      }
      chBtn.hidden = false;
    }else if(chBtn){
      chBtn.hidden = true;
    }
  }
  function watchEditMode(){
    const pen = $("#visualEditorToggle");
    if(pen){
      pen.addEventListener("click", () => setTimeout(syncButton, 0));
      const penObs = new MutationObserver(syncButton);
      penObs.observe(pen, {attributes:true, attributeFilter:["hidden", "data-owner", "aria-pressed", "class"]});
    }
    const bodyObs = new MutationObserver(syncButton);
    bodyObs.observe(document.body, {attributes:true, attributeFilter:["class"]});
    /* The owner flag arrives with the async /api/auth/me call, so re-check a few
       times after load; the observers above keep it in sync after that. */
    setTimeout(syncButton, 500);
    setTimeout(syncButton, 1500);
    setTimeout(syncButton, 3000);
  }

  /* ---------- Dialog (Aristotle Taxonomy Sidebar, design 03, ch-08) ---------- */
  /* Display labels only; token keys and API payloads stay unchanged. */
  const FIELD_LABELS = {accent:"Accent colour", accent2:"Gradient end", bg:"Background surface", ink:"Primary text"};
  function buildDialog(){
    if(dialogBuilt) return;
    dialog = document.createElement("dialog");
    dialog.id = "colorHackerDialog";
    dialog.className = "color-hacker-dialog";
    dialog.setAttribute("aria-label", "Settings");
    dialog.innerHTML =
      '<header class="sw-titlebar">' +
        '<div class="sw-title">Settings</div>' +
        '<span class="sw-preview-label"><i aria-hidden="true"></i>LIVE PREVIEW</span>' +
        '<div class="sw-window-controls" role="group" aria-label="Window controls">' +
          '<button type="button" class="sw-close" aria-label="Close settings and discard unsaved changes" title="Close settings"></button>' +
        '</div>' +
      '</header>' +
      '<div class="sw-main">' +
        '<nav class="sw-nav" aria-label="Settings sections">' +
          '<button type="button" class="sw-nav-btn act" data-nav="colours" aria-current="true">Colour System<small>4 core tokens</small></button>' +
          '<button type="button" class="sw-nav-btn" data-nav="palettes">Palettes<small>5 curated</small></button>' +
          '<button type="button" class="sw-nav-btn" data-nav="advanced">Advanced<small>12 tokens</small></button>' +
          '<button type="button" class="sw-nav-btn" data-nav="presets">Presets<small>Saved by you</small></button>' +
        '</nav>' +
        '<main class="sw-content">' +
          '<section class="sw-view" data-view="colours">' +
            '<div class="sw-cat">I · Core Colours</div>' +
            '<div class="sw-fields sw-core-fields"></div>' +
            '<div class="sw-cat">II · Surfaces</div>' +
            '<div class="sw-fields sw-surface-fields"></div>' +
          '</section>' +
          '<section class="sw-view" data-view="palettes" hidden>' +
            '<div class="sw-cat-row"><span class="sw-cat">Curated palettes</span><button type="button" class="sw-text-button" id="swShowSavePresetBtn" aria-expanded="false" aria-controls="swSavePresetRow">+ Save preset</button></div>' +
            '<div class="sw-presets sw-presets-builtin" aria-label="Curated colour presets"></div>' +
            '<div class="sw-save-preset" id="swSavePresetRow" hidden><input id="swPresetName" type="text" placeholder="Preset name" maxlength="60" aria-label="Preset name"><button type="button" class="sw-button" id="swSavePresetBtn">Save preset</button></div>' +
          '</section>' +
          '<section class="sw-view" data-view="advanced" hidden>' +
            '<div class="sw-cat">Advanced colours</div>' +
            '<div class="sw-fields sw-advanced-fields"></div>' +
          '</section>' +
          '<section class="sw-view" data-view="presets" hidden>' +
            '<div class="sw-cat">Presets</div>' +
            '<div class="sw-presets sw-presets-saved" aria-label="Saved colour presets"></div>' +
          '</section>' +
        '</main>' +
      '</div>' +
      '<footer class="sw-footer">' +
        '<span class="sw-footer-note">Changes preview live · Save to keep them</span>' +
        '<div class="sw-actions">' +
          '<button type="button" class="sw-button" id="swResetBtn">Reset</button>' +
          '<button type="button" class="sw-button" id="swCancelBtn">Cancel</button>' +
          '<button type="button" class="sw-button sw-primary" id="swSaveBtn">Save changes</button>' +
        '</div>' +
      '</footer>' +
      '<div class="sw-toast" role="status" aria-live="polite"></div>';
    document.body.appendChild(dialog);
    toastEl = $(".sw-toast", dialog);
    presetNameEl = $("#swPresetName", dialog);

    const coreHost = $(".sw-core-fields", dialog);
    const surfaceHost = $(".sw-surface-fields", dialog);
    const advancedHost = $(".sw-advanced-fields", dialog);
    rowEls = {};
    for(const def of TOKEN_DEFS){
      const labelText = FIELD_LABELS[def.key] || def.label;
      const field = document.createElement("div");
      const colorId = "sw-" + def.key + "-color";
      field.className = "sw-field";
      field.dataset.token = def.key;
      field.innerHTML =
        '<label for="' + colorId + '">' + labelText + '</label>' +
        '<div class="sw-field-control">' +
        '<input type="color" id="' + colorId + '" aria-label="' + labelText + ' colour picker">' +
        '<input class="sw-value" type="text" spellcheck="false" aria-label="' + labelText + ' hex value">' +
        '</div>';
      const host = def.group === "primary" ? (def.sub === "surface" ? surfaceHost : coreHost) : advancedHost;
      if(host) host.appendChild(field);
      const els = {
        color: field.querySelector('input[type="color"]'),
        hex: field.querySelector(".sw-value"),
      };
      rowEls[def.key] = els;
      els.color.addEventListener("input", () => setToken(def.key, els.color.value, "picker"));
      els.hex.addEventListener("input", () => {
        const v = els.hex.value.trim();
        if(colorOK(v)){ els.hex.style.borderColor = ""; setToken(def.key, v, "hex"); }
        else els.hex.style.borderColor = "var(--drm-danger)";
      });
      els.hex.addEventListener("blur", () => {
        if(!colorOK(els.hex.value.trim())) syncRow(def.key);
      });
    }

    $(".sw-close", dialog).addEventListener("click", () => requestClose(false));
    $("#swCancelBtn", dialog).addEventListener("click", () => requestClose(false));
    $("#swSaveBtn", dialog).addEventListener("click", saveTheme);
    $("#swResetBtn", dialog).addEventListener("click", resetTheme);
    $("#swSavePresetBtn", dialog).addEventListener("click", savePreset);
    $("#swShowSavePresetBtn", dialog).addEventListener("click", () => {
      const row = $("#swSavePresetRow", dialog);
      row.hidden = !row.hidden;
      $("#swShowSavePresetBtn", dialog).setAttribute("aria-expanded", String(!row.hidden));
      if(row.hidden) presetNameEl.value = "";
      else presetNameEl.focus();
    });
    dialog.querySelectorAll(".sw-nav-btn").forEach(btn => {
      btn.addEventListener("click", () => showView(btn.dataset.nav));
    });
    dialog.addEventListener("click", e => { if(e.target === dialog) requestClose(false); });
    /* Escape: stop app.js from exiting section-edit mode behind the dialog, and
       treat Escape as Cancel (revert the preview). */
    dialog.addEventListener("keydown", e => { if(e.key === "Escape") e.stopPropagation(); }, true);
    dialog.addEventListener("cancel", e => { e.preventDefault(); requestClose(false); });
    dialog.addEventListener("close", () => { if(!closeKeepsTheme) revertPreview(); });
    dialogBuilt = true;
  }
  /* Sidebar taxonomy (design 03): one pane per nav item. The nav button and the
     pane stay in sync; dialog.dataset.view holds the active pane name. */
  const NAV_VIEWS = ["colours", "palettes", "advanced", "presets"];
  function showView(view){
    if(!dialog) return;
    if(NAV_VIEWS.indexOf(view) === -1) view = "colours";
    dialog.querySelectorAll(".sw-view").forEach(sec => {
      sec.hidden = sec.dataset.view !== view;
    });
    dialog.querySelectorAll(".sw-nav-btn").forEach(btn => {
      const on = btn.dataset.nav === view;
      btn.classList.toggle("act", on);
      if(on) btn.setAttribute("aria-current", "true");
      else btn.removeAttribute("aria-current");
    });
    dialog.dataset.view = view;
  }
  function setToken(key, value, source){
    if(!colorOK(value)) return;
    /* A manual colour change means the theme no longer matches a preset. */
    if(appliedPresetId !== null){
      appliedPresetId = null;
      if(dialog) dialog.querySelectorAll(".sw-preset.selected").forEach(b => {
        b.classList.remove("selected");
        b.setAttribute("aria-pressed", "false");
      });
    }
    theme.dark[key] = String(value).trim();
    if(key === "accent" && !gradientTouched){
      const suggested = lightenHex(theme.dark.accent, 8);
      if(suggested){ theme.dark.accent2 = suggested; syncRow("accent2"); }
    }
    if(key === "accent2" && source === "hex") gradientTouched = true;
    if(key === "accent2" && source === "picker") gradientTouched = true;
    syncRow(key);
    applyTheme();
  }
  function syncRow(key){
    const els = rowEls[key];
    if(!els) return;
    const v = theme.dark[key];
    els.color.value = toHex(v);
    if(document.activeElement !== els.hex) els.hex.value = v;
    els.hex.style.borderColor = "";
  }
  function populateRows(){
    for(const k of TOKEN_KEYS) syncRow(k);
  }
  /* Contrast readout deleted 2026-12-05 (Maria's call): updateContrast, the contrast helpers and the .sw-contrast elements are gone for good — do not re-add. */
  /* Status uses a compact toast inside the dialog (not a status line): it shows
     for ~2.6s, then hides. Empty message hides it at once. */
  function setStatus(msg, isError){
    if(!toastEl) return;
    clearTimeout(toastTimer);
    if(!msg){
      toastEl.textContent = "";
      toastEl.classList.remove("show");
      return;
    }
    toastEl.textContent = msg;
    toastEl.classList.toggle("is-error", !!isError);
    toastEl.classList.add("show");
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }
  let swBusy = false;
  function setBusy(busy){
    swBusy = busy;
    if(!dialog) return;
    const main = dialog.querySelector(".sw-main");
    if(main) main.inert = busy;
    ["#swSaveBtn", "#swResetBtn", "#swCancelBtn", "#swSavePresetBtn", ".sw-close", "#swShowSavePresetBtn"].forEach(s => {
      const b = $(s, dialog);
      if(b) b.disabled = busy;
    });
    dialog.querySelectorAll(".sw-nav-btn").forEach(b => { b.disabled = busy; });
  }
  function revertPreview(){
    theme = clone(savedTheme);
    appliedPresetId = null;
    applyTheme();
    renderPresets();
  }
  function openDialog(){
    buildDialog();
    setBusy(false); /* A successful save closes while busy; re-enable on next open. */
    showView("colours"); /* always open on the first taxonomy pane */
    savedTheme = clone(theme); /* snapshot BEFORE any preview change */
    appliedPresetId = null; /* resolve selection against the current saved mode */
    gradientTouched = false;
    closeKeepsTheme = false;
    presetNameEl.value = "";
    $("#swSavePresetRow", dialog).hidden = true;
    $("#swShowSavePresetBtn", dialog).setAttribute("aria-expanded", "false");
    populateRows();
    setStatus("");
    loadPresets();
    if(window.DRMAnim) window.DRMAnim.dialogOpen(dialog);
    else if(window.drmDialogOpen) window.drmDialogOpen(dialog);
    else if(!dialog.open) dialog.showModal();
  }
  function requestClose(keep){
    if(!dialog || swBusy) return;
    closeKeepsTheme = !!keep;
    if(!keep) revertPreview();
    if(window.DRMAnim) window.DRMAnim.dialogClose(dialog);
    else if(window.drmDialogClose) window.drmDialogClose(dialog);
    else if(dialog.open) dialog.close();
  }

  /* ---------- Presets ---------- */
  async function loadPresets(){
    presets = [...BUILTIN_PRESETS];
    renderPresets();
    let saved = [], failed = false;
    try{
      const r = await fetch("/api/theme/presets", {credentials:"same-origin", cache:"no-store"});
      const d = await r.json().catch(() => ({}));
      if(r.ok && Array.isArray(d.presets)) saved = d.presets.filter(p => p.mode === "dark" && !BUILTIN_PRESET_IDS.has(p.id));
      else failed = true;
    }catch(e){ failed = true; }
    presets = [...BUILTIN_PRESETS, ...saved];
    renderPresets();
    if(failed) setStatus("Saved presets could not load — built-in palettes are available.");
  }
  /* Which saved preset (if any) matches the current theme? Compares the 4 primary
     tokens in the current mode — accent, gradient end, background, text. Used so the
     active preset can be highlighted (filled) like the reference design. */
  function findMatchingPreset(){
    const t = theme.dark;
    if(!t || !Array.isArray(presets)) return null;
    const norm = v => String(v || "").trim().toLowerCase();
    for(const p of presets){
      if(!p.tokens) continue;
      if(norm(p.tokens.accent) === norm(t.accent) &&
         norm(p.tokens.accent2) === norm(t.accent2) &&
         norm(p.tokens.bg) === norm(t.bg) &&
         norm(p.tokens.ink) === norm(t.ink)) return p.id;
    }
    return null;
  }
  /* Presets remain independent, accessible buttons; custom-preset deletion is a
     sibling action, never an invalid nested button. */
  /* Design 03 splits the preset list by the gallery taxonomy: the Palettes pane
     shows the 5 built-in curated presets; the Presets pane shows only the
     owner-saved ones (with their delete ×). Same buttons, same behaviour. */
  function renderPresets(){
    if(!dialog) return;
    if(appliedPresetId === null) appliedPresetId = findMatchingPreset();
    renderPresetHost(dialog.querySelector(".sw-presets-builtin"), presets.filter(p => BUILTIN_PRESET_IDS.has(p.id)));
    renderPresetHost(dialog.querySelector(".sw-presets-saved"), presets.filter(p => !BUILTIN_PRESET_IDS.has(p.id)));
  }
  function renderPresetHost(host, list){
    if(!host) return;
    host.innerHTML = "";
    if(!list.length){
      host.innerHTML = '<span class="sw-presets-empty">No presets yet.</span>';
      return;
    }
    for(const p of list){
      const wrap = document.createElement("div");
      wrap.className = "sw-preset-wrap";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sw-preset";
      btn.classList.toggle("selected", p.id === appliedPresetId);
      btn.setAttribute("aria-pressed", String(p.id === appliedPresetId));
      const dot = document.createElement("span");
      dot.className = "sw-dot";
      dot.style.setProperty("--dot", (p.tokens && p.tokens.accent) || "#888");
      btn.appendChild(dot);
      const label = document.createElement("span");
      label.textContent = p.name;
      btn.appendChild(label);
      btn.addEventListener("click", () => applyPreset(p));
      wrap.appendChild(btn);
      if(!BUILTIN_PRESET_IDS.has(p.id)){
        const del = document.createElement("button");
        del.type = "button";
        del.className = "sw-preset-del";
        del.textContent = "×";
        del.setAttribute("aria-label", "Delete preset " + p.name);
        del.addEventListener("click", e => { e.stopPropagation(); deletePreset(p.id, p.name); });
        wrap.appendChild(del);
      }
      host.appendChild(wrap);
    }
  }
  function applyPreset(p){
    if(!p.tokens) return;
    theme.dark = {...theme.dark, ...sanitizeTheme({dark:p.tokens}).dark};
    populateRows();
    applyTheme();
    appliedPresetId = p.id;
    renderPresets();
    setStatus("Preset “" + p.name + "” applied as a preview — Save to keep it.");
  }
  async function savePreset(){
    const name = (presetNameEl.value || "").trim();
    if(!name){ setStatus("Give the preset a name first.", true); return; }
    setBusy(true); setStatus("Saving preset…");
    try{
      const r = await fetch("/api/theme/presets", {method:"POST", headers:{"Content-Type":"application/json"}, credentials:"same-origin", body:JSON.stringify({name, mode:"dark", tokens:theme.dark})});
      const d = await r.json().catch(() => ({}));
      if(!r.ok) throw new Error(d.error || "Preset could not be saved.");
      presets.push({id:d.id, name:d.name, mode:d.mode, tokens:d.tokens});
      presetNameEl.value = "";
      $("#swSavePresetRow", dialog).hidden = true;
      $("#swShowSavePresetBtn", dialog).setAttribute("aria-expanded", "false");
      renderPresets();
      setStatus("Preset “" + d.name + "” saved.");
    }catch(e){ setStatus(e.message || "Preset could not be saved.", true); }
    finally{ setBusy(false); }
  }
  async function deletePreset(id, name){
    if(!confirm("Delete preset “" + name + "”?")) return;
    try{
      const r = await fetch("/api/theme/presets/" + encodeURIComponent(id), {method:"DELETE", headers:{"Content-Type":"application/json"}, credentials:"same-origin"});
      const d = await r.json().catch(() => ({}));
      if(!r.ok) throw new Error(d.error || "Preset could not be deleted.");
      presets = presets.filter(p => p.id !== id);
      renderPresets();
      setStatus("Preset “" + name + "” deleted.");
    }catch(e){ setStatus(e.message || "Preset could not be deleted.", true); }
  }

  /* ---------- Save / Reset ---------- */
  async function postTheme(tokens){
    const r = await fetch("/api/theme", {method:"POST", headers:{"Content-Type":"application/json"}, credentials:"same-origin", body:JSON.stringify({mode:"dark", tokens})});
    const d = await r.json().catch(() => ({}));
    if(!r.ok) throw new Error(d.error || "Theme could not be saved.");
    return d.tokens || tokens;
  }
  async function saveTheme(){
    const saveBtn = $("#swSaveBtn", dialog);
    setBusy(true); setStatus("Saving…");
    try{
      theme.dark = await postTheme(theme.dark);
      savedTheme = clone(theme);
      try{localStorage.setItem(LS_KEY, JSON.stringify(theme));}catch(e){}
      requestClose(true);
      chShowToast("Theme saved", "Accent " + theme.dark.accent + " · Dark mode", saveBtn);
    }catch(e){
      setStatus(e.message || "Theme could not be saved.", true);
      setBusy(false);
    }
  }
  async function resetTheme(){
    if(!confirm("Reset the dark theme to its built-in defaults? Your saved dark colours will be replaced.")) return;
    const resetBtn = $("#swResetBtn", dialog);
    setBusy(true); setStatus("Resetting…");
    try{
      theme.dark = {...DEFAULTS.dark};
      appliedPresetId = null;
      populateRows();
      renderPresets();
      applyTheme();
      theme.dark = await postTheme(theme.dark);
      savedTheme = clone(theme);
      try{localStorage.setItem(LS_KEY, JSON.stringify(theme));}catch(e){}
      setStatus("Built-in defaults restored and saved.");
      chShowToast("Theme reset", "Built-in dark defaults", resetBtn);
    }catch(e){
      setStatus(e.message || "Reset could not be saved.", true);
    }
    finally{ setBusy(false); }
  }

  /* ---------- Boot ---------- */
  function boot(){
    loadTheme();
    if(document.readyState === "loading"){
      document.addEventListener("DOMContentLoaded", () => { syncButton(); watchEditMode(); });
    }else{
      syncButton();
      watchEditMode();
    }
  }
  boot();
})();
