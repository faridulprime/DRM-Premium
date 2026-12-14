/* Sidebar init. Click wiring (menu toggle, backdrop, link active state,
   social icons) still lives in homepage/homepage.js — it is entangled with
   the header/profile drawer and moving it risks initialization order.
   This file only mirrors the active link to aria-current for accessibility. */
(() => {
  const sync = () => {
    document.querySelectorAll("#ytSidebar .side-link").forEach((a) => {
      if (a.classList.contains("active")) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sync);
  else sync();
  document.addEventListener("click", (e) => {
    if (e.target?.closest?.("#sidebarClose")) {
      const sidebar = document.getElementById("ytSidebar");
      const backdrop = document.getElementById("sidebarBackdrop");
      const toggle = document.getElementById("menuToggle");
      if (sidebar && window.matchMedia("(max-width: 760px)").matches && window.DRMMotion) {
        /* Same animated close as backdrop/outside click. Removing classes
           alone left motion.js inline !important transform/opacity in place,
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
  });
})();
