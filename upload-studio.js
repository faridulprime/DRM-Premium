const displayDumcFolderName=value=>window.DUFS?.displayFolderName(value)??String(value??"").replaceAll("_"," ").trim();
const $=s=>document.querySelector(s);
const studioMenuToggle=$("#studioMenuToggle"),studioSidebar=$("#liveSidebar"),studioSidebarBackdrop=$("#liveSidebarBackdrop");
let studioMenuCloseTimer=null;
/* ================= SECTION: Studio menu ================= */
function setStudioMenu(open){
 if(!studioMenuToggle||!studioSidebar)return;
 const isOpen=Boolean(open),mobile=window.matchMedia("(max-width:760px)").matches;
 clearTimeout(studioMenuCloseTimer);
 if(mobile&&window.DRMMotion){window.DRMMotion.drawer({sidebar:studioSidebar,backdrop:studioSidebarBackdrop,toggle:studioMenuToggle,open:isOpen});return;}
 studioSidebar.classList.remove("mobile-open");
 void studioSidebar.offsetWidth;
 document.body.classList.remove("sidebar-open","drawer-open");
 if(studioSidebarBackdrop){studioSidebarBackdrop.classList.remove("is-closing");if(isOpen&&mobile)studioSidebarBackdrop.hidden=false;}
 if(isOpen){if(mobile){studioSidebar.classList.add("mobile-open");document.body.classList.add("drawer-open");}else document.body.classList.add("sidebar-open");}
 else if(studioSidebarBackdrop&&!studioSidebarBackdrop.hidden){studioSidebarBackdrop.classList.add("is-closing");studioMenuCloseTimer=setTimeout(()=>{studioSidebarBackdrop.hidden=true;studioSidebarBackdrop.classList.remove("is-closing");},370);}
 studioMenuToggle.setAttribute("aria-expanded",String(isOpen));
 studioMenuToggle.setAttribute("aria-label",isOpen?"মেনু বন্ধ করুন":"মেনু খুলুন");
}
studioMenuToggle?.addEventListener("click",()=>setStudioMenu(studioSidebar.classList.contains("mobile-open")||document.body.classList.contains("sidebar-open")?false:true));
studioSidebarBackdrop?.addEventListener("click",()=>setStudioMenu(false));
document.addEventListener("keydown",e=>{if(e.key==="Escape")setStudioMenu(false)});
studioSidebar?.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>setStudioMenu(false)));
window.matchMedia("(max-width:760px)").addEventListener?.("change",()=>setStudioMenu(false));

