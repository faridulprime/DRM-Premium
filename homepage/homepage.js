const $=s=>document.querySelector(s);
/* Shared Patel dialog motion (2026-12-04): every dialog opens/closes through the
   /signup window's animation via window.DRMAnim (site-shell.js). If site-shell.js
   has not loaded yet, fall back to the native showModal/close (no animation, but
   the dialog still works). Do NOT duplicate the keyframes here. */
function drmDialogOpen(d){if(window.DRMAnim){window.DRMAnim.dialogOpen(d);return;}if(d&&!d.open)d.showModal();}
function drmDialogClose(d,done){if(window.DRMAnim){window.DRMAnim.dialogClose(d,done);return;}if(d&&d.open)d.close();if(done)done();}
/* Real content only: cards come from GET /api/videos (approved, published).
   There is no example/placeholder card data anywhere on the site.
   1A server pagination + search (big-errors): the homepage never
   downloads the whole catalogue. Sections, search, the Movies panel
   and Saved each fetch only their page (page/limit/offset, q,
   category, folder filters, ids) and Show more fetches the next page.
   `videos` is only the accumulated cache of rows already fetched
   (card-click lookup, detail Related fallback) — never the catalogue. */
/* ================= SECTION: State ================= */
let videos=[],categories=[],settings={};
let catalogueTotal=null,heroVideo=null,renderSeq=0;
const videoCache=new Map();
function rememberVideos(items){
 return (Array.isArray(items)?items:[]).filter(v=>v&&v.id&&v.title).map(v=>{
  const old=videoCache.get(String(v.id));
  if(old){
   const keep={video_links:old.video_links,_detailLoaded:old._detailLoaded,_detailLoading:old._detailLoading,can_edit:old.can_edit,related:old.related};
   Object.assign(old,v);
   for(const k of Object.keys(keep))if(keep[k]!==undefined)old[k]=keep[k];
   return old;
  }
  videoCache.set(String(v.id),v);videos.push(v);return v;
 });
}
async function fetchVideosPage(params){
 const r=await fetch("/api/videos?"+params.toString(),{credentials:"same-origin"});
 if(!r.ok)throw new Error("Catalogue page unavailable");
 const d=await r.json();
 if(Array.isArray(d.items))d.items=rememberVideos(d.items);
 return d;
}
function catalogueScopeParams(extra){
 const params=new URLSearchParams();
 if(activeCategorySlug&&activeCategorySlug!=="all")params.set("category",activeCategorySlug);
 if(folderFilters.size)params.set("filters",JSON.stringify([...folderFilters.values()].map(f=>({group:f.group,canonical:f.canonical||f.label,year:f.year||undefined}))));
 for(const [k,v] of Object.entries(extra||{}))if(v!==undefined&&v!==null&&v!=="")params.set(k,String(v));
 return params;
}
function catalogueScopeSig(includeQuery){
 return activeCategorySlug+"|"+[...folderFilters.values()].map(f=>f.group+":"+(f.canonical||f.label)+":"+(f.year||"")).sort().join("|")
  +(includeQuery?"|q:"+(window.DRMSearch?window.DRMSearch.query():""):"");
}
/* Scope total (category + folder filters, no search) for the filter
   tray count and empty states; cached per scope, one limit=1 page. */
const scopeTotalCache=new Map();
let scopeTotalKnown={sig:"",total:null};
async function fetchScopeTotal(){
 const sig=catalogueScopeSig(false);
 if(scopeTotalCache.has(sig))return scopeTotalCache.get(sig);
 const promise=fetchVideosPage(catalogueScopeParams({limit:1})).then(d=>{const total=Number(d.total||0);scopeTotalKnown={sig,total};return total;});
 scopeTotalCache.set(sig,promise);
 promise.catch(()=>{if(scopeTotalCache.get(sig)===promise)scopeTotalCache.delete(sig);});
 return promise;
}
/* Folder count pills come from the server (counts=<group>), counted
   with the same predicates the filter uses; folders-navigation.js
   reads them through this interface and asks ensure() on panel open. */
const folderCountsCache=new Map();
window.DRMFolderCounts={
 total:()=>catalogueTotal,
 get(group,label){
  const entry=folderCountsCache.get(catalogueScopeSig(false)+"|"+group);
  if(!entry||!(entry.counts))return null;
  return Object.prototype.hasOwnProperty.call(entry.counts,label)?entry.counts[label]:null;
 },
 ensure(group){
  const key=catalogueScopeSig(false)+"|"+group;
  if(folderCountsCache.has(key))return folderCountsCache.get(key).promise;
  const promise=fetchVideosPage(catalogueScopeParams({counts:group})).then(d=>{
   folderCountsCache.set(key,{counts:d.counts||{},promise});
   const active=document.activeElement;
   if(!(active&&active.classList&&active.classList.contains("folder-nav-finder-input")))window.MovieFoldersRefresh?.();
   return d;
  }).catch(()=>null);
  folderCountsCache.set(key,{counts:null,promise});
  return promise;
 }
};
function invalidateCatalogueCaches(){
 sectionState.clear();scopeTotalCache.clear();folderCountsCache.clear();
 searchState={sig:"",items:[],total:0,suggestion:null};
 savedState={sig:"",items:[],total:0,shown:24};
 moviesState={sig:"",items:[],total:null};
}
let categoryOptionsKey="";
/* 1A Frosted Category Pill (gallery uiux-errors-10e): the visible
   pill above the grid IS the category filter — current category +
   chevron, tap opens the frosted menu, All is the default. The old
   hidden dropdown state (unreachable from the homepage) is deleted
   whole; this slug is the one state, options rebuilt from real
   categories in categoryOptions(). */
let activeCategorySlug="all";
const RENDER_BATCH=24;
/* Homepage sections (D1 home_sections), fetched once per page load.
   (render falls back to the two built-in sections); [] = owner deleted all. */
let homeSections=null,homeSectionsPromise=null;
const FALLBACK_SECTIONS=[
 {id:"sec_latest",title:"Latest Released",sort_by:"release_date",sort_dir:"desc",categories:["all"],card_limit:30,sort_order:1,visible:1},
 {id:"sec_toprated",title:"Top Rated",sort_by:"rating",sort_dir:"desc",categories:["all"],card_limit:30,sort_order:2,visible:1}
];
const bn=n=>Number(n||0).toLocaleString("en-US");
/* 1A Glass Section Continuation (gallery uiux-errors-10b): a section
   shows its card_limit first, with a shown/total count chip, a green
   progress bar and Show more (+30, in place, scroll never moves) /
   Show less until the whole pool is reachable. State is per section
   id and resets when the category/folder filter changes. */
const SECTION_STEP=30;
const sectionState=new Map();
function sectionFootHTML(state){
 const total=state.total??state.pool.length,shown=Math.min(state.shown,total);
 const pct=total?Math.round(shown/total*100):100;
 return '<div class="sec-continuation"'+(total<=state.initial&&shown<=state.initial?" hidden":"")+'>'
  +'<div class="sec-progress" aria-hidden="true"><i style="width:'+pct+'%"></i></div>'
  +'<div class="sec-continuation-row"><span class="sec-showing">Showing '+shown+' of '+total+' titles</span>'
  +'<span class="sec-continuation-btns"><button type="button" class="sec-less" data-sec-less'+(shown<=state.initial?" hidden":"")+'>Show less</button>'
  +'<button type="button" class="sec-more" data-sec-more'+(shown>=total?" disabled":"")+'>'+(shown>=total?"All "+total+" shown":"Show more")+'</button></span></div></div>';
}
function updateSectionFoot(el,state){
 const total=state.total??state.pool.length,shown=Math.min(state.shown,total);
 const chip=el.querySelector(".sec-count-chip");if(chip)chip.textContent=shown+" / "+total;
 const foot=el.querySelector(".sec-continuation");if(!foot)return;
 foot.hidden=total<=state.initial&&shown<=state.initial;
 const bar=foot.querySelector(".sec-progress i");if(bar)bar.style.width=(total?Math.round(shown/total*100):100)+"%";
 const note=foot.querySelector(".sec-showing");if(note)note.textContent="Showing "+shown+" of "+total+" titles";
 const less=foot.querySelector("[data-sec-less]");if(less)less.hidden=shown<=state.initial;
 const more=foot.querySelector("[data-sec-more]");
 if(more){more.disabled=shown>=total;more.textContent=shown>=total?"All "+total+" shown":"Show more";}
}
/* 2A: reason chip + matched-text highlight on search result cards
   (styles in search/search.css). Cards are matched to items by order;
   ad cards carry .ad-card and are skipped. */
function decorateSearchCards(root,items,startIndex=0){
 const q=window.DRMSearch?window.DRMSearch.query():"";
 if(!q||!root)return;
 const cards=root.querySelectorAll(".video-card:not(.ad-card)");
 const words=q.split(/\s+/).filter(w=>/^[\p{L}\p{N}][\p{L}\p{N}-]*$/u.test(w)).sort((a,b)=>b.length-a.length);
 const re=words.length?new RegExp("("+words.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")","gi"):null;
 items.forEach((v,j)=>{
  const i=startIndex+j,card=cards[i];if(!card)return;
  const titleEl=card.querySelector(".title");
  if(titleEl&&re&&re.test(titleEl.textContent)){
   re.lastIndex=0;
   titleEl.innerHTML=DRMUtils.esc(titleEl.textContent).replace(re,'<mark class="search-mark">$1</mark>');
  }
  const copy=card.querySelector(".card-copy");
  if(copy&&!copy.querySelector(".search-reason-row")){
   const reason=window.DRMSearch.reason(v);
   const row=document.createElement("div");
   row.className="search-reason-row";
   row.innerHTML=(i===0&&reason==="Exact title"?'<span class="search-chip is-title">#1 exact</span>':"")
    +'<span class="search-chip '+(reason.includes("title")||reason.includes("Title")?"is-title":"is-field")+'">'+DRMUtils.esc(reason)+"</span>";
   copy.append(row);
  }
 });
}
/* Poster loading (1A): the first cards of a grid stay eager (above
   the fold, the black-poster fix in content-card/), the rest are
   lazy + low priority — same w500/srcset quality, only the download
   timing changes. content-card/ itself is untouched; the homepage
   owns how many of its grids' posters load up front. */
const EAGER_POSTERS=12;
function cardsHTML(items,eagerCount=EAGER_POSTERS){
 return items.map((v,i)=>{
  const html=window.DRMContentCard.html(v);
  return i<eagerCount?html:html.replace('<img class="thumb"','<img class="thumb" loading="lazy" fetchpriority="low"');
 }).join("");
}
let builderStyleConfig={};
const RELEASE_MONTHS_SHORT=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function releaseLabel(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||""));return m?Number(m[3])+" "+RELEASE_MONTHS_SHORT[Number(m[2])-1]+" "+m[1]:"";}
/* Section heading colours (automatic): the main title's colour system — all
   words except the last in silver (.dst-main), the last word in rose-red
   (.dst-accent). A one-word title is entirely rose-red. Any heading rendered
   through this helper gets the colours with no extra work. */
function sectionTitleHTML(text){
 const words=String(text||"").trim().split(/\s+/).filter(Boolean);
 if(!words.length)return "";
 if(words.length===1)return '<span class="dst-accent">'+DRMUtils.esc(words[0])+'</span>';
 const last=words.pop();
 return '<span class="dst-main">'+DRMUtils.esc(words.join(" "))+'</span> <span class="dst-accent">'+DRMUtils.esc(last)+'</span>';
}
async function fetchHomeSections(force=false){
 if(!force&&homeSections)return homeSections;
 if(!force&&homeSectionsPromise)return homeSectionsPromise;
 homeSectionsPromise=(async()=>{
  try{
   const r=await fetch("/api/home-sections",{credentials:"same-origin",cache:"no-store"});
   if(!r.ok)throw new Error("home-sections unavailable");
   const d=await r.json();
   homeSections=Array.isArray(d)?d:[];
  }catch(e){homeSections=null;}
  return homeSections;
 })();
 return homeSectionsPromise;
}

/* Owner homepage-section manager (2026-12-26): create / edit /
   hide / reorder / delete the DB sections rendered above. Owner
   only — the API enforces it too; this UI never renders for
   anyone else. Categories: comma-separated slugs, or "all". */
