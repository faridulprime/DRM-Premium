/* Desktop content-detail 300x250 banners (two stacked) (Adsterra, ad-config.js
   detailBanner*) — fills the empty left column under the poster in
   the detail dialog, beside Related as the sheet scrolls.
   Rules: desktop only (<=760px never loads, slot stays hidden),
   staff bypass (owner/admin/moderator never load it, same cached-
   role + /api/auth/me fallback, ad-free on
   uncertainty), injected once per detail open (the slot element is
   rebuilt with the detail body, so each open gets one fresh load —
   never a duplicate inside the same slot). */
(function () {
  "use strict";
  var STAFF = ["owner", "admin", "moderator"];

  function inject(slot) {
    var cfg = window.DRMAdConfig || {};
    var src = cfg.detailBannerScriptUrl || "";
    if (!/^https:\/\//i.test(src) || !cfg.detailBannerKey) return;
    if (!slot || slot.dataset.detailAdLoaded) return;
    slot.dataset.detailAdLoaded = "1";
    slot.hidden = false;
    var w = Number(cfg.detailBannerWidth) || 300;
    var h = Number(cfg.detailBannerHeight) || 250;
    var frame = document.createElement("iframe");
    frame.title = "Advertisement";
    frame.width = String(w);
    frame.height = String(h);
    frame.setAttribute("scrolling", "no");
    /* Same pop/redirect sandbox + guard as ad-cards.js (2026-12-31):
       no programmatic popunder/top-redirect, real tap still opens. */
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation");
    frame.style.cssText = "display:block;width:" + w + "px;height:" + h + "px;border:0";
    frame.srcdoc = "<!doctype html><html><head><meta charset=utf-8><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style>" +
      "<scr" + "ipt>(function(){var realOpen=window.open.bind(window);window.open=function(){if(navigator.userActivation&&navigator.userActivation.isActive)return realOpen.apply(null,arguments);return{closed:false,focus:function(){},close:function(){},blur:function(){},location:{href:''},document:{write:function(){},close:function(){}}}};document.addEventListener('click',function(e){if(!e.isTrusted){e.preventDefault();e.stopPropagation();}},true);})();</scr" + "ipt></head><body>" +
      "<scr" + "ipt>atOptions={key:'" + cfg.detailBannerKey + "',format:'iframe',height:" + h + ",width:" + w + ",params:{}};</scr" + "ipt>" +
      "<scr" + "ipt data-cfasync=false src='" + src + "'></scr" + "ipt></body></html>";
    slot.appendChild(frame);
    /* Fit to the slot width, and refit on every later width change
       (resize/rotation/detail re-layout): the one-shot fit left a
       stale scale + slot height behind. Height changes we make
       re-fire the observer, so only a width change refits. */
    var lastAvail = -1;
    function fit() {
      if (!slot.isConnected) { if (ro) ro.disconnect(); return; }
      var avail = slot.clientWidth;
      if (!avail || avail === lastAvail) return;
      lastAvail = avail;
      if (avail < w) {
        var sc = avail / w;
        frame.style.transform = "scale(" + sc + ")";
        frame.style.transformOrigin = "top left";
        slot.style.height = Math.round(h * sc) + "px";
      } else {
        frame.style.transform = "";
        slot.style.height = h + "px";
      }
    }
    var ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(slot); }
    else window.addEventListener("resize", fit);
    fit();
  }

  function mount(slot) {
    if (!slot) return;
    var mobile = window.matchMedia("(max-width: 760px)").matches;
    if (slot.classList.contains("detail-ad-mobile") !== mobile) return;
    var current = window.__currentUser;
    if (current && STAFF.indexOf(current.role) !== -1) return;
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem("drm-header-state") || "null"); } catch (e) { cached = null; }
    if (cached && STAFF.indexOf(cached.role) !== -1) return;
    if (!cached || cached.role) { inject(slot); return; }
    /* Signed-in hint but no cached role: ask the API, load only if
       the account is not staff and the slot is still in the dialog. */
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var role = d && d.authenticated && d.user && d.user.role;
        if (STAFF.indexOf(role) === -1 && slot.isConnected) inject(slot);
      })
      .catch(function () { /* no ads on uncertainty */ });
  }

  window.DRMDetailAd = { mount: mount };
})();
