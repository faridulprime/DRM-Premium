/* Mobile main menu (Design 02 Frosted Glass).
   - Swaps the sidebar's unicode glyphs for the design's SVG icons.
   Open/close/backdrop/link logic stays in homepage.js + sidebar.js. */
(() => {
  const ICONS = {
    Home: '<path d="M3 10.2 12 2.8 21 10.2V20a1.2 1.2 0 0 1-1.2 1.2h-4.3v-6.4H8.5v6.4H4.2A1.2 1.2 0 0 1 3 20z"/>',
    Movies: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    Videos: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z" fill="currentColor" stroke="none"/>',
    References: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>',
    Articles: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h6M9 16h6"/>',
    Books: '<path d="M5 4a2 2 0 0 1 2-2h13v18H7a2 2 0 0 0-2 2z"/><path d="M5 18a2 2 0 0 1 2-2h13"/>',
    About: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="1" fill="currentColor"/>',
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
