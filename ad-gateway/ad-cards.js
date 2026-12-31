/* Homepage ad cards (2026-12-19, owner order) — full-bleed cover
   (2026-12-31, replacing 4A Frosted Fit Mat): fitCover() scales
   each fixed-size creative to cover the whole poster card, never
   smaller than the card, on mobile and PC.
   Replaces the old
   popup-style homepage ads (Social Bar / In-Page Push, deleted
   2026-12-31 — pop formats live only on /go). Ad cards sit inside the real card grids wearing
   the real card design (content-card classes), with NO quality /
   rating / category badges and one small "Ad" badge top-right.
   Placement (3A, gallery site-big-errors-10): the grid's ACTUAL
   column count is measured (computed grid-template-columns), never
   assumed 6 — one ad card per row at a staggered column cycling
   cols, cols-1, cols-2 so it never lines up with the row above or
   below, at 4/5/6/8 columns alike; window resize re-measures and
   re-places. Mobile (2/row) ad cards after 12, then 7, then 13,
   then 6 real cards (owner order 2026-12-19: irregular spacing).
   Node reuse (2A, same gallery): grid changes MOVE the existing ad
   card node (same iframe, via moveBefore where supported so the
   creative does not reload) instead of destroying and recreating
   it; surplus/rescued cards wait in a pool for the next slot. The
   old all-card-ID signature that forced recreation is deleted.
   Providers rotate per slot and per page load (ad-config.js
   adCardProviders) so the same ad does not repeat. Staff bypass:
   owner/admin/moderator never see or load ad cards (same cached-
   role + /api/auth/me rule; ad-free on
   uncertainty). No providers configured = no ad cards at all. */
