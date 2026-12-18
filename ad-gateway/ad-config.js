/* Ad config — the ONE place ad settings live (2026-12-18, Adsterra).
   socialBarScriptUrl loads on the homepage and public profiles via
   social-bar.js; popunderScriptUrl loads ONLY on the /go gateway via
   go.js. Staff (owner/admin/moderator) never load either script.
   Empty string = that format is off. countdownSeconds must match
   GO_COUNTDOWN_SECONDS in functions/api/[[path]].js (the API enforces
   it server-side); frequencyCapSeconds must match GO_CAP_SECONDS. */
window.DRMAdConfig = {
  countdownSeconds: 8,
  frequencyCapSeconds: 600,
  socialBarScriptUrl: "https://bancadeltempoidea.org/14/07e13175ce2de4741e18f4b2284c9df3",
  popunderScriptUrl: "https://aarems.org/1/384565946eea2f2da4d6bd17fbd0e4c7"
};