let sectionManagerBusy=false;
async function sectionApi(method,path,body){
 const r=await fetch(path,{method,credentials:"same-origin",headers:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
 const d=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(d.error||"Section change failed.");
 return d;
}
async function refreshSections(){homeSections=null;homeSectionsPromise=null;sectionState.clear();await fetchHomeSections(true);render();}
let sectionPanelOpen=false,sectionOpenId=null,sectionDrafts={};
/* Sections pill drag: desktop drag anywhere; mobile hold (350ms) then
   drag, plain tap still opens. Position persists per device in
   localStorage and is clamped inside the viewport. */
function bindSectionTriggerDrag(trig){
 const KEY="drm-sections-pill-pos-v1",M=8;
 const clamp=(x,y)=>{const r=trig.getBoundingClientRect();return{x:Math.min(Math.max(M,x),Math.max(M,innerWidth-r.width-M)),y:Math.min(Math.max(M,y),Math.max(M,innerHeight-r.height-M))};};
 const place=(x,y)=>{const p=clamp(x,y);trig.style.left=p.x+"px";trig.style.top=p.y+"px";trig.style.right="auto";trig.style.bottom="auto";return p;};
 try{const s=JSON.parse(localStorage.getItem(KEY)||"null");if(s&&isFinite(s.x)&&isFinite(s.y))place(s.x,s.y);}catch(e){}
 addEventListener("resize",()=>{if(trig.style.left)place(parseFloat(trig.style.left),parseFloat(trig.style.top));});
 let drag=null,suppressClick=false;
 trig.addEventListener("contextmenu",e=>e.preventDefault());
 trig.addEventListener("pointerdown",e=>{
  if(e.button!==undefined&&e.button!==0)return;
  const r=trig.getBoundingClientRect();
  drag={id:e.pointerId,type:e.pointerType,sx:e.clientX,sy:e.clientY,ox:r.left,oy:r.top,armed:e.pointerType==="mouse",moved:false,timer:0};
  /* Capture now, not on first move: touch moves keep targeting the pill
     even when the finger slides off it during the hold/drag. */
  try{trig.setPointerCapture(e.pointerId);}catch(err){}
  if(e.pointerType!=="mouse"){
   drag.timer=setTimeout(()=>{if(!drag)return;drag.armed=true;trig.classList.add("is-armed");try{navigator.vibrate&&navigator.vibrate(12);}catch(err){}},350);
  }
 });
 trig.addEventListener("pointermove",e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy,dist=Math.hypot(dx,dy);
  if(!drag.armed){if(dist>10){clearTimeout(drag.timer);drag=null;}return;}
  if(!drag.moved&&dist<=(drag.type==="mouse"?5:2))return;
  if(!drag.moved){drag.moved=true;trig.classList.remove("is-armed");trig.classList.add("is-dragging");}
  e.preventDefault();place(drag.ox+dx,drag.oy+dy);
 });
 const end=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  clearTimeout(drag.timer);trig.classList.remove("is-armed","is-dragging");
  if(drag.moved||(drag.armed&&drag.type!=="mouse")){
   suppressClick=true;setTimeout(()=>{suppressClick=false;},350);
   const r=trig.getBoundingClientRect(),p=place(r.left,r.top);
   try{localStorage.setItem(KEY,JSON.stringify(p));}catch(err){}
  }
  drag=null;
 };
 trig.addEventListener("pointerup",end);
 trig.addEventListener("pointercancel",end);
 trig.addEventListener("click",e=>{
  if(suppressClick){e.preventDefault();e.stopImmediatePropagation();return;}
  sectionPanelOpen=!sectionPanelOpen;ensureSectionManager();
 });
 trig.addEventListener("keydown",e=>{
  const step=e.shiftKey?24:8;let dx=0,dy=0;
  if(e.key==="ArrowLeft")dx=-step;else if(e.key==="ArrowRight")dx=step;
  else if(e.key==="ArrowUp")dy=-step;else if(e.key==="ArrowDown")dy=step;else return;
  e.preventDefault();const r=trig.getBoundingClientRect(),pos=place(r.left+dx,r.top+dy);
  try{localStorage.setItem(KEY,JSON.stringify(pos));}catch(err){}
 });
}
function ensureSectionManager(){
 const isOwner=window.__currentUser?.role==="owner";
 let box=$("#sectionManager"),trig=$("#sectionManagerTrigger");
 if(!isOwner){if(box)box.remove();if(trig)trig.remove();sectionPanelOpen=false;return;}
 if(!trig){
  trig=document.createElement("button");trig.id="sectionManagerTrigger";trig.type="button";
  trig.className="sm-trigger";trig.textContent="Sections";trig.setAttribute("aria-haspopup","dialog");trig.setAttribute("aria-controls","sectionManager");
  document.body.append(trig);
  bindSectionTriggerDrag(trig);
 }
 if(!box){
  box=document.createElement("div");box.id="sectionManager";box.className="section-manager";
  document.body.append(box);
  refreshSections().catch(()=>{});
 }
 trig.setAttribute("aria-expanded",String(sectionPanelOpen));
 if(sectionManagerBusy)return;
 const sig=JSON.stringify(homeSections)+"|"+sectionPanelOpen;
 if(box.dataset.renderedFor===sig)return;
 box.dataset.renderedFor=sig;
 const secs=homeSections===null?[]:(homeSections||[]);
 const esc=DRMUtils.esc;
 /* Preserve unsaved edits + which row is open across re-renders
    (open/close, refresh) instead of silently discarding them. */
 box.querySelectorAll(".sm-row").forEach(r=>{
  if(r.classList.contains("is-open"))sectionOpenId=r.dataset.id;
  const d=sectionDrafts[r.dataset.id]||{};
  const t=r.querySelector(".sm-title"),c=r.querySelector(".sm-cats"),l=r.querySelector(".sm-limit"),v=r.querySelector(".sm-vis input");
  if(t)d.title=t.value;if(c)d.cats=c.value;if(l)d.limit=l.value;if(v)d.visible=v.checked;
  sectionDrafts[r.dataset.id]=d;
 });
 if(sectionOpenId===null&&secs.length)sectionOpenId=String(secs[0].id);
 const sortNames={release_date:"Release date",rating:"Rating",title:"Title"};
 box.innerHTML='<div class="sm-scrim"'+(sectionPanelOpen?"":" hidden")+'></div>'
  +'<aside class="sm-panel'+(sectionPanelOpen?" is-open":"")+'" role="dialog" aria-modal="true" aria-label="Homepage Sections"'+(sectionPanelOpen?"":" hidden")+'>'
  +'<div class="sm-head"><span class="sm-dot"></span><strong>Homepage Sections</strong>'
  +'<button type="button" class="sm-close" aria-label="Close">✕</button></div>'
  +'<div class="sm-sub">Owner only · reorder, then Save each section</div>'
  +'<div class="sm-rows">'
  +(homeSections===null?'<p class="sm-note">Sections could not be loaded.</p>':"")
  +(homeSections!==null&&!secs.length?'<p class="sm-note">No sections yet.</p>':"")
  +secs.map((sec,i)=>{const d=sectionDrafts[sec.id]||{},vis=d.visible!==undefined?d.visible:sec.visible,open=String(sec.id)===String(sectionOpenId);return '<div class="sm-row'+(open?" is-open":"")+(vis?"":" is-hidden-sec")+'" data-id="'+esc(sec.id)+'">'
   +'<div class="sm-r-top" role="button" tabindex="0" aria-expanded="'+open+'">'
   +'<span class="sm-r-name">'+esc(d.title!==undefined?d.title:sec.title)+'</span>'
   +'<span class="sm-r-meta">'+esc(sortNames[sec.sort_by]||"Release date")+' · '+(Number(d.limit!==undefined?d.limit:sec.card_limit)||30)+' cards'+(vis?"":" · hidden")+'</span>'
   +'<span class="sm-chev">▾</span></div>'
   +'<div class="sm-r-body"><div class="sm-r-inner">'
   +'<label class="sm-f">Title<input class="sm-title" value="'+esc(d.title!==undefined?d.title:sec.title)+'" maxlength="60"></label>'
   +'<div class="sm-two"><div class="sm-f">Sort by<div class="sm-dd-wrap sm-sort-dd"></div></div>'
   +'<div class="sm-f">Direction<div class="sm-dd-wrap sm-dir-dd"></div></div></div>'
   +'<div class="sm-two"><label class="sm-f">Categories<input class="sm-cats" value="'+esc(d.cats!==undefined?d.cats:(sec.categories||["all"]).join(", "))+'" placeholder="all"></label>'
   +'<label class="sm-f">Card limit<input class="sm-limit" type="number" min="1" max="60" value="'+(Number(d.limit!==undefined?d.limit:sec.card_limit)||30)+'"></label></div>'
   +'<div class="sm-actions">'
   +'<button type="button" class="sm-icon sm-up" '+(i===0?"disabled":"")+' aria-label="Move up">↑</button>'
   +'<button type="button" class="sm-icon sm-down" '+(i===secs.length-1?"disabled":"")+' aria-label="Move down">↓</button>'
   +'<button type="button" class="sm-save">Save</button>'
   +'<button type="button" class="sm-del">Delete</button>'
   +'<label class="sm-vis"><input type="checkbox" '+(vis?"checked":"")+'><span class="sm-sw"></span>Visible</label>'
   +'</div></div></div></div>';}).join("")
   +'</div><div class="sm-foot"><button type="button" class="sm-add"'+(homeSections===null?" disabled":"")+'>+ Add section</button></div></aside>';
 const close=()=>{sectionPanelOpen=false;ensureSectionManager();trig.focus();};
 box.querySelector(".sm-close").onclick=close;
 box.querySelector(".sm-scrim").onclick=close;
 const run=async(fn,clearId)=>{if(sectionManagerBusy)return;sectionManagerBusy=true;
  box.querySelectorAll("button,input").forEach(el=>{el.disabled=true;});
  try{await fn();if(clearId!==undefined)delete sectionDrafts[clearId];await refreshSections();}
  catch(e){alert(e.message||"Section change failed.");}
  finally{sectionManagerBusy=false;const b=$("#sectionManager");if(b)delete b.dataset.renderedFor;ensureSectionManager();}};
 box.querySelector(".sm-add").onclick=()=>run(()=>sectionApi("POST","/api/home-sections",{title:"New Section",sort_by:"release_date",sort_dir:"desc",categories:["all"],card_limit:30,visible:true}));
 box.querySelectorAll(".sm-row").forEach((row,i)=>{
  const id=row.dataset.id,top=row.querySelector(".sm-r-top"),sec=secs[i];
  /* Premium custom dropdowns: site component #02 Apple Frosted
     (dropdown/), same values/API as the old native selects. */
  const sortDd=window.DRMDropdown.create(row.querySelector(".sm-sort-dd"),{label:"Sort by",options:["release_date","rating","title"].map(v=>({value:v,label:sortNames[v]})),value:(sectionDrafts[id]||{}).sort_by||sec.sort_by||"release_date"});
  const dirDd=window.DRMDropdown.create(row.querySelector(".sm-dir-dd"),{label:"Direction",options:[{value:"desc",label:"Newest / highest first"},{value:"asc",label:"Oldest / lowest first"}],value:((sectionDrafts[id]||{}).sort_dir||sec.sort_dir)==="asc"?"asc":"desc"});
  sortDd.root.addEventListener("change",()=>{(sectionDrafts[id]=sectionDrafts[id]||{}).sort_by=sortDd.value;});
  dirDd.root.addEventListener("change",()=>{(sectionDrafts[id]=sectionDrafts[id]||{}).sort_dir=dirDd.value;});
  const toggle=()=>{row.classList.add("is-anim");const open=row.classList.toggle("is-open");sectionOpenId=open?id:null;top.setAttribute("aria-expanded",String(open));};
  top.onclick=toggle;
  top.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();toggle();}};
  row.querySelector(".sm-title").addEventListener("input",e=>{row.querySelector(".sm-r-name").textContent=e.target.value||"Untitled";});
  row.querySelector(".sm-vis input").addEventListener("change",e=>{row.classList.toggle("is-hidden-sec",!e.target.checked);});
  row.querySelector(".sm-save").onclick=()=>{
   const titleEl=row.querySelector(".sm-title"),title=titleEl.value.trim();
   if(!title){titleEl.classList.add("is-invalid");titleEl.focus();return;}
   titleEl.classList.remove("is-invalid");
   const cats=row.querySelector(".sm-cats").value.split(",").map(x=>x.trim()).filter(Boolean);
   run(()=>sectionApi("PUT","/api/home-sections/"+encodeURIComponent(id),{
    title,sort_by:sortDd.value,sort_dir:dirDd.value,
    categories:cats.length?cats:["all"],
    card_limit:Math.min(60,Math.max(1,Number(row.querySelector(".sm-limit").value)||30)),
    visible:row.querySelector(".sm-vis input").checked}),id);};
  row.querySelector(".sm-del").onclick=()=>{if(confirm("Delete this homepage section?"))run(()=>sectionApi("DELETE","/api/home-sections/"+encodeURIComponent(id)),id);};
  const move=dir=>{const ids=secs.map(x=>x.id);const j=i+dir;if(j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];run(()=>sectionApi("POST","/api/home-sections/reorder",{ids}));};
  row.querySelector(".sm-up").onclick=()=>move(-1);
  row.querySelector(".sm-down").onclick=()=>move(1);
 });
 if(sectionPanelOpen){
  const panel=box.querySelector(".sm-panel");
  if(!panel.contains(document.activeElement))box.querySelector(".sm-close").focus();
  panel.onkeydown=e=>{
   if(e.key!=="Tab")return;
   const f=[...panel.querySelectorAll("button:not([disabled]),input:not([disabled]),[tabindex='0']")]
     .filter(el=>el.offsetParent!==null||el===document.activeElement);
   if(!f.length)return;
   const first=f[0],last=f[f.length-1];
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  };
 }
}
document.addEventListener("keydown",e=>{
 if(e.key!=="Escape"||!sectionPanelOpen)return;
 if(document.querySelector(".drm-dd.open"))return; /* dropdown closes first */
 sectionPanelOpen=false;ensureSectionManager();
 const t=$("#sectionManagerTrigger");if(t)t.focus();
});

