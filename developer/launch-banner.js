/* Recruitment launch banner: hide after the 31 Jan 2027 (Dhaka)
   deadline or once dismissed. */
(function () {
  "use strict";
  var el = document.getElementById("devLaunchBanner");
  if (!el) return;
  var deadline = Date.UTC(2027, 0, 31, 18, 0, 0);
  var dismissed = false;
  try { dismissed = localStorage.getItem("drm-dev-banner-dismissed") === "1"; } catch (e) {}
  if (dismissed || Date.now() >= deadline) { el.remove(); return; }
  var x = el.querySelector(".dev-banner-x");
  if (x) x.addEventListener("click", function (e) {
    e.preventDefault(); e.stopPropagation();
    try { localStorage.setItem("drm-dev-banner-dismissed", "1"); } catch (err) {}
    el.remove();
  });
})();
