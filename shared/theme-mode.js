/* DRM Premium is permanently dark (drm-dark-only-2, 2026-12-08): the sun/moon theme
   switch was deleted with the rest of the light-mode code. This file now only
   enforces dark, clears the obsolete theme-mode key, and keeps the tab ripple,
   click feedback and sidebar-width helpers. */
(() => {
  "use strict";
  const root = document.documentElement;
  root.dataset.theme = "dark";
  root.style.colorScheme = "dark";
  try { localStorage.removeItem("drm-theme-mode"); } catch (_) {}

  const tabRippleSelector = ".category-tabs>.category-chip,.folder-nav-tabs .folder-nav-tab,.folder-nav-folder,.live-restrictions-tabs>.live-restriction-tab,.page-tabs>.tab,.type-switch>.type,.device-switch>button";
  function createTabRipple(tab, event) {
    if (!tab || !tab.matches(tabRippleSelector)) return;
    if (event && event.__drmTabRippleHandled) return;
    if (event) {
      try { event.__drmTabRippleHandled = true; } catch (_) {}
    }
    const oldRipple = tab.querySelector(".tab-water-ripple");
    if (oldRipple) oldRipple.remove();
    const rect = tab.getBoundingClientRect();
    const hasPointer = event && Number.isFinite(event.clientX) && Number.isFinite(event.clientY) && (event.clientX !== 0 || event.clientY !== 0);
    const x = hasPointer ? event.clientX - rect.left : rect.width / 2;
    const y = hasPointer ? event.clientY - rect.top : rect.height / 2;
    const ripple = document.createElement("span");
    ripple.className = "tab-water-ripple";
    ripple.setAttribute("aria-hidden", "true");
    ripple.style.setProperty("--ripple-x", x + "px");
    ripple.style.setProperty("--ripple-y", y + "px");
    tab.append(ripple);
    window.setTimeout(() => ripple.remove(), 760);
  }
  window.DRMCreateTabRipple = createTabRipple;
  document.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const tab = target?.closest(tabRippleSelector);
    if (!tab || (typeof event.button === "number" && event.button > 0)) return;
    createTabRipple(tab, event);
  }, { passive: true, capture: true });

  const clickFeedbackSelector = 'button:not(#dapRepeat),input[type="button"],input[type="submit"],input[type="reset"],[role="button"]:not(#dapRepeat)';
  const clickFeedbackAnimations = new WeakMap();
  const reduceMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  document.addEventListener("click", event => {
    if ((typeof event.button === "number" && event.button > 0) || reduceMotionQuery?.matches) return;
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const control = target?.closest(clickFeedbackSelector);
    if (!control || control.matches(":disabled") || control.getAttribute("aria-disabled") === "true" || typeof control.animate !== "function") return;
    clickFeedbackAnimations.get(control)?.cancel();
    const animation = control.animate(
      [{ filter: "brightness(1)" }, { filter: "brightness(1.28)" }, { filter: "brightness(1)" }],
      { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" }
    );
    clickFeedbackAnimations.set(control, animation);
    animation.addEventListener("finish", () => {
      if (clickFeedbackAnimations.get(control) === animation) clickFeedbackAnimations.delete(control);
    }, { once: true });
  }, { passive: true, capture: true });

  let sidebarWidthObserver = null;
  function syncSidebarWidth() {
    const sidebar = document.querySelector("#ytSidebar");
    if (!sidebar) return;
    const measure = () => {
      const width = sidebar.getBoundingClientRect().width;
      if (width > 0) root.style.setProperty("--drm-size-sidebar-dynamic-width", width + "px");
    };
    measure();
    if (typeof ResizeObserver === "function") {
      sidebarWidthObserver?.disconnect();
      sidebarWidthObserver = new ResizeObserver(measure);
      sidebarWidthObserver.observe(sidebar);
    } else {
      window.addEventListener("resize", measure, { passive: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncSidebarWidth, { once: true });
  } else {
    syncSidebarWidth();
  }
})();
