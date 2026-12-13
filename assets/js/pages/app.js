const $=s=>document.querySelector(s);
/* Shared Patel dialog motion (2026-12-04): every dialog opens/closes through the
   /signup window's animation via window.DRMAnim (site-shell.js). If site-shell.js
   has not loaded yet, fall back to the native showModal/close (no animation, but
   the dialog still works). Do NOT duplicate the keyframes here. */
function drmDialogOpen(d){if(window.DRMAnim){window.DRMAnim.dialogOpen(d);return;}if(d&&!d.open)d.showModal();}
function drmDialogClose(d,done){if(window.DRMAnim){window.DRMAnim.dialogClose(d,done);return;}if(d&&d.open)d.close();if(done)done();}
const demoVideos=[];
let demoMovieList=[];
/* ================= SECTION: Demo movies ================= */
async function loadDemoMovies(){
 try{
  const r=await fetch("/demo-movies.json",{cache:"no-store"});
  if(!r.ok)return;
  const d=await r.json();
  demoMovieList=Array.isArray(d.movies)?d.movies.filter(m=>m&&m.id&&m.title):[];
 }catch{/* demo movies are optional example data */}
}
/* ================= SECTION: State ================= */
let videos=[],categories=[],settings={},tabs=[];
let categoryOptionsKey="";
let searchRenderTimer=null;
let renderLimit=24;
const RENDER_BATCH=24;
/* Homepage sections (owner-editable, D1 home_sections). Fetched once per page
   load; refetched after any save/delete. null = fetch failed or not tried yet
   (render falls back to the two built-in sections); [] = owner deleted all. */
let homeSections=null,homeSectionsPromise=null;
let sectionEditMode=false,editingSection=null;
const FALLBACK_SECTIONS=[
 {id:"sec_latest",title:"Latest Released",sort_by:"release_date",sort_dir:"desc",categories:["all"],card_limit:30,sort_order:1,visible:1},
 {id:"sec_toprated",title:"Top Rated",sort_by:"rating",sort_dir:"desc",categories:["all"],card_limit:30,sort_order:2,visible:1}
];
const bn=n=>Number(n||0).toLocaleString("bn-BD");
let adminHeartbeat=null;
let visualConfig={},visualSelected=null,visualMode=false;
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function thumb(v){return v.thumbnail_url||`https://img.youtube.com/vi/${encodeURIComponent(v.youtube_id)}/hqdefault.jpg`;}
const RELEASE_MONTHS_SHORT=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function releaseLabel(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||""));return m?Number(m[3])+" "+RELEASE_MONTHS_SHORT[Number(m[2])-1]+" "+m[1]:"";}
/* Section heading colours (automatic): the main title's colour system — all
   words except the last in silver (.dst-main), the last word in rose-red
   (.dst-accent). A one-word title is entirely rose-red. Any heading rendered
   through this helper gets the colours with no extra work. */