/* Card/hero click opens the content detail (download links live there). */
function play(v){window.DRMContentDetail?.open(v);}
/* Content detail popup moved to content-detail/content-detail.js (window.DRMContentDetail). */
/* Cast window moved to cast/cast.js (window.DRMCast). */
/* Popup scroll rule (2026-12-02): wheel over the popup scrolls only the popup — the page behind never moves. Wheel over the backdrop (outside the popup box) scrolls the page behind instead. */
/* ================= SECTION: Dialog scroll rule ================= */
function bindDialogScroll(dialog){
 if(!dialog||dialog._scrollBound)return;dialog._scrollBound=true;
 dialog.addEventListener("wheel",e=>{
  const dy=e.deltaMode===1?e.deltaY*16:e.deltaMode===2?e.deltaY*dialog.clientHeight:e.deltaY;
  if(e.target===dialog){e.preventDefault();window.scrollBy(0,dy);return;}
  const atTop=dialog.scrollTop<=0;
  const atBottom=dialog.scrollTop+dialog.clientHeight>=dialog.scrollHeight-1;
  if((dy<0&&atTop)||(dy>0&&atBottom))e.preventDefault();
 },{passive:false});
}
/* ================= SECTION: Settings + brand (applySettings) ================= */
function applySettings(){
 const pairs={heroEyebrow:"hero_eyebrow",libraryEyebrow:"library_eyebrow",libraryTitle:"library_title",footerText:"footer_text"};
 for(const [id,key] of Object.entries(pairs)){const el=$("#"+id);if(el&&settings[key])el.textContent=settings[key];}
  // Brand is the SVG logo; legacy site_name/brand settings never overwrite it.
  // Hero background comes from the highest-rated real video in render();
  // a saved hero_image only wins when it is not the old Unsplash placeholder.
  const heroEl=$("#hero");
  if(heroEl&&settings.hero_image&&!/images\.unsplash\.com/.test(settings.hero_image))heroEl.style.backgroundImage=`linear-gradient(90deg,#080808 0%,rgba(8,8,8,.86) 32%,rgba(8,8,8,.12) 100%),url("${settings.hero_image}")`;
  if(heroEl&&settings.show_hero==="false")heroEl.hidden=true;
 if(settings.show_library==="false")$("#browse").hidden=true;
 if(settings.accent_color&&/^#[0-9a-f]{6}$/i.test(settings.accent_color)){document.documentElement.style.setProperty("--red",settings.accent_color);document.documentElement.style.setProperty("--accent",settings.accent_color);}
 document.title="DRM– Homepage. </>";
}

function applyBuilderStyleConfig(){
 for(const item of Object.values(builderStyleConfig)){if(!item||typeof item.selector!=="string")continue;let el;try{el=document.querySelector(item.selector)}catch{}if(!el)continue;if(typeof item.text==="string"&&item.replaceText===true&&el.children.length===0)el.textContent=item.text;const s=item.style||{};if(Number.isFinite(s.fontSize))el.style.fontSize=s.fontSize+"px";if(/^#[0-9a-f]{6}$/i.test(s.color||""))el.style.color=s.color;if(/^#[0-9a-f]{6}$/i.test(s.background||""))el.style.backgroundColor=s.background;if(s.shadow&&/^#[0-9a-f]{6}$/i.test(s.shadow.color||""))el.style.textShadow=(s.shadow.x||0)+"px "+(s.shadow.y||0)+"px "+(s.shadow.blur||0)+"px "+s.shadow.color;}
}

/* ================= SECTION: Folder + category filtering (client-side) =================
   Movies-panel folders (home-folders.js) filter the real
   /api/videos array in the browser — no folder database needed. Folder
   semantics come from the fields upload actually stores: category /
   category_slug, release_date, and description composed as
   "Country: X | Genre: Y | Audio: Z | Cast: W". */
/* 6A Multi-Chip Filter Tray (gallery uiux-errors-10g): one filter
   per folder group (genre, year, dubbed, country, collections,
   subtitles, industry) in a Map, combined AND with each other and
   with the category pill — picking Year no longer erases Genre.
   Each chip removes only its own group. {group,label,canonical,
   year} per entry; label is display-only, canonical is the
   taxonomy name filtering matches. The old single-filter root is
   deleted, not overridden. */
const folderFilters=new Map();
function matchesAllFolders(v){return [...folderFilters.values()].every(f=>matchesFolder(v,f));}
const slugifyCategory=value=>String(value||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
function videoMeta(v){
 const out={};
 for(const part of String(v?.description||"").split("|")){
  const i=part.indexOf(":");if(i<0)continue;
  const k=part.slice(0,i).trim().toLowerCase(),val=part.slice(i+1).trim();
  if(val&&val!=="—")out[k]=val;
 }
 return out;
}
function matchesCategory(v,value){
 if(!value||value==="all")return true;
 const want=slugifyCategory(value);
 return want===slugifyCategory(v.category_slug||"")||want===slugifyCategory(v.category||"")||value===v.category;
}
const FOLDER_COUNTRIES=["bangladesh","india","united states","united kingdom","south korea","japan","china","hong kong","taiwan","france","germany","italy","spain","turkey","iran","thailand","indonesia","malaysia","australia","canada"];
function matchesFolder(v,f){
 if(!f)return true;
 const meta=videoMeta(v);
 const title=String(v.title||""),desc=String(v.description||"");
 const audio=(meta.audio||meta.language||"").toLowerCase();
 const country=(meta.country||"").toLowerCase();
 const genre=(meta.genre||v.genre||"").toLowerCase();
 const hay=(title+" "+desc).toLowerCase();
 const label=String(f.canonical||f.label||"").trim(),key=label.toLowerCase().replaceAll("_"," ");
 if(f.group==="year"||f.year)return String(v.release_date||"").slice(0,4)===String(f.year||label);
 if(f.group==="genre"){
  const want=key==="science fiction"?"science fiction":key;
  return genre.split(/[,/]/).map(x=>x.trim()).some(g=>g===want||(want==="science fiction"&&g==="sci-fi"))||slugifyCategory(v.category)===slugifyCategory(label);
 }
 if(f.group==="country"){
  if(key==="other countries")return Boolean(country)&&!FOLDER_COUNTRIES.includes(country);
  return country===key||country.split(/[,/]/).map(x=>x.trim()).includes(key);
 }
 if(f.group==="dubbed-movies"){
  const dubbed=/\b(dubbed|dual audio|multi audio)\b/.test(hay);
  if(!dubbed)return false;
  const lang=key.replace(/\s*dubbed$/,"").trim();
  if(lang==="other")return !/(bangla|bengali|hindi|english)/.test(audio+" "+hay);
  return (audio+" "+hay).includes(lang)||(lang==="bangla"&&(audio+" "+hay).includes("bengali"));
 }
 if(f.group==="subtitles"){
  const sub=/(subtitle|subtitles|esub|bsub|subbed)/.test(hay);
  if(!sub)return false;
  const lang=key.replace(/\s*subtitles?$/,"").trim();
  if(lang==="other")return !/(bangla|bengali|english|hindi|arabic|spanish|french)/.test(hay);
  return hay.includes(lang)||(lang==="bangla"&&hay.includes("bengali"));
 }
 if(f.group==="collections"){
  if(matchesCategory(v,label))return true;
  if(key.includes("editor"))return Boolean(Number(v.featured));
  if(key.includes("award"))return (Number(v.rating)||0)>=8.5;
  if(key.includes("series"))return ["web-series","tv-show"].includes(slugifyCategory(v.category_slug||v.category))||/\b(series|season|episode)\b/.test(hay);
  if(/franchise|universe|sequel|prequel/.test(key))return hay.includes(key.replace(/s$/,""))||/\b(part|chapter|sequel|prequel)\s*\d*\b/.test(title.toLowerCase());
  return hay.includes(key);
 }
 /* all-movies children are film industries (Bollywood, Telugu Movies…) */
 const industry={
  "bangla movies":()=>/(bangla|bengali)/.test(audio+" "+hay)||country==="bangladesh",
  "bengali movies india":()=>/(bangla|bengali)/.test(audio+" "+hay)&&country==="india",
  "bollywood":()=>audio.includes("hindi")||(country==="india"&&hay.includes("hindi")),
  "hollywood":()=>audio.includes("english")||country==="united states",
  "korean movies":()=>audio.includes("korean")||country==="south korea",
  "japanese movies":()=>audio.includes("japanese")||country==="japan",
  "chinese movies":()=>audio.includes("chinese")||["china","hong kong","taiwan"].includes(country)
 };
 if(industry[key])return industry[key]();
 if(key==="other industries")return !Object.values(industry).some(fn=>fn());
 const lang=key.replace(/\s*movies?$/,"").trim();
 return Boolean(lang)&&(audio.includes(lang)||hay.includes(lang));
}
window.DRMFolderFilter={
 set(f){if(!f||!f.label)return;folderFilters.set(f.group||"folder",f);moviesLimit=RENDER_BATCH;render();renderMoviesPanel();},
 remove(group){if(!folderFilters.delete(group))return;moviesLimit=RENDER_BATCH;render();renderMoviesPanel();},
 clear(){if(!folderFilters.size)return;folderFilters.clear();render();renderMoviesPanel();},
 get(){return [...folderFilters.values()];},
 matches:(v,f)=>f===undefined?matchesAllFolders(v):matchesFolder(v,f),
 /* Folder count pills: candidate folder ANDed with the category
    pill and every other active group, so a pill never promises
    more than the combined filter opens. */
 matchesAll:(v,list)=>matchesCategory(v,activeCategorySlug)&&(list||[]).every(f=>matchesFolder(v,f)),
 signature:()=>activeCategorySlug+"|"+[...folderFilters.values()].map(f=>f.group+":"+f.label).sort().join("|"),
 matchesCategory
};

/* 6A Multi-Chip Filter Tray (gallery uiux-errors-10g .pill.on
   .chipx + count row + Reset filters, exact values in
   homepage.css): category and every folder group get their own
   removable blue chip; the count is the real AND result count. */
const FILTER_CHIP_PREFIX={category:"Category: ",genre:"Genre: ",year:"Year: ",country:"Country: "};
function activeFilters(includeCategory=true){
 const out=[];
 if(includeCategory&&activeCategorySlug&&activeCategorySlug!=="all"){
  const opt=categoryOptions().options.find(o=>o.value===activeCategorySlug);
  const label=opt?opt.label:activeCategorySlug;
  out.push({kind:"category",group:"category",label,chipLabel:FILTER_CHIP_PREFIX.category+label,scope:label+" category"});
 }
 for(const f of folderFilters.values()){
  out.push({kind:"folder",group:f.group,label:f.label,
   chipLabel:(FILTER_CHIP_PREFIX[f.group]||"")+f.label,
   scope:(f.group==="year"||f.year)?"year "+f.label:f.label+" folder"});
 }
 return out;
}
function renderFilterTray(){
 const tray=$("#filterTray");if(!tray)return;
 const chips=activeFilters(true);
 tray.hidden=!chips.length;
 if(!chips.length){tray.innerHTML="";return;}
 const searchQ=window.DRMSearch?window.DRMSearch.query():"";
 let results=null;
 if(searchQ&&searchState.sig===catalogueScopeSig(true))results=searchState.total;
 else if(!searchQ&&scopeTotalKnown.sig===catalogueScopeSig(false))results=scopeTotalKnown.total;
 tray.innerHTML=chips.map(c=>'<button type="button" class="filter-chip" data-clear-filter="'+c.kind+'" data-clear-group="'+DRMUtils.esc(c.group)+'" aria-label="Remove '+DRMUtils.esc(c.scope)+' filter">'+DRMUtils.esc(c.chipLabel)+' <span aria-hidden="true">✕</span></button>').join("")
  +'<span class="filter-tray-meta"><span class="filter-tray-count">'+(results===null?"":results+' result'+(results===1?"":"s")+' · ')+chips.length+' filter'+(chips.length===1?"":"s")+' active</span>'
  +'<button type="button" class="filter-reset" data-reset-filters>Reset filters</button></span>';
}
function emptyFilterText(query,includeCategory=true){
 const filters=activeFilters(includeCategory),scopes=filters.map(f=>f.scope).join(" and ");
 if(query&&filters.length)return "No results for \u201c"+query+"\u201d in "+scopes+". Choose All in the category pill or remove a filter chip to search more widely.";
 if(query)return "No results for \u201c"+query+"\u201d. Try a different spelling or fewer words.";
 if(filters.length)return "No content in "+scopes+" yet. Choose All in the category pill or remove a filter chip to see more.";
 return "";
}
function clearCategoryFilter(){
 activeCategorySlug="all";paintCategoryPill();syncHomeFilterUrl();
}
$("#filterTray")?.addEventListener("click",e=>{
 if(e.target.closest("[data-reset-filters]")){
  moviesLimit=RENDER_BATCH;
  clearCategoryFilter();
  window.DRMFolderFilterUI?.clearActive();
  if(folderFilters.size)window.DRMFolderFilter.clear();
  else{render();renderMoviesPanel();}
  window.MovieFoldersRefresh?.();
  return;
 }
 const btn=e.target.closest("[data-clear-filter]");if(!btn)return;
 moviesLimit=RENDER_BATCH;
 if(btn.dataset.clearFilter==="category"){
  clearCategoryFilter();render();renderMoviesPanel();window.MovieFoldersRefresh?.();
 }else{
  window.DRMFolderFilterUI?.clearGroup(btn.dataset.clearGroup);
  window.DRMFolderFilter.remove(btn.dataset.clearGroup);
 }
});

/* 1A pill paint + menu wiring. Menu options come from
   categoryOptions() (real categories, All first); the selected row
   carries the gallery blue check. Selecting filters the grid and
   syncs ?category= through the same URL path as before. */
function paintCategoryPill(){
 const pill=$("#categoryPill"),menu=$("#categoryMenu"),label=$("#categoryPillLabel");
 if(!pill||!menu||!label)return;
 const opts=categoryOptions();
 if(activeCategorySlug!=="all"&&!opts.slugs.includes(activeCategorySlug))activeCategorySlug="all";
 const current=opts.options.find(o=>o.value===activeCategorySlug);
 label.textContent=activeCategorySlug==="all"?"All":(current?current.label:activeCategorySlug);
 pill.classList.toggle("is-filtered",activeCategorySlug!=="all");
 menu.innerHTML=opts.options.map(o=>'<button type="button" role="option" aria-selected="'+(o.value===activeCategorySlug)+'" class="'+(o.value===activeCategorySlug?"sel":"")+'" data-category-slug="'+DRMUtils.esc(o.value)+'">'+DRMUtils.esc(o.label)+' <span class="cat-check" aria-hidden="true">\u2713</span></button>').join("");
}
function setCategoryMenuOpen(open,focusSelected){
 const pill=$("#categoryPill"),menu=$("#categoryMenu");
 if(!pill||!menu)return;
 menu.hidden=!open;
 pill.setAttribute("aria-expanded",String(open));
 if(open&&focusSelected)(menu.querySelector("button.sel")||menu.querySelector("button"))?.focus();
}
$("#categoryPill")?.addEventListener("click",()=>{
 const menu=$("#categoryMenu");
 if(menu.hidden)paintCategoryPill();
 setCategoryMenuOpen(menu.hidden);
});
$("#categoryPill")?.addEventListener("keydown",e=>{
 if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();setCategoryMenuOpen(true,true);}
 else if(e.key==="Escape")setCategoryMenuOpen(false);
});
$("#categoryMenu")?.addEventListener("click",e=>{
 const btn=e.target.closest("[data-category-slug]");if(!btn)return;
 activeCategorySlug=btn.dataset.categorySlug||"all";
 setCategoryMenuOpen(false);
 paintCategoryPill();
 syncHomeFilterUrl();render();renderMoviesPanel();window.MovieFoldersRefresh?.();
 $("#categoryPill")?.focus({preventScroll:true});
});
$("#categoryMenu")?.addEventListener("keydown",e=>{
 const rows=[...e.currentTarget.querySelectorAll("button")];
 const idx=rows.indexOf(document.activeElement);
 if(e.key==="ArrowDown"||e.key==="ArrowUp"){
  e.preventDefault();
  const next=e.key==="ArrowDown"?Math.min(idx+1,rows.length-1):Math.max(idx-1,0);
  rows[next]?.focus();
 }else if(e.key==="Home"){e.preventDefault();rows[0]?.focus();}
 else if(e.key==="End"){e.preventDefault();rows[rows.length-1]?.focus();}
 else if(e.key==="Escape"){e.preventDefault();setCategoryMenuOpen(false);$("#categoryPill")?.focus({preventScroll:true});}
 else if(e.key==="Tab")setCategoryMenuOpen(false);
});
/* 4A Did-you-mean: tapping the frosted suggestion card applies
   the suggested title as the new query (mirror + URL sync run
   through the one search input handler in search/search.js). */
document.addEventListener("click",e=>{
 const card=e.target.closest(".search-dym");if(!card)return;
 const input=$("#search");if(!input)return;
 input.value=card.dataset.dymTitle||"";
 input.dispatchEvent(new Event("input",{bubbles:true}));
});
document.addEventListener("pointerdown",e=>{
 const wrap=$("#categoryPillWrap");
 if(wrap&&!wrap.contains(e.target))setCategoryMenuOpen(false);
},true);

/* Movies expand panel: /movies page deleted (2026-12-09). Sidebar
   Movies (/#movies) expands this area on the homepage with animation;
   the panel x closes it. Category pill row removed 2026-12-14 (owner). */
let moviesExpanded=false,moviesLimit=24;
/* 10A Frosted Pending Queue Bar (gallery uiux-errors-10c): staff
   see the pending count + All/Pending filter above the Movies
   grid instead of pending cards silently mixed into the live
   grid. Pending mode is oldest first (review order). The bar
   hides itself when the queue empties, resetting to All so the
   grid can never be stuck on an empty pending filter. */
let queueFilter="all";
function pendingOldestFirst(a,b){
 const t=v=>{const n=Number(v.created_at);return Number.isFinite(n)&&n>0?n:(Date.parse(v.created_at)||0);};
 return t(a)-t(b);
}
function renderPendingQueueBar(){
 const bar=$("#pendingQueueBar");if(!bar)return;
 const staff=window.__currentUser&&["owner","admin","moderator"].includes(window.__currentUser.role);
 if(!staff||!pendingVideos.length){queueFilter="all";bar.hidden=true;return;}
 bar.hidden=false;
 $("#pendingQueueCount").textContent=pendingVideos.length;
 $("#pendingQueueNote").textContent=pendingVideos.length+(pendingVideos.length===1?" waiting for review":" waiting for review")+" · oldest first";
 bar.querySelectorAll("[data-queue-filter]").forEach(b=>{
  const on=b.dataset.queueFilter===queueFilter;
  b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on));
 });
}
$("#pendingQueueBar")?.addEventListener("click",e=>{
 const btn=e.target.closest("[data-queue-filter]");if(!btn)return;
 queueFilter=btn.dataset.queueFilter;moviesLimit=RENDER_BATCH;renderMoviesPanel();
});
/* 1A: the Movies panel is one server page at a time (newest first,
   or search-ranked when searching). Staff pending cards still merge
   in locally in created order — pending is a staff queue, not the
   public catalogue — and the merged grid keeps its 24-card steps. */
let moviesState={sig:"",items:[],total:null};
function moviesScopeSig(){
 return queueFilter+"|"+catalogueScopeSig(true);
}
function pendingInScope(){
 const searchQ=window.DRMSearch?window.DRMSearch.query():"";
 return pendingVideos.filter(v=>matchesCategory(v,activeCategorySlug)&&matchesAllFolders(v)&&(!searchQ||window.DRMSearch.matches(v)));
}
async function fetchMoviesPage(offset,limit){
 const searchQ=window.DRMSearch?window.DRMSearch.query():"";
 const d=await fetchVideosPage(catalogueScopeParams(searchQ
  ?{q:searchQ,limit,offset}
  :{sort:"created_at",dir:"desc",limit,offset}));
 return d;
}
function renderMoviesPanel(){
 renderFilterTray();
 const panel=$("#moviesPanel");if(!panel)return;
 renderPendingQueueBar();
 /* 1A: no page fetch for a closed panel — opening it renders (and
    fetches) then, with the current scope signature. */
 if(!moviesExpanded)return;
 const searchQ=window.DRMSearch?window.DRMSearch.query():"";
 const paint=(all,total)=>{
  const shown=all.slice(0,moviesLimit);
  $("#moviesCards").innerHTML=shown.length?cardsHTML(shown):'<p class="empty">'+DRMUtils.esc(emptyFilterText(searchQ)||"No content has been added yet. Coming soon.")+'</p>';
  armPendingVerdictButtons($("#moviesCards"));
  if(searchQ)decorateSearchCards($("#moviesCards"),shown);
  $("#moviesCount").textContent=total?total+(total===1?" item":" items"):"";
  const more=$("#moviesMore");more.hidden=moviesLimit>=total;
  more.textContent="Show more videos ("+Math.min(RENDER_BATCH,Math.max(0,total-moviesLimit))+")";
  window.DRMContentCard.fitAll();
 };
 if(queueFilter==="pending"){
  const all=pendingInScope().slice().sort(pendingOldestFirst);
  paint(all,all.length);
  return;
 }
 const sig=moviesScopeSig();
 if(moviesState.sig!==sig){
  moviesState={sig,items:[],total:null};
  $("#moviesCards").innerHTML='<p class="empty">Loading…</p>';
  $("#moviesCount").textContent="";
  $("#moviesMore").hidden=true;
  fetchMoviesPage(0,RENDER_BATCH).then(d=>{
   if(moviesState.sig!==sig)return;
   moviesState.items=d.items;moviesState.total=Number(d.total||0);
   renderMoviesPanel();
  }).catch(()=>{
   if(moviesState.sig!==sig)return;
   moviesState.total=0;
   $("#moviesCards").innerHTML='<p class="empty">Couldn\'t load content. Check your connection and try again.</p>';
  });
  return;
 }
 if(moviesState.total===null)return; /* first page still loading */
 const pending=pendingInScope().filter(pv=>!moviesState.items.some(v=>v.id===pv.id));
 const all=[...moviesState.items,...pending].sort((a,b)=>searchQ
  ?(window.DRMSearch.rank(b)-window.DRMSearch.rank(a))||((Number(b.rating)||0)-(Number(a.rating)||0))
  :String(b.created_at||"").localeCompare(String(a.created_at||"")));
 paint(all,moviesState.total+pending.length);
}
async function loadMoreMovies(){
 moviesLimit+=RENDER_BATCH;
 if(queueFilter!=="pending"&&moviesState.total!==null){
  while(moviesState.items.length<Math.min(moviesLimit,moviesState.total)){
   const before=moviesState.items.length;
   try{
    const d=await fetchMoviesPage(before,RENDER_BATCH);
    moviesState.items.push(...d.items.filter(v=>!moviesState.items.some(x=>x.id===v.id)));
    moviesState.total=Number(d.total||0);
   }catch(e){break;}
   if(moviesState.items.length===before)break;
  }
 }
 renderMoviesPanel();
}
/* Pending approvals (0017): Owner/Moderator see every pending card in the
   Movies panel; an Admin sees only their OWN pending cards (the API scopes
   /api/admin/videos that way, download links included). Guests and plain
   members never see pending cards. */
let pendingVideos=[];
async function loadPendingVideos(){
 pendingVideos=[];
 const u=window.__currentUser;
 if(!u||!["owner","admin","moderator"].includes(u.role))return;
 try{
  const r=await fetch("/api/admin/videos",{credentials:"same-origin",cache:"no-store"});
  if(!r.ok)return;
  const rows=await r.json();
  pendingVideos=(Array.isArray(rows)?rows:[]).filter(x=>x&&x.approval_status==="pending");
 }catch(e){/* pending cards are optional; the rest of the page still works */}
}
/* 2A Twin Verdict Pills (gallery uiux-errors-10g): the card's
   one-tap Approve button (content-card/) is replaced in the Movies
   panel by twin pills — green ✓ Approve keeps the two-step pill
   (gallery uiux-errors-10b: first tap arms an inline confirm strip
   "Publish <title> to everyone?" Cancel / Yes, publish, second tap
   publishes; a failure shows an error strip with Retry, never
   silence), red-outline ✕ Reject beside it uses the notifications
   undo-toast delayed verdict (rejectPending below). */
function armPendingVerdictButtons(root){
 if(!root)return;
 root.querySelectorAll(".pending-approve").forEach(btn=>{
  const card=btn.closest(".video-card");
  const title=card?.querySelector(".title")?.textContent||"this title";
  const note=card?.querySelector(".pending-note");
  if(note)note.textContent="Pending review";
  const wrap=document.createElement("div");
  wrap.className="approve-two-step";
  wrap.dataset.approveId=btn.dataset.approveId||"";
  wrap.innerHTML='<div class="approve-actions"><button type="button" class="approve-pill" data-approve-arm>\u2713 Approve</button><button type="button" class="reject-pill" data-reject-pending>\u2715 Reject</button></div>'
   +'<div class="approve-confirm" hidden><span>Publish <b>'+DRMUtils.esc(title)+'</b> to everyone?</span>'
   +'<span class="approve-confirm-btns"><button type="button" class="approve-cancel" data-approve-cancel>Cancel</button>'
   +'<button type="button" class="approve-yes" data-approve-yes>Yes, publish</button></span></div>'
   +'<div class="approve-error" hidden role="alert"><span data-approve-error-text></span>'
   +'<button type="button" class="approve-retry" data-approve-retry>Retry</button></div>';
  btn.replaceWith(wrap);
 });
}
async function approvePending(id,ui){
 const wrap=ui?.wrap;
 const busyBtns=wrap?[...wrap.querySelectorAll("[data-approve-yes],[data-approve-retry]")]:[];
 busyBtns.forEach(b=>{b.disabled=true;b.dataset.label=b.textContent;b.textContent="Publishing…";});
 const errorBox=wrap?.querySelector(".approve-error");
 if(errorBox)errorBox.hidden=true;
 try{
  const r=await fetch("/api/moderation/approve",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok){const err=new Error(d.error||"the server refused the approval");err.fromServer=true;throw err;}
  pendingVideos=pendingVideos.filter(x=>x.id!==id);
  /* The approved card joins the public catalogue: drop the cached
     pages so sections/search/Movies refetch their page and it
     appears at once instead of vanishing until a reload. */
  invalidateCatalogueCaches();
  render();
  renderMoviesPanel();
  window.MovieFoldersRefresh?.();
  window.DRMToast?.show({type:"success",title:"Published ✓",sub:"Live for everyone."});
 }catch(e){
  const card=wrap?.closest(".video-card");
  const note=card?.querySelector(".pending-note");
  if(note)note.textContent="Still pending — approval failed";
  const errorText=wrap?.querySelector("[data-approve-error-text]");
  if(errorText)errorText.textContent="Approval failed — "+(e.fromServer?e.message:"network error")+". Nothing was published.";
  if(errorBox)errorBox.hidden=false;
  const confirm=wrap?.querySelector(".approve-confirm");
  if(confirm)confirm.hidden=true;
  busyBtns.forEach(b=>{b.disabled=false;b.textContent=b.dataset.label||b.textContent;});
  wrap?.querySelector("[data-approve-retry]")?.focus();
 }
}
/* 2A Reject: the existing notifications undo-toast delayed verdict
   (notifVerdict in notifications/notifications.js) — the card leaves
   the queue at once, the server reject is sent after the 6s undo
   window, Undo (or a failed send) puts the exact card back. No
   reason sheet: the delayed verdict is the safety net. */
function rejectPending(id){
 const idx=pendingVideos.findIndex(x=>x.id===id);
 if(idx<0||typeof window.notifVerdict!=="function")return;
 const item=pendingVideos[idx];
 const restore=()=>{if(!pendingVideos.some(x=>x.id===id))pendingVideos.splice(Math.min(idx,pendingVideos.length),0,item);renderMoviesPanel();};
 window.notifVerdict(id,"reject",null,{
  onQueued:()=>{pendingVideos=pendingVideos.filter(x=>x.id!==id);renderMoviesPanel();},
  onUndo:restore,
  onSettled:ok=>{if(ok){if(pendingVideos.some(x=>x.id===id)){pendingVideos=pendingVideos.filter(x=>x.id!==id);renderMoviesPanel();}}else restore();}
 });
}
/* 3A Scroll-Up Slim Glass Bar (gallery uiux-errors-10b): a 52px
   frosted bar (styles in header/header.css) slides in when the page
   is scrolled up from deep in the catalogue and hides on scroll
   down / near the top. Shortcuts: menu, search, notifications
   (bell mirrors the header bell's signed-in state and unread dot).
   Homepage-only wiring, like the rest of the header click wiring.
   5B Slim-bar search (gallery site-big-errors-10): on mobile the
   search button expands a real search input INSIDE this fixed bar
   and focuses it with preventScroll — the page never scrolls to
   the off-screen header input and the scroll position is kept.
   The old mobile branch (clicking #mobileSearchToggle, which
   focused the header input at the top of the page) is deleted.
   Query sync with the main search lives in search/search.js
   (mirrorSearchQuery, like the Movies mirror); the pill styles
   live in search/search.css, the bar's search-open layout in
   header/header.css. Desktop keeps scroll-to-top + main focus. */
function initSlimBar(){
 if($("#slimBar"))return;
 const bar=document.createElement("div");
 bar.id="slimBar";bar.className="slim-bar";bar.setAttribute("aria-label","Quick navigation");
 bar.innerHTML='<button type="button" class="slim-bar-btn" data-slim="menu" aria-label="Menu"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3.5 6h17M3.5 12h17M3.5 18h17"/></svg></button>'
  +'<span class="brand-title"><span class="bt-sr">DRM– Premium. &lt;/&gt;</span><span class="bt-vis" aria-hidden="true"><span class="lt" style="animation-delay:0.00s">D</span><span class="lt" style="animation-delay:0.09s">R</span><span class="lt" style="animation-delay:0.18s">M</span><span class="lt" style="animation-delay:0.27s">–</span> <span class="lt" style="animation-delay:0.54s">P</span><span class="lt" style="animation-delay:0.63s">r</span><span class="lt" style="animation-delay:0.72s">e</span><span class="lt" style="animation-delay:0.81s">m</span><span class="lt" style="animation-delay:0.90s">i</span><span class="lt" style="animation-delay:0.99s">u</span><span class="lt" style="animation-delay:1.08s">m</span><span class="lt" style="animation-delay:1.17s">.</span><span class="bt-c">&lt;/&gt;</span></span></span>'
  +'<form class="slim-bar-search" role="search" hidden><input id="slimSearchInput" type="search" placeholder="Search movies…" aria-label="Search content" enterkeyhint="search" autocomplete="off"><button type="button" id="slimSearchClear" class="slim-bar-search-clear" aria-label="Clear search" hidden>&#10005;</button></form>'
  +'<span class="slim-bar-actions">'
  +'<button type="button" class="slim-bar-btn" data-slim="search" aria-label="Search" aria-expanded="false" aria-controls="slimSearchInput"><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M10.743 2.257a6 6 0 1 1-8.485 8.486 6 6 0 0 1 8.485-8.486zm-1.06 1.06a4.5 4.5 0 1 0-6.365 6.364 4.5 4.5 0 0 0 6.364-6.363z"/><path d="M10.39 8.75a2.94 2.94 0 0 0-.199.432c-.155.417-.23.849-.172 1.284.055.415.232.794.54 1.103a.75.75 0 0 0 1.112-1.004l-.051-.057a.39.39 0 0 1-.114-.24c-.021-.155.014-.356.09-.563.031-.081.06-.145.08-.182l.012-.022a.75.75 0 1 0-1.299-.752z"/><path d="M9.557 11.659c.038-.018.09-.04.15-.064.207-.077.408-.112.562-.092.08.01.143.034.198.077l.041.036a.75.75 0 0 0 1.06-1.06 1.881 1.881 0 0 0-1.103-.54c-.435-.058-.867.018-1.284.175-.189.07-.336.143-.433.2a.75.75 0 0 0 .624 1.356l.066-.027.12-.061z"/><path d="m13.463 15.142-.04-.044-3.574-4.192c-.599-.703.355-1.656 1.058-1.057l4.191 3.574.044.04c.058.059.122.137.182.24.249.425.249.96-.154 1.41l-.057.057c-.45.403-.986.403-1.411.154a1.182 1.182 0 0 1-.24-.182zm.617-.616.444-.444a.31.31 0 0 0-.063-.052c-.093-.055-.263-.055-.35.024l.208.232.207-.206.006.007-.22.257-.026-.024.033-.034.025.027-.257.22-.007-.007zm-.027-.415c-.078.088-.078.257-.023.35a.31.31 0 0 0 .051.063l.205-.204-.233-.209z"/></svg></button>'
  +'<button type="button" class="slim-bar-btn" data-slim="bell" aria-label="Notifications" hidden><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.7 20a2 2 0 0 1-3.4 0"/></svg><span class="slim-bar-dot" hidden></span></button>'
  +'</span>';
 document.body.append(bar);
 const bell=bar.querySelector('[data-slim="bell"]'),dot=bar.querySelector(".slim-bar-dot");
 const syncBell=()=>{
  const headerBell=$("#notificationButton"),badge=$("#notificationBadge");
  bell.hidden=!headerBell||headerBell.hidden;
  dot.hidden=!badge||badge.hidden||!badge.textContent.trim();
 };
 syncBell();
 const bellObserver=new MutationObserver(syncBell);
 const headerBell=$("#notificationButton"),badge=$("#notificationBadge");
 if(headerBell)bellObserver.observe(headerBell,{attributes:true,attributeFilter:["hidden"]});
 if(badge)bellObserver.observe(badge,{attributes:true,attributeFilter:["hidden"],childList:true,characterData:true,subtree:true});
 const slimSearchForm=bar.querySelector(".slim-bar-search"),slimSearchInput=bar.querySelector("#slimSearchInput"),slimSearchBtn=bar.querySelector('[data-slim="search"]');
 const closeSlimSearch=()=>{
  if(!bar.classList.contains("search-open"))return;
  bar.classList.remove("search-open");
  slimSearchForm.hidden=true;
  slimSearchBtn.setAttribute("aria-expanded","false");
  if(document.activeElement===slimSearchInput)slimSearchInput.blur();
 };
 const openSlimSearch=()=>{
  /* Sync from the main search before showing, so a query typed at
     the top (or restored from ?q=) is already here; search.js
     mirrorSearchQuery keeps both directions live after this. */
  slimSearchInput.value=$("#search")?.value||"";
  const clear=bar.querySelector("#slimSearchClear");if(clear)clear.hidden=!slimSearchInput.value;
  bar.classList.add("show","search-open");
  slimSearchForm.hidden=false;
  slimSearchBtn.setAttribute("aria-expanded","true");
  /* Fixed bar is already on screen: preventScroll focus opens the
     keyboard with zero scroll movement. */
  slimSearchInput.focus({preventScroll:true});
 };
 slimSearchInput.addEventListener("keydown",e=>{
  if(e.key!=="Escape")return;
  e.preventDefault();closeSlimSearch();slimSearchBtn.focus({preventScroll:true});
 });
 /* Rotating to desktop width with the mobile input open: close it
    whole rather than leaving a hidden focused field. */
 const slimMobileMq=window.matchMedia("(max-width: 760px)");
 const onSlimMqChange=()=>{if(!slimMobileMq.matches)closeSlimSearch();};
 if(slimMobileMq.addEventListener)slimMobileMq.addEventListener("change",onSlimMqChange);else slimMobileMq.addListener(onSlimMqChange);
 bar.addEventListener("click",e=>{
  const btn=e.target.closest("[data-slim]");if(!btn)return;
  if(btn.dataset.slim==="search"&&window.matchMedia("(max-width: 760px)").matches){
   /* 5B mobile: toggle the in-bar input; the bar stays shown and
      the page does not scroll. */
   if(bar.classList.contains("search-open"))closeSlimSearch();else openSlimSearch();
   return;
  }
  closeSlimSearch();
  bar.classList.remove("show");
  if(btn.dataset.slim==="menu"){$("#menuToggle")?.click();return;}
  if(btn.dataset.slim==="bell"){$("#notificationButton")?.click();return;}
  if(btn.dataset.slim==="search"){
   window.scrollTo({top:0});
   $("#search")?.focus({preventScroll:true});
  }
 });
 let lastY=window.scrollY,ticking=false;
 window.addEventListener("scroll",()=>{
  if(ticking)return;ticking=true;
  requestAnimationFrame(()=>{
   ticking=false;
   const y=window.scrollY,dy=y-lastY;
   if(y<=60){closeSlimSearch();bar.classList.remove("show");}
   else if(dy<-4&&!document.body.classList.contains("drawer-open")&&!document.body.classList.contains("account-suspended"))bar.classList.add("show");
   else if(dy>4){closeSlimSearch();bar.classList.remove("show");}
   if(Math.abs(dy)>4||y<=60)lastY=y;
  });
 },{passive:true});
}
/* Gravity Levitate dock (premium-dock-designs-2 #10, Maria picked
   2026-12-09): no container, floating tiles. Plain inline styles:
   inline values win over stylesheet rules without a force flag. */
function applyAuroraDock(){
 if(!window.__dockKeepAlive){window.__dockKeepAlive=setInterval(()=>{if(document.body.classList.contains("movies-open"))applyAuroraDock();},400);}
 /* Mobile Phase A: folder tabs/panel stay in flow (homepage.css), so the
    fixed bottom dock inline styles must never be applied <=760px. */
 if(window.innerWidth<=760){
  document.querySelectorAll(".folder-nav-panel,.folder-nav-tab-wrap,.folder-nav-folder-grid").forEach(el=>el.removeAttribute("style"));
  return;
 }
 const set=(el,prop,val)=>el.style.setProperty(prop,val);
 if(!document.body.classList.contains("movies-open"))return;
 document.querySelectorAll(".folder-nav-panel,.folder-nav-tab-wrap").forEach(panel=>{
  if(panel.hidden)return;
  set(panel,"position","fixed");set(panel,"left","50%");set(panel,"bottom","104px");set(panel,"top","auto");
  set(panel,"transform","translateX(-50%)");set(panel,"z-index","299");
  set(panel,"width","min(1080px,calc(100vw - 32px))");set(panel,"max-width","calc(100vw - 32px)");
  set(panel,"max-height","min(62vh,560px)");set(panel,"overflow","auto");
  set(panel,"background","#ffffff");set(panel,"border","1px solid #e3e0d8");set(panel,"color","#1c1a14");
  set(panel,"border-radius","14px");set(panel,"padding","14px");
  set(panel,"box-shadow","0 24px 48px -24px rgba(20,18,12,.28)");
 });
 document.querySelectorAll(".folder-nav-folder-grid").forEach(grid=>{
  set(grid,"display","grid");set(grid,"grid-template-columns","repeat(auto-fill,minmax(204px,1fr))");
  set(grid,"gap","8px");set(grid,"width","100%");
 });
 document.querySelectorAll(".aurora-dot").forEach(d=>d.remove());
}
function setMoviesExpanded(open){
 const panel=$("#moviesPanel");if(!panel||moviesExpanded===open)return;
 moviesExpanded=open;document.body.classList.toggle("movies-open",open);if(open){applyAuroraDock();setTimeout(applyAuroraDock,150);setTimeout(applyAuroraDock,600);}
 if(open){moviesLimit=RENDER_BATCH;renderMoviesPanel();panel.hidden=false;panel.classList.remove("closing");
  requestAnimationFrame(()=>requestAnimationFrame(()=>panel.classList.add("open")));}
 else{panel.classList.add("closing");panel.classList.remove("open");
  setTimeout(()=>{if(!moviesExpanded){panel.hidden=true;panel.classList.remove("closing");}},360);}
}
function categoryOptions(){
 const seen=new Set(),opts=[];
 for(const c of (Array.isArray(categories)?categories:[])){
  const name=String(c.name||"").trim(),slug=slugifyCategory(c.slug||name);
  if(!name||!slug||seen.has(slug))continue;
  seen.add(slug);opts.push({name,slug});
 }
 opts.sort((a,b)=>a.name.localeCompare(b.name));
 return {options:[{value:"all",label:"All categories"}].concat(opts.map(o=>({value:o.slug,label:o.name}))),slugs:opts.map(o=>o.slug),key:opts.map(o=>o.slug).join("\u0000")};
}
/* 1A server pagination: render() paints from per-surface page caches
   (sectionState / searchState / savedState) and fetches only the page
   a surface needs. A scope change (category, folder filters, query)
   changes the cache signature, so stale pages never paint; a repeat
   render with the same scope (Saved toggle, section manager) reuses
   the fetched pages instead of refetching. renderSeq drops paints
   from superseded renders. */
let searchState={sig:"",items:[],total:0,suggestion:null};
let savedState={sig:"",items:[],total:0,shown:24};
function paintHero(){
 const heroEl=$("#hero");
 if(!heroEl)return;
 const featured=heroVideo;
 heroEl.hidden=!featured||settings.show_hero==="false";
 if(!featured)return;
 heroEl.setAttribute("aria-label",settings.hero_title||featured.title||"");
 const poster=featured.thumbnail_url||"";
 if(poster&&(!settings.hero_image||/images\.unsplash\.com/.test(settings.hero_image)))heroEl.style.backgroundImage=`linear-gradient(90deg,#080808 0%,rgba(8,8,8,.86) 32%,rgba(8,8,8,.12) 100%),url("${poster}")`;
 const desc=$("#heroDescription");
 if(desc)desc.textContent=settings.hero_description||featured.storyline||featured.category||"";
 const hp=$("#heroPlay");if(hp){hp.disabled=false;hp.onclick=()=>play(featured);}
}
async function loadSectionPage(sec){
 const initial=Math.max(1,Math.min(60,Number(sec.card_limit)||30));
 const cats=Array.isArray(sec.categories)?sec.categories.filter(c=>c&&c!=="all"):[];
 const sig=catalogueScopeSig(false)+"|"+sec.id+"|"+sec.sort_by+"|"+sec.sort_dir+"|"+cats.join(",")+"|"+initial;
 let state=sectionState.get(sec.id);
 if(state&&state.sig===sig)return state;
 const d=await fetchVideosPage(catalogueScopeParams({
  categories:cats.length?cats.join(","):undefined,
  sort:["release_date","rating","title"].includes(sec.sort_by)?sec.sort_by:"release_date",
  dir:sec.sort_dir==="asc"?"asc":"desc",
  limit:initial,offset:0
 }));
 state={sig,pool:d.items,total:Number(d.total||0),initial,shown:Math.min(initial,Number(d.total||0))};
 sectionState.set(sec.id,state);
 return state;
}
async function loadSavedPage(){
 const ids=window.DRMContentCard?.savedIds?.()||[];
 const sig=ids.join(",");
 if(savedState.sig===sig)return savedState;
 if(!ids.length){savedState={sig,items:[],total:0,shown:24};return savedState;}
 const d=await fetchVideosPage(new URLSearchParams({ids:sig,limit:"24",offset:"0"}));
 savedState={sig,items:d.items,total:Number(d.total||0),shown:Math.min(24,Number(d.total||0))};
 return savedState;
}
async function render(){
 ensureSectionManager();
 const opts=categoryOptions();
 if(categoryOptionsKey!==opts.key){
  categoryOptionsKey=opts.key;
  if(activeCategorySlug!=="all"&&!opts.slugs.includes(activeCategorySlug))activeCategorySlug="all";
 }
 paintCategoryPill();
 renderFilterTray();
 paintHero();
 const seq=++renderSeq;
 const searchQuery=window.DRMSearch?window.DRMSearch.query():"";
 try{
  if(searchQuery)await renderSearchResults(seq,searchQuery);
  else await renderSections(seq);
 }catch(e){
  if(seq!==renderSeq)return;
  const emptyEl=$("#emptyState");
  if(emptyEl){emptyEl.hidden=false;emptyEl.textContent="Couldn't load content. Check your connection and try again.";}
  if(window.DRMToast)DRMToast.show({type:"error",title:"Couldn't load content",sub:"Check your connection.",duration:30000,action:{label:"Retry",doneLabel:"Retrying…",onClick:()=>render()}});
 }
 if(seq===renderSeq)renderFilterTray();
}
/* Search mode: sections are ignored — every match (any category, in
   the active filter scope) goes into ONE server-ranked grid, 24 per
   page, so a match outside every section is still reachable. */
async function renderSearchResults(seq,searchQuery){
 const sig=catalogueScopeSig(true);
 if(searchState.sig!==sig){
  const d=await fetchVideosPage(catalogueScopeParams({q:searchQuery,limit:RENDER_BATCH,offset:0}));
  if(seq!==renderSeq)return;
  searchState={sig,items:d.items,total:Number(d.total||0),suggestion:d.suggestion||null};
 }
 const rows=$("#videoRows");rows.replaceChildren();
 const suggestion=searchState.suggestion;
 if(suggestion&&!searchState.items.some(v=>v.id===suggestion.id)){
  const year=suggestion.release_date?String(suggestion.release_date).slice(0,4):"";
  const meta=[suggestion.rating?"★ "+suggestion.rating:"",suggestion.category||"",year].filter(Boolean).join(" · ");
  const dym=document.createElement("button");
  dym.type="button";dym.className="search-dym";dym.dataset.dymTitle=suggestion.title;
  dym.setAttribute("aria-label","Did you mean "+suggestion.title+"?");
  dym.innerHTML='<img class="search-dym-poster" src="'+DRMUtils.esc(suggestion.thumbnail_url||"https://placehold.co/144x192/252728/e5e8eb?text=DRM")+'" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'https://placehold.co/144x192/252728/e5e8eb?text=DRM\'">'
   +'<span class="search-dym-copy"><span class="search-dym-small">Did you mean?</span>'
   +'<span class="search-dym-title">'+DRMUtils.esc(suggestion.title)+(year?" ("+year+")":"")+'</span>'
   +(meta?'<span class="search-dym-meta">'+DRMUtils.esc(meta)+' — tap to search this title</span>':"")
   +'</span>';
  rows.append(dym);
 }
 if(searchState.items.length){
  const el=document.createElement("section");
  el.className="video-row home-row";
  const rawQuery=($("#search")?.value||searchQuery).trim();
  el.innerHTML='<div class="sec-head"><h3 class="drm-section-title">Search results</h3><span class="search-chip is-field">Ranked</span></div>'
   +'<p class="search-count-line">⌕ <b>'+searchState.total+' result'+(searchState.total===1?"":"s")+'</b> <span class="search-count-for">for &ldquo;'+DRMUtils.esc(rawQuery)+'&rdquo; — exact title first</span></p>'
   +'<div class="sec-glow-line" aria-hidden="true"></div><div class="cards"></div>';
  el.querySelector(".cards").insertAdjacentHTML("beforeend",cardsHTML(searchState.items));
  rows.append(el);
  decorateSearchCards(el,searchState.items);
 }
 const emptyEl=$("#emptyState");emptyEl.hidden=searchState.total>0||Boolean(rows.querySelector(".search-dym"));
 if(!searchState.total)emptyEl.textContent=emptyFilterText(searchQuery);
 const more=$("#loadMoreVideos");
 if(more){more.hidden=searchState.items.length>=searchState.total;more.textContent="Show more videos ("+Math.min(RENDER_BATCH,searchState.total-searchState.items.length)+")";}
 window.DRMContentCard.fitAll();
}
async function loadMoreSearch(){
 if(searchState.items.length>=searchState.total)return;
 const sig=searchState.sig;
 const d=await fetchVideosPage(catalogueScopeParams({
  q:window.DRMSearch?window.DRMSearch.query():"",limit:RENDER_BATCH,offset:searchState.items.length
 }));
 if(searchState.sig!==sig)return;
 const start=searchState.items.length;
 searchState.items.push(...d.items.filter(v=>!searchState.items.some(x=>x.id===v.id)));
 searchState.total=Number(d.total||0);
 const grid=$("#videoRows .cards");
 if(grid){
  grid.insertAdjacentHTML("beforeend",cardsHTML(searchState.items.slice(start),0));
  decorateSearchCards($("#videoRows"),searchState.items.slice(start),start);
 }
 const more=$("#loadMoreVideos");
 if(more){more.hidden=searchState.items.length>=searchState.total;more.textContent="Show more videos ("+Math.min(RENDER_BATCH,searchState.total-searchState.items.length)+")";}
 renderFilterTray();
 window.DRMContentCard.fitAll();
}
/* Homepage: owner-managed sections from GET /api/home-sections (each
   section: title, sort order, categories, card limit), each backed by
   its own server page. Falls back to the two built-in sections if the
   fetch failed; zero sections shows the empty state. */
async function renderSections(seq){
 const sections=(homeSections===null?FALLBACK_SECTIONS:(homeSections||[])).filter(sec=>sec.visible);
 const showSaved=!folderFilters.size&&activeCategorySlug==="all";
 const [scopeTotal,saved,states]=await Promise.all([
  fetchScopeTotal().catch(()=>null),
  showSaved?loadSavedPage().catch(()=>null):Promise.resolve(null),
  Promise.all(sections.map(sec=>loadSectionPage(sec).catch(()=>null)))
 ]);
 if(seq!==renderSeq)return;
 const rows=$("#videoRows");rows.replaceChildren();
 let renderedSections=0,firstGrid=true;
 /* 3A Real Saved: cards saved from the context menu return here,
    newest saved first, capped at 24 with Show more/less (1A);
    hidden when nothing saved / filtered out. */
 if(saved&&saved.total>0){
  const el=document.createElement("section");
  el.className="video-row home-row saved-row";
  el.dataset.savedRow="1";
  el.innerHTML=`<h3 class="drm-section-title saved-head"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.5 3.5h11V21L12 16.8 6.5 21z"/></svg><span class="dst-main">Saved</span><span class="saved-count">${saved.total}</span></h3><div class="sec-glow-line" aria-hidden="true"></div><div class="cards"></div>`
   +sectionFootHTML({pool:saved.items,total:saved.total,initial:24,shown:saved.shown}).replaceAll("data-sec-","data-saved-");
  el.querySelector(".cards").insertAdjacentHTML("beforeend",cardsHTML(saved.items.slice(0,saved.shown),firstGrid?EAGER_POSTERS:0));
  rows.append(el);renderedSections++;firstGrid=false;
 }
 sections.forEach((sec,i)=>{
  const state=states[i];
  if(!state||!state.total)return;
  const items=state.pool.slice(0,state.shown);
  const el=document.createElement("section");
  el.className="video-row home-row";
  el.dataset.sectionId=sec.id;
  el.innerHTML='<div class="sec-head"><h3 class="drm-section-title">'+sectionTitleHTML(sec.title)+'</h3>'
   +'<span class="sec-count-chip">'+items.length+" / "+state.total+'</span></div>'
   +'<div class="sec-glow-line" aria-hidden="true"></div><div class="cards"></div>'
   +sectionFootHTML(state);
  el.querySelector(".cards").insertAdjacentHTML("beforeend",cardsHTML(items,firstGrid?EAGER_POSTERS:0));
  rows.append(el);
  renderedSections++;firstGrid=false;
 });
 const emptyEl=$("#emptyState");
 emptyEl.hidden=(scopeTotal===null?renderedSections>0:scopeTotal>0&&renderedSections>0);
 if(!emptyEl.hidden)emptyEl.textContent=scopeTotal===0?(emptyFilterText("")||(catalogueTotal?"No videos found.":"No content has been added yet. Coming soon.")):(activeFilters().length?"Content exists, but no homepage section shows it under the active filters. Choose All in the category pill or remove a filter chip to see more.":"Content exists, but no homepage section is showing it yet.");
 const more=$("#loadMoreVideos");if(more)more.hidden=true;
 window.DRMContentCard.fitAll();
}

/* ================= SECTION: Admin dashboard + analytics ================= */
async function sendTabView(tab){try{await fetch("/api/analytics/event",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({tab})});}catch{}}
function accountAge(ts){const raw=Number(ts||Date.now()),createdAt=raw<1e12?raw*1000:raw,days=Math.max(0,Math.floor((Date.now()-createdAt)/86400000));const years=Math.floor(days/365),months=Math.floor((days%365)/30);return years?years+" years "+months+" months":months?months+" months "+(days%30)+" days":days+" days";}
function renderAdminActivity(items){const el=$("#adminActivity");if(!el)return;if(!items.length){el.innerHTML='<p class="admin-empty">No Admins yet.</p>';return;}el.innerHTML=items.map(x=>'<div class="report-row"><div class="report-label"><span>'+DRMUtils.esc(x.email)+' · '+(x.role==="owner"?"Owner":x.role==="moderator"?"Moderator":"Admin")+'<small class="account-age">Account age: '+accountAge(x.created_at)+'</small></span><strong>'+bn(x.post_count)+' posts</strong></div><div class="report-track"><i style="width:'+Math.max(2,Math.round(Number(x.post_count||0)/Math.max(1,...items.map(a=>Number(a.post_count||0)))*100))+'%"></i></div></div>').join("");}
function renderBars(el,items,labelKey,valueKey){if(!items.length){el.innerHTML='<p class="admin-empty">No data yet.</p>';return;}const max=Math.max(1,...items.map(x=>Number(x[valueKey]||0)));el.innerHTML=items.map(x=>{const n=Number(x[valueKey]||0),w=Math.max(2,Math.round(n/max*100));return '<div class="report-row"><div class="report-label"><span>'+DRMUtils.esc(x[labelKey]||"Other")+'</span><strong>'+bn(n)+'</strong></div><div class="report-track"><i style="width:'+w+'%"></i></div></div>';}).join("");}

