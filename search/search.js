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
    return `${video.title} ${video.category} ${video.description || ""}`
      .toLowerCase()
      .includes(window.DRMSearch.query());
  },
  restoreQuery(params) {
    $("#search").value = params.get("q") || "";
  },
  syncQuery(params) {
    const query = $("#search").value.trim();
    if (query) params.set("q", query);
    else params.delete("q");
  },
};
$("#searchSubmit")?.addEventListener("click", () =>
  $("#search").dispatchEvent(new Event("input", { bubbles: true }))
);
$("#search")?.addEventListener("input", () => {
  syncHomeFilterUrl();
  clearTimeout(searchRenderTimer);
  renderLimit = RENDER_BATCH;
  searchRenderTimer = setTimeout(render, 140);
});
