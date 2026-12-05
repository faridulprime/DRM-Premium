/* Color Hacker — owner-only live theme editor (2026-12-05, Maria's call).
   Version: ch-01. Loaded on index.html + movies.html only (the two pages with the
   header + pen). See site-shell.css site-shell-65 for the --drm-* tokens and the
   dialog/button styles, and CODEMAP.md §13 for the design decisions.
   HOW IT WORKS
   - On load it paints the saved theme: localStorage fast path, then GET /api/theme
     (public). The theme is written into a <style id="drmThemeVars"> element with
     per-mode rules, so switching light/dark just works.
   - When the owner is logged in AND edit mode is on (pen clicked — body gets
     .section-editing on the homepage, .dulm-editing on /movies), a "Color Hacker"
     button appears in the header right after the search form. Clicking it opens
     the dialog (movie-detail window language, Patel open/close via window.DRMAnim).
   - Picking a colour repaints the LIVE page instantly (preview). Nothing is saved
     until Save (POST /api/theme). Cancel / X / backdrop / Escape reverts the preview
     to the last saved theme and closes without saving. */
(() => {
  "use strict";

  /* ---------- Token definitions (must match site-shell.css + the API + D1) ---------- */
  const TOKEN_DEFS = [
    {key:"accent", label:"Accent", group:"primary"},
    {key:"accent2", label:"Gradient end", group:"primary"},
    {key:"bg", label:"Background", group:"primary"},
    {key:"ink", label:"Text", group:"primary"},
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
  ];
  const TOKEN_KEYS = TOKEN_DEFS.map(d => d.key);
  /* Built-in defaults — MUST equal the live CSS (site-shell.css site-shell-65),
     the API THEME_DEFAULTS and the D1 seed rows. Used for Reset and as the
     fallback when the API has no row. */
  const DEFAULTS = {
    light:{accent:"#FF2626",accent2:"#FF5252",bg:"#E8E8E8",ink:"#141414",badge_bg:"rgba(10,10,12,.88)",border:"#d5d5d5",success:"#16a34a",danger:"#991b1b",warning:"#805500",info:"#2563eb",heart_start:"#FF4D8D",heart_end:"#E01135",star_gold:"#FFD700",star_silver:"#C0C0C0",star_bronze:"#CD7F32"},
    dark:{accent:"#FF1717",accent2:"#FF1742",bg:"#111216",ink:"#F3F0ED",badge_bg:"rgba(10,10,14,.78)",border:"rgba(235,238,245,.10)",success:"#16a34a",danger:"#ef8383",warning:"#dfbd8d",info:"#3b82f6",heart_start:"#FF4D8D",heart_end:"#E01135",star_gold:"#FFD700",star_silver:"#C0C0C0",star_bronze:"#CD7F32"}
  };
  /* The five built-in presets (seeded in D1). Only owner-saved presets get a delete ×. */
  const BUILTIN_PRESET_IDS = new Set(["preset-original-red","preset-sapphire-blue","preset-ff2626","preset-emerald-teal","preset-sunset-orange"]);
  const LS_KEY = "drm-theme";
  const VAR_PREFIX = "--drm-";

  /* ---------- State ---------- */
  let theme = {light:{...DEFAULTS.light}, dark:{...DEFAULTS.dark}};
  let savedTheme = JSON.parse(JSON.stringify(theme)); /* last saved theme (Cancel reverts to this) */
  let presets = [];
  let dialog = null, dialogBuilt = false, closeKeepsTheme = false, appliedPresetId = null;
  let gradientTouched = false; /* true once Maria edits Gradient end by hand this session */
  let rowEls = {}; /* token key -> {swatch, color, hex} */
  let statusEl = null, contrastEl = null, presetsEl = null, presetNameEl = null, bothModesEl = null, modeEl = null;

  const $ = (s, r) => (r || document).querySelector(s);
  const currentMode = () => document.documentElement.dataset.theme === "light" ? "light" : "dark";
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
  function luminance(c){
    const f = v => {v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);};
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function compositeOver(c, base){ /* rgba colour over an opaque base colour */
    const a = c.a;
    return {r:Math.round(c.r * a + base.r * (1 - a)), g:Math.round(c.g * a + base.g * (1 - a)), b:Math.round(c.b * a + base.b * (1 - a))};
  }
  function contrastRatio(c1, c2){
    const l1 = luminance(c1), l2 = luminance(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  /* ---------- Apply the theme (live repaint) ---------- */
  function themeVarsCSS(t){
    const rule = mode => {
      const tk = t[mode] || DEFAULTS[mode];
      const parts = TOKEN_KEYS.map(k => VAR_PREFIX + k.replace(/_/g, "-") + ":" + (tk[k] || DEFAULTS[mode][k])).join(";");
      return 'html[data-theme="' + mode + '"]{' + parts + "}";
    };
    return rule("light") + "\n" + rule("dark");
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
    const out = {light:{...DEFAULTS.light}, dark:{...DEFAULTS.dark}};
    for(const mode of ["light", "dark"]){
      const src = t && t[mode];
      if(!src || typeof src !== "object") continue;
      for(const k of TOKEN_KEYS) if(colorOK(src[k])) out[mode][k] = String(src[k]).trim();
    }
    return out;
  }
  async function loadTheme(){
    try{
      const raw = localStorage.getItem(LS_KEY);
      if(raw){theme = sanitizeTheme(JSON.parse(raw)); savedTheme = clone(theme); applyTheme();}
    }catch(e){/* localStorage unavailable or corrupt — CSS defaults still apply */}
    try{
      const r = await fetch("/api/theme", {credentials:"same-origin", cache:"no-store"});
      const d = await r.json().catch(() => ({}));
      if(r.ok && (d.light || d.dark)){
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
    if(window.DUFSOwner === true) return true;
    const pen = $("#visualEditorToggle");
    return !!pen && pen.dataset.owner === "true";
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
  function syncButton(){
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

  /* ---------- Dialog ---------- */
  function buildDialog(){
    if(dialogBuilt) return;
    dialog = document.createElement("dialog");
    dialog.id = "colorHackerDialog";
    dialog.className = "color-hacker-dialog";
    dialog.setAttribute("aria-label", "Settings");
    dialog.innerHTML =
      '<div class="ch-body">' +
        '<div class="ch-head"><div class="ch-title-wrap"><h2>Settings</h2><p class="ch-mode"></p></div>' +
        '<div class="ch-lights" role="group" aria-label="Window controls"><button type="button" class="ch-light ch-light-red" aria-label="Close"><span class="ch-light-x" aria-hidden="true">×</span></button><span class="ch-light ch-light-yellow" aria-hidden="true"></span><span class="ch-light ch-light-green" aria-hidden="true"></span></div></div>' +
        '<p class="ch-hint">Pick a colour and the whole site repaints live. Nothing is saved until you press Save.</p>' +
        '<label class="ch-both"><input type="checkbox" id="chBothModes"> Apply accent to both modes</label>' +
        '<div class="ch-primary"></div>' +
        '<details class="ch-advanced"><summary>Advanced — all colours</summary><div class="ch-advanced-rows"></div></details>' +
        '<div class="ch-section-title">Presets</div>' +
        '<div class="ch-presets"></div>' +
        '<div class="ch-save-preset"><input id="chPresetName" type="text" placeholder="Preset name" maxlength="60" aria-label="Preset name"><button type="button" class="ch-btn" id="chSavePresetBtn"><svg class="ch-btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 16l-4-4-4 4"/><path d="M12 12v9"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/></svg>Save current as preset</button></div>' +
        '<div class="ch-contrast" aria-live="polite"></div>' +
        '<p class="ch-status" role="status" aria-live="polite"></p>' +
        '<div class="ch-actions">' +
          '<button type="button" class="ch-btn" id="chResetBtn">Reset to default</button>' +
          '<button type="button" class="ch-btn" id="chCancelBtn">Cancel</button>' +
          '<button type="button" class="ch-btn ch-btn-primary" id="chSaveBtn">Save</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(dialog);
    statusEl = $(".ch-status", dialog);
    contrastEl = $(".ch-contrast", dialog);
    presetsEl = $(".ch-presets", dialog);
    presetNameEl = $("#chPresetName", dialog);
    bothModesEl = $("#chBothModes", dialog);
    modeEl = $(".ch-mode", dialog);

    const primaryHost = $(".ch-primary", dialog);
    const advancedHost = $(".ch-advanced-rows", dialog);
    rowEls = {};
    for(const def of TOKEN_DEFS){
      const row = document.createElement("div");
      row.className = "ch-row";
      row.dataset.token = def.key;
      row.innerHTML =
        '<label></label><span class="ch-swatch" aria-hidden="true"></span>' +
        '<input type="color" aria-label="' + def.label + ' colour picker">' +
        '<input class="ch-hex" type="text" spellcheck="false" aria-label="' + def.label + ' hex value">';
      row.querySelector("label").textContent = def.label;
      (def.group === "primary" ? primaryHost : advancedHost).appendChild(row);
      const els = {
        swatch: row.querySelector(".ch-swatch"),
        color: row.querySelector('input[type="color"]'),
        hex: row.querySelector(".ch-hex"),
      };
      rowEls[def.key] = els;
      els.color.addEventListener("input", () => setToken(def.key, els.color.value, "picker"));
      els.hex.addEventListener("input", () => {
        const v = els.hex.value.trim();
        if(colorOK(v)){ els.hex.style.borderColor = ""; setToken(def.key, v, "hex"); }
        else els.hex.style.borderColor = "var(--drm-danger)";
      });
    }

    $(".ch-light-red", dialog).addEventListener("click", () => requestClose(false));
    $("#chCancelBtn", dialog).addEventListener("click", () => requestClose(false));
    $("#chSaveBtn", dialog).addEventListener("click", saveTheme);
    $("#chResetBtn", dialog).addEventListener("click", resetTheme);
    $("#chSavePresetBtn", dialog).addEventListener("click", savePreset);
    dialog.addEventListener("click", e => { if(e.target === dialog) requestClose(false); });
    /* Escape: stop app.js from exiting section-edit mode behind the dialog, and
       treat Escape as Cancel (revert the preview). */
    dialog.addEventListener("keydown", e => { if(e.key === "Escape") e.stopPropagation(); }, true);
    dialog.addEventListener("cancel", e => { e.preventDefault(); requestClose(false); });
    dialog.addEventListener("close", () => { if(!closeKeepsTheme) revertPreview(); });
    dialogBuilt = true;
  }
  function setToken(key, value, source){
    if(!colorOK(value)) return;
    /* A manual colour change means the theme no longer matches a preset. */
    if(appliedPresetId !== null){
      appliedPresetId = null;
      document.querySelectorAll(".ch-preset.is-active").forEach(b => b.classList.remove("is-active"));
    }
    const mode = currentMode();
    theme[mode][key] = String(value).trim();
    if(key === "accent" && !gradientTouched){
      const suggested = lightenHex(theme[mode].accent, 8);
      if(suggested){ theme[mode].accent2 = suggested; syncRow("accent2"); }
    }
    if(key === "accent2" && source === "hex") gradientTouched = true;
    if(key === "accent2" && source === "picker") gradientTouched = true;
    syncRow(key);
    applyTheme();
    updateContrast();
  }
  function syncRow(key){
    const els = rowEls[key];
    if(!els) return;
    const v = theme[currentMode()][key];
    els.swatch.style.background = v;
    els.color.value = toHex(v);
    if(document.activeElement !== els.hex) els.hex.value = v;
    els.hex.style.borderColor = "";
  }
  function populateRows(){
    for(const k of TOKEN_KEYS) syncRow(k);
    if(modeEl){
      const mode = currentMode();
      modeEl.textContent = "Editing: " + (mode === "light" ? "Light mode" : "Dark mode") +
        " — changes preview live on this page; Save makes them permanent for every visitor.";
    }
    updateContrast();
  }
  function updateContrast(){
    if(!contrastEl) return;
    const mode = currentMode(), tk = theme[mode];
    const bg = parseColor(tk.bg) || {r:232, g:232, b:232};
    const accent = parseColor(tk.accent) || {r:255, g:38, b:38};
    const ink = parseColor(tk.ink) || {r:20, g:20, b:20};
    const ratio = (a, b) => contrastRatio(a, b);
    const verdict = r => r >= 4.5 ? "Readable" : r >= 3 ? "OK for large text only" : "Low contrast — hard to read";
    const ra = ratio(accent, bg), ri = ratio(ink, bg);
    contrastEl.innerHTML =
      "Accent on background: " + ra.toFixed(1) + ":1 — " + verdict(ra) + "<br>" +
      "Text on background: " + ri.toFixed(1) + ":1 — " + verdict(ri);
    contrastEl.classList.toggle("is-low", ra < 3 || ri < 4.5);
  }
  function setStatus(msg, isError){
    if(!statusEl) return;
    statusEl.textContent = msg || "";
    statusEl.classList.toggle("is-error", !!isError);
  }
  function setBusy(busy){
    if(!dialog) return;
    ["#chSaveBtn", "#chResetBtn", "#chCancelBtn", "#chSavePresetBtn"].forEach(s => {
      const b = $(s, dialog);
      if(b) b.disabled = busy;
    });
  }
  function revertPreview(){
    theme = clone(savedTheme);
    applyTheme();
  }
  function openDialog(){
    buildDialog();
    savedTheme = clone(theme); /* snapshot BEFORE any preview change */
    gradientTouched = false;
    closeKeepsTheme = false;
    if(bothModesEl) bothModesEl.checked = false;
    populateRows();
    setStatus("");
    loadPresets();
    if(window.DRMAnim) window.DRMAnim.dialogOpen(dialog);
    else if(window.drmDialogOpen) window.drmDialogOpen(dialog);
    else if(!dialog.open) dialog.showModal();
  }
  function requestClose(keep){
    if(!dialog) return;
    closeKeepsTheme = !!keep;
    if(!keep) revertPreview();
    if(window.DRMAnim) window.DRMAnim.dialogClose(dialog);
    else if(window.drmDialogClose) window.drmDialogClose(dialog);
    else if(dialog.open) dialog.close();
  }

  /* ---------- Presets ---------- */
  async function loadPresets(){
    try{
      const r = await fetch("/api/theme/presets", {credentials:"same-origin", cache:"no-store"});
      const d = await r.json().catch(() => ({}));
      if(r.ok && Array.isArray(d.presets)) presets = d.presets;
    }catch(e){/* presets stay as-is; the dialog still works */}
    renderPresets();
  }
  /* Which saved preset (if any) matches the current theme? Compares the 4 primary
     tokens in the current mode — accent, gradient end, background, text. Used so the
     active preset can be highlighted (filled) like the reference design. */
  function findMatchingPreset(){
    const mode = currentMode();
    const t = theme[mode];
    if(!t || !Array.isArray(presets)) return null;
    const norm = v => String(v || "").trim().toLowerCase();
    for(const p of presets){
      if(p.mode !== mode || !p.tokens) continue;
      if(norm(p.tokens.accent) === norm(t.accent) &&
         norm(p.tokens.accent2) === norm(t.accent2) &&
         norm(p.tokens.bg) === norm(t.bg) &&
         norm(p.tokens.ink) === norm(t.ink)) return p.id;
    }
    return null;
  }
  function renderPresets(){
    if(!presetsEl) return;
    presetsEl.innerHTML = "";
    if(!presets.length){
      presetsEl.innerHTML = '<span class="ch-hint">No presets yet.</span>';
      return;
    }
    if(appliedPresetId === null) appliedPresetId = findMatchingPreset();
    for(const p of presets){
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ch-preset";
      btn.classList.toggle("is-active", p.id === appliedPresetId);
      const dot = document.createElement("span");
      dot.className = "ch-preset-dot";
      dot.style.background = (p.tokens && p.tokens.accent) || "#888";
      btn.appendChild(dot);
      const label = document.createElement("span");
      label.textContent = p.name + (p.mode === currentMode() ? "" : " · " + (p.mode === "light" ? "Light" : "Dark"));
      btn.appendChild(label);
      btn.addEventListener("click", () => applyPreset(p));
      if(!BUILTIN_PRESET_IDS.has(p.id)){
        const del = document.createElement("button");
        del.type = "button";
        del.className = "ch-preset-del";
        del.textContent = "×";
        del.setAttribute("aria-label", "Delete preset " + p.name);
        del.addEventListener("click", e => { e.stopPropagation(); deletePreset(p.id, p.name); });
        btn.appendChild(del);
      }
      presetsEl.appendChild(btn);
    }
  }
  function applyPreset(p){
    const mode = currentMode();
    if(!p.tokens) return;
    if(p.mode === mode){
      theme[mode] = {...theme[mode], ...sanitizeTheme({[mode]: p.tokens})[mode]};
    }else{
      /* A preset from the other mode applies its accent only — its bg/ink belong
         to that mode and would look wrong here. */
      if(colorOK(p.tokens.accent)) theme[mode].accent = String(p.tokens.accent).trim();
      if(colorOK(p.tokens.accent2)) theme[mode].accent2 = String(p.tokens.accent2).trim();
      gradientTouched = true;
    }
    populateRows();
    applyTheme();
    /* Same-mode preset = full apply, so it is the active preset. A cross-mode preset
       only lends its accent, so it is not the active preset. */
    appliedPresetId = (p.mode === mode) ? p.id : null;
    renderPresets();
    setStatus("Preset “" + p.name + "” applied as a preview — Save to keep it.");
  }
  async function savePreset(){
    const name = (presetNameEl.value || "").trim();
    if(!name){ setStatus("Give the preset a name first.", true); return; }
    const mode = currentMode();
    setBusy(true); setStatus("Saving preset…");
    try{
      const r = await fetch("/api/theme/presets", {method:"POST", headers:{"Content-Type":"application/json"}, credentials:"same-origin", body:JSON.stringify({name, mode, tokens:theme[mode]})});
      const d = await r.json().catch(() => ({}));
      if(!r.ok) throw new Error(d.error || "Preset could not be saved.");
      presets.push({id:d.id, name:d.name, mode:d.mode, tokens:d.tokens});
      presetNameEl.value = "";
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
  async function postTheme(mode, tokens){
    const r = await fetch("/api/theme", {method:"POST", headers:{"Content-Type":"application/json"}, credentials:"same-origin", body:JSON.stringify({mode, tokens})});
    const d = await r.json().catch(() => ({}));
    if(!r.ok) throw new Error(d.error || "Theme could not be saved.");
    return d.tokens || tokens;
  }
  async function saveTheme(){
    const mode = currentMode();
    const saveBtn = $("#chSaveBtn", dialog);
    setBusy(true); setStatus("Saving…");
    try{
      const saved = await postTheme(mode, theme[mode]);
      theme[mode] = saved;
      if(bothModesEl && bothModesEl.checked){
        const other = mode === "light" ? "dark" : "light";
        const otherTokens = {...theme[other], accent:theme[mode].accent, accent2:theme[mode].accent2};
        theme[other] = await postTheme(other, otherTokens);
      }
      savedTheme = clone(theme);
      try{localStorage.setItem(LS_KEY, JSON.stringify(theme));}catch(e){}
      requestClose(true);
      chShowToast("Theme saved", "Accent " + theme[mode].accent + " · " + (mode === "light" ? "Light" : "Dark") + " mode", saveBtn);
    }catch(e){
      setStatus(e.message || "Theme could not be saved.", true);
      setBusy(false);
    }
  }
  async function resetTheme(){
    const mode = currentMode();
    if(!confirm("Reset this mode's theme to the built-in defaults? Your saved colours for this mode will be replaced.")) return;
    const resetBtn = $("#chResetBtn", dialog);
    setBusy(true); setStatus("Resetting…");
    try{
      theme[mode] = {...DEFAULTS[mode]};
      populateRows();
      applyTheme();
      const saved = await postTheme(mode, theme[mode]);
      theme[mode] = saved;
      savedTheme = clone(theme);
      try{localStorage.setItem(LS_KEY, JSON.stringify(theme));}catch(e){}
      setStatus("Built-in defaults restored and saved.");
      chShowToast("Theme reset", "Built-in defaults · " + (mode === "light" ? "Light" : "Dark") + " mode", resetBtn);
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
    /* If the theme pill switches light/dark while the dialog is open, refresh the rows. */
    new MutationObserver(() => { if(dialog && dialog.open) populateRows(); })
      .observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});
  }
  boot();
})();