function setSignedIn(user){const prevId=window.__currentUser?.id||null,newId=user?.id||null;if(prevId!==newId){/* Account switch/logout without reload: the previous user's notifications, message drafts and unread count must not leak into the next identity. */window.resetNotifications?.();window.resetMessengerIdentity?.();lastUnreadCount=null;}window.__currentUser=user||null;const root=document.documentElement;root.classList.toggle("hdr-signed-in",!!user);root.classList.toggle("hdr-staff",!!(user&&["owner","admin","moderator"].includes(user.role)));root.classList.toggle("hdr-owner",!!(user&&user.role==="owner"));if(user)root.dataset.hdrRole=user.role;else delete root.dataset.hdrRole;try{if(user)localStorage.setItem("drm-header-state",JSON.stringify({role:user.role,avatar:(JSON.parse(localStorage.getItem("drm-header-state")||"null")||{}).avatar||""}));else localStorage.removeItem("drm-header-state");}catch(e){}const toggle=$("#profileMenuToggle");if(toggle)toggle.hidden=!user;const mb=$("#messengerButton");if(mb)mb.hidden=!user;const nb=$("#notificationButton");if(nb)nb.hidden=!user;if(user)window.loadNotifications?.();const rb=$("#headerRoleBadge");if(rb){const labels={owner:"Owner",moderator:"Moderator",admin:"Admin",user:"Member"};if(user&&labels[user.role]){rb.hidden=false;rb.textContent=labels[user.role];rb.className="role-badge header-role-badge role-badge--"+(user.role==="user"?"member":user.role);}else rb.hidden=true;}window.DRMProfileMenu?.setSignedIn(user);if(!user){renderAccountProfile(null,null);msgPanelOpen(false);msgDockClose();}else loadAccountProfile(user);const up=$("#uploadButton");if(up)up.hidden=!(user&&["owner","admin","moderator"].includes(user.role));if(user&&!suspensionPoll)suspensionPoll=setInterval(checkAccountAccess,5000);else if(!user&&suspensionPoll){clearInterval(suspensionPoll);suspensionPoll=null;}if(user&&!inboxPoll){refreshInboxBadge();inboxPoll=setInterval(refreshInboxBadge,5000);}else if(!user&&inboxPoll){clearInterval(inboxPoll);inboxPoll=null;}if(user)window.DRMSettings?.bindAccount?.(user);}
let accountProfileData=null;
function renderAccountProfile(user,profile){accountProfileData={user,profile};window.DRMProfileMenu?.setIdentity(user,profile);const avatar=profile?.avatar_url||"/assets/icons/default-avatar.svg";const headerImg=$("#headerProfileAvatar");if(headerImg)headerImg.src=avatar;try{const _s=JSON.parse(localStorage.getItem("drm-header-state")||"null");if(_s&&user){_s.avatar=profile?.avatar_url||"";localStorage.setItem("drm-header-state",JSON.stringify(_s));}}catch(e){}}
async function loadAccountProfile(user){try{const response=await fetch("/api/profile",{credentials:"same-origin",cache:"no-store"});if(!response.ok)throw new Error("Profile unavailable");const data=await response.json();renderAccountProfile(user,data.profile||{});const prof=data.profile||{};if(user&&!String(prof.full_name||"").trim()&&window.DRMToast?.showNamePrompt){window.DRMToast.showNamePrompt(prof.serial,async name=>{const cur=await fetch("/api/profile",{credentials:"same-origin",cache:"no-store"}).then(r=>r.json()).then(d=>d.profile||{});const res=await fetch("/api/profile",{method:"PUT",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({full_name:name,bio:cur.bio||"",date_of_birth:cur.date_of_birth||"",gender:cur.gender||"",location:cur.location||""})});if(!res.ok)throw new Error("save failed");renderAccountProfile(user,{...cur,full_name:name});});}}catch{renderAccountProfile(user,null);}}
let accountMenuCloseTimer=null;
const accountMenuBreakpoint=window.matchMedia("(max-width: 760px)");accountMenuBreakpoint.addEventListener?.("change",()=>openAccountMenu(false));
function openAccountMenu(open){
 const sidebar=$("#ytSidebar"),backdrop=$("#sidebarBackdrop"),toggle=$("#menuToggle");if(!sidebar||!toggle)return;
 const mobile=window.matchMedia("(max-width: 760px)").matches,state=Boolean(open);
 clearTimeout(accountMenuCloseTimer);
 if(mobile&&window.DRMAnimations){window.DRMAnimations.drawer({sidebar,backdrop,toggle,open:state,variant:"signup"});return;}
 /* Match Admin's state transition: reset to the closed frame, force layout,
    then apply the same sidebar-open trigger before adding the mobile overlay state. */
 sidebar.classList.remove("mobile-open");
 document.body.classList.remove("drawer-open");
 void sidebar.offsetWidth;
 document.body.classList.toggle("sidebar-open",state);
 if(backdrop){
  backdrop.classList.remove("is-closing");
  if(state&&mobile){backdrop.hidden=false;backdrop.style.opacity="0";void backdrop.offsetWidth;backdrop.style.opacity="";}
 }
 if(state&&mobile){
  document.body.classList.add("drawer-open");
  sidebar.classList.add("mobile-open");
 }else if(!state&&backdrop&&!backdrop.hidden){
  backdrop.classList.add("is-closing");
  accountMenuCloseTimer=setTimeout(()=>{backdrop.hidden=true;backdrop.classList.remove("is-closing");},370);
 }
 toggle.setAttribute("aria-expanded",String(state));
 toggle.setAttribute("aria-label",state?"Close menu":"Open menu");
}
let suspensionPoll=null,suspensionClock=null,suspensionExpiry=0,suspensionStarted=0;
let inboxPoll=null;
let lastUnreadCount=null,suppressAutoOpen=false,msgDrafts={};
async function refreshInboxBadge(){try{const d=await fetch("/api/messages/unread-count",{credentials:"same-origin"}).then(r=>r.json());const n=Number(d.unread||0);
 if(lastUnreadCount!==null&&n>lastUnreadCount&&!suppressAutoOpen){
  const dnd=typeof chatSetting==="function"&&chatSetting("chatDnd")===true;
  if(!dnd&&typeof chatPlaySound==="function")chatPlaySound();
  const dock=$("#dockWindow"),panel=$("#messengerPanel"),notif=$("#notificationPanel");
  const popupOff=typeof chatSetting==="function"&&chatSetting("chatPopup")===false;
  /* 9B: auto-open never yanks an open Chats/Notifications panel. */
  if(!dnd&&!popupOff&&(!dock||dock.hidden)&&(!panel||panel.hidden)&&(!notif||notif.hidden)&&typeof msgDockOpen==="function"){
   try{const cd=await fetch("/api/messages/conversations",{credentials:"same-origin"}).then(r=>r.json());const list=cd.conversations||cd||[];const c=list.find(x=>x.unread>0&&!x.muted&&!x.blocked&&!x.spam&&!x.restricted);if(c)msgDockOpen(c.peer_id,c.peer_name,c.peer_avatar_url||"");}catch{}
  }
 }
 lastUnreadCount=n;const mb=$("#messengerUnreadBadge");if(mb){mb.hidden=n<=0;mb.textContent=n>99?"99+":String(n);}}catch{}}
