/* Mobile main menu (Design 02 Frosted Glass).
   - Swaps the sidebar's unicode glyphs for the design's SVG icons.
   Open/close/backdrop/link logic stays in homepage.js + sidebar.js. */
(() => {
  const ICONS = {
    Home: '<path d="M3 10.2 12 2.8 21 10.2V20a1.2 1.2 0 0 1-1.2 1.2h-4.3v-6.4H8.5v6.4H4.2A1.2 1.2 0 0 1 3 20z"/>',
    Movies: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    "Settings Sync": '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  };
  const svg = (inner) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + "</svg>";

  const init = () => {
    const sidebar = document.getElementById("ytSidebar");
    if (!sidebar) return;
    sidebar.querySelectorAll(".side-link").forEach((link) => {
      const label = link.textContent.trim();
      const icon = link.querySelector(".side-icon");
      if (icon && ICONS[label]) icon.innerHTML = svg(ICONS[label]);
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
/* Owner 2026-12-15: drawer width 174px on mobile, inline !important so no
   saved preference or leftover rule can widen it. */
(function(){var mq=window.matchMedia("(max-width:760px)");function fix(){var s=document.getElementById("ytSidebar");if(!s)return;if(mq.matches){s.style.setProperty("width","174px","important");s.style.setProperty("min-width","174px","important");s.style.setProperty("max-width","174px","important");}else{s.style.removeProperty("width");s.style.removeProperty("min-width");s.style.removeProperty("max-width");}}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",fix);else fix();mq.addEventListener&&mq.addEventListener("change",fix);})();
