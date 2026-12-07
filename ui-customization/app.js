(() => {
  "use strict";
  const root = document.getElementById("drmSettings");
  if (!root) return;
  const schema = window.DRMUIPreferenceSchema;
  if (!schema || schema.controls.length !== 170) {
    const toast = document.getElementById("toast");
    if (toast) { toast.textContent = "Customizer controls could not load. Refresh and retry."; toast.classList.add("show"); }
    return;
  }

  const navButtons = [...root.querySelectorAll(".setting-link")];
  const pages = [...root.querySelectorAll(".settings-page")];
  const breadcrumb = document.getElementById("breadcrumbCurrent");
  const toast = document.getElementById("toast");
  const footerMessage = document.getElementById("footerMessage");
  const pageScroll = document.getElementById("pageScroll");
  const saveButton = document.getElementById("saveButton");
  const resetButton = document.getElementById("resetButton");
  const cancelButton = document.getElementById("cancelButton");
  const closeButton = document.getElementById("closeSettings");
  const windowThemeToggle = document.getElementById("windowThemeToggle");
  const settingsEndpoint = "/api/admin/ui-customization";
  const windowThemeKey = "drm-premium-customizer-window-theme-v2";
  let activePage = "appearance";
  let toastTimer;
  let savedConfig = null;
  let loadPromise;
  let windowThemeChoice = "dark";

  try {
    const storedTheme = localStorage.getItem(windowThemeKey);
    if (["system", "dark", "light"].includes(storedTheme)) windowThemeChoice = storedTheme;
  } catch (_) {}

  function notify(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }
  function effectiveWindowTheme(choice = windowThemeChoice) {
    return choice === "system" ? (window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark") : choice;
  }
  function setWindowTheme(choice, persist = true) {
    if (!["system", "dark", "light"].includes(choice)) return;
    windowThemeChoice = choice;
    const effective = effectiveWindowTheme(choice);
    root.dataset.windowTheme = effective;
    document.body.dataset.windowTheme = effective;
    root.style.colorScheme = effective;
    root.querySelectorAll(".window-theme-card").forEach(card => {
      const selected = card.dataset.windowTheme === choice;
      card.classList.toggle("selected", selected);
      card.setAttribute("aria-pressed", String(selected));
    });
    const label = windowThemeToggle?.querySelector(".window-theme-label");
    if (label) label.textContent = choice === "system" ? `System · ${effective}` : choice[0].toUpperCase() + choice.slice(1);
    if (windowThemeToggle) windowThemeToggle.setAttribute("aria-label", `Customizer window theme: ${choice}. Activate to switch between dark and light.`);
    if (persist) { try { localStorage.setItem(windowThemeKey, choice); } catch (_) {} }
  }
  function showPage(id) {
    const page = pages.find(item => item.dataset.page === id);
    if (!page) return;
    activePage = id;
    pages.forEach(item => item.classList.toggle("active", item === page));
    navButtons.forEach(button => {
      const selected = button.dataset.section === id;
      button.classList.toggle("active", selected);
      if (selected) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
    });
    breadcrumb.textContent = navButtons.find(button => button.dataset.section === id)?.textContent.trim() || "Settings";
    pageScroll.scrollTop = 0;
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
      const output = document.createElement("output");
      output.className = "feature-color-value";
      output.dataset.featureOutput = control.key;
      output.textContent = control.defaultValue.toUpperCase();
      field.append(input, output);
    } else if (control.type === "range") {
      input = document.createElement("input");
      input.type = "range";
      input.min = String(control.min);
      input.max = String(control.max);
      input.step = String(control.step);
      input.value = String(control.defaultValue);
      input.className = "feature-range-input";
      const output = document.createElement("output");
      output.className = "feature-range-value";
      output.dataset.featureOutput = control.key;
      output.textContent = `${control.defaultValue}${control.unit === "milli-em" ? "" : control.unit || ""}`;
      field.append(input, output);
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
      for (const control of schema.controls.filter(item => item.groupId === group.id)) grid.append(createFeatureControl(control));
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
    for (const element of root.querySelectorAll("[data-pref]")) {
      const key = element.dataset.pref;
      if (!Object.hasOwn(schema.defaults, key)) continue;
      if (element.matches(".choice-pills")) site[key] = element.querySelector("button.chosen")?.dataset.value || schema.defaults[key];
      else if (element.matches('input[type="checkbox"]')) site[key] = element.checked;
      else if (element.matches("select, input")) site[key] = element.type === "range" ? Number(element.value) : element.value;
    }
    return {
      version: 3,
      theme: windowThemeChoice,
      density: site.density,
      pages: pageStates,
      site
    };
  }
  function validConfig(config) {
    return !!config && [1, 2, 3].includes(config.version) && ["system", "dark", "light"].includes(config.theme) &&
      ["comfortable", "compact", "spacious"].includes(config.density) && config.pages && typeof config.pages === "object" && !Array.isArray(config.pages);
  }
  function updateFeatureOutputs() {
    for (const control of schema.controls) {
      const input = root.querySelector(`[data-pref="${control.key}"]`);
      const output = root.querySelector(`[data-feature-output="${control.key}"]`);
      if (!input || !output) continue;
      const value = input.type === "checkbox" ? input.checked : input.type === "range" ? Number(input.value) : input.value;
      if (control.type === "color") output.textContent = String(value).toUpperCase();
      else if (control.type === "range") output.textContent = `${value}${control.unit === "milli-em" ? "" : control.unit || ""}`;
    }
  }
  function applyConfig(config) {
    if (!validConfig(config)) return false;
    setWindowTheme(config.theme || "dark");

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
    selectOne(".density-card", "data-density", site.density || config.density || "comfortable");
    for (const element of root.querySelectorAll("[data-pref]")) {
      const key = element.dataset.pref;
      if (!Object.hasOwn(schema.defaults, key)) continue;
      const value = site[key];
      if (value === undefined) continue;
      if (element.matches(".choice-pills")) element.querySelectorAll("button").forEach(button => {
        const selected = button.dataset.value === value;
        button.classList.toggle("chosen", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      else if (element.matches('input[type="checkbox"]')) element.checked = Boolean(value);
      else if (element.matches("select, input")) {
        const safe = schema.controls.find(control => control.key === key);
        if (safe && !schema.validateValue(safe, value)) return false;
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
    setFooter(message);
    previewSitePreferences(captureConfig().site, "drm-ui-customization-preview");
  }
  function previewSitePreferences(preferences, type) {
    try { window.parent.postMessage({ type, preferences }, window.location.origin); } catch (_) {}
  }
  function updatePreferenceDisplays() {
    root.querySelectorAll('input[type="color"][data-pref]').forEach(input => {
      const line = input.closest(".color-control");
      const output = line?.querySelector("output");
      const dot = line?.querySelector(".color-dot");
      if (output) output.textContent = input.value.toUpperCase();
      if (dot) dot.style.backgroundColor = input.value;
    });
    const prefs = captureConfig().site;
    root.querySelectorAll("[data-token-swatch]").forEach(node => {
      const key = node.dataset.tokenSwatch;
      const colors = { surface: root.dataset.windowTheme === "light" ? "#ffffff" : "#20232b", border: root.dataset.windowTheme === "light" ? "#d8dce4" : "#343741", accent: prefs.accentColor, gradient: prefs.brandAccent, text: root.dataset.windowTheme === "light" ? "#4b5060" : "#a5a7b0", warning: "#e7b44c" };
      node.style.backgroundColor = colors[key] || "transparent";
      const value = root.querySelector(`[data-token-value="${key}"]`);
      if (value) value.textContent = (colors[key] || "").toUpperCase();
    });
    const favicon = root.querySelector("[data-favicon-preview]");
    if (favicon) { favicon.textContent = (prefs.siteName || "D").trim().charAt(0).toUpperCase(); favicon.style.backgroundColor = prefs.brandAccent; }
    updateFeatureOutputs();
  }
  function parseResponse(response) { return response.json().catch(() => ({})); }

  navButtons.forEach(button => button.addEventListener("click", () => showPage(button.dataset.section)));
  root.querySelectorAll("[data-jump]").forEach(button => button.addEventListener("click", () => showPage(button.dataset.jump)));
  root.querySelectorAll('.rail-button[data-section]').forEach(button => button.addEventListener("click", () => showPage(button.dataset.section)));
  root.querySelectorAll(".window-theme-card").forEach(card => card.addEventListener("click", () => {
    setWindowTheme(card.dataset.windowTheme);
    updatePreferenceDisplays();
  }));
  windowThemeToggle?.addEventListener("click", () => setWindowTheme(root.dataset.windowTheme === "light" ? "dark" : "light"));
  window.matchMedia?.("(prefers-color-scheme: light)").addEventListener?.("change", () => {
    if (windowThemeChoice === "system") setWindowTheme("system", false);
  });
  root.querySelectorAll(".theme-card").forEach(card => card.addEventListener("click", () => {
    if (!card.matches(".window-theme-card")) return;
  }));
  root.querySelectorAll(".density-card").forEach(card => card.addEventListener("click", () => {
    selectOne(".density-card", "data-density", card.dataset.density);
    markChanged();
    notify(`${card.dataset.density[0].toUpperCase() + card.dataset.density.slice(1)} layout selected`);
  }));
  root.querySelectorAll(".choice-pills").forEach(group => group.querySelectorAll("button").forEach(button => button.addEventListener("click", () => {
    group.querySelectorAll("button").forEach(item => { item.classList.toggle("chosen", item === button); item.setAttribute("aria-pressed", String(item === button)); });
    updatePreferenceDisplays();
    markChanged();
  })));
  root.querySelectorAll('[data-pref]:not(.choice-pills)').forEach(input => {
    const eventName = input.type === "checkbox" || input.tagName === "SELECT" ? "change" : "input";
    input.addEventListener(eventName, () => { updatePreferenceDisplays(); markChanged(); });
  });
  root.querySelectorAll("[data-reset-pref]").forEach(button => button.addEventListener("click", () => {
    const control = schema.controls.find(item => item.key === button.dataset.resetPref);
    const input = root.querySelector(`[data-pref="${button.dataset.resetPref}"]`);
    if (!control || !input) return;
    if (input.type === "checkbox") input.checked = control.defaultValue;
    else input.value = String(control.defaultValue);
    updatePreferenceDisplays();
    markChanged(`${control.label} reset to inherited site design`);
  }));

  document.getElementById("settingsSearch").addEventListener("input", event => {
    const query = event.target.value.toLowerCase().trim();
    const allCards = [...root.querySelectorAll(".feature-control-card")];
    const matchedControls = allCards.filter(card => !query || card.dataset.searchText.includes(query));
    const matchedAppearance = matchedControls.some(card => card.closest("[data-feature-group='appearanceColors']"));
    const matchedCore = matchedControls.some(card => !card.closest("[data-feature-group='appearanceColors']"));
    allCards.forEach(card => { card.hidden = !!query && !card.dataset.searchText.includes(query); });
    root.querySelectorAll(".feature-group").forEach(group => { group.hidden = !!query && !group.querySelector(".feature-control-card:not([hidden])"); });
    const empty = document.getElementById("featureSearchEmpty");
    empty.hidden = !query || matchedControls.length > 0;
    navButtons.forEach(button => {
      const matchingControlsPage = button.dataset.section === "controls" && matchedCore;
      const matchingAppearancePage = button.dataset.section === "appearance" && matchedAppearance;
      button.hidden = !!query && !button.textContent.toLowerCase().includes(query) && !matchingControlsPage && !matchingAppearancePage;
    });
    root.querySelectorAll(".nav-group-label").forEach(label => {
      let next = label.nextElementSibling, visible = false;
      while (next && !next.classList.contains("nav-group-label")) {
        if (next.classList.contains("setting-link") && !next.hidden) visible = true;
        next = next.nextElementSibling;
      }
      label.hidden = !!query && !visible;
    });
    if (query && matchedControls.length) showPage(matchedCore ? "controls" : "appearance");
  });

  const defaultConfig = captureConfig();
  async function loadSavedConfig() {
    pageScroll.inert = true;
    saveButton.disabled = resetButton.disabled = cancelButton.disabled = closeButton.disabled = true;
    setFooter("Loading your saved control profile…");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(settingsEndpoint, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" }, signal: controller.signal });
      const data = await parseResponse(response);
      if (!response.ok) throw new Error(data.error || `Could not load settings (${response.status})`);
      if (data.config && !validConfig(data.config)) throw new Error("Saved settings are not in a supported format.");
      savedConfig = data.config ? JSON.parse(JSON.stringify(data.config)) : JSON.parse(JSON.stringify(defaultConfig));
      if (data.config) {
        if (!applyConfig(data.config)) throw new Error("Saved site controls contain an invalid value.");
        setFooter("Saved profile loaded · 170 website controls ready");
      } else setFooter("Live preview ready · Save to publish changes");
      previewSitePreferences(captureConfig().site, "drm-ui-customization-preview");
    } catch (error) {
      savedConfig = JSON.parse(JSON.stringify(defaultConfig));
      previewSitePreferences(defaultConfig.site, "drm-ui-customization-preview");
      setFooter(`Could not load saved profile · ${String(error.message || "Please retry").slice(0, 90)}`);
    } finally {
      clearTimeout(timeout);
      pageScroll.inert = false;
      saveButton.disabled = resetButton.disabled = cancelButton.disabled = closeButton.disabled = false;
    }
  }
  loadPromise = loadSavedConfig();

  saveButton.addEventListener("click", async () => {
    await loadPromise;
    const label = saveButton.textContent;
    saveButton.disabled = true;
    saveButton.setAttribute("aria-busy", "true");
    saveButton.textContent = "Saving…";
    setFooter("Saving your 170-control profile to the Owner account…");
    try {
      const config = captureConfig();
      if (!config.site.siteName.trim()) throw new Error("Website name cannot be empty.");
      const response = await fetch(settingsEndpoint, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ config })
      });
      const data = await parseResponse(response);
      if (!response.ok || data.ok !== true) throw new Error(data.error || `Could not save settings (${response.status})`);
      savedConfig = JSON.parse(JSON.stringify(config));
      previewSitePreferences(config.site, "drm-ui-customization-commit");
      setFooter("All site preferences saved and verified");
      notify("Design profile saved successfully.");
    } catch (error) {
      const message = String(error.message || "Please try again").slice(0, 140);
      setFooter(`Save failed · ${message}`);
      notify(`Could not save settings: ${message}`);
    } finally {
      saveButton.textContent = label;
      saveButton.removeAttribute("aria-busy");
      saveButton.disabled = false;
    }
  });
  resetButton.addEventListener("click", () => {
    applyConfig(defaultConfig);
    markChanged("Defaults restored in preview · Save to publish them");
    notify("All controls reset to inherited defaults in preview");
  });
  cancelButton.addEventListener("click", () => {
    applyConfig(savedConfig || defaultConfig);
    previewSitePreferences((savedConfig || defaultConfig).site || defaultConfig.site, "drm-ui-customization-revert");
    setFooter(savedConfig ? "Unsaved changes discarded" : "Live preview ready · Save to publish changes");
    notify("Unsaved changes discarded");
  });
  closeButton.addEventListener("click", () => {
    applyConfig(savedConfig || defaultConfig);
    previewSitePreferences((savedConfig || defaultConfig).site || defaultConfig.site, "drm-ui-customization-revert");
    window.parent.postMessage({ type: "drm-ui-customization-close" }, window.location.origin);
  });

  root.querySelectorAll(".choice-pills button").forEach(button => button.setAttribute("aria-pressed", String(button.classList.contains("chosen"))));
  setWindowTheme(windowThemeChoice, false);
  updatePreferenceDisplays();
  showPage(activePage);
})();