/* ================= SECTION: Suspension ================= */
function renderSuspensionClock(){
 const screen=$("#accountSuspensionScreen");if(!screen||screen.hidden||!suspensionExpiry)return;
 const remaining=Math.max(0,Math.ceil(suspensionExpiry-Date.now()/1000));
 const h=Math.floor(remaining/3600),m=Math.floor((remaining%3600)/60),s=remaining%60;
 $("#suspensionHours").textContent=String(h).padStart(2,"0");
 $("#suspensionMinutes").textContent=String(m).padStart(2,"0");
 $("#suspensionSeconds").textContent=String(s).padStart(2,"0");
 const total=Math.max(1,suspensionExpiry-suspensionStarted);
 $("#suspensionProgress").style.width=Math.max(0,Math.min(100,(remaining/total)*100))+"%";
 if(remaining===0)checkAccountAccess();
}
function showSuspensionScreen(restriction){
 const screen=$("#accountSuspensionScreen");if(!screen||!restriction)return;
 /* Ban and suspension share this screen. A ban has no countdown/restore
    time; before this, type==="ban" fell through and the banned user got
    the normal signed-in UI with every API call failing behind it. */
 const banned=restriction.type==="ban";
 if(!banned&&(restriction.type!=="suspend"||!restriction.expiresAt))return;
 const setText=(sel,text)=>{const el=screen.querySelector(sel);if(el)el.textContent=text;};
 const setHidden=(sel,hidden)=>{const el=screen.querySelector(sel);if(el)el.hidden=hidden;};
 setText(".brand-admin-suffix",banned?"Banned":"Suspended");
 const kicker=screen.querySelector(".suspension-kicker");
 if(kicker)kicker.innerHTML="<i></i> ACCOUNT ACCESS · "+(banned?"PERMANENTLY BANNED":"TEMPORARILY RESTRICTED");
 setText("#suspensionTitle",banned?"This account is banned.":"Access is on pause.");
 setText(".suspension-description",banned
  ?"Your account has been permanently banned. You cannot sign in or use this account. If you believe this is a mistake, contact the site administrator."
  :"Your account has been temporarily suspended. Access will be restored automatically when the countdown ends.");
 setHidden(".suspension-countdown",banned);
 setHidden(".suspension-progress",banned);
 setHidden(".suspension-restore",banned);
 setText(".suspension-footnote",banned
  ?"This restriction does not expire on its own."
  :"The remaining time is synchronized with the server. You do not need to keep this page open.");
 const reason=String(restriction.reason||"").trim();
 $("#suspensionReasonWrap").hidden=!reason;$("#suspensionReason").textContent=reason;
 screen.hidden=false;document.body.classList.add("account-suspended");
 if(banned){
  suspensionExpiry=0;
  if(suspensionClock){clearInterval(suspensionClock);suspensionClock=null;}
 }else{
  suspensionExpiry=Number(restriction.expiresAt);suspensionStarted=Number(restriction.createdAt||Math.floor(Date.now()/1000));
  $("#suspensionRestoreAt").textContent=new Date(suspensionExpiry*1000).toLocaleString([], {dateStyle:"medium",timeStyle:"short"});
  renderSuspensionClock();
  if(!suspensionClock)suspensionClock=setInterval(renderSuspensionClock,1000);
 }
 if(!suspensionPoll)suspensionPoll=setInterval(checkAccountAccess,5000);
}
function hideSuspensionScreen(){
 const screen=$("#accountSuspensionScreen");if(screen)screen.hidden=true;
 document.body.classList.remove("account-suspended");suspensionExpiry=0;
 if(suspensionClock){clearInterval(suspensionClock);suspensionClock=null;}
 if(suspensionPoll){clearInterval(suspensionPoll);suspensionPoll=null;}
}
async function checkAccountAccess(){
 try{
  const response=await fetch("/api/auth/access-state",{credentials:"same-origin",cache:"no-store"});
  const data=await response.json();
  if(data.restricted){if(window.__currentUser)setSignedIn(null);showSuspensionScreen(data.restriction);return true;}
  /* Restrict deletes the session server-side, so access-state can no
     longer name the restriction — it just reports signed-out. If this
     page still shows signed-in UI, sign it out now instead of leaving
     a broken signed-in shell; the reason/expiry is shown at login. */
  if(!data.authenticated&&window.__currentUser&&$("#accountSuspensionScreen")?.hidden!==false){setSignedIn(null);return true;}
  if(!data.restricted&&$("#accountSuspensionScreen")&&!$("#accountSuspensionScreen").hidden){hideSuspensionScreen();const me=await fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json());setSignedIn(me.authenticated?me.user:null);return false;}
  return false;
 }catch{return false;}
}
$("#suspensionCheckButton")?.addEventListener("click",checkAccountAccess);
async function restoreAccount(){try{const access=await fetch("/api/auth/access-state",{credentials:"same-origin",cache:"no-store"}).then(r=>r.json());if(access.restricted){setSignedIn(null);showSuspensionScreen(access.restriction);return;}const me=await fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json());setSignedIn(me.authenticated?me.user:null);}catch{setSignedIn(null);}}
/* ================= SECTION: Register + header login (auth) ================= */
async function drmCopyText(text){
 try{await navigator.clipboard.writeText(text);return true;}
 catch(e){
  /* Fallback for browsers without async clipboard (http / older). */
  try{
   const ta=document.createElement("textarea");
   ta.value=text;ta.setAttribute("readonly","");ta.style.position="fixed";ta.style.opacity="0";
   document.body.appendChild(ta);ta.select();
   const ok=document.execCommand("copy");
   document.body.removeChild(ta);
   return ok;
  }catch(e2){return false;}
 }
}
async function drmCopyEmail(icon){
 const addr=icon.dataset.copy||"info@drmpremium.bond";
 const ok=await drmCopyText(addr);
 if(ok)window.DRMToast&&DRMToast.show({type:"success",title:"Copy Successfully",sub:addr+" copied to clipboard — ready to share."});
}
function drmOpenSocial(icon){
 const href=icon.dataset.href||"";if(!href)return;
 window.open(href,"_blank","noopener");
}
function initSidebarSocial(){
 const wrap=document.querySelector("#ytSidebar");if(!wrap)return;
 wrap.addEventListener("click",e=>{
  const copyIcon=e.target?.closest?.(".drm-follow-icon[data-copy]");
  if(copyIcon){drmCopyEmail(copyIcon);return;}
  const icon=e.target?.closest?.(".drm-follow-icon[data-href]");
  if(icon)drmOpenSocial(icon);
 });
 wrap.addEventListener("keydown",e=>{
  if(!(e.key==="Enter"||e.key===" "))return;
  const copyIcon=e.target?.closest?.(".drm-follow-icon[data-copy]");
  if(copyIcon){e.preventDefault();drmCopyEmail(copyIcon);return;}
  const icon=e.target?.closest?.(".drm-follow-icon[data-href]");
  if(icon){e.preventDefault();drmOpenSocial(icon);}
 });
}

