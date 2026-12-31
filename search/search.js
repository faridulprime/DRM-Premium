/* DRM-Premium homepage search. Moved from homepage/homepage.js.
   Loaded immediately after homepage.js (see homepage/homepage.html), so
   homepage.js init() has started but its first await (API fetch) has not
   resolved yet — the listeners below are registered before any render.
   Dependencies from homepage.js (classic scripts, shared lexical scope):
   $ (querySelector), render(), syncHomeFilterUrl() and
   renderMoviesPanel(). Interface used by homepage.js: window.DRMSearch with
   query(), matches(video), restoreQuery(params), syncQuery(params). */
let searchRenderTimer = null;
/* 2A Relevance Aurora Rank (gallery uiux-errors-10b): exact title
   first, then title-prefix / title-contains, then cast, genre /
   category, storyline and the rest. rank() scores a matched video;
   reason() names the strongest field that matched, for the chip on
   the result card. matches() keeps its old meaning (every word must
   match somewhere: "sharwanand 2026", "action drama"). */
function searchFields(video) {
  const v = video || {};
  // Genre/country/audio/cast are encoded in description
  // ("Country: X | Genre: Y | Audio: Z | Cast: W") and also live in
  // real fields (actor_name, cast[], storyline, release_date).
  const castNames = (Array.isArray(v.cast) ? v.cast : [])
    .map((c) => (typeof c === "string" ? c : `${c?.name || ""} ${c?.character || ""}`))
    .join(" ");
  const low = (x) => String(x || "").toLowerCase();
  return {
    title: low(v.title).trim(),
    cast: low([v.actor_name, castNames, v.cast_names].filter(Boolean).join(" ")),
    genre: low([v.genre, v.category, String(v.category_slug || "").replaceAll("-", " ")].filter(Boolean).join(" ")),
    storyline: low([v.storyline, v.description].filter(Boolean).join(" ")),
    other: low([v.language, v.country, v.quality_names, v.release_date, String(v.release_date || "").slice(0, 4)].filter(Boolean).join(" ")),
  };
}
window.DRMSearch = {
  query() {
    return ($("#search")?.value || "").toLowerCase().trim();
  },
  matches(video) {
    const q = window.DRMSearch.query();
    if (!q) return true;
    const f = searchFields(video);
    const hay = [f.title, f.cast, f.genre, f.storyline, f.other].join(" ");
    return q.split(/\s+/).every((word) => hay.includes(word));
  },
  rank(video) {
    const q = window.DRMSearch.query();
    if (!q) return 0;
    const f = searchFields(video);
    const words = q.split(/\s+/);
    if (f.title === q) return 1000;
    if (f.title.startsWith(q)) return 700;
    if (f.title.includes(q)) return 500;
    if (words.every((w) => f.title.includes(w))) return 400;
    if (words.some((w) => f.title.includes(w))) return 300;
    if (words.some((w) => f.cast.includes(w))) return 200;
    if (words.some((w) => f.genre.includes(w))) return 150;
    if (words.some((w) => f.storyline.includes(w))) return 100;
    return 50;
  },
  reason(video) {
    const q = window.DRMSearch.query();
    if (!q) return "";
    const f = searchFields(video);
    const words = q.split(/\s+/);
    if (f.title === q) return "Exact title";
    if (f.title.includes(q) || words.some((w) => f.title.includes(w))) return "Title match";
    if (words.some((w) => f.cast.includes(w))) return "Cast match";
    if (words.some((w) => f.genre.includes(w))) return "Genre match";
    if (words.some((w) => f.storyline.includes(w))) return "Storyline match";
    return "Match";
  },
  /* 4A Did-you-mean (gallery uiux-errors-10e): closest title by
     edit distance when a search finds nothing (or only weak,
     non-title matches). Compares the query against the full
     normalized title and each title word, so "avtar" finds
     "Avatar" and "conjurnig" finds "The Conjuring". Threshold
     scales with query length; an exact title is never suggested
     (it would already be result #1). */
  suggestion(pool) {
    const q = window.DRMSearch.query().replace(/\s+/g, " ");
    if (q.length < 3 || !Array.isArray(pool) || !pool.length) return null;
    const norm = (t) => String(t || "").toLowerCase()
      .replace(/\([^)]*\)/g, " ").replace(/[^\p{L}\p{N} ]/gu, " ")
      .replace(/\s+/g, " ").trim();
    const dist = (a, b) => {
      if (Math.abs(a.length - b.length) > 3) return 99;
      let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i++) {
        const cur = [i];
        for (let j = 1; j <= b.length; j++) {
          cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1,
            prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        prev = cur;
      }
      return prev[b.length];
    };
    const maxDist = q.length <= 4 ? 1 : q.length <= 8 ? 2 : 3;
    let best = null, bestScore = Infinity;
    for (const v of pool) {
      const title = norm(v.title);
      if (!title || title === q) continue;
      let d = dist(q, title);
      for (const word of title.split(" ")) {
        if (word.length >= 3) d = Math.min(d, dist(q, word));
      }
      /* A shared long prefix counts as closer than raw distance
         (missing/extra tail letters are the common typo). */
      let prefix = 0;
      while (prefix < Math.min(q.length, title.length) && q[prefix] === title[prefix]) prefix++;
      const score = d - (prefix >= 4 ? 0.5 : 0);
      if (d <= maxDist && score < bestScore) { best = v; bestScore = score; }
    }
    return best;
  },
  restoreQuery(params) {
    const el = $("#search"); if (!el) return;
    el.value = params.get("q") || "";
    mirrorSearchQuery(el.value); /* 4A: Movies mirror starts in sync */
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
/* 1A Frosted Result Dock (gallery uiux-errors-10f): Enter / the
   keyboard Search key (and the search icon) no longer dead-ends —
   the pending render flushes at once, the input blurs so the mobile
   keyboard dismisses, the results scroll into view and the count
   pill pulses. The old click-only re-dispatch is deleted. */
async function searchEnterDock(input) {
  clearTimeout(searchRenderTimer);
  /* 1A: search is a server page now — wait for it before scrolling
     to the result count, or the target does not exist yet. */
  await render();
  const moviesOpen = !$("#moviesPanel")?.hidden;
  if (moviesOpen) renderMoviesPanel();
  input?.blur(); /* mobile keyboard dismiss */
  const count = document.querySelector(".search-count-line");
  const target = moviesOpen && input?.id === "movieLibrarySearch"
    ? $("#movieLibraryGrid")
    : count || document.querySelector(".search-dym")
      || (!$("#emptyState")?.hidden ? $("#emptyState") : $("#videoRows"));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  if (count) {
    count.classList.remove("pulse");
    void count.offsetWidth;
    count.classList.add("pulse");
  }
}
document.querySelector("form.global-search")?.addEventListener("submit", (e) => {
  e.preventDefault();
  searchEnterDock($("#search"));
});
$("#searchSubmit")?.addEventListener("click", () => searchEnterDock($("#search")));
$("#movieLibrarySearch")?.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  searchEnterDock(e.target);
});
/* 4A One Query, Two Mirrors (gallery uiux-errors-10c): the header
   search and the Movies panel search (#movieLibrarySearch) are one
   query shown in two places — typing in either mirrors into the
   other instantly, and either x clear empties both. The header
   input stays the single source DRMSearch.query() reads; the
   Movies input only mirrors into it (dispatching its input event
   so render/URL sync run once, through the one handler below).
   The old one-way 250ms-debounced copy in folders-navigation.js
   is deleted.
   5B (gallery site-big-errors-10): the mobile slim-bar input
   (#slimSearchInput, markup/open-close in homepage.js initSlimBar)
   is a third mirror of the same query — typing there mirrors into
   the header input exactly like the Movies input, and typing in
   the header/Movies inputs mirrors back into it here. Setting
   .value fires no input event, so there is no mirror loop; the
   focused slim input is never rewritten with a different value
   than the one it just sent. */
