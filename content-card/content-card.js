/* DRM-Premium content card — V2 PC 01 Aurora Glass / mobile 19 Bubble Pop (2026-12-15). Loaded immediately BEFORE homepage.js so
   window.DRMContentCard exists before homepage.js init/render runs;
   template fragment (content-card.html, injected by middleware as
   <!--DRM-CONTENT-CARD-->) is read lazily on first render.
   Dependencies (classic scripts, shared global scope, resolved at
   call time): shared DRMUtils.esc() (shared/utils.js), its own thumb(). Reads window.__currentUser.
   Real data only: rating (top-left), quality type (top-right badge,
   from description / title only — never quality_names), category (type badge,
   bottom-left — no two badges share a corner), genre parsed from
   description (category badge, bottom-right), views only when the
   API provides views/view_count, lead actor from cast[0] or
   actor_name/actor_photo. Missing data renders nothing. */
(function(){
let templateHTML=null;
function thumb(v){return v.thumbnail_url||"https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM";}
function fillTemplate(values){
 if(templateHTML===null){
  const tpl=document.getElementById("drmContentCardTemplate");
  templateHTML=tpl?tpl.innerHTML.trim():"";
 }
 return templateHTML.replace(/\{\{(\w+)\}\}/g,(m,key)=>key in values?values[key]:m);
}
/* 4A Long-press click swallow (gallery site-big-errors-10): a
   successful 550ms long-press opens the card menu, but the click
   fired when the finger lifts used to land on the card underneath
   (detail open, heart toggle, trailer play, cast). Exactly that
   one next click is swallowed whole. This capture listener is
   registered before the trailer/heart capture handlers below, so
   it runs first at the document; stopImmediatePropagation keeps
   every later handler (card detail, cast, menu-close) from seeing
   it, so the menu stays open. Armed only by the touch long-press
   timer at the end of this file — never by right-click
   (contextmenu fires no click) and never by a normal tap. The
   flag stays armed while the finger is still down (however long
   the hold), then expires 700ms after touchend/touchcancel if
   the browser fires no click, so a later genuine tap (a menu
   item, another card) is never eaten. */
let longPressClickArmed=false,longPressClickExpiry=null;
function armLongPressClickSwallow(){
 longPressClickArmed=true;
 clearTimeout(longPressClickExpiry);longPressClickExpiry=null;
}
function releaseLongPressClickSwallow(){
 if(!longPressClickArmed)return;
 clearTimeout(longPressClickExpiry);
 longPressClickExpiry=setTimeout(()=>{longPressClickArmed=false;longPressClickExpiry=null;},700);
}
document.addEventListener("click",e=>{
 if(!longPressClickArmed)return;
 longPressClickArmed=false;
 clearTimeout(longPressClickExpiry);longPressClickExpiry=null;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
},true);
/* Poster sizing (speed): stored thumbnail_url is usually a TMDB
   w500 poster (upload/API), sometimes an external URL or the
   placeholder fallback from thumb(). Only TMDB URLs can be resized —
   swap the /t/p/<size>/ segment (poster sizes w92..w780/original)
   and offer srcset candidates capped at the stored width, so we
   never fetch larger than before (original counts as uncapped).
   Card shows ~46vw on mobile (2/row), ~16vw on desktop (6/row):
   w185 covers 1x mobile, w342 most screens, w500 retina desktop.
   Non-TMDB URLs pass through untouched. TMDB has no documented
   WebP format parameter, so none is added. Loading stays eager —
   see content-card.html (black-poster fix). */
function posterSrc(url){
 const m=String(url||"").match(/^(https?:\/\/image\.tmdb\.org\/t\/p\/)(w\d+|original)(\/[^?#\s"']+)$/i);
 if(!m)return{src:String(url||""),attrs:""};
 const stored=m[2].toLowerCase()==="original"?Infinity:parseInt(m[2].slice(1),10);
 const widths=[342,500] /* quality floor: no w185, retina-safe */.filter(w=>w<=stored);
 if(!widths.length)return{src:String(url),attrs:""};
 const at=w=>m[1]+"w"+w+m[3];
 return{src:at(widths[widths.length-1]) /* default = largest, high quality */,
  attrs:` srcset="${widths.map(w=>DRMUtils.esc(at(w))+" "+w+"w").join(", ")}" sizes="(max-width:760px) 46vw, 16vw"`};
}
/* Trailer (2A-modified, gallery uiux-errors-10e): the centre glass
   play button exists ONLY when trailer_url is a real YouTube video
   URL (watch / youtu.be / Shorts / embed — same shapes the API
   validates; the ID is re-extracted here so a hand-edited row can
   never embed another host). Click opens the premium centred modal
   player below; it never opens the detail sheet.
   1A Auto-Duck Cinema (gallery uiux-errors-10g): opening the trailer
   fades the site music out and pauses it (DRMAudioPlayer owns the
   duck), closing resumes it at the same volume if it was playing —
   trailer dialogue never competes with the header player. */
function trailerIdOf(value){
 const raw=String(value||"").trim();
 if(!raw)return "";
 let u;try{u=new URL(raw);}catch(e){return "";}
 const host=u.hostname.toLowerCase();
 const ok=id=>/^[A-Za-z0-9_-]{11}$/.test(id||"")?id:"";
 if(host==="youtu.be")return ok(u.pathname.split("/").filter(Boolean)[0]);
 if(!["youtube.com","www.youtube.com","m.youtube.com","music.youtube.com","youtube-nocookie.com","www.youtube-nocookie.com"].includes(host))return "";
 const parts=u.pathname.split("/").filter(Boolean);
 if(parts[0]==="watch")return ok(u.searchParams.get("v"));
 if(["shorts","embed","live","v"].includes(parts[0]))return ok(parts[1]);
 return "";
}
const TRAILER_PLAY='<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
let trailerBackdrop=null,trailerOpener=null;
function trailerClose(keepAudioDuck){
 if(!trailerBackdrop)return;
 trailerBackdrop.remove();trailerBackdrop=null;
 /* 1A: resume the ducked music (only if it was playing at open).
    keepAudioDuck===true is the trailer-replacing-trailer path in
    trailerOpen — the duck carries over, no resume/re-duck flicker.
    Click/Esc handlers pass their event, never true, so they resume. */
 if(keepAudioDuck!==true&&window.DRMAudioPlayer&&DRMAudioPlayer.resumeAfterTrailer&&DRMAudioPlayer.resumeAfterTrailer())cardToast("Trailer closed — music resumed ♪");
 if(!document.querySelector(".card-report-backdrop"))document.body.style.overflow="";
 if(trailerOpener&&document.contains(trailerOpener))trailerOpener.focus({preventScroll:true});
 trailerOpener=null;
}
function trailerOpen(id,title,opener){
 if(!/^[A-Za-z0-9_-]{11}$/.test(id||""))return;
 trailerClose(true);
 trailerOpener=opener||document.activeElement;
 trailerBackdrop=document.createElement("div");
 trailerBackdrop.className="trailer-backdrop";
 trailerBackdrop.innerHTML='<div class="trailer-modal" role="dialog" aria-modal="true" aria-label="Trailer: '+DRMUtils.esc(title||"")+'">'
  +'<div class="trailer-head"><b>'+DRMUtils.esc(title||"Trailer")+'</b><span class="trailer-tag">Trailer</span>'
  +'<button type="button" class="trailer-close" aria-label="Close trailer">&times;</button></div>'
  +'<div class="trailer-frame"><iframe src="https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0&playsinline=1" title="Trailer: '+DRMUtils.esc(title||"")+'" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></div>';
 document.body.appendChild(trailerBackdrop);
 document.body.style.overflow="hidden";
 /* 1A Auto-Duck: fade + pause site music for the trailer; toast
    only when music was actually playing (gallery 1A). */
 if(window.DRMAudioPlayer&&DRMAudioPlayer.duckForTrailer&&DRMAudioPlayer.duckForTrailer())cardToast("Music paused for trailer");
 trailerBackdrop.addEventListener("click",e=>{if(e.target===trailerBackdrop)trailerClose();});
 trailerBackdrop.querySelector(".trailer-close").addEventListener("click",trailerClose);
 trailerBackdrop.querySelector(".trailer-close").focus({preventScroll:true});
}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&trailerBackdrop){e.preventDefault();e.stopPropagation();trailerClose();}},true);
document.addEventListener("click",e=>{
 const btn=e.target.closest(".card-trailer-play");if(!btn)return;
 e.preventDefault();e.stopPropagation();
 trailerOpen(btn.dataset.trailerId,btn.dataset.trailerTitle,btn);
},true);
const STAR='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>';
const EYE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/></svg>';
/* Quality type for the top-right badge (e.g. "4K WEB-DL", "WEB-DL"):
   description "Quality:" first, then the title (upload composes it
   there; same list as content-detail), then a bare resolution from
   the title. The list API's quality_names (search-only resolution
   list) is deliberately NOT read here. No data -> no badge. */
const QUALITY_TYPES={"4k web-dl":"4K WEB-DL","web-dl":"WEB-DL","web dl":"WEB-DL","webrip":"WEBRip","web rip":"WEBRip","bluray":"BluRay","blu-ray":"BluRay","bdrip":"BDRip","hdrip":"HDRip","hdtc":"HDTC","hdcam":"HDCAM","camrip":"CAMRip","hdtv":"HDTV","dvdrip":"DVDRip","imax":"IMAX","hall print":"Hall Print"};
function qualityTypeOf(v){
 const explicit=(()=>{const m=String(v.description||"").match(/Quality:\s*([^|]+)/i);return m?m[1].trim():"";})();
 if(explicit)return QUALITY_TYPES[explicit.toLowerCase()]||(explicit.length<=18?explicit.toUpperCase():"");
 const title=String(v.title||"");
 const m=title.match(/\b(4K WEB-DL|WEB-DL|WEB DL|WEBRip|WEB Rip|BluRay|Blu-ray|BDRip|HDRip|HDTC|HDCAM|CAMRip|HDTV|DVDRip|IMAX|Hall Print)\b/i);
 if(m)return QUALITY_TYPES[m[1].toLowerCase()]||m[1].toUpperCase();
 const r=title.match(/\b(4K|2160p|1080p|720p|480p)\b/i);
 return r?r[1].toUpperCase():"";
}
function genreOf(v){
 const raw=v.genre?String(v.genre).trim():(String(v.description||"").match(/Genre:\s*([^|]+)/i)?.[1].trim()||"");
 return raw.replace(/Science Fiction/gi,"Sci-Fi");
}
function viewsLabel(v){
 const raw=v.views??v.view_count;
 if(raw===undefined||raw===null||raw==="")return "";
 const n=Number(raw);
 if(!Number.isFinite(n)||n<=0)return "";
 if(n>=1e6)return (n/1e6).toFixed(1).replace(/\.0$/,"")+"M";
 if(n>=1e3)return (n/1e3).toFixed(1).replace(/\.0$/,"")+"K";
 return String(Math.round(n));
}
function leadActor(v){
 let cast=Array.isArray(v.cast)?v.cast:[];
 if(!cast.length&&v.cast_json){try{const p=JSON.parse(v.cast_json);if(Array.isArray(p))cast=p;}catch(e){}}
 const first=cast.find(c=>c&&c.name);
 if(first)return{name:String(first.name),photo:first.photo||"",role:first.character||""};
 const name=v.actor_name||(v.cast&&typeof v.cast==="string"?v.cast.split(",")[0].trim():"")||(()=>{const m=String(v.description||"").match(/Cast:\s*([^|]+)/);return m?m[1].trim():"";})();
 return{name:name||"",photo:v.actor_photo||"",role:""};
}
/* Gallery 4A heart icons, exact paths: outline when off, filled when on. */
function heartSVG(on){return on
 ?'<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
 :'<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M12 20.5S4 15.6 2.6 11C1.6 7.8 3.7 4.8 6.8 4.8c2 0 3.9 1.1 5.2 3 1.3-1.9 3.2-3 5.2-3 3.1 0 5.2 3 4.2 6.2C20 15.6 12 20.5 12 20.5z"/></svg>';}
/* 1A Live Mirror registry: id -> {reacted,count} from the last
   server reply (optimistic value until it lands). */
const reactMirror=new Map();
function videoCardHTML(v){
 const category=String(v.category||"").trim();
 const genre=genreOf(v);
 const year=v.release_date?String(v.release_date).slice(0,4):(v.year?String(v.year):"");
 const ratingBadge=v.rating?`<span class="bdg b-rate">${STAR}${DRMUtils.esc(String(v.rating))}</span>`:"";
 /* One badge per corner: rating top-left, quality top-right,
    content type bottom-left, category bottom-right. Views stack
    above the type badge when both exist. */
 const quality=qualityTypeOf(v);
 const qualBadge=quality?`<span class="bdg b-qual">${DRMUtils.esc(quality)}</span>`:"";
 const typeBadge=category?`<span class="bdg b-type">${DRMUtils.esc(category)}</span>`:"";
 const catBadge=genre?`<span class="bdg b-cat">${DRMUtils.esc(genre.split(",")[0].trim())}</span>`:"";
 const views=viewsLabel(v);
 const viewsBadge=views?`<span class="bdg b-views${category?" b-views-sub":""}">${EYE}${DRMUtils.esc(views)}</span>`:"";
 const rm=String(v.description||"").match(/Runtime:\s*([^|]+)/i);
 const runtime=v.runtime?( /^\d+$/.test(String(v.runtime).trim())?Math.floor(Number(v.runtime)/60)+"h "+(Number(v.runtime)%60)+"m":String(v.runtime).trim()):(rm?rm[1].trim():"");
 const metaParts=[year,runtime,genre.split(",")[0].trim()].filter(Boolean);
 const metaLine=metaParts.length?`<div class="meta">${DRMUtils.esc(metaParts.join(" • "))}</div>`:"";
 const lead=leadActor(v);
 const roleLine=[lead.role,year].filter(Boolean).join(" • ");
 const actorRow=lead.name?`<button type="button" class="card-cast actor" data-cast-id="${DRMUtils.esc(v.id)}" aria-label="View cast of ${DRMUtils.esc(v.title)}"><span class="av">${lead.photo?`<img src="${DRMUtils.esc(lead.photo)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`:`<img src="/assets/icons/default-avatar.svg" alt="" loading="lazy">`}</span><span class="who"><span class="an">${DRMUtils.esc(lead.name)}</span>${roleLine?`<span class="ar">${DRMUtils.esc(roleLine)}</span>`:""}</span></button>`:"";
 const isPending=v.approval_status==="pending";
 const canApprove=isPending&&window.__currentUser&&["owner","moderator"].includes(window.__currentUser.role);
 const pendingLine=isPending?`<p class="pending-note">Pending. Contact Moderator</p>`+(canApprove?`<button type="button" class="pending-approve" data-approve-id="${DRMUtils.esc(v.id)}">Approve</button>`:""):"";
 const poster=posterSrc(thumb(v));
 /* 1A Live Mirror (gallery uiux-errors-10c): once the user reacts,
    the mirror registry below is the session truth for this card, so
    a re-render in any section (Latest, Top Rated, Movies, profile)
    paints the same heart/count instead of the stale list payload. */
 const mirror=reactMirror.get(String(v.id));
 const reacted=mirror?mirror.reacted:!!v.reacted_by_me; /* server truth, never localStorage */
 const reactCount=mirror?mirror.count:Number(v.react_count||0);
 /* 4A Integrated Count Pill — exact copy of gallery uiux-errors-5
    (icon, icon background, sizes, colours): heart + count in one
    frosted pill above the genre badge, count shown even at 0. */
 const reactBtn=`<button type="button" class="card-react${reacted?" on":""}" data-react-id="${DRMUtils.esc(v.id)}" data-react-count="${reactCount}" aria-label="React to ${DRMUtils.esc(v.title)}, ${reactCount} reacts">${heartSVG(reacted)}<span class="card-react-count">${reactCount>=1000?(reactCount/1000).toFixed(1).replace(/\.0$/,"")+"K":reactCount}</span></button>`;
 const trailerId=trailerIdOf(v.trailer_url);
 const trailerBtn=trailerId?`<button type="button" class="card-trailer-play" data-trailer-id="${trailerId}" data-trailer-title="${DRMUtils.esc(v.title)}" aria-label="Play trailer of ${DRMUtils.esc(v.title)}">${TRAILER_PLAY}</button>`:"";
 return fillTemplate({pendingClass:isPending?" pending-card":"",id:DRMUtils.esc(v.id),thumb:DRMUtils.esc(poster.src),thumbSrcset:poster.attrs,ratingBadge,typeBadge,qualBadge,catBadge,viewsBadge,reactBtn,trailerBtn,title:DRMUtils.esc(v.title),metaLine,actorRow,pendingLine});
}
/* Fixed 2/3 poster aspect in content-card.css; fit/fitAll
   stay as no-ops for interface compat. */
function fitCardMedia(img){}
function fitAllCardMedia(root){}

/* Card react (design 03 Jump Flip, picked 2026-12-25): heart on the
   poster, one react per card. State is the server's reacted_by_me
   (session/guest-cookie identity) — localStorage disagreed with the
   server after login and inverted the heart. Reacting plays the
   cinematic jump flip. Capture phase so the card click (detail
   open) never fires from the heart. 1A Live Mirror (gallery
   uiux-errors-10c): the same card in several sections syncs
   heart + count instantly — optimistic paint of every instance,
   then the server reply repaints every instance with its truth. */
document.addEventListener("click",e=>{
 const btn=e.target.closest(".card-react");if(!btn)return;
 e.preventDefault();e.stopPropagation();
 const id=btn.dataset.reactId;
 const wasOn=btn.classList.contains("on");
 const wasCount=Number(btn.dataset.reactCount||0);
 /* 1A Live Mirror: paint EVERY instance of this card on the page
    (all sections + Movies panel), never just the clicked heart. */
 const paint=(on,count)=>{
  reactMirror.set(String(id),{reacted:on,count});
  /* 7A: an open context-menu state row for this card follows the
     same paint (optimistic, then server truth). */
  document.querySelectorAll(".card-ctx-react-row").forEach(row=>{
   if(row.dataset.reactId===id)ctxReactPaint(row,on,count);
  });
  document.querySelectorAll(".card-react").forEach(b=>{
   if(b.dataset.reactId!==id)return;
   b.classList.toggle("on",on);
   b.dataset.reactCount=String(count);
   const svg=b.querySelector("svg");if(svg)svg.outerHTML=heartSVG(on);
   const c=b.querySelector(".card-react-count");
   if(c)c.textContent=count>=1000?(count/1000).toFixed(1).replace(/\.0$/,"")+"K":count;
   b.setAttribute("aria-label",(b.getAttribute("aria-label")||"").replace(/, \d+ reacts$/,`, ${count} reacts`));
   b.classList.remove("pop");void b.offsetWidth;b.classList.add("pop");
  });
 };
 paint(!wasOn,Math.max(0,wasCount+(wasOn?-1:1))); /* optimistic; server reply decides */
 fetch("/api/videos/"+encodeURIComponent(id)+"/react",{method:"POST",credentials:"same-origin"}).then(r=>r.ok?r.json():null).then(d=>{
  if(!d){paint(wasOn,wasCount);return;}
  paint(!!d.reacted,Number(d.count||0));
 }).catch(()=>paint(wasOn,wasCount));
 const card=btn.closest(".video-card");
 if(card){card.classList.remove("card-flip");void card.offsetWidth;card.classList.add("card-flip");}
},true);
/* Card context menu (design 01 Frosted Glass, picked 2026-12-25):
   right-click / long-press on a card opens our menu at the pointer,
   flipped to stay on screen. Single heart react on top, then actions. */
const CTX_ICONS={
 open:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
 dl:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12m0 0 5-5m-5 5-5-5M4 21h16"/></svg>',
 share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.5 10.5 7-4m-7 7 7 4"/></svg>',
 copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
 save:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6.5 3.5h11V21L12 16.8 6.5 21z"/></svg>',
 saved:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 3.5h11V21L12 16.8 6.5 21z"/></svg>',
 report:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 21V4h11l-2 4 2 4H5"/></svg>'};
let ctxMenu=null,ctxCard=null;
function savedIds(){try{const l=JSON.parse(localStorage.getItem("drm-saved-cards")||"[]");return Array.isArray(l)?l.map(String):[];}catch(e){return[];}}
function cardToast(text,type){if(window.DRMToast)DRMToast.show(text,type);}
function ctxClose(){if(ctxMenu)ctxMenu.remove();ctxMenu=null;ctxCard=null;}
/* 7A: paint the state row from the card heart's real state. */
function ctxReactPaint(row,on,count){
 row.classList.toggle("on",!!on);
 row.setAttribute("aria-pressed",String(!!on));
 const h=row.querySelector(".card-ctx-react-heart");
 if(h){h.classList.toggle("off",!on);h.textContent=on?"\u2665":"\u2661";}
 const b=row.querySelector(".card-ctx-react-copy b");
 if(b)b.textContent=(on?"Reacted":"Not reacted")+" \u00b7 "+count;
 const s=row.querySelector(".card-ctx-react-copy small");
 if(s)s.textContent=on?"Tap to remove your react":"Tap to react";
}
/* 1A Ad Glass Shield (gallery uiux-errors-10h): an ad card is not
   a movie — right-click / long-press shows the sponsored shield
   pill menu instead of the fake movie menu (Save stored an empty
   id, Share produced /?v=). Root branch in ctxOpen, so both the
   contextmenu and touch long-press handlers are covered. */
function adShieldOpen(card,x,y){
 ctxClose();ctxCard=card;
 ctxMenu=document.createElement("div");
 ctxMenu.className="ad-shield-menu";
 ctxMenu.setAttribute("role","note");
 ctxMenu.setAttribute("aria-label","Sponsored advertisement");
 ctxMenu.innerHTML='<div class="ad-shield-body"><span class="ad-shield-pill">Sponsored \u2022 Ad</span><p class="ad-shield-note">This is an ad, not a movie \u2014 so Save / Share aren\'t here.</p></div>';
 document.body.appendChild(ctxMenu);
 const r=ctxMenu.getBoundingClientRect();
 ctxMenu.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+"px";
 ctxMenu.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+"px";
}
function ctxOpen(card,x,y){
 if(card.classList.contains("ad-card")){adShieldOpen(card,x,y);return;}
 ctxClose();ctxCard=card;
 const id=card.dataset.id||"";
 const heart=card.querySelector(".card-react");
 const reacted=!!heart?.classList.contains("on");
 const reactCount=Number(heart?.dataset.reactCount||0);
 ctxMenu=document.createElement("div");
 ctxMenu.className="card-ctx-menu";
 /* 7A State Glass Row: reacted state + count + tap consequence,
    replacing the old static heart that toggled silently. */
 ctxMenu.innerHTML='<button type="button" class="card-ctx-react-row'+(reacted?" on":"")+'" data-react-id="'+DRMUtils.esc(id)+'" aria-pressed="'+reacted+'"><span class="card-ctx-react-heart'+(reacted?"":" off")+'">'+(reacted?"\u2665":"\u2661")+'</span><span class="card-ctx-react-copy"><b>'+(reacted?"Reacted":"Not reacted")+" \u00b7 "+reactCount+'</b><small>'+(reacted?"Tap to remove your react":"Tap to react")+'</small></span><b class="card-ctx-react-chev">\u203a</b></button>'
  +[["open","Open details"],["dl","Download options"],["share","Share"],["copy","Copy link"]].map(o=>'<button type="button" class="card-ctx-opt" data-act="'+o[0]+'">'+CTX_ICONS[o[0]]+o[1]+'</button>').join("")
  +(()=>{const sv=savedIds().includes(String(id));return '<button type="button" class="card-ctx-opt'+(sv?" saved-state":"")+'" data-act="save">'+(sv?CTX_ICONS.saved:CTX_ICONS.save)+(sv?"Saved — tap to remove":"Save for later")+'</button>';})()
  +'<div class="card-ctx-sep"></div><button type="button" class="card-ctx-opt" data-act="report">'+CTX_ICONS.report+'Report</button>';
 document.body.appendChild(ctxMenu);
 const r=ctxMenu.getBoundingClientRect();
 ctxMenu.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+"px";
 ctxMenu.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+"px";
 ctxMenu.querySelector(".card-ctx-react-row").addEventListener("click",e=>{
  if(!heart)return;
  heart.click(); /* existing optimistic + server react flow paints the row */
  const on=heart.classList.contains("on");
  ctxReactPaint(e.currentTarget,on,Number(heart.dataset.reactCount||0));
  cardToast(on?"\u2665 React added \u2014 state shown, not silent.":"React removed \u2014 you were warned first.");
 });
 ctxMenu.querySelectorAll(".card-ctx-opt").forEach(b=>b.addEventListener("click",async()=>{
  const act=b.dataset.act;ctxClose();
  const url=location.origin+"/?v="+encodeURIComponent(id);
  if(act==="open"){card.click();}
  else if(act==="dl"){card.click();/* detail opens, then scroll its download section into view */
   let tries=0;const iv=setInterval(()=>{tries++;const dl=document.querySelector("#detailBody .dl");if(dl){clearInterval(iv);dl.scrollIntoView({behavior:"smooth",block:"center"});}else if(tries>30)clearInterval(iv);},120);}
  else if(act==="share"){if(navigator.share){try{await navigator.share({url});cardToast("Shared");}catch(e){}}else{try{await navigator.clipboard.writeText(url);cardToast("Link copied");}catch(e){cardToast("Couldn't copy link","error");}}}
  else if(act==="copy"){try{await navigator.clipboard.writeText(url);cardToast("Link copied");}catch(e){cardToast("Couldn't copy link","error");}}
  else if(act==="save"){try{let list=savedIds();const has=list.includes(String(id));list=has?list.filter(x=>x!==String(id)):[String(id),...list];localStorage.setItem("drm-saved-cards",JSON.stringify(list));cardToast(has?"Removed from Saved":"Saved for later");document.dispatchEvent(new CustomEvent("drm-saved-changed"));}catch(e){cardToast("Couldn't save","error");}}
  else if(act==="report"){reportOpen(card);}
 }));
}
/* 1A Frosted Report Sheet (gallery uiux-errors-10d, exact sheet /
   chip / preview / button values in content-card.css): card-menu
   Report opens this sheet in place — reason chips + card preview —
   and submits POST /api/videos/:id/report. The old reload to the
   homepage with a dead report parameter (nothing read it) is
   deleted whole. Success stays in the sheet
   ("✓ Report sent. Moderators will check this link.", gallery
   text); the page never reloads or moves. */
const REPORT_REASONS=["Broken link","Wrong quality","Wrong title","Spam","Other"];
let reportBackdrop=null;
function reportClose(){
 if(reportBackdrop)reportBackdrop.remove();
 reportBackdrop=null;
 if(!document.querySelector(".uf-backdrop:not([hidden]),.fl-backdrop:not([hidden])"))document.body.style.overflow="";
}
function reportOpen(card){
 reportClose();
 const id=card.dataset.id||"";
 const title=(card.querySelector(".title")?.textContent||"this title").trim();
 const thumbSrc=card.querySelector(".poster .thumb")?.currentSrc||card.querySelector(".poster .thumb")?.src||"";
 let reason=REPORT_REASONS[0],sending=false,sent=false;
 reportBackdrop=document.createElement("div");
 reportBackdrop.className="card-report-backdrop";
 reportBackdrop.innerHTML='<div class="card-report-sheet" role="dialog" aria-modal="true" aria-labelledby="cardReportTitle">'
  +'<b id="cardReportTitle">Report this title</b><div class="card-report-muted">Your page stays exactly where it is.</div>'
  +'<div class="card-report-chips" role="radiogroup" aria-label="Report reason">'
  +REPORT_REASONS.map((c,i)=>'<button type="button" class="card-report-chip'+(i===0?" on":"")+'" role="radio" aria-checked="'+(i===0)+'" data-reason="'+DRMUtils.esc(c)+'">'+DRMUtils.esc(c)+'</button>').join("")
  +'</div>'
  +'<div class="card-report-preview">'+(thumbSrc?'<img src="'+DRMUtils.esc(thumbSrc)+'" alt="">':"")
  +'<div class="card-report-preview-text"><b>'+DRMUtils.esc(title)+'</b><div class="card-report-muted" data-report-preview-reason>Reason: '+DRMUtils.esc(reason)+'</div></div></div>'
  +'<div class="card-report-actions"><button type="button" class="card-report-btn ghost" data-report-cancel>Cancel</button>'
  +'<button type="button" class="card-report-btn green" data-report-submit>Submit report</button></div>'
  +'<div class="card-report-status" data-report-status role="status" aria-live="polite" hidden></div></div>';
 document.body.appendChild(reportBackdrop);
 document.body.style.overflow="hidden";
 const sheet=reportBackdrop.querySelector(".card-report-sheet");
 const status=sheet.querySelector("[data-report-status]");
 const submitBtn=sheet.querySelector("[data-report-submit]");
 sheet.querySelectorAll(".card-report-chip").forEach(chip=>chip.addEventListener("click",()=>{
  if(sending||sent)return;
  reason=chip.dataset.reason;
  sheet.querySelectorAll(".card-report-chip").forEach(c=>{const on=c===chip;c.classList.toggle("on",on);c.setAttribute("aria-checked",String(on));});
  sheet.querySelector("[data-report-preview-reason]").textContent="Reason: "+reason;
 }));
 sheet.querySelector("[data-report-cancel]").addEventListener("click",reportClose);
 reportBackdrop.addEventListener("click",e=>{if(e.target===reportBackdrop&&!sending)reportClose();});
 submitBtn.addEventListener("click",async()=>{
  if(sending||sent)return;
  sending=true;submitBtn.disabled=true;submitBtn.textContent="Sending…";
  status.hidden=true;status.classList.remove("error");
  try{
   const r=await fetch("/api/videos/"+encodeURIComponent(id)+"/report",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason})});
   const d=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(d.error||"Report failed. Try again.");
   sent=true;submitBtn.textContent="Sent ✓";
   status.innerHTML=d.already?"<b>✓ Already reported.</b> Moderators already have this title.":"<b>✓ Report sent.</b> Moderators will check this link.";
   status.hidden=false;
   cardToast(d.already?"Already reported. Thank you.":"Report sent. Thank you.");
  }catch(err){
   submitBtn.disabled=false;submitBtn.textContent="Submit report";
   status.textContent=err.message||"Report failed. Try again.";
   status.classList.add("error");status.hidden=false;
  }
  sending=false;
 });
 submitBtn.focus({preventScroll:true});
}
document.addEventListener("contextmenu",e=>{
 const card=e.target.closest(".video-card.drm-card");if(!card)return;
 e.preventDefault();ctxOpen(card,e.clientX,e.clientY);
});
let holdTimer=null;
document.addEventListener("touchstart",e=>{
 const card=e.target.closest(".video-card.drm-card");if(!card)return;
 const t=e.touches[0];
 holdTimer=setTimeout(()=>{holdTimer=null;armLongPressClickSwallow();if(navigator.vibrate)navigator.vibrate(15);ctxOpen(card,t.clientX,t.clientY);},550);
},{passive:true});
["touchend","touchmove","touchcancel"].forEach(ev=>document.addEventListener(ev,()=>{
 clearTimeout(holdTimer);holdTimer=null;
 /* 4A: finger lifted/cancelled after the menu opened — the
    release click (if the browser fires one) is due now, so the
    swallow's 700ms expiry starts here, not at menu open. A move
    before 550ms only cancels the pending timer above; the flag
    was never armed, so scrolling taps are untouched. */
 if(ev!=="touchmove")releaseLongPressClickSwallow();
},{passive:true}));
document.addEventListener("click",e=>{if(ctxMenu&&!e.target.closest(".card-ctx-menu,.ad-shield-menu"))ctxClose();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){ctxClose();reportClose();}});
addEventListener("scroll",()=>ctxClose(),{passive:true});
window.DRMContentCard={html:videoCardHTML,fit:fitCardMedia,fitAll:fitAllCardMedia,savedIds,trailerId:trailerIdOf,openTrailer:trailerOpen};
})();
