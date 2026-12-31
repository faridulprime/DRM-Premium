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

  /* Verified badge for staff roles — the ONE definition (was copied in
     homepage.js, messages.js and online-people.js; deduped 2026-12-25).
     Call DRMUtils.verifiedBadge(role). */
  function verifiedBadge(role) {
    return ["admin", "moderator", "owner"].includes(role)
      ? '<img class="verified-badge" src="/assets/icons/verified-blue.svg?v=2" alt="Verified" title="Verified" style="width:16px;height:16px">'
      : "";
  }

  /* 9A OTP Frosted Timer Pill (gallery uiux-errors-10c) — the ONE
     countdown driver for register + both password-reset surfaces.
     Server rules: resend every 30s, code valid 10 minutes
     (functions/api/[[path]].js register-otp / reset-otp).
     Markup contract inside the wrap element:
       [data-otp-ring]  svg circle.fg, r=22, dasharray 138
       [data-otp-resend] button; its [data-otp-sec] span counts down
       [data-otp-valid] chip; its [data-otp-valid-time] span is m:ss
     start() on a successful send; stop() when the flow closes or
     resets; setLocked(true) while a verify/send is in flight so the
     tick cannot re-enable the button mid-request. Styling lives in
     each surface's owner folder (signup/, homepage-login/). */
  function otpTimer(wrap) {
    if (!wrap) return { start: function(){}, stop: function(){}, setLocked: function(){}, cooling: function(){ return false; } };
    var btn = wrap.querySelector("[data-otp-resend]"),
        sec = wrap.querySelector("[data-otp-sec]"),
        ring = wrap.querySelector("[data-otp-ring]"),
        chip = wrap.querySelector("[data-otp-valid]"),
        valid = wrap.querySelector("[data-otp-valid-time]"),
        timer = 0, resendAt = 0, validUntil = 0, locked = false;
    function tick() {
      var now = Date.now(),
          cool = Math.max(0, Math.ceil((resendAt - now) / 1000)),
          left = Math.max(0, Math.ceil((validUntil - now) / 1000));
      if (sec) sec.textContent = String(cool);
      if (ring) ring.style.strokeDashoffset = String(138 * (1 - cool / 30));
      if (btn) {
        if (cool > 0) {
          btn.disabled = true;
          btn.classList.remove("otp-ready");
          if (!sec) btn.textContent = "Resend code · " + cool + "s";
        } else {
          btn.disabled = locked;
          btn.classList.add("otp-ready");
          btn.textContent = "Resend code";
        }
      }
      if (valid) {
        valid.textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
        valid.style.display = (validUntil > 0 && left === 0) ? "none" : "";
      }
      if (chip) {
        var expired = validUntil > 0 && left === 0;
        chip.classList.toggle("otp-expired", expired);
        if (expired && chip.firstChild) chip.firstChild.textContent = "Code expired · resend a new code ";
        else if (!expired && chip.firstChild) chip.firstChild.textContent = "✓ Code valid · ";
      }
      if (cool === 0 && left === 0 && timer) { clearInterval(timer); timer = 0; }
    }
    return {
      start: function () {
        var now = Date.now();
        resendAt = now + 30000; validUntil = now + 600000;
        /* The ready state replaced the button label, dropping the
           seconds span; rebuild it for the next cooldown. */
        if (btn && !btn.querySelector("[data-otp-sec]")) {
          btn.innerHTML = "Resend code · <span data-otp-sec>30</span>s";
          sec = btn.querySelector("[data-otp-sec]");
        }
        clearInterval(timer); tick();
        timer = setInterval(tick, 250);
      },
      stop: function () {
        clearInterval(timer); timer = 0; resendAt = 0; validUntil = 0;
      },
      setLocked: function (v) { locked = !!v; if (btn && Date.now() >= resendAt) btn.disabled = locked; },
      cooling: function () { return Date.now() < resendAt; }
    };
  }

  window.DRMUtils = { esc: esc, timeAgo: timeAgo, verifiedBadge: verifiedBadge, otpTimer: otpTimer };

})();
