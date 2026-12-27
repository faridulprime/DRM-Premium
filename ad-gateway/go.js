/* Ad gateway (/go): reads the signed token, asks the API for title /
   quality / wait (never the raw URL), runs the countdown, then
   shows the 4A Download Receipt (gallery uiux-errors-10h) instead
   of the old bare auto-redirect: Open download resolves the
   selected quality into a new tab, Choose another quality switches
   to another quality of the same title right on the receipt, and
   this page stays put — a failed host never strands the visitor
   with no way back. Each quality carries its own signed resolve
   token from the API; the raw URL is released only by resolve, at
   click time, and is never written into this page. The Adsterra popunder, native banner and
   728x90 banner plus Monetag Vignette and OnClick (ad-config.js)
   load ONLY here and ONLY when the API says a real wait applies —
   staff bypass and the 10-minute frequency cap arrive as
   wait_seconds:0, so they never load them. localStorage stamps also
   cap the popunder and Monetag OnClick to once per
   frequencyCapSeconds per device even if the visitor abandons the
   gateway before resolving (the signed drm_ad_seen cookie is only
   set on resolve). A network failure shows the 10B inline
   recovery card: one auto-retry, then manual Retry now.
   5A Deadline Ring (gallery uiux-errors-10d): the countdown is a
   deadline timestamp, never a decrementing counter, so time in a
   background tab (where timers throttle) still counts — returning
   shows the true remaining seconds, or Ready if it already passed.
   8B Silent Renewal (gallery uiux-errors-10f): an expired resolve
   token is swapped silently for the fresh token the API returns
   (same link/quality); the staff/cap wait it reports runs again
   before resolving, so no error loop and no countdown bypass. */