function sectionTitleHTML(text){
 const words=String(text||"").trim().split(/\s+/).filter(Boolean);
 if(!words.length)return "";
 if(words.length===1)return '<span class="dst-accent">'+esc(words[0])+'</span>';
 const last=words.pop();
 return '<span class="dst-main">'+esc(words.join(" "))+'</span> <span class="dst-accent">'+esc(last)+'</span>';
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
function sortSectionItems(pool,sec){
 const dir=sec.sort_dir==="asc"?1:-1,arr=[...pool];
 if(sec.sort_by==="rating")return arr.sort((a,b)=>dir*((Number(a.rating)||0)-(Number(b.rating)||0)));
 if(sec.sort_by==="title")return arr.sort((a,b)=>dir*String(a.title||"").localeCompare(String(b.title||"")));
 return arr.sort((a,b)=>{
  const da=String(a.release_date||""),db=String(b.release_date||"");
  if(!da&&!db)return 0;
  if(!da)return 1;
  if(!db)return -1;
  return sec.sort_dir==="desc"?db.localeCompare(da):da.localeCompare(db);
 });
}
let playerClosing=false;
/* ================= SECTION: Video player ================= */
function play(v,autoPlay=true){
 const dialog=$("#playerDialog");
 if(playerClosing)return;
 $("#playerTitle").textContent=v.title;
 $("#playerDescription").textContent=v.description||"";
 const rel=$("#playerReleased");
 if(rel){if(v.release_date){rel.hidden=false;rel.textContent="Released: "+releaseLabel(v.release_date);}else rel.hidden=true;}
 const u=new URL(location);u.searchParams.set("v",v.id);history.replaceState(null,"",u);
 $("#playerFrame").innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube_id)}?${autoPlay?"autoplay=1&":""}rel=0" title="${esc(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
 drmDialogOpen(dialog);
}
function closePlayer(){
 const dialog=$("#playerDialog");
 if(!dialog?.open||playerClosing)return;
 playerClosing=true;
 const finish=()=>{
  $("#playerFrame").innerHTML="";
  const u=new URL(location);if(u.searchParams.has("v")){u.searchParams.delete("v");history.replaceState(null,"",u);}
  playerClosing=false;
 };
 drmDialogClose(dialog,finish);
}
const DL_QUALITIES=["480p","720p","1080p","2K","4K"];
let detailClosing=false;
/* ================= SECTION: Movie detail popup ================= */
function detailHTML(v){
 const year=v.release_date?String(v.release_date).slice(0,4):(v.year||"");
 const chips=[];
 if(v.type)chips.push(`<span class="chip chip-red">${esc(v.type)}</span>`);
 if(v.release_date)chips.push(`<span class="chip">📅 Released · ${esc(releaseLabel(v.release_date))}</span>`);
 if(v.genre)chips.push(`<span class="chip">${esc(v.genre)}</span>`);
 if(v.language||v.subtitles)chips.push(`<span class="chip">${esc([v.language,v.subtitles].filter(Boolean).join(" · "))}</span>`);
 if(v.quality&&v.resolution)chips.push(`<span class="chip">${esc(v.resolution)} · ${esc(v.quality)}</span>`);
 else if(v.quality)chips.push(`<span class="chip">${esc(v.quality)}</span>`);
 const player=v.youtube_id
  ?`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube_id)}?rel=0" title="${esc(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`
  :`<div class="detail-player-still"><img src="${esc(thumb(v))}" alt="" onerror="this.onerror=null;this.src='https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM'"><button type="button" class="detail-play" aria-label="Play trailer"><span>▶</span></button><div class="detail-progress"><i style="width:32%"></i><b></b></div></div><p class="detail-player-note">ডেমো ভিডিও — এই মুভির কোনো ভিডিও যুক্ত করা হয়নি।</p>`;
 const related=videos.filter(x=>x.demo&&x.id!==v.id).sort((a,b)=>((b.genre===v.genre)-(a.genre===v.genre))).slice(0,6);
 return `<div class="detail-hero"><img class="detail-hero-img" src="${esc(thumb(v))}" alt="" onerror="this.onerror=null;this.src='https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM'"><div class="detail-hero-fade"></div></div>`
  +`<div class="detail-grid"><div class="detail-col-left"><div class="detail-poster"><img src="${esc(thumb(v))}" alt="" onerror="this.onerror=null;this.src='https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM'"></div>${v.cast?`<h3 class="detail-h detail-h-cast">Cast</h3><p class="detail-cast">${esc(v.cast)}</p>`:""}${v.storyline?`<h3 class="detail-h detail-h-story">Synopsis</h3><p class="detail-story">${esc(v.storyline)}</p>`:""}</div><div class="detail-col-right"><h2 id="detailTitle">${esc(v.title)}${year?" ("+esc(year)+")":""}</h2>${v.rating?`<span class="badge-rating">★ ${esc(String(v.rating))}/10</span>`:""}${chips.length?`<div class="detail-chips">${chips.join("")}</div>`:""}<h3>Watch Trailer</h3><div class="detail-player">${player}</div><div class="detail-downloads"><h3>Downloads</h3><div class="dl-buttons">${DL_QUALITIES.map(q=>`<button type="button" class="dl-btn" data-quality="${q}">Download ${q}</button>`).join("")}</div><div class="dl-backup"><i class="bx bxl-telegram"></i><span>Site ever down? Our backup channel keeps you connected.</span><a href="https://t.me/DRM_Backup" target="_blank" rel="noopener">Join t.me/DRM_Backup</a></div><p id="dlNote" class="dl-note" role="status" hidden></p></div></div></div>`
  +(related.length?`<div class="detail-related"><h3>Related Movies</h3><div class="detail-related-grid">${related.map(r=>`<button type="button" class="detail-related-card" data-detail-id="${esc(r.id)}"><span class="rel-thumb"><img src="${esc(thumb(r))}" alt="" loading="lazy" onerror="this.onerror=null;this.src='https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM'">${r.rating?`<span class="rel-rating">★ ${esc(String(r.rating))}</span>`:""}</span><span class="rel-title">${esc(r.title)}</span><span class="rel-sub">${r.release_date?esc(String(r.release_date).slice(0,4)):""}${r.genre?" · "+esc(r.genre):""}</span></button>`).join("")}</div></div>`:"");
}
function openMovieDetail(v){
 const dialog=$("#movieDetailDialog");if(!dialog||detailClosing)return;
 const body=$("#detailBody");if(!body)return;
 body.innerHTML=detailHTML(v);
 fitAllCardMedia(body);
 const u=new URL(location);u.searchParams.set("v",v.id);history.replaceState(null,"",u);
 drmDialogOpen(dialog);
}
/* ================= SECTION: Cast window (2026-12-12) ================= */
/* Tap the actor row under a card -> a window with the full cast (TMDB) and the title's description. */
function castHTML(title,year,poster,overview,cast){
 const members=(cast||[]).map(c=>`<div class="cast-member">${c.photo?`<img src="${esc(c.photo)}" alt="">`:`<span class="cast-init">${esc(c.name.split(" ").map(w=>w[0]||"").join("").slice(0,2).toUpperCase())}</span>`}<strong>${esc(c.name)}</strong>${c.character?`<span>as ${esc(c.character)}</span>`:""}</div>`).join("");
 return `${poster?`<img class="cast-poster" src="${esc(poster)}" alt="">`:""}<h2 id="castTitle">${esc(title)}${year?" ("+esc(year)+")":""}</h2><h3>Cast</h3><div class="cast-grid">${members||"<p>No cast listed.</p>"}</div>${overview?`<h3>About this title</h3><p class="cast-overview">${esc(overview)}</p>`:""}`;
}
async function openCastWindow(id){
 const v=[...videos,...(typeof pendingVideos!=="undefined"?pendingVideos:[])].find(x=>x.id===id);
 const dialog=$("castDialog"),body=$("castBody");
 if(!v||!dialog||!body)return;
 const raw=String(v.title||"");
 const m=raw.match(/^(.*?)\s*\((\d{4})\)/);
 const base=(m?m[1]:raw.split(" - ")[0]).trim();
 const year=m?m[2]:(String(v.release_date||"").slice(0,4)||"");
 body.innerHTML=`<h2>${esc(base)}${year?" ("+esc(year)+")":""}</h2><p class="cast-loading">Loading cast…</p>`;
 drmDialogOpen(dialog);
 const leadActor=v.actor_name||(v.cast?String(v.cast).split(",")[0].trim():"")||"";
 const fallbackCast=(v.cast?String(v.cast).split(",").map(x=>x.trim()).filter(Boolean):(leadActor?[leadActor]:[])).map(n=>({name:n,character:"",photo:""}));
 const fallbackOverview=v.storyline||v.description||"";
 let d=null;
 try{const r=await fetch("/api/cast?q="+encodeURIComponent(base+(year?" ("+year+")":"")));d=await r.json();}catch(e){}
 if(!dialog.open)return;
 if(d&&d.found){body.innerHTML=castHTML(d.title||base,d.year||year,d.poster||"",d.overview||fallbackOverview,d.cast&&d.cast.length?d.cast:fallbackCast);}
 else{body.innerHTML=castHTML(base,year,"",fallbackOverview,fallbackCast);}
}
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
/* ================= SECTION: Settings + brand (applySettings) ================= */
function applySettings(){
 const pairs={heroEyebrow:"hero_eyebrow",libraryEyebrow:"library_eyebrow",libraryTitle:"library_title",footerText:"footer_text"};
 for(const [id,key] of Object.entries(pairs)){const el=$("#"+id);if(el&&settings[key])el.textContent=settings[key];}
  // Keep the public brand canonical; legacy site_name settings must not overwrite it.
  $("#brandName").innerHTML='<span class="brand-word-main w1">DRM–</span><span class="brand-word-accent w2">Premium. &lt;/&gt;</span>';
  const _fb=$("#footerBrand");if(_fb)_fb.innerHTML='<span class="drm-main">DRM–</span><span class="drm-accent">Premium. &lt;/&gt;</span>';
 if(settings.hero_image)$("#hero").style.backgroundImage=`linear-gradient(90deg,#080808 0%,rgba(8,8,8,.86) 32%,rgba(8,8,8,.12) 100%),url("${settings.hero_image}")`;
 if(settings.show_hero==="false")$("#hero").hidden=true;
 if(settings.show_library==="false")$("#browse").hidden=true;
 if(settings.accent_color&&/^#[0-9a-f]{6}$/i.test(settings.accent_color)){document.documentElement.style.setProperty("--red",settings.accent_color);document.documentElement.style.setProperty("--accent",settings.accent_color);}
 document.title="DRM– Homepage. </>";
}

function visualSelector(el){
 const doc=el.ownerDocument||document,root=doc.body;if(el.id)return "#"+CSS.escape(el.id);
 const parts=[];let node=el;while(node&&node!==root){let part=node.tagName.toLowerCase();if(node.parentElement){const siblings=[...node.parentElement.children].filter(x=>x.tagName===node.tagName);if(siblings.length>1)part+=":nth-of-type("+(siblings.indexOf(node)+1)+")";}parts.unshift(part);node=node.parentElement;}return "body>"+parts.join(">");
}
function applyVisualConfig(){
 for(const item of Object.values(visualConfig)){if(!item||typeof item.selector!=="string")continue;let el;try{el=document.querySelector(item.selector)}catch{}if(!el)continue;if(typeof item.text==="string"&&item.replaceText===true&&el.children.length===0)el.textContent=item.text;const s=item.style||{};if(Number.isFinite(s.fontSize))el.style.fontSize=s.fontSize+"px";if(/^#[0-9a-f]{6}$/i.test(s.color||""))el.style.color=s.color;if(/^#[0-9a-f]{6}$/i.test(s.background||""))el.style.backgroundColor=s.background;if(s.shadow&&/^#[0-9a-f]{6}$/i.test(s.shadow.color||""))el.style.textShadow=(s.shadow.x||0)+"px "+(s.shadow.y||0)+"px "+(s.shadow.blur||0)+"px "+s.shadow.color;}
}
function setVisualEditor(user){
 const toggle=$("#visualEditorToggle");if(!toggle)return;
 const isOwner=Boolean(user&&user.role==="owner");
 toggle.hidden=Boolean(new URLSearchParams(location.search).has("builderPreview"))||!isOwner;
 toggle.dataset.owner=isOwner?"true":"false";
 window.DUFSOwner=isOwner;
 window.DULM?.setOwner(isOwner);
}
function selectVisualElement(el){
 visualSelected=el;const id=visualSelector(el),saved=visualConfig[id]||{};$("#veText").value=el.textContent;$("#veFontSize").value=parseFloat(getComputedStyle(el).fontSize)||16;$("#veColor").value=saved.style?.color||"#183d5c";$("#veBackground").value=saved.style?.background||"#ffffff";$("#veShadowColor").value=saved.style?.shadow?.color||"#000000";$("#veShadowX").value=saved.style?.shadow?.x||0;$("#veShadowY").value=saved.style?.shadow?.y||0;$("#veShadowBlur").value=saved.style?.shadow?.blur||0;$("#veHelp").textContent="নির্বাচিত: "+el.tagName.toLowerCase()+(el.id?"#"+el.id:"");
}
function visualDraft(){
 if(!visualSelected)return null;const selector=visualSelector(visualSelected);
 return {selector,text:$("#veText").value.slice(0,2000),replaceText:true,style:{fontSize:Math.min(96,Math.max(8,Number($("#veFontSize").value)||16)),color:$("#veColor").value,background:$("#veBackground").value,shadow:{color:$("#veShadowColor").value,x:Math.min(20,Math.max(-20,Number($("#veShadowX").value)||0)),y:Math.min(20,Math.max(-20,Number($("#veShadowY").value)||0)),blur:Math.min(30,Math.max(0,Number($("#veShadowBlur").value)||0))}}};
}
function applyVisualDraft(item){
 if(!item||!visualSelected)return;visualSelected.textContent=item.text;const s=item.style;visualSelected.style.fontSize=s.fontSize+"px";visualSelected.style.color=s.color;visualSelected.style.backgroundColor=s.background;visualSelected.style.textShadow=s.shadow.x+"px "+s.shadow.y+"px "+s.shadow.blur+"px "+s.shadow.color;
}
function initVisualEditor(){
 const toggle=$("#visualEditorToggle"),panel=$("#visualEditorPanel");
 // The floating Owner pencil is now the DULM Folder Editing Mode toggle.
 $("#veClose").onclick=()=>{visualMode=false;document.body.classList.remove("visual-editor-active");toggle.classList.remove("active");if(window.DRMAnim&&panel&&!panel.hidden)window.DRMAnim.popClose(panel,()=>{panel.hidden=true;});else panel.hidden=true;};
 document.addEventListener("click",e=>{if(!visualMode||panel.contains(e.target)||e.target===toggle)return;const el=e.target.closest("h1,h2,h3,h4,p,a,button,label,span,small,strong,li");if(!el||el.closest("#visualEditorPanel")||el.children.length)return;e.preventDefault();e.stopPropagation();selectVisualElement(el);},{capture:true});
 $("#veApply").onclick=()=>{const item=visualDraft();if(!item){$("#veStatus").textContent="আগে একটি লেখা নির্বাচন করুন।";return;}applyVisualDraft(item);visualConfig[item.selector]=item;$("#veStatus").textContent="Preview প্রয়োগ হয়েছে। Save Changes চাপলে স্থায়ী হবে।";};
 $("#veSave").onclick=async()=>{const item=visualDraft();if(!item){$("#veStatus").textContent="আগে একটি লেখা নির্বাচন করুন।";return;}if(!confirm("এই style পরিবর্তন বর্তমান environment-এর public website-এ প্রয়োগ হবে। Save করবেন?"))return;applyVisualDraft(item);visualConfig[item.selector]=item;const button=$("#veSave");button.disabled=true;$("#veStatus").textContent="সংরক্ষণ হচ্ছে…";try{const r=await fetch("/api/admin/settings",{method:"PUT",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({visual_editor_config:JSON.stringify(visualConfig)})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Save করা যায়নি।");$("#veStatus").textContent="Public website style সংরক্ষিত হয়েছে; পরবর্তী page load-এ দেখা যাবে।";}catch(err){$("#veStatus").textContent=err.message;}finally{button.disabled=false;}};
 $("#veReset").onclick=()=>{if(!visualSelected)return;if(!confirm("নির্বাচিত element-এর saved style বর্তমান public website থেকে reset হবে। Continue?"))return;const id=visualSelector(visualSelected);delete visualConfig[id];visualSelected.removeAttribute("style");fetch("/api/admin/settings",{method:"PUT",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({visual_editor_config:JSON.stringify(visualConfig)})}).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Reset save failed");$("#veStatus").textContent="নির্বাচিত public website style reset ও সংরক্ষণ হয়েছে।";}).catch(e=>$("#veStatus").textContent=e.message);};
}

/* ================= SECTION: Homepage sections editor (owner) ================= */
/* The floating owner pen (#visualEditorToggle) is inert on the homepage — the
   DULM folder editor only starts on /movies (it needs #dumcHomeCategories) —
   so this wires the toggle directly: clicking it toggles section-edit mode,
   which puts a small pen at the end of every section title plus a
   "+ New Section" button. On /movies the toggle is DULM's; this stays out. */
function isHomePage(){return true;}
function applySectionEditUI(){
 document.querySelectorAll(".sec-edit-pen,.sec-add-btn").forEach(el=>el.remove());
 if(!sectionEditMode||!isHomePage())return;
 document.querySelectorAll("#videoRows .home-row h3.drm-section-title").forEach(h3=>{
  const secEl=h3.closest("[data-section-id]");if(!secEl)return;
  const pen=document.createElement("button");
  pen.type="button";pen.className="sec-edit-pen";pen.dataset.sectionId=secEl.dataset.sectionId;
  pen.setAttribute("aria-label","Edit section");pen.textContent="✎";
  h3.append(pen);
 });
 const rows=$("#videoRows");if(!rows)return;
 const add=document.createElement("button");
 add.type="button";add.id="secAddBtn";add.className="sec-add-btn";
 add.textContent="+ New Section";
 rows.append(add);
}
function syncSectionEditMode(){
 const on=sectionEditMode&&isHomePage();
 document.body.classList.toggle("section-editing",on);
 const toggle=$("#visualEditorToggle");
 if(toggle){toggle.classList.toggle("active",on);toggle.setAttribute("aria-pressed",on?"true":"false");}
 applySectionEditUI();
}
function exitSectionEditMode(){
 if(!sectionEditMode)return;
 sectionEditMode=false;syncSectionEditMode();
}
function secCategoryNames(){
 const names=[...new Set([...categories.map(c=>c.name),...videos.map(v=>v.category)].filter(Boolean))];
 return names.sort((a,b)=>String(a).localeCompare(String(b)));
}
function buildSecCategoryList(selected){
 const host=$("#secCategories");if(!host)return;
 const names=secCategoryNames();
 const sel=new Set(Array.isArray(selected)?selected:[]);
 const allOn=!sel.size||sel.has("all");
 host.innerHTML='<label class="sec-cat-all"><input type="checkbox" data-sec-cat="all"'+(allOn?" checked":"")+'> All</label>'
  +names.map(n=>'<label><input type="checkbox" data-sec-cat="'+esc(n)+'"'+(allOn||sel.has(n)?" checked":"")+'> '+esc(n)+'</label>').join("");
 const allBox=host.querySelector('[data-sec-cat="all"]');
 host.querySelectorAll("input[data-sec-cat]").forEach(box=>{
  box.addEventListener("change",()=>{
   if(box===allBox){
    host.querySelectorAll('input[data-sec-cat]:not([data-sec-cat="all"])').forEach(b=>{b.checked=allBox.checked;});
   }else if(!box.checked){
    allBox.checked=false;
   }else if([...host.querySelectorAll('input[data-sec-cat]:not([data-sec-cat="all"])')].every(b=>b.checked)){
    allBox.checked=true;
   }
  });
 });
}
function secFormValues(){
 const title=$("#secTitle").value.trim();
 const sortVal=$("#secSort").value.split("|");
 const boxes=[...document.querySelectorAll('#secCategories input[data-sec-cat]:not([data-sec-cat="all"])')];
 const allChecked=$("#secCategories input[data-sec-cat=\"all\"]")?.checked;
 const chosen=allChecked||boxes.every(b=>b.checked)?["all"]:boxes.filter(b=>b.checked).map(b=>b.dataset.secCat);
 const limit=Math.max(6,Math.min(60,Math.floor(Number($("#secLimit").value)||30)));
 return {title,sort_by:sortVal[0]||"release_date",sort_dir:sortVal[1]==="asc"?"asc":"desc",categories:chosen.length?chosen:["all"],card_limit:limit,visible:$("#secVisible").checked?1:0};
}
function updateSecTitlePreview(){
 const preview=$("#secTitlePreview");if(!preview)return;
 const value=$("#secTitle").value.trim();
 preview.innerHTML='<span class="sec-preview-label">Preview</span><span class="drm-section-title">'+sectionTitleHTML(value||"Section title")+"</span>";
}
function refreshSecOrderButtons(){
 const up=$("#secMoveUp"),down=$("#secMoveDown"),orderRow=$("#secOrderRow");
 if(!up||!down)return;
 if(!editingSection){if(orderRow)orderRow.hidden=true;return;}
 if(orderRow)orderRow.hidden=false;
 const list=[...(homeSections||[])].filter(s=>s.visible!==0).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
 const idx=list.findIndex(s=>s.id===editingSection.id);
 up.disabled=idx<=0;down.disabled=idx<0||idx>=list.length-1;
}
function openSectionEditor(sec){
 const dialog=$("#sectionEditorDialog");if(!dialog)return;
 editingSection=sec||null;
 const isNew=!sec;
 $("#secEditorTitle").textContent=isNew?"New Section":"Edit Section";
 $("#secTitle").value=sec?sec.title:"";
 $("#secSort").value=(sec?sec.sort_by:"release_date")+"|"+(sec?sec.sort_dir:"desc");
 $("#secLimit").value=sec?sec.card_limit:30;
 $("#secVisible").checked=sec?!!sec.visible:true;
 buildSecCategoryList(sec?sec.categories:["all"]);
 $("#secDelete").hidden=isNew;
 $("#secStatus").textContent="";
 refreshSecOrderButtons();
 updateSecTitlePreview();
 drmDialogOpen(dialog);
 $("#secTitle").focus();
}
async function saveSectionEditor(){
 const status=$("#secStatus");if(status)status.textContent="";
 const v=secFormValues();
 if(!v.title){if(status)status.textContent="সেকশনের টাইটেল দিন।";$("#secTitle").focus();return;}
 const saveBtn=$("#secSave");saveBtn.disabled=true;
 try{
  const isNew=!editingSection;
  const url=isNew?"/api/home-sections":"/api/home-sections/"+encodeURIComponent(editingSection.id);
  const r=await fetch(url,{method:isNew?"POST":"PUT",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(v)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(r.status===403?"শুধু Owner এই কাজটি করতে পারবেন।":(d.error||"সংরক্ষণ করা যায়নি।"));
  await fetchHomeSections(true);
  render();
  drmDialogClose($("#sectionEditorDialog"));
 }catch(e){
  if(status)status.textContent=e.message||"সংরক্ষণ করা যায়নি।";
 }finally{saveBtn.disabled=false;}
}
async function deleteSectionEditor(){
 if(!editingSection)return;
 if(!confirm("এই সেকশনটি ডিলিট করবেন?"))return;
 const status=$("#secStatus");if(status)status.textContent="";
 try{
  const r=await fetch("/api/home-sections/"+encodeURIComponent(editingSection.id),{method:"DELETE",credentials:"same-origin"});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(r.status===403?"শুধু Owner এই কাজটি করতে পারবেন।":(d.error||"ডিলিট করা যায়নি।"));
  await fetchHomeSections(true);
  render();
  drmDialogClose($("#sectionEditorDialog"));
 }catch(e){if(status)status.textContent=e.message||"ডিলিট করা যায়নি।";}
}
async function moveSectionEditor(dir){
 if(!editingSection)return;
 const list=[...(homeSections||[])].filter(s=>s.visible!==0).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
 const idx=list.findIndex(s=>s.id===editingSection.id);
 const other=list[idx+dir];
 if(!other)return;
 const status=$("#secStatus");if(status)status.textContent="";
 try{
  const a=await fetch("/api/home-sections/"+encodeURIComponent(editingSection.id),{method:"PUT",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({...editingSection,sort_order:other.sort_order})});
  if(!a.ok)throw new Error("সরানো যায়নি।");
  const b=await fetch("/api/home-sections/"+encodeURIComponent(other.id),{method:"PUT",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({...other,sort_order:editingSection.sort_order})});
  if(!b.ok)throw new Error("সরানো যায়নি।");
  await fetchHomeSections(true);
  editingSection=(homeSections||[]).find(s=>s.id===editingSection.id)||editingSection;
  render();
  refreshSecOrderButtons();
 }catch(e){if(status)status.textContent=e.message||"সরানো যায়নি।";}
}
function initSectionEditor(){
 const toggle=$("#visualEditorToggle");
 if(toggle)toggle.addEventListener("click",()=>{
  if(!isHomePage())return;
  sectionEditMode=!sectionEditMode;
  syncSectionEditMode();
 });
 const veClose=$("#veClose");
 if(veClose)veClose.addEventListener("click",exitSectionEditMode);
 document.addEventListener("keydown",e=>{
  if(e.key!=="Escape"||!sectionEditMode)return;
  if($("#sectionEditorDialog")?.open)return;
  exitSectionEditMode();
 });
 const rows=$("#videoRows");
 if(rows)rows.addEventListener("click",e=>{
  const pen=e.target.closest(".sec-edit-pen");
  if(pen){
   const id=pen.dataset.sectionId;
   const sec=(homeSections||[]).find(s=>s.id===id)||FALLBACK_SECTIONS.find(s=>s.id===id);
   if(sec)openSectionEditor(sec);
   return;
  }
  if(e.target.closest("#secAddBtn"))openSectionEditor(null);
 });
 const dialog=$("#sectionEditorDialog");
 if(dialog){
  dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  $("#secClose")?.addEventListener("click",()=>dialog.close());
  $("#secCancel")?.addEventListener("click",()=>dialog.close());
  $("#secTitle")?.addEventListener("input",updateSecTitlePreview);
  $("#secSave")?.addEventListener("click",saveSectionEditor);
  $("#secDelete")?.addEventListener("click",deleteSectionEditor);
  $("#secMoveUp")?.addEventListener("click",()=>moveSectionEditor(-1));
  $("#secMoveDown")?.addEventListener("click",()=>moveSectionEditor(1));
  bindDialogScroll(dialog);
 }
}

/* ================= SECTION: Cards ================= */
function videoCardHTML(v){
 const prefs=window.DRMSiteUIPreferences||{},info=prefs.cardInformation||"full";
 const tags=[];
 if(v.quality&&prefs.showQualityBadges!==false&&info!=="title-only")tags.push(`<span class="card-tag tag-quality">${esc(v.quality)}</span>`);
 if(v.rating&&prefs.showRatingBadge!==false&&info!=="title-only")tags.push(`<span class="card-tag tag-rating">★ ${esc(String(v.rating))}</span>`);
 const subs=[];
 if(info==="full"&&v.language)subs.push(esc(v.language));
 if(info==="full"&&v.subtitles)subs.push(esc(v.subtitles));
 if(subs.length)tags.push(`<span class="card-tag tag-lang">${subs.join(" · ")}</span>`);
 if(info==="full"&&v.type)tags.push(`<span class="card-tag tag-type">${esc(v.type)}</span>`);
 const year=prefs.showReleaseYear!==false&&info!=="title-only"&&v.release_date?" ("+esc(String(v.release_date).slice(0,4))+")":"";
 const description=info==="full"?`<p>${esc(v.description||"ভিডিও দেখুন")}</p>`:"";
 const leadActor=v.actor_name||(v.cast?String(v.cast).split(",")[0].trim():"")||(()=>{const m=(v.description||"").match(/Cast:\s*([^|]+)/);return m?m[1].trim():"";})();
 const leadPhoto=v.actor_photo||"";
 const castRow=leadActor?`<button type="button" class="card-cast" data-cast-id="${esc(v.id)}" aria-label="View cast of ${esc(v.title)}">${leadPhoto?`<img src="${esc(leadPhoto)}" alt="">`:`<span class="card-cast-init">${esc(leadActor.split(" ").map(w=>w[0]||"").join("").slice(0,2).toUpperCase())}</span>`}<span class="card-cast-name">${esc(leadActor)}</span></button>`:"";
 const isPending=v.approval_status==="pending";
 const canApprove=isPending&&window.__currentUser&&["owner","moderator"].includes(window.__currentUser.role);
 const pendingLine=isPending?`<p class="pending-note">Pending. Contact Moderator</p>`+(canApprove?`<button type="button" class="pending-approve" data-approve-id="${esc(v.id)}">Approve</button>`:""):"";
 return `<article class="video-card${isPending?" pending-card":""}" data-id="${esc(v.id)}"><div class="card-media"><img class="thumb" src="${esc(thumb(v))}" alt="" width="640" height="360" loading="lazy" decoding="async" fetchpriority="low" onerror="this.onerror=null;this.src='https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM'">${tags.join("")}</div><div class="card-copy"><h4>${esc(v.title)}${year}</h4>${description}${castRow}${pendingLine}</div></article>`;
}
/* Cards follow their poster's own aspect ratio: portrait posters make tall narrow cards, landscape posters make wide flat cards. --card-ar is set from the image's real dimensions once it loads (16/9 is the fallback before load); the CSS max-height caps the card so it never grows past the main size. */
function fitCardMedia(img){
 if(!img||!img.naturalWidth||!img.naturalHeight)return;
 const box=img.closest(".card-media,.rel-thumb");
 if(!box)return;
 const ar=img.naturalWidth/img.naturalHeight;
 if(!Number.isFinite(ar)||ar<=0)return;
 box.style.setProperty("--card-ar",ar.toFixed(3));
}
function fitAllCardMedia(root){
 (root||document).querySelectorAll(".card-media img,.rel-thumb img").forEach(img=>{if(img.complete)fitCardMedia(img);});
}
document.addEventListener("load",e=>{if(e.target&&e.target.tagName==="IMG")fitCardMedia(e.target);},true);
function categoryTabIcon(name){
 const value=String(name||"").trim().toLowerCase();
 let path;
 if(value==="all"||value==="all movies")path='<path d="m3 7 9-4 9 4-9 4-9-4Z"/><path d="m3 12 9 4 9-4M3 17l9 4 9-4"/>';
 else if(value==="movies"||/\bmovie|film\b/.test(value))path='<path d="M4 4h16v16H4z"/><path d="m4 8 16 0M8 4l2 4m4-4 2 4M8 8v12m8-12v12"/>';
 else if(/video/.test(value))path='<path d="m7 4 13 8-13 8V4Z"/>';
 else if(/reference/.test(value))path='<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>';
 else if(/book/.test(value))path='<path d="M3 5.5A3.5 3.5 0 0 1 6.5 2H12v19H6.5A3.5 3.5 0 0 0 3 24.5z"/><path d="M21 5.5A3.5 3.5 0 0 0 17.5 2H12v19h5.5a3.5 3.5 0 0 1 3.5 3.5z"/>';
 else if(/journal|paper|research|scientific|science/.test(value))path='<path d="M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/>';
 else if(/folder|collection/.test(value))path='<path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H10l2 2h6.5A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/>';
 else path='<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 7h16M8 11h8M8 15h6"/>';
 return '<span class="tab-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">'+path+'</svg></span>';
}
/* ================= SECTION: Tabs + render ================= */
/* Tabs are DATA now (Add Tab, tab-01): custom tabs come from GET /api/tabs
   (D1 `tabs`), rendered between the permanent "All" and "Movies" in
   sort_order. A filter tab is a <button data-category="<category name>"> (same
   as the old category tabs); a link tab is an <a href="<url>"> (same pattern
   as __movies__). Hidden tabs are returned by the API for the owner only and
   render dimmed (class is-hidden) so the owner can edit/unhide them. The
   per-tab edit pens and the "Add Tab" button are rendered by tab-editor.js,
   not here — this function only renders the tabs themselves. */

/* Movies expand panel: /movies page deleted (2026-12-09). The Movies tab
   expands this area on the homepage with animation and closes with
   animation; All or any filter tab closes it. */
let moviesExpanded=false,moviesLimit=24;
function renderMoviesPanel(){
 const panel=$("#moviesPanel");if(!panel)return;
 const q=($("#search")?.value||"").toLowerCase().trim();
 const mode=window.DRMSiteUIPreferences?.defaultSorting||"recent";
 const all=[...videos,...pendingVideos.filter(pv=>!videos.some(v=>v.id===pv.id))].filter(v=>`${v.title} ${v.category} ${v.description||""}`.toLowerCase().includes(q))
  .slice().sort((a,b)=>mode==="title-asc"?String(a.title).localeCompare(String(b.title)):mode==="rating-desc"?(Number(b.rating)||0)-(Number(a.rating)||0):mode==="release-year"?String(b.release_date||"").localeCompare(String(a.release_date||"")):String(b.created_at||"").localeCompare(String(a.created_at||"")));
 $("#moviesCards").innerHTML=all.slice(0,moviesLimit).map(videoCardHTML).join("");
 $("#moviesCount").textContent=all.length?all.length+"টি":"";
 const more=$("#moviesMore");more.hidden=moviesLimit>=all.length;
 more.textContent="আরও ভিডিও দেখুন ("+Math.min(RENDER_BATCH,all.length-moviesLimit)+")";
 fitAllCardMedia();
}

/* Pending approvals (0017): owner, admin and moderator see pending cards
   in the Movies panel, faded with "Pending. Contact Moderator". Guests and
   plain members never see them. */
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
async function approvePending(id,btn){
 if(btn)btn.disabled=true;
 try{
  const r=await fetch("/api/moderation/approve",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
  if(!r.ok)throw new Error("Approve failed");
  pendingVideos=pendingVideos.filter(x=>x.id!==id);
  renderMoviesPanel();
 }catch(e){if(btn)btn.disabled=false;}
}
/* Gravity Levitate dock (premium-dock-designs-2 #10, Maria picked
   2026-12-09): no container, floating tiles. Inline !important because
   legacy stylesheets kept overriding the dock. */
function applyAuroraDock(){
 if(!window.__dockKeepAlive){window.__dockKeepAlive=setInterval(()=>{if(document.body.classList.contains("movies-open"))applyAuroraDock();},400);}
 const set=(el,prop,val)=>el.style.setProperty(prop,val,"important");
 if(!document.body.classList.contains("movies-open"))return;
 document.querySelectorAll(".dufn-panel,.dufn-tab-wrap").forEach(panel=>{
  if(panel.hidden)return;
  set(panel,"position","fixed");set(panel,"left","50%");set(panel,"bottom","96px");set(panel,"top","auto");
  set(panel,"transform","translateX(-50%)");set(panel,"z-index","299");
  set(panel,"width","min(1080px,calc(100vw - 32px))");set(panel,"max-width","calc(100vw - 32px)");
  set(panel,"max-height","min(62vh,560px)");set(panel,"overflow","auto");
  set(panel,"background","#ffffff");set(panel,"border","1px solid #e3e0d8");set(panel,"color","#1c1a14");
  set(panel,"border-radius","14px");set(panel,"padding","14px");
  set(panel,"box-shadow","0 24px 48px -24px rgba(20,18,12,.28)");
 });
 document.querySelectorAll(".dufn-folder-grid").forEach(grid=>{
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
 renderCategoryTabs();
}
function renderCategoryTabs(){
 const host=$("#categoryTabs");if(!host)return;
 const custom=(Array.isArray(tabs)?tabs:[]).slice().sort((a,b)=>(Number(a.sort_order)||0)-(Number(b.sort_order)||0));
 const activeValue=moviesExpanded?"__movies__":($("#categoryFilter")?.value||"all");
 const parts=[];
 parts.push('<button type="button" class="category-chip'+(activeValue==="all"?" active":"")+'" data-category="all" aria-pressed="'+(activeValue==="all"?"true":"false")+'">'+categoryTabIcon("All")+'<span class="tab-label">All</span></button>');
 for(const t of custom){
  const label=String(t.label||"").trim();if(!label)continue;
  const icon=categoryTabIcon(t.icon||label);
  const labelHtml='<span class="tab-label">'+esc(label)+'</span>';
  const hidden=Number(t.visible)===0?" is-hidden":"";
  if(t.kind==="link"){
   const href=String(t.target||"").trim();
   let linkActive=false;
   try{linkActive=new URL(href,location.origin).pathname.replace(/\/+$/,"")===location.pathname.replace(/\/+$/,"");}catch(e){}
   parts.push('<a class="category-chip'+(linkActive?" active":"")+hidden+'" href="'+esc(href)+'" data-tab-id="'+esc(t.id)+'" data-tab-kind="link" data-category="__link__"'+(linkActive?' aria-current="page"':'')+'>'+icon+labelHtml+'</a>');
  }else{
   const cat=String(t.target||"").trim();
   const active=activeValue===cat;
   parts.push('<button type="button" class="category-chip'+(active?" active":"")+hidden+'" data-category="'+esc(cat)+'" data-tab-id="'+esc(t.id)+'" data-tab-kind="filter" aria-pressed="'+(active?"true":"false")+'">'+icon+labelHtml+'</button>');
  }
 }
 parts.push('<button type="button" class="category-chip'+(activeValue==="__movies__"?" active":"")+'" data-category="__movies__" aria-expanded="'+(moviesExpanded?"true":"false")+'" aria-controls="moviesPanel">'+categoryTabIcon("Movies")+'<span class="tab-label">Movies</span></button>');
 host.innerHTML=parts.join("");
}
/* Add Tab (tab-01) helpers, exposed for tab-editor.js. */
window.DRMTabs=tabs;
window.DRMCategoryPreview=function(name){
 const key=String(name||"").trim().toLowerCase();
 const list=(videos||[]).filter(v=>String(v.category||"").trim().toLowerCase()===key);
 return {count:list.length,posters:list.slice(0,4).map(v=>({src:v.thumbnail_url||"",title:v.title||""}))};
};
/* Re-fetch tabs + categories after a tab is created/edited/deleted/moved, then
   rebuild the strip and the #categoryFilter <select> (so a just-created
   filter tab's category is selectable before the next render()). */
async function reloadTabData(){
 try{
  const [tr,cr]=await Promise.all([fetch("/api/tabs",{cache:"no-store"}),fetch("/api/categories",{cache:"no-store"})]);
  if(tr.ok){tabs=await tr.json();window.DRMTabs=tabs;}
  if(cr.ok){categories=await cr.json();}
 }catch(e){/* keep the last good lists; the strip still renders */}
 renderCategoryTabs();
 const sel=$("#categoryFilter");
 if(sel){
  const cats=[...new Set(categories.map(c=>c.name).filter(Boolean))].sort();
  categoryOptionsKey=cats.join("\u0000");
  const prev=sel.value;
  sel.innerHTML='<option value="all">সব ক্যাটাগরি</option>'+cats.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join("");
  if(prev)sel.value=prev;
 }
}
window.DRMReloadTabData=reloadTabData;
function render(append=false){
 const q=$("#search").value.toLowerCase().trim(),cat=$("#categoryFilter").value;
 const cats=[...new Set(categories.map(c=>c.name).filter(Boolean))].sort();
 const categoryKey=cats.join("\u0000");
 if(categoryOptionsKey!==categoryKey){
  $("#categoryFilter").innerHTML='<option value="all">সব ক্যাটাগরি</option>'+cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("");
  categoryOptionsKey=categoryKey;
  $("#categoryFilter").value=cats.includes(cat)?cat:"all";
 }
 renderCategoryTabs();
 const activeCategory=$("#categoryFilter").value;
 let filteredAll=videos.filter(v=>(activeCategory==="all"||v.category===activeCategory)&&(`${v.title} ${v.category} ${v.description||""}`.toLowerCase().includes(q)));
 const from=append?Math.max(0,renderLimit-RENDER_BATCH):0;
 const visible=filteredAll.slice(from,renderLimit);
 const featured=videos.find(v=>Number(v.featured))||videos[0];
 const heroTitle=$("#heroTitle");if(heroTitle)heroTitle.textContent=settings.hero_title||(featured?featured.title:"আপনার পরবর্তী পছন্দের ভিডিও");
 $("#heroDescription").textContent=settings.hero_description||(featured?(featured.description||featured.category):"নতুন ভিডিও শিগগিরই আসছে।");
 $("#heroPlay").disabled=!featured;$("#heroPlay").onclick=()=>featured&&play(featured);
 if(!append)$("#videoRows").replaceChildren();
 // Homepage: owner-managed sections from GET /api/home-sections (each section:
 // title, sort order, categories, card limit). Falls back to the two built-in
 // sections if the fetch failed; zero sections shows the empty state.
 if(true){
  $("#videoRows").replaceChildren();
  const homePool=videos.filter(v=>(activeCategory==="all"||v.category===activeCategory)&&(`${v.title} ${v.category} ${v.description||""}`.toLowerCase().includes(q)));
  const sections=homeSections===null?FALLBACK_SECTIONS:(homeSections||[]);
  const rows=$("#videoRows");
  let renderedSections=0;
  for(const sec of sections){
   if(!sec.visible)continue;
   const cats=Array.isArray(sec.categories)?sec.categories:[];
   const pool=!cats.length||cats.includes("all")?homePool:homePool.filter(v=>cats.includes(v.category));
   const items=sortSectionItems(pool,sec).slice(0,Math.max(1,Math.min(60,Number(sec.card_limit)||30)));
   const el=document.createElement("section");
   el.className="video-row home-row";
   el.dataset.sectionId=sec.id;
   el.innerHTML=`<h3 class="drm-section-title">${sectionTitleHTML(sec.title)}</h3><div class="sec-glow-line" aria-hidden="true"></div><div class="cards"></div>`;
   el.querySelector(".cards").insertAdjacentHTML("beforeend",items.map(videoCardHTML).join(""));
   rows.append(el);
   renderedSections++;
  }
  $("#emptyState").hidden=renderedSections>0&&homePool.length>0;
  const more=$("#loadMoreVideos");if(more)more.hidden=true;
  fitAllCardMedia();
  applySectionEditUI();
  return;
 }
 const groups=new Map();
 visible.forEach(v=>{const name=v.category||"অন্যান্য";if(!groups.has(name))groups.set(name,[]);groups.get(name).push(v);});
 for(const [name,items] of groups){
  let section=[...$("#videoRows").children].find(el=>el.dataset.category===name);
  if(!section){section=document.createElement("section");section.className="video-row";section.dataset.category=name;section.innerHTML=`<h3>${esc(name)}</h3><div class="cards"></div>`;$("#videoRows").append(section);}
  const cards=section.querySelector(".cards");
  cards.insertAdjacentHTML("beforeend",items.map(videoCardHTML).join(""));
 }
 $("#emptyState").hidden=filteredAll.length>0;
 const more=$("#loadMoreVideos");if(more){more.hidden=renderLimit>=filteredAll.length;more.textContent="আরও ভিডিও দেখুন ("+Math.min(RENDER_BATCH,filteredAll.length-renderLimit)+")";}
 fitAllCardMedia();
}
window.addEventListener("drm:uipreferenceschange",()=>{if(videos.length&&$("#videoRows")){renderLimit=RENDER_BATCH;render();}});

/* ================= SECTION: Admin dashboard + analytics ================= */
async function sendTabView(tab){try{await fetch("/api/analytics/event",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({tab})});}catch{}}
function accountAge(ts){const raw=Number(ts||Date.now()),createdAt=raw<1e12?raw*1000:raw,days=Math.max(0,Math.floor((Date.now()-createdAt)/86400000));const years=Math.floor(days/365),months=Math.floor((days%365)/30);return years?years+" বছর "+months+" মাস":months?months+" মাস "+(days%30)+" দিন":days+" দিন";}
function renderAdminActivity(items){const el=$("#adminActivity");if(!el)return;if(!items.length){el.innerHTML='<p class="admin-empty">এখনো কোনো Admin নেই।</p>';return;}el.innerHTML=items.map(x=>'<div class="report-row"><div class="report-label"><span>'+esc(x.email)+' · '+(x.role==="owner"?"Owner":"Admin")+'<small class="account-age">অ্যাকাউন্টের বয়স: '+accountAge(x.created_at)+'</small></span><strong>'+bn(x.post_count)+' পোস্ট</strong></div><div class="report-track"><i style="width:'+Math.max(2,Math.round(Number(x.post_count||0)/Math.max(1,...items.map(a=>Number(a.post_count||0)))*100))+'%"></i></div></div>').join("");}
function renderBars(el,items,labelKey,valueKey){if(!items.length){el.innerHTML='<p class="admin-empty">এখনো কোনো তথ্য নেই।</p>';return;}const max=Math.max(1,...items.map(x=>Number(x[valueKey]||0)));el.innerHTML=items.map(x=>{const n=Number(x[valueKey]||0),w=Math.max(2,Math.round(n/max*100));return '<div class="report-row"><div class="report-label"><span>'+esc(x[labelKey]||"অন্যান্য")+'</span><strong>'+bn(n)+'</strong></div><div class="report-track"><i style="width:'+w+'%"></i></div></div>';}).join("");}
async function startAdminPresence(){const beat=()=>fetch("/api/presence",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:"{}"}).catch(()=>{});beat();if(adminHeartbeat)clearInterval(adminHeartbeat);adminHeartbeat=setInterval(beat,30000);}

function setSignedIn(user){window.__currentUser=user||null;try{if(user)localStorage.setItem("drm-header-state",JSON.stringify({role:user.role,initial:(String(user.username||"U").trim()[0]||"U").toUpperCase(),avatar:(JSON.parse(localStorage.getItem("drm-header-state")||"null")||{}).avatar||""}));else localStorage.removeItem("drm-header-state");}catch(e){}setVisualEditor(user);const form=$("#headerLoginForm"),toggle=$("#profileMenuToggle"),logoutArea=$("#sidebarLogoutArea");if(form)form.hidden=!!user;if(toggle)toggle.hidden=!user;const mb=$("#messengerButton");if(mb)mb.hidden=!user;const nb=$("#notificationButton");if(nb)nb.hidden=!user;if(user)loadNotifications();const rb=$("#headerRoleBadge");if(rb){const labels={owner:"Owner",moderator:"Moderator",admin:"Admin",user:"Member"};if(user&&labels[user.role]){rb.hidden=false;rb.textContent=labels[user.role];rb.className="role-badge header-role-badge role-badge--"+(user.role==="user"?"member":user.role);}else rb.hidden=true;}if(!user){closeProfileDrawer();renderAccountProfile(null,null);msgPanelOpen(false);msgDockClose();}else loadAccountProfile(user);const pf=$("#posterFinderButton");if(pf)pf.hidden=!(user&&["owner","admin","moderator"].includes(user.role));const up=$("#uploadButton");if(up)up.hidden=!(user&&["owner","admin","moderator"].includes(user.role));if(logoutArea)logoutArea.hidden=!user;startAdminPresence();if(user&&!suspensionPoll)suspensionPoll=setInterval(checkAccountAccess,5000);else if(!user&&suspensionPoll){clearInterval(suspensionPoll);suspensionPoll=null;}if(user&&!inboxPoll){refreshInboxBadge();inboxPoll=setInterval(refreshInboxBadge,5000);}else if(!user&&inboxPoll){clearInterval(inboxPoll);inboxPoll=null;}}
let accountProfileData=null;
function renderAccountProfile(user,profile){accountProfileData={user,profile};const profileComplete=Boolean(String(profile?.full_name||"").trim());const profileLink=$("#profileDrawerView");if(profileLink){profileLink.href=profileComplete&&user?.username?"/"+encodeURIComponent(user.username):"/profile.html";profileLink.innerHTML=(profileComplete?"View Profile":"Setup Profile")+' <span aria-hidden="true">→</span>';}const initial=(String(profile?.full_name||user?.username||"U").trim()[0]||"U").toUpperCase(),avatar=profile?.avatar_url||"";const headerImg=$("#headerProfileAvatar"),headerInitial=$("#headerProfileInitial"),drawerImg=$("#drawerAvatarImage"),drawerInitial=$("#drawerAvatarInitial");if(headerImg){headerImg.hidden=!avatar;headerImg.src=avatar||"";}if(headerInitial){headerInitial.hidden=!!avatar;headerInitial.textContent=initial;}try{const _s=JSON.parse(localStorage.getItem("drm-header-state")||"null");if(_s&&user){_s.initial=initial;_s.avatar=avatar||"";localStorage.setItem("drm-header-state",JSON.stringify(_s));}}catch(e){}if(drawerImg){drawerImg.hidden=!avatar;drawerImg.src=avatar||"";}if(drawerInitial){drawerInitial.hidden=!!avatar;drawerInitial.textContent=initial;}$("#drawerFullName").textContent=profile?.full_name||"Profile not completed";$("#drawerUsername").textContent=user?.username?"@"+user.username:"";$("#drawerBio").textContent=profile?.bio||"Not added yet";$("#drawerDob").textContent=profile?.date_of_birth||"Not added";$("#drawerGender").textContent=({female:"Female",male:"Male",non_binary:"Non-binary",prefer_not_to_say:"Prefer not to say"})[profile?.gender]||"Not specified";$("#drawerLocation").textContent=profile?.location||"Not added";$("#drawerEmail").textContent=user?.email||"—";}
async function loadAccountProfile(user){try{const response=await fetch("/api/profile",{credentials:"same-origin",cache:"no-store"});if(!response.ok)throw new Error("Profile unavailable");const data=await response.json();renderAccountProfile(user,data.profile||{});}catch{renderAccountProfile(user,null);}}
let profileDrawerCloseTimer=null,profileDrawerReturnFocus=null;
const profileDrawerBreakpoint=window.matchMedia("(max-width: 760px)");
function profileDrawerFocusable(){
 const panel=$("#profileDrawer");if(!panel)return [];
 return [...panel.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
  .filter(el=>!el.closest("[hidden],[inert]")&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=="hidden");
}
function trapProfileDrawerTab(event){
 const panel=$("#profileDrawer"),items=profileDrawerFocusable();if(!panel)return;
 if(!items.length){event.preventDefault();panel.focus({preventScroll:true});return;}
 const first=items[0],last=items[items.length-1],active=document.activeElement;
 if(event.shiftKey&&(active===first||!panel.contains(active))){event.preventDefault();last.focus({preventScroll:true});}
 else if(!event.shiftKey&&(active===last||!panel.contains(active))){event.preventDefault();first.focus({preventScroll:true});}
}
function openProfileDrawer(open){
 const panel=$("#profileDrawer"),backdrop=$("#profileDrawerBackdrop"),toggle=$("#profileMenuToggle");
 if(!panel||!backdrop||!toggle)return;
 const state=Boolean(open),mobile=profileDrawerBreakpoint.matches;
 clearTimeout(profileDrawerCloseTimer);
 if(state){
  if(!panel.classList.contains("is-open"))profileDrawerReturnFocus=document.activeElement;
  backdrop.hidden=false;panel.inert=false;panel.setAttribute("aria-hidden","false");
  panel.setAttribute("aria-modal",String(mobile));document.body.classList.add("profile-drawer-open");
  toggle.setAttribute("aria-expanded","true");toggle.setAttribute("aria-label","প্রোফাইল মেনু বন্ধ করুন");
  /* Mirror openAccountMenu (sidebar): reset to the closed frame, force layout,
     then apply the open state synchronously — so the 700ms slide runs instead
     of snapping in. The old single requestAnimationFrame never let the closed
     frame commit, so the browser rendered the final state directly. */
  panel.classList.remove("is-open");
  backdrop.classList.remove("is-visible");
  void panel.offsetWidth;
  backdrop.classList.add("is-visible");panel.classList.add("is-open");
  $("#profileDrawerClose")?.focus({preventScroll:true});
 }else{
  if(!panel.classList.contains("is-open")&&backdrop.hidden)return;
  panel.classList.remove("is-open");panel.setAttribute("aria-hidden","true");
  panel.setAttribute("aria-modal","false");panel.inert=true;backdrop.classList.remove("is-visible");backdrop.classList.add("is-closing");
  document.body.classList.remove("profile-drawer-open");
  toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","প্রোফাইল মেনু খুলুন");
  const returnTarget=toggle.isConnected&&!toggle.hidden?toggle:profileDrawerReturnFocus;
  if(returnTarget?.isConnected)returnTarget.focus({preventScroll:true});
  profileDrawerReturnFocus=null;
  profileDrawerCloseTimer=setTimeout(()=>{
   if(!panel.classList.contains("is-open")){backdrop.hidden=true;backdrop.classList.remove("is-closing");}
   profileDrawerCloseTimer=null;
  },370);
 }
}
profileDrawerBreakpoint.addEventListener?.("change",()=>{
 const panel=$("#profileDrawer");
 if(panel?.classList.contains("is-open"))panel.setAttribute("aria-modal",String(profileDrawerBreakpoint.matches));
});
/* ================= SECTION: Profile drawer + account menu ================= */
function closeProfileDrawer(){openProfileDrawer(false);}
let accountMenuCloseTimer=null;
const accountMenuBreakpoint=window.matchMedia("(max-width: 760px)");accountMenuBreakpoint.addEventListener?.("change",()=>openAccountMenu(false));
function openAccountMenu(open){
 const sidebar=$("#ytSidebar"),backdrop=$("#sidebarBackdrop"),toggle=$("#menuToggle");if(!sidebar||!toggle)return;
 const mobile=window.matchMedia("(max-width: 760px)").matches,state=Boolean(open);
 clearTimeout(accountMenuCloseTimer);
 if(mobile&&window.DRMMotion){window.DRMMotion.drawer({sidebar,backdrop,toggle,open:state});return;}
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
 toggle.setAttribute("aria-label",state?"মেনু বন্ধ করুন":"মেনু খুলুন");
}
let suspensionPoll=null,suspensionClock=null,suspensionExpiry=0,suspensionStarted=0;
let inboxPoll=null;
let lastUnreadCount=null,suppressAutoOpen=false,msgDrafts={};async function refreshInboxBadge(){try{const d=await fetch("/api/messages/unread-count",{credentials:"same-origin"}).then(r=>r.json());const n=Number(d.unread||0);if(lastUnreadCount!==null&&n>lastUnreadCount&&!suppressAutoOpen){const dock=$("#dockWindow");if((!dock||dock.hidden)&&typeof msgDockOpen==="function"){try{const cd=await fetch("/api/messages/conversations",{credentials:"same-origin"}).then(r=>r.json());const list=cd.conversations||cd||[];const c=list.find(x=>x.unread>0);if(c)msgDockOpen(c.peer_id,c.peer_name,c.peer_avatar_url||"");}catch{}}}lastUnreadCount=n;const b=$("#inboxUnreadBadge");if(b){b.hidden=n<=0;b.textContent=n>99?"99+":String(n);}const mb=$("#messengerUnreadBadge");if(mb){mb.hidden=n<=0;mb.textContent=n>99?"99+":String(n);}}catch{}}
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
 if(restriction.type!=="suspend"||!restriction.expiresAt)return;
 suspensionExpiry=Number(restriction.expiresAt);suspensionStarted=Number(restriction.createdAt||Math.floor(Date.now()/1000));
 $("#suspensionRestoreAt").textContent=new Date(suspensionExpiry*1000).toLocaleString([], {dateStyle:"medium",timeStyle:"short"});
 const reason=String(restriction.reason||"").trim();
 $("#suspensionReasonWrap").hidden=!reason;$("#suspensionReason").textContent=reason;
 screen.hidden=false;document.body.classList.add("account-suspended");
 renderSuspensionClock();
 if(!suspensionClock)suspensionClock=setInterval(renderSuspensionClock,1000);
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
  if(data.restricted&&data.restriction?.type==="suspend"){showSuspensionScreen(data.restriction);return true;}
  if(!data.restricted&&$("#accountSuspensionScreen")&&!$("#accountSuspensionScreen").hidden){hideSuspensionScreen();const me=await fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json());setSignedIn(me.authenticated?me.user:null);return false;}
  return false;
 }catch{return false;}
}
$("#suspensionCheckButton")?.addEventListener("click",checkAccountAccess);
async function restoreAccount(){try{const access=await fetch("/api/auth/access-state",{credentials:"same-origin",cache:"no-store"}).then(r=>r.json());if(access.restricted&&access.restriction?.type==="suspend"){showSuspensionScreen(access.restriction);return;}const me=await fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json());setSignedIn(me.authenticated?me.user:null);}catch{setSignedIn(null);}}
/* ================= SECTION: Register + header login (auth) ================= */
async function requestRegistrationCode(){
 const button=$("#registerSendCode"),status=$("#registerStatus"),email=$("#registerEmail").value.trim(),username=$("#registerUsername").value.trim(),password=$("#registerPassword").value,repeatPassword=$("#registerPasswordRepeat").value;
 status.classList.remove("error");status.textContent="";$("#registerDeliveryHint").hidden=true;
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){status.textContent="সঠিক ইমেইল ঠিকানা দিন।";status.classList.add("error");return;}
 if(!/^[A-Za-z0-9_]{3,30}$/.test(username)){status.textContent="Username ৩–৩০ অক্ষরের হতে হবে; শুধু English letter, number ও underscore ব্যবহার করুন।";status.classList.add("error");return;}
 if(password.length<8||password.length>200){status.textContent="Password কমপক্ষে ৮ এবং সর্বোচ্চ ২০০ অক্ষরের হতে হবে।";status.classList.add("error");return;}
 if(password!==repeatPassword){status.textContent="Passwords do not match.";status.classList.add("error");return;}
 button.disabled=true;button.textContent="Sending…";
 try{let data,ownerSetup=false;const authState=await fetch("/api/auth/status",{credentials:"same-origin",cache:"no-store"}).then(r=>r.json()).catch(()=>null);if(authState?.configured===false){const ownerRes=await fetch("/api/auth/owner-otp",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({email})});const ownerData=await ownerRes.json().catch(()=>({}));if(ownerRes.ok){ownerSetup=true;data=ownerData;}}if(!ownerSetup){const res=await fetch("/api/auth/register-otp",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({email,username,password})});data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||"Verification code পাঠানো যায়নি।");}$("#registerForm").dataset.ownerSetup=ownerSetup?"true":"false";$("#registerForm .register-footnote").innerHTML=ownerSetup?"এই পরিবেশে প্রথম অ্যাকাউন্ট হিসেবে যাচাই শেষে Owner account তৈরি হবে।":"for <span class=\"su-footnote-link\" role=\"link\" tabindex=\"0\"><b>Admin Role</b></span> please contact our developer.";$("#registerOtpGroup").hidden=false;$("#registerVerify").hidden=false;$("#registerCode").required=true;status.textContent=data.message||(ownerSetup?"Owner verification code ইমেইলে পাঠানো হয়েছে।":"ইমেইলে verification code পাঠানো হয়েছে।");$("#registerDeliveryHint").hidden=false;$("#registerCode").focus();}
 catch(error){$("#registerDeliveryHint").hidden=true;status.textContent=error.message;status.classList.add("error");}
 finally{button.disabled=false;button.textContent="Resend code";}
}
async function submitRegistration(e){
 e.preventDefault();const button=$("#registerVerify"),status=$("#registerStatus"),email=$("#registerEmail").value.trim(),username=$("#registerUsername").value.trim(),password=$("#registerPassword").value,repeatPassword=$("#registerPasswordRepeat").value,code=$("#registerCode").value.trim();
 status.classList.remove("error");status.textContent="";
 if(!/^\d{6}$/.test(code)){status.textContent="ইমেইলে পাওয়া ৬ সংখ্যার কোড দিন।";status.classList.add("error");return;}
 if(password!==repeatPassword){status.textContent="Passwords do not match.";status.classList.add("error");return;}
 button.disabled=true;button.textContent="Verifying…";
 try{const ownerSetup=$("#registerForm").dataset.ownerSetup==="true",endpoint=ownerSetup?"/api/auth/setup":"/api/auth/register-verify",res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({email,username,password,code})}),data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||"অ্যাকাউন্ট তৈরি করা যায়নি।");const me=await fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json());if(!me.authenticated)throw new Error("অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু Login session শুরু হয়নি। Login করুন।");$("#registerDialog").close();$("#registerForm").reset();delete $("#registerForm").dataset.ownerSetup;$("#registerForm .register-footnote").innerHTML="for <span class=\"su-footnote-link\" role=\"link\" tabindex=\"0\"><b>Admin Role</b></span> please contact our developer.";$("#registerOtpGroup").hidden=true;$("#registerVerify").hidden=true;$("#registerCode").required=false;$("#registerSendCode").textContent="Send verification code";$("#headerLoginForm").reset();setSignedIn(me.user);$("#headerLoginStatus").textContent=ownerSetup?"Owner account created successfully.":"Account created successfully.";showProfileCompleteBar();}
 catch(error){status.textContent=error.message;status.classList.add("error");}
 finally{button.disabled=false;button.textContent="Verify & create account";}
}
async function submitHeaderLogin(e){
 e.preventDefault();
 const form=e.currentTarget,button=$("#headerLoginButton"),status=$("#headerLoginStatus"),email=$("#headerEmail").value.trim(),password=$("#headerPassword").value;
 let navigatingToSignup=false;
 status.classList.remove("error");status.textContent="";button.disabled=true;button.textContent="...";
 try{
  const res=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({email,password})});
  const data=await res.json().catch(()=>({}));
  if(!res.ok&&res.status===404&&data.code==="ACCOUNT_NOT_FOUND"){
   try{
    sessionStorage.removeItem("drm.signup.handoff.v1");
    sessionStorage.setItem("drm.signup.handoff.v1",JSON.stringify({email,password,createdAt:Date.now()}));
   }catch{throw new Error("Signup page-এ তথ্য নিরাপদে পাঠানো যায়নি। আবার চেষ্টা করুন।");}
   form.reset();navigatingToSignup=true;window.location.assign("/signup");return;
  }
  if(!res.ok)throw new Error(data.error||"লগইন করা যায়নি।");
  const me=await fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json());
  if(!me.authenticated)throw new Error("লগইন সেশন তৈরি হয়নি। আবার চেষ্টা করুন।");
  form.reset();setSignedIn(me.user);status.textContent="";
 }catch(err){status.textContent=err.message;status.classList.add("error");}
 finally{if(!navigatingToSignup){button.disabled=false;button.textContent=button.dataset.idleLabel||"Login/Join";}}
}
/* ---- Profile complete bar ---- */
function showProfileCompleteBar(){const bar=$("#profileCompleteBar"),backdrop=$("#profileBarBackdrop");if(!bar)return;if(backdrop)backdrop.hidden=false;bar.hidden=false;bar.classList.remove("is-hiding");requestAnimationFrame(()=>{backdrop?.classList.add("is-visible");bar.classList.add("is-visible");});}
function hideProfileCompleteBar(){const bar=$("#profileCompleteBar"),backdrop=$("#profileBarBackdrop");if(!bar||bar.hidden)return;bar.classList.remove("is-visible");bar.classList.add("is-hiding");backdrop?.classList.remove("is-visible");setTimeout(()=>{bar.hidden=true;bar.classList.remove("is-hiding");if(backdrop)backdrop.hidden=true;},260);}
/* ================= SECTION: Init + event listeners ================= */
/* ================= SECTION: Sidebar social icons ================= */
/* Sidebar social icons (2026-12-03): the same Patel-style icons as the signup
   dialog, in the sidebar "Follow Us" section. NO tooltips: hovering shows
   nothing. Facebook/Telegram open their link on click. Email copies the
   address to the clipboard and shows the premium copy toast. */
