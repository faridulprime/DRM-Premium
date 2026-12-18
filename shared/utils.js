/* DRM-Premium shared client helpers — the single home for esc() and
   timeAgo(). Middleware (functions/_middleware.js) injects this file
   as a classic script before </head> on every HTML page, so
   window.DRMUtils exists before any page/component script (defer,
   classic, or inline) runs. Do not copy these helpers into a
   component folder again; call DRMUtils.esc / DRMUtils.timeAgo.
   The server-side escape in functions/api/[[path]].js (email HTML)
   stays separate on purpose: Workers code cannot load this file. */
(function () {
  "use strict";
  var ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

  /* Escape a value for HTML text and double/single-quoted attribute
     contexts. null/undefined render as "" (missing data renders
     nothing); everything else goes through String(). */
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return ESC_MAP[c];
    });
  }

  /* Relative time with the timestamp unit stated at the call site —
     the old per-component copies mixed seconds and milliseconds, so
     reusing one for the other's data silently broke. Sources:
       unit "s"  — messages.created_at / last_at (API: epoch seconds)
       unit "ms" — notifications.created_at (API: Date.now()) and
                   upload's state.uploadedAt (Date.now())
     Options (defaults = the homepage Chats preview format):
       unit:       "s" | "ms" (required in spirit; default "ms")
       style:      "compact" (default) Nm / Nh / Nd, then a date;
                   "long" N min ago / Hh Mm ago / Dd ago, never a date
                   (the upload "Uploaded …" note).
       suffix:     appended to compact Nm/Nh/Nd (messages page: " ago";
                   its <60s label stays "just now", never "just now ago").
       days:       false = compact falls back to the date at 24h
                   instead of showing Nd (messages page).
       justNow:    label under 60s (notifications: "Just now").
       dateFormat: "default" = toLocaleDateString() (Chats/messages);
                   "short" = en-US "Mon D" (notifications).
     Future timestamps read as just-now, matching every old copy. */
  function timeAgo(value, options) {
    var opts = options || {};
    var num = Number(value || 0);
    var elapsedMs = opts.unit === "s"
      ? (Math.floor(Date.now() / 1000) - num) * 1000
      : Date.now() - num;
    var justNow = opts.justNow || "just now";
    if (opts.style === "long") {
      var s = Math.max(0, Math.floor(elapsedMs / 1000));
      if (s < 60) return justNow;
      var m = Math.floor(s / 60);
      if (m < 60) return m + " min ago";
      var h = Math.floor(m / 60);
      if (h < 24) return h + "h " + (m % 60) + "m ago";
      return Math.floor(h / 24) + "d ago";
    }
    if (elapsedMs < 6e4) return justNow;
    var suffix = opts.suffix || "";
    if (elapsedMs < 36e5) return Math.floor(elapsedMs / 6e4) + "m" + suffix;
    if (elapsedMs < 864e5) return Math.floor(elapsedMs / 36e5) + "h" + suffix;
    if (opts.days !== false && elapsedMs < 6048e5) {
      return Math.floor(elapsedMs / 864e5) + "d" + suffix;
    }
    var date = new Date(opts.unit === "s" ? num * 1000 : num);
    return opts.dateFormat === "short"
      ? date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : date.toLocaleDateString();
  }

  window.DRMUtils = { esc: esc, timeAgo: timeAgo };
})();
