/* UI Customization window app — renders the 170 schema controls, live-previews them
   to the parent page via postMessage, and saves the profile to /api/admin/ui-customization.
   Revision ui-dark-only-8 (2026-12-09): modern UI/layout update + 50 layout/UI fixes; every slider value and colour hex
   directly typeable; layout fixes (header search when the
   sidebar collapses, search hides empty shells) plus UI-error fixes (toast error state, visible
   load/save busy veil, modified-card state, clean breadcrumb, click-outside-to-close)
   plus the earlier logical-error fixes — close works even if the
   schema fails to load; a failed profile load can no longer overwrite the saved profile;
   reopening resynchronises with the saved profile; the window freezes during Save;
   Cancel always reverts the preview; stale/invalid saved values fall back to defaults
   instead of sticking; search indexes base controls, page names and colour/color. */
(() => {
  "use strict";
  const root = document.getElementById("drmSettings");
  if (!root) return;
  root.dataset.windowTheme = "dark";
  document.body.dataset.windowTheme = "dark";
  root.style.colorScheme = "dark";
  try { localStorage.removeItem("drm-premium-customizer-window-theme-v2"); } catch (_) {}
  const toast = document.getElementById("toast");
  const footerMessage = document.getElementById("footerMessage");
  const pageScroll = document.getElementById("pageScroll");
  const scrollBox = document.querySelector(".settings-window") || pageScroll;
  const saveButton = document.getElementById("saveButton");
  const resetButton = document.getElementById("resetButton");
  const cancelButton = document.getElementById("cancelButton");
  const closeButton = document.getElementById("closeSettings");
  let savedConfig = null;
  let loadOk = false;
  let saving = false;
  let busy = false;
  let closed = false;
  /* Close must work even if the schema script failed to load, so it is bound
     before the schema check below. applyConfig/previewSitePreferences are
     function declarations further down (hoisted); they only run when a saved
     profile exists, which implies the schema loaded fine. */
  function requestClose() {
    if (saving || busy) return;
    closed = true;
    if (savedConfig) {
      applyConfig(savedConfig);
      previewSitePreferences(savedConfig.site, "drm-ui-customization-revert");
    } else {
      previewSitePreferences(null, "drm-ui-customization-revert");
    }
    window.parent.postMessage({ type: "drm-ui-customization-close" }, window.location.origin);
  }
  closeButton?.addEventListener("click", requestClose);
  /* Clicking the dimmed area outside the window closes it, like a backdrop. */
  document.addEventListener("pointerdown", event => {
    if (saving || busy) return;
    if (event.target instanceof Element && !event.target.closest(".settings-window")) requestClose();
  });
  const schema = window.DRMUIPreferenceSchema;
  if (!schema || schema.controls.length !== 170) {
    if (toast) { toast.textContent = "Customizer controls could not load. Close and reopen to retry."; toast.classList.add("show", "error"); }
    if (pageScroll) pageScroll.inert = true;
    root.querySelectorAll(".settings-sidebar,.icon-rail,.main-header,.action-footer").forEach(el => { el.inert = true; });
    if (footerMessage) footerMessage.textContent = "Controls failed to load · Close and reopen to retry";
    [saveButton, resetButton, cancelButton].forEach(button => { if (button) button.disabled = true; });
    return;
  }
  const controlByKey = new Map(schema.controls.map(control => [control.key, control]));

  const navButtons = [...root.querySelectorAll(".setting-link")];
  const pages = [...root.querySelectorAll(".settings-page")];
  const breadcrumb = document.getElementById("breadcrumbCurrent");
  const settingsEndpoint = "/api/admin/ui-customization";
  let activePage = "overview";
  let toastTimer;
  let loadPromise;
  function notify(message, kind) {
    toast.textContent = message;
    toast.classList.toggle("error", kind === "error");
    toast.classList.add("show");
    clearTimeout(toastTimer); clearTimeout(window.__drmToastTimer);
    toast.setAttribute("role", kind === "error" ? "alert" : "status");
    toastTimer = window.__drmToastTimer = setTimeout(() => toast.classList.remove("show"), kind === "error" ? 5200 : 2600);
  }
  function normalizeSearch(text) { return String(text || "").toLowerCase().replace(/colour/g, "color"); }
  function showPage(id, options = {}) {
    const page = pages.find(item => item.dataset.page === id);
    if (!page) return;
    activePage = id;
    pages.forEach(item => item.classList.toggle("active", item === page));
    navButtons.forEach(button => {
      const selected = button.dataset.section === id;
      button.classList.toggle("active", selected);
      if (selected) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
    });
    root.querySelectorAll(".rail-button[data-section]").forEach(button => {
      const selected = button.dataset.section === id;
      button.classList.toggle("active", selected);
      if (selected) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
    });
    breadcrumb.textContent = navButtons.find(button => button.dataset.section === id)?.dataset.label || "Settings";
    scrollBox.scrollTop = 0;
    /* The iframe document itself must never scroll: focus/click on a
       below-fold nav item otherwise shifts the whole window. */
    document.documentElement.scrollTop = 0; document.documentElement.scrollLeft = 0;
    document.body.scrollTop = 0; document.body.scrollLeft = 0;
    root.scrollTop = 0; root.scrollLeft = 0;
    const heading = page.querySelector("h1");
    if (options.focusHeading && heading) heading.focus({ preventScroll: true });
    requestAnimationFrame(() => { scrollBox.scrollTop = 0; });
  }
  function selectOne(selector, attr, value) {
    root.querySelectorAll(selector).forEach(element => {
      const selected = element.getAttribute(attr) === value;
      element.classList.toggle("selected", selected);
      element.classList.toggle("chosen", selected);
      element.setAttribute("aria-pressed", String(selected));
      const mark = element.querySelector("em");
      if (mark) mark.remove();
      if (selected) {
        const label = element.querySelector("span");
        if (label && !label.querySelector("em")) {
          const check = document.createElement("em");
          check.textContent = "✓";
          label.appendChild(check);
        }
      }
    });
  }

  const featureRefs = new Map();
  function createFeatureControl(control) {
    const card = document.createElement("article");
    card.className = "feature-control-card";
    card.dataset.featureKey = control.key;
    card.dataset.searchText = `${control.label} ${control.description} ${control.groupId}`.toLowerCase();

    const heading = document.createElement("div");
    heading.className = "feature-control-heading";
    const copy = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = control.label;
    title.id = `feature-label-${control.key}`;
    const help = document.createElement("p");
    help.textContent = control.description;
    help.id = `feature-help-${control.key}`;
    copy.append(title, help);
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "feature-reset";
    reset.dataset.resetPref = control.key;
    reset.setAttribute("aria-label", `Reset ${control.label} to inherit the site default`);
    reset.title = "Reset to inherited site design";
    reset.textContent = "↺";
    heading.append(copy, reset);

    const field = document.createElement("div");
    field.className = `feature-field feature-field-${control.type}`;
    let input;
    if (control.type === "color") {
      input = document.createElement("input");
      input.type = "color";
      input.className = "feature-color-input";
      input.value = control.defaultValue;
      const output = document.createElement("input");
      output.type = "text";
      output.className = "hex-edit";
      output.dataset.featureOutput = control.key;
      output.value = control.defaultValue.toUpperCase();
      output.title = "Type a hex colour, e.g. #FF1717";
      output.spellcheck = false;
      output.setAttribute("aria-label", `${control.label} hex value`);
      field.append(input, output);
    } else if (control.type === "range") {
      input = document.createElement("input");
      input.type = "range";
      input.min = String(control.min);
      input.max = String(control.max);
      input.step = String(control.step);
      input.value = String(control.defaultValue);
      input.className = "feature-range-input";
      const wrap = document.createElement("span");
      wrap.className = "value-edit";
      const output = document.createElement("input");
      output.type = "number";
      output.className = "number-edit";
      output.dataset.featureOutput = control.key;
      output.min = String(control.min);
      output.max = String(control.max);
      output.step = String(control.step);
      output.value = String(control.defaultValue);
      output.setAttribute("aria-label", `${control.label} value`);
      output.inputMode = "decimal";
      output.title = `Type a value · step ${control.step} ${control.unit || ""} · range ${control.min}–${control.max}`;
      const unit = document.createElement("span");
      unit.className = "value-unit";
      unit.textContent = control.unit === "milli-em" ? "" : control.unit || "";
      wrap.append(output, unit);
      field.append(input, wrap);
    } else if (control.type === "select") {
      input = document.createElement("select");
      input.className = "feature-select-input";
      for (const optionData of control.options) {
        const option = document.createElement("option");
        option.value = optionData.value;
        option.textContent = optionData.label;
        input.append(option);
      }
      input.value = control.defaultValue;
      field.append(input);
    } else {
      field.classList.add("feature-field-toggle");
      const label = document.createElement("label");
      label.className = "feature-toggle";
      input = document.createElement("input");
      input.type = "checkbox";
      input.checked = control.defaultValue;
      const track = document.createElement("span");
      track.setAttribute("aria-hidden", "true");
      label.append(input, track);
      field.append(label);
    }
    input.dataset.pref = control.key;
    input.setAttribute("aria-labelledby", title.id);
    input.setAttribute("aria-describedby", help.id);
    card.append(heading, field);
    featureRefs.set(control.key, { card, input, reset, control });
    return card;
  }
  function buildFeatureControls(hostId, groupIds) {
    const host = document.getElementById(hostId);
    if (!host) return;
    for (const group of schema.groups.filter(item => groupIds.includes(item.id))) {
      const section = document.createElement("section");
      section.className = "feature-group";
      section.dataset.featureGroup = group.id;
      const head = document.createElement("div");
      head.className = "feature-group-heading";
      const text = document.createElement("div");
      const eyebrow = document.createElement("span");
      eyebrow.className = "feature-eyebrow";
      eyebrow.textContent = group.eyebrow;
      const title = document.createElement("h2");
      title.textContent = group.title;
      const description = document.createElement("p");
      description.textContent = group.description;
      text.append(eyebrow, title, description);
      const count = document.createElement("span");
      count.className = "feature-group-count";
      count.textContent = `${schema.controls.filter(control => control.groupId === group.id).length} controls`;
      head.append(text, count);
      const grid = document.createElement("div");
      grid.className = "feature-control-grid";
      for (const control of schema.controls.filter(item => item.groupId === group.id)) {
        const card = createFeatureControl(control);
        card.dataset.searchText = normalizeSearch(`${control.label} ${control.description} ${control.groupId} ${group.title} ${control.unit || ""} ${(control.options || []).map(option => option[1]).join(" ")} ${control.key.replace(/([A-Z])/g, " $1")}`);
        grid.append(card);
      }
      section.append(head, grid);
      host.append(section);
    }
  }
  buildFeatureControls("featureControlGroups", schema.groups.filter(group => group.id !== "appearanceColors").map(group => group.id));
  buildFeatureControls("appearanceColorGroups", ["appearanceColors"]);

  function captureConfig() {
    const pageStates = {};
    for (const page of pages) {
      pageStates[page.dataset.page] = {
        switches: [...page.querySelectorAll('.switch input[type="checkbox"]')].map(input => input.checked),
        selects: [...page.querySelectorAll("select.select-control")].map(select => select.value),
        choices: [...page.querySelectorAll(".choice-pills")].map(group => [...group.querySelectorAll("button")].findIndex(button => button.classList.contains("chosen"))),
        texts: [...page.querySelectorAll("input.text-control")].map(input => input.value.slice(0, 500))
      };
    }
    const site = { ...schema.defaults };
    const selectedDensity = root.querySelector(".density-card.selected")?.dataset.density;
    if (["comfortable", "compact", "spacious"].includes(selectedDensity)) site.density = selectedDensity;
    for (const element of root.querySelectorAll("[data-pref]")) {
      const key = element.dataset.pref;
      if (!Object.hasOwn(schema.defaults, key)) continue;
      if (element.matches(".choice-pills")) site[key] = element.querySelector("button.chosen")?.dataset.value || schema.defaults[key];
      else if (element.matches('input[type="checkbox"]')) site[key] = element.checked;
      else if (element.matches("select, input")) site[key] = element.type === "range" ? Number(element.value) : element.value;
    }
    return {
      version: 4,
      density: site.density,
      pages: pageStates,
      site
    };
  }
  function validConfig(config) {
    return !!config && [1, 2, 3, 4].includes(config.version) &&
      ["comfortable", "compact", "spacious"].includes(config.density) && config.pages && typeof config.pages === "object" && !Array.isArray(config.pages);
  }
  function updateFeatureOutputs() {
    for (const control of schema.controls) {
      const input = root.querySelector(`[data-pref="${control.key}"]`);
      const output = root.querySelector(`[data-feature-output="${control.key}"]`);
      if (!input || !output) continue;
      const value = input.type === "checkbox" ? input.checked : input.type === "range" ? Number(input.value) : input.value;
      if (input.type === "range") input.style.setProperty("--fill", `${((Number(input.value) - Number(input.min)) / Math.max(1, Number(input.max) - Number(input.min))) * 100}%`);
      if (document.activeElement === output) continue;
      output.value = control.type === "color" ? String(value).toUpperCase() : String(value);
    }
  }
  function applyConfig(config) {
    if (!validConfig(config)) return false;
    // Restore old positional editor fields first. Stable preference keys below are canonical.
    for (const page of pages) {
      const state = config.pages?.[page.dataset.page];
      if (!state) continue;
      const switches = [...page.querySelectorAll('.switch input[type="checkbox"]')];
      (state.switches || []).forEach((value, index) => { if (switches[index]) switches[index].checked = Boolean(value); });
      const selects = [...page.querySelectorAll("select.select-control")];
      (state.selects || []).forEach((value, index) => { if (selects[index] && [...selects[index].options].some(option => option.value === value)) selects[index].value = value; });
      const groups = [...page.querySelectorAll(".choice-pills")];
      (state.choices || []).forEach((selectedIndex, index) => groups[index]?.querySelectorAll("button").forEach((button, buttonIndex) => button.classList.toggle("chosen", buttonIndex === selectedIndex)));
      const textInputs = [...page.querySelectorAll("input.text-control")];
      (state.texts || []).forEach((value, index) => { if (textInputs[index] && typeof value === "string") textInputs[index].value = value; });
    }

    const site = { ...schema.defaults, ...(config.site && typeof config.site === "object" ? config.site : {}) };
    const density = ["comfortable", "compact", "spacious"].includes(config.density) ? config.density
      : ["comfortable", "compact", "spacious"].includes(site.density) ? site.density : "comfortable";
    selectOne(".density-card", "data-density", density);
    for (const element of root.querySelectorAll("[data-pref]")) {
      const key = element.dataset.pref;
      if (!Object.hasOwn(schema.defaults, key)) continue;
      /* Validate every value, base controls included. An invalid or stale
         value falls back to the schema default — it must never leave the
         current (possibly unsaved) edit in place or poison later saves. */
      let value = site[key];
      const control = controlByKey.get(key);
      if (control) { if (!schema.validateValue(control, value)) value = control.defaultValue; }
      else if (schema.baseEnums[key]) { if (!schema.baseEnums[key].includes(value)) value = schema.defaults[key]; }
      else if (schema.baseBooleans.includes(key)) { if (typeof value !== "boolean") value = schema.defaults[key]; }
      else if (schema.baseColors.includes(key)) { if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) value = schema.defaults[key]; }
      else if (key === "siteName") { if (typeof value !== "string" || !value.trim()) value = schema.defaults[key]; }
      if (element.matches(".choice-pills")) element.querySelectorAll("button").forEach(button => {
        const selected = button.dataset.value === value;
        button.classList.toggle("chosen", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      else if (element.matches('input[type="checkbox"]')) element.checked = Boolean(value);
      else if (element.matches("select, input")) {
        if (element.type === "range") element.value = String(value);
        else element.value = value;
      }
    }
    updatePreferenceDisplays();
    updateFeatureOutputs();
    return true;
  }
  function setFooter(message) { if (footerMessage) footerMessage.textContent = message; }
  function markChanged(message = "Live preview updated · Save to keep it") {
    const site = captureConfig().site;
    const dirty = !savedConfig || Object.keys(schema.defaults).some(key => !Object.is(site[key], savedConfig.site?.[key]));
    window.__drmSiteDirty = dirty;
    setFooter(dirty ? message : "No unsaved changes");
    const dot = root.querySelector(".unsaved-dot");
    if (dot) dot.style.opacity = dirty ? "1" : "0.25";
    previewSitePreferences(site, "drm-ui-customization-preview");
  }
  function previewSitePreferences(preferences, type) {
    try { window.parent.postMessage({ type, preferences }, window.location.origin); } catch (_) {}
  }
  function updateModifiedStates() {
    queueMicrotask(() => window.__drmRefreshModifiedChip?.());
    for (const { card, input, reset, control } of featureRefs.values()) {
      const value = input.type === "checkbox" ? input.checked : input.type === "range" ? Number(input.value) : input.value;
      const modified = control.type === "color"
        ? String(value).toLowerCase() !== String(control.defaultValue).toLowerCase()
        : !Object.is(value, control.defaultValue);
      card.classList.toggle("is-modified", modified);
      reset.disabled = !modified;
    }
    /* Base rows get the same modified marker as feature cards. */
    root.querySelectorAll("[data-pref]").forEach(element => {
      if (element.closest(".feature-control-card")) return;
      const key = element.dataset.pref;
      if (!(key in schema.defaults)) return;
      let value;
      if (element.classList.contains("choice-pills")) value = element.querySelector("button.chosen")?.dataset.value;
      else if (element.type === "checkbox") value = element.checked;
      else value = element.value;
      const modified = typeof schema.defaults[key] === "string" && schema.defaults[key].startsWith("#")
        ? String(value).toLowerCase() !== schema.defaults[key].toLowerCase()
        : !Object.is(value, schema.defaults[key]);
      element.closest(".setting-row,.form-line")?.classList.toggle("is-modified", modified);
    });
    const densityRow = root.querySelector(".density-options")?.closest(".setting-row");
    if (densityRow) densityRow.classList.toggle("is-modified", root.querySelector(".density-card.selected")?.dataset.density !== schema.defaults.density);
  }
  function updatePreferenceDisplays() {
    root.querySelectorAll('input[type="color"][data-pref]').forEach(input => {
      const line = input.closest(".color-control");
      const output = line?.querySelector(".hex-edit");
      const dot = line?.querySelector(".color-dot");
      if (output && document.activeElement !== output) output.value = input.value.toUpperCase();
      if (dot) dot.style.backgroundColor = input.value;
    });
    const prefs = captureConfig().site;
    root.querySelectorAll("[data-token-swatch]").forEach(node => {
      const key = node.dataset.tokenSwatch;
      const colors = { surface: prefs.raisedSurface || "#20232b", border: prefs.subtleBorder || "#343741", accent: prefs.accentColor, gradient: prefs.brandAccent, text: prefs.secondaryText || "#a5a7b0", warning: "#e7b44c" }; /* warning has no palette control; it stays fixed */
      if (key === "gradient") node.style.backgroundImage = `linear-gradient(135deg, ${prefs.accentColor}, ${prefs.brandAccent})`;
      else node.style.backgroundColor = colors[key] || "transparent";
      const value = root.querySelector(`[data-token-value="${key}"]`);
      if (value) value.textContent = key === "gradient" ? `${prefs.accentColor} → ${prefs.brandAccent}`.toUpperCase() : (colors[key] || "").toUpperCase();
    });
    const typeSample = root.querySelector(".type-sample");
    if (typeSample) {
      const families = { inter: "Inter, sans-serif", system: "system-ui, sans-serif", roboto: "Roboto, sans-serif", manrope: "Manrope, sans-serif" };
      const scale = { small: 0.9, default: 1, large: 1.125 }[prefs.textScale] || 1;
      const weight = { semibold: 650, medium: 500, bold: 800 }[prefs.headingWeight] || 650;
      const strong = typeSample.querySelector("strong"), para = typeSample.querySelector("p");
      if (strong) { strong.style.fontFamily = families[prefs.fontFamily] || ""; strong.style.fontSize = `${20 * scale}px`; strong.style.fontWeight = String(weight); }
      if (para) { para.style.fontFamily = families[prefs.fontFamily] || ""; para.style.fontSize = `${13 * scale}px`; }
    }
    const favicon = root.querySelector("[data-favicon-preview]");
    if (favicon) { favicon.textContent = (prefs.siteName || "D").trim().charAt(0).toUpperCase(); favicon.style.backgroundColor = prefs.brandAccent; }
    updateFeatureOutputs();
    updateModifiedStates();
  }
  function parseResponse(response) { return response.json().catch(() => ({})); }

  pages.forEach(page => { const heading = page.querySelector("h1"); if (heading) heading.setAttribute("tabindex", "-1"); });
  navButtons.forEach(button => button.addEventListener("click", () => showPage(button.dataset.section, { focusHeading: true })));
  root.querySelectorAll("[data-jump]").forEach(button => button.addEventListener("click", () => showPage(button.dataset.jump, { focusHeading: true })));
  root.querySelectorAll('.rail-button[data-section]').forEach(button => button.addEventListener("click", () => showPage(button.dataset.section, { focusHeading: true })));
  root.querySelectorAll(".density-card").forEach(card => card.addEventListener("click", () => {
    if (card.classList.contains("selected")) return;
    selectOne(".density-card", "data-density", card.dataset.density);
    markChanged();
    notify(`${card.dataset.density[0].toUpperCase() + card.dataset.density.slice(1)} density selected`);
  }));
  root.querySelectorAll(".choice-pills").forEach(group => group.querySelectorAll("button").forEach(button => button.addEventListener("click", () => {
    group.querySelectorAll("button").forEach(item => { item.classList.toggle("chosen", item === button); item.setAttribute("aria-pressed", String(item === button)); });
    updatePreferenceDisplays();
    markChanged();
  })));
  root.querySelectorAll('[data-pref]:not(.choice-pills)').forEach(input => {
    const eventName = input.type === "checkbox" || input.tagName === "SELECT" ? "change" : "input";
    input.addEventListener(eventName, () => {
      /* Dark-only site: a light canvas is corrected here, visibly, instead
         of being silently overridden at save time. */
      if (input.dataset.pref === "siteCanvas") {
        const m = /^#([0-9a-f]{6})$/i.exec(input.value || "");
        if (m) { const n = parseInt(m[1], 16), lum = 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
          if (lum > 90) { input.value = "#0D0D0D"; notify("Website canvas stays dark on this site", "error"); } }
      }
      if (input.dataset.pref === "titleLineClamp" || input.dataset.pref === "cardTitleLines") {
        const other = root.querySelector(`[data-pref="${input.dataset.pref === "titleLineClamp" ? "cardTitleLines" : "titleLineClamp"}"]`);
        if (other && other.value !== input.value) other.value = input.value;
      }
      if (input.dataset.pref === "cardRadius") {
        const shape = { "0": "square", "12": "rounded", "24": "pill" }[input.value];
        root.querySelectorAll('[data-pref="posterShape"] button').forEach(button => {
          const selected = button.dataset.value === shape;
          button.classList.toggle("chosen", selected);
          button.setAttribute("aria-pressed", String(selected));
        });
      }
      updatePreferenceDisplays(); markChanged();
    });
  });
  root.querySelectorAll('[data-pref="posterShape"] button').forEach(button => button.addEventListener("click", () => {
    const radius = root.querySelector('[data-pref="cardRadius"]');
    const target = { square: "0", rounded: "12", pill: "24" }[button.dataset.value];
    if (radius && target && radius.value !== target) { radius.value = target; radius.dispatchEvent(new Event("input", { bubbles: true })); }
  }));
  root.querySelectorAll("[data-reset-pref]").forEach(button => button.addEventListener("click", () => {
    const control = schema.controls.find(item => item.key === button.dataset.resetPref);
    const input = root.querySelector(`[data-pref="${button.dataset.resetPref}"]`);
    if (!control || !input) return;
    if (input.type === "checkbox") input.checked = control.defaultValue;
    else input.value = String(control.defaultValue);
    updatePreferenceDisplays();
    markChanged(`${control.label} reset to inherited site design`);
    input.focus();
  }));

  /* Base (non-schema) control rows are searchable too, not just the 170 cards. */
  const baseRows = [...root.querySelectorAll(".setting-row, .form-line, .studio-control")].map(row => ({
    row,
    page: row.closest(".settings-page")?.dataset.page,
    text: normalizeSearch(row.textContent)
  }));
  let preSearchPage = null;
  let preSearchScroll = 0;
  document.getElementById("settingsSearch").addEventListener("input", event => {
    const query = normalizeSearch(event.target.value.trim());
    const tokens = query.split(/\s+/).filter(Boolean);
    const matches = text => !tokens.length || tokens.every(token => text.includes(token));
    const allCards = [...root.querySelectorAll(".feature-control-card")];
    const matchedControls = query === "modified"
      ? allCards.filter(card => card.classList.contains("is-modified"))
      : allCards.filter(card => matches(card.dataset.searchText));
    const matchedAppearance = matchedControls.some(card => card.closest("[data-feature-group='appearanceColors']"));
    const matchedCore = matchedControls.some(card => !card.closest("[data-feature-group='appearanceColors']"));
    allCards.forEach(card => { card.hidden = !!query && !matchedControls.includes(card); });
    root.querySelectorAll(".feature-group").forEach(group => { group.hidden = !!query && !group.querySelector(".feature-control-card:not([hidden])"); if (query && !group.hidden) group.classList.remove("collapsed"); });
    root.querySelectorAll(".search-extra").forEach(el => { el.hidden = !!query; });
    const matchedBase = baseRows.filter(item => matches(item.text));
    baseRows.forEach(item => { item.row.hidden = !!query && !matches(item.text); });
    root.querySelectorAll(".form-card").forEach(card => {
      const lines = card.querySelectorAll(".form-line");
      if (lines.length) card.hidden = !!query && ![...lines].some(line => !line.hidden);
    });
    const appearancePanel = root.querySelector(".appearance-color-panel");
    if (appearancePanel) appearancePanel.hidden = !!query && !matchedAppearance;
    /* No empty shells: overview cards, Studio cards, tokens and the type
       sample follow the same filter as everything else. */
    let matchedShell = false;
    root.querySelectorAll(".overview-card").forEach(card => {
      const hit = matches(normalizeSearch(card.textContent));
      card.hidden = !!query && !hit;
      if (query && hit) matchedShell = true;
    });
    root.querySelectorAll(".studio-card").forEach(card => {
      const controls = card.querySelectorAll(".studio-control");
      if (controls.length) card.hidden = !!query && ![...controls].some(control => !control.hidden);
    });
    root.querySelectorAll(".token").forEach(token => {
      const hit = matches(normalizeSearch(token.textContent));
      token.hidden = !!query && !hit;
      if (query && hit) matchedShell = true;
    });
    root.querySelectorAll(".token-grid").forEach(grid => {
      grid.hidden = !!query && !grid.querySelector(".token:not([hidden])");
    });
    const typeSample = root.querySelector(".type-sample");
    if (typeSample) typeSample.hidden = !!query;
    const empty = document.getElementById("featureSearchEmpty");
    empty.hidden = !query || matchedControls.length > 0 || matchedBase.length > 0 || matchedShell;
    const pageMatch = query ? navButtons.find(button => normalizeSearch(button.dataset.label || button.textContent).includes(query)) : null;
    navButtons.forEach(button => {
      const matchingControlsPage = button.dataset.section === "controls" && matchedCore;
      const matchingAppearancePage = button.dataset.section === "appearance" && matchedAppearance;
      const matchingBasePage = matchedBase.some(item => item.page === button.dataset.section);
      button.hidden = !!query && !normalizeSearch(button.dataset.label || button.textContent).includes(query) && !matchingControlsPage && !matchingAppearancePage && !matchingBasePage;
    });
    root.querySelectorAll(".nav-group-label").forEach(label => {
      let next = label.nextElementSibling, visible = false;
      while (next && !next.classList.contains("nav-group-label")) {
        if (next.classList.contains("setting-link") && !next.hidden) visible = true;
        next = next.nextElementSibling;
      }
      label.hidden = !!query && !visible;
    });
    navButtons.forEach(button => {
      const badge = button.querySelector(".nav-badge");
      if (!badge) return;
      if (badge.dataset.original === undefined) badge.dataset.original = badge.textContent;
      if (!query) { badge.textContent = badge.dataset.original; return; }
      const count = button.dataset.section === "controls" ? matchedControls.filter(card => !card.closest("[data-feature-group='appearanceColors']")).length
        : button.dataset.section === "appearance" ? matchedControls.filter(card => card.closest("[data-feature-group='appearanceColors']")).length
        : matchedBase.filter(item => item.page === button.dataset.section).length;
      badge.textContent = count ? String(count) : badge.dataset.original;
    });
    let chip = document.getElementById("searchCount");
    if (!chip) {
      chip = document.createElement("span");
      chip.id = "searchCount"; chip.className = "search-count"; chip.hidden = true;
      root.querySelector(".header-right")?.prepend(chip);
    }
    const totalMatches = matchedControls.length + matchedBase.length;
    chip.hidden = !query;
    chip.textContent = query ? `${totalMatches} match${totalMatches === 1 ? "" : "es"}` : "";
    if (query) {
      if (preSearchPage === null) { preSearchPage = activePage; preSearchScroll = scrollBox.scrollTop; }
      scrollBox.scrollTop = 0;
      /* Search filters in place; nav badges show where matches live.
         No auto-jump: the user chooses the page. */
    } else if (preSearchPage !== null) {
      showPage(preSearchPage);
      requestAnimationFrame(() => { scrollBox.scrollTop = 0; });
      preSearchPage = null;
    }
  });

  /* Direct typing for every slider value and colour hex. Live-applies while
     typing when in range; commits clamped + step-snapped on Enter/blur;
     invalid text reverts. The slider stays the single source of truth, so
     preview, dirty state and modified markers behave exactly as dragging. */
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
  function hexTarget(edit) {
    if (edit.dataset.featureOutput) return root.querySelector(`[data-pref="${edit.dataset.featureOutput}"]`);
    return edit.closest(".color-control")?.querySelector('input[type="color"]');
  }
  root.addEventListener("input", event => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.classList.contains("number-edit") && target.dataset.featureOutput) {
      if (target.value.trim() !== "") applyTypedRange(root.querySelector(`[data-pref="${target.dataset.featureOutput}"]`), Number(target.value), false);
    } else if (target.classList.contains("hex-edit")) {
      const match = target.value.trim().match(/^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/i) || (() => { const short = target.value.trim().match(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i); return short ? [null, short[1]+short[1]+short[2]+short[2]+short[3]+short[3]] : null; })();
      const color = hexTarget(target);
      if (match && color && color.value.toLowerCase() !== `#${match[1].toLowerCase()}`) {
        color.value = `#${match[1].toLowerCase()}`;
        color.dispatchEvent(new Event("input", { bubbles: true }));
        color.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  });
  root.addEventListener("change", event => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.classList.contains("number-edit") && target.dataset.featureOutput) {
      const slider = root.querySelector(`[data-pref="${target.dataset.featureOutput}"]`);
      if (target.value.trim() === "" || target.validity.badInput) { if (slider) target.value = slider.value; }
      else if (!applyTypedRange(slider, Number(target.value), true) && slider) target.value = slider.value;
      else if (slider) target.value = slider.value;
    } else if (target.classList.contains("hex-edit")) {
      const color = hexTarget(target);
      const valid = /^#?[0-9a-f]{3}$/i.test(target.value.trim()) || /^#?[0-9a-f]{6}([0-9a-f]{2})?$/i.test(target.value.trim());
      if (!valid && target.value.trim() !== "") notify("That is not a valid hex colour", "error");
      if (color) target.value = color.value.toUpperCase();
    }
  });
  root.addEventListener("focusin", event => {
    const target = event.target;
    if (target instanceof HTMLInputElement && (target.classList.contains("number-edit") || target.classList.contains("hex-edit")))
      target.dataset.beforeEdit = target.value;
  });
  root.addEventListener("keydown", event => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (!target.classList.contains("number-edit") && !target.classList.contains("hex-edit")) return;
    if (event.key === "Enter") target.blur();
    if (event.key === "Escape" && target.dataset.beforeEdit !== undefined) {
      target.value = target.dataset.beforeEdit;
      target.dispatchEvent(new Event("input", { bubbles: true }));
      target.dispatchEvent(new Event("change", { bubbles: true }));
      target.blur();
    } else if (event.key === "Escape") {
      if (target.classList.contains("number-edit") && target.dataset.featureOutput) {
        const slider = root.querySelector(`[data-pref="${target.dataset.featureOutput}"]`);
        if (slider) target.value = slider.value;
      } else {
        const color = hexTarget(target);
        if (color) target.value = color.value.toUpperCase();
      }
      target.blur();
    }
  });
  const headerSearch = document.getElementById("settingsSearchHeader");
  const sidebarSearch = document.getElementById("settingsSearch");
  headerSearch?.addEventListener("input", () => {
    sidebarSearch.value = headerSearch.value;
    sidebarSearch.dispatchEvent(new Event("input", { bubbles: true }));
  });
  sidebarSearch?.addEventListener("input", () => { if (headerSearch) headerSearch.value = sidebarSearch.value; });
  document.getElementById("featureSearchClear")?.addEventListener("click", () => {
    const search = document.getElementById("settingsSearch");
    search.value = "";
    search.dispatchEvent(new Event("input", { bubbles: true }));
    search.focus();
  });
  root.querySelectorAll(".overview-card").forEach(card => card.addEventListener("click", event => {
    if (event.target.closest("button")) return;
    card.querySelector("[data-jump]")?.click();
  }));
  root.addEventListener("click", event => {
    const row = event.target instanceof Element ? event.target.closest(".setting-row, .form-line") : null;
    if (!row) return;
    const description = row.querySelector(".setting-description") || row.querySelector(":scope > div:first-child");
    if (!description || !description.contains(event.target)) return;
    const toggle = row.querySelector('.switch input[type="checkbox"]');
    if (toggle && !toggle.disabled) {
      toggle.checked = !toggle.checked;
      toggle.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  root.querySelectorAll(".token").forEach(token => token.addEventListener("click", () => {
    const value = token.querySelector("[data-token-value]")?.textContent;
    if (value && navigator.clipboard) navigator.clipboard.writeText(value).then(() => notify(`Copied ${value}`)).catch(() => {});
  }));
  const defaultConfig = captureConfig();
  function setBusy(value) {
    busy = value;
    root.classList.toggle("window-busy", value);
    pageScroll.inert = value;
    root.querySelectorAll(".settings-sidebar,.icon-rail,.main-header,.action-footer").forEach(el => { el.inert = value; });
  }
  let loadToken = 0;
  async function loadSavedConfig() {
    const token = ++loadToken;
    setBusy(true);
    saveButton.disabled = resetButton.disabled = cancelButton.disabled = closeButton.disabled = true;
    setFooter("Loading your saved control profile…");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(settingsEndpoint, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" }, signal: controller.signal });
      const data = await parseResponse(response);
      if (token !== loadToken) return;
      if (!response.ok) throw new Error(data.error || `Could not load settings (${response.status})`);
      if (data.config && !validConfig(data.config)) throw new Error("Saved settings are not in a supported format.");
      savedConfig = data.config ? JSON.parse(JSON.stringify(data.config)) : JSON.parse(JSON.stringify(defaultConfig));
      if (data.config) {
        if (!applyConfig(data.config)) throw new Error("Saved site controls contain an invalid value.");
        setFooter("Saved profile loaded · 196 preferences ready");
      } else setFooter("Live preview ready · Save to publish changes");
      loadOk = true;
      if (!closed) previewSitePreferences(captureConfig().site, "drm-ui-customization-preview");
    } catch (error) {
      if (token !== loadToken) return;
      savedConfig = null; /* nothing loaded: Cancel/Close must not "restore" defaults over committed prefs */
      loadOk = false; /* and Save/Reset stay disabled so defaults cannot overwrite the real profile */
      setFooter(`Could not load saved profile · ${String(error.message || "Please retry").slice(0, 90)} · Close and reopen to retry`);
      notify("Could not load your saved profile. Close and reopen to retry.", "error");
    } finally {
      clearTimeout(timeout);
      if (token !== loadToken) return;
      setBusy(false);
      cancelButton.disabled = closeButton.disabled = false;
      saveButton.disabled = resetButton.disabled = !loadOk;
    }
  }
  loadPromise = loadSavedConfig();
  /* The parent reuses this iframe across opens; resynchronise with the saved
     profile on every reopen so discarded edits never resurrect. */
  window.addEventListener("message", event => {
    if (event.origin !== window.location.origin || event.source !== window.parent) return;
    if (event.data?.type === "drm-ui-customization-request-close") { requestClose(); return; }
    if (event.data?.type !== "drm-ui-customization-opened" || saving) return;
    if (root.classList.contains("maximized")) requestAnimationFrame(() => window.__drmPostFullscreen?.());
    closed = false;
    const search = document.getElementById("settingsSearch");
    if (search.value) { search.value = ""; search.dispatchEvent(new Event("input", { bubbles: true })); }
    loadPromise = loadSavedConfig();
  });

  saveButton.addEventListener("click", async () => {
    await loadPromise;
    if (!loadOk) { notify("Saved profile did not load — close and reopen to retry before saving."); return; }
    if (saving) return;
    saving = true;
    const label = saveButton.innerHTML;
    /* Freeze the whole window during the PUT: editing, cancelling, resetting
       or closing mid-save desynchronised iframe, parent and server. */
    setBusy(true);
    saveButton.disabled = resetButton.disabled = cancelButton.disabled = closeButton.disabled = true;
    saveButton.setAttribute("aria-busy", "true");
    saveButton.classList.add("is-saving");
    setFooter("Saving your profile to the Owner account…");
    try {
      const config = captureConfig();
      if (!config.site.siteName.trim()) throw new Error("Website name cannot be empty.");
      const saveController = new AbortController();
      const saveTimeout = setTimeout(() => saveController.abort(), 15000);
      let response;
      try {
        response = await fetch(settingsEndpoint, {
        method: "PUT",
        signal: saveController.signal,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ config })
        });
      } finally { clearTimeout(saveTimeout); }
      const data = await parseResponse(response);
      if (!response.ok || data.ok !== true) throw new Error(data.error || `Could not save settings (${response.status})`);
      savedConfig = JSON.parse(JSON.stringify(config));
      previewSitePreferences(config.site, "drm-ui-customization-commit");
      setFooter("All site preferences saved and verified");
      notify("Design profile saved successfully.");
    } catch (error) {
      const message = String(error.message || "Please try again").slice(0, 140);
      setFooter(`Save failed · ${message}`);
      notify(`Could not save settings: ${message}`, "error");
    } finally {
      saving = false;
      setBusy(false);
      saveButton.innerHTML = label; saveButton.classList.remove("is-saving");
      saveButton.removeAttribute("aria-busy");
      cancelButton.disabled = closeButton.disabled = false;
      saveButton.disabled = resetButton.disabled = !loadOk;
    }
  });
  resetButton.addEventListener("click", () => {
    if (!loadOk) return;
    const search = document.getElementById("settingsSearch");
    if (search.value) { search.value = ""; search.dispatchEvent(new Event("input", { bubbles: true })); }
    applyConfig(defaultConfig);
    markChanged("Defaults restored in preview · Save to publish them");
    notify("All controls reset to inherited defaults in preview");
  });
  cancelButton.addEventListener("click", () => {
    if (savedConfig) {
      applyConfig(savedConfig);
      previewSitePreferences(savedConfig.site, "drm-ui-customization-revert");
      setFooter("Unsaved changes discarded");
      notify("Unsaved changes discarded");
    } else {
      /* Edits after a failed load still previewed on the parent, so Cancel
         must actually revert that preview, not just claim it is unchanged. */
      previewSitePreferences(null, "drm-ui-customization-revert");
      setFooter("No saved profile loaded · preview reverted");
      notify("Preview reverted to the saved site design");
    }
  });


  /* ---- 50 feature updates (2026-12-09): logical layer ---- */
  const sheen = document.createElement("div"); sheen.className = "sheen"; root.appendChild(sheen);
  setTimeout(() => sheen.remove(), 1600);
  root.querySelectorAll(".rail-button").forEach(button => { button.dataset.tip = button.title || ""; });
  const pageOrder = ["overview","appearance","branding","navigation","library","cards","player","typography","studio","advanced","controls"];
  document.addEventListener("keydown", event => {
    const typing = event.target.closest("input,select,textarea");
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); saveButton.click(); return; }
    if (typing) return;
    if (event.key === "/") { event.preventDefault(); const side = document.getElementById("settingsSearch"); const visible = side && side.offsetParent !== null; (visible ? side : document.getElementById("settingsSearchHeader"))?.focus(); }
    if (event.altKey && /^[0-9]$/.test(event.key)) {
      const page = pageOrder[event.key === "0" ? 10 : Number(event.key) - 1];
      if (page) { event.preventDefault(); showPage(page, { focusHeading: true }); }
    }
    if (event.key === "Escape") {
      const search = document.getElementById("settingsSearch");
      if (search.value) { search.value = ""; search.dispatchEvent(new Event("input", { bubbles: true })); }
      else requestClose();
    }
  });
  const modifiedChip = document.createElement("button");
  modifiedChip.className = "modified-chip"; modifiedChip.hidden = true;
  modifiedChip.title = "Show only modified controls";
  root.querySelector(".footer-actions")?.prepend(modifiedChip);
  function refreshModifiedChip() {
    const count = root.querySelectorAll(".feature-control-card.is-modified").length;
    modifiedChip.hidden = !count;
    modifiedChip.textContent = `${count} modified`;
    root.querySelectorAll(".feature-group").forEach(group => {
      const badge = group.querySelector(".feature-group-count");
      if (!badge) return;
      if (badge.dataset.base === undefined) badge.dataset.base = badge.textContent;
      const n = group.querySelectorAll(".feature-control-card.is-modified").length;
      badge.textContent = n ? `${badge.dataset.base} · ${n} modified` : badge.dataset.base;
    });
  }
  window.__drmRefreshModifiedChip = refreshModifiedChip;
  modifiedChip.addEventListener("click", () => {
    const search = document.getElementById("settingsSearch");
    search.value = "modified"; search.dispatchEvent(new Event("input", { bubbles: true }));
  });
  root.addEventListener("dblclick", event => {
    const slider = event.target.closest('input[type="range"][data-pref]');
    if (!slider) return;
    const control = controlByKey.get(slider.dataset.pref);
    if (!control) return;
    slider.value = String(control.defaultValue);
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    slider.dispatchEvent(new Event("change", { bubbles: true }));
    notify(`${control.label} reset to default`);
  });
  root.addEventListener("wheel", event => {
    const box = event.target.closest(".number-edit");
    if (!box || document.activeElement !== box) return;
    event.preventDefault();
    const slider = box.dataset.featureOutput ? root.querySelector(`[data-pref="${box.dataset.featureOutput}"]`) : null;
    if (!slider) return;
    const step = Number(slider.step || 1) * (event.deltaY < 0 ? 1 : -1);
    slider.value = String(Number(slider.value) + step);
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    box.value = slider.value;
  }, { passive: false });
  root.addEventListener("click", event => {
    const hex = event.target.closest(".hex-edit");
    if (hex) hex.select();
  });
  const progress = document.createElement("div"); progress.className = "scroll-progress";
  root.querySelector(".main-panel")?.appendChild(progress);
  const backTop = document.createElement("button");
  backTop.className = "back-to-top"; backTop.textContent = "↑"; backTop.title = "Back to top";
  backTop.addEventListener("click", () => scrollBox.scrollTo({ top: 0, behavior: "smooth" }));
  root.querySelector(".main-panel")?.appendChild(backTop);
  scrollBox.addEventListener("scroll", () => {
    const max = scrollBox.scrollHeight - scrollBox.clientHeight;
    progress.style.width = max > 0 ? `${(scrollBox.scrollTop / max) * 100}%` : "0";
    backTop.classList.toggle("visible", scrollBox.scrollTop > 420);
  }, { passive: true });
  root.querySelectorAll(".feature-group-heading").forEach(head => {
    head.title = "Click to collapse or expand";
    head.addEventListener("click", () => head.closest(".feature-group")?.classList.toggle("collapsed"));
  });
  let pinned; try { const parsed = JSON.parse(localStorage.getItem("drm-ui-pinned-controls") || "[]"); pinned = new Set(Array.isArray(parsed) ? parsed : []); } catch { pinned = new Set(); }
  for (const { card, control } of featureRefs.values()) {
    const pin = document.createElement("button");
    pin.className = "pin-button" + (pinned.has(control.key) ? " pinned" : "");
    pin.textContent = "★"; pin.title = "Pin this control";
    pin.setAttribute("aria-label", `Pin ${control.label}`);
    pin.addEventListener("click", event => {
      event.stopPropagation();
      if (pinned.has(control.key)) pinned.delete(control.key); else pinned.add(control.key);
      pin.classList.toggle("pinned", pinned.has(control.key));
      card.dataset.searchText = card.dataset.searchText.replace(/ pinned\b/g, "") + (pinned.has(control.key) ? " pinned" : "");
      localStorage.setItem("drm-ui-pinned-controls", JSON.stringify([...pinned]));
      notify(pinned.has(control.key) ? `${control.label} pinned · search "pinned"` : `${control.label} unpinned`);
    });
    card.appendChild(pin);
    if (pinned.has(control.key)) card.dataset.searchText += " pinned";
  }
  const recent = [];
  const overviewGrid = root.querySelector(".overview-grid");
  const recentBox = document.createElement("div");
  recentBox.className = "search-extra";
  recentBox.innerHTML = '<h2 style="margin:18px 0 8px">Recently changed</h2><div class="recent-list"><span class="recent-chip">Nothing yet this session</span></div>';
  overviewGrid?.after(recentBox);
  root.addEventListener("input", event => {
    const key = event.target.dataset?.pref;
    if (!key) return;
    const label = controlByKey.get(key)?.label || key;
    const existing = recent.indexOf(label);
    if (existing >= 0) recent.splice(existing, 1);
    recent.unshift(label);
    recentBox.querySelector(".recent-list").innerHTML = recent.slice(0, 8).map(item => `<button class="recent-chip">${item}</button>`).join("");
    recentBox.querySelectorAll(".recent-chip").forEach(chip => chip.addEventListener("click", () => {
      const search = document.getElementById("settingsSearch");
      search.value = chip.textContent; search.dispatchEvent(new Event("input", { bubbles: true }));
    }));
  });
  const advancedCard = root.querySelector('[data-page="advanced"] .form-card');
  if (advancedCard) {
    const tools = document.createElement("div");
    tools.className = "search-extra";
    tools.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:14px";
    tools.innerHTML = '<button class="studio-btn" id="exportPrefs">⇩ Export site preferences</button><button class="studio-btn" id="copySummary">⧉ Copy config summary</button><button class="studio-btn" id="randomAccent">✦ Surprise accent palette</button>';
    advancedCard.after(tools);
    tools.querySelector("#exportPrefs").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(captureConfig().site, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = "drm-premium-site-preferences.json"; a.click(); URL.revokeObjectURL(url);
      notify("Site preferences exported");
    });
    tools.querySelector("#copySummary").addEventListener("click", () => {
      const site = captureConfig().site;
      const changed = Object.keys(schema.defaults).filter(key => !Object.is(site[key], schema.defaults[key]));
      const text = `DRM Premium UI: ${changed.length} of 196 preferences differ from defaults${changed.length ? ": " + changed.slice(0, 20).join(", ") : ""}`;
      if (!navigator.clipboard) notify(text); else navigator.clipboard.writeText(text).then(() => notify("Config summary copied")).catch(() => notify(text));
    });
    tools.querySelector("#randomAccent").addEventListener("click", () => {
      const palettes = [["#FF2E4D","#FF7A3D"],["#7C3AED","#EC4899"],["#0EA5E9","#22D3EE"],["#F59E0B","#EF4444"],["#10B981","#84CC16"],["#E11D48","#F59E0B"]];
      const pick = palettes[Math.floor(Math.random() * palettes.length)];
      for (const [key, value] of [["accentColor", pick[0]], ["brandAccent", pick[1]]]) {
        const input = root.querySelector(`[data-pref="${key}"]`);
        if (input) { input.value = value; input.dispatchEvent(new Event("input", { bubbles: true })); }
      }
      notify(`Accent palette ${pick[0]} → ${pick[1]} · Save to keep it`);
    });
  }

  /* Full screen toggle (2026-12-09, Maria's spec): the window becomes
     part of the website page and the main scrollbar scrolls everything
     together. Remembered across opens; Esc or the icon exits. */
  const fullscreenButton = document.getElementById("fullscreenToggle");
  let lastPostedHeight = 0;
  function postFullscreen() {
    const on = root.classList.contains("maximized");
    const height = on ? Math.ceil(Math.max(root.offsetHeight, root.getBoundingClientRect().height)) : 0;
    if (on && Math.abs(height - lastPostedHeight) <= 1) return;
    lastPostedHeight = on ? height : 0;
    window.parent?.postMessage({ type: "drm-ui-fullscreen", on, height }, window.location.origin);
  }
  window.__drmPostFullscreen = postFullscreen;
  function syncFullscreenIcon() {
    const active = root.classList.contains("maximized");
    fullscreenButton.querySelector(".fs-expand").style.display = active ? "none" : "";
    fullscreenButton.querySelector(".fs-shrink").style.display = active ? "" : "none";
    fullscreenButton.title = active ? "Exit full screen" : "Full screen";
    fullscreenButton.setAttribute("aria-label", fullscreenButton.title);
  }
  function setMaximized(on) {
    root.classList.toggle("maximized", on);
    localStorage.setItem("drm-ui-fullscreen", on ? "1" : "0");
    syncFullscreenIcon();
    requestAnimationFrame(postFullscreen);
    setTimeout(postFullscreen, 420);
    setTimeout(postFullscreen, 1200);
    window.dispatchEvent(new Event("resize"));
  }
  fullscreenButton.addEventListener("click", () => {
    sessionStorage.setItem("drm-ui-active-page", activePage);
    setMaximized(!root.classList.contains("maximized"));
  });
  document.addEventListener("wheel", event => {
    if (!root.classList.contains("maximized")) return;
    window.parent?.postMessage({ type: "drm-ui-fullscreen-wheel", deltaY: event.deltaY }, window.location.origin);
  }, { passive: true });
  const restoredPage = sessionStorage.getItem("drm-ui-active-page");
  if (restoredPage && restoredPage !== activePage) showPage(restoredPage);
  root.addEventListener("click", event => {
    if (!root.classList.contains("maximized")) return;
    if (event.target.closest("[data-page-link],.rail-button,.overview-card button,.back-to-top")) {
      window.parent?.postMessage({ type: "drm-ui-fullscreen-scroll-top" }, window.location.origin);
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && root.classList.contains("maximized") && !event.target.closest("input,select,textarea")) {
      event.stopPropagation();
      setMaximized(false);
    }
  }, true);
  const fullscreenObserver = new ResizeObserver(() => { if (root.classList.contains("maximized")) postFullscreen(); });
  fullscreenObserver.observe(document.documentElement);
  fullscreenObserver.observe(root);
  if (pageScroll) fullscreenObserver.observe(pageScroll);
  if (localStorage.getItem("drm-ui-fullscreen") === "1") setMaximized(true);

  /* Command Palette layout: Alt hints on nav rows + search placeholder */
  const hintOrder = ["overview","appearance","branding","navigation","library","cards","player","typography","studio","advanced","controls"];
  root.querySelectorAll(".setting-link").forEach(link => {
    const index = hintOrder.indexOf(link.dataset.pageLink);
    if (index >= 0 && index < 9) link.dataset.hint = `Alt+${index + 1}`;
    else if (link.dataset.pageLink === "controls") link.dataset.hint = "Alt+0";
    else link.dataset.hint = "";
  });
  const paletteSearch = document.getElementById("settingsSearch");
  if (paletteSearch) paletteSearch.placeholder = "Type a page or control name…";
  refreshModifiedChip();
  root.querySelectorAll(".choice-pills button").forEach(button => button.setAttribute("aria-pressed", String(button.classList.contains("chosen"))));
  updatePreferenceDisplays();
  showPage(activePage);
})();
