/* One poster-search client for Upload title suggestions, alternate posters,
   the mobile Upload finder, and the standalone Poster Finder page. */
(() => {
  "use strict";
  if (window.DRMPosterSearch) return;
  async function search(query, options = {}) {
    const value = String(query || "").trim();
    if (value.length < 2) return { results: [] };
    const response = await fetch("/api/poster-search?q=" + encodeURIComponent(value), {
      credentials: "same-origin",
      signal: options.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Poster search failed.");
    if (Array.isArray(data)) return { results: data };
    if (!data || typeof data !== "object") return { results: [] };
    const results = Array.isArray(data.results) ? data.results
      : Array.isArray(data.posters) ? data.posters : [];
    return { ...data, results };
  }
  window.DRMPosterSearch = Object.freeze({ search });
})();
