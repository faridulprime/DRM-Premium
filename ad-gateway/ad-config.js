/* Ad config — the ONE place ad settings live (2026-12-18).
   Adsterra: socialBarScriptUrl loads on the homepage and public
   profiles via social-bar.js; popunderScriptUrl, nativeScriptUrl and
   bannerScriptUrl load ONLY on the /go gateway via go.js, and only
   on a real countdown wait (never staff / cap window).
   detailBanner* is the 300x250 banner in the desktop content-detail
   left column under the poster (detail-ad.js; desktop only, staff
   bypass, injected once per detail open).
   Monetag: monetagInPagePush loads with the Social Bar on the
   homepage and public profiles; monetagVignette and
   monetagOnClick load ONLY on /go on a real wait (OnClick also
   device-capped once per frequencyCapSeconds). Each Monetag entry
   is the dataset.zone pattern: { zone, src }.
   Empty string / empty zone = that format is off.
   countdownSeconds must match GO_COUNTDOWN_SECONDS in
   functions/api/[[path]].js (the API enforces it server-side);
   frequencyCapSeconds must match GO_CAP_SECONDS. */
window.DRMAdConfig = {
  countdownSeconds: 8,
  frequencyCapSeconds: 600,
  socialBarScriptUrl: "" /* OFF 2026-12-19 owner order: no popup-style ads on homepage; ad cards replace them */,
  popunderScriptUrl: "https://aarems.org/1/384565946eea2f2da4d6bd17fbd0e4c7",
  nativeScriptUrl: "https://bancadeltempoidea.org/21/4e154dfafaffadf41841be53c01280dc",
  nativeContainerId: "container-4e154dfafaffadf41841be53c01280dc",
  bannerScriptUrl: "https://bancadeltempoidea.org/22/a44b71e8df5f8e7663af124ca725edc4",
  bannerKey: "a44b71e8df5f8e7663af124ca725edc4",
  bannerWidth: 728,
  bannerHeight: 90,
  detailBannerScriptUrl: "https://bancadeltempoidea.org/22/b72fc89b0a69fd9a6aa7edd025a69800",
  detailBannerKey: "b72fc89b0a69fd9a6aa7edd025a69800",
  sideBannerScriptUrl: "https://bancadeltempoidea.org/22/34c5347877ae79476a61b3a8421e8e36",
  sideBannerKey: "34c5347877ae79476a61b3a8421e8e36",
  sideBannerWidth: 160,
  sideBannerHeight: 600,
  detailBannerWidth: 300,
  detailBannerHeight: 250,
  monetagInPagePush: { zone: "", src: "" } /* OFF 2026-12-19 owner order, same reason */,
  monetagVignette: { zone: "12519369", src: "https://n6wxm.com/vignette.min.js" },
  monetagOnClick: { zone: "12519371", src: "https://al5sm.com/tag.min.js" },
  /* Homepage ad cards (ad-cards.js): one entry per provider, rotated
     per slot + per page load. type "banner" = atOptions iframe
     (key/script/width/height); type "script" = plain zone script
     (script, optional zone/containerId). Empty = no ad cards. */
  /* Only providers that actually fill are in rotation (owner report
     2026-12-19: two blank, unclickable cards). Held out until they
     fill: Adsterra 160x300 (key aa64b122ab001595b1d85419a9d1be98,
     no fill seen) and ExoClick zone 6141190 (compliance review
     pending). Re-add each here once it serves creative. */
  adCardProviders: [
    { name: "JuicyAds", type: "juicyads", zoneid: "1140397" },
    { name: "JuicyAds 2", type: "juicyads", zoneid: "1140399" },
    { name: "JuicyAds 3", type: "juicyads", zoneid: "1140400" },
    { name: "ClickAdilla", type: "clickadilla", admpid: "476640", bannerid: "1510495" },
    { name: "ClickAdilla B", type: "clickadilla", admpid: "476640", bannerid: "1510496" }
  ]
};
