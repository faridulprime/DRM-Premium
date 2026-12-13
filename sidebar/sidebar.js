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
      document.getElementById("ytSidebar")?.classList.remove("mobile-open");
      document.body.classList.remove("sidebar-open", "drawer-open");
      const b = document.getElementById("sidebarBackdrop"); if (b) b.hidden = true;
      document.getElementById("menuToggle")?.setAttribute("aria-expanded", "false");
    }
    if (e.target?.closest?.("#ytSidebar .side-link")) setTimeout(sync, 0);
  });
})();
