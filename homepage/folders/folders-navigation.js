(()=>{"use strict";
const $=s=>document.querySelector(s),host=$("#movieLibraryGrid"),layout=$("#movieLibraryDirectoryLayout"),nav=$("#movieLibraryCategories");
if(!host||!layout||!nav)return;
const defs=[
{key:"all-movies",title:"All Movies",rootId:"03_FILM_INDUSTRY"},
{key:"dubbed-movies",title:"Dubbed Movies",rootId:"04_DUBBED_MOVIES"},
{key:"country",title:"Country",rootId:"06_COUNTRIES"},
{key:"collections",title:"Collections",rootId:"07_COLLECTIONS"},
{key:"genre",title:"Genre",rootId:"05_GENRES"},
{key:"subtitles",title:"Subtitles",rootId:"09_SUBTITLES"},
{key:"year",title:"Year",rootId:"08_RELEASE_YEARS"}];
let roots=[],movies=[],offset=0,query="",loading=false,hasMore=false,activeMenu="",hoverTimer=null,closeTimer=null;
/* 6A Multi-Chip Filter Tray (gallery uiux-errors-10g): one active
   folder per group, combined AND in homepage.js — picking Year
   keeps Genre. The old single-filter root (one
   filter total, silently replaced) is deleted. */
const activeByGroup=new Map(); /* group -> {id,group,label,canonical,year} */
/* 2A Frosted Folder Finder (gallery uiux-errors-10h): live filter
   per panel — type, matching folders highlight, the rest hide, and
   a count line says how many matched. Query survives re-renders
   (renderPanel re-applies it); closing the panel clears it. */
const finderQueries=new Map(); /* group -> query */
let folderNameOverrides={};
window.MovieFolderNameOverrides=folderNameOverrides;
window.MovieFolderNameOverrides=folderNameOverrides;
const folderName=s=>window.MovieFolders?.displayFolderName(s)||String(s??"").replace(/^\\d+_/,"").replaceAll("_"," ").trim();
const thumb=v=>v.thumbnail_url||"https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM";
const folderIcon='<svg class="movie-library-folder-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 5h7.2l2 2H22v13H2z" fill="currentColor"/></svg>';
function findNode(nodes,id){for(const n of nodes||[]){if(n.id===id)return n;const f=findNode(n.children,id);if(f)return f}return null}
function years(){const root=findNode(roots,"08_RELEASE_YEARS"),out=[];const walk=nodes=>{for(const n of nodes||[]){const m=/^YEAR_(\d{4})$/.exec(n.id);if(m){const y=+m[1];if(y>=1950&&y<=2027)out.push({year:y,node:n})}else if(n.children?.length)walk(n.children)}};walk(root?.children||[]);return out.sort((a,b)=>b.year-a.year)}
function groups(){return defs.map(d=>({...d,node:findNode(roots,d.rootId)})).filter(g=>g.node)}
function items(g){
 if(g.key==="year")return years().map(x=>({id:x.node.id,name:String(x.year),year:x.year}));
 const children=(g.node.children||[]).filter(n=>n.id!=="ARCHIVED");
 if(g.key==="dubbed-movies"){
  const allowed=new Set(["bangla dubbed","hindi dubbed","english dubbed","other dubbed"]);
  return children.filter(n=>allowed.has(folderName(n.name).trim().toLowerCase()));
 }
 return window.MovieFolders?.sortFolders?window.MovieFolders.sortFolders(children,folderNameOverrides):children.sort((a,b)=>folderName(folderNameOverrides[a.id]||a.name).localeCompare(folderName(folderNameOverrides[b.id]||b.name),undefined,{numeric:true,sensitivity:"base"}));
}
function count(){return groups().filter(g=>g.key!=="year").reduce((n,g)=>n+items(g).length,0)}
function measurePanelWidth(panel,button){
 if(!panel||!button)return;
 const wasHidden=panel.hidden;
 const saved={visibility:panel.style.visibility,width:panel.style.width,maxWidth:panel.style.maxWidth,overflowX:panel.style.overflowX,marginLeft:panel.style.marginLeft};
 const rows=[...panel.querySelectorAll(".folder-nav-folder")];
 const savedRows=rows.map(row=>({maxWidth:row.style.maxWidth,width:row.style.width,display:row.style.display}));
 const labels=[...panel.querySelectorAll(".folder-nav-folder-label")];
 const savedLabels=labels.map(label=>({whiteSpace:label.style.whiteSpace,width:label.style.width}));
 if(wasHidden){panel.hidden=false;panel.style.visibility="hidden";}
 /* Temporarily remove all width constraints so long names are measured unwrapped. */
 panel.style.width="max-content";
 panel.style.maxWidth="none";
 panel.style.overflowX="visible";
 rows.forEach(row=>{row.style.width="max-content";row.style.maxWidth="none";row.style.display="flex"}); /* 2A: finder-hidden rows still count, width stays stable while typing */
 labels.forEach(label=>{label.style.whiteSpace="nowrap";label.style.width="max-content"});
 const panelLeft=panel.getBoundingClientRect().left;
 const widestRight=rows.reduce((max,row)=>Math.max(max,row.getBoundingClientRect().right),panelLeft);
 const desiredWidth=Math.max(280,Math.ceil(widestRight-panelLeft+43)); /* 2A: finder input never clips its placeholder */
 const maxWidth=Math.max(120,Math.min(nav.clientWidth,window.innerWidth-40));
 panel.style.width=Math.min(desiredWidth,maxWidth)+"px";
 panel.style.maxWidth=maxWidth+"px";
 rows.forEach((row,i)=>{row.style.width=savedRows[i].width;row.style.maxWidth=savedRows[i].maxWidth;row.style.display=savedRows[i].display});
 labels.forEach((label,i)=>{label.style.whiteSpace=savedLabels[i].whiteSpace;label.style.width=savedLabels[i].width});
 panel.style.overflowX=saved.overflowX;
 if(wasHidden){panel.style.visibility=saved.visibility;panel.hidden=true;}
 const navRect=nav.getBoundingClientRect(),tabRect=button.getBoundingClientRect();
 const finalWidth=parseFloat(panel.style.width)||panel.getBoundingClientRect().width;
 const availableWidth=Math.max(0,nav.clientWidth-finalWidth);
 panel.style.marginLeft=Math.max(0,Math.min(tabRect.left-navRect.left,availableWidth))+"px";
}
function scheduleOpenPanelMeasure(){
 if(!activeMenu)return;
 cancelAnimationFrame(panelMeasureFrame);
 panelMeasureFrame=requestAnimationFrame(()=>{
  const button=nav.querySelector('[data-category-menu="'+activeMenu+'"]');
  const panel=nav.querySelector("#folder-navFolderPanel-"+activeMenu);
  if(button&&panel)measurePanelWidth(panel,button);
 });
}
let panelMeasureFrame=0;
function clearFocusModeIfIdle(){
 if(!activeMenu&&!nav.querySelector(".folder-nav-panel:not([hidden])"))document.body.classList.remove("folder-nav-focus-mode","folder-nav-focus-closing");
}
function syncMenuState(animate=true){
 for(const g of groups()){
  const button=nav.querySelector('[data-category-menu="'+g.key+'"]');
  const panel=nav.querySelector("#folder-navFolderPanel-"+g.key);
  const isOpen=activeMenu===g.key;
  if(button){
   button.classList.toggle("is-open",isOpen);
   button.setAttribute("aria-expanded",String(isOpen));
  }
  if(!panel)continue;
  const isMarkedHidden=panel.getAttribute("aria-hidden")==="true";
  if(isOpen){
   if(button)measurePanelWidth(panel,button);
   if(panel.hidden||isMarkedHidden){
    if(animate&&window.DRMAnimations?.dropdown)window.DRMAnimations.dropdown({panel,open:true});
    else{panel.hidden=false;panel.inert=false;panel.setAttribute("aria-hidden","false")}
   }
  }else if(!panel.hidden&&!isMarkedHidden){
   if(animate&&window.DRMAnimations?.dropdown)window.DRMAnimations.dropdown({panel,open:false,onFinish:clearFocusModeIfIdle});
   else{panel.hidden=true;panel.inert=true;panel.setAttribute("aria-hidden","true");clearFocusModeIfIdle()}
  }else if(panel.hidden){
   panel.inert=true;
   panel.setAttribute("aria-hidden","true");
  }
 }
 clearFocusModeIfIdle();
}
function closeMenu(focus=false){
 /* 2A: reopening a panel starts unfiltered, never stuck on the
    last finder query. */
 finderQueries.clear();
 nav.querySelectorAll(".folder-nav-panel").forEach(panel=>applyFinder(panel,""));
 if(activeMenu)document.body.classList.add("folder-nav-focus-closing");
 activeMenu="";
 syncMenuState(true);
 if(focus)nav.querySelector("[data-category-menu]")?.focus();
}
function openMenu(key){
 if(!groups().some(g=>g.key===key)||activeMenu===key)return;
 document.body.classList.remove("folder-nav-focus-closing");
 document.body.classList.add("folder-nav-focus-mode");
 activeMenu=key;
 syncMenuState(true);
}
function toggleMenu(key){
 if(activeMenu===key)closeMenu();
 else openMenu(key);
}
/* 3A Count Pill Folders (gallery uiux-errors-10d): every folder
   shows how many real titles it holds, counted with the same
   client-side matcher the click filter uses (homepage.js
   DRMFolderFilter.matches over /api/videos), so the pill can never
   promise more than the folder opens. Unknown (catalogue not loaded
   yet) = no pill, never a fake 0. Cached per videos array. */
let folderCountCache={pool:null,map:new Map()};
function folderTitleCount(g,baseLabel,label,year){
 const pool=(typeof videos!=="undefined"&&Array.isArray(videos))?videos:null;
 if(!pool||!window.DRMFolderFilter?.matches)return null;
 if(folderCountCache.pool!==pool)folderCountCache={pool,map:new Map()};
 /* 6A: count = candidate AND category AND every other active
    group, so the pill matches what the combined filter opens. */
 const sig=window.DRMFolderFilter.signature?window.DRMFolderFilter.signature():"";
 const key=sig+"|"+g.key+"|"+baseLabel+"|"+(year||"");
 if(!folderCountCache.map.has(key)){
  const f={group:g.key,label,canonical:baseLabel,year:year||undefined};
  const others=[...activeByGroup.values()].filter(x=>x.group!==g.key);
  const match=window.DRMFolderFilter.matchesAll
   ?v=>window.DRMFolderFilter.matchesAll(v,[...others,f])
   :v=>window.DRMFolderFilter.matches(v,f);
  folderCountCache.map.set(key,pool.reduce((n,v)=>n+(match(v)?1:0),0));
 }
 return folderCountCache.map.get(key);
}
/* 2A: apply one panel's finder query — matching folders get the
   gallery hit highlight, non-matches hide, count line updates. */
function finderCountText(q,matched,total,isYear){
 return q?matched+" match"+(matched===1?"":"es")+" \u2014 \u201c"+q+"\u201d":total+" "+(isYear?"year folders":"folders");
}
function applyFinder(panel,q){
 if(!panel)return;
 const needle=String(q||"").trim().toLowerCase();
 let matched=0;
 const rows=panel.querySelectorAll(".folder-nav-folder");
 rows.forEach(row=>{
  const hit=!needle||(row.dataset.folderLabel||"").toLowerCase().includes(needle);
  if(hit)matched++;
  row.hidden=!hit;
  row.classList.toggle("is-finder-hit",Boolean(needle)&&hit);
 });
 const input=panel.querySelector(".folder-nav-finder-input");
 if(input&&input.value!==q)input.value=q||"";
 const count=panel.querySelector(".folder-nav-finder-count");
 if(count)count.textContent=finderCountText(String(q||"").trim(),matched,rows.length,panel.dataset.finderYear==="1");
}
function renderPanel(g){
 if(!g)return "";
 const list=items(g),isYear=g.key==="year";
 const finderQuery=finderQueries.get(g.key)||"",needle=finderQuery.trim().toLowerCase();
 let finderMatched=0;
 const finderPlaceholder=isYear?"Find a year\u2026 e.g. 1998":"Find in "+g.title+"\u2026";
 const grid=list.map(n=>{
  const baseLabel=isYear?String(n.year):folderName(n.name),label=folderName(folderNameOverrides[n.id]||baseLabel),selected=activeByGroup.get(g.key)?.id===n.id,isFutureYear=isYear&&n.year>2026;
  const titleCount=folderTitleCount(g,baseLabel,label,isYear?String(n.year):""),isEmpty=titleCount===0;
  const countPill=titleCount===null?"":'<span class="folder-nav-count'+(isEmpty?' is-zero':'')+'">'+(isEmpty?"Empty":titleCount.toLocaleString("en-US"))+'</span>';
  const aria=titleCount===null?label:label+(isEmpty?", empty":", "+titleCount+" titles");
  const finderHit=!needle||label.toLowerCase().includes(needle);
  if(finderHit)finderMatched++;
  return '<button type="button" class="movie-library-nav-item folder-nav-folder'+(selected?' active':'')+(isFutureYear?' folder-nav-future-year':'')+(isEmpty?' is-empty':'')+(needle&&finderHit?' is-finder-hit':'')+'"'+(finderHit?'':' hidden')+' data-folder-id="'+DRMUtils.esc(n.id)+'" data-folder-group="'+DRMUtils.esc(g.key)+'" data-folder-label="'+DRMUtils.esc(label)+'" data-folder-canonical="'+DRMUtils.esc(baseLabel)+'" data-folder-count="'+(titleCount===null?"":titleCount)+'" '+(isYear?'data-year="'+String(n.year)+'"':'data-category-folder="'+DRMUtils.esc(n.id)+'" data-category-label="'+DRMUtils.esc(label)+'"')+' aria-pressed="'+(selected?'true':'false')+'" aria-label="'+DRMUtils.esc(aria)+'">'+folderIcon+'<span class="folder-nav-folder-label">'+DRMUtils.esc(label)+'</span>'+countPill+'</button>' 
 }).join("");
 return '<section class="folder-nav-panel" id="folder-navFolderPanel-'+DRMUtils.esc(g.key)+'" data-finder-year="'+(isYear?"1":"0")+'" aria-label="'+DRMUtils.esc(g.title)+' folder list" hidden inert aria-hidden="true">'+
 '<header class="folder-nav-panel-head"><div class="folder-nav-panel-count">'+list.length+' Folders</div><button type="button" class="folder-nav-panel-close" data-close-menu aria-label="Close '+DRMUtils.esc(g.title)+' folder list">×</button></header>'+
 '<div class="folder-nav-finder"><input type="search" class="folder-nav-finder-input" data-finder-group="'+DRMUtils.esc(g.key)+'"'+(isYear?' inputmode="numeric"':'')+' placeholder="'+DRMUtils.esc(finderPlaceholder)+'" aria-label="'+DRMUtils.esc(finderPlaceholder)+'" value="'+DRMUtils.esc(finderQuery)+'" autocomplete="off"><div class="folder-nav-finder-count" role="status" aria-live="polite">'+DRMUtils.esc(finderCountText(finderQuery.trim(),finderMatched,list.length,isYear))+'</div></div>'+
 '<div class="folder-nav-folder-grid">'+grid+'</div></section>'
}
function folderGroupTabIcon(key){
 const paths={
  "all-movies":'<path d="m3 7 9-4 9 4-9 4-9-4Z"/><path d="m3 12 9 4 9-4M3 17l9 4 9-4"/>',
  "dubbed-movies":'<path d="M4 5h16M4 10h10M4 15h16M4 20h10"/><path d="m17 9 3 3-3 3"/>',
  country:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
  collections:'<path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  genre:'<path d="M20 13 13 20 3 10V4h6z"/><circle cx="7.5" cy="7.5" r="1"/>',
  subtitles:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h4M13 10h4M7 14h10"/>',
  year:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 14h3M8 17h7"/>'
 };
 return '<span class="tab-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">'+(paths[key]||paths["all-movies"])+'</svg></span>';
}
function renderCategories(){
 const gs=groups();
 if(activeMenu&&!gs.some(g=>g.key===activeMenu)){activeMenu="";document.body.classList.remove("folder-nav-focus-mode","folder-nav-focus-closing")}
 nav.innerHTML='<div class="folder-nav-tabs" role="group" aria-label="Movie folder categories">'+gs.map(g=>
  '<button type="button" class="folder-nav-tab'+(activeMenu===g.key?' is-open':'')+'" data-category-menu="'+g.key+'" aria-expanded="'+(activeMenu===g.key)+'" aria-controls="folder-navFolderPanel-'+g.key+'">'+folderGroupTabIcon(g.key)+'<span class="tab-label">'+DRMUtils.esc(g.title)+'</span><svg class="folder-nav-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 6 4.5 4 4.5-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'
 ).join('')+'<span class="movie-library-home-count" id="movieLibraryCount">'+count().toLocaleString("en-US")+' folders · '+movies.length.toLocaleString("en-US")+' movies</span></div>'+gs.map(renderPanel).join('');
 syncMenuState(true);
}
function updateCount(){const el=$("#movieLibraryCount");if(el)el.textContent=count().toLocaleString("en-US")+" folders · "+(typeof videos!=="undefined"&&Array.isArray(videos)?videos.length:movies.length).toLocaleString("en-US")+" movies"}
async function loadTaxonomy(){
 try{
  const d=window.MovieFolders?.loadTaxonomy?await window.MovieFolders.loadTaxonomy():await (async()=>{const response=await fetch("/homepage/folders/folders-taxonomy.json",{cache:"no-cache"});if(!response.ok)throw Error("MovieFolders taxonomy unavailable");return response.json()})();
  if(!d||!Array.isArray(d.children))throw Error("MovieFolders taxonomy unavailable");roots=d.children||[];
  try{folderNameOverrides=window.MovieFolders?.loadOverrides?await window.MovieFolders.loadOverrides():{};}catch{folderNameOverrides={}}
  window.MovieFolderNameOverrides=folderNameOverrides;
  window.MovieFolderNameOverrides=folderNameOverrides;
  window.MovieFoldersRefresh=()=>{renderCategories();updateCount()};
  window.MovieFoldersHomepage=Object.freeze({version:"1.0.0",refresh:window.MovieFoldersRefresh,getFolderOverrides:()=>({...folderNameOverrides})});
  window.MovieLibraryRefresh=window.MovieFoldersRefresh;
  renderCategories();updateCount();
 }catch(e){
  $("#movieLibraryStatus").textContent="Folder taxonomy could not be loaded. Refresh the page.";
  nav.innerHTML='<p class="movie-library-nav-empty">Folder categories unavailable.</p>';
 }
}
function renderMovies(){host.innerHTML=movies.length?movies.map(v=>'<article class="movie-library-movie-card" data-movie-id="'+DRMUtils.esc(v.id)+'"><button type="button" class="movie-library-movie-open" data-movie-id="'+DRMUtils.esc(v.id)+'" aria-label="Play '+DRMUtils.esc(v.title)+'"><img src="'+DRMUtils.esc(thumb(v))+'" alt="" loading="lazy" decoding="async"><span class="movie-library-movie-play" aria-hidden="true">▶</span></button><div class="movie-library-movie-copy"><h3>'+DRMUtils.esc(v.title)+'</h3><p>'+DRMUtils.esc(v.description||v.category||"Watch movie")+'</p>'+(v.release_year?'<small>'+DRMUtils.esc(v.release_year)+'</small>':"")+'</div></article>').join(""):'<p class="empty movie-library-empty">'+(query?"No matches found.":"No published movies in this category and year yet.")+'</p>';updateCount();$("#movieLibraryMore").hidden=!hasMore||Boolean(query)}
/* Folder filtering is client-side over the real /api/videos array
   (homepage.js window.DRMFolderFilter) — the MovieFolders folder database is not
   installed, so browsing it only ever returned an empty grid. The folder
   panel design is unchanged; 6A: clicking a folder sets only its
   own group (genre/year/dubbed/… combine AND with each other and
   the category pill), clicking it again removes only that group,
   and each tray chip removes its group here too. */
function activeStatusText(){
 return [...activeByGroup.values()].map(f=>f.label).join(" + ");
}
function syncFolderStatus(){
 const status=$("#movieLibraryStatus");
 if(status)status.textContent=activeStatusText();
}
function applyFolderFilter(){
 syncFolderStatus();
 host.replaceChildren();
 $("#movieLibraryMore").hidden=true;
 renderCategories();
}
function setGroupFilter(entry){
 activeByGroup.set(entry.group,entry);
 window.DRMFolderFilter?.set({group:entry.group,label:entry.label,canonical:entry.canonical||entry.label,year:entry.year||undefined});
 applyFolderFilter();
}
function clearGroupFilter(group){
 if(!activeByGroup.delete(group))return;
 syncFolderStatus();
 renderCategories();
}
function clearActiveFolder(){
 activeByGroup.clear();
 syncFolderStatus();
 renderCategories();
}
window.DRMFolderFilterUI={clearActive:clearActiveFolder,clearGroup:clearGroupFilter};
function emptyFolderStatus(label){
 const status=$("#movieLibraryStatus");
 if(status)status.textContent=label+" \u2014 no titles match the active filters yet. Remove a filter chip to see more.";
}
async function loadMovies(reset=true){applyFolderFilter();}
const panelContentObserver=new MutationObserver(()=>scheduleOpenPanelMeasure());
panelContentObserver.observe(nav,{subtree:true,childList:true,characterData:true});
window.addEventListener("resize",scheduleOpenPanelMeasure,{passive:true});
if(document.fonts?.ready)document.fonts.ready.then(scheduleOpenPanelMeasure);
nav.addEventListener("input",e=>{
 const input=e.target.closest(".folder-nav-finder-input");if(!input)return;
 finderQueries.set(input.dataset.finderGroup,input.value);
 applyFinder(input.closest(".folder-nav-panel"),input.value);
});
nav.addEventListener("click",e=>{window.DRMCreateTabRipple?.(e.target.closest(".folder-nav-tab,.folder-nav-folder"),e);const x=e.target.closest("[data-close-menu]");if(x){closeMenu();return}const t=e.target.closest("[data-category-menu]");if(t){toggleMenu(t.dataset.categoryMenu);return}const f=e.target.closest("[data-category-folder]");if(f){const group=f.dataset.folderGroup||"";if(activeByGroup.get(group)?.id===f.dataset.categoryFolder){clearGroupFilter(group);window.DRMFolderFilter?.remove(group);}else{setGroupFilter({id:f.dataset.categoryFolder,group,label:f.dataset.folderLabel||"",canonical:f.dataset.folderCanonical||f.dataset.folderLabel||""});if(f.dataset.folderCount==="0")emptyFolderStatus(f.dataset.folderLabel||"");}closeMenu();return}const y=e.target.closest("[data-year]");if(y){if(activeByGroup.get("year")?.id===y.dataset.folderId){clearGroupFilter("year");window.DRMFolderFilter?.remove("year");}else{setGroupFilter({id:y.dataset.folderId,group:"year",label:y.dataset.year,canonical:y.dataset.year,year:y.dataset.year});if(y.dataset.folderCount==="0")emptyFolderStatus(y.dataset.year);}closeMenu();}});
document.addEventListener("click",e=>{if(!activeMenu||layout.contains(e.target))return;if(e.target.closest(".topbar .brand")){closeMenu();return}e.preventDefault();e.stopImmediatePropagation();closeMenu()},true);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&activeMenu){e.preventDefault();closeMenu(true);return}if(e.key==="ArrowDown"&&e.target.matches("[data-category-menu]")){e.preventDefault();openMenu(e.target.dataset.categoryMenu);nav.querySelector("#folder-navFolderPanel-"+activeMenu+" .folder-nav-folder")?.focus()}});
/* 4A One Query, Two Mirrors: mirroring into the header search is
   owned by search/search.js (instant, both ways + clear); this
   handler only keeps the folder module's own query copy current. */
$("#movieLibrarySearch").addEventListener("input",e=>{query=e.target.value.trim();});
$("#movieLibraryMore").addEventListener("click",()=>loadMovies(false));
host.addEventListener("click",e=>{const b=e.target.closest("[data-movie-id]");if(!b)return;const m=movies.find(x=>x.id===b.dataset.movieId);if(m&&typeof window.play==="function")window.play(m)});
loadTaxonomy();
})();