function mirrorSearchQuery(value) {
  const movies = $("#movieLibrarySearch");
  if (movies && movies.value !== value) movies.value = value;
  const slim = $("#slimSearchInput");
  if (slim && slim.value !== value) slim.value = value;
  const has = Boolean(value);
  const clear = $("#searchClear"); if (clear) clear.hidden = !has;
  const moviesClear = $("#movieLibrarySearchClear"); if (moviesClear) moviesClear.hidden = !has;
  const slimClear = $("#slimSearchClear"); if (slimClear) slimClear.hidden = !has;
}
$("#search")?.addEventListener("input", () => {
  mirrorSearchQuery($("#search").value);
  try { syncHomeFilterUrl(); } catch (e) { /* render must still run */ }
  clearTimeout(searchRenderTimer);
  searchRenderTimer = setTimeout(() => {
    render();
    /* 4A: the Movies mirror's grid follows the same query. */
    if (!$("#moviesPanel")?.hidden) renderMoviesPanel();
  }, 140);
});
$("#movieLibrarySearch")?.addEventListener("input", (e) => {
  const header = $("#search"); if (!header) return;
  header.value = e.target.value;
  header.dispatchEvent(new Event("input", { bubbles: true }));
});
/* 5B: slim-bar typing takes the same one path into the header
   input (render debounce + URL sync run once, in the #search
   handler above); nothing here scrolls the page. */
$("#slimSearchInput")?.addEventListener("input", (e) => {
  const header = $("#search"); if (!header) return;
  header.value = e.target.value;
  header.dispatchEvent(new Event("input", { bubbles: true }));
});
/* 5B: Enter / keyboard Search in the slim bar only dismisses the
   keyboard — live results are already rendering from the input
   events, and searchEnterDock's scroll-into-view would break the
   no-scroll-jump promise, so it is deliberately not called. */
document.querySelector(".slim-bar-search")?.addEventListener("submit", (e) => {
  e.preventDefault();
  $("#slimSearchInput")?.blur();
});
[["#searchClear", "#search"], ["#movieLibrarySearchClear", "#movieLibrarySearch"], ["#slimSearchClear", "#slimSearchInput"]].forEach(([btnSel, inputSel]) => {
  $(btnSel)?.addEventListener("click", () => {
    const header = $("#search"); if (!header) return;
    header.value = "";
    header.dispatchEvent(new Event("input", { bubbles: true })); /* mirror clears both */
    $(inputSel)?.focus({ preventScroll: true });
  });
});
mirrorSearchQuery($("#search")?.value || "");
/* 5A Rotating Hint Pill (gallery uiux-errors-10h, exact hints and
   2200ms rotation): the placeholder itself teaches that actor /
   year / quality / genre are searchable, not just titles. Pauses
   while the user is typing in the focused input (a value is
   present); rotation resumes once it is empty again. */
(() => {
  const input = $("#search");
  if (!input) return;
  const hints = ["Search movies\u2026", "Try actor: \u201cShakib Khan\u201d", "Try year: \u201c2024\u201d", "Try quality: \u201c1080p\u201d", "Try genre: \u201cAction\u201d"];
  let hi = 0;
  input.placeholder = hints[0];
  setInterval(() => {
    if (document.activeElement !== input || !input.value) {
      hi = (hi + 1) % hints.length;
      input.placeholder = hints[hi];
    }
  }, 2200);
})();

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
