/* Ad gateway config — the ONE place ad settings live.
   Paste the Adsterra (or Monetag) script URLs here when the account
   exists; empty string = no ad script loads and the gateway is just a
   countdown. countdownSeconds must match GO_COUNTDOWN_SECONDS in
   functions/api/[[path]].js (the API enforces it server-side). */
window.DRMAdConfig = {
  countdownSeconds: 8,
  frequencyCapSeconds: 600,
  interstitialScriptUrl: "",
  socialBarScriptUrl: ""
};
