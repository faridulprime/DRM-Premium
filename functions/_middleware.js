/**
 * Global DRM page shell assets.
 * API and other non-HTML responses pass through unchanged.
 */
const SHELL_CSS = '<link rel="stylesheet" href="/shared/site-shell.css?v=site-shell-53-dragfix">';
/* Shared helpers (DRMUtils.esc / DRMUtils.timeAgo). Classic script in
   <head> on purpose: it must execute before every page/component
   script — defer, classic, and the public-profile inline script
   alike. Bump this version after editing shared/utils.js. */
const UTILS_SCRIPT = '<script src="/shared/utils.js?v=utils-5-layout10c"></script>';
const SETTINGS_SCRIPT = '<script src="/shared/user-settings.js?v=uset-18-overlay" defer></script>';
const SHELL_SCRIPT = '<script src="/shared/site-shell.js?v=site-shell-23-sw-cleanup" defer></script>';

/* 10B (gallery site-big-errors-10): internal repo paths are never
   public. Deploy exclusion (scripts/build-pages.mjs) keeps them out
   of the output; this is the second layer if they are ever served
   from the repo root again. Public assets (.js/.css/.html/.json/
   images/audio), /api/*, /telegram and /go are unaffected. */
const INTERNAL_PREFIXES = ["/migrations", "/docs", "/telegram-bot", "/functions", "/scripts", "/dist"];
function isInternalPath(path) {
  let p = path;
  try { p = decodeURIComponent(path); } catch (e) { /* keep raw path */ }
  p = p.toLowerCase().replace(/\/{2,}/g, "/");
  if (/\.(md|sql)\/?$/.test(p)) return true;
  return INTERNAL_PREFIXES.some((pre) => p === pre || p.startsWith(pre + "/"));
}

