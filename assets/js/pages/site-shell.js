/* Shared navigation and account shell for every DRM Premium page. */
(() => {
  "use strict";

  const q = (selector, root = document) => root.querySelector(selector);
  const header = () => q("header");
  const menuIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6h17M3.5 12h17M3.5 18h17"/></svg>';

  const UI_SCHEMA = globalThis.DRMUIPreferenceSchema;
  if (!UI_SCHEMA || UI_SCHEMA.controls.length !== 170) return;
  const UI_DEFAULTS = UI_SCHEMA.defaults;
  let committedUIPreferences = {...UI_DEFAULTS};
  /* Once the owner previews/commits/restores via the Customizer, the slow
     initial profile fetch must not overwrite that newer state (2026-12-08). */
  let uiCustomizerInteracted = false;
  let playerHideTimer = 0;
  let uiTextScaleObserver = null;
  let uiTextScaleTargetsReady = false;
  function preparePublicTextTargets() {
    if (!document.body) return;
    const mark = element => {
      if (!(element instanceof Element) || element.closest("svg,script,style,noscript") || element.hasAttribute("data-drm-ui-scale-target") || element.matches('input[type="range"],input[type="checkbox"],input[type="radio"],input[type="color"]')) return;
      const directText = [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim());
      const formText = element.matches('input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="color"]),textarea,select');
      if (!directText && !formText) return;
      const computed = getComputedStyle(element), size = parseFloat(computed.fontSize), line = parseFloat(computed.lineHeight);
      const parentTarget = element.parentElement?.closest("[data-drm-ui-scale-target]");
      const parentSize = parentTarget ? parseFloat(getComputedStyle(parentTarget).fontSize) : NaN;
      const factor = Number(document.documentElement.style.getPropertyValue("--drm-ui-text-scale-factor")) || 1;
      const parentScale = parentTarget && Number.isFinite(size) && Math.abs(size-parentSize)<0.02 ? factor : 1;
      element.dataset.drmUiScaleTarget = "true";
      element.style.setProperty("--drm-ui-base-font-size", `${Number.isFinite(size) && size > 0 ? size / parentScale : 16}px`);
      element.style.setProperty("--drm-ui-base-line-height", String(Number.isFinite(line) && size > 0 ? line / size : 1.4));
      /* No inline font-size/line-height pin (2026-12-08 fix): an inline
         !important froze every marked element at its first-measured size,
         which silently killed the typography size controls and responsive
         font sizes. The demoted stylesheet rule in ui-preferences.css now
         applies the text-scale factor only where no specific rule governs. */
    };
    const scan = node => {
      if (node instanceof Element) { mark(node); node.querySelectorAll("*").forEach(mark); }
      else if (node instanceof Text) mark(node.parentElement);
    };
    scan(document.body);
    if (!uiTextScaleTargetsReady && window.MutationObserver) {
      uiTextScaleObserver = new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(scan)));
      uiTextScaleObserver.observe(document.body, {childList:true,subtree:true});
      uiTextScaleTargetsReady = true;
    }
  }
  function cleanUIPreferences(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) return {...UI_DEFAULTS};
    const clean = {...UI_DEFAULTS};
    for (const [key, values] of Object.entries(UI_SCHEMA.baseEnums)) if (values.includes(input[key])) clean[key] = input[key];
    for (const key of UI_SCHEMA.baseBooleans) if (typeof input[key] === "boolean") clean[key] = input[key];
    for (const key of UI_SCHEMA.baseColors) if (typeof input[key] === "string" && /^#[0-9a-f]{6}$/i.test(input[key])) clean[key] = input[key];
    if (typeof input.siteName === "string" && input.siteName.trim() && input.siteName.length <= 80) clean.siteName = input.siteName.trim();
    for (const control of UI_SCHEMA.controls) if (UI_SCHEMA.validateValue(control, input[control.key])) clean[control.key] = input[control.key];
    // Dark-only site (2026-12-08, Maria's call): the page canvas can never be
    // light. A saved/previewed light canvas is forced dark before painting.
    const canvasMatch = /^#([0-9a-f]{6})$/i.exec(clean.siteCanvas || "");
    if (canvasMatch) { const n = parseInt(canvasMatch[1], 16), lum = 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255); if (lum > 90) clean.siteCanvas = "#0D0D0D"; }
    return clean;
  }
  function drawSidebarFeature(prefs) {
    const host = q("[data-ui-sidebar-feature]");
    if (!host) return;
    const feature = prefs.sidebarFeature;
    host.hidden = feature === "hidden";
    if (host.hidden) return;
    if (feature === "quick-access") {
      host.innerHTML = '<div class="sidebar-heading">Quick access</div><a class="side-link" href="/"><span class="side-icon">⌂</span><span>Home</span></a><a class="side-link" href="/movies"><span class="side-icon">▣</span><span>Movies</span></a><a class="side-link" href="/#browse"><span class="side-icon">▶</span><span>Videos</span></a>';
      return;
    }
    let recent = [];
    try { recent = JSON.parse(localStorage.getItem("drm-ui-recent-movies") || "[]"); } catch (_) {}
    recent = Array.isArray(recent) ? recent.filter(item => item && typeof item.id === "string" && typeof item.title === "string").slice(0, 5) : [];
    const title = feature === "recently-viewed" ? "Recently viewed" : "Recent movies";
    host.innerHTML = '<div class="sidebar-heading">'+title+'</div>' + (recent.length ? recent.map(item => '<button type="button" class="side-link ui-recent-link" data-recent-id="'+encodeURIComponent(item.id).replace(/'/g,"%27")+'"><span class="side-icon">▶</span><span>'+item.title.replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]))+'</span></button>').join("") : '<span class="ui-sidebar-empty">Movies you open will appear here</span>');
    host.querySelectorAll("[data-recent-id]").forEach(button => button.addEventListener("click", () => {
      let id = ""; try { id = decodeURIComponent(button.dataset.recentId); } catch (_) {}
      const card = [...document.querySelectorAll(".video-card[data-id]")].find(node => node.dataset.id === id);
      card?.scrollIntoView({behavior:"smooth",block:"center"}); card?.click();
    }));
  }
  function applyBackToTop(enabled) {
    let button = q("#drmUiBackToTop");
    if (!enabled) { button?.remove(); return; }
    if (!button) {
      button = document.createElement("button");
      button.id = "drmUiBackToTop";
      button.type = "button";
      button.setAttribute("aria-label", "Back to top");
      button.textContent = "↑";
      document.body.append(button);
    }
    const sync = () => { button.hidden = window.scrollY < 360; };
    if (button.dataset.bound !== "true") {
      button.dataset.bound = "true";
      button.addEventListener("click", () => window.scrollTo({top:0, behavior:document.documentElement.dataset.uiPrefReducedSiteMotion === "true" ? "instant" : "smooth"}));
      window.addEventListener("scroll", sync, {passive:true});
    }
    sync();
  }
  function applyDefaultSorting(value) {
    document.documentElement.dataset.uiDefaultSorting = value;
  }
  function applyUIPreferences(input, {preview=false}={}) {
    const prefs = cleanUIPreferences(input);
    if (!preview) committedUIPreferences = prefs;
    window.DRMSiteUIPreferences = prefs;
    const root = document.documentElement;
    if (!root.id) root.id = "drmUIPreferenceRoot";
    preparePublicTextTargets();
    for (const control of UI_SCHEMA.controls) {
      const changed = !Object.is(prefs[control.key], control.defaultValue);
      const attribute = "data-ui-pref-" + control.key.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase());
      if (changed) {
        root.setAttribute(attribute, String(prefs[control.key]));
        root.style.setProperty(control.cssVar, UI_SCHEMA.cssValue(control, prefs[control.key]));
      } else {
        root.removeAttribute(attribute);
        root.style.removeProperty(control.cssVar);
      }
    }
    root.dataset.uiDensity = prefs.density; root.dataset.uiHeader = prefs.headerStyle; root.dataset.uiLibrary = prefs.libraryView; root.dataset.uiPosterShape = prefs.posterShape;
    root.dataset.uiLibraryPage = String(location.pathname.replace(/\/+$/, "") === "/movies");
    root.dataset.uiCardInfo = prefs.cardInformation; root.dataset.uiTextScale = prefs.textScale; root.dataset.uiFont = prefs.fontFamily; root.dataset.uiHeadingWeight = prefs.headingWeight;
    /* Body font size / line height fold into the text factors so they move
       measured text too, not just inheritance (2026-12-09 size audit). */
    const textFactor = (({small:0.9,default:1,large:1.125})[prefs.textScale] || 1) * (prefs.bodyFontSize / 16);
    root.style.setProperty("--drm-ui-text-scale-factor", String(textFactor));
    root.style.setProperty("--drm-ui-line-height-factor", String(prefs.bodyLineHeight / 155));
    root.dataset.uiSticky = String(prefs.stickyNavigation); root.dataset.uiSidebarTransparent = String(prefs.sidebarTransparent); root.dataset.uiPrefsHover = String(prefs.hoverAnimation);
    root.style.setProperty("--drm-ui-accent", prefs.accentColor); root.style.setProperty("--drm-ui-brand-accent", prefs.brandAccent);
    document.body?.setAttribute("data-ui-logo", prefs.logoPresentation);
    const categoryBar = q(".category-bar"); if (categoryBar) categoryBar.hidden = !prefs.showCategoryTabs;
    const categories = q("#categoryTabs"); if (categories) categories.style.justifyContent = prefs.menuAlignment === "left" ? "flex-start" : prefs.menuAlignment === "right" ? "flex-end" : "center";
    const brand = q("#brandName") || q("header a.brand .brand-word,header a.profile-brand .brand-word");
    if (brand) {
      const first = q(".brand-word-main", brand), second = q(".brand-word-accent", brand);
      const split = prefs.siteName.trim().split(/\s+/); if (first) first.textContent = prefs.logoPresentation === "plain" ? prefs.siteName : split.shift() || prefs.siteName; if (second) second.textContent = split.join(" ");
    }
    applyDefaultSorting(prefs.defaultSorting);
    applyBackToTop(prefs.showBackToTop);
    let favicon = q("#drmPreferenceFavicon"); if (!favicon) { favicon = document.createElement("link"); favicon.id = "drmPreferenceFavicon"; favicon.rel = "icon"; document.head.append(favicon); }
    const letter = prefs.siteName.match(/[a-z0-9]/i)?.[0]?.toUpperCase() || "D";
    favicon.href = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="'+prefs.brandAccent+'"/><text x="32" y="44" text-anchor="middle" font-size="40" font-family="Arial" font-weight="700" fill="white">'+letter+'</text></svg>');
    const player = q("#drmAudioPlayer");
    if (player) { player.dataset.uiTheme = prefs.playerTheme; player.dataset.uiSize = prefs.controlSize; player.dataset.uiAutohide = String(prefs.autohideControls); player.dataset.uiTimeline = String(prefs.showTimeline); }
    drawSidebarFeature(prefs);
    if (prefs.autohideControls && player) {
      const audio = q("#drmAudio");
      const reveal = () => { player.classList.remove("ui-controls-idle"); clearTimeout(playerHideTimer); if (audio && !audio.paused) playerHideTimer = window.setTimeout(() => player.classList.add("ui-controls-idle"), 2200); };
      if (!player.dataset.uiHideBound) { player.dataset.uiHideBound = "true"; ["pointermove","pointerdown","focusin"].forEach(type => player.addEventListener(type, reveal)); player.addEventListener("focusout", reveal); audio?.addEventListener("play", reveal); audio?.addEventListener("pause", () => { clearTimeout(playerHideTimer); player.classList.remove("ui-controls-idle"); }); }
      reveal();
    } else { clearTimeout(playerHideTimer); player?.classList.remove("ui-controls-idle"); }
    window.dispatchEvent(new CustomEvent("drm:uipreferenceschange", {detail:{preferences:prefs,preview}}));
  }
  window.DRMApplyUIPreferences = (prefs, options) => { if (options?.preview) uiCustomizerInteracted = true; applyUIPreferences(prefs, options); };
  window.DRMCommitUIPreferences = prefs => { uiCustomizerInteracted = true; applyUIPreferences(prefs, {preview:false}); };
  window.DRMRestoreUIPreferences = () => { uiCustomizerInteracted = true; applyUIPreferences(committedUIPreferences, {preview:false}); };
  window.DRMSiteUIPreferences = {...UI_DEFAULTS};
  fetch("/api/site-ui-preferences", {credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"}}).then(response => response.ok ? response.json() : null).then(data => { if (data?.preferences && !uiCustomizerInteracted) applyUIPreferences(data.preferences); }).catch(() => {});

  /* ================= Shared Patel open/close motion (2026-12-04) ================= */
  /* One motion language for every menu/drawer/dialog on the site, copied from the
     /signup "Patel window" (signup.js openSignup/closeSignup): open = 700ms expo-out
     (fade + rise + scale), close = 350ms ease-in (fade + sink + scale). Side drawers
     slide horizontally instead of rising, with the same durations/easings. Dialogs
     and popups call popOpen/popClose (or dialogOpen/dialogClose); side drawers call
     drawerOpen/drawerClose. Reduced-motion users get no animation (instant). */
  const DRMAnim = {
    EASE_OPEN: "cubic-bezier(.16,1,.3,1)",
    EASE_CLOSE: "cubic-bezier(.4,0,1,1)",
    DUR_OPEN: 700,
    DUR_CLOSE: 350,
    // Owner explicitly requested the Patel animation (2026-12-04): her Windows/
    // Chrome has prefers-reduced-motion on, which was suppressing every animation
    // (sidebar + playlist panel snapped in her browser while animating fine in the
    // cloud browser). Animations now always run, regardless of the setting.
    reduced(){ return false; },
    popOpen(el){
      if(!el||!el.animate||this.reduced())return null;
      return el.animate(
        [{opacity:0,transform:"translateY(22px) scale(.965)"},{opacity:1,transform:"translateY(0) scale(1)"}],
        {duration:700,easing:this.EASE_OPEN,fill:"both"}
      );
    },
    popClose(el,done){
      if(!el||!el.animate||this.reduced()){ if(done)done(); return null; }
      const a=el.animate(
        [{opacity:1,transform:"translateY(0) scale(1)"},{opacity:0,transform:"translateY(14px) scale(.975)"}],
        {duration:350,easing:this.EASE_CLOSE,fill:"forwards"}
      );
      a.onfinish=()=>{ if(done)done(); };
      return a;
    },
    drawerOpen(el,side){
      if(!el||!el.animate||this.reduced())return null;
      const from=side==="left"?"translateX(-24px)":"translateX(24px)";
      return el.animate(
        [{opacity:0,transform:from+" scale(.98)"},{opacity:1,transform:"translateX(0) scale(1)"}],
        {duration:700,easing:this.EASE_OPEN,fill:"both"}
      );
    },
    drawerClose(el,side,done){
      if(!el||!el.animate||this.reduced()){ if(done)done(); return null; }
      const to=side==="left"?"translateX(-14px)":"translateX(14px)";
      const a=el.animate(
        [{opacity:1,transform:"translateX(0) scale(1)"},{opacity:0,transform:to+" scale(.985)"}],
        {duration:350,easing:this.EASE_CLOSE,fill:"forwards"}
      );
      a.onfinish=()=>{ if(done)done(); };
      return a;
    },
    dialogOpen(dialog){
      if(!dialog||dialog.open)return;
      dialog.showModal();
      this.popOpen(dialog);
    },
    dialogClose(dialog,done){
      if(!dialog||!dialog.open){ if(done)done(); return; }
      this.popClose(dialog,()=>{ if(dialog.open)dialog.close(); if(done)done(); });
    }
  };
  window.DRMAnim = DRMAnim;

  function ensureSidebar() {
    if (q(".yt-sidebar")) return;
    const host = header();
    if (!host) return;

    let trigger = q(".yt-menu-trigger", host);
    if (!trigger) {
      trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "site-shell-menu-toggle yt-menu-trigger";
      trigger.setAttribute("aria-label", "মেনু খুলুন");
      trigger.innerHTML = menuIcon;
      host.prepend(trigger);
    }

    const backdrop = document.createElement("div");
    backdrop.className = "site-shell-backdrop";
    backdrop.hidden = true;

    const sidebar = document.createElement("aside");
    sidebar.className = "site-shell-sidebar yt-sidebar";
    sidebar.setAttribute("aria-label", "প্রধান মেনু");
    sidebar.innerHTML = `
      <div class="sidebar-primary">
        <a class="side-link" href="/"><span class="side-icon">⌂</span><span>Home</span></a>
        <a class="side-link" href="/movies.html"><span class="side-icon">▣</span><span>Movies</span></a>
        <a class="side-link" href="/#browse"><span class="side-icon">▶</span><span>Videos</span></a>
        <a class="side-link" href="/#references"><span class="side-icon">▤</span><span>References</span></a>
        <a class="side-link" href="/#articles"><span class="side-icon">▧</span><span>Articles</span></a>
        <a class="side-link" href="/#books"><span class="side-icon">▣</span><span>Books</span></a>
      </div>
      <div class="sidebar-section">
        <div class="sidebar-heading">You</div>
        <a class="side-link" href="/admin"><span class="side-icon">◉</span><span>Admin dashboard</span></a>
        <a class="side-link" href="/#about"><span class="side-icon">ⓘ</span><span>About</span></a>
      </div><div class="sidebar-section site-ui-sidebar-feature" data-ui-sidebar-feature hidden></div>`;
    document.body.append(backdrop, sidebar);

    let closeTimer = null;
    const setOpen = open => {
      clearTimeout(closeTimer);
      if (open) {
        backdrop.hidden = false;
        void sidebar.offsetWidth;
        document.body.classList.add("site-shell-menu-open", "sidebar-open");
      } else {
        document.body.classList.remove("site-shell-menu-open", "sidebar-open");
        closeTimer = window.setTimeout(() => { backdrop.hidden = true; }, 700);
      }
      trigger.setAttribute("aria-expanded", String(open));
      trigger.setAttribute("aria-label", open ? "মেনু বন্ধ করুন" : "মেনু খুলুন");
    };

    trigger.addEventListener("click", () => setOpen(!document.body.classList.contains("site-shell-menu-open")));
    backdrop.addEventListener("click", () => setOpen(false));
    sidebar.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setOpen(false)));
    drawSidebarFeature(window.DRMSiteUIPreferences || UI_DEFAULTS);
    document.addEventListener("click", event => {
      const card = event.target instanceof Element ? event.target.closest(".video-card[data-id]") : null;
      if (!card) return;
      const item = {id:card.dataset.id,title:q(".card-copy h4",card)?.textContent?.slice(0,160)||"Movie"};
      let recent=[]; try { recent=JSON.parse(localStorage.getItem("drm-ui-recent-movies")||"[]"); } catch (_) {}
      recent=[item,...(Array.isArray(recent)?recent.filter(entry=>entry?.id!==item.id):[])].slice(0,5);
      try { localStorage.setItem("drm-ui-recent-movies",JSON.stringify(recent)); } catch (_) {}
      drawSidebarFeature(window.DRMSiteUIPreferences||UI_DEFAULTS);
    }, true);
    document.addEventListener("keydown", event => { if (event.key === "Escape") setOpen(false); });
  }

  function fillAvatar(container, imageUrl, initial) {
    if (!container) return;
    container.textContent = initial;
    if (!imageUrl) return;

    const image = document.createElement("img");
    image.alt = "";
    image.decoding = "async";
    image.src = imageUrl;
    image.addEventListener("error", () => {
      image.remove();
      container.textContent = initial;
    }, { once: true });
    container.textContent = "";
    container.append(image);
  }

  function createProfile() {
    if (q("#profileMenuToggle") || q("#profileDrawer")) return;
    const host = header();
    if (!host) return;

    const toggle = document.createElement("button");
    toggle.id = "profileMenuToggle";
    toggle.type = "button";
    toggle.className = "site-shell-profile-toggle";
    toggle.hidden = true;
    toggle.setAttribute("aria-label", "প্রোফাইল মেনু খুলুন");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "profileDrawer");
    (q(".account-controls", host) || host).append(toggle);

    const drawer = document.createElement("aside");
    drawer.id = "profileDrawer";
    drawer.className = "site-shell-profile-drawer";
    drawer.setAttribute("aria-hidden", "true");
    drawer.innerHTML = `
      <div class="site-shell-profile-drawer__head"><span>YOUR ACCOUNT</span><button type="button" class="site-shell-profile-drawer__close" aria-label="Close">×</button></div>
      <div class="site-shell-profile-drawer__identity"><div class="site-shell-profile-drawer__avatar">U</div><div><div class="site-shell-profile-drawer__name">Profile</div><div class="site-shell-profile-drawer__user"></div></div></div>
      <a class="site-shell-profile-drawer__profile" href="/profile.html"><span>View Profile</span><span aria-hidden="true">→</span></a>
      <div class="site-shell-profile-drawer__details">
        <div class="site-shell-profile-drawer__detail site-shell-profile-drawer__detail--full"><span class="site-shell-profile-drawer__label">ABOUT</span><span class="site-shell-profile-drawer__value" data-field="bio">Not added yet</span></div>
        <div class="site-shell-profile-drawer__detail"><span class="site-shell-profile-drawer__label">DATE OF BIRTH</span><span class="site-shell-profile-drawer__value" data-field="dob">Not added</span></div>
        <div class="site-shell-profile-drawer__detail"><span class="site-shell-profile-drawer__label">GENDER</span><span class="site-shell-profile-drawer__value" data-field="gender">Not specified</span></div>
        <div class="site-shell-profile-drawer__detail"><span class="site-shell-profile-drawer__label">LOCATION</span><span class="site-shell-profile-drawer__value" data-field="location">Not added</span></div>
        <div class="site-shell-profile-drawer__detail site-shell-profile-drawer__detail--full"><span class="site-shell-profile-drawer__label">EMAIL</span><span class="site-shell-profile-drawer__value" data-field="email">—</span></div>
      </div>
      <div class="site-shell-profile-drawer__footer"><p role="status" aria-live="polite"></p><button type="button" class="site-shell-profile-drawer__logout"><span aria-hidden="true">↪</span> Logout</button></div>`;
    document.body.append(drawer);

    const open = state => {
      drawer.classList.toggle("is-open", state);
      drawer.setAttribute("aria-hidden", String(!state));
      toggle.setAttribute("aria-expanded", String(state));
      toggle.setAttribute("aria-label", state ? "প্রোফাইল মেনু বন্ধ করুন" : "প্রোফাইল মেনু খুলুন");
      document.body.classList.toggle("profile-drawer-open", state);
    };
    toggle.addEventListener("click", () => open(!drawer.classList.contains("is-open")));
    q(".site-shell-profile-drawer__close", drawer).addEventListener("click", () => open(false));
    document.addEventListener("keydown", event => { if (event.key === "Escape") open(false); });
    document.addEventListener("pointerdown", event => {
      if (drawer.classList.contains("is-open") && !drawer.contains(event.target) && !toggle.contains(event.target)) open(false);
    }, true);
    q(".site-shell-profile-drawer__logout", drawer).addEventListener("click", async event => {
      const button = event.currentTarget;
      const status = q(".site-shell-profile-drawer__footer p", drawer);
      button.disabled = true;
      if (status) status.textContent = "";
      try {
        const response = await fetch("/api/auth/logout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          cache: "no-store",
          body: JSON.stringify({})
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result.ok !== true) throw new Error(result.error || "Logout করা যায়নি। আবার চেষ্টা করুন।");
        const sessionCheck = await fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" });
        const session = await sessionCheck.json().catch(() => ({}));
        if (!sessionCheck.ok || session.authenticated !== false) throw new Error("Logout সম্পন্ন হয়েছে কি না যাচাই করা যায়নি। পেজ Refresh করে আবার চেষ্টা করুন।");
        window.location.reload();
      } catch (error) {
        if (status) status.textContent = error.message || "Logout করা যায়নি। আবার চেষ্টা করুন।";
        button.disabled = false;
      }
    });

    (async () => {
      try {
        const response = await fetch("/api/auth/me", { credentials: "same-origin" });
        const me = await response.json();
        if (!me.authenticated) return;
        const user = me.user || {};
        const profileResponse = await fetch("/api/profile", { credentials: "same-origin" });
        const data = profileResponse.ok ? await profileResponse.json() : {};
        const profile = data.profile || {};
        const initial = (String(profile.full_name || user.username || "U").trim().charAt(0) || "U").toUpperCase();
        const avatarUrl = profile.avatar_url || "";

        fillAvatar(toggle, avatarUrl, initial);
        fillAvatar(q(".site-shell-profile-drawer__avatar", drawer), avatarUrl, initial);
        q(".site-shell-profile-drawer__name", drawer).textContent = profile.full_name || user.username || "Profile";
        q(".site-shell-profile-drawer__user", drawer).textContent = user.username ? "@" + user.username : "";

        const values = {
          bio: profile.bio || "Not added yet",
          dob: profile.date_of_birth || "Not added",
          gender: ({ female: "Female", male: "Male", non_binary: "Non-binary", prefer_not_to_say: "Prefer not to say" })[profile.gender] || "Not specified",
          location: profile.location || "Not added",
          email: user.email || "—"
        };
        Object.entries(values).forEach(([key, value]) => {
          const node = q('[data-field="' + key + '"]', drawer);
          if (node) node.textContent = value;
        });
        toggle.hidden = false;
      } catch (_) {}
    })();
  }

  document.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    const searchAction = target && target.closest("[data-global-search-dispatch]");
    if (searchAction) {
      const input = searchAction.closest(".global-search")?.querySelector('input[type="search"]');
      if (input) {
        input.focus();
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return;
    }

    // Main title: always go to the homepage, from any page.
    const brand = target && target.closest("header a.brand, header a.profile-brand");
    if (!brand || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.location.assign("/");
  });

  document.addEventListener("DOMContentLoaded", () => {
    ensureSidebar();
    createProfile();
  });
})();
