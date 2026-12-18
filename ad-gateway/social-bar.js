/* Homepage + public-profile ad loader — Adsterra Social Bar and
   Monetag In-Page Push only (script tags sit just above </body> in
   those two pages; deliberately NOT on /go, /upload, /messages,
   /profile or /signup).
   Staff bypass: owner/admin/moderator never load any ad script, so
   staff browsing stays clean and staff impressions never pollute the
   ad accounts. The cached header role answers instantly; if a
   signed-in hint exists without a role, /api/auth/me decides before
   loading. Guests and members load. URLs/zones live in
   ad-config.js only. */
(function () {
  "use strict";
  var cfg = window.DRMAdConfig || {};
  var src = cfg.socialBarScriptUrl || "";
  var push = cfg.monetagInPagePush || {};
  var hasSocial = /^https:\/\//i.test(src);
  var hasPush = /^https:\/\//i.test(push.src || "") && !!push.zone;
  if (!hasSocial && !hasPush) return;
  var STAFF = ["owner", "admin", "moderator"];

  function load() {
    if (hasSocial) {
      var s = document.createElement("script");
      s.src = src;
      s.async = true;
      document.body.appendChild(s);
    }
    if (hasPush) {
      var p = document.createElement("script");
      p.dataset.zone = String(push.zone);
      p.src = push.src;
      document.body.appendChild(p);
    }
  }

  var current = window.__currentUser;
  if (current && STAFF.indexOf(current.role) !== -1) return;

  var cached = null;
  try { cached = JSON.parse(localStorage.getItem("drm-header-state") || "null"); } catch (e) { cached = null; }
  if (cached && STAFF.indexOf(cached.role) !== -1) return;
  if (!cached) { load(); return; } /* guest */
  if (cached.role) { load(); return; } /* signed-in member */

  /* Signed-in hint but no cached role: ask the API, load only if the
     account is not staff. On any failure, stay ad-free rather than
     risk showing ads to staff. */
  fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var role = d && d.authenticated && d.user && d.user.role;
      if (STAFF.indexOf(role) === -1) load();
    })
    .catch(function () { /* no ads on uncertainty */ });
})();