let drmCopyToast=null,drmCopyTimer=null;
function drmShowCopyToast(addr,anchorEl){
 if(!drmCopyToast){
  drmCopyToast=document.createElement("div");
  drmCopyToast.id="drmCopyToast";drmCopyToast.className="drm-copy-toast";
  drmCopyToast.setAttribute("role","status");drmCopyToast.setAttribute("aria-live","polite");
  drmCopyToast.innerHTML='<span class="drm-copy-check" aria-hidden="true">✓</span><span class="drm-copy-text"><span class="drm-copy-title">Email copied</span><span class="drm-copy-addr"></span></span>';
  document.body.appendChild(drmCopyToast);
 }
 const addrEl=drmCopyToast.querySelector(".drm-copy-addr");
 if(addrEl)addrEl.textContent=addr;
 drmCopyToast.hidden=false;
 /* Position: a little BELOW the element that was clicked (not top-centre).
    Centred on the icon, clamped inside the viewport; if there is no room
    below, show it just above the icon instead. */
 if(anchorEl){
  const r=anchorEl.getBoundingClientRect();
  const gap=10;
  const tw=drmCopyToast.offsetWidth,th=drmCopyToast.offsetHeight;
  let cx=r.left+r.width/2;
  cx=Math.max(tw/2+16,Math.min(cx,window.innerWidth-tw/2-16));
  let top=r.bottom+gap;
  if(top+th>window.innerHeight-16)top=r.top-th-gap;
  top=Math.max(16,top);
  drmCopyToast.style.left=Math.round(cx)+"px";
  drmCopyToast.style.top=Math.round(top)+"px";
 }else{
  drmCopyToast.style.left="50%";
  drmCopyToast.style.top="22px";
 }
 /* Restart the show animation + the auto-hide timer. */
 drmCopyToast.classList.remove("drm-show");
 void drmCopyToast.offsetWidth;
 drmCopyToast.classList.add("drm-show");
 clearTimeout(drmCopyTimer);
 drmCopyTimer=setTimeout(()=>{drmCopyToast.classList.remove("drm-show");},2600);
}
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
 if(ok)drmShowCopyToast(addr,icon);
}
function drmOpenSocial(icon){
 const href=icon.dataset.href||"";if(!href)return;
 window.open(href,"_blank","noopener");
}
function initSidebarSocial(){
 const wrap=document.querySelector("#ytSidebar");if(!wrap)return;
 wrap.addEventListener("click",e=>{
  const copyIcon=e.target?.closest?.(".drm-social-icon[data-copy]");
  if(copyIcon){drmCopyEmail(copyIcon);return;}
  const icon=e.target?.closest?.(".drm-social-icon[data-href]");
  if(icon)drmOpenSocial(icon);
 });
 wrap.addEventListener("keydown",e=>{
  if(!(e.key==="Enter"||e.key===" "))return;
  const copyIcon=e.target?.closest?.(".drm-social-icon[data-copy]");
  if(copyIcon){e.preventDefault();drmCopyEmail(copyIcon);return;}
  const icon=e.target?.closest?.(".drm-social-icon[data-href]");
  if(icon){e.preventDefault();drmOpenSocial(icon);}
 });
}

