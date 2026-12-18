/**
 * Global DRM page shell assets.
 * API and other non-HTML responses pass through unchanged.
 */
const SHELL_CSS = '<link rel="stylesheet" href="/shared/site-shell.css?v=site-shell-42">';
/* Shared helpers (DRMUtils.esc / DRMUtils.timeAgo). Classic script in
   <head> on purpose: it must execute before every page/component
   script — defer, classic, and the public-profile inline script
   alike. Bump this version after editing shared/utils.js. */
const UTILS_SCRIPT = '<script src="/shared/utils.js?v=utils-02"></script>';
const SETTINGS_SCRIPT = '<script src="/shared/user-settings.js?v=user-settings-18" defer></script>';
const SHELL_SCRIPT = '<script src="/shared/site-shell.js?v=site-shell-20" defer></script>';

export async function onRequest(context) {
  const path = new URL(context.request.url).pathname;
  if (path === "/sitemap.xml") return sitemapXml(context);
  const known = new Set(["","admin","homepage","homepage-login","brand","toast-popup","header","sidebar","upload","messages","notifications","emoji-picker","profile","profile-menu","public-profile","dropdown","signup","poster-finder","drmfinder","DRM-AudioPlayer-v1.0","content-card","content-detail","cast","go","ad-gateway","stats","dmca","terms","privacy","legal","search","shared","assets","audio","src","functions","migrations","docs","user","movies","index.html","favicon.ico","robots.txt","sitemap.xml"]);
  const seg = path.replace(/^\/+|\/+$/g, "");
  const pages = {"/":"/homepage/homepage","/index.html":"/homepage/homepage","/upload":"/upload/Desktop-Upload/desktop-upload","/upload/":"/upload/Desktop-Upload/desktop-upload","/go":"/ad-gateway/go","/go/":"/ad-gateway/go","/stats":"/stats/stats","/stats/":"/stats/stats","/dmca":"/dmca/dmca","/dmca/":"/dmca/dmca","/terms":"/legal/terms","/terms/":"/legal/terms","/privacy":"/legal/privacy","/privacy/":"/legal/privacy","/messages":"/messages/messages","/messages/":"/messages/messages","/profile":"/profile/profile","/signup":"/signup/signup","/poster-finder":"/upload/poster-finder/poster-finder","/poster-finder/":"/upload/poster-finder/poster-finder","/drmfinder":"/upload/poster-finder/poster-finder","/drmfinder/":"/upload/poster-finder/poster-finder","/upload/drmfinder":"/upload/poster-finder/poster-finder","/upload/drmfinder/":"/upload/poster-finder/poster-finder","/upload/drmfinder.html":"/upload/poster-finder/poster-finder"};
  let response;
  if (seg && !seg.includes("/") && !seg.includes(".") && !known.has(seg.toLowerCase())) {
    /* Public profile (/<username>): fetch the page, then fall through to the
       placeholder injection below. Returning the asset response directly
       here left <!--DRM-SIDEBAR--> unreplaced, so the menu button had no
       drawer to open (and toast/settings/shell assets were never added). */
    const url = new URL(context.request.url);
    url.pathname = "/public-profile/public-profile"; url.search = "?u=" + encodeURIComponent(seg);
    response = await context.env.ASSETS.fetch(new Request(url, context.request));
  } else if (pages[path]) {
    const url = new URL(context.request.url);
    url.pathname = pages[path];
    response = await context.env.ASSETS.fetch(new Request(url, context.request));
  } else {
    response = await context.next();
  }
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) return response;

  let html = await response.text();
  if (html.includes("<!--DRM-HEADER-->") || html.includes("<!--DRM-HEADER-CSS-->") || html.includes("<!--DRM-SIDEBAR-->") || html.includes("<!--DRM-NOTIFICATIONS-->") || html.includes("<!--DRM-SEARCH-->") || html.includes("<!--DRM-CONTENT-CARD-->") || html.includes("<!--DRM-CONTENT-DETAIL-->") || html.includes("<!--DRM-CAST-->") || html.includes("<!--DRM-HOMEPAGE-LOGIN-->") || html.includes("<!--DRM-TOAST-POPUP-->") || html.includes("<!--DRM-AUDIO-PLAYER-->") || html.includes("<!--DRM-ONLINE-PEOPLE-->") || html.includes("<!--DRM-PROFILE-MENU-->") || html.includes("<!--DRM-PROFILE-COMPLETE-BAR-->")) {
    const asset = async (p) => {
      const u = new URL(context.request.url); u.pathname = p; u.search = "";
      const r = await context.env.ASSETS.fetch(new Request(u, context.request));
      return r.ok ? await r.text() : "";
    };
    const [headerHtml, headerCss, sidebarHtml, notifHtml, searchHtml, contentCardHtml, contentDetailHtml, castHtml, homepageLoginHtml, mobileMenuHtml, toastHtml, audioPlayerHtml, onlinePeopleHtml, profileMenuHtml, profileCompleteBarHtml] = await Promise.all([asset("/header/header"), asset("/header/header.css"), asset("/sidebar/desktop-sidebar/desktop-sidebar"), asset("/notifications/notifications"), asset("/search/search"), asset("/content-card/content-card"), asset("/content-detail/content-detail"), asset("/cast/cast"), asset("/homepage-login/homepage-login"), asset("/sidebar/mobile-sidebar/mobile-sidebar"), asset("/toast-popup/toast-popup"), asset("/DRM-AudioPlayer-v1.0/audio-player"), asset("/messages/online-people/online-people"), asset("/profile/profile-menu"), asset("/profile/profile-complete-bar")]);
    if (headerHtml) html = html.replace("<!--DRM-HEADER-->", () => headerHtml);
    if (headerCss) html = html.replace("<!--DRM-HEADER-CSS-->", () => headerCss.split("/* Component ownership phase 1")[0]);
    if (sidebarHtml) html = html.replace("<!--DRM-SIDEBAR-->", () => sidebarHtml);
    if (profileMenuHtml) html = html.replace("<!--DRM-PROFILE-MENU-->", () => profileMenuHtml);
    if (profileCompleteBarHtml) html = html.replace("<!--DRM-PROFILE-COMPLETE-BAR-->", () => profileCompleteBarHtml);
    if (mobileMenuHtml) html = html.replace("<!--DRM-MOBILE-SIDEBAR-->", () => mobileMenuHtml);
    if (notifHtml) html = html.replace("<!--DRM-NOTIFICATIONS-->", () => notifHtml);
    if (searchHtml) html = html.replace("<!--DRM-SEARCH-->", () => searchHtml);
    if (contentCardHtml) html = html.replace("<!--DRM-CONTENT-CARD-->", () => contentCardHtml);
    if (contentDetailHtml) html = html.replace("<!--DRM-CONTENT-DETAIL-->", () => contentDetailHtml);
    if (castHtml) html = html.replace("<!--DRM-CAST-->", () => castHtml);
    if (homepageLoginHtml) html = html.replace("<!--DRM-HOMEPAGE-LOGIN-->", () => homepageLoginHtml);
    if (toastHtml) html = html.replace("<!--DRM-TOAST-POPUP-->", () => toastHtml);
    /* After the header injection above, so the placeholder inside
       header/header.html (homepage) and the one in the public-profile
       header both resolve to the same player fragment. */
    if (audioPlayerHtml) html = html.replaceAll("<!--DRM-AUDIO-PLAYER-->", () => audioPlayerHtml);
    /* Online People fragment is split: the list view goes inside the Chats
       panel, the account sheet / Block List / dialog go outside it. */
    if (onlinePeopleHtml) {
      const [opView, opOverlays] = onlinePeopleHtml.split("<!--DRM-ONLINE-PEOPLE-SPLIT-->");
      html = html.replace("<!--DRM-ONLINE-PEOPLE-->", () => opView || "");
      html = html.replace("<!--DRM-ONLINE-PEOPLE-OVERLAYS-->", () => opOverlays || "");
    }
  }
  html = html.replace(/(site-shell\.css\?v=)[^"'\s>]*/g, "$1site-shell-42");
  html = html.replace(/(site-shell\.js\?v=)[^"'\s>]*/g, "$1site-shell-20");
  html = html.replace(/(\/shared\/utils\.js\?v=)[^"'\s>]*/g, "$1utils-02");

  if (!html.includes("/shared/site-shell.css")) {
    html = html.replace("</head>", SHELL_CSS + "</head>");
  }
  if (!html.includes("/shared/utils.js")) {
    html = html.replace("</head>", UTILS_SCRIPT + "</head>");
  }
  if (!html.includes("/shared/site-shell.js")) {
    html = html.replace("</body>", SHELL_SCRIPT + "</body>");
  }
  if (!html.includes("/shared/user-settings.js")) {
    html = html.replace("</body>", SETTINGS_SCRIPT + "</body>");
  }

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  return new Response(html, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

/* Dynamic sitemap: static pages + every published/approved content
   deep link (/?v=<id>, opened by homepage.js). Falls back to the
   static list if D1 is unavailable — never a 500 for crawlers. */
async function sitemapXml(context) {
  const base = "https://drmpremium.bond";
  const urls = [
    { loc: base + "/", freq: "daily", pri: "1.0" },
    { loc: base + "/signup", freq: "monthly", pri: "0.5" },
    { loc: base + "/terms", freq: "monthly", pri: "0.3" },
    { loc: base + "/privacy", freq: "monthly", pri: "0.3" },
    { loc: base + "/dmca", freq: "monthly", pri: "0.3" }
  ];
  try {
    const rows = (await context.env.DB.prepare(
      "SELECT id, COALESCE(updated_at, created_at) AS ts FROM videos WHERE published=1 AND COALESCE(approval_status,'approved')='approved' ORDER BY created_at DESC LIMIT 5000"
    ).all()).results || [];
    for (const v of rows) {
      const d = v.ts ? new Date(Number(v.ts)) : null;
      urls.push({ loc: base + "/?v=" + encodeURIComponent(v.id), freq: "weekly", pri: "0.8",
        mod: d && !isNaN(d) ? d.toISOString().slice(0, 10) : "" });
    }
  } catch (e) { /* static list only */ }
  const body = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => "  <url><loc>" + u.loc.replace(/&/g, "&amp;") + "</loc>" +
      (u.mod ? "<lastmod>" + u.mod + "</lastmod>" : "") +
      "<changefreq>" + u.freq + "</changefreq><priority>" + u.pri + "</priority></url>").join("\n") +
    "\n</urlset>\n";
  return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
