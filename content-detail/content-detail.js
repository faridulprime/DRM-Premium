/* DRM-Premium content detail — V2 details picks 2026-12-15: PC design 09 Organic Leaf
   (th-leaf sheet), mobile design 19 Bubble Pop sheet (th-clay).
   Edit pen: card-edit-pen-10 gallery pick 2026-12-26 — pen design
   02 Brand Green Disc (top-right, left of close; Admin own card,
   Moderator/Owner any card, decided by the API's can_edit).
   uiux-errors-10 picks 2026-12-26: 2A History-Aware Glass Sheet
   (one pushed history entry per sheet session; browser Back closes
   the sheet and restores the page scroll; programmatic close goes
   through history.back(); a Forward landing on the detail entry is
   cleaned in place, never reopened — no back-button trap) and 3B
   Hero Action Glass Panel (the download panel sits under the title,
   before storyline; full-width quality rows, highest quality green,
   honest unavailable state when no link exists).
   content-detail.css switches sheet <=760px.
   Interface: window.DRMContentDetail {open,close,init,html}.
   Dependencies (classic scripts, shared global scope, resolved at call
   time): homepage.js's $, releaseLabel(), shared
   DRMUtils.esc() (shared/utils.js), drmDialogOpen(),
   drmDialogClose(), bindDialogScroll(), videos cache (fetched
   catalogue pages only — 1A server pagination).
   Data: light fields from a GET /api/videos page plus heavy fields
   (full cast, download links) fetched from GET /api/videos/:id
   when the detail opens — title, category, rating,
   release_date, actor_name/actor_photo, storyline, runtime, cast[]
   ({name,character,photo}; cast_json parsed server-side, parsed here
   too as fallback), video_links[] ({id,quality,go} — signed /go gateway path, never the raw URL), and
   description which upload composes as
   "Country: X | Genre: Y | Audio: Z | Cast: W | Runtime: R" (parsed).
   Sections render only when their data exists — no hollow columns.
   The 3B download panel always renders: loading pill while the
   detail record loads, quality rows when links exist, otherwise an
   honest unavailable / couldn't-load state (never a fake button). */