async function init(){
 $("#profileBarClose")?.addEventListener("click",hideProfileCompleteBar);
 $("#profileMenuToggle")?.addEventListener("click",()=>openProfileDrawer(!$("#profileDrawer")?.classList.contains("is-open")));
 $("#profileDrawerClose")?.addEventListener("click",closeProfileDrawer);
 $("#profileDrawerBackdrop")?.addEventListener("click",closeProfileDrawer);
 document.addEventListener("keydown",e=>{
 if(!$("#profileDrawer")?.classList.contains("is-open"))return;
 if(e.key==="Escape"){e.preventDefault();closeProfileDrawer();return;}
 if(e.key==="Tab"&&profileDrawerBreakpoint.matches)trapProfileDrawerTab(e);
});
 document.addEventListener("pointerdown",e=>{const panel=$("#profileDrawer"),toggle=$("#profileMenuToggle");if(panel?.classList.contains("is-open")&&!panel.contains(e.target)&&!toggle?.contains(e.target))closeProfileDrawer();},true);

 $("#headerLoginForm").addEventListener("submit",submitHeaderLogin);
 $("#registerClose")?.addEventListener("click",()=>drmDialogClose($("#registerDialog")));
 $("#registerDialog")?.addEventListener("click",e=>{if(e.target===$("#registerDialog"))drmDialogClose($("#registerDialog"));});
 $("#registerDialog")?.addEventListener("keydown",e=>{
  if(e.key!=="Backspace")return;
  const target=e.target;
  const editable=target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement||target?.isContentEditable;
  if(!editable)e.preventDefault();
 });
 $("#registerSendCode")?.addEventListener("click",requestRegistrationCode);
 $("#registerForm")?.addEventListener("submit",submitRegistration);
/* Dialog footnote "Admin Role" is a span (same as /signup): open Telegram on click / Enter / Space. */
document.addEventListener("click",e=>{if(e.target?.closest?.("#registerForm .su-footnote-link"))window.open("https://t.me/TF_Faridul","_blank","noopener");});
document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target?.closest?.("#registerForm .su-footnote-link")){e.preventDefault();window.open("https://t.me/TF_Faridul","_blank","noopener");}});
/* Dialog password eye toggles (same as /signup). */
document.querySelectorAll("#registerForm .su-password-toggle").forEach(function(btn){
 btn.addEventListener("click",function(){
  const input=document.querySelector("#"+btn.dataset.target);
  if(!input)return;
  const show=input.type==="password";
  input.type=show?"text":"password";
  const icon=btn.querySelector("i");
  if(icon)icon.className=show?"bx bxs-show":"bx bxs-hide";
  btn.setAttribute("aria-label",show?"Hide password":"Show password");
 });
});
 $("#menuToggle")?.addEventListener("click",()=>{const sidebar=$("#ytSidebar"),mobile=window.matchMedia("(max-width: 760px)").matches;openAccountMenu(mobile?!sidebar?.classList.contains("mobile-open"):!document.body.classList.contains("sidebar-open"));});
 initSidebarSocial();
 $("#sidebarLogoutButton")?.addEventListener("click",async()=>{
  const button=$("#sidebarLogoutButton"),status=$("#sidebarLogoutStatus");
  if(!button||button.disabled)return;
  button.disabled=true;button.classList.add("is-loading");status.textContent="";
  const label=button.querySelector("span");if(label)label.textContent="Logging out…";
  try{
   const response=await fetch("/api/auth/logout",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    credentials:"same-origin",
    cache:"no-store",
    body:JSON.stringify({})
   });
   const data=await response.json().catch(()=>({}));
   if(!response.ok||data.ok!==true)throw new Error(data.error||"Logout করা যায়নি। আবার চেষ্টা করুন।");
   const sessionCheck=await fetch("/api/auth/me",{method:"GET",credentials:"same-origin",cache:"no-store"});
   const sessionData=await sessionCheck.json().catch(()=>({}));
   if(!sessionCheck.ok||sessionData.authenticated!==false)throw new Error("Logout সম্পন্ন হয়েছে কি না যাচাই করা যায়নি। পেজ Refresh করে আবার চেষ্টা করুন।");
   $("#headerLoginForm")?.reset();
   setSignedIn(null);
   openAccountMenu(false);
   status.textContent="Logout সফল হয়েছে।";
  }catch(error){
   status.textContent=error.message||"Logout করা যায়নি। আবার চেষ্টা করুন।";
  }finally{
   button.disabled=false;button.classList.remove("is-loading");
   if(label)label.textContent="Logout";
  }
 });
 $("#sidebarBackdrop")?.addEventListener("click",()=>openAccountMenu(false));
 document.addEventListener("pointerdown",e=>{
  const sidebar=$("#ytSidebar"),toggle=$("#menuToggle");
  if(!sidebar||!toggle)return;
  const mobile=window.matchMedia("(max-width: 760px)").matches;
  const opened=mobile?sidebar.classList.contains("mobile-open"):document.body.classList.contains("sidebar-open");
  if(!opened||sidebar.contains(e.target)||toggle.contains(e.target))return;
  openAccountMenu(false);
 },true);
 $("#categoryTabs")?.addEventListener("click",e=>{const chip=e.target.closest("[data-category]");if(!chip)return;window.DRMCreateTabRipple?.(chip,e);if(chip.tagName==="A")return;if(chip.dataset.category==="__movies__"){setMoviesExpanded(!moviesExpanded);return;}setMoviesExpanded(false);$("#categoryFilter").value=chip.dataset.category;syncHomeFilterUrl();renderLimit=RENDER_BATCH;render();window.DRMCreateTabRipple?.($("#categoryTabs .category-chip.active")||chip,null);});
