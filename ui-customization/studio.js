/* Design Studio — browser-local window/layout editor for the UI Customization window.
   Revision ui-dark-only-11 (2026-12-09): modern UI/layout update + 50 layout/UI fixes; every slider value directly
   typeable; layout fixes (synchronous position
   clamp, persisted/recomputed dock, honest effective outputs, narrow/short
   window modes); window is 60% wide x exactly 648px
   tall at 100% scale (1152x648 on a 1920x1080 screen; layoutVersion 6
   migration), usable minimum size, live pixel readout; earlier UI-error fixes (mobile-inert controls
   disabled, typography re-capture on resize, glyph exclusion, error toasts)
   plus the earlier logical-error fixes — Studio layout honestly
   autosaves in this browser (labels, custom items and heading renames now persist too);
   window position is no longer permanently clamped by load/resize; undo snapshots cover
   dragging and custom-item removal, restore the right page heading and dock state, and
   no longer flood history on every keydown; import validates its payload. */
(() => {
  "use strict";
  const root = document.getElementById("drmSettings");
  if (!root) return;
  const $ = id => document.getElementById(id);
  const css = root.style;
  const storageKey = "drm-premium-settings-studio-v2.0";
  const defaults = {scale:100,width:60,height:648,rail:62,sidebar:238,spacing:30,text:100,heading:100,x:0,y:0,dock:"center"}; /* 60% wide x exactly 648px tall: 1152x648 on a 1920x1080 screen (2026-12-08) */
  const legacyDefaults = {scale:75,width:53,height:57,text:130}; /* pre-2026-12-08 defaults: 765x393px window, 130% text */
  const typeDefaults = {navigation:100,pageTitle:100,sectionTitle:100,description:100,field:100,button:100,helper:100,badge:100,lineHeight:100,letterSpacing:0};
  const typeKeys = Object.keys(typeDefaults);
  const cssVars = ["--ui-scale","--window-width","--window-height","--rail-width","--sidebar-width","--content-spacing","--text-scale","--heading-scale","--window-x","--window-y",...typeKeys.map(key => `--type-${key.replace(/[A-Z]/g,letter=>"-"+letter.toLowerCase())}-scale`),"--type-letter-spacing"];
  const history = [];
  let moving = false;
  let drag = null;
  /* Saved window position, kept apart from the rendered (clamped) --window-x/y
     so opening/resizing in a small viewport never overwrites it. */
  let position = {x:0, y:0};
  let currentDock = "center";
  let headingOverrides = {};
  let storageWarnedAt = 0;

  const original = {
    workspace: root.querySelector(".workspace-copy strong")?.textContent || "DRM Premium",
    saveButton: $("saveButton")?.textContent || "Save changes",
    resetButton: $("resetButton")?.textContent || "Reset",
    cancelButton: $("cancelButton")?.textContent || "Cancel",
    footer: $("footerMessage")?.textContent || "Changes preview live · Save to keep them"
  };
  const originalHeadings = {};
  root.querySelectorAll(".settings-page").forEach(page => { originalHeadings[page.dataset.page] = page.querySelector("h1")?.textContent; });
  function applyHeadingOverrides() {
    for (const [pageId, text] of Object.entries(headingOverrides)) {
      if (!Object.hasOwn(originalHeadings, pageId)) continue;
      const heading = root.querySelector(`.settings-page[data-page="${pageId}"] h1`);
      if (heading && typeof text === "string" && text.trim()) heading.textContent = text;
    }
  }

  function toast(message, kind) {
    const el = $("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.toggle("error", kind === "error");
    el.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove("show"), 2300);
  }
  /* Custom-item canvases persist as HTML; strip active content on the way back in. */
  function safeCanvasHTML(html) {
    const template = document.createElement("template");
    template.innerHTML = String(html || "").slice(0, 4000);
    template.content.querySelectorAll("script,iframe,object,embed,link,meta,form").forEach(node => node.remove());
    template.content.querySelectorAll("*").forEach(node => {
      [...node.attributes].forEach(attr => {
        if (/^(id|style)$/i.test(attr.name) || /^on/i.test(attr.name) || (/^(href|src|xlink:href)$/i.test(attr.name) && /^\s*javascript:/i.test(attr.value))) node.removeAttribute(attr.name);
      });
    });
    return template.innerHTML;
  }
  /* Studio layout autosaves in this browser immediately — the wording says so,
     and labels/custom items/heading renames persist with it (2026-12-08). */
  function changed(message = "Studio layout saved in this browser") {
    const footer = $("footerMessage");
    if (footer && !window.__drmSiteDirty) footer.textContent = message;
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        ...readConfig(), layoutVersion: 7,
        labels: {
          workspace: root.querySelector(".workspace-copy strong")?.textContent,
          save: $("saveButton")?.textContent,
          reset: $("resetButton")?.textContent,
          cancel: $("cancelButton")?.textContent
        },
        headings: headingOverrides,
        customText: $("customTextCanvas")?.innerHTML,
        customButtons: $("customButtonCanvas")?.innerHTML
      }));
    } catch (_) {
      const now = Date.now();
      if (now - storageWarnedAt > 10000) { storageWarnedAt = now; toast("Could not save the Studio layout in this browser", "error"); }
    }
  }
  function numberInRange(value, fallback, input) {
    if (typeof value !== "number") return fallback;
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    const min = Number(input?.min), max = Number(input?.max), step = Number(input?.step);
    let result = n;
    if (Number.isFinite(min)) result = Math.max(min, result);
    if (Number.isFinite(max)) result = Math.min(max, result);
    if (Number.isFinite(step) && step > 0 && Number.isFinite(min)) result = min + Math.round((result - min) / step) * step;
    if (Number.isFinite(min)) result = Math.max(min, result);
    if (Number.isFinite(max)) result = Math.min(max, result);
    return result;
  }
  function readConfig() {
    const n = id => Number($(id)?.value);
    const value = (id, fallback) => numberInRange(n(id),fallback,$(id));
    const types = {};
    for (const key of typeKeys) types[key] = value(`type${key[0].toUpperCase()+key.slice(1)}`,typeDefaults[key]);
    return {
      scale:value("windowScale",defaults.scale),width:value("windowWidth",defaults.width),height:value("windowHeight",defaults.height),
      rail:value("railWidth",defaults.rail),sidebar:value("sidebarWidth",defaults.sidebar),spacing:value("contentSpacing",defaults.spacing),
      text:value("textScale",defaults.text),heading:value("headingScale",defaults.heading),types,
      x:position.x, y:position.y, dock:currentDock
    };
  }
  function effectiveWindowSize(c) {
    const maxWidth = Math.max(1, Math.min(1900, window.innerWidth - 24));
    const maxHeight = Math.max(1, Math.min(1800, window.innerHeight - 24));
    const width = Math.min(maxWidth, Math.max(Math.min(680, maxWidth), c.width * c.scale / 100 * window.innerWidth / 100));
    const height = Math.min(maxHeight, Math.max(Math.min(420, maxHeight), c.height * c.scale / 100));
    return { width, height, maxWidth, maxHeight };
  }
  function syncWindowMode(width, height) {
    const c = readConfig();
    root.classList.toggle("window-narrow", width < c.rail + c.sidebar + 380);
    root.classList.toggle("window-short", height < 560);
    root.classList.toggle("window-tiny", height < 470);
  }
  function fitWindowBounds() {
    if (root.classList.contains("maximized")) return;
    /* Synchronous clamp from the computed size: the window never paints
       offscreen for a frame, and a docked window re-docks on resize/preset. */
    if (window.matchMedia("(max-width:760px)").matches) {
      for (const key of ["max-width", "max-height", "min-width", "min-height"]) root.style.removeProperty(key);
      requestAnimationFrame(updateSizeReadout);
      return;
    }
    const size = effectiveWindowSize(readConfig());
    root.style.maxWidth = `${size.maxWidth}px`;
    root.style.maxHeight = `${size.maxHeight}px`;
    root.style.minWidth = `${Math.min(680, size.maxWidth)}px`; /* usable floor: rail + sidebar + a real main panel */
    root.style.minHeight = `${Math.min(420, size.maxHeight)}px`;
    if (currentDock === "left") position.x = 12 + size.width / 2 - window.innerWidth / 2;
    if (currentDock === "right") position.x = window.innerWidth / 2 - size.width / 2 - 12;
    if (currentDock === "top") position.y = 12 + size.height / 2 - window.innerHeight / 2;
    if (currentDock === "bottom") position.y = window.innerHeight / 2 - size.height / 2 - 12;
    if (currentDock === "center") position = { x: 0, y: 0 };
    const minX = 12 + size.width / 2 - window.innerWidth / 2;
    const maxX = window.innerWidth - 12 - size.width / 2 - window.innerWidth / 2;
    const minY = 12 + size.height / 2 - window.innerHeight / 2;
    const maxY = window.innerHeight - 12 - size.height / 2 - window.innerHeight / 2;
    /* Clamp only the rendered position. The saved position is untouched, so
       returning to a larger viewport restores it (2026-12-08). */
    css.setProperty("--window-x", `${Math.min(maxX, Math.max(minX, position.x))}px`);
    css.setProperty("--window-y", `${Math.min(maxY, Math.max(minY, position.y))}px`);
    syncWindowMode(size.width, size.height);
    requestAnimationFrame(updateSizeReadout);
  }
  function safeConfig(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const read = (id,key) => numberInRange(raw[key],defaults[key],$(id));
    const c = {
      scale:read("windowScale","scale"),width:read("windowWidth","width"),height:read("windowHeight","height"),
      rail:read("railWidth","rail"),sidebar:read("sidebarWidth","sidebar"),spacing:read("contentSpacing","spacing"),
      text:read("textScale","text"),heading:read("headingScale","heading"),
      x:Number.isFinite(Number(raw.x))?Math.max(-1600,Math.min(1600,Number(raw.x))):0,
      y:Number.isFinite(Number(raw.y))?Math.max(-1600,Math.min(1600,Number(raw.y))):0,
      dock:["center","custom","left","right","top","bottom"].includes(raw.dock)?raw.dock:"custom",
      types:{...typeDefaults}
    };
    for (const key of typeKeys) {
      const input = $(`type${key[0].toUpperCase()+key.slice(1)}`);
      c.types[key] = numberInRange(raw.types?.[key],typeDefaults[key],input);
    }
    return c;
  }
  function typeCssKey(key) { return `--type-${key.replace(/[A-Z]/g,letter=>"-"+letter.toLowerCase())}-scale`; }
  function applyConfig(raw, quiet = false) {
    const c = safeConfig(raw) || {...defaults,types:{...typeDefaults}};
    const set = (id,v) => { if ($(id)) $(id).value = String(v); };
    set("windowScale",c.scale);set("windowWidth",c.width);set("windowHeight",c.height);
    set("railWidth",c.rail);set("sidebarWidth",c.sidebar);set("contentSpacing",c.spacing);
    set("textScale",c.text);set("headingScale",c.heading);
    /* Window scale (ui-dark-only-3) resizes the window itself: the effective
       width/height are the base sliders x scale, while the rail and sidebar stay
       at full size so navigation never shrinks. Content inside is never
       transformed, so it always renders at its designed (readable) size. */
    css.setProperty("--ui-scale",String(c.scale/100));css.setProperty("--window-width",`${c.width*c.scale/100}vw`);css.setProperty("--window-height",`${c.height*c.scale/100}px`); /* height is exact pixels, width is % of screen */
    const size = effectiveWindowSize(c);
    const sidebarEff = Math.max(170, Math.min(c.sidebar, Math.max(170, size.width - c.rail - 280)));
    css.setProperty("--rail-width",`${c.rail}px`);css.setProperty("--sidebar-width",`${sidebarEff}px`);css.setProperty("--content-spacing",`${c.spacing}px`);
    currentDock = c.dock;
    if ($("windowDock")) $("windowDock").value = c.dock;
    css.setProperty("--text-scale",String(c.text/100));css.setProperty("--heading-scale",String(c.heading/100));
    position = {x:c.x, y:c.y};
    css.setProperty("--window-x",`${c.x}px`);css.setProperty("--window-y",`${c.y}px`);
    for (const key of typeKeys) {
      const id = `type${key[0].toUpperCase()+key.slice(1)}`;
      set(id,c.types[key]);
      if (key === "letterSpacing") css.setProperty("--type-letter-spacing",`${c.types[key]/1000}em`); /* milli-em, same unit as the site */
      else css.setProperty(typeCssKey(key),String(c.types[key]/100));
    }
    syncValueInputs(c);
    const widthBox = valueInputs.get("windowWidth"), heightBox = valueInputs.get("windowHeight"), sidebarBox = valueInputs.get("sidebarWidth");
    if (widthBox) widthBox.title = `Rendered width ${Math.round(size.width)}px · type % of screen`;
    if (heightBox) heightBox.title = `Rendered height ${Math.round(size.height)}px`;
    if (sidebarBox) sidebarBox.title = `Rendered sidebar ${Math.round(sidebarEff)}px`;
    const body = $("typeSampleBody"), heading = $("typeSampleHeading");
    if (body) {
      body.style.fontSize = `${12 * c.text / 100 * c.types.description / 100}px`;
      body.style.lineHeight = String(1.65 * c.types.lineHeight / 100);
      body.style.letterSpacing = `${c.types.letterSpacing / 1000}em`;
    }
    if (heading) {
      heading.style.fontSize = `${31 * c.text / 100 * Math.min(c.heading / 100 * c.types.pageTitle / 100, 1.5)}px`;
      heading.style.lineHeight = String(Math.min(1.1 * c.types.lineHeight / 100, 2));
      heading.style.letterSpacing = `${-0.045 + c.types.letterSpacing / 1000}em`;
    }
    fitWindowBounds();
    if (!quiet) changed();
  }
  function captureTypography(element) {
    if (!(element instanceof Element) || !root.contains(element) || element.closest("svg") || element.matches("input[type=range],input[type=checkbox],input[type=color]")) return;
    if (element.hasAttribute("data-studio-type")) return;
    if (element.closest(".type-live-sample")) return; /* samples follow their sliders directly */
    if (element.matches(".nav-icon,.rail-logo,.rail-text,.rail-user,.feature-reset,.workspace-mark,.controls-orb,.studio-icon,.studio-callout-icon,.overview-card>span,.density-card em,.favicon-preview,.type-sample>span,.close-button,.custom-item-remove")) return; /* pure glyphs keep their designed size */
    const hasDirectText = [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim());
    const isFormText = element.matches("input:not([type=range]):not([type=checkbox]):not([type=color]),textarea,select");
    if (!hasDirectText && !isFormText) return;
    /* Badge/helper identity wins over the navigation ancestor test, so the
       nav badge and page chip follow the Badges slider, not Navigation. */
    const category = element.matches(".nav-badge,.page-chip,.page-chip b,.live-pill,.status-dot,.preview-status,.overline,.feature-eyebrow") ? "badge"
      : element.matches("small,output,.studio-kicker,.studio-footnote,.footer-note,.footer-note>span,.feature-group-count,.density-card>span,.sidebar-bottom span,.toast,.value-unit") ? "helper"
      : element.matches(".workspace-copy strong") ? "navigation"
      : element.matches(".token strong,.studio-callout strong") ? "sectionTitle"
      : element.closest(".setting-link,.rail-button,.rail-logo,.breadcrumb,.nav-group-label,.sidebar-title") ? "navigation"
      : element.matches("h1") ? "pageTitle"
      : element.matches("h2,h3") ? "sectionTitle"
      : element.matches("p") ? "description"
      : isFormText ? "field"
      : element.matches("button") ? "button"
      : element.closest(".studio-control") ? "helper" : "body";
    const computed = getComputedStyle(element);
    const size = parseFloat(computed.fontSize);
    const line = parseFloat(computed.lineHeight);
    const spacing = computed.letterSpacing === "normal" ? 0 : parseFloat(computed.letterSpacing);
    element.dataset.studioType = category;
    element.style.setProperty("--studio-base-font-size",`${Number.isFinite(size)&&size>0?size:12}px`);
    element.style.setProperty("--studio-base-line-height",String(Number.isFinite(line)&&size>0?line/size:1.35));
    element.style.setProperty("--studio-base-letter-spacing",`${Number.isFinite(spacing)&&size>0?spacing/size:0}em`);
  }
  function scanTypography(container = root) {
    /* Measure with the type rule disabled so a scaled parent never inflates
       an inheriting child's captured base size. */
    const shield = document.createElement("style");
    shield.textContent = "#drmSettings [data-studio-type]{font-size:revert!important;line-height:revert!important;letter-spacing:revert!important}";
    document.head.appendChild(shield);
    try {
      container.querySelectorAll("*").forEach(captureTypography);
      if (container instanceof Element) captureTypography(container);
    } finally { shield.remove(); }
  }
  scanTypography();
  const typeObserver = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") captureTypography(record.target.parentElement);
      for (const node of record.addedNodes || []) {
        if (node.nodeType === Node.ELEMENT_NODE) scanTypography(node);
        else if (node.nodeType === Node.TEXT_NODE) captureTypography(node.parentElement);
      }
    }
  });
  typeObserver.observe(root,{subtree:true,childList:true,characterData:true});
  /* Captured base sizes must follow responsive/clamp() sizing: re-capture the
     H1s on any resize and everything when a breakpoint is crossed. */
  let lastCaptureWidth = window.innerWidth;
  let recaptureTimer = 0;
  function recaptureTypography(full) {
    const targets = full ? root.querySelectorAll("[data-studio-type]") : root.querySelectorAll("h1[data-studio-type]");
    targets.forEach(element => {
      element.removeAttribute("data-studio-type");
      element.style.removeProperty("--studio-base-font-size");
      element.style.removeProperty("--studio-base-line-height");
      element.style.removeProperty("--studio-base-letter-spacing");
    });
    if (full) scanTypography();
    else targets.forEach(element => captureTypography(element));
  }
  window.addEventListener("resize", () => {
    clearTimeout(recaptureTimer);
    recaptureTimer = setTimeout(() => {
      const crossed = [430, 760, 1120].some(bp => (lastCaptureWidth <= bp) !== (window.innerWidth <= bp));
      lastCaptureWidth = window.innerWidth;
      recaptureTypography(crossed);
    }, 250);
  });

  function makeSnapshot() {
    const activePageEl = root.querySelector(".settings-page.active");
    return {config:readConfig(),vars:cssVars.reduce((obj,key)=>{obj[key]=getComputedStyle(root).getPropertyValue(key).trim();return obj;},{}),
      labels:{workspace:root.querySelector(".workspace-copy strong")?.textContent,save:$("saveButton").textContent,reset:$("resetButton").textContent,cancel:$("cancelButton").textContent,footer:$("footerMessage")?.textContent||""},
      pageId:activePageEl?.dataset.page,
      title:activePageEl?.querySelector("h1")?.textContent,
      dock:$("windowDock")?.value,
      moving,
      headings:{...headingOverrides},
      customText:$("customTextCanvas")?.innerHTML,customButtons:$("customButtonCanvas")?.innerHTML};
  }
  function pushSnapshot(snap) {
    const last = history[history.length - 1];
    if (last && JSON.stringify(last.config) === JSON.stringify(snap.config)
      && JSON.stringify(last.labels) === JSON.stringify(snap.labels)
      && last.title === snap.title && last.customText === snap.customText
      && last.customButtons === snap.customButtons) return; /* no-op snapshot */
    history.push(snap);
    if (history.length > 30) history.shift();
    const undoButton = $("undoStudio");
    if (undoButton) { undoButton.disabled = false; undoButton.textContent = `↶ Undo last edit (${history.length})`; }
  }
  function snapshot() { pushSnapshot(makeSnapshot()); }
  /* One undo snapshot per slider edit session, captured before the first
     change — not one per keydown/pointerdown (2026-12-08). */
  function bindRangeHistory(element) {
    let pending = null, session = false;
    const arm = () => { if (!session && !pending) pending = makeSnapshot(); };
    const end = () => { session = false; pending = null; };
    element.addEventListener("pointerdown", arm);
    element.addEventListener("keydown", arm);
    element.addEventListener("input", () => { if (pending) { pushSnapshot(pending); pending = null; session = true; } });
    element.addEventListener("change", end);
    element.addEventListener("pointerup", end);
    element.addEventListener("keyup", end);
    element.addEventListener("blur", end);
  }
  function setDock(value) {
    if (value === "custom") { currentDock = "custom"; changed("Window position updated · saved in this browser"); return; }
    currentDock = value; /* fitWindowBounds derives the docked axis, other axis preserved */
    fitWindowBounds();
    changed("Window position updated · saved in this browser");
  }
  function setMoveMode(on) {
    moving=on;root.classList.toggle("move-enabled",on);
    $("moveMode").classList.toggle("studio-primary",on);$("moveMode").textContent=on?"✓ Move mode on":"↔ Move window";
    $("moveMode").setAttribute("aria-pressed", String(on));
    let chip=$("moveChip");
    if(!chip){
      chip=document.createElement("button");chip.id="moveChip";chip.className="move-chip";chip.hidden=true;
      chip.textContent="↔ Moving · drag top bar · click to stop";
      chip.addEventListener("click",()=>setMoveMode(false));
      root.querySelector(".header-right")?.prepend(chip);
    }
    chip.hidden=!on;
    toast(on?"Move mode enabled — drag the top bar":"Move mode disabled");
  }
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&moving&&!event.target.closest("input,select,textarea"))setMoveMode(false);
  });
  /* Direct typing for every Studio/Typography slider. The number box edits
     the slider's own value in its own unit; the slider stays the source of
     truth, so preview, autosave and undo behave exactly as dragging. One
     undo snapshot per typing session, taken on focus. */
  const valueInputs = new Map();
  function snapRangeValue(slider, raw) {
    const min = Number(slider.min), max = Number(slider.max), step = Number(slider.step) || 1;
    let value = Math.min(max, Math.max(min, raw));
    value = min + Math.round((value - min) / step) * step;
    const decimals = (String(step).split(".")[1] || "").length;
    return Number(value.toFixed(decimals));
  }
  function applyTypedRange(slider, raw, commit) {
    if (!slider || !Number.isFinite(raw)) return false;
    if (!commit && (raw < Number(slider.min) || raw > Number(slider.max))) return false;
    const value = snapRangeValue(slider, raw);
    if (Number(slider.value) !== value) {
      slider.value = String(value);
      slider.dispatchEvent(new Event("input", { bubbles: true }));
      if (commit) slider.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return true;
  }
  function paintSliderFill(slider) {
    if (!slider) return;
    slider.style.setProperty("--fill", `${((Number(slider.value) - Number(slider.min)) / Math.max(1, Number(slider.max) - Number(slider.min))) * 100}%`);
  }
  function syncValueInputs(c) {
    root.querySelectorAll('input[type="range"]').forEach(paintSliderFill);
    const values = {
      windowScale: c.scale, windowWidth: c.width, windowHeight: c.height,
      railWidth: c.rail, sidebarWidth: c.sidebar, contentSpacing: c.spacing,
      textScale: c.text, headingScale: c.heading
    };
    for (const key of typeKeys) values[`type${key[0].toUpperCase()+key.slice(1)}`] = c.types[key];
    for (const [id, input] of valueInputs) {
      if (document.activeElement !== input && values[id] !== undefined) input.value = String(values[id]);
    }
  }
  root.querySelectorAll(".studio-control input[type=range]").forEach(slider => {
    const label = slider.closest(".studio-control");
    const output = label?.querySelector("output");
    if (!label || !output) return;
    const unit = slider.id === "windowWidth" ? "vw"
      : slider.id === "typeLetterSpacing" ? "milli-em"
      : ["windowHeight", "railWidth", "sidebarWidth", "contentSpacing"].includes(slider.id) ? "px" : "%";
    const wrap = document.createElement("span");
    wrap.className = "value-edit";
    const input = document.createElement("input");
    input.type = "number";
    input.className = "number-edit";
    input.min = slider.min;
    input.max = slider.max;
    input.step = slider.step || "1";
    input.value = slider.value;
    const labelText = slider.closest(".studio-control")?.querySelector("span")?.firstChild?.textContent?.trim() || slider.id;
    input.setAttribute("aria-label", `${labelText} value`);
    input.inputMode = "decimal";
    input.title = `Type a value · step ${slider.step || 1} ${unit} · range ${slider.min}–${slider.max}`;
    const unitEl = document.createElement("span");
    unitEl.className = "value-unit";
    unitEl.textContent = unit;
    wrap.append(input, unitEl);
    output.replaceWith(wrap);
    valueInputs.set(slider.id, input);
    let session = false;
    input.addEventListener("focus", () => { if (!session) { snapshot(); session = true; } input.select(); });
    input.addEventListener("input", () => { if (input.value.trim() !== "") applyTypedRange(slider, Number(input.value), false); });
    input.addEventListener("change", () => {
      if (input.value.trim() !== "" && !input.validity.badInput) applyTypedRange(slider, Number(input.value), true);
      input.value = slider.value;
      session = false;
    });
    input.addEventListener("blur", () => { session = false; });
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") input.blur();
      if (event.key === "Escape") { input.value = slider.value; input.blur(); }
    });
  });
  const rangeBindings = [
    ["windowScale","--ui-scale","scale","scaleOutput"],["windowWidth","--window-width","vw","widthOutput"],["windowHeight","--window-height","px","heightOutput"],
    ["railWidth","--rail-width","px","railOutput"],["sidebarWidth","--sidebar-width","px","sidebarOutput"],["contentSpacing","--content-spacing","px","spacingOutput"],
    ["textScale","--text-scale","scale","textScaleOutput"],["headingScale","--heading-scale","scale","headingScaleOutput"]
  ];
  for (const [id,key,unit,outputId] of rangeBindings) {
    const element=$(id);if(!element)continue;
    bindRangeHistory(element);
    element.addEventListener("input",()=>{
      const value=Number(element.value);
      if(id==="windowScale"||id==="windowWidth"||id==="windowHeight"||id==="railWidth"||id==="sidebarWidth"){
        /* Window dimensions are scale-aware: re-apply the whole config so the
           effective size, sidebar cap and outputs update together. */
        applyConfig(readConfig(),true);
        if(id!=="windowHeight"){clearTimeout(recaptureTimer);recaptureTimer=setTimeout(()=>recaptureTypography(false),250);}
      }else{
        css.setProperty(key,unit==="scale"?String(value/100):`${value}${unit}`);
        const valueInput = valueInputs.get(id);
        if (valueInput && document.activeElement !== valueInput) valueInput.value = String(value);
        if(id==="textScale"||id==="headingScale") applyConfig(readConfig(),true);
      }
      changed();
    });
  }
  for (const key of typeKeys) {
    const id=`type${key[0].toUpperCase()+key.slice(1)}`,element=$(id);if(!element)continue;
    bindRangeHistory(element);
    element.addEventListener("input",()=>applyConfig(readConfig(),false));
  }
  $("moveMode").addEventListener("click",()=>setMoveMode(!moving));
  $("centerWindow").addEventListener("click",()=>{snapshot();position={x:0,y:0};css.setProperty("--window-x","0px");css.setProperty("--window-y","0px");currentDock="center";$("windowDock").value="center";fitWindowBounds();changed("Window centered · saved in this browser");});
  $("windowDock").addEventListener("change",event=>{snapshot();setDock(event.target.value);});
  function presetToast(name) {
    requestAnimationFrame(() => {
      const rect = root.getBoundingClientRect();
      toast(`${name} layout applied — window ${Math.round(rect.width)} × ${Math.round(rect.height)}px`);
    });
  }
  $("layoutPresetCompact").addEventListener("click",()=>{if(root.classList.contains("maximized")){toast("Exit full screen to change window size");return;}snapshot();applyConfig({...readConfig(),scale:100,width:50,height:540,rail:54,sidebar:205,spacing:20});presetToast("Compact");});
  $("layoutPresetBalanced").addEventListener("click",()=>{snapshot();applyConfig({...readConfig(),scale:100,width:60,height:648,rail:62,sidebar:238,spacing:30});presetToast("Balanced");});
  $("layoutPresetWide").addEventListener("click",()=>{snapshot();applyConfig({...readConfig(),scale:100,width:78,height:760,rail:62,sidebar:238,spacing:40});presetToast("Wide");});

  const header=root.querySelector(".main-header");
  header.addEventListener("pointerdown",event=>{
    if(!moving||event.target.closest("button,input,label,a,select"))return;
    event.preventDefault();
    const x=parseFloat(getComputedStyle(root).getPropertyValue("--window-x"))||0;
    const y=parseFloat(getComputedStyle(root).getPropertyValue("--window-y"))||0;
    drag={x:event.clientX,y:event.clientY,baseX:x,baseY:y,pointerId:event.pointerId};
    header.setPointerCapture?.(event.pointerId);
  });
  header.addEventListener("pointermove",event=>{
    if(!drag)return;
    if(!drag.snapshotTaken && Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>2){snapshot();drag.snapshotTaken=true;}
    const rect=root.getBoundingClientRect();
    const limitX=Math.max(0,window.innerWidth/2-Math.min(rect.width,window.innerWidth)/2-12);
    const limitY=Math.max(0,window.innerHeight/2-Math.min(rect.height,window.innerHeight)/2-12);
    const x=Math.max(-limitX,Math.min(limitX,drag.baseX+event.clientX-drag.x));
    const y=Math.max(-limitY,Math.min(limitY,drag.baseY+event.clientY-drag.y));
    css.setProperty("--window-x",`${x}px`);css.setProperty("--window-y",`${y}px`);
  });
  const stopDrag=()=>{
    if(!drag)return;
    const moved = drag.snapshotTaken;
    drag=null;
    if(!moved)return;
    position={
      x:parseFloat(getComputedStyle(root).getPropertyValue("--window-x"))||0,
      y:parseFloat(getComputedStyle(root).getPropertyValue("--window-y"))||0
    };
    currentDock="custom";if($("windowDock"))$("windowDock").value="custom";
    changed("Window moved · saved in this browser");
  };
  header.addEventListener("pointerup",stopDrag);header.addEventListener("pointercancel",stopDrag);
  window.addEventListener("blur",stopDrag);
  window.addEventListener("resize",fitWindowBounds);

  function getTextTarget(target) {
    if(target==="workspace")return root.querySelector(".workspace-copy strong");
    if(target==="pageTitle")return root.querySelector(".settings-page.active h1");
    if(target==="breadcrumb")return $("breadcrumbCurrent");
    if(target==="footer")return $("footerMessage");
    return $(target);
  }
  $("textTarget").addEventListener("change",event=>{const target=getTextTarget(event.target.value);$("textValue").value=target?.textContent.trim()||"";});
  $("applyText").addEventListener("click",()=>{
    const target=$("textTarget").value,value=$("textValue").value.trim();
    if(!value){toast("Enter some text first");return;}
    const element=getTextTarget(target);if(!element){toast("Choose a text item that is currently available");return;}
    snapshot();element.textContent=value;
    if(target==="pageTitle"){
      const pageId=root.querySelector(".settings-page.active")?.dataset.page;
      if(pageId)headingOverrides[pageId]=value;
    }
    changed("Text updated · saved in this browser");toast("Text updated");
  });
  function addCustomItem(canvasId,text,kind) {
    const canvas=$(canvasId);canvas.querySelector(".canvas-empty")?.remove();
    const item=document.createElement(kind==="text"?"span":"button");
    item.className=kind==="text"?"custom-text-item":"custom-component-button";item.textContent=text;
    if(kind==="button"){item.type="button";item.title="Preview only — this button does not run anything";item.addEventListener("click",()=>toast("Preview only — custom buttons do not run actions"));}
    const remove=document.createElement("button");remove.className="custom-item-remove";remove.type="button";remove.textContent="×";remove.title=`Remove "${text}"`;remove.setAttribute("aria-label",`Remove "${text}"`);
    const wrap=document.createElement("span");wrap.className="custom-item-wrap";wrap.append(item,remove);canvas.append(wrap);scanTypography(wrap);
    changed(kind==="text"?"New text block created · saved in this browser":"New button created · saved in this browser");
  }
  root.addEventListener("click",event=>{
    if(event.target.closest(".custom-component-button")){toast("Preview only — custom buttons do not run actions");return;}
    const remove=event.target.closest(".custom-item-remove");if(!remove)return;
    const wrap=remove.closest(".custom-item-wrap"),canvas=remove.closest(".custom-canvas"),kind=canvas?.id==="customTextCanvas"?"text":"button";
    snapshot();
    wrap?.remove();
    if(canvas&&!canvas.children.length){const empty=document.createElement("span");empty.className="canvas-empty";empty.textContent=kind==="text"?"New text blocks will appear here.":"New buttons will appear here.";canvas.append(empty);}
    changed("Custom item removed · saved in this browser");
    toast("Custom item removed · Undo can restore it");
    canvas?.closest(".studio-card")?.querySelector("input,button")?.focus();
  });
  $("createText").addEventListener("click",()=>{const value=$("textValue").value.trim();if(!value){toast("Type the text you want to create");return;}snapshot();addCustomItem("customTextCanvas",value,"text");toast("New text block added");});
  $("buttonTarget").addEventListener("change",event=>{$("buttonValue").value=$(event.target.value).getAttribute("aria-label")||"";});
  $("applyButtonText").addEventListener("click",()=>{const value=$("buttonValue").value.trim();if(!value){toast("Enter a button label first");return;}snapshot();{const b=$( $("buttonTarget").value );b.setAttribute("aria-label",value);b.title=value;}changed("Button label updated · saved in this browser");toast("Button renamed");});
  $("createButton").addEventListener("click",()=>{const value=$("buttonValue").value.trim();if(!value){toast("Enter a button label first");return;}snapshot();addCustomItem("customButtonCanvas",value,"button");toast("New button added");});

  $("undoStudio").addEventListener("click",()=>{
    const last=history.pop();if(!last){toast("Nothing to undo yet");return;}
    const undoButton=$("undoStudio");
    if(undoButton){undoButton.disabled=!history.length;undoButton.textContent=history.length?`↶ Undo last edit (${history.length})`:"↶ Undo last edit";}
    applyConfig(last.config,true);
    const labels=last.labels||{};if(labels.workspace)root.querySelector(".workspace-copy strong").textContent=labels.workspace;
    for(const k of ["save","reset","cancel"])if(labels[k]){const b=$(k+"Button");b.setAttribute("aria-label",labels[k]);b.title=labels[k];}if(labels.footer&&$("footerMessage"))$("footerMessage").textContent=labels.footer;
    if(last.headings){headingOverrides={...last.headings};applyHeadingOverrides();}
    /* Restore the heading on the page it belonged to, not the current page. */
    const titlePage=last.pageId?root.querySelector(`.settings-page[data-page="${last.pageId}"]`):root.querySelector(".settings-page.active");
    const title=titlePage?.querySelector("h1");if(title&&last.title)title.textContent=last.title;
    if(last.dock){currentDock=last.dock;if($("windowDock"))$("windowDock").value=last.dock;}
    if(typeof last.moving==="boolean"&&last.moving!==moving)setMoveMode(last.moving);
    if(last.customText!==undefined)$("customTextCanvas").innerHTML=last.customText;
    if(last.customButtons!==undefined)$("customButtonCanvas").innerHTML=last.customButtons;
    scanTypography();changed("Last recorded edit undone");toast("Undo applied");
  });
  $("resetStudio").addEventListener("click",()=>{
    snapshot();
    /* Reset means everything: labels, custom items and heading renames too. */
    root.querySelector(".workspace-copy strong").textContent=original.workspace;
    $("saveButton").textContent=original.saveButton;$("resetButton").textContent=original.resetButton;$("cancelButton").textContent=original.cancelButton;
    headingOverrides={};
    root.querySelectorAll(".settings-page").forEach(page=>{const h=page.querySelector("h1");if(h&&originalHeadings[page.dataset.page])h.textContent=originalHeadings[page.dataset.page];});
    $("customTextCanvas").innerHTML='<span class="canvas-empty">New text blocks will appear here.</span>';
    $("customButtonCanvas").innerHTML='<span class="canvas-empty">New buttons will appear here.</span>';
    setMoveMode(false);currentDock="center";$("windowDock").value="center";
    localStorage.removeItem("drm-ui-window-accent");localStorage.removeItem("drm-ui-pinned-controls");
    root.classList.remove("compact-cards");
    root.querySelectorAll(".pin-button.pinned").forEach(pin=>pin.classList.remove("pinned"));
    if(root.classList.contains("maximized"))document.getElementById("fullscreenToggle")?.click();
    applyConfig({...defaults,types:{...typeDefaults}});
    toast("Design controls restored to defaults");
  });
  $("exportStudio").addEventListener("click",()=>{
    const config={version:"2.0",design:readConfig(),labels:{workspace:root.querySelector(".workspace-copy strong").textContent,save:$("saveButton").textContent,reset:$("resetButton").textContent,cancel:$("cancelButton").textContent},headings:headingOverrides,customText:$("customTextCanvas").innerHTML,customButtons:$("customButtonCanvas").innerHTML};
    const blob=new Blob([JSON.stringify(config,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="drm-premium-ui-config-v2.0.json";a.click();URL.revokeObjectURL(url);toast("UI configuration exported");
  });
  $("importStudio").addEventListener("change",async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{
      if(file.size>20000)throw new Error("Configuration exceeds 20 KB");
      const data=JSON.parse(await file.text()),raw=data?.design||data;
      /* Require a recognisable design object — importing unrelated JSON must
         not silently reset the Studio and claim success. */
      const knownKeys=["scale","width","height","rail","sidebar","spacing","text","heading","types","x","y"];
      if(!raw||typeof raw!=="object"||Array.isArray(raw)||!knownKeys.some(key=>Object.hasOwn(raw,key)))throw new Error("Invalid configuration");
      const c=safeConfig(raw);
      if(!c)throw new Error("Invalid configuration");
      snapshot();
      if(data.labels&&typeof data.labels==="object"){
        const workspace=root.querySelector(".workspace-copy strong");
        if(workspace&&typeof data.labels.workspace==="string"&&data.labels.workspace.trim())workspace.textContent=data.labels.workspace.trim().slice(0,80);
        for(const key of ["save","reset","cancel"])if(typeof data.labels[key]==="string"&&data.labels[key].trim()){const b=$(`${key}Button`);b.setAttribute("aria-label",data.labels[key].trim().slice(0,40));b.title=data.labels[key].trim().slice(0,40);}
      }
      if(data.headings&&typeof data.headings==="object"&&!Array.isArray(data.headings)){
        headingOverrides={};
        for(const [pageId,text] of Object.entries(data.headings))if(Object.hasOwn(originalHeadings,pageId)&&typeof text==="string"&&text.trim())headingOverrides[pageId]=text.trim().slice(0,80);
        applyHeadingOverrides();
      }
      if(typeof data.customText==="string")$("customTextCanvas").innerHTML=safeCanvasHTML(data.customText);
      if(typeof data.customButtons==="string")$("customButtonCanvas").innerHTML=safeCanvasHTML(data.customButtons);
      scanTypography();
      applyConfig(c); /* changed() inside persists layout + labels + custom items together */
      const sections = ["labels","headings","customText","customButtons"].filter(key => data[key] !== undefined);
      toast(sections.length ? `Imported layout + ${sections.join(", ")}` : "Imported layout only · labels and custom items kept");
    }catch(_){toast("Could not read that configuration file", "error");}
    event.target.value="";
  });

  $("studioShortcut")?.addEventListener("click",()=>root.querySelector('.setting-link[data-section="studio"]')?.click());
  window.addEventListener("message",event=>{
    if(event.origin!==window.location.origin||event.source!==window.parent)return;
    if(event.data?.type==="drm-ui-customization-opened"&&moving)setMoveMode(false);
  });
  function updateSizeReadout() {
    const readout = $("windowSizeReadout");
    if (!readout) return;
    const rect = root.getBoundingClientRect();
    syncWindowMode(rect.width, rect.height);
    readout.innerHTML = `Window size: <b>${Math.round(rect.width)} × ${Math.round(rect.height)}px</b> · viewport ${window.innerWidth} × ${window.innerHeight}px`;
  }
  window.addEventListener("resize", () => requestAnimationFrame(updateSizeReadout));
  try {
    const stored=JSON.parse(localStorage.getItem(storageKey)||"null");
    if(stored&&typeof stored==="object"){
      const storedVersion = typeof stored.layoutVersion === "number" ? stored.layoutVersion : 0;
      if(storedVersion<3){
        if(stored.scale===100&&stored.width===92&&stored.height===89)Object.assign(stored,{scale:defaults.scale,width:defaults.width,height:defaults.height});
        if(stored.text===100)stored.text=defaults.text;
        stored.layoutVersion=3;
      }
      if(storedVersion<4){
        /* The old defaults made the window 765x393px with 130% text. Any stored value that
           still equals an old default is replaced by the new default; values the owner
           deliberately changed (different from the old defaults) are kept untouched. */
        for(const key of ["scale","width","height","text"])if(stored[key]===legacyDefaults[key])stored[key]=defaults[key];
        stored.layoutVersion=4;
      }
      if(storedVersion<5){
        /* Owner spec (2026-12-08): the window is 60% of the screen wide.
           Stored scale/width/height are replaced; everything else is kept. */
        stored.scale=defaults.scale;stored.width=defaults.width;stored.height=defaults.height;
        stored.layoutVersion=5;
      }
      if(storedVersion<6){
        /* Owner chose exact pixel height (2026-12-08): 648px, so the window
           is 1152x648 on her 1920x1080 screen. Height was vh before. */
        stored.height=defaults.height;
        stored.layoutVersion=6;
      }
      if(storedVersion<7){
        /* Letter spacing is milli-em now (was centi-em): same visual size. */
        if(stored.types&&typeof stored.types.letterSpacing==="number")
          stored.types.letterSpacing=Math.max(-40,Math.min(80,Math.round(stored.types.letterSpacing*10)));
        stored.layoutVersion=7;
      }
      applyConfig(stored,true);
      /* Labels, heading renames and custom items persist with the layout. */
      if(stored.labels&&typeof stored.labels==="object"){
        const workspace=root.querySelector(".workspace-copy strong");
        if(workspace&&typeof stored.labels.workspace==="string"&&stored.labels.workspace.trim())workspace.textContent=stored.labels.workspace.trim().slice(0,80);
        for(const key of ["save","reset","cancel"])if(typeof stored.labels[key]==="string"&&stored.labels[key].trim()){const b=$(`${key}Button`);b.setAttribute("aria-label",stored.labels[key].trim().slice(0,40));b.title=stored.labels[key].trim().slice(0,40);}
      }
      if(stored.headings&&typeof stored.headings==="object"&&!Array.isArray(stored.headings)){
        headingOverrides={};
        for(const [pageId,text] of Object.entries(stored.headings))if(Object.hasOwn(originalHeadings,pageId)&&typeof text==="string"&&text.trim())headingOverrides[pageId]=text.trim().slice(0,80);
        applyHeadingOverrides();
      }
      if(typeof stored.customText==="string"&&stored.customText)$("customTextCanvas").innerHTML=safeCanvasHTML(stored.customText);
      if(typeof stored.customButtons==="string"&&stored.customButtons)$("customButtonCanvas").innerHTML=safeCanvasHTML(stored.customButtons);
      scanTypography();
    } else applyConfig({...defaults,types:{...typeDefaults}},true);
  }catch(_){applyConfig({...defaults,types:{...typeDefaults}},true);}
  /* On small screens the window is fixed full-screen, so size/position/layout
     controls would be visually inert — disable them honestly. */
  const mobileQuery = window.matchMedia("(max-width:760px)");
  function syncMobileStudio() {
    const off = mobileQuery.matches;
    for (const id of ["windowScale","windowWidth","windowHeight","railWidth","sidebarWidth","contentSpacing","moveMode","centerWindow","windowDock","layoutPresetCompact","layoutPresetBalanced","layoutPresetWide"]) {
      const element = $(id);
      if (element) element.disabled = off;
      const box = valueInputs.get(id);
      if (box) box.disabled = off;
    }
    if (off && moving) setMoveMode(false);
  }

  /* ---- 50 feature updates (2026-12-09): Studio layer ---- */
  const accentPresets = [
    ["Crimson amber", "#ff2e4d", "#ff7a3d", "#ffb03d"],
    ["Violet rose", "#7c3aed", "#c026d3", "#ec4899"],
    ["Ocean", "#0284c7", "#06b6d4", "#22d3ee"],
    ["Emerald", "#059669", "#10b981", "#84cc16"],
    ["Royal gold", "#b45309", "#f59e0b", "#fde68a"],
    ["Mono silver", "#64748b", "#94a3b8", "#e2e8f0"]
  ];
  function applyWindowAccent(preset) {
    css.setProperty("--win-accent-1", preset[1]);
    css.setProperty("--win-accent-2", preset[2]);
    css.setProperty("--win-accent-3", preset[3]);
    css.setProperty("--grad", `linear-gradient(120deg,${preset[1]},${preset[2]} 58%,${preset[3]})`);
    localStorage.setItem("drm-ui-window-accent", preset[0]);
    root.querySelectorAll(".window-accent-swatch").forEach(sw => sw.classList.toggle("chosen", sw.title === preset[0]));
  }
  const toolsCard = root.querySelector(".studio-tool-list")?.closest(".studio-card");
  if (toolsCard) {
    const block = document.createElement("div");
    block.className = "search-extra";
    block.innerHTML = '<p class="studio-footnote" style="margin:14px 0 8px">Window accent theme</p><div class="window-accent-row"></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">' +
      '<button class="studio-btn" id="compactCards">▦ Compact control cards</button>' +
      '<button class="studio-btn" id="resetWindowText">Aa Reset window text</button>' +
      '<button class="studio-btn" id="fitWindow">⛶ Fit window to screen</button></div>';
    toolsCard.appendChild(block);
    const row = block.querySelector(".window-accent-row");
    for (const preset of accentPresets) {
      const sw = document.createElement("button");
      sw.className = "window-accent-swatch"; sw.title = preset[0];
      sw.style.background = `linear-gradient(135deg,${preset[1]},${preset[2]},${preset[3]})`;
      sw.setAttribute("aria-label", `Window accent ${preset[0]}`);
      sw.addEventListener("click", () => { applyWindowAccent(preset); toast(`Window accent: ${preset[0]}`); });
      row.appendChild(sw);
    }
    const savedAccent = accentPresets.find(preset => preset[0] === localStorage.getItem("drm-ui-window-accent"));
    if (savedAccent) applyWindowAccent(savedAccent);
    block.querySelector("#compactCards").addEventListener("click", event => {
      const on = root.classList.toggle("compact-cards");
      event.currentTarget.classList.toggle("studio-primary", on);
      toast(on ? "Compact control cards on" : "Comfortable control cards");
    });
    block.querySelector("#resetWindowText").addEventListener("click", () => {
      snapshot();
      applyConfig({ ...readConfig(), text: 100, heading: 100, types: { ...typeDefaults } });
      toast("Window text reset to defaults");
    });
    block.querySelector("#fitWindow").addEventListener("click", () => {
      snapshot();
      const width = Math.min(92, Math.max(50, Math.round(1500 / window.innerWidth * 100)));
      applyConfig({ ...readConfig(), scale: 100, width, height: Math.min(860, window.innerHeight - 90) });
      toast("Window fitted to your screen");
    });
  }
  root.addEventListener("dblclick", event => {
    const slider = event.target.closest('.studio-control input[type="range"]');
    if (!slider) return;
    const defaultsById = { windowScale:100, windowWidth:60, windowHeight:648, railWidth:62, sidebarWidth:238, contentSpacing:30, textScale:100, headingScale:100 };
    const value = slider.dataset.typeControl ? (slider.dataset.typeControl === "letterSpacing" ? 0 : 100) : defaultsById[slider.id];
    if (value === undefined) return;
    slider.value = String(value);
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    slider.dispatchEvent(new Event("change", { bubbles: true }));
    toast("Slider reset to default");
  });
  function syncPresetState() {
    const c = readConfig();
    const presets = { layoutPresetCompact:[50,540], layoutPresetBalanced:[60,648], layoutPresetWide:[78,760] };
    for (const [id, [w, h]] of Object.entries(presets)) {
      const button = $(id);
      if (button) button.setAttribute("aria-pressed", String(c.width === w && c.height === h && c.scale === 100));
    }
  }
  root.addEventListener("input", syncPresetState);
  syncPresetState();
  mobileQuery.addEventListener?.("change", syncMobileStudio);
  syncMobileStudio();
  $("textTarget").dispatchEvent(new Event("change"));
  $("buttonTarget").dispatchEvent(new Event("change"));
})();
