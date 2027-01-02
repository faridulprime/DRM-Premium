/* DRM countdown overlay — example_5 Editorial / Slate.
   Blurs the whole page behind a fixed countdown until END, then
   removes itself completely (no reload needed). After END this
   script is a no-op. Delete the countdown/ folder to remove the
   feature in one click; reuse elsewhere with the same two tags
   (see countdown.css). Per-page overrides via script data attrs:
   data-end (ISO-8601), data-title, data-message. */
(function () {
  "use strict";
  var script = document.currentScript;
  var END = Date.parse((script && script.dataset.end) || "2027-01-03T03:02:39+06:00");
  if (!isFinite(END) || Date.now() >= END) return;

  var title = (script && script.dataset.title) || "Opening soon.";
  var message = (script && script.dataset.message) ||
    "The Developer apply page is being prepared.";

  function start() {
    if (Date.now() >= END || document.querySelector(".drm-countdown-overlay")) return;
    var overlay = document.createElement("div");
    overlay.className = "drm-countdown-overlay";
    overlay.setAttribute("role", "timer");
    overlay.setAttribute("aria-label", title);
    overlay.innerHTML =
      '<div><div class="drm-countdown-brand">DRM– Premium. &lt;/&gt;</div>' +
      '<h1 class="drm-countdown-title"></h1>' +
      '<div class="drm-countdown-time">04:00:00</div>' +
      '<p class="drm-countdown-labels">HOURS&nbsp;&nbsp;MINUTES&nbsp;&nbsp;SECONDS</p>' +
      '<p class="drm-countdown-message"></p></div>';
    overlay.querySelector(".drm-countdown-title").textContent = title;
    overlay.querySelector(".drm-countdown-message").textContent = message;
    document.body.appendChild(overlay);
    document.body.classList.add("drm-countdown-active");
    var time = overlay.querySelector(".drm-countdown-time");

    function tick() {
      var s = Math.ceil((END - Date.now()) / 1000);
      if (s <= 0) {
        overlay.remove();
        document.body.classList.remove("drm-countdown-active");
        return;
      }
      time.textContent = [s / 3600, (s / 60) % 60, s % 60]
        .map(function (v) { return String(Math.floor(v)).padStart(2, "0"); })
        .join(":");
      setTimeout(tick, 250);
    }
    tick();
  }

  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