(function(){
let detailClosing=false,detailOpener=null,lastRelated=[];
/* 2A history session: token of the one pushed entry for the open
   sheet (related-title switches replaceState inside it, so Back
   always closes the sheet, never steps through related titles),
   the page scroll saved on open, and a pending flag for a
   programmatic close waiting on its popstate. */
let detailHistoryToken=null,detailSavedScroll=null,detailHistorySeq=0,detailHistoryClosePending=false;
function detailHistoryState(token){
 const s=history.state;
 const base=s&&typeof s==="object"&&!Array.isArray(s)?{...s}:{};
 if(token)base.drmDetail=token;else delete base.drmDetail;
 return Object.keys(base).length?base:null;
}
/* Clean the current entry: drop ?v= and the detail marker, keep any
   other params/state (filters, search) untouched. */
function stripDetailEntry(){
 const u=new URL(location);u.searchParams.delete("v");
 history.replaceState(detailHistoryState(null),"",u);
}
function restoreDetailScroll(){
 if(detailSavedScroll)window.scrollTo(detailSavedScroll.x,detailSavedScroll.y);
 detailSavedScroll=null;
}
/* Own poster fallback (same rule as content-card): stored thumbnail,
   else placeholder. Defined here so detail never depends on
   another component's private helper. */
function thumb(v){return v.thumbnail_url||"https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM";}

function parseDesc(v){
 const out={};
 const d=String(v.description||"");
 if(!d.includes("|")){ if(d.trim())out.storyline=d.trim(); return out; }
 for(const part of d.split("|")){
  const i=part.indexOf(":");
  if(i<0)continue;
  const k=part.slice(0,i).trim().toLowerCase(), val=part.slice(i+1).trim();
  if(!val||val==="—")continue;
  if(k==="country")out.country=val;
  else if(k==="genre")out.genre=val;
  else if(k==="audio"||k==="language")out.audio=val;
  else if(k==="cast")out.cast=val;
  else if(k==="runtime")out.runtime=val;
  else if(k==="quality")out.quality=val;
 }
 return out;
}
/* Quality type for the poster card's top-right badge (same logic as
   content-card): explicit quality field / description "Quality:"
   first, then the title, then a bare resolution. No data -> no badge. */
const QUALITY_TYPES={"4k web-dl":"4K WEB-DL","web-dl":"WEB-DL","web dl":"WEB-DL","webrip":"WEBRip","web rip":"WEBRip","bluray":"BluRay","blu-ray":"BluRay","bdrip":"BDRip","hdrip":"HDRip","hdtc":"HDTC","hdcam":"HDCAM","camrip":"CAMRip","hdtv":"HDTV","dvdrip":"DVDRip","imax":"IMAX","hall print":"Hall Print"};
function qualityTypeOf(v,meta){
 const explicit=String(v.quality||"").trim()||String(meta.quality||"").trim();
 if(explicit)return QUALITY_TYPES[explicit.toLowerCase()]||(explicit.length<=18?explicit.toUpperCase():"");
 const title=String(v.title||"");
 const m=title.match(/\b(4K WEB-DL|WEB-DL|WEB DL|WEBRip|WEB Rip|BluRay|Blu-ray|BDRip|HDRip|HDTC|HDCAM|CAMRip|HDTV|DVDRip|IMAX|Hall Print)\b/i);
 if(m)return QUALITY_TYPES[m[1].toLowerCase()]||m[1].toUpperCase();
 const r=title.match(/\b(4K|2160p|1080p|720p|480p)\b/i);
 return r?r[1].toUpperCase():"";
}
/* Poster sizing (speed): stored thumbnail_url is usually a TMDB
   w500 poster (upload/API), sometimes an external URL or the
   placeholder fallback from thumb(). Only TMDB URLs can be resized —
   swap the /t/p/<size>/ segment (poster sizes w92..w780/original)
   and offer srcset candidates capped at the stored width, so we
   never fetch larger than before (original counts as uncapped, so
   an original now loads at most w780 here instead of full size).
   Non-TMDB URLs pass through untouched. TMDB has no documented
   WebP format parameter, so none is added. */
function posterSrc(url,widths,preferred,sizes){
 const m=String(url||"").match(/^(https?:\/\/image\.tmdb\.org\/t\/p\/)(w\d+|original)(\/[^?#\s"']+)$/i);
 if(!m)return{src:String(url||""),attrs:""};
 const stored=m[2].toLowerCase()==="original"?Infinity:parseInt(m[2].slice(1),10);
 const cands=widths.filter(w=>w<=stored);
 if(!cands.length)return{src:String(url),attrs:""};
 const at=w=>m[1]+"w"+w+m[3];
 return{src:at(cands.includes(preferred)?preferred:cands[cands.length-1]),
  attrs:` srcset="${cands.map(w=>DRMUtils.esc(at(w))+" "+w+"w").join(", ")}" sizes="${sizes}"`};
}
function runtimeLabel(r){
 const t=String(r||"").trim();if(!t)return "";
 if(/^\d+$/.test(t)){const n=Number(t);return Math.floor(n/60)+"h "+(n%60)+"m";}
 return t;
}
function castList(v,meta){
 let list=Array.isArray(v.cast)?v.cast:[];
 if(!list.length&&v.cast_json){try{const parsed=JSON.parse(v.cast_json);if(Array.isArray(parsed))list=parsed;}catch(e){}}
 list=list.filter(c=>c&&c.name).slice(0,8);
 if(!list.length&&(v.actor_name||meta.cast||v.actor_photo))list=[{name:v.actor_name||meta.cast||"",character:"",photo:v.actor_photo||""}];
 return list;
}
const ICON_STAR='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>';
const ICON_EYE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/></svg>';
const ICON_CLOCK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>';
const ICON_CAL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
const ICON_DL='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 20h16"/></svg>';
const ICON_PEN='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
/* Highest quality gets the green pill (gallery design): rank by
   resolution, HEVC above plain at the same resolution. */
function qualityRank(q){const t=String(q||"").toUpperCase();const base=t.includes("4K")||t.includes("2160")?2160:t.includes("2K")||t.includes("1440")?1440:t.includes("1080")?1080:t.includes("720")?720:t.includes("480")?480:t.includes("360")?360:0;return base+(t.includes("HEVC")?1:0);}
const ICON_SHARE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="5.5" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="m8.3 10.8 7.4-4M8.3 13.2l7.4 4"/></svg>';
const ICON_SEND='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.5 2.5 2.8 10.2c-.9.35-.85 1.65.1 1.95l4.6 1.45 1.8 5.6c.28.85 1.4 1.05 2 .35l2.5-2.9 4.9 3.6c.75.55 1.85.15 2.05-.75l2.3-15.3c.16-1.05-.9-1.85-1.85-1.5zM8.6 12.6l9.7-6.1c.25-.16.5.22.28.42l-8.2 7.4-.35 3.1z"/></svg>';
function viewsLabel(v){
 const raw=v.views??v.view_count;
 if(raw===undefined||raw===null||raw==="")return "";
 const n=Number(raw);
 if(!Number.isFinite(n)||n<=0)return "";
 if(n>=1e6)return (n/1e6).toFixed(1).replace(/\.0$/,"")+"M";
 if(n>=1e3)return (n/1e3).toFixed(1).replace(/\.0$/,"")+"K";
 return String(Math.round(n));
}
/* True Related (3A, gallery uiux-errors-10e): score every other
   title by shared cast / genre / category / year instead of
   passing Latest off as Related. The strongest shared field names
   the reason chip on the card ("Same cast", "Same genre", ...).
   Titles with no shared field only fill leftover slots, newest
   first, with no chip — the honest fallback. */
function relatedGenres(x){
 const meta=parseDesc(x);
 return String(x.genre||meta.genre||"").toLowerCase().replace(/science fiction/g,"sci-fi")
  .split(/[,/]/).map(g=>g.trim()).filter(Boolean);
}
function relatedCast(x){
 const names=new Set();
 const add=n=>{const t=String(n||"").trim().toLowerCase();if(t)names.add(t);};
 (Array.isArray(x.cast)?x.cast:[]).forEach(c=>add(typeof c==="string"?c:c?.name));
 String(x.cast_names||"").split(",").forEach(add);
 add(x.actor_name);
 const meta=parseDesc(x);
 if(meta.cast)meta.cast.split(",").forEach(add);
 return names;
}
function relatedYear(x){
 const y=String(x.release_date||"").slice(0,4);
 return /^\d{4}$/.test(y)?Number(y):(Number(x.year)||0);
}
function scoreRelated(v,x){
 const vCast=relatedCast(v),xCast=relatedCast(x);
 const sharedCast=[...xCast].filter(n=>vCast.has(n)).length;
 const vGenres=relatedGenres(v);
 const sharedGenre=relatedGenres(x).filter(g=>vGenres.includes(g)).length;
 const sameCategory=Boolean(v.category&&x.category&&String(v.category).toLowerCase()===String(x.category).toLowerCase());
 const vy=relatedYear(v),xy=relatedYear(x);
 const yearGap=vy&&xy?Math.abs(vy-xy):99;
 let score=Math.min(sharedCast,2)*40+Math.min(sharedGenre,2)*30+(sameCategory?25:0)
  +(yearGap===0?15:yearGap===1?8:yearGap<=3?4:0);
 const reason=sharedCast?"Same cast":sharedGenre?"Same genre":sameCategory?"Same category":yearGap===0?"Same year":"";
 return{score,reason};
}
function detailHTML(v){
 const meta=parseDesc(v);
 const genre=v.genre||meta.genre||"";
 const category=v.category||"";
 const storyline=v.storyline||v.overview||meta.storyline||"";
 const castPeople=castList(v,meta);
 const quality=qualityTypeOf(v,meta);
 const year=v.release_date?String(v.release_date).slice(0,4):(v.year||"");
 const links=Array.isArray(v.video_links)?v.video_links.filter(l=>l&&/^\/go\?t=/.test(l.go||"")):[];
 const chips=[];
 if(v.rating)chips.push(`<span class="fact gold">${ICON_STAR}${DRMUtils.esc(String(v.rating))} / 10</span>`);
 if(v.category)chips.push(`<span class="fact">${DRMUtils.esc(String(v.category).toUpperCase())}</span>`);
 if(genre&&genre.toLowerCase()!==String(v.category||"").toLowerCase())chips.push(`<span class="fact">${DRMUtils.esc(genre)}</span>`);
 const views=viewsLabel(v);if(views)chips.push(`<span class="fact">${ICON_EYE}${DRMUtils.esc(views)} views</span>`);
 if(year)chips.push(`<span class="fact">${ICON_CAL}${DRMUtils.esc(year)}</span>`);
 const runtime=runtimeLabel(v.runtime||meta.runtime);if(runtime)chips.push(`<span class="fact">${ICON_CLOCK}${DRMUtils.esc(runtime)}</span>`);
 if(quality)chips.push(`<span class="fact">${DRMUtils.esc(quality)}</span>`);
 if(meta.audio)chips.push(`<span class="fact">${DRMUtils.esc(meta.audio)}</span>`);
 if(meta.country)chips.push(`<span class="fact">${DRMUtils.esc(meta.country)}</span>`);
 if(v.release_date)chips.push(`<span class="fact">Released ${DRMUtils.esc(releaseLabel(v.release_date))}</span>`);
 const topRank=links.length?Math.max(...links.map(l=>qualityRank(l.quality))):0;
 /* 3B Hero Action Glass Panel (uiux-errors-10): the download panel
    lives under the title, before storyline — the old download
    section below cast/share is deleted, not duplicated. Rows are
    full-width, best quality first and green, size inside the row.
    1B: while the detail record loads, a spinner pill holds the
    panel instead of buttons popping in. No links = honest state:
    "unavailable" only when the record loaded (or the row carried
    its links); a failed load says so instead of claiming no link. */
 const downloads=(!links.length&&v._detailLoading)
  ?`<div class="hero-dl"><div class="hero-dl-sheet"><span class="dl-loading-pill" role="status"><i></i>Loading download options…</span></div></div>`
  :links.length
  ?`<div class="hero-dl"><div class="hero-dl-sheet hero-dl-sheet-rows">${[...links].sort((a,b)=>qualityRank(b.quality)-qualityRank(a.quality)).map(l=>`<a class="dl${qualityRank(l.quality)===topRank&&topRank>0?" best":""}" href="${DRMUtils.esc(l.go)}" target="_blank" rel="noopener" aria-label="Download ${DRMUtils.esc(l.quality||"video")}${l.size?" ("+DRMUtils.esc(l.size)+")":""}"><span class="dl-left">${ICON_DL}DOWNLOAD</span><span class="dl-right">${DRMUtils.esc(l.quality||"Video")}${l.size?" • "+DRMUtils.esc(l.size):""}</span></a>`).join("")}</div><a class="backup-link" href="https://t.me/DRM_Backup" target="_blank" rel="noopener">${ICON_SEND} DRM– Backup — find us here if the site goes offline</a></div>`
  :`<div class="hero-dl"><div class="hero-dl-sheet"><b>Download unavailable</b><p class="hero-dl-muted">${v._detailLoadFailed?"Download options couldn't be loaded. Please try again.":"No download link has been added for this title yet."}</p><a class="hero-dl-btn hero-dl-btn-small hero-dl-btn-blue" href="https://t.me/DRM_Backup" target="_blank" rel="noopener">Backup channel</a></div></div>`;
 const cast=castPeople.length
  ?`<div class="cast">${castPeople.map(c=>`<div class="person">${c.photo?`<span class="av"><img src="${DRMUtils.esc(c.photo)}" alt="${DRMUtils.esc(c.name)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/assets/icons/default-avatar.svg'"></span>`:`<span class="av"><img src="/assets/icons/default-avatar.svg" alt="" loading="lazy" decoding="async"></span>`}<div><div class="pn">${DRMUtils.esc(c.name)}</div>${c.character?`<div class="pr">${DRMUtils.esc(c.character)}</div>`:""}</div></div>`).join("")}</div>`
  :"";
 const story=storyline?`<p class="syn">${DRMUtils.esc(storyline)}</p>`:"";
 /* 3A True Related: shared cast/genre/category/year score first
    (ties: newest, then highest rated); zero-score titles fill the
    remaining slots as Latest, up to 30 cards, current excluded. */
 const byLatest=(a,b)=>{
  const da=String(a.release_date||""),db=String(b.release_date||"");
  if(da!==db){if(!da)return 1;if(!db)return -1;return db.localeCompare(da);}
  return (Number(b.rating)||0)-(Number(a.rating)||0);
 };
 /* 1A: Related is scored server-side over the whole catalogue
    (GET /api/videos/:id related[] with related_reason) because the
    browser only holds fetched pages now. Until that record lands,
    the fetched-pages cache scores the first paint as before. */
 const serverRelated=Array.isArray(v.related)&&v.related.length?v.related:null;
 const scored=serverRelated?[]:videos.filter(x=>x.id!==v.id).map(x=>({x,...scoreRelated(v,x)}));
 const related=serverRelated
  ?serverRelated.filter(x=>x.id!==v.id).slice(0,30).map(x=>({x,reason:x.related_reason||""}))
  :[
   ...scored.filter(r=>r.score>0).sort((a,b)=>b.score-a.score||byLatest(a.x,b.x)),
   ...scored.filter(r=>r.score<=0).sort((a,b)=>byLatest(a.x,b.x))
  ].slice(0,30);
 lastRelated=related.map(r=>r.x);
 const rel=related.length
  ?`<section class="dsec detail-related"><h3>Related</h3><div class="detail-related-grid">${related.map(({x:r,reason})=>{
   const rm=parseDesc(r),rGenre=(r.genre||rm.genre||"").split(",")[0].trim(),rQual=qualityTypeOf(r,rm),rViews=viewsLabel(r);
   /* One badge per corner, same as the main content card: rating
      top-left, quality top-right, type bottom-left, genre bottom-right.
      Views (only if the API provides them) stack above the type. */
   const rb=[r.rating?`<span class="rel-bdg rel-rate">★ ${DRMUtils.esc(String(r.rating))}</span>`:"",
    rQual?`<span class="rel-bdg rel-qual">${DRMUtils.esc(rQual)}</span>`:"",
    rViews?`<span class="rel-bdg rel-views${r.category?" rel-views-sub":""}">${ICON_EYE} ${DRMUtils.esc(rViews)}</span>`:"",
    r.category?`<span class="rel-bdg rel-type">${DRMUtils.esc(String(r.category))}</span>`:"",
    rGenre?`<span class="rel-bdg rel-cat">${DRMUtils.esc(rGenre)}</span>`:""].join("");
   const relPoster=posterSrc(thumb(r),[342,500],342,"(max-width:760px) 30vw, 140px");
   return `<button type="button" class="detail-related-card" data-detail-id="${DRMUtils.esc(r.id)}" aria-label="Open ${DRMUtils.esc(r.title)}"><span class="rel-thumb"><img src="${DRMUtils.esc(relPoster.src)}"${relPoster.attrs} alt="" width="240" height="360" loading="lazy" decoding="async" onerror="this.onerror=null;this.removeAttribute('srcset');this.src='https://placehold.co/240x360/252728/e5e8eb?text=DRM'">${rb}</span><span class="rel-title">${DRMUtils.esc(r.title)}</span><span class="rel-sub">${r.release_date?DRMUtils.esc(String(r.release_date).slice(0,4)):""}${r.category?" · "+DRMUtils.esc(r.category):""}</span>${reason?`<span class="rel-reason">${DRMUtils.esc(reason)}</span>`:""}</button>`;
  }).join("")}</div></section>`
  :"";
 const sub=[genre,category].filter(Boolean).join(" • ");
 /* Poster card badges, one per corner (same as the main content card):
    rating top-left, quality top-right, type bottom-left, genre
    bottom-right; views stack above the type when the API provides them. */
 const spBadges=[v.rating?`<span class="bdg sp-rate">${ICON_STAR} ${DRMUtils.esc(String(v.rating))}</span>`:"",
  quality?`<span class="bdg sp-qual">${DRMUtils.esc(quality)}</span>`:"",
  views?`<span class="bdg sp-views${category?" sp-views-sub":""}">${ICON_EYE} ${DRMUtils.esc(views)} views</span>`:"",
  category?`<span class="bdg sp-type">${DRMUtils.esc(String(category))}</span>`:"",
  genre?`<span class="bdg b-cat sp-cat">${DRMUtils.esc(genre.split(",")[0].trim())}</span>`:""].join("");
 /* Main poster shows ~292-372px wide on desktop, min(46%,190px) on
    mobile: w342 covers 1x, w500 retina mobile / most desktop, w780
    only when the stored URL was original (retina desktop). Eager
    (default) — it is the dialog's main visual. */
 const mainPoster=posterSrc(thumb(v),[500,780],500,"(max-width:760px) min(46vw,190px), 372px");
 /* 2A-modified: centre glass trailer play on the detail poster,
    only when a trailer exists; opens the card modal player. */
 const trailerId=window.DRMContentCard?.trailerId?window.DRMContentCard.trailerId(v.trailer_url):"";
 const trailerBtn=trailerId?`<button type="button" class="detail-trailer-play" data-trailer-id="${trailerId}" data-trailer-title="${DRMUtils.esc(v.title)}" aria-label="Play trailer of ${DRMUtils.esc(v.title)}"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></button>`:"";
 const editPen=v.can_edit?`<a class="detail-edit-pen" href="/upload?edit=${DRMUtils.esc(encodeURIComponent(v.id))}" aria-label="Edit this card">${ICON_PEN}</a>`:"";
 return editPen+`<div class="sheet-grid"><div class="sheet-left"><div class="sheet-poster"><div class="poster-card"><img class="sheet-poster-img" src="${DRMUtils.esc(mainPoster.src)}"${mainPoster.attrs} alt="" decoding="async" onerror="this.remove()">${spBadges}${trailerBtn}</div></div><div class="detail-ad" hidden aria-label="Advertisement"></div><div class="detail-ad" hidden aria-label="Advertisement"></div></div>`
  +`<div class="sheet-body"><h3 id="detailTitle">${DRMUtils.esc(v.title)}</h3>`
  +(sub?`<div class="sub">${DRMUtils.esc(sub)}</div>`:"")
  +downloads
  +(chips.length?`<div class="facts">${chips.join("")}</div>`:"")
  +story+cast
  +`<div class="sheet-actions"><button type="button" class="ghost" data-share aria-label="Share this title">${ICON_SHARE}<span>Share</span></button><span class="dshare-note" role="status" hidden>Link copied</span></div>`
  +'<div class="detail-ad-mobile" hidden aria-label="Advertisement"></div><div class="detail-ad-mobile" hidden aria-label="Advertisement"></div>'+rel
  +`</div></div>`;
}
function detailLoadFailed(v){
 v._detailLoadFailed=true; /* 3B panel must not claim "no link" */
 const dlg=$("#contentDetailDialog"),bd=$("#detailBody");
 if(!dlg||!dlg.open||!bd||new URLSearchParams(location.search).get("v")!==String(v.id))return;
 bd.innerHTML=detailHTML(v); /* spinner pill gone, honest state */
 if(window.DRMToast)DRMToast.show({type:"error",title:"Couldn't load download options",duration:30000,action:{label:"Retry",doneLabel:"Retrying…",onClick:()=>openContentDetail(v)}});
}
function openContentDetail(v){
 const dialog=$("#contentDetailDialog");if(!dialog||detailClosing||detailHistoryClosePending)return;
 const wasOpen=dialog.open;
 /* Light list rows carry no download links / full cast: fetch the
    detail record, merge it into the shared row, re-render in place.
    Rows that already carry links (pending/admin) skip the fetch. */
 if(v&&v.id&&!v._detailLoaded&&!v._detailLoading){
  v._detailLoading=true;delete v._detailLoadFailed;
  fetch("/api/videos/"+encodeURIComponent(v.id),{credentials:"same-origin"}).then(r=>r.ok?r.json():null).then(d=>{
   v._detailLoading=false;
   /* Only a successful fetch marks the detail loaded: a network
      hiccup must retry on the next open, not hide downloads until
      a page reload. 1B: failure answers with a Retry toast. */
   if(!d||d.id!==v.id){detailLoadFailed(v);return;}
   v._detailLoaded=true;delete v._detailLoadFailed;
   Object.assign(v,d);
   const dlg=$("#contentDetailDialog"),bd=$("#detailBody");
   if(dlg&&dlg.open&&bd&&new URLSearchParams(location.search).get("v")===String(v.id)){
    const st=dlg.scrollTop;
    bd.innerHTML=detailHTML(v);
    if(window.DRMDetailAd&&window.DRMDetailAd.mount)bd.querySelectorAll(".detail-ad,.detail-ad-mobile").forEach(function(el){window.DRMDetailAd.mount(el)});
    if(window.DRMContentCard&&window.DRMContentCard.fitAll)window.DRMContentCard.fitAll(bd);
    dlg.scrollTop=st;requestAnimationFrame(updateDetailMoreHint);
   }
  }).catch(()=>{v._detailLoading=false;detailLoadFailed(v);});
 }
 if(!wasOpen){
  if(document.activeElement&&document.activeElement!==document.body)detailOpener=document.activeElement;
  detailSavedScroll={x:window.scrollX,y:window.scrollY};
 }
 const body=$("#detailBody");if(!body)return;
 body.innerHTML=detailHTML(v);
 if(window.DRMDetailAd&&window.DRMDetailAd.mount)body.querySelectorAll(".detail-ad,.detail-ad-mobile").forEach(function(el){window.DRMDetailAd.mount(el)});
 if(window.DRMContentCard&&window.DRMContentCard.fitAll)window.DRMContentCard.fitAll(body);
 /* 2A: fresh open pushes ONE history entry for the whole sheet
    session (deep-link opens push too, so Back closes the sheet
    instead of leaving the page; the base entry's ?v= is cleaned
    when Back lands on it). Related switches replaceState inside
    the same entry — Back closes, never steps title by title. */
 const u=new URL(location);u.searchParams.set("v",v.id);
 if(wasOpen&&detailHistoryToken)history.replaceState(detailHistoryState(detailHistoryToken),"",u);
 else{detailHistoryToken="d"+(++detailHistorySeq)+"-"+Date.now().toString(36);history.pushState(detailHistoryState(detailHistoryToken),"",u);}
 /* Every open starts at the top: a closed <dialog> keeps its
    scrollTop, so a fresh open otherwise inherits the previous
    title's scroll position. Related switches (wasOpen) too. */
 if(!wasOpen){drmDialogOpen(dialog);const closeBtn=dialog.querySelector(".close");if(closeBtn)closeBtn.focus({preventScroll:true});}
 dialog.scrollTop=0;
 requestAnimationFrame(updateDetailMoreHint);
}
/* Animated sheet close + session cleanup. stripUrl is only for the
   no-history-entry fallback; popstate paths clean their landing
   entry themselves before calling this. */
function closeDetailSheet(stripUrl){
 const dialog=$("#contentDetailDialog");
 if(!dialog?.open||detailClosing)return;
 detailClosing=true;
 const finish=()=>{
  const body=$("#detailBody");if(body)body.innerHTML="";
  if(stripUrl)stripDetailEntry();
  detailClosing=false;detailHistoryToken=null;detailHistoryClosePending=false;
  restoreDetailScroll();
  if(detailOpener&&document.contains(detailOpener))detailOpener.focus({preventScroll:true});
  detailOpener=null;
 };
 drmDialogClose(dialog,finish);
}
function closeContentDetail(){
 const dialog=$("#contentDetailDialog");
 if(!dialog?.open||detailClosing||detailHistoryClosePending)return;
 /* 2A: X / backdrop / Esc consume the pushed entry through
    history.back() — the popstate below closes the sheet, and the
    forward entry it leaves is cleaned if Forward lands on it.
    No token (sheet opened outside this session) = plain close. */
 if(detailHistoryToken){detailHistoryClosePending=true;history.back();return;}
 closeDetailSheet(true);
}
/* 2A popstate: Back from the sheet entry closes the sheet and
   restores scroll; Forward onto a leftover detail entry cleans
   that entry in place and stays closed (no reopen, no trap). */
window.addEventListener("popstate",()=>{
 const dialog=$("#contentDetailDialog");
 const stateToken=history.state&&typeof history.state==="object"?history.state.drmDetail:null;
 if(detailClosing){if(stateToken)stripDetailEntry();return;}
 if(dialog?.open){
  if(stateToken&&stateToken===detailHistoryToken)return;
  detailHistoryToken=null;detailHistoryClosePending=false;
  stripDetailEntry(); /* base entry: drop deep-link ?v= */
  closeDetailSheet(false);
  return;
 }
 if(stateToken||detailHistoryClosePending)stripDetailEntry();
 detailHistoryToken=null;detailHistoryClosePending=false;
});
/* 4B: show fade + More pill only while desktop detail has more
   content below the fold; hide at bottom or when nothing scrolls. */
function updateDetailMoreHint(){
 const dialog=$("#contentDetailDialog"),hint=dialog?.querySelector(".detail-more-hint");if(!dialog||!hint)return;
 const more=dialog.open&&window.innerWidth>760&&dialog.scrollHeight-dialog.clientHeight-dialog.scrollTop>24;
 hint.hidden=!more;
}
function initContentDetail(){
 const dialog=$("#contentDetailDialog");
 dialog?.addEventListener("cancel",e=>{e.preventDefault();closeContentDetail();});
 dialog?.addEventListener("click",e=>{if(e.target===dialog)closeContentDetail();});
 dialog?.addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.preventDefault();closeContentDetail();return;}
  if(e.key!=="Tab")return;
  const focusable=[...dialog.querySelectorAll('button:not([disabled]),a[href],iframe,[tabindex]:not([tabindex="-1"])')].filter(el=>el.offsetParent!==null||el===document.activeElement);
  if(!focusable.length)return;
  const first=focusable[0],last=focusable[focusable.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
 });
 dialog?.addEventListener("close",()=>{
  const b=$("#detailBody");if(b)b.innerHTML="";
  /* Normal closes run through closeDetailSheet (detailClosing set,
     its finish owns cleanup). A direct dialog.close() bypassing it
     must still consume the pushed entry, or Back/Forward would
     land on a dead ?v= entry. */
  if(!detailClosing&&detailHistoryToken){
   detailHistoryToken=null;detailHistoryClosePending=true;
   restoreDetailScroll();
   if(detailOpener&&document.contains(detailOpener))detailOpener.focus({preventScroll:true});
   detailOpener=null;
   history.back();
  }
 });
 bindDialogScroll(dialog);
 dialog?.addEventListener("scroll",updateDetailMoreHint,{passive:true});
 window.addEventListener("resize",updateDetailMoreHint);
 dialog?.querySelector(".detail-more-pill")?.addEventListener("click",()=>{dialog.scrollBy({top:Math.round(dialog.clientHeight*.7),behavior:"smooth"});});
 $("#detailBody")?.addEventListener("click",async e=>{
  const trailer=e.target.closest(".detail-trailer-play");
  if(trailer){e.preventDefault();e.stopPropagation();window.DRMContentCard?.openTrailer(trailer.dataset.trailerId,trailer.dataset.trailerTitle,trailer);return;}
  const share=e.target.closest("[data-share]");
  if(share){
   const vid=new URL(location).searchParams.get("v");const ttl=document.querySelector("#detailTitle")?.textContent||"title";const slug=ttl.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80)||"title";const url=vid?location.origin+"/title/"+slug+"-"+vid:location.href;
   try{
    if(navigator.share){await navigator.share({title:document.title,url});}
    else{await navigator.clipboard.writeText(url);const n=share.parentElement.querySelector(".dshare-note");if(n){n.hidden=false;setTimeout(()=>n.hidden=true,2200);}}
   }catch(err){/* user cancelled */}
   return;
  }
  const rel=e.target.closest("[data-detail-id]");
  if(rel){const target=lastRelated.find(x=>x.id===rel.dataset.detailId)||videos.find(x=>x.id===rel.dataset.detailId);if(target)openContentDetail(target);}
 });
}
window.DRMContentDetail={open:openContentDetail,close:closeContentDetail,init:initContentDetail,html:detailHTML};
})();