$("#moviesMore")?.addEventListener("click",()=>{moviesLimit+=RENDER_BATCH;renderMoviesPanel();});

if(location.hash==="#movies")setTimeout(()=>setMoviesExpanded(true),600);
 $("#searchSubmit")?.addEventListener("click",()=>$("#search").dispatchEvent(new Event("input",{bubbles:true})));
 document.addEventListener("keydown",e=>{if(e.key==="Escape")openAccountMenu(false);});
 document.querySelectorAll("#ytSidebar a").forEach(a=>a.addEventListener("click",()=>{document.querySelectorAll("#ytSidebar .side-link").forEach(x=>x.classList.toggle("active",x===a));openAccountMenu(false);const href=a.getAttribute("href")||"";if(href.startsWith("/"))return;const tab=href.slice(1);if(tab)sendTabView(tab);}));
function restoreHomeFilters(){
 const params=new URLSearchParams(location.search),cats=[...new Set(categories.map(c=>c.name).filter(Boolean))].sort();
 $("#categoryFilter").innerHTML='<option value="all">সব ক্যাটাগরি</option>'+cats.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join("");
 const requested=params.get("category")||"all";
 $("#categoryFilter").value=cats.includes(requested)?requested:"all";
 $("#search").value=params.get("q")||"";
}
function syncHomeFilterUrl(){
 const params=new URLSearchParams(location.search),category=$("#categoryFilter").value,query=$("#search").value.trim();
 if(category&&category!=="all")params.set("category",category);else params.delete("category");
 if(query)params.set("q",query);else params.delete("q");
 const next=location.pathname+(params.toString()?"?"+params.toString():"")+location.hash;
 history.replaceState(null,"",next);
}
restoreAccount();$("#moviesCards")?.addEventListener("click",e=>{const castBtn=e.target.closest(".card-cast");if(castBtn){e.stopPropagation();openCastWindow(castBtn.dataset.castId);return;}const ap=e.target.closest(".pending-approve");if(ap){e.stopPropagation();approvePending(ap.dataset.approveId,ap);return;}const card=e.target.closest(".video-card");if(!card)return;const video=[...videos,...pendingVideos].find(v=>v.id===card.dataset.id);if(video){if(video.approval_status==="pending"||video.demo)openMovieDetail(video);else play(video);}});$("#videoRows").addEventListener("click",e=>{const castBtn=e.target.closest(".card-cast");if(castBtn){e.stopPropagation();openCastWindow(castBtn.dataset.castId);return;}const card=e.target.closest(".video-card");if(!card)return;const video=videos.find(v=>v.id===card.dataset.id);if(video){if(video.demo)openMovieDetail(video);else play(video);}});$("#search").addEventListener("input",()=>{syncHomeFilterUrl();clearTimeout(searchRenderTimer);renderLimit=RENDER_BATCH;searchRenderTimer=setTimeout(render,140);});$("#categoryFilter").addEventListener("change",()=>{syncHomeFilterUrl();renderLimit=RENDER_BATCH;render();});$("#loadMoreVideos").addEventListener("click",()=>{renderLimit+=RENDER_BATCH;render(true);});
 document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>{if(b.dataset.close==="playerDialog")closePlayer();else if(b.dataset.close==="movieDetailDialog")closeMovieDetail();else document.getElementById(b.dataset.close)?.close();});
 $("#playerDialog").addEventListener("cancel",e=>{e.preventDefault();closePlayer();});
 $("#playerDialog").addEventListener("click",e=>{if(e.target===$("#playerDialog"))closePlayer();});
 $("#playerDialog").addEventListener("close",()=>{$("#playerFrame").innerHTML="";playerClosing=false;});
 $("#movieDetailDialog")?.addEventListener("cancel",e=>{e.preventDefault();closeMovieDetail();});
 $("#movieDetailDialog")?.addEventListener("click",e=>{if(e.target===$("#movieDetailDialog"))closeMovieDetail();});
 $("#movieDetailDialog")?.addEventListener("close",()=>{const b=$("#detailBody");if(b)b.innerHTML="";detailClosing=false;});
 bindDialogScroll($("#playerDialog"));bindDialogScroll($("#movieDetailDialog"));
 $("#detailBody")?.addEventListener("click",e=>{
  const dl=e.target.closest(".dl-btn");
  if(dl){const note=$("#dlNote");if(note){note.hidden=false;note.textContent="এটি একটি ডেমো — এই মুভির কোনো ডাউনলোড ফাইল যুক্ত করা হয়নি।";}return;}
  const rel=e.target.closest("[data-detail-id]");
  if(rel){const target=videos.find(x=>x.id===rel.dataset.detailId);if(target)openMovieDetail(target);}
 });
 let apiReady=false;
 try{const [vr,cr,sr,tr]=await Promise.all([fetch("/api/videos"),fetch("/api/categories"),fetch("/api/settings"),fetch("/api/tabs")]);if(vr.ok){videos=await vr.json();apiReady=true;}if(cr.ok)categories=await cr.json();if(sr.ok)settings=await sr.json();if(tr.ok){tabs=await tr.json();window.DRMTabs=tabs;}}
 catch(e){console.warn("DRM PREMIUM API is not available yet.",e);}
 if(!apiReady)videos=demoVideos;if(!categories.length)categories=[...new Set(videos.map(v=>v.category))].map(name=>({name}));
 await loadDemoMovies();
 if(demoMovieList.length){
  const seen=new Set(videos.map(x=>x.id));
  videos=[...demoMovieList.filter(m=>!seen.has(m.id)),...videos];
  if(!categories.some(c=>c.name==="Movies"))categories.push({name:"Movies"});
 }
 applySettings();restoreHomeFilters();visualConfig={};try{visualConfig=JSON.parse(settings.visual_editor_config||"{}");}catch{}applyVisualConfig();initVisualEditor();initSectionEditor();if(isHomePage())await fetchHomeSections();render();await loadPendingVideos();renderMoviesPanel();syncHomeFilterUrl();const deepId=new URLSearchParams(location.search).get("v");if(deepId){const target=videos.find(x=>x.id===deepId);if(target){if(target.demo)openMovieDetail(target);else play(target,false);}}
}

