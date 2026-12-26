/* Homepage ad cards (2026-12-19, owner order) — 4A Frosted Fit Mat
   (gallery uiux-errors-10d): fitMat() scales each fixed-size
   creative to fit whole inside the mat, never center-cropped.
   Replaces the old
   popup-style homepage ads (Social Bar / In-Page Push, now OFF in
   ad-config.js). Ad cards sit inside the real card grids wearing
   the real card design (content-card classes), with NO quality /
   rating / category badges and one small "Ad" badge top-right.
   Placement: desktop (6/row) one ad card per row at a staggered
   column cycling 6,5,4 so it never lines up with the row above or
   below; mobile (2/row) ad cards after 12, then 7, then 13, then 6
   real cards (owner order 2026-12-19: irregular spacing).
   Providers rotate per slot and per page load (ad-config.js
   adCardProviders) so the same ad does not repeat. Staff bypass:
   owner/admin/moderator never see or load ad cards (same cached-
   role + /api/auth/me rule as social-bar.js; ad-free on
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
    var frame = document.createElement("iframe");
    frame.title = "Advertisement";
    frame.setAttribute("scrolling", "no");
    frame.className = "ad-card-frame";
    frame.style.width = w + "px";
    frame.style.height = h + "px";
    frame.dataset.creativeWidth = String(w);
    frame.dataset.creativeHeight = String(h);
    frame.srcdoc = "<!doctype html><html><head><meta charset=utf-8><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>" +
      "<scr" + "ipt>atOptions={key:'" + p.key + "',format:'iframe',height:" + h + ",width:" + w + ",params:{}};</scr" + "ipt>" +
      "<scr" + "ipt data-cfasync=false src='" + p.script + "'></scr" + "ipt></body></html>";
    slot.appendChild(frame);
  }

  function mountExoclick(slot, p) {
    var ins = document.createElement("ins");
    ins.className = "eas6a97888e2 ad-card-ins";
    ins.dataset.zoneid = String(p.zoneid);
    ins.dataset.creativeWidth = "300";
    ins.dataset.creativeHeight = "250";
    slot.appendChild(ins);
    var s = document.createElement("script");
    s.async = true;
    s.type = "application/javascript";
    s.src = "https://a.magsrv.com/ad-provider.js";
    s.onload = function () { (window.AdProvider = window.AdProvider || []).push({ serve: {} }); };
    slot.appendChild(s);
  }

  function mountJuicy(slot, p) {
    /* JuicyAds code uses a fixed ins id, so each slot gets its own
       iframe document (same pattern as banner) to avoid duplicate ids. */
    var frame = document.createElement("iframe");
    frame.title = "Advertisement";
    frame.setAttribute("scrolling", "no");
    frame.className = "ad-card-frame";
    frame.style.width = "300px";
    frame.style.height = "262px";
    frame.dataset.creativeWidth = "300";
    frame.dataset.creativeHeight = "262";
    frame.srcdoc = "<!doctype html><html><head><meta charset=utf-8><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>" +
      "<scr" + "ipt data-cfasync=false async src='https://poweredby.jads.co/js/jads.js'></scr" + "ipt>" +
      "<ins id='" + p.zoneid + "' data-width='300' data-height='262'></ins>" +
      "<scr" + "ipt data-cfasync=false async>(adsbyjuicy=window.adsbyjuicy||[]).push({adzone:" + Number(p.zoneid) + "});</scr" + "ipt></body></html>";
    slot.appendChild(frame);
  }

  function mountClickadilla(slot, p) {
    var frame = document.createElement("iframe");
    frame.title = "Advertisement";
    frame.setAttribute("scrolling", "no");
    frame.className = "ad-card-frame";
    frame.style.width = "300px";
    frame.style.height = "250px";
    frame.dataset.creativeWidth = "300";
    frame.dataset.creativeHeight = "250";
    frame.srcdoc = "<!doctype html><html><head><meta charset=utf-8><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>" +
      "<scr" + "ipt async src='https://js.wpadmngr.com/static/adManager.js' data-admpid='" + p.admpid + "'></scr" + "ipt>" +
      "<div data-banner-id='" + p.bannerid + "'></div></body></html>";
    slot.appendChild(frame);
  }

  function mountScript(slot, p) {
    if (p.containerId) {
      var box = document.createElement("div");
      box.id = p.containerId + "-" + slotSeq;
      slot.appendChild(box);
    }
    var s = document.createElement("script");
    s.async = true;
    s.setAttribute("data-cfasync", "false");
    if (p.zone) s.dataset.zone = String(p.zone);
    s.src = p.script;
    slot.appendChild(s);
  }

  /* 4A Fit Mat: scale = min(availW/creativeW, availH/creativeH)
     with the gallery 18px mat padding on every side, so the whole
     creative is always visible. Radius is divided by the scale so
     it stays a visual 12px. Re-fits on every card resize. */
  var observedSlots = new Set();
  function fitMat(slot) {
    if (!slot.isConnected) { unobserveSlot(slot); return; }
    var el = slot.querySelector("iframe.ad-card-frame, ins.ad-card-ins");
    if (!el) return;
    var cw = Number(el.dataset.creativeWidth) || 300;
    var ch = Number(el.dataset.creativeHeight) || 250;
    var availW = slot.clientWidth - 36, availH = slot.clientHeight - 36;
    if (availW <= 0 || availH <= 0) return;
    var scale = Math.min(availW / cw, availH / ch);
    el.style.transform = "translate(-50%,-50%) scale(" + scale + ")";
    el.style.borderRadius = (12 / scale) + "px";
  }
  var matObserver = ("ResizeObserver" in window) ? new ResizeObserver(function (entries) {
    entries.forEach(function (en) { fitMat(en.target); });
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
  function pruneSlots() {
    observedSlots.forEach(function (slot) { if (!slot.isConnected) unobserveSlot(slot); });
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
    if (p.type === "banner" && p.key && /^https:\/\//i.test(p.script || "")) mountBanner(slot, p);
    else if (p.type === "exoclick" && p.zoneid) mountExoclick(slot, p);
    else if (p.type === "juicyads" && p.zoneid) mountJuicy(slot, p);
    else if (p.type === "clickadilla" && p.bannerid) mountClickadilla(slot, p);
    else if (/^https:\/\//i.test(p.script || "")) mountScript(slot, p);
    observeSlot(slot);
    return card;
  }

  /* Flat grid indices where ad cards go, for a grid holding
     `realCount` real cards. Desktop: row r (6 cols) ad at column
     [6,5,4][r%3]. Mobile: ad after every 12 real cards. */
  function adPositions(realCount, mobile) {
    var pos = [];
    if (mobile) {
      var gaps = [12, 7, 13, 6], at = 0, gi = 0;
      while (true) {
        at += gaps[gi % gaps.length];
        if (at >= realCount) break;
        pos.push(at);
        gi++;
      }
      return pos;
    }
    var cols = [6, 5, 4], row = 0, placed = 0;
    while (true) {
      var idx = row * 6 + (cols[row % 3] - 1); /* flat index incl. earlier ads */
      var realBefore = idx - placed;
      if (realBefore >= realCount) break;
      if (realBefore > 0) { pos.push(realBefore); placed++; }
      row++;
      if (row > 200) break;
    }
    return pos;
  }

  function refresh() {
    if (allowed !== true) return;
    var mobile = window.matchMedia("(max-width: 760px)").matches;
    document.querySelectorAll("#videoRows .cards").forEach(function (grid) {
      var real = Array.prototype.slice.call(grid.querySelectorAll(".video-card:not(.ad-card)"));
      if (real.length < 6) return;
      var sig = (mobile ? "m" : "d") + ":" + real.length + ":" +
        real.map(function (el) { return el.dataset.id || (el.querySelector(".title") || {}).textContent || ""; }).join("|");
      if (grid.dataset.adSig === sig && grid.querySelector(".ad-card")) return;
      grid.dataset.adSig = sig;
      grid.querySelectorAll(".ad-card").forEach(function (el) {
        var oldSlot = el.querySelector(".ad-card-slot");
        if (oldSlot) unobserveSlot(oldSlot);
        el.remove();
      });
      pruneSlots();
      var positions = adPositions(real.length, mobile);
      /* Insert from last to first so earlier indices stay valid. */
      for (var i = positions.length - 1; i >= 0; i--) {
        var ref = real[positions[i]];
        if (ref) grid.insertBefore(makeAdCard(), ref);
      }
      grid.querySelectorAll(".ad-card-slot").forEach(fitMat);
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
      /* Ignore mutations caused by our own ad-card insertion. */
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
    window.matchMedia("(max-width: 760px)").addEventListener("change", schedule);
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
