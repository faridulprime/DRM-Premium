/* Sidebar init. On the homepage, click wiring (menu toggle, backdrop, link
   active state, social icons) still lives in homepage/homepage.js — it is
   entangled with the header/profile drawer and moving it risks
   initialization order. On every other page that loads the global drawer
   (e.g. public profile), this file wires the same behaviour itself, so the
   navigation menu is a global system. Settings Sync is handled globally by
   shared/user-settings.js (guest gets the login prompt, signed-in gets the
   settings dialog), so the drawer works logged in or out. */
(() => {
  const sync = () => {
    document.querySelectorAll("#ytSidebar .side-link").forEach((a) => {
      if (a.classList.contains("active")) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  };
  const isHome = () => document.body.classList.contains("home-page");

  /* 10A Truthful Active (gallery uiux-errors-10f): an external
     sidebar link (Telegram, Facebook, backup) flashes a green
     \u2713 opened tick for 1.8s and NEVER becomes the active item.
     Capture phase + stopPropagation so no page handler can mark
     it active or close the menu before the tick is seen; the
     default action (new tab) still runs. Internal links pass
     through untouched. */
  document.addEventListener("click", (e) => {
    const a = e.target?.closest?.("#ytSidebar a[href]");
    if (!a) return;
    let url;
    try { url = new URL(a.href); } catch (err) { return; }
    if (url.origin === location.origin) return;
    e.stopPropagation();
    let tick = a.querySelector(".side-opened-tick");
    if (!tick) {
      tick = document.createElement("b");
      tick.className = "side-opened-tick";
      tick.textContent = "\u2713 opened";
      a.appendChild(tick);
    }
    clearTimeout(tick._hideTimer);
    requestAnimationFrame(() => tick.classList.add("show"));
    tick._hideTimer = setTimeout(() => {
      tick.classList.remove("show");
      setTimeout(() => tick.remove(), 220);
    }, 1800);
  }, true);
  const mobile = () => window.matchMedia("(max-width: 760px)").matches;

  /* Same open/close state transition as homepage.js openAccountMenu(). */
  let closeTimer = null;
  const setOpen = (open) => {
    const sidebar = document.getElementById("ytSidebar");
    const backdrop = document.getElementById("sidebarBackdrop");
    const toggle = document.getElementById("menuToggle");
    if (!sidebar || !toggle) return;
    const state = Boolean(open);
    clearTimeout(closeTimer);
    if (mobile() && window.DRMMotion) {
      window.DRMMotion.drawer({ sidebar, backdrop, toggle, open: state, variant: "signup" });
      return;
    }
    sidebar.classList.remove("mobile-open");
    document.body.classList.remove("drawer-open");
    void sidebar.offsetWidth;
    document.body.classList.toggle("sidebar-open", state);
    if (backdrop) {
      backdrop.classList.remove("is-closing");
      if (state && mobile()) { backdrop.hidden = false; backdrop.style.opacity = "0"; void backdrop.offsetWidth; backdrop.style.opacity = ""; }
    }
    if (state && mobile()) {
      document.body.classList.add("drawer-open");
      sidebar.classList.add("mobile-open");
    } else if (!state && backdrop && !backdrop.hidden) {
      backdrop.classList.add("is-closing");
      closeTimer = setTimeout(() => { backdrop.hidden = true; backdrop.classList.remove("is-closing"); }, 370);
    }
    toggle.setAttribute("aria-expanded", String(state));
    toggle.setAttribute("aria-label", state ? "Close menu" : "Open menu");
  };
  const isOpen = () => {
    const toggle = document.getElementById("menuToggle");
    return mobile()
      ? toggle?.getAttribute("aria-expanded") === "true"
      : document.body.classList.contains("sidebar-open");
  };

  const init = () => {
    sync();
    if (isHome()) return; /* homepage.js owns the wiring there */
    const sidebar = document.getElementById("ytSidebar");
    if (!sidebar) return;
    /* Off the homepage, "Home" must go to the homepage (not the #home
       fragment) and no item is the current page. */
    sidebar.querySelectorAll(".side-link").forEach((a) => {
      if (a.getAttribute("href") === "#home") a.setAttribute("href", "/");
      a.classList.remove("active");
    });
    sync();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  document.addEventListener("click", (e) => {
    if (e.target?.closest?.("#sidebarClose")) {
      const sidebar = document.getElementById("ytSidebar");
      const backdrop = document.getElementById("sidebarBackdrop");
      const toggle = document.getElementById("menuToggle");
      if (sidebar && mobile() && window.DRMMotion) {
        /* Same animated close as backdrop/outside click. Removing classes
           alone left motion.js inline transform/opacity in place,
           so the drawer stayed on screen and outside clicks then saw it as
           already closed and did nothing. */
        window.DRMMotion.drawer({ sidebar, backdrop, toggle, open: false });
      } else {
        sidebar?.classList.remove("mobile-open");
        ["transition", "animation", "transform", "opacity", "visibility", "pointer-events", "will-change"]
          .forEach((prop) => sidebar?.style.removeProperty(prop));
        document.body.classList.remove("sidebar-open", "drawer-open");
        if (backdrop) backdrop.hidden = true;
        toggle?.setAttribute("aria-expanded", "false");
      }
    }
    if (e.target?.closest?.("#ytSidebar .side-link")) setTimeout(sync, 0);
    if (isHome()) return;
    if (e.target?.closest?.("#menuToggle")) { setOpen(!isOpen()); return; }
    if (e.target?.id === "sidebarBackdrop") { setOpen(false); return; }
    if (e.target?.closest?.("#ytSidebar .side-link")) { setOpen(false); return; }
    const copyIcon = e.target?.closest?.("#ytSidebar .drm-follow-icon[data-copy]");
    if (copyIcon) {
      const addr = copyIcon.dataset.copy || "";
      const done = (ok) => {
        if (ok && window.DRMToast) window.DRMToast.show({ type: "success", title: "Copy Successfully", sub: addr + " copied to clipboard — ready to share." });
      };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(addr).then(() => done(true), () => done(false));
      return;
    }
    const icon = e.target?.closest?.("#ytSidebar .drm-follow-icon[data-href]");
    if (icon) window.open(icon.dataset.href, "_blank", "noopener");
  });
  document.addEventListener("pointerdown", (e) => {
    if (isHome() || !isOpen()) return;
    const sidebar = document.getElementById("ytSidebar");
    const toggle = document.getElementById("menuToggle");
    if (!sidebar || sidebar.contains(e.target) || toggle?.contains(e.target)) return;
    setOpen(false);
  }, true);
  document.addEventListener("keydown", (e) => {
    if (isHome()) return;
    if (e.key === "Escape" && isOpen()) { setOpen(false); return; }
    if (!(e.key === "Enter" || e.key === " ")) return;
    const copyIcon = e.target?.closest?.("#ytSidebar .drm-follow-icon[data-copy]");
    if (copyIcon) { e.preventDefault(); copyIcon.click(); return; }
    const icon = e.target?.closest?.("#ytSidebar .drm-follow-icon[data-href]");
    if (icon) { e.preventDefault(); icon.click(); }
  });
  window.matchMedia("(max-width: 760px)").addEventListener?.("change", () => {
    if (!isHome()) setOpen(false);
  });
})();
