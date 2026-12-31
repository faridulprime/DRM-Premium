/* DRM-Premium cast window. Moved from homepage/homepage.js
   (Cast window section: castHTML + openCastWindow).
   Loaded immediately BEFORE homepage.js (after content-detail.js, see
   homepage/homepage.html) so window.DRMCast exists before homepage.js
   init/click bindings run. Also loaded on the public profile
   (9A In-Place Actions, gallery uiux-errors-10f), where a card's cast
   row opens this window in place instead of navigating home.
   Dependencies: shared DRMUtils.esc() (shared/utils.js) and
   /api/cast. Dialog open/close are owned here (DRMAnim when present,
   native showModal/close otherwise) so no host page globals are
   needed; homepage's `videos` / `pendingVideos` arrays are read only
   when open() is called without a video object.
   Interface: window.DRMCast with
   open(id, video?), html(title,year,poster,overview,cast).
   uiux-errors-10 pick 9A Latest-Request Lock (2026-12-26): every
   open() takes a sequence number; a response whose number is no
   longer the latest is ignored, so a slow earlier cast can never
   overwrite a newer title's cast. */
(function(){
let castRequestSeq=0;
const q=s=>document.querySelector(s);
function castDialogOpen(dialog){
 if(window.DRMAnim){window.DRMAnim.dialogOpen(dialog);return;}
 if(dialog&&!dialog.open)dialog.showModal();
}
function castDialogClose(dialog){
 if(window.DRMAnim){window.DRMAnim.dialogClose(dialog);return;}
 if(dialog&&dialog.open)dialog.close();
}
/* ================= SECTION: Cast window (2026-12-12) ================= */
/* Tap the actor row under a card -> a window with the full cast (TMDB) and the title's description. */
function castHTML(title,year,poster,overview,cast){
 const members=(cast||[]).map(c=>`<div class="cast-member">${c.photo?`<img src="${DRMUtils.esc(c.photo)}" alt="">`:`<img src="/assets/icons/default-avatar.svg" alt="">`}<strong>${DRMUtils.esc(c.name)}</strong>${c.character?`<span>as ${DRMUtils.esc(c.character)}</span>`:""}</div>`).join("");
 return `<div class="cast-head">${poster?`<img class="cast-poster" src="${DRMUtils.esc(poster)}" alt="">`:""}<h2 id="castTitle">${DRMUtils.esc(title)}${year?" ("+DRMUtils.esc(year)+")":""}</h2></div><h3>Cast</h3><div class="cast-grid">${members||"<p>No cast listed.</p>"}</div>${overview?`<h3>About this title</h3><p class="cast-overview">${DRMUtils.esc(overview)}</p>`:""}`;
}
async function openCastWindow(id,video){
 const myRequest=++castRequestSeq; /* 9A: latest open wins */
 const pool=[...(typeof videos!=="undefined"?videos:[]),...(typeof pendingVideos!=="undefined"?pendingVideos:[])];
 const v=video||pool.find(x=>String(x.id)===String(id));
 const dialog=q("#castDialog"),body=q("#castBody");
 if(!v||!dialog||!body)return;
 const raw=String(v.title||"");
 const m=raw.match(/^(.*?)\s*\((\d{4})\)/);
 const base=(m?m[1]:raw.split(" - ")[0]).trim();
 const year=m?m[2]:(String(v.release_date||"").slice(0,4)||"");
 /* 9A gallery loading state: skeleton bars (exact .skel CSS). */
 body.innerHTML=`<h2>${DRMUtils.esc(base)}${year?" ("+DRMUtils.esc(year)+")":""}</h2><div role="status" aria-label="Loading cast"><div class="cast-skel" style="width:70%" aria-hidden="true"></div><div class="cast-skel" style="width:50%" aria-hidden="true"></div></div>`;
 castDialogOpen(dialog);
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
document.addEventListener("click",e=>{
 const d=q("#castDialog");if(!d||!d.open)return;
 if(e.target===d||e.target.closest('[data-close="castDialog"]'))castDialogClose(d);
});
window.DRMCast={open:openCastWindow,html:castHTML};
})();