(function () {
  "use strict";
  var cfg = window.DRMAdConfig || {};
  var providers = (cfg.adCardProviders || []).filter(function (p) { return p && p.type; });
  if (!providers.length) return;
  var STAFF = ["owner", "admin", "moderator"];
  var TITLES = ["Watch Now", "New Release", "Trending Now", "Hot Picks", "Must Watch", "Just Added", "Top Rated", "Coming Soon"];
  var rotation = Math.floor(Math.random() * providers.length);
  var slotSeq = 0;
  var allowed = null; /* null = undecided, true/false once known */
  /* Pop/redirect guard (2026-12-31, owner screenshot: "25 pop-ups
     blocked" + "Redirect blocked" on homepage visit): ad creatives
     in these srcdoc iframes fired programmatic popunders and top
     redirects. Every ad iframe is sandboxed (no top navigation
     except by real user activation) and this guard, injected before
     the ad script, silently swallows window.open / synthetic clicks
     that are not a real user gesture — so Chrome never shows its
     blocked pop-up/redirect toast. A real tap on the creative still
     opens the advertiser page. */
  var AD_SANDBOX = "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation";
  var AD_GUARD = "<scr" + "ipt>(function(){var realOpen=window.open.bind(window);" +
    "window.open=function(){if(navigator.userActivation&&navigator.userActivation.isActive)return realOpen.apply(null,arguments);" +
    "return{closed:false,focus:function(){},close:function(){},blur:function(){},location:{href:''},document:{write:function(){},close:function(){}}}};" +
    "document.addEventListener('click',function(e){if(!e.isTrusted){e.preventDefault();e.stopPropagation();}},true);"+
    "document.addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='IMG')t.style.visibility='hidden';},true);})();</scr" + "ipt>";
  function adFrame(w, h) {
    var frame = document.createElement("iframe");
    frame.title = "Advertisement";
    frame.setAttribute("scrolling", "no");
    frame.setAttribute("sandbox", AD_SANDBOX);
    frame.className = "ad-card-frame";
    frame.style.width = w + "px";
    frame.style.height = h + "px";
    frame.dataset.creativeWidth = String(w);
    frame.dataset.creativeHeight = String(h);
    return frame;
  }
  function adDoc(body) {
    return "<!doctype html><html><head><meta charset=utf-8><style>html,body{margin:0;padding:0;overflow:hidden;background:#1c1c1d}</style>" +
      AD_GUARD + "</head><body>" + body + "</body></html>";
  }

  function isStaffCached() {
    var current = window.__currentUser;
    if (current && STAFF.indexOf(current.role) !== -1) return true;
    try {
      var cached = JSON.parse(localStorage.getItem("drm-header-state") || "null");
      if (cached && STAFF.indexOf(cached.role) !== -1) return true;
      if (!cached || cached.role) return false;
    } catch (e) { return false; }
    return null; /* signed-in hint, role unknown */
  }

  function mountBanner(slot, p) {
    var w = Number(p.width) || 300, h = Number(p.height) || 250;
    var frame = adFrame(w, h);
    frame.srcdoc = adDoc(
      "<scr" + "ipt>atOptions={key:'" + p.key + "',format:'iframe',height:" + h + ",width:" + w + ",params:{}};</scr" + "ipt>" +
      "<scr" + "ipt data-cfasync=false src='" + p.script + "'></scr" + "ipt>");
    slot.appendChild(frame);
  }

  function mountJuicy(slot, p) {
    /* JuicyAds code uses a fixed ins id, so each slot gets its own
       iframe document (same pattern as banner) to avoid duplicate ids. */
    var frame = adFrame(300, 262);
    frame.srcdoc = adDoc(
      "<scr" + "ipt data-cfasync=false async src='https://poweredby.jads.co/js/jads.js'></scr" + "ipt>" +
      "<ins id='" + p.zoneid + "' data-width='300' data-height='262'></ins>" +
      "<scr" + "ipt data-cfasync=false async>(adsbyjuicy=window.adsbyjuicy||[]).push({adzone:" + Number(p.zoneid) + "});</scr" + "ipt>");
    slot.appendChild(frame);
  }

  function mountClickadilla(slot, p) {
    var frame = adFrame(300, 250);
    frame.srcdoc = adDoc(
      "<scr" + "ipt async src='https://js.wpadmngr.com/static/adManager.js' data-admpid='" + p.admpid + "'></scr" + "ipt>" +
      "<div data-banner-id='" + p.bannerid + "'></div>");
    slot.appendChild(frame);
  }

  /* Full-bleed cover: scale = max(slotW/creativeW, slotH/creativeH)
     with no padding, so the creative always covers the entire
     poster card edge to edge (overflow cropped by the slot, like
     object-fit:cover). Re-fits on every card resize. */
  var observedSlots = new Set();
  function fitCover(slot) {
    /* Pooled (detached) cards keep their observer: on reuse the
       ResizeObserver refits the same iframe to its new card. */
    if (!slot.isConnected) return;
    var el = slot.querySelector("iframe.ad-card-frame, ins.ad-card-ins");
    if (!el) return;
    var cw = Number(el.dataset.creativeWidth) || 300;
    var ch = Number(el.dataset.creativeHeight) || 250;
    var availW = slot.clientWidth, availH = slot.clientHeight;
    if (availW <= 0 || availH <= 0) return;
    var scale = Math.max(availW / cw, availH / ch);
    el.style.transform = "translate(-50%,-50%) scale(" + scale + ")";
  }
  var matObserver = ("ResizeObserver" in window) ? new ResizeObserver(function (entries) {
    entries.forEach(function (en) { fitCover(en.target); });
  }) : null;
  function observeSlot(slot) {
    if (!matObserver || observedSlots.has(slot)) return;
    observedSlots.add(slot);
    matObserver.observe(slot);
  }
  function unobserveSlot(slot) {
    if (!observedSlots.has(slot)) return;
    observedSlots.delete(slot);
    if (matObserver) matObserver.unobserve(slot);
  }

  function makeAdCard() {
    var p = providers[(rotation + slotSeq) % providers.length];
    var title = TITLES[slotSeq % TITLES.length];
    slotSeq++;
    var card = document.createElement("article");
    card.className = "video-card drm-card ad-card";
    card.setAttribute("aria-label", "Advertisement");
    card.innerHTML = '<div class="card-media poster"><div class="ad-card-slot"></div>' +
      '<span class="bdg ad-badge">Ad</span></div>' +
      '<div class="card-copy info"><h4 class="title"></h4>' +
      '<div class="meta">Sponsored</div></div>';
    card.querySelector(".title").textContent = title;
    var slot = card.querySelector(".ad-card-slot");
    /* Only sandboxed-iframe providers mount. Page-DOM script
       injection (old exoclick/script types) was deleted 2026-12-31:
       a script in the page can popunder/redirect with no sandbox. */
    if (p.type === "banner" && p.key && /^https:\/\//i.test(p.script || "")) mountBanner(slot, p);
    else if (p.type === "juicyads" && p.zoneid) mountJuicy(slot, p);
    else if (p.type === "clickadilla" && p.bannerid) mountClickadilla(slot, p);
    observeSlot(slot);
    return card;
  }

  /* 3A: measure the grid's actual column count from its computed
     style (content-card.css steps 2/4/5/6/8 by width) instead of
     assuming 6. Fallbacks: count first-row cards by offsetTop,
     then the old mobile/desktop guess. */
  function measureColumns(grid, real) {
    try {
      var tpl = window.getComputedStyle(grid).gridTemplateColumns;
      if (tpl && tpl !== "none") {
        var n = tpl.split(/\s+/).filter(function (x) { return parseFloat(x) > 0; }).length;
        if (n > 0) return n;
      }
    } catch (e) { /* fall through */ }
    if (real.length > 1 && real[0].offsetWidth > 0) {
      var top = real[0].offsetTop, count = 0;
      while (count < real.length && real[count].offsetTop === top) count++;
      if (count > 0) return count;
    }
    return window.matchMedia("(max-width: 760px)").matches ? 2 : 6;
  }

  /* Real-card counts before each ad card, for a grid holding
     `realCount` real cards in `cols` measured columns. cols>=3:
     one ad per row, row r at staggered column
     [cols, cols-1, cols-2][r%3] (6 cols = the old 6,5,4 cycle).
     cols<=2 (mobile): irregular gaps 12,7,13,6. */
  function adPositions(realCount, cols) {
    var pos = [];
    if (cols <= 2) {
      var gaps = [12, 7, 13, 6], at = 0, gi = 0;
      while (true) {
        at += gaps[gi % gaps.length];
        if (at >= realCount) break;
        pos.push(at);
        gi++;
      }
      return pos;
    }
    var cycle = [cols, cols - 1, cols - 2], row = 0, placed = 0;
    while (row <= 200) {
      var idx = row * cols + (cycle[row % 3] - 1); /* flat index incl. earlier ads */
      var realBefore = idx - placed;
      if (realBefore >= realCount) break;
      if (realBefore > 0) { pos.push(realBefore); placed++; }
      row++;
    }
    return pos;
  }

  /* 2A node pool: ad cards not currently placed (grid shrank, grid
     replaced by a re-render, resize changed the row count) wait
     here and are MOVED into the next slot — same card, same iframe,
     provider and title preserved, no new ad request from us. */
  var pool = [];
  var POOL_MAX = 24;
  function parkCard(card) {
    if (!card || card.isConnected || pool.indexOf(card) !== -1) return;
    if (pool.length >= POOL_MAX) {
      var slot = card.querySelector(".ad-card-slot");
      if (slot) unobserveSlot(slot);
      return;
    }
    pool.unshift(card); /* freshest (just-visible) creative reused first */
  }
  function takeFromPool() {
    while (pool.length) {
      var card = pool.shift();
      if (!card.isConnected) return card;
    }
    return null;
  }
  /* Move an existing ad card before `ref` (null = grid end).
     moveBefore (Chrome/Edge 133+) moves a connected node WITHOUT
     reloading its iframe; insertBefore is the fallback for older
     browsers and for pooled (detached) cards. Already-in-place
     cards are not touched at all. */
  function placeCard(grid, card, ref) {
    if (card.parentNode === grid &&
        (ref ? card.nextSibling === ref : grid.lastElementChild === card)) return;
    if (card.isConnected && grid.moveBefore) {
      try { grid.moveBefore(card, ref); return; } catch (e) { /* fall through */ }
    }
    grid.insertBefore(card, ref);
  }

  function refresh() {
    if (allowed !== true) return;
    document.querySelectorAll("#videoRows .cards").forEach(function (grid) {
      var real = Array.prototype.slice.call(grid.querySelectorAll(".video-card:not(.ad-card)"));
      var existing = Array.prototype.slice.call(grid.querySelectorAll(".ad-card"));
      var positions = real.length < 6 ? [] : adPositions(real.length, measureColumns(grid, real));
      /* Already exactly placed? Touch nothing — this replaces the
         old all-card-ID signature: a search/filter/Show-more that
         keeps the same ad rhythm never disturbs a loaded creative. */
      var current = [], seen = 0;
      Array.prototype.forEach.call(grid.children, function (el) {
        if (!el.classList) return;
        if (el.classList.contains("ad-card")) current.push(seen);
        else if (el.classList.contains("video-card")) seen++;
      });
      var placed = current.length === positions.length &&
        current.every(function (v, i) { return v === positions[i]; });
      if (placed) return;
      var keep = existing.slice(0, positions.length);
      existing.slice(positions.length).forEach(function (card) {
        card.remove();
        parkCard(card);
      });
      positions.forEach(function (pos, i) {
        var card = keep[i] || takeFromPool() || makeAdCard();
        placeCard(grid, card, real[pos] || null);
        var slot = card.querySelector(".ad-card-slot");
        if (slot) observeSlot(slot);
      });
      grid.querySelectorAll(".ad-card-slot").forEach(fitCover);
    });
  }

  var timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(refresh, 60);
  }

  function start() {
    var rows = document.getElementById("videoRows");
    if (!rows) return;
    new MutationObserver(function (muts) {
      /* 2A rescue: a homepage re-render replaces whole sections, ad
         cards included. Park any ad card found in a removed subtree
         so refresh reuses that same node instead of minting a new
         slot. Cards we merely moved are connected again by the time
         this runs, and parkCard skips connected cards. */
      muts.forEach(function (m) {
        Array.prototype.forEach.call(m.removedNodes, function (n) {
          if (n.nodeType !== 1) return;
          if (n.classList && n.classList.contains("ad-card")) parkCard(n);
          else if (n.querySelectorAll) {
            Array.prototype.forEach.call(n.querySelectorAll(".ad-card"), parkCard);
          }
        });
      });
      /* Ignore our own ad-card insertion/removal AND anything an ad
         script injects inside an ad card (ExoClick fills its <ins> in
         the page DOM) — reacting to that recreated every ad card in a
         flicker loop. Only real grid changes schedule a refresh. */
      var external = muts.some(function (m) {
        if (m.target && m.target.closest && m.target.closest(".ad-card")) return false;
        return Array.prototype.some.call(m.addedNodes, function (n) {
          return n.nodeType === 1 && !(n.classList && n.classList.contains("ad-card"));
        }) || Array.prototype.some.call(m.removedNodes, function (n) {
          return n.nodeType === 1 && !(n.classList && n.classList.contains("ad-card"));
        });
      });
      if (external) schedule();
    }).observe(rows, { childList: true, subtree: true });
    /* 3A: resize can change the measured column count (2/4/5/6/8
       steps, rotation, window drag) — re-measure and re-place the
       same nodes. schedule() debounces; refresh() no-ops when the
       placement is already right, so same-column resizes cost
       nothing and never touch a loaded creative. */
    window.addEventListener("resize", schedule);
    schedule();
  }

  var staff = isStaffCached();
  if (staff === true) { allowed = false; return; }
  if (staff === false) { allowed = true; start(); return; }
  fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var role = d && d.authenticated && d.user && d.user.role;
      allowed = STAFF.indexOf(role) === -1;
      if (allowed) start();
    })
    .catch(function () { allowed = false; });
})();
