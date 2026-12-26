/* DRM-Premium homepage search. Moved from homepage/homepage.js.
   Loaded immediately after homepage.js (see homepage/homepage.html), so
   homepage.js init() has started but its first await (API fetch) has not
   resolved yet — the listeners below are registered before any render.
   Dependencies from homepage.js (classic scripts, shared lexical scope):
   $ (querySelector), render(), syncHomeFilterUrl(), renderLimit and
   RENDER_BATCH. Interface used by homepage.js: window.DRMSearch with
   query(), matches(video), restoreQuery(params), syncQuery(params). */
let searchRenderTimer = null;
window.DRMSearch = {
  query() {
    return ($("#search")?.value || "").toLowerCase().trim();
  },
  matches(video) {
    const q = window.DRMSearch.query();
    if (!q) return true;
    const v = video || {};
    // Genre/country/audio/cast are encoded in description
    // ("Country: X | Genre: Y | Audio: Z | Cast: W") and also live in
    // real fields (actor_name, cast[], storyline, release_date).
    const castNames = (Array.isArray(v.cast) ? v.cast : [])
      .map((c) => (typeof c === "string" ? c : `${c?.name || ""} ${c?.character || ""}`))
      .join(" ");
    const hay = [
      v.title, v.category, String(v.category_slug || "").replaceAll("-", " "),
      v.genre, v.actor_name, castNames, v.cast_names, v.storyline, v.description,
      v.language, v.country, v.quality_names,
      v.release_date, String(v.release_date || "").slice(0, 4),
    ].filter(Boolean).join(" ").toLowerCase();
    // Every word must match somewhere ("sharwanand 2026", "action drama").
    return q.split(/\s+/).every((word) => hay.includes(word));
  },
  restoreQuery(params) {
    const el = $("#search"); if (!el) return;
    el.value = params.get("q") || "";
    if (el.value.trim()) {
      document.querySelector("header.topbar")?.classList.add("mobile-search-open");
      $("#mobileSearchToggle")?.setAttribute("aria-expanded", "true");
    }
  },
  syncQuery(params) {
    const query = ($("#search")?.value || "").trim();
    if (query) params.set("q", query);
    else params.delete("q");
  },
};
$("#searchSubmit")?.addEventListener("click", () =>
  $("#search").dispatchEvent(new Event("input", { bubbles: true }))
);
$("#search")?.addEventListener("input", () => {
  try { syncHomeFilterUrl(); } catch (e) { /* render must still run */ }
  clearTimeout(searchRenderTimer);
  renderLimit = RENDER_BATCH;
  searchRenderTimer = setTimeout(render, 140);
});

/* Mobile header search toggle (<=760px, FB-style): the header row is
   only logo + search button + profile; tapping the search button
   expands the boxed search row under the header, the x in that row
   clears the query and collapses it. Desktop: toggle/close are
   display:none, this wiring is inert. */
(() => {
  const header = document.querySelector("header.topbar");
  const toggle = $("#mobileSearchToggle");
  const close = $("#mobileSearchClose");
  const input = $("#search");
  if (!header || !toggle || !input) return;
  const setOpen = (open, focus) => {
    header.classList.toggle("mobile-search-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (open && focus) input.focus({ preventScroll: true });
  };
  toggle.addEventListener("click", () =>
    setOpen(!header.classList.contains("mobile-search-open"), true)
  );
  close?.addEventListener("click", () => {
    if (input.value) {
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    setOpen(false, false);
    toggle.focus({ preventScroll: true });
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && header.classList.contains("mobile-search-open")) {
      e.preventDefault();
      setOpen(false, false);
      toggle.focus({ preventScroll: true });
    }
  });
  // Restored ?q= query: keep the row open so the filter is visible.
  if (input.value.trim()) setOpen(true, false);
})();
