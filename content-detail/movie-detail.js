/* DRM-Premium movie detail dialog.
   Interface: window.DRMMovieDetail {open,close,init,html}.
   Dependencies (classic scripts, shared global scope, resolved at call
   time): $, esc(), thumb(), releaseLabel(), drmDialogOpen(),
   drmDialogClose(), bindDialogScroll(), videos array.
   Data: real fields from GET /api/videos — title, category, rating,
   release_date, actor_name/actor_photo, storyline, runtime, cast[]
   ({name,character,photo}; cast_json parsed server-side, parsed here
   too as fallback), youtube_id, video_links[] ({quality,url}), and
   description which upload composes as
   "Country: X | Genre: Y | Audio: Z | Cast: W | Runtime: R" (parsed).
   Sections render only when their data exists — no fake trailer,
   no placeholder download buttons, no hollow columns. */
(function(){
let detailClosing=false,detailOpener=null;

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
function qualityFromTitle(t){
 const m=String(t||"").match(/\b(4K WEB-DL|WEB-DL|WEBRip|BluRay|BDRip|HDRip|HDTC|HDCAM|CAMRip|HDTV|DVDRip|IMAX|Hall Print)\b/i);
 return m?m[1].toUpperCase().replace("WEB-DL","WEB-DL"):"";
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
function detailHTML(v){
 const meta=parseDesc(v);
 const genre=v.genre||meta.genre||"";
 const storyline=v.storyline||v.overview||meta.storyline||"";
 const castPeople=castList(v,meta);
 const quality=v.quality||meta.quality||qualityFromTitle(v.title);
 const year=v.release_date?String(v.release_date).slice(0,4):(v.year||"");
 const links=Array.isArray(v.video_links)?v.video_links.filter(l=>l&&/^https?:\/\//i.test(l.url||"")):[];
 const pills=[];
 if(v.rating)pills.push(`<span class="dpill dpill-rating">★ ${esc(String(v.rating))}<small>/10</small></span>`);
 if(year)pills.push(`<span class="dpill">${esc(year)}</span>`);
 if(v.category&&!(genre&&genre.toLowerCase().includes(v.category.toLowerCase())))pills.push(`<span class="dpill dpill-cat">${esc(v.category)}</span>`);
 if(genre&&genre!==v.category)pills.push(`<span class="dpill">${esc(genre)}</span>`);
 const runtime=runtimeLabel(v.runtime||meta.runtime);if(runtime)pills.push(`<span class="dpill" aria-label="Runtime ${esc(runtime)}">${esc(runtime)}</span>`);
 if(quality)pills.push(`<span class="dpill">${esc(quality)}</span>`);
 if(meta.audio)pills.push(`<span class="dpill">${esc(meta.audio)}</span>`);
 if(meta.country)pills.push(`<span class="dpill">${esc(meta.country)}</span>`);
 if(v.release_date)pills.push(`<span class="dpill dpill-soft">Released ${esc(releaseLabel(v.release_date))}</span>`);
 const trailer=v.youtube_id
  ?`<section class="dsec"><h3>Trailer</h3><div class="detail-player"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube_id)}?rel=0" title="${esc(v.title)} trailer" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div></section>`
  :"";
 const downloads=links.length
  ?`<section class="dsec"><h3>Download</h3><div class="dl-buttons">${links.map(l=>`<a class="dl-btn" href="${esc(l.url)}" target="_blank" rel="noopener" aria-label="Download ${esc(l.quality||"video")}${quality?" "+esc(quality):""}"><span class="dl-ico" aria-hidden="true">↓</span><span class="dl-q">${esc(l.quality||"Download")}</span>${quality?`<span class="dl-src">${esc(quality)}</span>`:""}</a>`).join("")}</div><p class="dl-backup">Site ever down? Our backup channel keeps you connected. <a href="https://t.me/DRM_Backup" target="_blank" rel="noopener">Join t.me/DRM_Backup</a></p></section>`
  :"";
 const cast=castPeople.length
  ?`<section class="dsec"><h3>Cast</h3><div class="dcast-row">${castPeople.map(c=>`<div class="dcast">${c.photo?`<img class="dcast-photo" src="${esc(c.photo)}" alt="${esc(c.name)}" loading="lazy" onerror="this.outerHTML='<span class=\'dcast-photo dcast-fallback\' aria-hidden=\'true\'>${esc((c.name||"?").slice(0,1))}</span>'">`:`<span class="dcast-photo dcast-fallback" aria-hidden="true">${esc((c.name||"?").slice(0,1))}</span>`}<span class="dcast-name">${esc(c.name)}</span>${c.character?`<span class="dcast-char">${esc(c.character)}</span>`:""}</div>`).join("")}</div></section>`
  :"";
 const story=storyline?`<section class="dsec"><h3>Storyline</h3><p class="detail-story">${esc(storyline)}</p></section>`:"";
 const related=videos.filter(x=>x.id!==v.id).sort((a,b)=>(((b.category&&b.category===v.category)||(b.genre&&genre&&b.genre===genre))-((a.category&&a.category===v.category)||(a.genre&&genre&&a.genre===genre)))).slice(0,6);
 const rel=related.length
  ?`<section class="dsec detail-related"><h3>Related</h3><div class="detail-related-grid">${related.map(r=>`<button type="button" class="detail-related-card" data-detail-id="${esc(r.id)}" aria-label="Open ${esc(r.title)}"><span class="rel-thumb"><img src="${esc(thumb(r))}" alt="" loading="lazy" onerror="this.onerror=null;this.src='https://placehold.co/400x600/252728/e5e8eb?text=DRM'">${r.rating?`<span class="rel-rating">★ ${esc(String(r.rating))}</span>`:""}</span><span class="rel-title">${esc(r.title)}</span><span class="rel-sub">${r.release_date?esc(String(r.release_date).slice(0,4)):""}${r.category?" · "+esc(r.category):""}</span></button>`).join("")}</div></section>`
  :"";
 return `<div class="detail-hero"><img class="detail-hero-img" src="${esc(thumb(v))}" alt="" onerror="this.remove()"><div class="detail-hero-fade"></div></div>`
  +`<div class="detail-grid"><div class="detail-col-left"><div class="detail-poster"><img src="${esc(thumb(v))}" alt="${esc(v.title)} poster" onerror="this.onerror=null;this.src='https://placehold.co/400x600/252728/e5e8eb?text=DRM'"></div></div>`
  +`<div class="detail-col-right"><h2 id="detailTitle">${esc(v.title)}</h2>`
  +(pills.length?`<div class="detail-pills">${pills.join("")}</div>`:"")
  +`<div class="detail-actions"><button type="button" class="dshare" data-share aria-label="Share this title">Share</button><span class="dshare-note" role="status" hidden>Link copied</span></div>`
  +story+cast+trailer+downloads
  +`</div></div>`+rel;
}
function openMovieDetail(v){
 const dialog=$("#movieDetailDialog");if(!dialog||detailClosing)return;
 if(!dialog.open&&document.activeElement&&document.activeElement!==document.body)detailOpener=document.activeElement;
 const body=$("#detailBody");if(!body)return;
 body.innerHTML=detailHTML(v);
 if(window.DRMMovieCard&&window.DRMMovieCard.fitAll)window.DRMMovieCard.fitAll(body);
 const u=new URL(location);u.searchParams.set("v",v.id);history.replaceState(null,"",u);
 if(dialog.open){dialog.scrollTop=0;}else{drmDialogOpen(dialog);const closeBtn=dialog.querySelector(".close");if(closeBtn)closeBtn.focus({preventScroll:true});}
}
function closeMovieDetail(){
 const dialog=$("#movieDetailDialog");
 if(!dialog?.open||detailClosing)return;
 detailClosing=true;
 const finish=()=>{
  const body=$("#detailBody");if(body)body.innerHTML="";
  const u=new URL(location);if(u.searchParams.has("v")){u.searchParams.delete("v");history.replaceState(null,"",u);}
  detailClosing=false;
  if(detailOpener&&document.contains(detailOpener))detailOpener.focus({preventScroll:true});
  detailOpener=null;
 };
 drmDialogClose(dialog,finish);
}
function initMovieDetail(){
 const dialog=$("#movieDetailDialog");
 dialog?.addEventListener("cancel",e=>{e.preventDefault();closeMovieDetail();});
 dialog?.addEventListener("click",e=>{if(e.target===dialog)closeMovieDetail();});
 dialog?.addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.preventDefault();closeMovieDetail();return;}
  if(e.key!=="Tab")return;
  const focusable=[...dialog.querySelectorAll('button:not([disabled]),a[href],iframe,[tabindex]:not([tabindex="-1"])')].filter(el=>el.offsetParent!==null||el===document.activeElement);
  if(!focusable.length)return;
  const first=focusable[0],last=focusable[focusable.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
 });
 dialog?.addEventListener("close",()=>{const b=$("#detailBody");if(b)b.innerHTML="";detailClosing=false;});
 bindDialogScroll(dialog);
 $("#detailBody")?.addEventListener("click",async e=>{
  const share=e.target.closest("[data-share]");
  if(share){
   const url=location.href;
   try{
    if(navigator.share){await navigator.share({title:document.title,url});}
    else{await navigator.clipboard.writeText(url);const n=share.parentElement.querySelector(".dshare-note");if(n){n.hidden=false;setTimeout(()=>n.hidden=true,2200);}}
   }catch(err){/* user cancelled */}
   return;
  }
  const rel=e.target.closest("[data-detail-id]");
  if(rel){const target=videos.find(x=>x.id===rel.dataset.detailId);if(target)openMovieDetail(target);}
 });
}
window.DRMMovieDetail={open:openMovieDetail,close:closeMovieDetail,init:initMovieDetail,html:detailHTML};
})();