const state={user:null,type:"video",videoId:"",cover:"",categories:[],drafts:[],videos:[],releaseDate:""};const manageState={query:"",category:"All",page:1};let draftPage=1,manageSearchTimer=null;const MANAGE_PAGE_SIZE=12;
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function studioRoleBadge(role){const key=role==="owner"?"owner":role==="admin"?"admin":role==="user"?"member":"";const label=key?key.toUpperCase():"GUEST";return '<span class="studio-role-badge role-badge '+(key?"role-badge--"+key:"")+'">'+label+'</span>';}
/* ================= SECTION: API helper ================= */
async function api(path,opts={}){const r=await fetch("/api/"+path,{...opts,headers:{"Content-Type":"application/json",...(opts.headers||{})},credentials:"same-origin"});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Request failed ("+r.status+")");return d;}
function ytId(v){try{const s=v.trim();if(/^[\w-]{11}$/.test(s))return s;const u=new URL(s),host=u.hostname.toLowerCase();if(host==="youtu.be"){const id=u.pathname.split("/").filter(Boolean)[0]||"";return /^[\w-]{11}$/.test(id)?id:""}if(!["youtube.com","www.youtube.com","m.youtube.com","youtube-nocookie.com","www.youtube-nocookie.com"].includes(host))return"";const id=u.searchParams.get("v")||u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1]||"";return /^[\w-]{11}$/.test(id)?id:""}catch{return""}}
function setMessage(t,error=false){const el=$("#formMessage");el.textContent=t;el.classList.toggle("error",Boolean(error));el.classList.toggle("success",!error)}
const STUDIO_VIEWS=["create","drafts","manage","categories","folders","media"];
/* ================= SECTION: Routing ================= */
function readStudioRoute(){
 const raw=location.hash.slice(1),params=new URLSearchParams(raw.startsWith("view=")?raw:"");
 const legacy=STUDIO_VIEWS.includes(raw)?raw:"create";
 return {
  view:STUDIO_VIEWS.includes(params.get("view"))?params.get("view"):legacy,
  type:"video",
  device:["desktop","tablet","mobile"].includes(params.get("device"))?params.get("device"):"desktop"
 };
}
function writeStudioRoute(patch={},replace=false){
 const current=readStudioRoute(),next={...current,...patch};
 const params=new URLSearchParams({view:next.view});
 if(next.type!=="video")params.set("type",next.type);
 if(next.device!=="desktop")params.set("device",next.device);
 const hash="#"+params.toString(),url=location.pathname+location.search+hash;
 if(replace)history.replaceState(null,"",url);else if(location.hash!==hash)location.hash=hash;
}
/* ================= SECTION: Views ================= */
function switchView(name,updateUrl=true){
 if(!STUDIO_VIEWS.includes(name))name="create";
 document.querySelectorAll(".tab[role=tab]").forEach(b=>{const selected=b.dataset.tab===name;b.classList.toggle("active",selected);b.setAttribute("aria-selected",String(selected));b.tabIndex=selected?0:-1;});
 document.querySelectorAll(".view").forEach(v=>{const active=v.id==="view-"+name;v.classList.toggle("active",active);v.hidden=!active;});
 document.querySelectorAll("[data-local-tab]").forEach(a=>a.classList.toggle("active",a.dataset.localTab===name));
 if(updateUrl)writeStudioRoute({view:name});
}

