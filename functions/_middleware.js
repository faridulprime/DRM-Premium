/**
 * Global DRM page shell and shared UI preference assets.
 * API and other non-HTML responses pass through unchanged.
 */
const SHELL_CSS = '<link rel="stylesheet" href="/shared/site-shell.css?v=site-shell-ui-prefs-31">';
const PREF_CSS = '<link rel="stylesheet" href="/shared/ui-preferences.css?v=ui-controls-171-13">';
const PREF_SCHEMA = '<script src="/shared/ui-preference-schema.js?v=ui-dark-only-7"></script>';
const SETTINGS_SCRIPT = '<script src="/shared/user-settings.js?v=user-settings-09" defer></script>';
const SHELL_SCRIPT = '<script src="/shared/site-shell.js?v=site-shell-ui-prefs-18" defer></script>';

export async function onRequest(context) {
  const path = new URL(context.request.url).pathname;
  const known = new Set(["","admin","homepage","homepage-login","header","sidebar","upload","messages","notifications","emoji-picker","profile","public-profile","signup","live-users","poster-finder","drmfinder","ui-customization","DRM-AudioPlayer-v1.0","content-card","movie-card","content-detail","movie-detail","cast","search","shared","assets","audio","src","functions","migrations","docs","user","movies","index.html","favicon.ico","robots.txt","sitemap.xml"]);
  const seg = path.replace(/^\/+|\/+$/g, "");
  if (seg && !seg.includes("/") && !seg.includes(".") && !known.has(seg.toLowerCase())) {
    const url = new URL(context.request.url);
    url.pathname = "/public-profile/public-profile"; url.search = "?u=" + encodeURIComponent(seg);
    return context.env.ASSETS.fetch(new Request(url, context.request));
  }
  const pages = {"/":"/homepage/homepage","/index.html":"/homepage/homepage","/upload":"/upload/upload","/upload/":"/upload/upload","/messages":"/messages/messages","/messages/":"/messages/messages","/live-users":"/live-users/live-users","/profile":"/profile/profile","/signup":"/signup/signup","/poster-finder":"/upload/drmfinder","/poster-finder/":"/upload/drmfinder","/drmfinder":"/upload/drmfinder","/drmfinder/":"/upload/drmfinder","/ui-customization":"/ui-customization/ui-customization","/ui-customization/":"/ui-customization/ui-customization"};
  let response;
  if (pages[path]) {
    const url = new URL(context.request.url);
    url.pathname = pages[path];
    response = await context.env.ASSETS.fetch(new Request(url, context.request));
  } else {
    response = await context.next();
  }
  if (new URL(context.request.url).pathname.startsWith("/ui-customization")) {
    const ct = response.headers.get("content-type") || "";
    if (!ct.includes("text/html")) return response;
    let h = await response.text();
    if (!h.includes("/shared/user-settings.js")) h = h.replace("</body>", SETTINGS_SCRIPT + "</body>");
    const hd = new Headers(response.headers); hd.delete("content-length"); hd.delete("content-encoding");
    return new Response(h, { status: response.status, statusText: response.statusText, headers: hd });
  }
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) return response;

  let html = await response.text();
  if (html.includes("<!--DRM-HEADER-->") || html.includes("<!--DRM-HEADER-CSS-->") || html.includes("<!--DRM-SIDEBAR-->") || html.includes("<!--DRM-NOTIFICATIONS-->") || html.includes("<!--DRM-SEARCH-->") || html.includes("<!--DRM-MOVIE-CARD-->") || html.includes("<!--DRM-MOVIE-DETAIL-->") || html.includes("<!--DRM-CAST-->") || html.includes("<!--DRM-HOMEPAGE-LOGIN-->")) {
    const asset = async (p) => {
      const u = new URL(context.request.url); u.pathname = p; u.search = "";
      const r = await context.env.ASSETS.fetch(new Request(u, context.request));
      return r.ok ? await r.text() : "";
    };
    const [headerHtml, headerCss, sidebarHtml, notifHtml, searchHtml, movieCardHtml, movieDetailHtml, castHtml, homepageLoginHtml, mobileMenuHtml] = await Promise.all([asset("/header/header"), asset("/header/header.css"), asset("/sidebar/sidebar"), asset("/notifications/notifications"), asset("/search/search"), asset("/content-card/movie-card"), asset("/content-detail/movie-detail"), asset("/cast/cast"), asset("/homepage-login/homepage-login"), asset("/sidebar/mobile-main-menu/mobile-main-menu")]);
    if (headerHtml) html = html.replace("<!--DRM-HEADER-->", () => headerHtml);
    if (headerCss) html = html.replace("<!--DRM-HEADER-CSS-->", () => headerCss);
    if (sidebarHtml) html = html.replace("<!--DRM-SIDEBAR-->", () => sidebarHtml);
    if (mobileMenuHtml) html = html.replace("<!--DRM-MOBILE-MAIN-MENU-->", () => mobileMenuHtml);
    if (notifHtml) html = html.replace("<!--DRM-NOTIFICATIONS-->", () => notifHtml);
    if (searchHtml) html = html.replace("<!--DRM-SEARCH-->", () => searchHtml);
    if (movieCardHtml) html = html.replace("<!--DRM-MOVIE-CARD-->", () => movieCardHtml);
    if (movieDetailHtml) html = html.replace("<!--DRM-MOVIE-DETAIL-->", () => movieDetailHtml);
    if (castHtml) html = html.replace("<!--DRM-CAST-->", () => castHtml);
    if (homepageLoginHtml) html = html.replace("<!--DRM-HOMEPAGE-LOGIN-->", () => homepageLoginHtml);
  }
  html = html.replace(/(site-shell\.css\?v=)[^"'\s>]*/g, "$1site-shell-ui-prefs-31");
  html = html.replace(/(site-shell\.js\?v=)[^"'\s>]*/g, "$1site-shell-ui-prefs-18");
  html = html.replace(/(ui-preference-schema\.js\?v=)[^"'\s>]*/g, "$1ui-dark-only-7");
  html = html.replace(/(ui-preferences\.css\?v=)[^"'\s>]*/g, "$1ui-controls-171-13");

  if (!html.includes("/shared/site-shell.css")) {
    html = html.replace("</head>", SHELL_CSS + "</head>");
  }
  if (!html.includes("/shared/ui-preferences.css")) {
    const shellStyle = /<link\b[^>]*href=["'][^"']*\/assets\/css\/pages\/site-shell\.css[^"']*["'][^>]*>/i;
    html = shellStyle.test(html)
      ? html.replace(shellStyle, match => match + PREF_CSS)
      : html.replace("</head>", PREF_CSS + "</head>");
  }

  if (!html.includes("/shared/ui-preference-schema.js")) {
    const shellScript = /<script\b[^>]*src=["'][^"']*\/assets\/js\/pages\/site-shell\.js[^"']*["'][^>]*><\/script>/i;
    html = shellScript.test(html)
      ? html.replace(shellScript, match => PREF_SCHEMA + match)
      : html.replace("</body>", PREF_SCHEMA + SHELL_SCRIPT + "</body>");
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