export async function onRequest(context) {
  const path = new URL(context.request.url).pathname;
  if (isInternalPath(path)) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain", "cache-control": "no-store" } });
  if (path === "/sitemap.xml") return sitemapXml(context);
  if (path.startsWith("/sound-effect/") && path.endsWith(".ogg")) return base64Asset(context, "audio/ogg");
  if (path === "/og-image.png" || path === "/apple-touch-icon.png" || path === "/developer/cover.png" || path === "/developer/maintenance-cover.png") return base64Asset(context, "image/png");
  if (path.startsWith("/title/")) return titlePage(context, path);
  const known = new Set(["","admin","homepage","brand","toast-popup","header","sidebar","upload","messages","notifications","emoji-picker","profile","profile-menu","profile-complete-bar","site-builder","public-profile","dropdown","signup","poster-finder","drmfinder","DRM-AudioPlayer-v1.0","content-card","content-detail","cast","go","ad-gateway","telegram","stats","dmca","terms","privacy","legal","title","content","search","developer","shared","sound-effect","assets","audio","src","functions","migrations","docs","user","movies","index.html","favicon.ico","robots.txt","sitemap.xml"]);
  const seg = path.replace(/^\/+|\/+$/g, "");
  const pages = {"/":"/homepage/homepage","/index.html":"/homepage/homepage","/upload":"/upload/Desktop-Upload/desktop-upload","/upload/":"/upload/Desktop-Upload/desktop-upload","/go":"/ad-gateway/go","/go/":"/ad-gateway/go","/stats":"/stats/stats","/stats/":"/stats/stats","/dmca":"/legal/dmca","/dmca/":"/legal/dmca","/terms":"/legal/terms","/terms/":"/legal/terms","/privacy":"/legal/privacy","/privacy/":"/legal/privacy","/messages":"/messages/messages","/messages/":"/messages/messages","/profile":"/profile/profile","/signup":"/signup/signup","/developer":"/developer/developer","/developer/":"/developer/developer","/poster-finder":"/upload/poster-finder/poster-finder","/poster-finder/":"/upload/poster-finder/poster-finder","/drmfinder":"/upload/poster-finder/poster-finder","/drmfinder/":"/upload/poster-finder/poster-finder","/upload/drmfinder":"/upload/poster-finder/poster-finder","/upload/drmfinder/":"/upload/poster-finder/poster-finder","/upload/drmfinder.html":"/upload/poster-finder/poster-finder"};
  let response;
  if (seg && !seg.includes("/") && !seg.includes(".") && !known.has(seg.toLowerCase())) {
    /* Real 404 for reserved names and usernames that do not exist,
       so search engines never index empty profile pages. If D1 is
       unavailable, fall through and serve the profile page rather
       than 404ing real users. */
    const reserved = new Set(["api","owner","moderator","drmpremium","drm_premium","support","help","official","system","public","index","favicon","robots","sitemap"]);
    if (reserved.has(seg.toLowerCase())) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } });
    try {
      const row = await context.env.DB.prepare("SELECT id FROM users WHERE lower(username)=?").bind(seg.toLowerCase()).first();
      if (!row) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } });
    } catch (e) { /* DB unavailable: serve profile page */ }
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
  if (html.includes("<!--DRM-HEADER-->") || html.includes("<!--DRM-HEADER-CSS-->") || html.includes("<!--DRM-SIDEBAR-->") || html.includes("<!--DRM-NOTIFICATIONS-->") || html.includes("<!--DRM-SEARCH-->") || html.includes("<!--DRM-CONTENT-CARD-->") || html.includes("<!--DRM-CONTENT-DETAIL-->") || html.includes("<!--DRM-CAST-->") || html.includes("<!--DRM-AUTH-PANEL-->") || html.includes("<!--DRM-TOAST-POPUP-->") || html.includes("<!--DRM-AUDIO-PLAYER-->") || html.includes("<!--DRM-ONLINE-PEOPLE-->") || html.includes("<!--DRM-PROFILE-MENU-->") || html.includes("<!--DRM-PROFILE-COMPLETE-BAR-->")) {
    const asset = async (p) => {
      const u = new URL(context.request.url); u.pathname = p; u.search = "";
      const r = await context.env.ASSETS.fetch(new Request(u, context.request));
      return r.ok ? await r.text() : "";
    };
    const [headerHtml, headerCss, sidebarHtml, notifHtml, searchHtml, contentCardHtml, contentDetailHtml, castHtml, authPanelHtml, mobileMenuHtml, toastHtml, audioPlayerHtml, onlinePeopleHtml, profileMenuHtml, profileCompleteBarHtml] = await Promise.all([asset("/header/header"), asset("/header/header.css"), asset("/sidebar/desktop-sidebar/desktop-sidebar"), asset("/notifications/notifications"), asset("/search/search"), asset("/content-card/content-card"), asset("/content-detail/content-detail"), asset("/cast/cast"), asset("/signup/auth-panel"), asset("/sidebar/mobile-sidebar/mobile-sidebar"), asset("/toast-popup/toast-popup"), asset("/DRM-AudioPlayer-v1.0/audio-player"), asset("/messages/online-people/online-people"), asset("/profile-menu/profile-menu"), asset("/profile-complete-bar/profile-complete-bar")]);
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
    if (authPanelHtml) html = html.replace("<!--DRM-AUTH-PANEL-->", () => path.startsWith("/upload") ? "" : authPanelHtml);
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
  html = html.replace(/(site-shell\.css\?v=)[^"'\s>]*/g, "$1site-shell-53-dragfix");
  html = html.replace(/(site-shell\.js\?v=)[^"'\s>]*/g, "$1site-shell-23-sw-cleanup");
  html = html.replace(/(\/shared\/utils\.js\?v=)[^"'\s>]*/g, "$1utils-03");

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

/* SEO title pages: /title/<slug>-<id> for every category (Movie,
   Anime, Web Series, TV Show, future categories). Server-rendered
   meta/OG/JSON-LD so search engines and shares see real content;
   download buttons carry the same signed /go gateway tokens as the
   homepage (raw links never exposed). */
function slugify(t){return String(t||"title").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"title"}
function titlePath(title,id){return "/title/"+slugify(title)+"-"+id}
function escHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function goTokenMw(env,linkId){
  const payload="v1."+linkId+".link."+Math.floor(Date.now()/1000);
  const secret=String(env.SESSION_SECRET||"drm-go-gateway");
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload));
  const b64=btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  return payload+"."+b64;
}
async function titlePage(context,path){
  const raw=decodeURIComponent(path.slice(7)).replace(/\/+$/,"");
  const id=(raw.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i)||[])[1]||raw.split("-").pop();
  let v=null,links=[];
  try{
    v=await context.env.DB.prepare("SELECT id,title,category,thumbnail_url,description,release_date,rating,storyline,runtime,cast_json,created_at FROM videos WHERE id=? AND published=1 AND COALESCE(approval_status,'approved')='approved'").bind(id).first();
    if(v){try{links=(await context.env.DB.prepare("SELECT id,quality,size FROM video_links WHERE video_id=? ORDER BY sort_order").bind(id).all()).results||[];}catch(e){links=(await context.env.DB.prepare("SELECT id,quality FROM video_links WHERE video_id=? ORDER BY sort_order").bind(id).all()).results||[];}}
  }catch(e){}
  if(!v)return new Response("Not found",{status:404,headers:{"content-type":"text/plain"}});
  const base="https://drmpremium.bond",canon=base+titlePath(v.title,v.id);
  const year=v.release_date?String(v.release_date).slice(0,4):"";
  const cat=v.category||"Content";
  const desc=(v.storyline||v.description||"").replace(/\s+/g," ").slice(0,300)||("Watch and download "+v.title+(year?" ("+year+")":"")+" — "+cat+" on DRM– Premium.");
  const poster=v.thumbnail_url||base+"/favicon.svg";
  const keywords=[v.title,(year?v.title+" "+year:""),v.title+" download",(year?v.title+" "+year+" download":""),cat+" download","Free "+cat+" Download","drmpremium","DRM Premium","DRM– Premium","Free Movie Download","Free Anime Download","Web Series Download"].filter(Boolean).join(", ");
  const type=/series|show|anime|tv/i.test(cat)?"TVSeries":(/movie|film/i.test(cat)?"Movie":"CreativeWork");
  let cast=[];try{cast=JSON.parse(v.cast_json||"[]")}catch(e){}
  const ld={"@context":"https://schema.org","@type":type,name:v.title,url:canon,image:poster,description:desc,genre:cat,keywords:keywords,
    ...(year?{datePublished:v.release_date}:{}),
    ...(v.rating?{aggregateRating:{"@type":"AggregateRating",ratingValue:v.rating,bestRating:10,ratingCount:1}}:{}),
    ...(cast.length?{actor:cast.slice(0,10).map(c=>({"@type":"Person",name:c.name||c}))}:{})};
  /* 5A Compact Hero + Sticky Download Bar (gallery uiux-errors-10g):
     compact 96x144 hero, synopsis/cast below, and the download bar
     sticky at the bottom — highest quality green with DOWNLOAD,
     the rest dark, quality + size inside every pill (empty size =
     quality only), same signed /go links as before. The old
     300px-grid / all-green / size-less rules are deleted, not
     overridden. Quality rank mirrors content-detail. */
  const meta={};for(const part of String(v.description||"").split("|")){const i=part.indexOf(":");if(i>0){const k=part.slice(0,i).trim().toLowerCase(),val=part.slice(i+1).trim();if(val&&val!=="\u2014")meta[k]=val;}}
  const genre=meta.genre||cat,audio=meta.audio||meta.language||"",runtime=v.runtime||meta.runtime||"";
  const qualityRank=q=>{const t=String(q||"").toUpperCase();const base=t.includes("4K")||t.includes("2160")?2160:t.includes("2K")||t.includes("1440")?1440:t.includes("1080")?1080:t.includes("720")?720:t.includes("480")?480:t.includes("360")?360:0;return base+(t.includes("HEVC")?1:0);};
  const sortedLinks=[...links].sort((a,b)=>qualityRank(b.quality)-qualityRank(a.quality));
  const topRank=sortedLinks.length?qualityRank(sortedLinks[0].quality):0;
  const dl=await Promise.all(sortedLinks.map(async l=>{
    const best=topRank>0&&qualityRank(l.quality)===topRank,q=escHtml(l.quality||"Video"),size=l.size?" <b>"+escHtml(l.size)+"</b>":"";
    return '<a class="dl'+(best?" best":"")+'" href="/go?t='+await goTokenMw(context.env,l.id)+'" aria-label="Download '+q+(l.size?" ("+escHtml(l.size)+")":"")+'">'+(best?"\u2b07 DOWNLOAD ":"")+q+size+'</a>';
  }));
  const qualityBadges=[...new Set(sortedLinks.map(l=>l.quality).filter(Boolean))].map((q,i)=>'<span class="badge'+(i===0&&topRank>0?" g":"")+'">'+escHtml(q)+'</span>').join(" ");
  const castNames=cast.slice(0,10).map(c=>c.name||c).filter(Boolean);
  const heroMeta=[v.rating?"\u2605 "+v.rating:"",genre].filter(Boolean).join(" \u00b7 ");
  const heroMeta2=[runtime,audio].filter(Boolean).join(" \u00b7 ");
  const creditLines=[castNames.length?"Cast: "+castNames.join(", "):"",meta.director?"Director: "+meta.director:"",meta.country?"Country: "+meta.country:""].filter(Boolean);
  const html='<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    +'<title>'+escHtml(v.title)+(year?' ('+year+')':'')+' — '+escHtml(cat)+' Download | DRM– Premium</title>'
    +'<meta name="description" content="'+escHtml(desc)+'"><meta name="keywords" content="'+escHtml(keywords)+'"><link rel="canonical" href="'+canon+'">'
    +'<meta property="og:type" content="video.movie"><meta property="og:title" content="'+escHtml(v.title)+'"><meta property="og:description" content="'+escHtml(desc)+'"><meta property="og:image" content="'+escHtml(poster)+'"><meta property="og:url" content="'+canon+'">'
    +'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+escHtml(v.title)+'"><meta name="twitter:image" content="'+escHtml(poster)+'">'
    +'<script type="application/ld+json">'+JSON.stringify(ld).replace(/</g,"\\u003c")+'</script>'
    +'<style>*{box-sizing:border-box}html{-webkit-tap-highlight-color:transparent}a{-webkit-tap-highlight-color:transparent;touch-action:manipulation}body{margin:0;background:#1c1c1d;color:#f4f4f5;font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif}.wrap{max-width:980px;margin:0 auto;padding:28px 20px 0}.hero{display:flex;align-items:center;gap:10px;margin-top:18px}.poster{width:96px;height:144px;border-radius:11px;flex:none;object-fit:cover;background:#252728}.hero-copy{flex:1;min-width:0}h1{margin:0;font-size:18px;font-weight:700;line-height:1.35}.muted{color:#a7a9ad;font-size:13px;line-height:1.55}.badge{font-size:11px;font-weight:750;padding:3px 8px;border-radius:999px;background:rgba(90,167,255,.16);color:#8fc2ff}.badge.g{background:rgba(0,230,118,.14);color:#00e676}.syn{color:#a7a9ad;font-size:13px;line-height:1.55;margin:14px 0 0}.credits{color:#a7a9ad;font-size:13px;line-height:1.55;margin:10px 0 0}.open{display:inline-block;margin-top:14px;color:#5aa7ff;font-size:13px}.stickybar{position:sticky;bottom:0;margin:14px -20px 0;padding:12px 20px;background:rgba(37,39,40,.9);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border-top:1px solid rgba(255,255,255,.1)}.dlrow{display:flex;gap:8px;flex-wrap:wrap}.dl{display:inline-flex;gap:8px;align-items:center;background:#333536;color:#fff;border:1px solid rgba(255,255,255,.12);padding:10px 14px;border-radius:999px;font-weight:750;font-size:13px;text-decoration:none}.dl b{color:#b8babd;font-weight:600}.dl.best{background:#00e676;color:#04150b;border-color:#00e676}.dl.best b{color:#0a3d22}</style></head><body><main class="wrap">'
    +'<link rel="stylesheet" href="/brand/brand-title.css?v=brand-8"><a class="brand-title" href="/" aria-label="DRM– Premium. &lt;/&gt; — Homepage"><span class="bt-sr">DRM– Premium. &lt;/&gt;</span><span class="bt-vis" aria-hidden="true"><span class="lt" style="animation-delay:0.00s">D</span><span class="lt" style="animation-delay:0.09s">R</span><span class="lt" style="animation-delay:0.18s">M</span><span class="lt" style="animation-delay:0.27s">–</span> <span class="lt" style="animation-delay:0.54s">P</span><span class="lt" style="animation-delay:0.63s">r</span><span class="lt" style="animation-delay:0.72s">e</span><span class="lt" style="animation-delay:0.81s">m</span><span class="lt" style="animation-delay:0.90s">i</span><span class="lt" style="animation-delay:0.99s">u</span><span class="lt" style="animation-delay:1.08s">m</span><span class="lt" style="animation-delay:1.17s">.</span><span class="bt-c">&lt;/&gt;</span></span></a>'
    +'<div class="hero"><img class="poster" src="'+escHtml(poster)+'" alt="'+escHtml(v.title)+' poster"><div class="hero-copy">'
    +'<h1>'+escHtml(v.title)+(year?' ('+year+')':'')+'</h1>'
    +(heroMeta?'<div class="muted">'+escHtml(heroMeta)+'</div>':"")
    +(heroMeta2?'<div class="muted">'+escHtml(heroMeta2)+'</div>':"")
    +(qualityBadges?'<div class="muted">'+qualityBadges+'</div>':"")
    +'</div></div>'
    +'<p class="syn">'+escHtml(desc)+'</p>'
    +(creditLines.length?'<p class="credits">'+creditLines.map(escHtml).join("<br>")+'</p>':"")
    +'<a class="open" href="/?v='+encodeURIComponent(v.id)+'">Open in DRM– Premium →</a>'
    +'<div class="stickybar"><div class="dlrow">'+(dl.length?dl.join(""):'<span class="muted">No download link has been added for this title yet.</span>')+'</div></div>'
    +'</main></body></html>';
  return new Response(html,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"public, max-age=300"}});
}

/* Dynamic sitemap: static pages + every published/approved content
   deep link (/?v=<id>, opened by homepage.js). Falls back to the
   static list if D1 is unavailable — never a 500 for crawlers. */
async function sitemapXml(context) {
  const base = "https://drmpremium.bond";
  const urls = [
    { loc: base + "/", freq: "daily", pri: "1.0" },
    { loc: base + "/signup", freq: "monthly", pri: "0.5" },
    { loc: base + "/developer", freq: "weekly", pri: "0.8" },
    { loc: base + "/terms", freq: "monthly", pri: "0.3" },
    { loc: base + "/privacy", freq: "monthly", pri: "0.3" },
    { loc: base + "/dmca", freq: "monthly", pri: "0.3" }
  ];
  try {
    const rows = (await context.env.DB.prepare(
      "SELECT id, title, COALESCE(updated_at, created_at) AS ts FROM videos WHERE published=1 AND COALESCE(approval_status,'approved')='approved' ORDER BY created_at DESC LIMIT 5000"
    ).all()).results || [];
    for (const v of rows) {
      const d = v.ts ? new Date(Number(v.ts)) : null;
      urls.push({ loc: base + titlePath(v.title, v.id), freq: "weekly", pri: "0.8",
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

/* Sound effects and the brand PNGs (og-image / apple-touch-icon)
   are stored base64-encoded (the GitHub tooling here cannot push
   binary); decode to the real bytes at serve time. */
async function base64Asset(context, contentType) {
  const url = new URL(context.request.url); url.search = "";
  const r = await context.env.ASSETS.fetch(new Request(url, context.request));
  if (!r.ok) return r;
  try {
    const b64 = (await r.text()).trim();
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Response(bytes, { headers: { "content-type": contentType, "cache-control": "public, max-age=86400" } });
  } catch (e) { return r; }
}