function restoreHomeFilters(){
 const params=new URLSearchParams(location.search),opts=categoryOptions();
 categoryOptionsKey=opts.key;
 const requested=slugifyCategory(params.get("category")||"all");
 activeCategorySlug=opts.slugs.includes(requested)?requested:"all";
 paintCategoryPill();
 window.DRMSearch?.restoreQuery(params);
}
function syncHomeFilterUrl(){
 const params=new URLSearchParams(location.search),category=activeCategorySlug;
 if(category&&category!=="all")params.set("category",category);else params.delete("category");
 window.DRMSearch?.syncQuery(params);
 const next=location.pathname+(params.toString()?"?"+params.toString():"")+location.hash;
 history.replaceState(null,"",next);
}
async function init(){
 /* Mobile layout (FB-style, owner 2026-12-14): top row = menu + title +
    search button + profile. Below it an icon row (Upload,
    Messenger, Notifications) evenly spread like the FB tab bar, then
    the audio player card (stays in the header grid, row 4). The REAL
    icon buttons are relocated (listeners, badges, hidden state and
    open/active classes all keep working) and restored to their exact
    desktop spots above 760px. */
 (()=>{const mq=window.matchMedia("(max-width: 760px)"),row=$("#mobileIconRow"),header=$("header.topbar"),brand=header?.querySelector(".brand"),badge=$("#headerRoleBadge");
  const icons=["#uploadButton","#messengerButton","#notificationButton"].map(sel=>$(sel)).filter(Boolean);
  if(!row||!header)return;
  const apply=()=>{
   if(mq.matches){
    const menu=$("#menuToggle");if(menu&&brand&&menu.nextElementSibling!==brand)header.insertBefore(menu,brand);
    icons.forEach(el=>{if(el.parentElement!==row)row.appendChild(el);});
   }else{
    const menu=$("#menuToggle");if(menu&&brand&&menu.nextElementSibling!==brand)header.insertBefore(menu,brand);
    let anchor=badge;
    ["#uploadButton","#messengerButton","#notificationButton"].forEach(sel=>{const el=$(sel);if(el&&anchor&&el.previousElementSibling!==anchor)anchor.insertAdjacentElement("afterend",el);if(el)anchor=el;});
   }
  };
  apply();mq.addEventListener?mq.addEventListener("change",apply):mq.addListener(apply);
 })();

 $("#menuToggle")?.addEventListener("click",e=>{const mobile=window.matchMedia("(max-width: 760px)").matches;openAccountMenu(mobile?e.currentTarget.getAttribute("aria-expanded")!=="true":!document.body.classList.contains("sidebar-open"));});
 initSlimBar();
 initSidebarSocial();
 document.addEventListener("drm-profile-menu:logout",()=>{setSignedIn(null);openAccountMenu(false);});
 $("#sidebarBackdrop")?.addEventListener("click",()=>openAccountMenu(false));
 document.addEventListener("pointerdown",e=>{
  const sidebar=$("#ytSidebar"),toggle=$("#menuToggle");
  if(!sidebar||!toggle)return;
  const mobile=window.matchMedia("(max-width: 760px)").matches;
  const opened=mobile?toggle.getAttribute("aria-expanded")==="true":document.body.classList.contains("sidebar-open");
  if(!opened||sidebar.contains(e.target)||toggle.contains(e.target))return;
  openAccountMenu(false);
 },true);
$("#moviesClose")?.addEventListener("click",()=>{setMoviesExpanded(false);if(location.hash==="#movies")history.replaceState(null,"",location.pathname+location.search);});
$("#moviesMore")?.addEventListener("click",()=>{loadMoreMovies();});

if(location.hash==="#movies")setTimeout(()=>setMoviesExpanded(true),600);
 window.addEventListener("hashchange",()=>{if(location.hash==="#movies")setMoviesExpanded(true);});
 document.addEventListener("keydown",e=>{if(e.key==="Escape")openAccountMenu(false);});
 /* 10A Truthful Active (gallery uiux-errors-10f): only a same-page
   destination (Home / Movies) may become the active menu item.
   External links never reach this handler (desktop-sidebar.js
   capture shows the \u2713 opened tick and stops propagation);
   other internal pages navigate away without claiming active.
   The old toggle-active-on-every-anchor line is deleted. */
 document.querySelectorAll("#ytSidebar a").forEach(a=>a.addEventListener("click",()=>{const href=a.getAttribute("href")||"";if(href==="#home"||href==="/#movies")document.querySelectorAll("#ytSidebar .side-link").forEach(x=>x.classList.toggle("active",x===a));openAccountMenu(false);if(href.startsWith("#")){const tab=href.slice(1);if(tab)sendTabView(tab);}}));
restoreAccount();$("#moviesCards")?.addEventListener("click",e=>{const castBtn=e.target.closest(".card-cast");if(castBtn){e.stopPropagation();window.DRMCast.open(castBtn.dataset.castId);return;}const arm=e.target.closest("[data-approve-arm]");if(arm){e.stopPropagation();const wrap=arm.closest(".approve-two-step");wrap.querySelector(".approve-actions").hidden=true;wrap.querySelector(".approve-error").hidden=true;const conf=wrap.querySelector(".approve-confirm");conf.hidden=false;conf.querySelector("[data-approve-yes]")?.focus();return;}const cancelAp=e.target.closest("[data-approve-cancel]");if(cancelAp){e.stopPropagation();const wrap=cancelAp.closest(".approve-two-step");wrap.querySelector(".approve-confirm").hidden=true;wrap.querySelector(".approve-actions").hidden=false;wrap.querySelector("[data-approve-arm]")?.focus();return;}const rejP=e.target.closest("[data-reject-pending]");if(rejP){e.stopPropagation();rejectPending(rejP.closest(".approve-two-step").dataset.approveId);return;}const yesAp=e.target.closest("[data-approve-yes],[data-approve-retry]");if(yesAp){e.stopPropagation();const wrap=yesAp.closest(".approve-two-step");approvePending(wrap.dataset.approveId,{wrap});return;}const card=e.target.closest(".video-card");if(!card)return;const video=[...videos,...pendingVideos].find(v=>v.id===card.dataset.id);if(video)window.DRMContentDetail.open(video);});$("#videoRows").addEventListener("click",async e=>{const moreBtn=e.target.closest("[data-sec-more],[data-saved-more]");const lessBtn=e.target.closest("[data-sec-less],[data-saved-less]");if(moreBtn||lessBtn){e.stopPropagation();const savedBtn=(moreBtn||lessBtn).hasAttribute("data-saved-more")||(moreBtn||lessBtn).hasAttribute("data-saved-less");const el=(moreBtn||lessBtn).closest(savedBtn?"[data-saved-row]":"[data-section-id]");const state=savedBtn?{pool:savedState.items,total:savedState.total,initial:24,shown:savedState.shown}:el&&sectionState.get(el.dataset.sectionId);if(!el||!state)return;const footState=()=>savedBtn?{pool:savedState.items,total:savedState.total,initial:24,shown:savedState.shown}:state;if(moreBtn){const target=Math.min(state.total,state.shown+(savedBtn?24:SECTION_STEP));if(state.pool.length<target&&!moreBtn.disabled){moreBtn.disabled=true;const label=moreBtn.textContent;moreBtn.textContent="Loading…";try{const sec=(homeSections||FALLBACK_SECTIONS).find(x=>String(x.id)===el.dataset.sectionId);const d=savedBtn?await fetchVideosPage(new URLSearchParams({ids:savedState.sig,limit:"24",offset:String(state.pool.length)})):await fetchVideosPage(catalogueScopeParams({categories:sec&&Array.isArray(sec.categories)&&sec.categories.some(c=>c&&c!=="all")?sec.categories.filter(c=>c&&c!=="all").join(","):undefined,sort:sec&&["release_date","rating","title"].includes(sec.sort_by)?sec.sort_by:"release_date",dir:sec&&sec.sort_dir==="asc"?"asc":"desc",limit:String(target-state.pool.length),offset:String(state.pool.length)}));state.pool.push(...d.items.filter(v=>!state.pool.some(x=>x.id===v.id)));state.total=Number(d.total||state.total);if(savedBtn){savedState.items=state.pool;savedState.total=state.total;}}catch(err){moreBtn.disabled=false;moreBtn.textContent=label;window.DRMToast?.show({type:"error",title:"Couldn't load more",sub:"Check your connection."});return;}}const from=state.shown;state.shown=Math.min(state.total,state.pool.length,target);if(savedBtn)savedState.shown=state.shown;el.querySelector(".cards")?.insertAdjacentHTML("beforeend",cardsHTML(state.pool.slice(from,state.shown),0));window.DRMContentCard.fitAll();}else{state.shown=state.initial;if(savedBtn)savedState.shown=state.shown;el.querySelectorAll(".video-card:not(.ad-card)").forEach((cardEl,i)=>{if(i>=state.initial)cardEl.remove();});if(el.getBoundingClientRect().top<0)el.scrollIntoView();}updateSectionFoot(el,footState());return;}const castBtn=e.target.closest(".card-cast");if(castBtn){e.stopPropagation();window.DRMCast.open(castBtn.dataset.castId);return;}const card=e.target.closest(".video-card");if(!card)return;const video=videos.find(v=>v.id===card.dataset.id);if(video)window.DRMContentDetail.open(video);});document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.classList?.contains("video-card")){e.preventDefault();e.target.click();}});$("#loadMoreVideos").addEventListener("click",()=>{loadMoreSearch().catch(()=>window.DRMToast?.show({type:"error",title:"Couldn't load more",sub:"Check your connection."}));});document.addEventListener("drm-saved-changed",()=>render());
 document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>{if(b.dataset.close==="contentDetailDialog")window.DRMContentDetail.close();else document.getElementById(b.dataset.close)?.close();});
 window.DRMContentDetail?.init();
 /* 1B Cinematic Loader: wordmark + progress line while loading;
    a failed fetch shows a Retry toast and an honest error state,
    never the false "No content has been added yet". */
 async function loadHomeCatalogue(){
  const loader=$("#homeLoader");if(loader)loader.hidden=false;
  let apiReady=false;
  try{const [heroPage,cr,sr]=await Promise.all([fetchVideosPage(new URLSearchParams({sort:"rating",dir:"desc",limit:"1",offset:"0"})).catch(()=>null),fetch("/api/categories"),fetch("/api/settings")]);if(heroPage){heroVideo=heroPage.items[0]||null;catalogueTotal=Number(heroPage.total||0);apiReady=true;}if(cr.ok)categories=await cr.json();if(sr.ok)settings=await sr.json();}
  catch(e){console.warn("DRM PREMIUM API is not available yet.",e);}
  if(loader)loader.hidden=true;
  if(!apiReady){
   render();
   const emptyEl=$("#emptyState");if(emptyEl){emptyEl.hidden=false;emptyEl.textContent="Couldn't load content. Check your connection and try again.";}
   if(window.DRMToast)DRMToast.show({type:"error",title:"Couldn't load content",sub:"Check your connection.",duration:30000,action:{label:"Retry",doneLabel:"Retrying…",onClick:()=>loadHomeCatalogue()}});
   return false;
  }
  if(!Array.isArray(categories))categories=[];
  applySettings();window.MovieFoldersRefresh?.();restoreHomeFilters();builderStyleConfig={};try{builderStyleConfig=JSON.parse(settings.visual_editor_config||"{}");}catch{}applyBuilderStyleConfig();await fetchHomeSections();await render();await loadPendingVideos();renderMoviesPanel();syncHomeFilterUrl();const deepId=new URLSearchParams(location.search).get("v");if(deepId){let target=videos.find(x=>x.id===deepId);if(!target){try{const dr=await fetch("/api/videos/"+encodeURIComponent(deepId),{credentials:"same-origin"});if(dr.ok)target=rememberVideos([await dr.json()])[0];}catch(e){}}if(target)window.DRMContentDetail.open(target);}
  return true;
 }
 await loadHomeCatalogue();
}


/* Keep dock design applied: folder scripts re-render tabs/panel. */
let auroraApplying=false;
const auroraObserver=new MutationObserver(()=>{
 if(auroraApplying||!document.body.classList.contains("movies-open"))return;
 auroraApplying=true;requestAnimationFrame(()=>{applyAuroraDock();auroraApplying=false;});
});
const auroraRoot=document.querySelector("#movieLibraryCategories");
if(auroraRoot)auroraObserver.observe(auroraRoot,{childList:true,subtree:true,attributes:true,attributeFilter:["class","hidden"]});
/* The on-demand keep-alive inside applyAuroraDock() owns the single 400ms refresh. */
document.addEventListener("click",e=>{if(e.target.closest?.(".folder-nav-tab"))[60,250,600,1200].forEach(t=>setTimeout(applyAuroraDock,t));});