function restoreStudioRoute(){
 const route=readStudioRoute();
 setType(route.type,false);
 document.querySelectorAll("[data-device]").forEach(b=>{const selected=b.dataset.device===route.device;b.classList.toggle("active",selected);b.setAttribute("aria-pressed",String(selected));});
 $("#postPreview").className="post-preview "+route.device;
 switchView(route.view,false);
}
/* ================= SECTION: Live preview ================= */
function updatePreview(){const title=$("#postTitle").value.trim()||"Your post title",desc=$("#postDescription").value.trim()||"Your description will appear here.";$("#previewTitle").textContent=title;$("#previewDescription").textContent=desc;$("#previewType").textContent=state.type.toUpperCase();const cover=$("#previewCover");cover.innerHTML=state.cover?'<img src="'+esc(state.cover)+'" alt="">':'<span>Cover preview</span>';const box=$("#coverPreview");box.innerHTML=state.cover?'<img src="'+esc(state.cover)+'" alt="Cover preview">':'<span>No cover selected</span>';const rel=$("#previewReleased");if(state.releaseDate){rel.hidden=false;$("#previewReleasedDate").textContent=formatReleaseDate(state.releaseDate);}else rel.hidden=true;}
function setType(type,updateUrl=true){type="video";state.type=type;document.querySelectorAll(".type").forEach(b=>{const selected=b.dataset.type===type;b.classList.toggle("active",selected);b.setAttribute("aria-pressed",String(selected));});$("#videoSource").hidden=type!=="video";$("#articleFields").hidden=type!=="article";$("#linkFields").hidden=type!=="link";updatePreview();if(updateUrl)writeStudioRoute({type});}
const RELEASE_MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const RELEASE_MONTHS_SHORT=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
/* ================= SECTION: Release Date picker ================= */
function daysInReleaseMonth(y,m){return new Date(Date.UTC(y,m,0)).getUTCDate();}
function formatReleaseDate(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||""));if(!m)return"";return Number(m[3])+" "+RELEASE_MONTHS_SHORT[Number(m[2])-1]+" "+m[1];}
function releaseDateParts(){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(state.releaseDate||"");return m?{y:Number(m[1]),m:Number(m[2]),d:Number(m[3])}:null;}
function fillReleaseDays(y,m,keepDay){const max=daysInReleaseMonth(y,m),daySel=$("#releaseDay");const prev=keepDay??Number(daySel.value||0),day=Math.min(Math.max(1,prev||1),max);let opts="";for(let d=1;d<=max;d++)opts+='<option value="'+d+'"'+(d===day?" selected":"")+'>'+d+'</option>';daySel.innerHTML=opts;}
function fillReleasePicker(){const now=new Date(),currentYear=now.getFullYear(),parts=releaseDateParts();const selM=parts?parts.m:now.getMonth()+1,selY=parts?parts.y:currentYear;$("#releaseMonth").innerHTML=RELEASE_MONTHS.map((name,i)=>'<option value="'+(i+1)+'"'+(i+1===selM?" selected":"")+'>'+name+'</option>').join("");let years="";for(let y=currentYear+1;y>=1888;y--)years+='<option value="'+y+'"'+(y===selY?" selected":"")+'>'+y+'</option>';$("#releaseYear").innerHTML=years;fillReleaseDays(selY,selM,parts?parts.d:now.getDate());}
function readReleasePicker(){const y=Number($("#releaseYear").value),m=Number($("#releaseMonth").value),d=Number($("#releaseDay").value);if(!y||!m||!d)return;state.releaseDate=y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");$("#releaseDateValue").value=state.releaseDate;$("#releaseDateButton").textContent=formatReleaseDate(state.releaseDate);updatePreview();}
function setReleaseDateOpen(open){const picker=$("#releaseDatePicker"),button=$("#releaseDateButton");button.setAttribute("aria-expanded",String(open));if(open){picker.hidden=false;if(window.DRMAnim)window.DRMAnim.popOpen(picker);fillReleasePicker();}else if(!picker.hidden){if(window.DRMAnim)window.DRMAnim.popClose(picker,()=>{picker.hidden=true;});else picker.hidden=true;}}
function clearReleaseDate(){state.releaseDate="";$("#releaseDateValue").value="";$("#releaseDateButton").textContent="Select release date";setReleaseDateOpen(false);updatePreview();}
/* ================= SECTION: Markdown + YouTube ================= */
function safeMarkdown(src){let s=esc(src);s=s.replace(/^### (.*)$/gm,"<h3>$1</h3>").replace(/^## (.*)$/gm,"<h2>$1</h2>").replace(/^# (.*)$/gm,"<h1>$1</h1>").replace(/\*\*(.*?)\*\*/g,"<strong>$1</strong>").replace(/\*(.*?)\*/g,"<em>$1</em>").replace(/\n- (.*)/g,"<br>• $1").replace(/\n/g,"<br>");return s;}
function loadYouTube(){const id=ytId($("#youtubeUrl").value);if(!id){$("#youtubeFeedback").textContent="সঠিক YouTube URL দিন।";$("#youtubePreview").hidden=true;return;}state.videoId=id;const thumb="https://img.youtube.com/vi/"+encodeURIComponent(id)+"/hqdefault.jpg";$("#youtubeThumb").src=thumb;$("#ytTitle").textContent="Thumbnail preview ready";$("#ytChannel").textContent="Video ID: "+id+" · Metadata API not connected";$("#ytDescription").textContent="Thumbnail preview loaded. Title and description can be entered manually.";$("#youtubePreview").hidden=false;$("#youtubeFeedback").textContent="Thumbnail loaded. Public title/channel metadata needs a YouTube Data API integration.";if(!$("#coverUrl").value.trim()){state.cover=thumb;updatePreview();}}
function setSaveStatus(t){$("#saveStatus").textContent="● "+t;}
/* ---- Categories ---- */
function renderCategories(){const select=$("#categorySelect");select.innerHTML=state.categories.map(c=>'<option value="'+esc(c.name)+'">'+esc(c.name)+'</option>').join("")||'<option disabled>No categories found</option>';}

let dumcTaxonomy=null;
let dumcSelectedNode=null;
let dumcLive=false;
/* ================= SECTION: DUFS / folders ================= */
function dumcCount(node){return 1+(node.children||[]).reduce((n,c)=>n+dumcCount(c),0);}
function dumcFind(node,id){if(node.id===id)return node;for(const child of node.children||[]){const found=dumcFind(child,id);if(found)return found;}return null;}
function dumcNodeHTML(node,depth=0,query=""){
 const children=(node.children||[]).map(child=>dumcNodeHTML(child,depth+1,query)).filter(Boolean).join("");
 const hay=(displayDumcFolderName(node.name)+" "+(node.description||"")+" "+node.id).toLocaleLowerCase();
 const match=!query||hay.includes(query)||Boolean(children);
 if(!match)return "";
 const hasChildren=Boolean(node.children?.length);
 const selected=dumcSelectedNode===node.id?" is-selected":"";
 const tag=hasChildren?"summary":"button";const summary='<'+tag+(hasChildren?'':' type="button"')+' class="dumc-node-summary'+selected+'" data-dumc-id="'+esc(node.id)+'"><span class="dumc-folder-glyph">'+(hasChildren?"▸":"•")+'</span><span class="dumc-node-copy"><strong>'+esc(displayDumcFolderName(node.name))+'</strong><small>'+esc(node.description||"")+'</small></span><span class="dumc-node-count">'+(hasChildren?dumcCount(node)-1:"")+'</span>'+(hasChildren?"</summary>":"</button>");
 return hasChildren?'<details class="dumc-tree-node" '+(depth===0||Boolean(query)?"open":"")+'>'+summary+'<div class="dumc-children">'+children+'</div></details>':'<div class="dumc-leaf">'+summary+'</div>';
}
function selectDUFSNode(id){
 const node=dumcFind(dumcTaxonomy,id);if(!node)return;
 dumcSelectedNode=id;
 $("#dumcSelectedName").textContent=displayDumcFolderName(node.name);
 $("#dumcSelectedDescription").textContent=node.description||"No description available.";
 $("#dumcSelectedMeta").textContent=(node.kind||"Folder")+" · "+(node.children?.length?node.children.length+" direct subfolders":"Leaf folder")+" · "+id;
 document.querySelectorAll(".dumc-node-summary").forEach(el=>el.classList.toggle("is-selected",el.dataset.dumcId===id));
}
function renderDUFS(){
 if(!dumcTaxonomy)return;
 const q=$("#dumcSearch").value.trim().toLocaleLowerCase();
 $("#dumcTree").innerHTML=dumcNodeHTML(dumcTaxonomy,0,q)||'<div class="empty-state">No matching folders found.</div>';
 const sections=dumcTaxonomy.children||[];
 $("#dumcStats").innerHTML='<span><strong>'+sections.length+'</strong> top-level sections</span><span><strong>'+dumcCount(dumcTaxonomy)+'</strong> total folders</span><span><strong>0</strong> movie records assigned</span>';
 if(dumcSelectedNode)selectDUFSNode(dumcSelectedNode);
}
async function loadDUFS(){
 try{
  if(window.DUFS?.loadTaxonomy)dumcTaxonomy=await window.DUFS.loadTaxonomy();
  else{const response=await fetch("/assets/dufs/taxonomy.json",{cache:"no-cache"});if(!response.ok)throw new Error("DUFS taxonomy file unavailable ("+response.status+").");dumcTaxonomy=await response.json();}
  dumcSelectedNode=dumcTaxonomy.id;
  renderDUFS();selectDUFSNode(dumcSelectedNode);
 }catch(error){$("#dumcTree").innerHTML='<div class="empty-state">'+esc(error.message)+'</div>';}
}
/* ================= SECTION: Post cards ================= */
function postThumb(v){return v.thumbnail_url||(v.youtube_id?"https://img.youtube.com/vi/"+encodeURIComponent(v.youtube_id)+"/hqdefault.jpg":"");}
/* Manage cards follow their poster's own aspect ratio (same rule as the public cards), capped by the CSS max-height. --card-ar is set from the image's real dimensions once it loads; 16/9 is the fallback before load. */
function fitPostCardCover(img){
 if(!img||!img.naturalWidth||!img.naturalHeight)return;
 const box=img.closest(".post-card-cover");
 if(!box)return;
 const ar=img.naturalWidth/img.naturalHeight;
 if(!Number.isFinite(ar)||ar<=0)return;
 box.style.setProperty("--card-ar",ar.toFixed(3));
}
function fitAllPostCovers(root){
 (root||document).querySelectorAll(".post-card-cover img").forEach(img=>{if(img.complete)fitPostCardCover(img);});
}
document.addEventListener("load",e=>{if(e.target&&e.target.tagName==="IMG")fitPostCardCover(e.target);},true);
function postCardHTML(v){
 const year=v.release_date?String(v.release_date).slice(0,4):"",thumb=postThumb(v);
 const title=esc(v.title)+(year?" ("+year+")":"");
 return '<article class="post-card" data-id="'+esc(v.id)+'" tabindex="0" role="link" aria-label="'+esc(v.title)+'"><div class="post-card-cover">'+(thumb?'<img src="'+esc(thumb)+'" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'https://placehold.co/640x360/17152e/e9e2ff?text=DRM+PREMIUM\'">':'<span class="post-card-cover-empty">No cover</span>')+'<span class="post-card-tag post-card-tag-category">'+esc(v.category)+'</span><span class="post-card-tag post-card-tag-status '+(v.published?"post-card-tag-published":"post-card-tag-draft")+'">'+(v.published?"Published":"Draft")+'</span>'+(year?'<span class="post-card-tag post-card-tag-year">'+year+'</span>':'')+'<span class="post-card-tag post-card-tag-type">VIDEO</span></div><div class="post-card-copy"><h4>'+title+'</h4>'+(v.description?'<p>'+esc(v.description)+'</p>':'')+'<small>'+(v.release_date?"Released "+esc(formatReleaseDate(v.release_date))+" · ":"")+esc(v.category)+'</small></div></article>';
}
/* ================= SECTION: Pagination ================= */
function paginationHTML(totalPages,current){
 if(totalPages<=1)return"";
 const pages=[];const push=p=>{if(!pages.includes(p))pages.push(p);};
 push(1);push(totalPages);push(current-1);push(current);push(current+1);
 const valid=pages.filter(p=>p>=1&&p<=totalPages).sort((a,b)=>a-b);
 let html='<button type="button" data-page="prev"'+(current<=1?" disabled":"")+'>‹ Prev</button>',last=0;
 for(const p of valid){if(p-last>1)html+='<span class="pagination-ellipsis">…</span>';html+='<button type="button" data-page="'+p+'"'+(p===current?' class="active" aria-current="page"':"")+'>'+p+'</button>';last=p;}
 html+='<button type="button" data-page="next"'+(current>=totalPages?" disabled":"")+'>Next ›</button>';
 html+='<span class="pagination-goto"><label>Page <input type="number" min="1" max="'+totalPages+'" value="'+current+'" aria-label="Go to page"></label><button type="button" data-page="go">Go</button></span>';
 return html;
}
function paginationClick(e,current,totalPages,onPage){
 const b=e.target.closest("[data-page]");if(!b||b.disabled)return;
 const action=b.dataset.page;let next=current;
 if(action==="prev")next=current-1;else if(action==="next")next=current+1;
 else if(action==="go"){const input=e.currentTarget.querySelector(".pagination-goto input");next=Number(input?.value||current);}
 else next=Number(action);
 if(Number.isFinite(next))onPage(Math.min(Math.max(1,next),totalPages));
}
function filteredManage(){const q=manageState.query.trim().toLowerCase();return state.videos.filter(v=>(manageState.category==="All"||v.category===manageState.category)&&(!q||(v.title+" "+(v.description||"")+" "+v.category).toLowerCase().includes(q)));}
/* ---- Manage view ---- */
function renderManage(){
 const all=filteredManage(),totalPages=Math.max(1,Math.ceil(all.length/MANAGE_PAGE_SIZE));
 manageState.page=Math.min(Math.max(1,manageState.page),totalPages);
 const pageItems=all.slice((manageState.page-1)*MANAGE_PAGE_SIZE,manageState.page*MANAGE_PAGE_SIZE);
 $("#managedList").innerHTML=pageItems.length?pageItems.map(postCardHTML).join(""):'<div class="empty-state">No posts match this filter.</div>';
 $("#managePagination").innerHTML=paginationHTML(totalPages,manageState.page);
 const tabs=[["All",state.videos.length],...state.categories.map(c=>[c.name,state.videos.filter(v=>v.category===c.name).length])];
 $("#manageTabs").innerHTML=tabs.map(([name,n])=>'<button type="button" role="tab" aria-selected="'+String(manageState.category===name)+'" data-manage-category="'+esc(name)+'"'+(manageState.category===name?' class="active"':"")+'>'+esc(name)+' <span>'+n+'</span></button>').join("");
 fitAllPostCovers();
}
function openPostCard(id){if(!id)return;location.assign("/?v="+encodeURIComponent(id));}
/* ================= SECTION: Refresh + save ================= */
async function refresh(){state.categories=await api("admin/categories");renderCategories();state.videos=await api("admin/videos");$("#categoryList").innerHTML=state.categories.map(c=>'<div class="list-row"><strong>'+esc(c.name)+'</strong><small>Existing category</small></div>').join("")||'<div class="empty-state">No categories yet.</div>';renderManage();renderDrafts();await loadDUFS();}
async function savePost(){const title=$("#postTitle").value.trim(),description=$("#postDescription").value.trim(),status=$("#publishStatus").value;if(!title){setMessage("Post title is required.",true);$("#postTitle").focus();return;}if(state.type!=="video"){setMessage("Article and Link publishing are being built in the next backend phase. Video posts can be saved now.",true);return;}if(!state.videoId){loadYouTube();if(!state.videoId){setMessage("Valid YouTube URL is required.",true);return;}}const selected=[...$("#categorySelect").selectedOptions].map(o=>o.value);if(!selected.length){setMessage("Select at least one category.",true);return;}if(status==="scheduled"){setMessage("Scheduled publishing is not enabled in the current backend.",true);return;}const body={title,description,category:selected[0],youtube_id:state.videoId,thumbnail_url:$("#coverUrl").value.trim()||state.cover,featured:false,published:status==="published",release_date:state.releaseDate||null,rating:(()=>{const v=$("#postRating").value.trim();if(!v)return null;const n=Math.round(Math.max(0,Math.min(10,Number(v)))*10)/10;return Number.isFinite(n)?n:null;})()};$("#savePost").disabled=true;setSaveStatus("Saving…");try{const created=await api("admin/videos",{method:"POST",body:JSON.stringify(body)});let folderNote="";if($("#folderSelect")?.value&&window.DUFSLinkFolder){try{await window.DUFSLinkFolder(created.id,$("#folderSelect").value);folderNote=" DUFS folder linked.";}catch(e){folderNote=" DUFS folder link failed: "+e.message;}}setSaveStatus("Saved");setMessage((status==="published"?"Post published.":"Draft saved. Note: drafts use the existing unpublished-video storage.")+folderNote);await refresh();if(status==="draft")switchView("drafts");}catch(e){setSaveStatus("Save failed");setMessage(e.message,true);}finally{$("#savePost").disabled=false;}}
function renderDrafts(){const drafts=state.videos.filter(v=>!Number(v.published));const totalPages=Math.max(1,Math.ceil(drafts.length/MANAGE_PAGE_SIZE));draftPage=Math.min(Math.max(1,draftPage),totalPages);const pageItems=drafts.slice((draftPage-1)*MANAGE_PAGE_SIZE,draftPage*MANAGE_PAGE_SIZE);$("#draftList").innerHTML=pageItems.length?pageItems.map(postCardHTML).join(""):'<div class="empty-state">No drafts yet.</div>';$("#draftPagination").innerHTML=paginationHTML(totalPages,draftPage);$("#draftCount").textContent=String(drafts.length);$("#tabDraftCount").textContent=String(drafts.length);fitAllPostCovers();}
/* ================= SECTION: Init + event listeners ================= */
async function init(){try{const me=await api("auth/me");if(!me.authenticated||!["owner","admin"].includes(me.user?.role))throw new Error("Admin or Owner access is required. Please sign in through the admin panel first.");state.user=me.user;$("#identity").innerHTML=studioRoleBadge(me.user.role)+'<span class="studio-header-email">'+esc(me.user.email||"")+'</span>';await refresh();$("#studioContent").hidden=false;renderDrafts();}catch(e){$("#accessError").hidden=false;$("#accessError").textContent=e.message;}
$("#dumcSearch").addEventListener("input",renderDUFS);$("#dumcTree").addEventListener("click",e=>{const summary=e.target.closest("[data-dumc-id]");if(summary)selectDUFSNode(summary.dataset.dumcId);});$("#dumcExpandAll").onclick=()=>$("#dumcTree").querySelectorAll("details").forEach(d=>d.open=true);$("#dumcCollapseAll").onclick=()=>$("#dumcTree").querySelectorAll("details").forEach(d=>{d.open=false;});document.querySelectorAll(".type").forEach(b=>b.onclick=()=>setType(b.dataset.type));document.querySelectorAll('.tab[role="tab"]').forEach(b=>b.onclick=()=>switchView(b.dataset.tab));
document.querySelectorAll('.page-tabs[role="tablist"]').forEach(list=>list.addEventListener("keydown",event=>{
 const current=event.target.closest('[role="tab"]');if(!current||!list.contains(current))return;
 const tabs=[...list.querySelectorAll('[role="tab"]:not([disabled])')].filter(tab=>!tab.closest("[hidden]")&&tab.getClientRects().length>0);
 const index=tabs.indexOf(current);if(index<0)return;let next=null;
 if(event.key==="ArrowRight"||event.key==="ArrowDown")next=tabs[(index+1)%tabs.length];
 else if(event.key==="ArrowLeft"||event.key==="ArrowUp")next=tabs[(index-1+tabs.length)%tabs.length];
 else if(event.key==="Home")next=tabs[0];else if(event.key==="End")next=tabs[tabs.length-1];
 if(next){event.preventDefault();next.focus();next.click();}
}));
document.querySelectorAll("[data-local-tab]").forEach(a=>a.onclick=e=>{e.preventDefault();switchView(a.dataset.localTab)});document.querySelectorAll("[data-device]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-device]").forEach(x=>{const selected=x===b;x.classList.toggle("active",selected);x.setAttribute("aria-pressed",String(selected));});$("#postPreview").className="post-preview "+b.dataset.device;writeStudioRoute({device:b.dataset.device},true);});window.addEventListener("hashchange",restoreStudioRoute);$("#loadYoutube").onclick=loadYouTube;$("#youtubeUrl").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();loadYouTube();}});$("#playPreview").onclick=()=>{if(!state.videoId)return;$("#inlinePlayer").hidden=false;$("#inlinePlayer").innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(state.videoId)+'?autoplay=1&rel=0" title="YouTube preview" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';};$("#useYoutube").onclick=()=>{$("#coverUrl").value=state.cover;updatePreview();setMessage("YouTube thumbnail selected as the cover. Enter the post title and description manually; metadata lookup is not connected.");};$("#applyCover").onclick=()=>{const u=$("#coverUrl").value.trim();if(!/^https:\/\//i.test(u)){setMessage("Cover image must be an HTTPS URL.",true);return;}state.cover=u;updatePreview();};$("#coverUrl").addEventListener("input",()=>{if(/^https:\/\//i.test($("#coverUrl").value)){state.cover=$("#coverUrl").value.trim();updatePreview();}});$("#postTitle").addEventListener("input",updatePreview);$("#postDescription").addEventListener("input",updatePreview);$("#articleMarkdown").addEventListener("input",()=>$("#markdownPreview").innerHTML=safeMarkdown($("#articleMarkdown").value)||'<span class="preview-empty">Live preview appears here.</span>');$("#publishStatus").onchange=()=>{$("#savePost").textContent=$("#publishStatus").value==="published"?"Publish Post":$("#publishStatus").value==="scheduled"?"Schedule Post":"Save Draft";$("#scheduleFields").hidden=$("#publishStatus").value!=="scheduled";};$("#savePost").onclick=savePost;$("#resetForm").onclick=()=>{if(!confirm("Discard the current form values?"))return;["youtubeUrl","postTitle","postDescription","postRating","externalUrl","articleMarkdown","coverUrl","postTags","postSlug"].forEach(id=>$("#"+id).value="");state.videoId="";state.cover="";state.releaseDate="";$("#releaseDateValue").value="";$("#releaseDateButton").textContent="Select release date";setReleaseDateOpen(false);$("#youtubePreview").hidden=true;$("#inlinePlayer").hidden=true;updatePreview();setSaveStatus("Not saved");setMessage("Form cleared.");};$("#newCategory").onclick=async()=>{const name=prompt("New category name");if(!name?.trim())return;try{await api("admin/categories",{method:"POST",body:JSON.stringify({name:name.trim()})});await refresh();setMessage("Category created.");}catch(e){setMessage(e.message,true);}};$("#newFolder").onclick=null;
$("#releaseDateButton").onclick=()=>setReleaseDateOpen($("#releaseDatePicker").hidden);
$("#releaseDay").onchange=readReleasePicker;
$("#releaseMonth").onchange=()=>{fillReleaseDays(Number($("#releaseYear").value),Number($("#releaseMonth").value),Number($("#releaseDay").value||0));readReleasePicker();};
$("#releaseYear").onchange=()=>{fillReleaseDays(Number($("#releaseYear").value),Number($("#releaseMonth").value),Number($("#releaseDay").value||0));readReleasePicker();};
$("#releaseDateDone").onclick=()=>{readReleasePicker();setReleaseDateOpen(false);};
$("#releaseDateClear").onclick=clearReleaseDate;
document.addEventListener("click",e=>{const picker=$("#releaseDatePicker");if(picker&&!picker.hidden&&!e.target.closest(".release-date-wrap"))setReleaseDateOpen(false);});
document.addEventListener("keydown",e=>{if(e.key==="Escape")setReleaseDateOpen(false);});
$("#manageSearch").addEventListener("input",()=>{clearTimeout(manageSearchTimer);manageSearchTimer=setTimeout(()=>{manageState.query=$("#manageSearch").value;manageState.page=1;renderManage();},140);});
$("#manageTabs").addEventListener("click",e=>{const b=e.target.closest("[data-manage-category]");if(!b)return;manageState.category=b.dataset.manageCategory;manageState.page=1;renderManage();});
$("#managePagination").addEventListener("click",e=>{const total=Math.max(1,Math.ceil(filteredManage().length/MANAGE_PAGE_SIZE));paginationClick(e,manageState.page,total,p=>{manageState.page=p;renderManage();});});
$("#draftPagination").addEventListener("click",e=>{const drafts=state.videos.filter(v=>!Number(v.published));const total=Math.max(1,Math.ceil(drafts.length/MANAGE_PAGE_SIZE));paginationClick(e,draftPage,total,p=>{draftPage=p;renderDrafts();});});
const openCard=e=>{const card=e.target.closest(".post-card");if(card)openPostCard(card.dataset.id);};
const openCardKey=e=>{if((e.key==="Enter"||e.key===" ")&&e.target.classList.contains("post-card")){e.preventDefault();openPostCard(e.target.dataset.id);}};
$("#managedList").addEventListener("click",openCard);$("#managedList").addEventListener("keydown",openCardKey);
$("#draftList").addEventListener("click",openCard);$("#draftList").addEventListener("keydown",openCardKey);
updatePreview();restoreStudioRoute();}
init();