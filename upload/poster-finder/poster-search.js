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
      cache: "no-store",
      signal: options.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Poster search failed.");
    if (Array.isArray(data)) return { results: data };
    return data && typeof data === "object" ? data : { results: [] };
  }
  window.DRMPosterSearch = Object.freeze({ search });
})();