(function () {
  "use strict";
  var cfg = window.DRMAdConfig || {};
  var token = new URLSearchParams(location.search).get("t") || "";
  var titleEl = document.getElementById("goTitle");
  var qualityEl = document.getElementById("goQuality");
  var posterEl = document.getElementById("goPoster");
  var posterImg = document.getElementById("goPosterImg");
  var countEl = document.getElementById("goCount");
  var ringFill = document.getElementById("goRingFill");
  var statusEl = document.getElementById("goStatus");
  var ringEl = document.getElementById("goRing");
  var receiptEl = document.getElementById("goReceipt");
  var selectedEl = document.getElementById("goSelected");
  var openBtn = document.getElementById("goOpenBtn");
  var chooseBtn = document.getElementById("goChooseBtn");
  var qualitiesEl = document.getElementById("goQualities");
  var qualities = [], selectedId = null, receiptReady = false;
  var CIRC = 301; /* gallery 5A: r=48 ring */
  var resolveToken = "";
  var resolving = false;
  var recoveryEl = document.getElementById("goRecovery");
  var recoveryMsg = document.getElementById("goRecoveryMsg");
  var recoveryActions = document.getElementById("goRecoveryActions");
  var retryBtn = document.getElementById("goRetryBtn");
  var autoRetried = false;
  var retryFn = null;
  var adsInjected = false;
  var renewals = 0;

  function injectPopunder() {
    var src = cfg.popunderScriptUrl || "";
    if (!/^https:\/\//i.test(src)) return;
    var capMs = Math.max(0, Number(cfg.frequencyCapSeconds) || 600) * 1000;
    try {
      var last = Number(localStorage.getItem("drm_popunder_at") || 0);
      if (last && Date.now() - last < capMs) return;
      localStorage.setItem("drm_popunder_at", String(Date.now()));
    } catch (e) { /* storage blocked: server cap still applies */ }
    var s = document.createElement("script");
    s.src = src;
    s.async = true;
    document.body.appendChild(s);
  }

  function injectMonetag(entry, stampKey) {
    if (!entry || !/^https:\/\//i.test(entry.src || "") || !entry.zone) return;
    if (stampKey) {
      var capMs = Math.max(0, Number(cfg.frequencyCapSeconds) || 600) * 1000;
      try {
        var last = Number(localStorage.getItem(stampKey) || 0);
        if (last && Date.now() - last < capMs) return;
        localStorage.setItem(stampKey, String(Date.now()));
      } catch (e) { /* storage blocked: server cap still applies */ }
    }
    var s = document.createElement("script");
    s.dataset.zone = String(entry.zone);
    s.src = entry.src;
    document.body.appendChild(s);
  }

  function injectNativeAndBanner() {
    var wrap = document.getElementById("goAd");
    var nativeSrc = cfg.nativeScriptUrl || "";
    var bannerSrc = cfg.bannerScriptUrl || "";
    if (!/^https:\/\//i.test(nativeSrc) && !/^https:\/\//i.test(bannerSrc)) return;
    wrap.hidden = false;
    if (/^https:\/\//i.test(nativeSrc) && cfg.nativeContainerId) {
      var box = document.getElementById("goAdNative");
      var container = document.createElement("div");
      container.id = cfg.nativeContainerId;
      box.appendChild(container);
      var ns = document.createElement("script");
      ns.src = nativeSrc;
      ns.async = true;
      ns.setAttribute("data-cfasync", "false");
      box.appendChild(ns);
    }
    if (/^https:\/\//i.test(bannerSrc) && cfg.bannerKey) {
      var inner = document.getElementById("goAdBannerInner");
      var bw = Number(cfg.bannerWidth) || 728;
      var bh = Number(cfg.bannerHeight) || 90;
      window.atOptions = {
        key: cfg.bannerKey,
        format: "iframe",
        height: bh,
        width: bw,
        params: {}
      };
      var bs = document.createElement("script");
      bs.src = bannerSrc;
      bs.setAttribute("data-cfasync", "false");
      inner.appendChild(bs);
      var fit = function () {
        var avail = wrap.clientWidth || bw;
        var scale = Math.min(1, avail / bw);
        inner.style.transform = "scale(" + scale + ")";
        inner.parentElement.style.height = Math.round(bh * scale) + "px";
      };
      fit();
      window.addEventListener("resize", fit);
    }
  }

  function injectSideBanners() {
    var src = cfg.sideBannerScriptUrl || "";
    if (!/^https:\/\//i.test(src) || !cfg.sideBannerKey) return;
    if (!window.matchMedia("(min-width:1100px)").matches) return;
    ["goSideLeft", "goSideRight"].forEach(function (id) {
      var slot = document.getElementById(id);
      if (!slot || slot.firstChild) return;
      var frame = document.createElement("iframe");
      frame.title = "Advertisement";
      frame.width = String(Number(cfg.sideBannerWidth) || 160);
      frame.height = String(Number(cfg.sideBannerHeight) || 600);
      frame.setAttribute("scrolling", "no");
      frame.srcdoc = "<!doctype html><html><head><meta charset=utf-8><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>" +
        "<scr" + "ipt>atOptions={key:'" + cfg.sideBannerKey + "',format:'iframe',height:" + (Number(cfg.sideBannerHeight) || 600) + ",width:" + (Number(cfg.sideBannerWidth) || 160) + ",params:{}};</scr" + "ipt>" +
        "<scr" + "ipt src='" + src + "'></scr" + "ipt></body></html>";
      slot.appendChild(frame);
      slot.hidden = false;
    });
  }

  /* 10B Inline Recovery: a network failure (initial load or
     resolve) shows the warning-medallion card, retries once on
     its own, then leaves a manual Retry now. Countdown and ad
     injection only ever run on a successful load, so a retry
     never restarts the wait or reloads ads. */
  function hideRecovery() {
    autoRetried = false;
    retryFn = null;
    if (recoveryEl) recoveryEl.hidden = true;
  }
  function showRecovery(fn) {
    retryFn = fn;
    if (!recoveryEl) return;
    recoveryEl.hidden = false;
    statusEl.textContent = "Connection problem.";
    if (!autoRetried) {
      autoRetried = true;
      recoveryMsg.textContent = "Auto-retrying…";
      recoveryActions.hidden = true;
      setTimeout(function () { if (retryFn === fn) fn(); }, 1300);
    } else {
      recoveryMsg.textContent = "Auto-retry failed — retry manually.";
      recoveryActions.hidden = false;
    }
  }
  if (retryBtn) retryBtn.addEventListener("click", function () {
    if (!retryFn) return;
    recoveryActions.hidden = true;
    recoveryMsg.textContent = "Retrying…";
    /* Manual retry is a user gesture: pre-open the download tab for
       a resolve retry so popup blockers cannot eat it. */
    retryFn(retryFn === resolve ? preOpenTab() : undefined);
  });

  function injectAds() {
    if (adsInjected) return;
    adsInjected = true;
    injectPopunder();
    injectNativeAndBanner();
    injectSideBanners();
    injectMonetag(cfg.monetagVignette, "");
    injectMonetag(cfg.monetagOnClick, "drm_monetag_onclick_at");
  }

  function fail(message) {
    hideRecovery();
    titleEl.textContent = "Link unavailable";
    statusEl.textContent = message;
    countEl.textContent = "!";
    if (receiptEl) receiptEl.hidden = false;
    if (selectedEl) selectedEl.hidden = true;
    if (chooseBtn) chooseBtn.hidden = true;
    if (qualitiesEl) qualitiesEl.hidden = true;
    openBtn.disabled = true;
    openBtn.textContent = "This link cannot be opened";
  }

  /* 4A receipt rendering: selected line + quality pills (gallery
     .quality, .sel on the chosen one). Choosing a quality only
     swaps which signed resolve token Open will use — no raw URL,
     no count, no new wait (tokens share the countdown's iat). */
  function selectedQuality() {
    for (var i = 0; i < qualities.length; i++) if (qualities[i].id === selectedId) return qualities[i];
    return qualities[0] || null;
  }
  function renderReceipt() {
    var sel = selectedQuality();
    if (sel) {
      selectedId = sel.id;
      resolveToken = sel.resolve_token || resolveToken;
      selectedEl.hidden = false;
      selectedEl.textContent = "Selected: " + sel.quality + (sel.size ? " \u00B7 " + sel.size : "");
      qualityEl.textContent = sel.quality + (sel.size ? " \u00B7 " + sel.size : "");
      qualityEl.hidden = false;
    }
    chooseBtn.hidden = qualities.length < 2;
    qualitiesEl.innerHTML = "";
    qualities.forEach(function (q) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = q.quality + (q.size ? " \u00B7 " + q.size : "");
      if (sel && q.id === sel.id) b.className = "sel";
      b.setAttribute("aria-pressed", sel && q.id === sel.id ? "true" : "false");
      b.addEventListener("click", function () {
        selectedId = q.id;
        renderReceipt();
        statusEl.textContent = "Selected " + q.quality + " \u2014 tap Open download.";
      });
      qualitiesEl.appendChild(b);
    });
  }
  function showReceipt(message) {
    receiptReady = true;
    countEl.textContent = "\u2713";
    ringFill.style.strokeDashoffset = "0";
    if (ringEl) ringEl.hidden = true;
    if (receiptEl) receiptEl.hidden = false;
    openBtn.disabled = false;
    openBtn.textContent = "\u2B07 Open download";
    statusEl.textContent = message;
    renderReceipt();
  }
  function preOpenTab() {
    try {
      var win = window.open("about:blank", "_blank");
      if (win) win.opener = null;
      return win;
    } catch (e) { return null; }
  }

  function resolve(win) {
    if (resolving || !resolveToken || !receiptReady) { if (win && !win.closed) win.close(); return; }
    resolving = true;
    openBtn.disabled = true;
    openBtn.textContent = "Opening your download\u2026";
    statusEl.textContent = "Your link is ready.";
    fetch("/api/go/" + encodeURIComponent(resolveToken) + "/resolve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
      credentials: "same-origin"
    }).then(function (r) {
      return r.json().then(function (d) { return { ok: r.ok, d: d }; });
    }).then(function (res) {
      resolving = false;
      if (res.ok && res.d && /^https?:\/\//i.test(res.d.url || "")) {
        hideRecovery();
        /* 4A: the host opens in the pre-opened tab and this receipt
           stays — host failure, wrong quality, or a second quality
           are all one tap away. Same-tab only when the popup was
           blocked, and then Back returns to this receipt. */
        if (win && !win.closed) win.location.replace(res.d.url);
        else location.href = res.d.url;
        openBtn.disabled = false;
        openBtn.textContent = "\u2B07 Open download";
        statusEl.textContent = "Download opened \u2014 this receipt stays here if the host fails.";
        return;
      }
      /* 8B: expired token, silently renewed by the API (fresh tokens
         for every quality ride along). Adopt them for the same
         selection and run the wait it reports (0 for staff/cap,
         full countdown otherwise, ads included if this page load
         never showed them). Bounded so a broken renewal can never
         loop forever. */
      if (res.d && res.d.renewed && res.d.resolve_token && renewals < 5) {
        renewals++;
        hideRecovery();
        if (Array.isArray(res.d.qualities) && res.d.qualities.length) qualities = res.d.qualities;
        if (res.d.selected_id) selectedId = res.d.selected_id;
        resolveToken = res.d.resolve_token;
        renderReceipt();
        var wait = Math.max(0, Math.floor(Number(res.d.wait_seconds) || 0));
        if (!wait) { resolve(win); return; }
        if (win && !win.closed) win.close();
        receiptReady = false;
        if (receiptEl) receiptEl.hidden = true;
        if (ringEl) ringEl.hidden = false;
        statusEl.textContent = "Renewing your link\u2026";
        injectAds();
        deadlineAt = 0; readyDone = false;
        startCountdown(wait);
        return;
      }
      if (win && !win.closed) win.close();
      hideRecovery();
      openBtn.disabled = false;
      openBtn.textContent = "\u2B07 Open download";
      statusEl.textContent = (res.d && res.d.error) || "Something went wrong. Tap Open download to try again.";
    }).catch(function () {
      resolving = false;
      if (win && !win.closed) win.close();
      openBtn.disabled = true;
      openBtn.textContent = "\u2B07 Open download";
      showRecovery(resolve);
    });
  }

  openBtn.addEventListener("click", function () { resolve(preOpenTab()); });
  if (chooseBtn) chooseBtn.addEventListener("click", function () {
    var open = qualitiesEl.hidden;
    qualitiesEl.hidden = !open;
    chooseBtn.setAttribute("aria-expanded", open ? "true" : "false");
  });

  if (!token) { fail("This download link is missing its code."); return; }

  /* 5A Deadline Ring state: deadlineAt is set once, when the API
     first grants a real wait. A recovery retry can never reset it
     or reload the ads. */
  var deadlineAt = 0, totalMs = 0, countTimer = null, readyDone = false;
  function tickCountdown() {
    if (!deadlineAt || readyDone) return;
    var leftMs = deadlineAt - Date.now();
    if (leftMs <= 0) {
      readyDone = true;
      if (countTimer) { clearInterval(countTimer); countTimer = null; }
      showReceipt("Your link is ready.");
      return;
    }
    var s = Math.ceil(leftMs / 1000);
    countEl.textContent = String(s);
    ringFill.style.strokeDashoffset = String(CIRC * (leftMs / totalMs));
    statusEl.textContent = "Please wait " + s + (s === 1 ? " second\u2026" : " seconds\u2026");
  }
  function startCountdown(wait) {
    if (deadlineAt) { tickCountdown(); return; }
    totalMs = wait * 1000;
    deadlineAt = Date.now() + totalMs;
    tickCountdown();
    countTimer = setInterval(tickCountdown, 100);
  }
  /* Returning to the tab re-reads the deadline at once, instead of
     waiting for a throttled background timer to fire. */
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) tickCountdown();
  });
  window.addEventListener("focus", tickCountdown);
  window.addEventListener("pageshow", tickCountdown);

  function loadGateway() {
  fetch("/api/go/" + encodeURIComponent(token), { credentials: "same-origin" })
    .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
    .then(function (res) {
      if (!res.ok || !res.d || !res.d.ok) {
        fail((res.d && res.d.error) || "This download is no longer available.");
        return;
      }
      hideRecovery();
      var d = res.d;
      resolveToken = d.resolve_token || "";
      qualities = Array.isArray(d.qualities) && d.qualities.length ? d.qualities
        : [{ id: d.selected_id || null, quality: d.quality || "Download", size: d.size || "", resolve_token: resolveToken }];
      selectedId = d.selected_id || (qualities[0] && qualities[0].id) || null;
      titleEl.textContent = d.title || "Your download";
      document.title = (d.title || "Download") + " — DRM– Premium";
      renderReceipt();
      if (d.poster) {
        posterImg.src = d.poster;
        posterImg.onerror = function () { posterEl.hidden = true; };
        posterEl.hidden = false;
      }
      var wait = Math.max(0, Math.floor(Number(d.wait_seconds) || 0));
      if (!wait) {
        showReceipt(d.bypass ? "Staff bypass \u2014 your download is ready." : "Your download is ready.");
        return;
      }
      /* Real wait = not staff, not inside the cap window: ads,
         once per page load, then the deadline countdown. */
      if (!deadlineAt) injectAds();
      startCountdown(wait);
    })
    .catch(function () { showRecovery(loadGateway); });
  }
  loadGateway();
})();
