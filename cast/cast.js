/* DRM-Premium cast window. Moved from homepage/homepage.js
   (Cast window section: castHTML + openCastWindow).
   Loaded immediately BEFORE homepage.js (after content-detail.js, see
   homepage/homepage.html) so window.DRMCast exists before homepage.js
   init/click bindings run.
   Dependencies (classic scripts, shared global scope, resolved at
   call time): homepage.js's $, drmDialogOpen(), shared
   DRMUtils.esc() (shared/utils.js), and the
   `videos` / `pendingVideos` arrays. Also fetches /api/cast.
   Interface used by homepage.js: window.DRMCast with
   open(id), html(title,year,poster,overview,cast).
   uiux-errors-10 pick 9A Latest-Request Lock (2026-12-26): every
   open() takes a sequence number; a response whose number is no
   longer the latest is ignored, so a slow earlier cast can never
   overwrite a newer title's cast. */
(function(){
let castRequestSeq=0;
/* ================= SECTION: Cast window (2026-12-12) ================= */
/* Tap the actor row under a card -> a window with the full cast (TMDB) and the title's description. */
function castHTML(title,year,poster,overview,cast){
 const members=(cast||[]).map(c=>`<div class="cast-member">${c.photo?`<img src="${DRMUtils.esc(c.photo)}" alt="">`:`<img src="/assets/icons/default-avatar.svg" alt="">`}<strong>${DRMUtils.esc(c.name)}</strong>${c.character?`<span>as ${DRMUtils.esc(c.character)}</span>`:""}</div>`).join("");
 return `${poster?`<img class="cast-poster" src="${DRMUtils.esc(poster)}" alt="">`:""}<h2 id="castTitle">${DRMUtils.esc(title)}${year?" ("+DRMUtils.esc(year)+")":""}</h2><h3>Cast</h3><div class="cast-grid">${members||"<p>No cast listed.</p>"}</div>${overview?`<h3>About this title</h3><p class="cast-overview">${DRMUtils.esc(overview)}</p>`:""}`;
}
async function openCastWindow(id){
 const myRequest=++castRequestSeq; /* 9A: latest open wins */
 const v=[...videos,...(typeof pendingVideos!=="undefined"?pendingVideos:[])].find(x=>x.id===id);
 const dialog=$("#castDialog"),body=$("#castBody");
 if(!v||!dialog||!body)return;
 const raw=String(v.title||"");
 const m=raw.match(/^(.*?)\s*\((\d{4})\)/);
 const base=(m?m[1]:raw.split(" - ")[0]).trim();
 const year=m?m[2]:(String(v.release_date||"").slice(0,4)||"");
 /* 9A gallery loading state: skeleton bars (exact .skel CSS). */
 body.innerHTML=`<h2>${DRMUtils.esc(base)}${year?" ("+DRMUtils.esc(year)+")":""}</h2><div role="status" aria-label="Loading cast"><div class="cast-skel" style="width:70%" aria-hidden="true"></div><div class="cast-skel" style="width:50%" aria-hidden="true"></div></div>`;
 drmDialogOpen(dialog);
 const leadActor=v.actor_name||(v.cast?String(v.cast).split(",")[0].trim():"")||"";
 const fallbackCast=(v.cast?String(v.cast).split(",").map(x=>x.trim()).filter(Boolean):(leadActor?[leadActor]:[])).map(n=>({name:n,character:"",photo:""}));
 const fallbackOverview=v.storyline||v.description||"";
 let d=null;
 try{const r=await fetch("/api/cast?q="+encodeURIComponent(base+(year?" ("+year+")":"")));d=await r.json();}catch(e){}
 if(myRequest!==castRequestSeq)return; /* stale response: ignore */
 if(!dialog.open)return;
 if(d&&d.found){body.innerHTML=castHTML(d.title||base,d.year||year,d.poster||"",d.overview||fallbackOverview,d.cast&&d.cast.length?d.cast:fallbackCast);}
 else{body.innerHTML=castHTML(base,year,"",fallbackOverview,fallbackCast);}
}
document.addEventListener("click",e=>{const d=$("#castDialog");if(d&&d.open&&e.target===d)d.close();});
window.DRMCast={open:openCastWindow,html:castHTML};
})();
