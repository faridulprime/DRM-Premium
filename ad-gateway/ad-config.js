/* Ad config — the ONE place ad settings live (2026-12-18, Adsterra).
   socialBarScriptUrl loads on the homepage and public profiles via
   social-bar.js; popunderScriptUrl, nativeScriptUrl and
   bannerScriptUrl load ONLY on the /go gateway via go.js, and only
   on a real countdown wait (never staff / cap window).
   Empty string = that format is off. countdownSeconds must match
   GO_COUNTDOWN_SECONDS in functions/api/[[path]].js (the API enforces
   it server-side); frequencyCapSeconds must match GO_CAP_SECONDS. */
window.DRMAdConfig = {
  countdownSeconds: 8,
  frequencyCapSeconds: 600,
  socialBarScriptUrl: "https://bancadeltempoidea.org/14/07e13175ce2de4741e18f4b2284c9df3",
  popunderScriptUrl: "https://aarems.org/1/384565946eea2f2da4d6bd17fbd0e4c7",
  nativeScriptUrl: "https://bancadeltempoidea.org/21/4e154dfafaffadf41841be53c01280dc",
  nativeContainerId: "container-4e154dfafaffadf41841be53c01280dc",
  bannerScriptUrl: "https://bancadeltempoidea.org/22/a44b71e8df5f8e7663af124ca725edc4",
  bannerKey: "a44b71e8df5f8e7663af124ca725edc4",
  bannerWidth: 728,
  bannerHeight: 90
};