/* Builder document JSON remains draft-only; legacy visual style overrides are saved separately to public settings. */
let sbDoc=null,sbRevision=0,sbSelected=null,sbPageIndex=0,sbUndoStack=[],sbRedoStack=[],sbPreviewMode=false,sbDirty=false;
let sbLiveSelected=null,sbLiveHover=null,sbLiveFrame=null;
let sbLiveDraftDirty=false;
const SB_TYPES=["section","container","grid","column","text","heading","image","button","link","icon","card","list","divider","spacer","video","form","input","textarea","select","checkbox","navbar","footer","hero"];
const SB_LABELS={section:"Section",container:"Container",grid:"Grid",column:"Column",text:"Text",heading:"Heading",image:"Image",button:"Button",link:"Link",icon:"Icon",card:"Card",list:"List",divider:"Divider",spacer:"Spacer",video:"Video",form:"Form",input:"Input",textarea:"Textarea",select:"Select",checkbox:"Checkbox",navbar:"Navigation",footer:"Footer",hero:"Hero"};
function sbId(){return "n-"+crypto.randomUUID().replace(/-/g,"").slice(0,12);}
function sbPage(){if(!sbDoc?.pages?.length)return null;sbPageIndex=Math.max(0,Math.min(sbPageIndex,sbDoc.pages.length-1));return sbDoc.pages[sbPageIndex];}
function sbNodeList(nodes=sbPage()?.nodes){const out=[];for(const n of nodes||[]){out.push(n);if(Array.isArray(n.children))out.push(...sbNodeList(n.children));}return out;}
function sbFind(id,nodes=sbPage()?.nodes,parent=null){for(let i=0;i<(nodes||[]).length;i++){const n=nodes[i];if(n.id===id)return {node:n,nodes,index:i,parent};const found=sbFind(id,n.children||[],n);if(found)return found;}return null;}
function sbSnapshot(){return JSON.stringify(sbDoc);}
function sbMarkChange(){sbUndoStack.push(sbSnapshot());if(sbUndoStack.length>60)sbUndoStack.shift();sbRedoStack=[];sbDirty=true;$("#sbSaveState").textContent="Unsaved draft changes";sbRender();}
function sbNewNode(type){const props={};if(["text","heading","button","link","hero","navbar","footer","card"].includes(type))props.text=type==="heading"?"New heading":type==="button"?"Button label":"New "+(SB_LABELS[type]||type);if(type==="heading")props.level=2;if(type==="section"||type==="hero")props.background="#f1f4f7";if(type==="image")props.src="";return {id:sbId(),type,props,children:["section","container","grid","column","card","hero","navbar","footer"].includes(type)?[]:undefined};}
function sbSafeText(v){return String(v??"").slice(0,2000);}
function sbSelectLiveElement(el){
 if(!el||!el.isConnected)return;
 if(sbLiveSelected&&sbLiveSelected!==el){sbCaptureLiveDraft();sbLiveSelected.style.outline=sbLiveSelected.dataset.sbOriginalOutline||"";}
 sbLiveSelected=el;if(!el.dataset.sbOriginalOutline)el.dataset.sbOriginalOutline=el.style.outline||"";
 el.style.setProperty("outline","2px solid #e11d48","important");el.style.setProperty("outline-offset","2px","important");
 const cs=el.ownerDocument.defaultView.getComputedStyle(el),host=$("#sbInspectorBody");
 host.innerHTML='<p>Selected website element: <strong>'+esc(el.tagName.toLowerCase()+(el.id?"#"+el.id:""))+'</strong></p>'+(el.children.length===0?sbField("Text / label","liveText",(el.innerText||el.textContent||"").trim().slice(0,2000)):'<p class="sb-muted">Text editing is disabled for this container to preserve its child elements. Select a text element inside it.</p>')+sbField("Font size (px)","liveFontSize",parseFloat(cs.fontSize)||16,"number")+sbField("Text color","liveColor",rgbToHex(cs.color),"color")+sbField("Background","liveBackground",rgbToHex(cs.backgroundColor),"color")+'<div class="sb-inspector-actions"><button id="sbApplyLive" type="button">Apply preview</button><button id="sbSaveLive" type="button">Save website style</button></div><p class="sb-muted">Website navigation and actions are disabled in Builder mode.</p>';
 $("#sbSelectedType").textContent="Website · "+el.tagName.toLowerCase();
 const applyButton=host.querySelector("#sbApplyLive"),saveButton=host.querySelector("#sbSaveLive");
 if(applyButton)applyButton.onclick=()=>sbApplyLiveChanges(false);
 if(saveButton)saveButton.onclick=()=>sbApplyLiveChanges(true);
}
function rgbToHex(value){const m=String(value).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);return m?"#"+[m[1],m[2],m[3]].map(v=>Number(v).toString(16).padStart(2,"0")).join(""):"#ffffff";}
function sbAttachLivePreview(frame){
 const wrap=frame.parentElement;
 if(!wrap||!wrap.classList.contains("sb-live-preview-wrap")){$("#sbMessage").textContent="Builder preview overlay could not initialize.";return;}
 let overlay=wrap.querySelector(".sb-live-edit-overlay");
 if(!overlay){overlay=document.createElement("div");overlay.className="sb-live-edit-overlay";overlay.setAttribute("aria-label","Website element selection layer");wrap.appendChild(overlay);}
 sbLiveFrame=frame;frame.style.pointerEvents="none";
 const getElement=e=>{
  let doc;try{doc=frame.contentDocument;if(!doc||!doc.body)return null;}catch{return null;}
  const r=frame.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  if(x<0||y<0||x>r.width||y>r.height)return null;
  return doc.elementFromPoint(x,y)?.closest("body *")||null;
 };
 overlay.addEventListener("click",e=>{
  e.preventDefault();e.stopPropagation();
  const el=getElement(e);if(el)sbSelectLiveElement(el);
 },true);
 overlay.addEventListener("pointermove",e=>{
  const el=getElement(e);if(!el||el===sbLiveSelected)return;
  if(sbLiveHover&&sbLiveHover!==sbLiveSelected)sbLiveHover.style.outline=sbLiveHover.dataset.sbHoverOutline||"";
  sbLiveHover=el;if(!el.dataset.sbHoverOutline)el.dataset.sbHoverOutline=el.style.outline||"";
  el.style.setProperty("outline","1px dashed #e11d48","important");
 },true);
 overlay.addEventListener("pointerleave",()=>{
  if(sbLiveHover&&sbLiveHover!==sbLiveSelected)sbLiveHover.style.outline=sbLiveHover.dataset.sbHoverOutline||"";
  sbLiveHover=null;
 });
 overlay.addEventListener("wheel",e=>{
  let doc;try{doc=frame.contentDocument;}catch{return;}
  if(!doc)return;e.preventDefault();
  const scroller=doc.scrollingElement||doc.documentElement;
  scroller.scrollTop+=e.deltaY;scroller.scrollLeft+=e.deltaX;
 },{passive:false});
 const initializePreview=()=>{
  try{const doc=frame.contentDocument;if(!doc?.body)throw new Error("iframe document unavailable");sbApplySavedLiveDraft(doc);$("#sbMessage").textContent="Editing mode active · click any website element to select it.";}catch(err){$("#sbMessage").textContent="Preview access error: "+(err?.message||String(err));}
 };
 frame.addEventListener("load",initializePreview);
 initializePreview();
}
function sbApplySavedLiveDraft(doc){
 const edits=sbDoc?.visualEdits;if(!edits||typeof edits!=="object")return;
 for(const [selector,item] of Object.entries(edits)){let el;try{el=doc.querySelector(selector)}catch{}if(!el||!item||typeof item!=="object")continue;
  if(typeof item.text==="string"&&item.replaceText===true&&el.children.length===0)el.textContent=item.text;
  if(Number.isFinite(item.fontSize)&&item.fontSize>=8&&item.fontSize<=96)el.style.fontSize=item.fontSize+"px";
  if(/^#[0-9a-f]{6}$/i.test(item.color||""))el.style.color=item.color;
  if(/^#[0-9a-f]{6}$/i.test(item.background||""))el.style.backgroundColor=item.background;
 }
}
function sbCaptureLiveDraft(){
 const el=sbLiveSelected,host=$("#sbInspectorBody");if(!el||!sbDoc)return false;
 const get=k=>host.querySelector('[data-sb-prop="'+k+'"]')?.value;
 const text=get("liveText"),font=Number(get("liveFontSize")),color=get("liveColor"),background=get("liveBackground");
 const selector=visualSelector(el);
 const item={fontSize:Number.isFinite(font)?Math.max(8,Math.min(96,font)):16,color:/^#[0-9a-f]{6}$/i.test(color||"")?color:"#ffffff",background:/^#[0-9a-f]{6}$/i.test(background||"")?background:"#ffffff",replaceText:text!==undefined&&el.children.length===0};
 if(item.replaceText)item.text=String(text).slice(0,2000);
 sbDoc.visualEdits=sbDoc.visualEdits||{};sbDoc.visualEdits[selector]=item;
 if(item.replaceText)el.textContent=item.text;
 el.style.fontSize=item.fontSize+"px";el.style.color=item.color;el.style.backgroundColor=item.background;
 sbLiveDraftDirty=true;sbDirty=true;
 return true;
}
function sbApplyLiveChanges(save){
 const el=sbLiveSelected,host=$("#sbInspectorBody");
 if(!el||!el.isConnected){$("#sbMessage").textContent="আগে Preview থেকে একটি element নির্বাচন করো।";return;}
 const get=k=>host.querySelector('[data-sb-prop="'+k+'"]')?.value;
 const text=get("liveText"),fontRaw=get("liveFontSize"),font=Number(fontRaw),color=get("liveColor"),bg=get("liveBackground");
 if(fontRaw!==undefined&&(!Number.isFinite(font)||font<8||font>96)){$("#sbMessage").textContent="Font size 8 থেকে 96 px-এর মধ্যে দিতে হবে।";return;}
 if(color!==undefined&&!/^#[0-9a-f]{6}$/i.test(color)){$("#sbMessage").textContent="Text color সঠিক HEX color হতে হবে।";return;}
 if(bg!==undefined&&!/^#[0-9a-f]{6}$/i.test(bg)){$("#sbMessage").textContent="Background সঠিক HEX color হতে হবে।";return;}
 // Apply explicitly from the current inspector values; do not depend on input events.
 if(text!==undefined&&el.children.length===0){if(el.matches("input,textarea"))el.value=text;else el.textContent=text;}
 if(fontRaw!==undefined)el.style.setProperty("font-size",font+"px","important");
 if(color)el.style.setProperty("color",color,"important");
 if(bg)el.style.setProperty("background-color",bg,"important");
 if(!save){$("#sbMessage").textContent="Preview updated · পরিবর্তনটি Preview-তে প্রয়োগ হয়েছে, এখনো সংরক্ষিত হয়নি।";return;}
 if(!confirm("এই website style পরিবর্তন বর্তমান environment-এর public website-এ প্রয়োগ হবে। Continue?"))return;
 const selector=visualSelector(el);
 const item={selector,text:el.children.length===0?(el.innerText||el.textContent||"").slice(0,2000):"",replaceText:el.children.length===0,style:{fontSize:font,color,background:bg,shadow:{color:"#000000",x:0,y:0,blur:0}}};
 const config={...visualConfig,[selector]:item},encoded=JSON.stringify(config);
 if(Object.keys(config).length>100){$("#sbMessage").textContent="সর্বোচ্চ ১০০টি website style সংরক্ষণ করা যাবে।";return;}
 if(encoded.length>25000){$("#sbMessage").textContent="Style configuration 25 KB সীমা অতিক্রম করেছে।";return;}
 const applyButton=host.querySelector("#sbApplyLive"),saveButton=host.querySelector("#sbSaveLive");
 if(applyButton)applyButton.disabled=true;if(saveButton){saveButton.disabled=true;saveButton.textContent="Saving…";}
 $("#sbMessage").textContent="Cloudflare D1-এ style সংরক্ষণ হচ্ছে…";
 fetch("/api/builder/style",{method:"PUT",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({config})})
 .then(async response=>{
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(body.error||("HTTP "+response.status));
  if(body.ok!==true||body.saved!==true)throw new Error(body.error||"API save confirmation পাওয়া যায়নি।");
  if(JSON.stringify(body.config)!==encoded)throw new Error("D1-এ সংরক্ষিত configuration মিলেনি।");
  visualConfig=body.config;
  $("#sbMessage").textContent="সফল: Style Cloudflare D1-এ সংরক্ষিত ও যাচাই হয়েছে; public website-এ এটি পরবর্তী page load-এ প্রয়োগ হবে।";
 })
 .catch(error=>{$("#sbMessage").textContent="Save failed: "+(error?.message||String(error));})
 .finally(()=>{if(applyButton)applyButton.disabled=false;if(saveButton){saveButton.disabled=false;saveButton.textContent="Save website style";}});
}
function sbLayerHTML(n,depth){return '<button class="sb-layer '+(n.id===sbSelected?'active':'')+'" data-sb-select="'+esc(n.id)+'" style="--depth:'+Math.min(depth,8)+'" type="button"><span>▧</span>'+esc(SB_LABELS[n.type]||n.type)+' <small>'+esc(n.id.slice(-5))+'</small></button>'+(n.children||[]).map(c=>sbLayerHTML(c,depth+1)).join("");}
function sbCanvasHTML(n){const p=n.props||{},txt=esc(p.text||SB_LABELS[n.type]||"");let inner="";if(n.type==="image")inner=p.src?'<img src="'+esc(p.src)+'" alt="'+esc(p.alt||"")+'">':'<div class="sb-image-placeholder">Image · add URL in settings</div>';else if(n.type==="divider")inner="<hr>";else if(n.type==="spacer")inner='<div style="height:'+(Number(p.height)||24)+'px"></div>';else inner=txt?'<span>'+txt+'</span>':"";const children=(n.children||[]).map(sbCanvasHTML).join("");return '<div class="sb-node sb-node-'+esc(n.type)+'" data-sb-node="'+esc(n.id)+'" style="'+(p.background?'background:'+esc(p.background)+';':'')+(p.color?'color:'+esc(p.color)+';':'')+(p.padding?'padding:'+Number(p.padding)+'px;':'')+'">'+(inner||'<span class="sb-node-kind">'+esc(SB_LABELS[n.type])+'</span>')+children+'</div>';}
function sbField(label,key,value,type="text"){return '<label class="sb-field">'+label+'<input data-sb-prop="'+key+'" type="'+type+'" value="'+esc(value??"")+'"></label>';}
function sbRenderInspector(){const host=$("#sbInspectorBody"),found=sbSelected?sbFind(sbSelected):null;if(!found){host.innerHTML='<p>Canvas বা Layers থেকে কোনো element নির্বাচন করুন।</p>';return;}const n=found.node,p=n.props||{};let h=sbField("Text / label","text",p.text||"");if(n.type==="image")h+=sbField("Image URL","src",p.src||"")+sbField("Alt text","alt",p.alt||"");h+=sbField("Background color","background",p.background||"#ffffff","color")+sbField("Text color","color",p.color||"#202833","color")+sbField("Padding (px)","padding",p.padding??16,"number");if(["heading","text"].includes(n.type))h+=sbField("Font size (px)","fontSize",p.fontSize??24,"number");if(n.type==="spacer")h+=sbField("Height (px)","height",p.height??24,"number");h+='<div class="sb-inspector-actions"><button id="sbAddChild" type="button">＋ Add inside</button><button id="sbMoveUp" type="button">↑ Move</button><button id="sbMoveDown" type="button">↓ Move</button><button id="sbDelete" class="danger" type="button">Delete</button></div><p class="sb-muted">Element ID: '+esc(n.id)+'</p>';host.innerHTML=h;}
function sbInsert(type,parentId=null){
 const target=parentId?sbFind(parentId)?.node:null;
 const canContain=["section","container","grid","column","card","hero","navbar","footer"];
 if(parentId&&(!target||!canContain.includes(target.type))){$("#sbMessage").textContent="এই element-এর ভেতরে নতুন element যোগ করা যাবে না।";return;}
 sbMarkChange();const node=sbNewNode(type);const list=target?(target.children||(target.children=[])):sbPage().nodes;list.push(node);sbSelected=node.id;sbRender();
}
function sbAddPicker(parentId=null){const choice=prompt("Add component: "+SB_TYPES.join(", "),"text");if(!choice)return;if(!SB_TYPES.includes(choice.trim())){alert("Unsupported component type.");return;}sbInsert(choice.trim(),parentId);}
function sbBindEvents(){
 const canvas=$("#sbCanvas"),layers=$("#sbLayers");
 canvas.onclick=e=>{const n=e.target.closest("[data-sb-node]");if(n){sbSelected=n.dataset.sbNode;sbRender();}};
 layers.onclick=e=>{const b=e.target.closest("[data-sb-select]");if(b){sbSelected=b.dataset.sbSelect;sbRender();}};
 canvas.ondragstart=e=>{const n=e.target.closest("[data-sb-node]");if(n)e.dataTransfer.setData("text/plain",n.dataset.sbNode);};
 canvas.ondragover=e=>{if(e.target.closest("[data-sb-node]"))e.preventDefault();};
 canvas.ondrop=e=>{
  const target=e.target.closest("[data-sb-node]"),id=e.dataTransfer.getData("text/plain");if(!target||!id||id===target.dataset.sbNode)return;e.preventDefault();
  const from=sbFind(id),to=sbFind(target.dataset.sbNode),canContain=["section","container","grid","column","card","hero","navbar","footer"];
  if(!from||!to||!canContain.includes(to.node.type))return;
  const descendants=node=>[...(node.children||[]),...(node.children||[]).flatMap(descendants)];
  if(descendants(from.node).some(n=>n.id===to.node.id)){ $("#sbMessage").textContent="নিজের child-এর ভেতরে element সরানো যাবে না।";return; }
  sbMarkChange();const source=sbFind(id),destination=sbFind(target.dataset.sbNode);if(!source||!destination)return;
  const [moved]=source.nodes.splice(source.index,1);(destination.node.children||(destination.node.children=[])).push(moved);sbSelected=id;sbRender();
 };
}
function sbRender(){
 if(!sbDoc)return;const page=sbPage();if(!page)return;if(sbSelected&&!sbFind(sbSelected))sbSelected=null;
 $("#sbPage").innerHTML=sbDoc.pages.map((p,i)=>'<option value="'+i+'">'+esc(p.title||p.slug)+'</option>').join("");$("#sbPage").value=String(sbPageIndex);
 $("#sbLayers").innerHTML=(page.nodes||[]).map(n=>sbLayerHTML(n,0)).join("")||'<p class="sb-muted">No elements yet.</p>';
 const canvas=$("#sbCanvas");let preview=canvas.querySelector(".sb-live-preview");
 if(!preview){canvas.innerHTML='<div class="sb-live-preview-head"><strong>বর্তমান DRM PREMIUM ওয়েবসাইট</strong><span>Live reference preview · read-only</span></div><div class="sb-live-preview-wrap"><iframe class="sb-live-preview" title="বর্তমান DRM PREMIUM ওয়েবসাইটের প্রিভিউ" src="/?builderPreview=1#home" loading="eager"></iframe></div><div class="sb-draft-area"><div class="sb-draft-area-head"><strong>Builder Draft Elements</strong><span>এখানে নতুন draft elements তৈরি ও সাজানো যাবে</span></div><div id="sbDraftNodes"></div></div>';}
 preview=canvas.querySelector(".sb-live-preview");if(preview&&!preview.dataset.sbBound){preview.dataset.sbBound="1";sbAttachLivePreview(preview);preview.dataset.sbBound="1";}if(preview){try{if(preview.contentDocument?.body)sbApplySavedLiveDraft(preview.contentDocument);}catch{}}
 $("#sbDraftNodes").innerHTML=(page.nodes||[]).map(n=>sbCanvasHTML(n)).join("")||'<div class="sb-empty">Draft এখনো খালি। বাম পাশের ＋ Section বা ＋ Element দিয়ে শুরু করুন।</div>';
 $("#sbSelectedType").textContent=sbSelected?(SB_LABELS[sbFind(sbSelected)?.node?.type]||"Selected"):"Nothing selected";
 canvas.querySelectorAll("[data-sb-node]").forEach(el=>{el.classList.toggle("sb-selected",el.dataset.sbNode===sbSelected);el.draggable=true;});sbRenderInspector();
}
async function openSiteBuilder(){const me=await fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json()).catch(()=>({}));if(!me.authenticated||me.user?.role!=="owner"){alert("শুধু Owner Website Builder ব্যবহার করতে পারবেন।");return;}$("#siteBuilder").hidden=false;document.body.classList.add("sb-open");if(window.DRMAnim)window.DRMAnim.popOpen($("#siteBuilder"));$("#sbSaveState").textContent="Loading draft…";try{const r=await fetch("/api/builder/state",{credentials:"same-origin"}),d=await r.json();if(!r.ok)throw new Error(d.error||"Builder load failed");sbDoc=d.document;sbRevision=d.revision||0;sbSelected=null;sbUndoStack=[];sbRedoStack=[];sbDirty=false;$("#sbSaveState").textContent="Draft revision "+sbRevision;$("#sbMessage").textContent="Builder document edits remain unpublished drafts. “Save website style” separately updates the public styling in this environment.";sbBindEvents();sbRender();}catch(e){$("#sbMessage").textContent=e.message;}}
async function sbSaveDraft(){
 if(!sbDoc){$("#sbMessage").textContent="Draft এখনও load হয়নি। Builder বন্ধ করে আবার খোলো।";return;}
 const b=$("#sbSave");if(b.disabled)return;
 if(sbLiveSelected)sbCaptureLiveDraft();
 b.disabled=true;b.textContent="Saving…";$("#sbSaveState").textContent="Saving…";$("#sbMessage").textContent="Draft ও নির্বাচিত website changes সংরক্ষণ হচ্ছে…";
 try{
  const r=await fetch("/api/builder/draft",{method:"PUT",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({baseRevision:sbRevision,document:sbDoc})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||("Save failed (HTTP "+r.status+")"));
  if(!Number.isInteger(d.revision))throw new Error("Server response-এ revision পাওয়া যায়নি।");
  sbRevision=d.revision;sbDirty=false;sbLiveDraftDirty=false;
  $("#sbSaveState").textContent="Saved · revision "+sbRevision;
  $("#sbMessage").textContent="Draft এবং website-এর নির্বাচিত পরিবর্তন সংরক্ষিত হয়েছে। এগুলো এখনো public website-এ প্রকাশিত হয়নি।";
 }catch(e){
  $("#sbSaveState").textContent="Save failed";$("#sbMessage").textContent="সংরক্ষণ ব্যর্থ: "+e.message;
 }finally{b.disabled=false;b.textContent="Save Draft";}
}
function initSiteBuilder(){const $id=id=>document.getElementById(id);$id("sbExit").onclick=()=>{document.body.classList.remove("sb-open");const sb=$id("siteBuilder");if(window.DRMAnim&&sb&&!sb.hidden)window.DRMAnim.popClose(sb,()=>{sb.hidden=true;});else sb.hidden=true;};$id("sbSave").onclick=sbSaveDraft;$id("sbAddSection").onclick=()=>sbInsert("section");$id("sbAddElement").onclick=()=>sbAddPicker();$id("sbAddPage").onclick=()=>{const title=prompt("Page title?","New page");if(!title)return;const baseSlug=title.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");const slug="/"+(baseSlug||("page-"+Date.now()));if(sbDoc.pages.some(p=>p.slug===slug)){alert("এই URL আগে থেকেই আছে।");return;}sbMarkChange();sbDoc.pages.push({id:sbId(),slug,title:title.slice(0,120),nodes:[]});sbPageIndex=sbDoc.pages.length-1;sbSelected=null;sbRender();};$id("sbPage").onchange=e=>{sbPageIndex=Number(e.target.value)||0;sbSelected=null;sbRender();};$id("sbPreview").onclick=()=>{sbPreviewMode=!sbPreviewMode;$id("sbCanvas").classList.toggle("tablet",sbPreviewMode);$id("sbViewportLabel").textContent=sbPreviewMode?"Tablet":"Desktop";};$id("sbHistory").onclick=async()=>{const d=$id("sbHistoryDialog");$id("sbHistoryList").textContent="Loading…";d.showModal();try{const r=await fetch("/api/builder/history",{credentials:"same-origin"}),x=await r.json();$id("sbHistoryList").innerHTML=(x.revisions||[]).map(v=>'<div class="sb-history-row">Revision '+v.revision+' · '+esc(v.summary||"Draft")+' · '+new Date(v.created_at*1000).toLocaleString()+'</div>').join("")||"No history yet";}catch(e){$id("sbHistoryList").textContent=e.message;}};$id("sbUndo").onclick=()=>{if(!sbUndoStack.length)return;sbRedoStack.push(sbSnapshot());sbDoc=JSON.parse(sbUndoStack.pop());sbDirty=true;sbRender();};$id("sbRedo").onclick=()=>{if(!sbRedoStack.length)return;sbUndoStack.push(sbSnapshot());sbDoc=JSON.parse(sbRedoStack.pop());sbDirty=true;sbRender();};$id("sbInspectorBody").addEventListener("click",e=>{if(e.target.id==="sbApplyLive")sbApplyLiveChanges(false);if(e.target.id==="sbSaveLive")sbApplyLiveChanges(true);});$id("sbInspectorBody").addEventListener("input",e=>{if(e.target.dataset.sbProp?.startsWith("live")){const el=sbLiveSelected;if(!el)return;const key=e.target.dataset.sbProp,v=e.target.value;if(key==="liveFontSize"&&Number(v)>=8&&Number(v)<=96)el.style.fontSize=Number(v)+"px";if(key==="liveColor"&&/^#[0-9a-f]{6}$/i.test(v))el.style.color=v;if(key==="liveBackground"&&/^#[0-9a-f]{6}$/i.test(v))el.style.backgroundColor=v;if(key==="liveText"&&el.children.length===0)el.textContent=v;return;}});$id("sbInspectorBody").addEventListener("change",e=>{if(e.target.dataset.sbProp?.startsWith("live"))return;const key=e.target.dataset.sbProp;if(!key||!sbSelected)return;const found=sbFind(sbSelected);if(!found)return;sbMarkChange();let v=e.target.type==="number"?Number(e.target.value):e.target.value;if(["padding","fontSize","height"].includes(key))v=Math.max(0,Math.min(1200,v));found.node.props=found.node.props||{};found.node.props[key]=v;sbRender();});$id("sbInspectorBody").addEventListener("click",e=>{const id=e.target.id;if(id==="sbAddChild")sbAddPicker(sbSelected);if(id==="sbDelete"&&sbSelected){const f=sbFind(sbSelected);if(f){sbMarkChange();f.nodes.splice(f.index,1);sbSelected=null;sbRender();}}if((id==="sbMoveUp"||id==="sbMoveDown")&&sbSelected){const f=sbFind(sbSelected);if(f){const next=f.index+(id==="sbMoveUp"?-1:1);if(next>=0&&next<f.nodes.length){sbMarkChange();[f.nodes[f.index],f.nodes[next]]=[f.nodes[next],f.nodes[f.index]];sbRender();}}}});$id("sbCanvas").addEventListener("dblclick",e=>{const n=e.target.closest("[data-sb-node]");if(n){sbSelected=n.dataset.sbNode;const f=sbFind(sbSelected);if(f&&f.node.props.text!==undefined){const v=prompt("Edit text",f.node.props.text);if(v!==null){sbMarkChange();f.node.props.text=sbSafeText(v);sbRender();}}}});}

initSiteBuilder();
init();

/* Keep dock design applied: folder scripts re-render tabs/panel. */
let auroraApplying=false;
const auroraObserver=new MutationObserver(()=>{
 if(auroraApplying||!document.body.classList.contains("movies-open"))return;
 auroraApplying=true;requestAnimationFrame(()=>{applyAuroraDock();auroraApplying=false;});
});
const auroraRoot=document.querySelector("#dumcHomeCategories");
if(auroraRoot)auroraObserver.observe(auroraRoot,{childList:true,subtree:true,attributes:true,attributeFilter:["class","hidden"]});
setInterval(()=>{if(document.body.classList.contains("movies-open"))applyAuroraDock();},400);
document.addEventListener("click",e=>{if(e.target.closest?.(".dufn-tab"))[60,250,600,1200].forEach(t=>setTimeout(applyAuroraDock,t));});

/* ===== Messenger (Facebook dark-mode style, 2026-12-12) ===== */
let msgPanelTimer=null,msgDockTimer=null,msgDockPeer=null,msgDockName="",msgDockAvatar="",msgDockLastKey="",msgPanelCache=[];
let msgReplyTo=null,msgRowMenuPeer=null,msgDockMenuMsg=null,msgReactMsg=null,msgDockById={};
const msgEsc=s=>String(s??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function msgApi(path,opts={}){const r=await fetch("/api/"+path,{...opts,headers:{"Content-Type":"application/json",...(opts.headers||{})},credentials:"same-origin"});let d={};try{d=await r.json()}catch{}if(!r.ok)throw new Error(d.error||("Request failed ("+r.status+")"));return d}
function msgTimeAgo(ts){const s=Math.max(0,Math.floor(Date.now()/1000)-Number(ts||0));if(s<60)return "just now";if(s<3600)return Math.floor(s/60)+"m";if(s<86400)return Math.floor(s/3600)+"h";if(s<604800)return Math.floor(s/86400)+"d";return new Date(Number(ts)*1000).toLocaleDateString()}
function msgFullTime(ts){return new Date(Number(ts)*1000).toLocaleString([],{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"})}
function msgDockTime(ts){const d=new Date(Number(ts)*1000),now=new Date();const sameDay=d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth()&&d.getDate()===now.getDate();return sameDay?d.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):msgFullTime(ts);}
function msgAvatar(url,initial,cls){return '<span class="'+cls+'">'+msgEsc(initial)+(url?'<img src="'+msgEsc(url)+'" alt="" loading="lazy" onerror="this.remove()">':"")+'</span>';}
function msgPanelOpen(open){const p=$("#messengerPanel");if(!p)return;const will=open!==undefined?open:p.hidden;if(will){const np=$("#notificationPanel");if(np)np.hidden=true;$("#notificationButton")?.classList.remove("open");}p.hidden=!will;$("#messengerButton")?.classList.toggle("active",will);if(will){loadMsgPanel();if(!msgPanelTimer)msgPanelTimer=setInterval(loadMsgPanel,10000);}else{if(msgPanelTimer){clearInterval(msgPanelTimer);msgPanelTimer=null;}}}
async function loadMsgPanel(){try{const d=await msgApi("messages/conversations");msgPanelCache=d.conversations||[];renderMsgPanel();}catch(e){const el=$("#msgPanelList");if(el)el.innerHTML='<div class="msg-panel-state">'+msgEsc(e.message)+'</div>';}}
function verifiedBadge(role){return ["admin","moderator","owner"].includes(role)?'<img class="verified-badge" src="/public/icons/verified-blue.svg?v=2" alt="Verified" title="Verified" style="width:16px;height:16px;vertical-align:-3px;margin-left:4px">':"";}
function renderMsgPanel(){const el=$("#msgPanelList");if(!el)return;const q=(($("#msgPanelSearch")||{}).value||"").trim().toLowerCase();if(!msgPanelCache.length){el.innerHTML='<div class="msg-panel-state">No messages yet. Find someone online on <a href="/live-users">Live Users</a> and tap Send Message.</div>';return;}const list=msgPanelCache.filter(c=>!q||(c.peer_name||"").toLowerCase().includes(q));if(!list.length){el.innerHTML='<div class="msg-panel-state">No chats match &ldquo;'+msgEsc(q)+'&rdquo;.</div>';return;}const me=window.__currentUser&&window.__currentUser.id;el.innerHTML=list.map(c=>{const name=msgEsc(c.peer_name);return '<div class="msg-panel-row'+(c.unread?" unread":"")+'" role="button" tabindex="0" data-peer="'+msgEsc(c.peer_id)+'" data-name="'+name+'" data-avatar="'+msgEsc(c.peer_avatar_url||"")+'">'+msgAvatar(c.peer_avatar_url,name.charAt(0).toUpperCase(),"msg-panel-avatar")+'<span class="msg-panel-copy"><span class="msg-panel-name">'+name+verifiedBadge(c.peer_role)+'</span><span class="msg-panel-preview">'+msgEsc(c.last_sender_id===me?"You: ":"")+(window.DRMEmoji?DRMEmoji.renderText(c.last_body):msgEsc(c.last_body))+' &middot; '+msgTimeAgo(c.last_at)+'</span></span>'+(c.unread?'<i class="msg-panel-dot" aria-label="Unread"></i>':"")+'<button type="button" class="msg-panel-rowmenu" aria-label="More options"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg></button></div>';}).join("");}
function msgRowMenuClose(){const m=$("#msgRowMenu");if(m)m.hidden=true;const d=$("#msgDockHeadMenu");if(d)d.hidden=true;msgRowMenuPeer=null;}
function msgRowMenuOpen(peer,btn){const m=$("#msgRowMenu");if(!m)return;msgRowMenuPeer=peer;const c=msgPanelCache.find(x=>x.peer_id===peer)||{};const set=(act,label)=>{const b=m.querySelector('[data-rowact="'+act+'"] span');if(b)b.textContent=label;};set("unread",c.unread?"Mark as read":"Mark as unread");set("mute",c.muted?"Unmute notifications":"Mute notifications");set("block",c.blocked?"Unblock":"Block");set("archive",c.archived?"Unarchive chat":"Archive chat");const r=btn.getBoundingClientRect();m.hidden=false;const w=m.offsetWidth,h=m.offsetHeight;m.style.left=Math.max(8,Math.min(r.right-w,window.innerWidth-w-8))+"px";m.style.top=Math.max(8,Math.min(r.bottom+6,window.innerHeight-h-8))+"px";}
function msgConfirm(title,text,okLabel){return new Promise(res=>{const m=$("#msgConfirm");if(!m)return res(false);$("#msgConfirmTitle").textContent=title;$("#msgConfirmText").textContent=text;$("#msgConfirmOk").textContent=okLabel||"Confirm";m.hidden=false;const done=v=>{m.hidden=true;$("#msgConfirmOk").onclick=null;$("#msgConfirmCancel").onclick=null;m.onclick=null;res(v);};$("#msgConfirmOk").onclick=()=>done(true);$("#msgConfirmCancel").onclick=()=>done(false);m.onclick=e=>{if(e.target===m)done(false);};});}
function msgToast(text){let n=$("#msgToast");if(!n){n=document.createElement("div");n.id="msgToast";n.className="msg-dock-notice";n.style.cssText="position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:320";document.body.appendChild(n);}n.textContent=text;n.hidden=false;clearTimeout(msgNoticeTimer);msgNoticeTimer=setTimeout(()=>{n.hidden=true;},2600);}
function msgDockOpen(peerId,name,avatar){const _box=$("#dockInput");if(msgDockPeer&&_box)msgDrafts[msgDockPeer]=_box.value;msgDockPeer=peerId;if(_box)_box.value=msgDrafts[peerId]||"";msgDockName=name;msgDockAvatar=avatar||"";msgDockLastKey="";msgReplyTo=null;const chip=$("#dockReplyChip");if(chip)chip.hidden=true;const _c=msgPanelCache.find(x=>x.peer_id===peerId);$("#dockName").innerHTML=msgEsc(name)+verifiedBadge(_c?_c.peer_role:"");$("#dockAvatar").dataset.tip=name;$("#dockAvatar").innerHTML=msgEsc(name.charAt(0).toUpperCase())+(avatar?'<img src="'+msgEsc(avatar)+'" alt="" onerror="this.remove()">':"");const head=$("#dockHead");if(head)head.hidden=true;if(msgHeadTimer){clearInterval(msgHeadTimer);msgHeadTimer=null;}const w=$("#dockWindow");w.hidden=false;msgPanelOpen(false);loadMsgDock();if(!msgDockTimer)msgDockTimer=setInterval(loadMsgDock,5000);$("#dockInput")?.focus();}
async function loadMsgDock(){if(!msgDockPeer)return;try{const d=await msgApi("messages/thread?with="+encodeURIComponent(msgDockPeer));renderMsgDock(d.messages||[]);}catch{}}
function msgHctl(kind,mid){const tips={react:"React with an emoji",reply:"Reply to this message",more:"More actions"};const svgs={react:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9.5h.01M15 9.5h.01"/></svg>',reply:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 17l-5-5 5-5"/><path d="M4 12h9a7 7 0 0 1 7 7v1"/></svg>',more:'<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>'};return '<button type="button" class="msg-dock-hctl" style="background:#3A3B3C!important;border-radius:50%!important" data-hctl="'+kind+'" data-mid="'+msgEsc(mid)+'" data-tip="'+tips[kind]+'" data-tip-pos="above" aria-label="'+tips[kind]+'">'+svgs[kind]+'</button>';}
let msgDockMsgs=[];function renderMsgDock(msgs){msgDockMsgs=msgs;const key=JSON.stringify(msgs);if(key===msgDockLastKey)return;msgDockLastKey=key;const body=$("#dockBody");const me=window.__currentUser&&window.__currentUser.id;msgDockById={};for(const m of msgs)msgDockById[m.id]=m;if(!msgs.length){body.innerHTML='<div class="msg-panel-state">No messages yet — say hello.</div>';return;}let html="";msgs.forEach((m,i)=>{const mine=m.sender_id===me;const prev=msgs[i-1],next=msgs[i+1];const showTime=i===0||Number(m.created_at)-Number(prev.created_at)>1800;if(showTime){html+='<div class="msg-dock-time">'+msgEsc(msgDockTime(m.created_at))+'</div>';}const prevSame=!!prev&&prev.sender_id===m.sender_id&&!showTime;const nextSame=!!next&&next.sender_id===m.sender_id&&Number(next.created_at)-Number(m.created_at)<=1800;const gpos=!prevSame&&!nextSame?"g-single":!prevSame?"g-first":!nextSame?"g-last":"g-mid";const groupFirst=!prevSame&&!showTime&&i>0;const showAv=!mine&&!nextSame;const EM=window.DRMEmoji;const quote=m.reply?'<div class="msg-dock-quote"><strong>'+msgEsc(m.reply.sender_name)+'</strong><span>'+(EM?EM.renderText(m.reply.body):msgEsc(m.reply.body))+'</span></div>':"";const reacts=(m.reactions||[]).length?'<div class="msg-reacts">'+m.reactions.map(r=>'<span class="msg-react-chip'+(r.mine?" mine":"")+'" data-react-chip="'+msgEsc(m.id)+'" data-emoji="'+msgEsc(r.emoji)+'">'+(EM?EM.inlineImg(r.emoji):msgEsc(r.emoji))+' '+r.count+'</span>').join("")+'</div>':"";const eo=EM?EM.emojiOnly(m.body):{only:false,count:0};const big=eo.only&&eo.count<=3;const ctl=mine?msgHctl("more",m.id)+msgHctl("reply",m.id)+msgHctl("react",m.id):msgHctl("react",m.id)+msgHctl("reply",m.id)+msgHctl("more",m.id);html+='<div class="msg-dock-row '+(mine?"mine":"theirs")+(groupFirst?" group-first":"")+'" data-mid="'+msgEsc(m.id)+'">'+(mine?"":(showAv?msgAvatar(msgDockAvatar,msgDockName.charAt(0).toUpperCase(),"msg-dock-mini-avatar"):'<span class="msg-dock-mini-avatar" style="visibility:hidden" aria-hidden="true"></span>'))+(mine?'<span class="msg-dock-hoverctl">'+ctl+'</span>':"")+'<div class="msg-dock-bubblewrap">'+quote+'<div class="msg-dock-bubble '+gpos+(big?" msg-emoji-big":"")+'" data-fulltime="'+msgEsc(msgFullTime(m.created_at))+'">'+(EM?EM.renderText(m.body):msgEsc(m.body))+'</div>'+reacts+'</div>'+(mine?"":'<span class="msg-dock-hoverctl">'+ctl+'</span>')+'</div>';});const last=msgs[msgs.length-1];if(last&&last.sender_id===me&&last.read_at){html+='<span class="msg-dock-seen" title="Seen">'+(msgDockAvatar?'<img src="'+msgEsc(msgDockAvatar)+'" alt="">':msgEsc(msgDockName.charAt(0).toUpperCase()))+'</span>';}else if(last&&last.sender_id===me&&Date.now()/1000-Number(last.created_at)<86400){const t=msgTimeAgo(last.created_at);html+='<span class="msg-dock-status">'+(t==="just now"?"Sent just now":"Sent "+t+" ago")+'</span>';}body.innerHTML=html;body.scrollTop=body.scrollHeight;}
function msgReplySet(m){msgReplyTo=m;const chip=$("#dockReplyChip"),txt=$("#dockReplyText");if(!chip||!txt)return;const who=m.sender_id===(window.__currentUser&&window.__currentUser.id)?"yourself":msgDockName;txt.textContent="Replying to "+who+": "+(m.body.length>80?m.body.slice(0,80)+"…":m.body);chip.hidden=false;$("#dockInput")?.focus();}
function msgReplyClear(){msgReplyTo=null;const chip=$("#dockReplyChip");if(chip)chip.hidden=true;}
async function msgDockSend(){const box=$("#dockInput"),body=box.value.trim();if(!msgDockPeer||!body)return;const replyId=msgReplyTo?msgReplyTo.id:null;box.value="";box.style.height="auto";$("#dockSend").classList.remove("ready");msgReplyClear();box.focus();const me=window.__currentUser&&window.__currentUser.id;renderMsgDock([...msgDockMsgs,{id:"tmp"+Date.now(),sender_id:me,body,created_at:Math.floor(Date.now()/1000),read_at:null,reply:null,reactions:[]}]);try{await msgApi("messages",{method:"POST",body:JSON.stringify({recipient_id:msgDockPeer,body,reply_to_id:replyId})});await loadMsgDock();loadMsgPanel();refreshInboxBadge();}catch(e){msgDockLastKey="";box.value=body;msgToast("Message failed to send. Try again.");loadMsgDock();}}
function msgDockClose(){const _box=$("#dockInput");if(msgDockPeer&&_box)msgDrafts[msgDockPeer]=_box.value;const w=$("#dockWindow");if(w)w.hidden=true;const head=$("#dockHead");if(head)head.hidden=true;msgDockPeer=null;msgReplyTo=null;if(msgDockTimer){clearInterval(msgDockTimer);msgDockTimer=null;}if(msgHeadTimer){clearInterval(msgHeadTimer);msgHeadTimer=null;}}
let msgHeadTimer=null;
async function msgHeadBadge(){try{const d=await fetch("/api/messages/unread-count",{credentials:"same-origin"}).then(r=>r.json());const n=Number(d.unread||0);const b=$("#dockHeadBadge");if(b){b.hidden=n<=0;b.textContent=n>99?"99+":String(n);}}catch{}}
function msgDockMinimize(){const w=$("#dockWindow");if(w)w.hidden=true;const head=$("#dockHead");if(head){head.hidden=false;const ho=$("#dockHeadOpen");if(ho){ho.style.setProperty("background","#3A3B3C","important");ho.style.setProperty("border-radius","50%","important");}$("#dockHeadAvatar").innerHTML=msgEsc(msgDockName.charAt(0).toUpperCase())+(msgDockAvatar?'<img src="'+msgEsc(msgDockAvatar)+'" alt="" onerror="this.remove()">':"");}if(msgDockTimer){clearInterval(msgDockTimer);msgDockTimer=null;}msgHeadBadge();if(!msgHeadTimer)msgHeadTimer=setInterval(msgHeadBadge,10000);}
function msgDockRestore(){const head=$("#dockHead");if(head)head.hidden=true;if(msgHeadTimer){clearInterval(msgHeadTimer);msgHeadTimer=null;}const w=$("#dockWindow");if(w)w.hidden=false;msgDockLastKey="";loadMsgDock();if(!msgDockTimer)msgDockTimer=setInterval(loadMsgDock,5000);$("#dockInput")?.focus();}
let msgNoticeTimer=null;
function msgDockNotice(text){let n=$("#dockNotice");if(!n){n=document.createElement("div");n.id="dockNotice";n.className="msg-dock-notice";$("#dockWindow").appendChild(n);}n.textContent=text;n.hidden=false;clearTimeout(msgNoticeTimer);msgNoticeTimer=setTimeout(()=>{n.hidden=true;},2400);}
function msgReactPopClose(){const p=$("#dockReactPop");if(p)p.hidden=true;msgReactMsg=null;}
function msgReactPopOpen(mid,btn){const p=$("#dockReactPop");if(!p)return;msgReactMsg=mid;p.hidden=false;const r=btn.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight;p.style.left=Math.max(8,Math.min(r.left+r.width/2-w/2,window.innerWidth-w-8))+"px";p.style.top=Math.max(8,r.top-h-8)+"px";}
async function msgReactToggle(mid,emoji){const m=msgDockById[mid];if(!m)return;const mine=(m.reactions||[]).find(r=>r.mine);try{if(mine&&mine.emoji===emoji){await msgApi("messages/"+encodeURIComponent(mid)+"/reactions",{method:"DELETE"});}else{await msgApi("messages/"+encodeURIComponent(mid)+"/reactions",{method:"POST",body:JSON.stringify({emoji})});}await loadMsgDock();}catch(e){}}
function msgDockMenuClose(){const m=$("#msgDockMenu");if(m)m.hidden=true;msgDockMenuMsg=null;}
function msgDockMenuOpen(mid,btn){const m=$("#msgDockMenu");if(!m)return;msgDockMenuMsg=mid;const del=m.querySelector('[data-dockact="delete"]');if(del)del.hidden=!(msgDockById[mid]&&msgDockById[mid].sender_id===(window.__currentUser&&window.__currentUser.id));const r=btn.getBoundingClientRect();m.hidden=false;const w=m.offsetWidth,h=m.offsetHeight;m.style.left=Math.max(8,Math.min(r.left,window.innerWidth-w-8))+"px";m.style.top=Math.max(8,Math.min(r.bottom+6,window.innerHeight-h-8))+"px";}
function msgCopyText(t){if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(()=>{});return;}const ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand("copy")}catch(e){}ta.remove();}
$("#messengerButton")?.addEventListener("click",()=>{msgPanelOpen();});
/* Emoji system (2026-12-12): shared DRMEmoji picker + PNG rendering. */
if(window.DRMEmoji){
 const dockPicker=DRMEmoji.createPicker({input:$("#dockInput"),button:$("#dockEmojiBtn")});
 document.querySelector(".msg-dock-fieldwrap")?.appendChild(dockPicker.el);
 document.querySelectorAll("#dockReactPop [data-react]").forEach(function(b){b.innerHTML=DRMEmoji.inlineImg(b.dataset.react);});
 DRMEmoji.onReady(function(){msgDockLastKey="";if(msgDockPeer)loadMsgDock();loadMsgPanel();});
}
$("#msgPanelExpand")?.addEventListener("click",()=>{location.href="/messages";});
$("#msgPanelNew")?.addEventListener("click",()=>{location.href="/live-users";});
$("#msgPanelOptions")?.addEventListener("click",e=>{e.stopPropagation();const m=$("#msgPanelOptionsMenu");if(m)m.hidden=!m.hidden;});
$("#msgPanelSearch")?.addEventListener("input",renderMsgPanel);
$("#msgPanelSearch")?.addEventListener("focus",()=>{const b=$("#msgPanelSearchBack");if(b)b.hidden=false;});
$("#msgPanelSearch")?.addEventListener("keydown",e=>{if(e.key==="Escape"){e.target.value="";e.target.blur();const b=$("#msgPanelSearchBack");if(b)b.hidden=true;renderMsgPanel();}});
$("#msgPanelSearchBack")?.addEventListener("click",()=>{const i=$("#msgPanelSearch");if(i){i.value="";i.blur();}const b=$("#msgPanelSearchBack");if(b)b.hidden=true;renderMsgPanel();});
$("#msgPanelList")?.addEventListener("click",e=>{const menuBtn=e.target.closest(".msg-panel-rowmenu");if(menuBtn){e.stopPropagation();const row=menuBtn.closest("[data-peer]");if(row)msgRowMenuOpen(row.dataset.peer,menuBtn);return;}const b=e.target.closest("[data-peer]");if(b)msgDockOpen(b.dataset.peer,b.dataset.name,b.dataset.avatar||"");});
$("#msgPanelList")?.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-peer]")){e.preventDefault();const b=e.target;msgDockOpen(b.dataset.peer,b.dataset.name,b.dataset.avatar||"");}});
["#msgRowMenu","#msgDockHeadMenu"].forEach(sel=>$(sel)?.addEventListener("click",async e=>{const b=e.target.closest("[data-rowact]");if(!b||!msgRowMenuPeer)return;const peer=msgRowMenuPeer,act=b.dataset.rowact,c=msgPanelCache.find(x=>x.peer_id===peer)||{},name=c.peer_name||"this user";msgRowMenuClose();
if(act==="open"){location.href="/messages?with="+encodeURIComponent(peer);return;}
if(act==="profile"){let c=msgPanelCache.find(x=>x.peer_id===peer);if(!c||!c.peer_username){try{await loadMsgPanel();c=msgPanelCache.find(x=>x.peer_id===peer);}catch{}}location.href=c&&c.peer_username?"/"+encodeURIComponent(c.peer_username):"/live-users";return;}
const api=async action=>{suppressAutoOpen=true;await msgApi("messages/conversation-action",{method:"POST",body:JSON.stringify({peer_id:peer,action})});await loadMsgPanel();await refreshInboxBadge();suppressAutoOpen=false;};
try{
if(act==="unread"){await api(c.unread?"mark-read":"mark-unread");}
else if(act==="mute"){await api(c.muted?"unmute":"mute");msgToast(c.muted?"Notifications unmuted.":"Notifications muted.");}
else if(act==="archive"){await api(c.archived?"unarchive":"archive");msgToast(c.archived?"Chat unarchived.":"Chat archived.");}
else if(act==="block"){if(c.blocked){await api("unblock");msgToast(name+" unblocked.");}else if(await msgConfirm("Block "+name+"?","They won't be able to message you. You can unblock them later.","Block")){await api("block");msgToast(name+" blocked.");}}
else if(act==="delete"){if(await msgConfirm("Delete chat?","This permanently deletes the conversation with "+name+".","Delete")){await api("delete-chat");msgToast("Chat deleted.");}}
else if(act==="report"){if(await msgConfirm("Report "+name+"?","Our team will review this account.","Report")){await api("report");msgToast("Report sent. Thank you.");}}
}catch(err){msgToast(err.message||"Something went wrong.");}}));
$("#dockClose")?.addEventListener("click",msgDockClose);
$("#dockMin")?.addEventListener("click",msgDockMinimize);
$("#dockHeadOpen")?.addEventListener("click",msgDockRestore);
$("#dockHeadX")?.addEventListener("click",msgDockClose);
document.querySelectorAll(".msg-dock-tool").forEach(b=>b.addEventListener("click",()=>{const names={voice:"Voice messages",attach:"File attachments",sticker:"Stickers",gif:"GIFs"};msgDockNotice((names[b.dataset.tool]||"That")+" are coming soon.");b.blur();}));
$("#dockAvatar")?.addEventListener("click",()=>{const c=msgPanelCache.find(x=>x.peer_id===msgDockPeer);location.href=c&&c.peer_username?"/"+encodeURIComponent(c.peer_username):"/live-users"});
$("#dockHeadPeer")?.addEventListener("click",e=>{e.stopPropagation();if(!msgDockPeer)return;const m=$("#msgDockHeadMenu");if(!m)return;if(!m.hidden){m.hidden=true;return;}msgRowMenuPeer=msgDockPeer;const c=msgPanelCache.find(x=>x.peer_id===msgDockPeer)||{};const set=(act,label)=>{const b=m.querySelector('[data-rowact="'+act+'"] span');if(b)b.textContent=label;};set("mute",c.muted?"Unmute notifications":"Mute notifications");set("block",c.blocked?"Unblock":"Block");set("archive",c.archived?"Unarchive chat":"Archive chat");const r=e.currentTarget.getBoundingClientRect();m.hidden=false;const w=m.offsetWidth;m.style.left=Math.max(8,Math.min(r.left,window.innerWidth-w-8))+"px";m.style.top=(r.bottom+6)+"px";});
$("#dockSend")?.addEventListener("click",msgDockSend);
$("#dockInput")?.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();msgDockSend();}});
$("#dockInput")?.addEventListener("input",e=>{const b=e.target;b.style.height="auto";b.style.height=Math.min(b.scrollHeight,90)+"px";$("#dockSend").classList.toggle("ready",!!b.value.trim());});
$("#dockReplyCancel")?.addEventListener("click",()=>{msgReplyClear();$("#dockInput")?.focus();});
$("#dockBody")?.addEventListener("click",async e=>{
 const chip=e.target.closest("[data-react-chip]");
 if(chip){msgReactToggle(chip.dataset.reactChip,chip.dataset.emoji);return;}
 const ctl=e.target.closest("[data-hctl]");
 if(!ctl)return;
 const mid=ctl.dataset.mid,m=msgDockById[mid];if(!m)return;
 if(ctl.dataset.hctl==="react"){msgReactPopOpen(mid,ctl);return;}
 if(ctl.dataset.hctl==="reply"){msgReplySet(m);return;}
 if(ctl.dataset.hctl==="more"){msgDockMenuOpen(mid,ctl);return;}
});
$("#dockReactPop")?.addEventListener("click",async e=>{const b=e.target.closest("[data-react]");if(!b||!msgReactMsg)return;const mid=msgReactMsg;msgReactPopClose();await msgReactToggle(mid,b.dataset.react);});
$("#msgDockMenu")?.addEventListener("click",async e=>{const b=e.target.closest("[data-dockact]");if(!b||!msgDockMenuMsg)return;const mid=msgDockMenuMsg,m=msgDockById[mid];msgDockMenuClose();if(!m)return;if(b.dataset.dockact==="copy"){msgCopyText(m.body);return;}if(b.dataset.dockact==="open"){if(msgDockPeer)location.href="/messages?with="+encodeURIComponent(msgDockPeer);return;}if(b.dataset.dockact==="delete"){try{await msgApi("messages/"+encodeURIComponent(mid),{method:"DELETE"});msgDockLastKey="";await loadMsgDock();loadMsgPanel();}catch(err){}}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){msgRowMenuClose();msgDockMenuClose();}});
document.addEventListener("click",e=>{const m=$("#msgPanelOptionsMenu");if(m&&!m.hidden&&!e.target.closest("#msgPanelOptions")&&!e.target.closest("#msgPanelOptionsMenu"))m.hidden=true;if(!e.target.closest("#msgRowMenu")&&!e.target.closest("#msgDockHeadMenu")&&!e.target.closest(".msg-panel-rowmenu")&&!e.target.closest("#dockHeadPeer"))msgRowMenuClose();if(!e.target.closest("#msgDockMenu")&&!e.target.closest('[data-hctl="more"]'))msgDockMenuClose();if(!e.target.closest("#dockReactPop")&&!e.target.closest('[data-hctl="react"]'))msgReactPopClose();if(!e.target.closest("#messengerPanel")&&!e.target.closest("#messengerButton"))msgPanelOpen(false);});
document.addEventListener("mouseover",e=>{const c=e.target.closest&&e.target.closest(".category-chip,.side-link");if(c)c.style.setProperty("background","#3b3d3e","important");c.style.setProperty("border-radius","8px","important");});
document.addEventListener("mouseout",e=>{const c=e.target.closest&&e.target.closest(".category-chip,.side-link");if(c&&!c.contains(e.relatedTarget))c.style.removeProperty("background");});


let notifCache=[],notifFilter="all",notifPoll=null;
function notifTime(t){const d=Date.now()-Number(t||0);if(d<6e4)return"Just now";if(d<36e5)return Math.floor(d/6e4)+"m ago";if(d<864e5)return Math.floor(d/36e5)+"h ago";return Math.floor(d/864e5)+"d ago";}
function notifBadge(n){const b=$("#notificationBadge");if(!b)return;b.hidden=!n;b.textContent=n>9?"9+":String(n);}
async function loadNotifications(){try{const r=await fetch("/api/notifications",{credentials:"same-origin"});if(!r.ok)return;const d=await r.json();notifCache=d.notifications||[];notifBadge(d.unread||0);renderNotifications();}catch(e){}}
function notifActions(n){if(n.type!=="pending_upload"||n.approval_status!=="pending")return"";return '<div style="display:flex;gap:8px;margin-top:10px"><button type="button" data-notif-approve="'+esc(n.video_id)+'" style="flex:1;height:36px;border:0;border-radius:8px;background:#2d88ff;color:#fff;font-weight:600;cursor:pointer">Approve</button><button type="button" data-notif-reject="'+esc(n.video_id)+'" style="flex:1;height:36px;border:0;border-radius:8px;background:#3b3d3e;color:#e5e8eb;font-weight:600;cursor:pointer">Reject</button></div>';}
function renderNotifications(){const list=$("#notificationList");if(!list)return;const rows=notifCache.filter(n=>notifFilter==="all"||!n.read_at);
 const fa=$("#notifFilterAll"),fu=$("#notifFilterUnread");if(fa){fa.style.background=notifFilter==="all"?"#263951":"transparent";fa.style.color=notifFilter==="all"?"#2d88ff":"#e5e8eb";}if(fu){fu.style.background=notifFilter==="unread"?"#263951":"transparent";fu.style.color=notifFilter==="unread"?"#2d88ff":"#e5e8eb";}
 if(!rows.length){list.innerHTML='<div style="text-align:center;padding:36px 0 28px"><p style="font-weight:600">You have no notifications</p></div>';return;}
 list.innerHTML=rows.map(n=>{const head=n.type==="pending_upload"?"New upload awaiting approval":n.type==="approved"?"Upload approved":"Upload rejected";
  return '<div style="display:flex;gap:12px;padding:12px 8px;border-radius:8px;'+(n.read_at?"":"background:rgba(45,136,255,.08)")+'">'
  +(n.thumbnail_url?'<img src="'+esc(n.thumbnail_url)+'" alt="" style="width:52px;height:74px;object-fit:cover;border-radius:6px;flex:0 0 auto">':"")
  +'<div style="flex:1;min-width:0"><div style="font-size:13px;color:#b0b3b8">'+esc(head)+(n.actor_username?" · @"+esc(n.actor_username):"")+'</div>'
  +'<button type="button" data-notif-open="'+esc(n.id)+'" style="border:0;background:transparent;padding:0;text-align:left;font-size:15px;font-weight:600;cursor:pointer;color:#e5e8eb">'+esc(n.video_title||n.title)+'</button>'
  +'<div style="font-size:13px;color:#b0b3b8">'+esc([n.category,n.release_date,n.rating?"★ "+n.rating:"",n.actor_name].filter(Boolean).join(" · "))+'</div>'
  +'<div style="font-size:12px;color:#2d88ff">'+notifTime(n.created_at)+'</div>'+notifActions(n)+'</div>'
  +(n.read_at?"":'<span style="width:10px;height:10px;border-radius:50%;background:#2d88ff;flex:0 0 auto;margin-top:6px"></span>')+'</div>';}).join("");}
async function notifVerdict(id,act){try{const r=await fetch("/api/moderation/"+act,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Failed");msgToast(act==="approve"?"Approved — the card is now live.":"Rejected.");$("#notifDetail").hidden=true;loadNotifications();}catch(e){msgToast(e.message||"Something went wrong.");}}
function openNotifDetail(n){const d=$("#notifDetail"),b=$("#notifDetailBody");if(!d||!b)return;
 b.innerHTML='<div style="display:flex;gap:14px">'+(n.thumbnail_url?'<img src="'+esc(n.thumbnail_url)+'" alt="" style="width:96px;height:138px;object-fit:cover;border-radius:8px">':"")
 +'<div style="flex:1;min-width:0"><h3 style="margin:0 0 6px;font-size:18px">'+esc(n.video_title||n.title)+'</h3>'
 +'<div style="font-size:14px;color:#b0b3b8;line-height:1.7">'+esc([n.category,n.release_date,n.rating?"★ "+n.rating:"",n.actor_name].filter(Boolean).join(" · "))+'<br>Uploaded by @'+esc(n.actor_username||"unknown")+'<br>Status: '+esc(n.approval_status||"—")+'<br>'+notifTime(n.created_at)+'</div></div>'
 +'<button type="button" id="notifDetailClose" style="border:0;background:transparent;font-size:18px;cursor:pointer;color:#e5e8eb">✕</button></div>'
 +notifActions(n);
 d.hidden=false;$("#notifDetailClose").onclick=()=>{d.hidden=true;};}
document.addEventListener("click",async e=>{
 const ap=e.target.closest("[data-notif-approve]"),rj=e.target.closest("[data-notif-reject]"),op=e.target.closest("[data-notif-open]");
 if(ap){e.stopPropagation();notifVerdict(ap.dataset.notifApprove,"approve");return;}
 if(rj){e.stopPropagation();notifVerdict(rj.dataset.notifReject,"reject");return;}
 if(op){const n=notifCache.find(x=>x.id===op.dataset.notifOpen);if(n){openNotifDetail(n);if(!n.read_at){fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:n.id})}).then(loadNotifications);}}return;}
 if(e.target.id==="notifFilterAll"){notifFilter="all";renderNotifications();return;}
 if(e.target.id==="notifFilterUnread"){notifFilter="unread";renderNotifications();return;}
 if(e.target.id==="notifDetail"){$("#notifDetail").hidden=true;return;}
});
$("#notificationButton")?.addEventListener("click",e=>{e.stopPropagation();const p=$("#notificationPanel");if(p){if(p.hidden){msgPanelOpen(false);loadNotifications();}p.hidden=!p.hidden;e.currentTarget.classList.toggle("open",!p.hidden);}});document.addEventListener("click",e=>{const p=$("#notificationPanel");if(p&&!p.hidden&&!e.target.closest("#notificationPanel")&&!e.target.closest("#notifDetail"))p.hidden=true;});
setInterval(()=>{if(window.__currentUser)loadNotifications();},15000);


$("#notificationOptions")?.addEventListener("click",e=>{e.stopPropagation();const m=$("#notificationOptionsMenu");if(m)m.hidden=!m.hidden;});$("#notificationOptionsMenu")?.addEventListener("click",e=>{const b=e.target.closest("[data-nopt]");if(!b)return;$("#notificationOptionsMenu").hidden=true;if(b.dataset.nopt==="read"){fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({all:true})}).then(()=>{loadNotifications();msgToast("All notifications marked as read.");});}else msgToast(b.dataset.nopt==="settings"?"Notification settings are coming soon.":"Notifications");});

(()=>{const move=()=>{const badge=$("#headerRoleBadge"),brush=$("#uiCustomizationBtn"),up=$("#uploadButton");if(badge&&brush&&brush.previousElementSibling!==badge)badge.insertAdjacentElement("afterend",brush);if(brush&&up&&up.previousElementSibling!==brush)brush.insertAdjacentElement("afterend",up);};move();setInterval(move,2000);})();
