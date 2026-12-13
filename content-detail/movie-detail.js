/* DRM-Premium movie detail dialog. Moved from homepage/homepage.js
   (Movie detail popup section + closeMovieDetail + its init bindings).
   Loaded immediately BEFORE homepage.js (after movie-card.js, see
   homepage/homepage.html) so window.DRMMovieDetail exists before
   homepage.js init/render runs. homepage.js calls init() at the exact
   spot where the bindings used to be registered, preserving init order.
   Dependencies from homepage.js (classic scripts, shared global scope,
   resolved at call time): $, esc(), thumb(), releaseLabel(),
   drmDialogOpen(), drmDialogClose(), bindDialogScroll(), and the
   `videos` array (related movies + related-card clicks). Also uses
   window.DRMMovieCard.fitAll() for related poster ratios.
   Interface used by homepage.js: window.DRMMovieDetail with
   open(video), close(), init(), html(video). */
(function(){
const DL_QUALITIES=["480p","720p","1080p","2K","4K"];
let detailClosing=false;
/* ================= SECTION: Movie detail popup ================= */
function detailHTML(v){
 const year=v.release_date?String(v.release_date).slice(0,4):(v.year||"");
 const chips=[];
 if(v.type)chips.push(`<span class="chip chip-red">${esc(v.type)}</span>`);
 if(v.release_date)chips.push(`<span class="chip">📅 Released · ${esc(releaseLabel(v.release_date))}</span>`);
 if(v.category)chips.push(`<span class="chip">${esc(v.category)}</span>`);
 if(v.genre&&v.genre!==v.category)chips.push(`<span class="chip">${esc(v.genre)}</span>`);
 if(v.language||v.subtitles)chips.push(`<span class="chip">${esc([v.language,v.subtitles].filter(Boolean).join(" · "))}</span>`);
 if(v.quality&&v.resolution)chips.push(`<span class="chip">${esc(v.resolution)} · ${esc(v.quality)}</span>`);
 else if(v.quality)chips.push(`<span class="chip">${esc(v.quality)}</span>`);
 const player=v.youtube_id
  ?`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube_id)}?rel=0" title="${esc(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`
  :`<div class="detail-player-still"><img src="${esc(thumb(v))}" alt="" onerror="this.onerror=null;this.src='https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM'"><button type="button" class="detail-play" aria-label="Play trailer"><span>▶</span></button><div class="detail-progress"><i style="width:32%"></i><b></b></div></div><p class="detail-player-note">এই কন্টেন্টের কোনো ট্রেলার যুক্ত করা হয়নি।</p>`;
 const related=videos.filter(x=>x.id!==v.id).sort((a,b)=>(((b.category&&b.category===v.category)||(b.genre&&b.genre===v.genre))-((a.category&&a.category===v.category)||(a.genre&&a.genre===v.genre)))).slice(0,6);
 return `<div class="detail-hero"><img class="detail-hero-img" src="${esc(thumb(v))}" alt="" onerror="this.onerror=null;this.src='https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM'"><div class="detail-hero-fade"></div></div>`
  +`<div class="detail-grid"><div class="detail-col-left"><div class="detail-poster"><img src="${esc(thumb(v))}" alt="" onerror="this.onerror=null;this.src='https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM'"></div>${v.cast?`<h3 class="detail-h detail-h-cast">Cast</h3><p class="detail-cast">${esc(v.cast)}</p>`:""}${v.storyline?`<h3 class="detail-h detail-h-story">Synopsis</h3><p class="detail-story">${esc(v.storyline)}</p>`:""}</div><div class="detail-col-right"><h2 id="detailTitle">${esc(v.title)}${year?" ("+esc(year)+")":""}</h2>${v.rating?`<span class="badge-rating">★ ${esc(String(v.rating))}/10</span>`:""}${chips.length?`<div class="detail-chips">${chips.join("")}</div>`:""}<h3>Watch Trailer</h3><div class="detail-player">${player}</div><div class="detail-downloads"><h3>Downloads</h3><div class="dl-buttons">${DL_QUALITIES.map(q=>`<button type="button" class="dl-btn" data-quality="${q}">Download ${q}</button>`).join("")}</div><div class="dl-backup"><i class="bx bxl-telegram"></i><span>Site ever down? Our backup channel keeps you connected.</span><a href="https://t.me/DRM_Backup" target="_blank" rel="noopener">Join t.me/DRM_Backup</a></div><p id="dlNote" class="dl-note" role="status" hidden></p></div></div></div>`
  +(related.length?`<div class="detail-related"><h3>Related Movies</h3><div class="detail-related-grid">${related.map(r=>`<button type="button" class="detail-related-card" data-detail-id="${esc(r.id)}"><span class="rel-thumb"><img src="${esc(thumb(r))}" alt="" loading="lazy" onerror="this.onerror=null;this.src='https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM'">${r.rating?`<span class="rel-rating">★ ${esc(String(r.rating))}</span>`:""}</span><span class="rel-title">${esc(r.title)}</span><span class="rel-sub">${r.release_date?esc(String(r.release_date).slice(0,4)):""}${(r.genre||r.category)?" · "+esc(r.genre||r.category):""}</span></button>`).join("")}</div></div>`:"");
}
function openMovieDetail(v){
 const dialog=$("#movieDetailDialog");if(!dialog||detailClosing)return;
 const body=$("#detailBody");if(!body)return;
 body.innerHTML=detailHTML(v);
 window.DRMMovieCard.fitAll(body);
 const u=new URL(location);u.searchParams.set("v",v.id);history.replaceState(null,"",u);
 drmDialogOpen(dialog);
}
function closeMovieDetail(){
 const dialog=$("#movieDetailDialog");
 if(!dialog?.open||detailClosing)return;
 detailClosing=true;
 const finish=()=>{
  const body=$("#detailBody");if(body)body.innerHTML="";
  const u=new URL(location);if(u.searchParams.has("v")){u.searchParams.delete("v");history.replaceState(null,"",u);}
  detailClosing=false;
 };
 drmDialogClose(dialog,finish);
}
function initMovieDetail(){
 $("#movieDetailDialog")?.addEventListener("cancel",e=>{e.preventDefault();closeMovieDetail();});
 $("#movieDetailDialog")?.addEventListener("click",e=>{if(e.target===$("#movieDetailDialog"))closeMovieDetail();});
 $("#movieDetailDialog")?.addEventListener("close",()=>{const b=$("#detailBody");if(b)b.innerHTML="";detailClosing=false;});
 bindDialogScroll($("#movieDetailDialog"));
 $("#detailBody")?.addEventListener("click",e=>{
  const dl=e.target.closest(".dl-btn");
  if(dl){const note=$("#dlNote");if(note){note.hidden=false;note.textContent="এই মুভির কোনো ডাউনলোড ফাইল এখনো যুক্ত করা হয়নি।";}return;}
  const rel=e.target.closest("[data-detail-id]");
  if(rel){const target=videos.find(x=>x.id===rel.dataset.detailId);if(target)openMovieDetail(target);}
 });
}
window.DRMMovieDetail={open:openMovieDetail,close:closeMovieDetail,init:initMovieDetail,html:detailHTML};
})();
