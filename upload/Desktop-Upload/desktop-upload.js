/* Upload Studio core: auth, data, render, badges/date/country, publish. Loaded first. Other upload/*.js share this scope. */
"use strict";
const $=id=>document.getElementById(id);
/* Dropdown component (design 02 Apple Frosted, /dropdown/). Quality is a
   closed dropdown; Category is a free-text combobox — typing a new
   category must keep working. */
const QUALITIES=["4K WEB-DL","WEB-DL","WEBRip","BluRay","HDRip","HDTC","HDCAM","Hall Print","IMAX","HDTV","DVDRip","CAMRip"];
const qualityDropdown=DRMDropdown.create($("fQuality"),{label:"Quality",options:QUALITIES.map(q=>({value:q,label:q})),value:"WEB-DL",onChange:()=>{manualQuality=true;render();}});
const categoryCombo=DRMDropdown.combobox($("fCategory"),{label:"Category"});
function toast(msg,type){if(window.DRMToast)DRMToast.show(msg,type||"success");}

/* auth gating */
let myRole="";
/* Auth gate: only a CONFIRMED non-staff answer leaves /upload. A
   network/parse failure retries — bouncing staff home on a flaky
   fetch made the page look broken ("nobody can upload"). */
(function gateUpload(attempt){
 fetch("/api/auth/me",{credentials:"same-origin",cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("auth "+r.status);return r.json();}).then(me=>{
  if(!me.authenticated||!me.user||(me.user.role!=="owner"&&me.user.role!=="admin"&&me.user.role!=="moderator"))location.replace("/");
  else{myRole=me.user.role;fillUpProfile(me.user);refreshUpInbox();setInterval(refreshUpInbox,30000);}
 }).catch(()=>{if(attempt<4)setTimeout(()=>gateUpload(attempt+1),800*(attempt+1));else toast("Could not verify your login — check connection and reload.","warning");});
})(0);
function refreshUpInbox(){fetch("/api/messages/unread-count",{credentials:"same-origin"}).then(r=>r.json()).then(d=>{var b=document.getElementById("upInboxBadge");if(!b)return;var n=Number(d.unread||0);b.hidden=n<=0;b.textContent=n>99?"99+":String(n);}).catch(()=>{});}
function fillUpProfile(user){var labels={owner:"Owner",moderator:"Moderator",admin:"Admin",user:"Member"};var rb=document.getElementById("upRole");if(rb&&labels[user.role]){rb.hidden=false;rb.textContent=labels[user.role];rb.className="up-role "+user.role;}
 fetch("/api/profile",{credentials:"same-origin",cache:"no-store"}).then(r=>r.json()).then(d=>{var p=d.profile||{};var name=(p.full_name||user.username||"U").trim();document.getElementById("upFullName").textContent=p.full_name||"Profile not completed";document.getElementById("upUsername").textContent=user.username?"@"+user.username:"";if(p.avatar_url){var im=document.createElement("img");im.src=p.avatar_url;im.alt="";document.getElementById("upAvatar").innerHTML="";document.getElementById("upAvatar").appendChild(im);}if(p.avatar_url){var hi=document.getElementById("headerProfileAvatar");if(hi){hi.src=p.avatar_url;}}document.getElementById("upBio").textContent=p.bio||"Not added yet";document.getElementById("upDob").textContent=p.date_of_birth||"Not added";document.getElementById("upGender").textContent=({female:"Female",male:"Male",non_binary:"Non-binary",prefer_not_to_say:"Prefer not to say"})[p.gender]||"Not specified";document.getElementById("upLocation").textContent=p.location||"Not added";document.getElementById("upEmail").textContent=user.email||"\u2014";if(p.full_name)document.getElementById("upViewProfile").firstChild.textContent="View Profile ";}).catch(()=>{});}
function upToggleDrawer(which,open){var menu=document.querySelector(".up-menu"),prof=document.querySelector(".up-profile"),bd=document.getElementById("upBackdrop");var target=which==="menu"?menu:prof,other=which==="menu"?prof:menu;other.classList.remove("is-open");var willOpen=open!==undefined?open:!target.classList.contains("is-open");target.classList.toggle("is-open",willOpen);document.body.classList.toggle("up-menu-open",menu.classList.contains("is-open"));document.body.classList.toggle("up-profile-open",prof.classList.contains("is-open"));var anyOpen=menu.classList.contains("is-open")||prof.classList.contains("is-open");bd.hidden=!anyOpen;bd.classList.toggle("is-open",anyOpen);document.body.style.overflow=(anyOpen&&window.innerWidth>760)?"hidden":"";}
document.getElementById("menuToggle")?.addEventListener("click",function(){upToggleDrawer("menu");});
document.getElementById("profileMenuToggle")?.addEventListener("click",function(){upToggleDrawer("profile");});
document.getElementById("upProfileClose")?.addEventListener("click",function(){upToggleDrawer("profile",false);});
document.getElementById("upBackdrop")?.addEventListener("click",function(){upToggleDrawer("menu",false);upToggleDrawer("profile",false);});
document.addEventListener("keydown",function(e){if(e.key==="Escape"){upToggleDrawer("menu",false);upToggleDrawer("profile",false);}});
document.getElementById("upLogout").addEventListener("click",function(){fetch("/api/auth/logout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({})}).then(function(){location.replace("/");}).catch(function(){location.replace("/");});});

/* data */
const MOVIES={
"Magadheera":{title:"Magadheera",year:2009,country:"India",flag:"🇮🇳",genre:"Action, Fantasy, Romance",rating:"7.7",date:"2009-07-31",dateLong:"31 July 2009",dur:"2h 46m",actor:"Ram Charan",quality:"WEB-DL",poster:""},
"RRR":{title:"RRR",year:2022,country:"India",flag:"🇮🇳",genre:"Action, Drama",rating:"7.8",date:"2022-03-25",dateLong:"25 March 2022",dur:"3h 7m",actor:"Ram Charan",quality:"WEB-DL",poster:""},
"Dune":{title:"Dune",year:2021,country:"USA",flag:"🇺🇸",genre:"Sci-Fi, Adventure",rating:"8.0",date:"2021-10-22",dateLong:"22 October 2021",dur:"2h 35m",actor:"Timothée Chalamet",quality:"4K WEB-DL",poster:""},
"Toofan":{title:"Toofan",year:2024,country:"Bangladesh",flag:"🇧🇩",genre:"Action, Crime",rating:"7.5",date:"2024-06-28",dateLong:"28 June 2024",dur:"2h 23m",actor:"Shakib Khan",quality:"WEB-DL",poster:""},
"Parasite":{title:"Parasite",year:2019,country:"South Korea",flag:"🇰🇷",genre:"Thriller, Drama",rating:"8.5",date:"2019-05-30",dateLong:"30 May 2019",dur:"2h 12m",actor:"Song Kang-ho",quality:"BluRay",poster:""}};
const ACTORS=["Ram Charan","N. T. Rama Rao Jr.","Prabhas","Allu Arjun","Mahesh Babu","Pawan Kalyan","Vijay","Rajinikanth","Kamal Haasan","Shah Rukh Khan","Salman Khan","Aamir Khan","Ranbir Kapoor","Hrithik Roshan","Akshay Kumar","Ajay Devgn","Ranveer Singh","Ayushmann Khurrana","Vicky Kaushal","Timothée Chalamet","Leonardo DiCaprio","Brad Pitt","Tom Cruise","Robert Downey Jr.","Chris Hemsworth","Song Kang-ho","Lee Jung-jae","Shakib Khan","Chanchal Chowdhury"];
const LANGS=["Hindi","Telugu","Tamil","Malayalam","Kannada","Bengali","English","Urdu","Punjabi","Marathi","Korean"];
const FMTS=["ORG","DD5.1","DD2.0","DS4K","AAC 2.0"];
const COUNTRIES={"India":"🇮🇳","Bangladesh":"🇧🇩","USA":"🇺🇸","United Kingdom":"🇬🇧","South Korea":"🇰🇷","Japan":"🇯🇵","China":"🇨🇳","Pakistan":"🇵🇰","Nepal":"🇳🇵","Sri Lanka":"🇱🇰","Thailand":"🇹🇭","Indonesia":"🇮🇩","Vietnam":"🇻🇳","Philippines":"🇵🇭","Malaysia":"🇲🇾","Singapore":"🇸🇬","Australia":"🇦🇺","Canada":"🇨🇦","France":"🇫🇷","Germany":"🇩🇪","Italy":"🇮🇹","Spain":"🇪🇸","Russia":"🇷🇺","Turkey":"🇹🇷","Iran":"🇮🇷","Iraq":"🇮🇶","Egypt":"🇪🇬","Nigeria":"🇳🇬","Kenya":"🇰🇪","Brazil":"🇧🇷","Mexico":"🇲🇽"};
const HUES=["#7a4a1f","#1f4a6b","#5b2a6b","#1f6b4a","#6b1f2a","#2a3a6b","#6b5b1f","#3a2a4a"];
const EMPTY_MOVIE={title:"",year:"",country:"",flag:"",genre:"",rating:"",date:"",dateLong:"",dur:"",actor:"",quality:"WEB-DL",poster:"",actorPhoto:"",tmdbActor:"",cast:[],overview:""};
/* Edit mode: /upload?edit=<card id> from the detail pen. Fields
   prefill from the card (or its pending edit), button says Update,
   submit PUTs instead of POSTing a new upload. */
const EDIT_ID=new URLSearchParams(location.search).get("edit")||"";
const state={movie:Object.assign({},EMPTY_MOVIE),titleBadge:false,posterBadge:false,langs:[],fmts:{},poster:"",origDate:"",origDateLong:"",altSel:0,uploadedAt:null,uploadedPending:false,uploading:false,redirecting:false,uncut:false,categoryManual:false,categoryDetected:""};
let photos={};try{photos=JSON.parse(localStorage.getItem("drm-upload-actor-photos")||"{}");}catch(e){photos={};}

function hueFor(name){let h=0;for(const c of name)h=(h*31+c.charCodeAt(0))%997;return HUES[h%HUES.length];}

function fmtDateLong(iso){const d=new Date(iso+"T00:00:00");if(isNaN(d))return iso;return d.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});}
function renderUploadedNote(){const row=$("uploadedRow"),n=$("uploadedNote"),c=$("queuedContact");if(!row||!n)return;if(!state.uploadedAt){row.hidden=true;n.textContent="";if(c)c.hidden=true;return;}n.textContent=(state.uploadedPending?"Queued ":"Uploaded ")+DRMUtils.timeAgo(state.uploadedAt,{unit:"ms",style:"long"})+" · "+new Date(state.uploadedAt).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});row.hidden=false;if(c)c.hidden=!state.uploadedPending;}
setInterval(()=>{if(state.uploadedAt)renderUploadedNote();},30000);

/* final title + progress + checks */
function baseName(){const v=$("titleInput").value.trim();return v.replace(/\s*\(\d{4}\)\s*$/,"")||state.movie.title;}
function yearOf(){const m=$("titleInput").value.match(/\((\d{4})\)/);return m?m[1]:state.movie.year;}
function buildFinal(){
  const name=baseName(),year=yearOf(),langs=state.langs,q=qualityDropdown.value;
  if(!name)return "";
  let t=name+(year?" ("+year+")":"");
  if(state.uncut)t+=" UNCUT";
  if(langs.length===2)t+=" Dual Audio";else if(langs.length>=3)t+=" Multi Audio";
  if(langs.length){const primary=langs.includes("Hindi")?"Hindi":langs[0];t+=" - "+primary+" "+(state.fmts[primary]||"ORG");}
  t+=" - "+q;return t;
}
function effTitle(){return state.finalOverride||buildFinal();}
function render(){
  const fin=effTitle();
  if(document.activeElement!==$("finalTitle")&&state.finalOverride==null)$("finalTitle").value=fin||"";
  $("cardTitle").textContent=fin||"Your final title will appear here";
  $("posterTitle").textContent=baseName()?baseName().toUpperCase():"—";
  $("posterYear").textContent=yearOf()||"";
  $("posterDur").textContent=state.movie.dur||"";
  $("posterQuality").textContent=qualityDropdown.value;
  $("posterRating").textContent=state.movie.rating?"★ "+state.movie.rating:"★ —";
  const actor=$("fActor").value.trim()||"—";
  $("actorName").textContent=actor;
  const flag=$("flagIcon").textContent,country=$("fCountry").value.trim();
  if(baseName()||country||$("fGenre").value.trim()||$("fDate").value){$("cardMeta").innerHTML='<span data-view="desktop">'+DRMUtils.esc(flag+" "+country+" · "+$("fGenre").value)+"<br>"+DRMUtils.esc(($("fDate").value?fmtDateLong($("fDate").value):"—")+" · "+(state.movie.dur||"—")+" · IMDb ★ "+(state.movie.rating||"—"))+'</span><span data-view="mobile">'+DRMUtils.esc([yearOf(),$("fGenre").value.trim(),(country?country+" "+flag:""),state.langs.join(", ")].filter(Boolean).join(" · "))+"</span>";}
  else{$("cardMeta").innerHTML='<span data-view="desktop">Add a title to see the card preview.</span>';}
  const pmm=$("posterMetaMob");if(pmm)pmm.textContent=[yearOf(),state.movie.dur,($("fCategory").value.trim()||"Movie")].filter(Boolean).join(" · ");
  $("langLabel").textContent=state.langs.length?state.langs.join(", "):"Pick languages";
  /* badges */
  $("titleBadge").classList.toggle("on",state.titleBadge);
  $("posterBadge").classList.toggle("on",state.posterBadge);
  const tn=$("titleNote");
  if(state.titleBadge){tn.textContent="✓ Title confirmed.";tn.classList.add("on");}else{tn.textContent="Got the right title? Turn on the blue badge beside it.";tn.classList.remove("on");}
  /* checks */
  const checks=[["Title verified",state.titleBadge],["Poster verified",state.posterBadge],["Languages picked",state.langs.length>0]];
  /* 9A: Ready is honest — any invalid link/trailer row replaces the
     green Ready chip with the fix-it chip and locks Upload. */
  const linkErrs=uploadLinkErrors();
  renderLinkErrors(linkErrs);
  $("checks").innerHTML=checks.map(c=>'<span class="check'+(c[1]?" ok":"")+'">'+(c[1]?"✓ ":"")+c[0]+"</span>").join("")+(linkErrs.length?'<span class="check bad">⚠ Fix the highlighted link</span>':state.titleBadge&&state.posterBadge?(hasVideoLink()?'<span class="check ok">'+(window.innerWidth<=760?'✓ Ready — '+Object.keys(collectVideoLinks()).length+' link'+(Object.keys(collectVideoLinks()).length===1?"":"s")+' added':'✓ Ready to upload')+'</span>':'<span class="check">Add at least one video link</span>'):'<span class="check">Both blue badges unlock Upload Now</span>');
  $("publishBtn").disabled=state.uploading||state.redirecting||linkErrs.length>0||!(state.titleBadge&&state.posterBadge&&hasVideoLink());
  /* progress: title badge 20 + poster badge 20 + languages 15 + actor 10 + genre+country+date 10 + video link 25 = 100. No free points — 100% needs a video link. */
  let p=0;if(state.titleBadge)p+=20;if(state.posterBadge)p+=20;if(state.langs.length)p+=15;if(actor&&actor!=="—")p+=10;
  if($("fGenre").value.trim()&&country&&$("fDate").value)p+=10;
  if(hasVideoLink()&&!uploadLinkErrors().length)p+=25;
  $("progPct").textContent=p+"%";$("progFill").style.width=p+"%";
  $("publishBtn").classList.toggle("ready",p===100);
  $("uncutBtn").classList.toggle("on",!!state.uncut);$("uncutBtn").setAttribute("aria-pressed",String(!!state.uncut));
  if(state.uploadedAt){$("publishBtn").textContent=state.uploadedPending?"Queued":(EDIT_ID?"Updated":"Uploaded");$("publishBtn").disabled=true;renderUploadedNote();}
  else{$("publishBtn").textContent=EDIT_ID?"Update":"Upload Now";}
  /* avatar */
  const av=$("avatarBtn"),ph=photos[actor]||state.movie.actorPhoto;
  if(ph){av.innerHTML='<img src="'+DRMUtils.esc(ph)+'" alt=""><span class="pen">✎</span>';}
  else{av.innerHTML='<img src="/assets/icons/default-avatar.svg" alt="">'+'<span class="pen">✎</span>';av.style.background="";}
  $("cropPh").innerHTML='<img src="/assets/icons/default-avatar.svg" alt="" style="width:100%;height:100%;object-fit:cover">';
  /* poster */
  const box=$("posterBox");
  let img=box.querySelector("img.posterimg");
  if(state.poster){if(!img){img=document.createElement("img");img.className="posterimg";box.prepend(img);}img.src=state.poster;$("posterPh").hidden=true;}
  else{if(img)img.remove();$("posterPh").hidden=false;$("posterPh").textContent=(baseName()[0]||"M").toUpperCase();box.style.background="linear-gradient(160deg,"+hueFor(baseName())+",#171c24)";}
  updateSteps();
  queueDraftSave();
}
function applyMovie(m,poster,verified){
  state.movie=Object.assign({},state.movie,m);
  if(poster)state.poster=poster;
  state.titleBadge=false;state.posterBadge=false;state.titleVerified=!!verified;state.postersArrived=!!poster;state.postersPending=!poster;state.finalOverride=null;state.categoryManual=false;state.categoryDetected="";const ch=$("categoryHint");if(ch){ch.className="hint";ch.textContent="";}state.movie.actorPhoto=m.actorPhoto||"";state.movie.tmdbActor="";state.movie.cast=Array.isArray(m.cast)?m.cast:[];state.movie.overview=m.overview||"";$("fCategory").value="Movie";state.uncut=false;state.manualFmt={};state.manualLangOff={};state.langSource=null;state.qualitySource=null;manualQuality=false;
  state.origDate=m.date;state.origDateLong=m.dateLong;
  $("titleInput").value=m.title+" ("+m.year+")";
  $("fDate").value=m.date;qualityDropdown.value=m.quality||"WEB-DL";
  $("fCountry").value=m.country;$("flagIcon").textContent=m.flag||"🏳️";
  $("fGenre").value=m.genre;$("fActor").value=m.actor;
  checkCountry();updateOrigNote();fetchAlts();fetchMovieDetails(m.title,m.year);render();updateTitleWarn();
}
/* category: dropdown from /api/categories + type a new one (created on upload) */
function slugifyCategory(v){return String(v||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,50).replace(/-+$/,"");}
async function loadCategories(){
  const seeds=[{slug:"movie",name:"Movie"},{slug:"anime",name:"Anime"},{slug:"web-series",name:"Web Series"},{slug:"tv-show",name:"TV Show"},{slug:"documentary",name:"Documentary"}];
  let list=seeds;
  try{const r=await fetch("/api/categories",{credentials:"same-origin"});const d=await r.json();if(Array.isArray(d)&&d.length){const seen=new Set();list=[];for(const c of [...seeds,...d]){const slug=c.slug||slugifyCategory(c.name);if(!c.name||seen.has(slug))continue;seen.add(slug);list.push({slug,name:c.name});}}}catch(e){}
  categoryCombo.setSuggestions(list.map(c=>c.name));
}
loadCategories();
$("fCategory").addEventListener("input",()=>{state.categoryManual=true;const h=$("categoryHint");h.className="hint show";h.textContent="Category: "+($("fCategory").value.trim()||"—")+" (your choice)";render();});
let detSeq=0;
async function fetchMovieDetails(title,year){
  if(!title)return;const seq=++detSeq;
  try{
    const r=await fetch("/api/movie-details?q="+encodeURIComponent(title+(year?" ("+year+")":"")),{credentials:"same-origin"});
    const d=await r.json();if(seq!==detSeq||!d.found)return;
    if(d.release_date){$("fDate").value=d.release_date;state.origDate=d.release_date;state.origDateLong=d.dateLong||d.release_date;state.movie.date=d.release_date;state.movie.dateLong=d.dateLong||"";}
    if(d.country){$("fCountry").value=d.country;if(d.flag)$("flagIcon").textContent=d.flag;state.movie.country=d.country;state.movie.flag=d.flag||"";}
    if(d.genre){$("fGenre").value=d.genre;state.movie.genre=d.genre;}
    if(d.runtime)state.movie.dur=Math.floor(d.runtime/60)+"h "+(d.runtime%60)+"m";
    if(d.imdbRating)state.movie.rating=String(d.imdbRating);
    if(Array.isArray(d.languages)&&d.languages.length){const known=LANGS.filter(l=>d.languages.some(x=>String(x).toLowerCase()===l.toLowerCase())&&!(state.manualLangOff||{})[l]);if(known.length){let added=false;known.forEach(l=>{if(!state.langs.includes(l)){state.langs.push(l);added=true;}if(!state.fmts[l])state.fmts[l]="ORG";});if(added){renderLangs();$("langPanel").classList.add("open");}}}
    if(d.actor){if(!$("fActor").value.trim()){$("fActor").value=d.actor;state.movie.actor=d.actor;}if($("fActor").value.trim()===d.actor){state.movie.tmdbActor=d.actor;state.movie.actorPhoto=d.actorPhoto||"";}}
    if(Array.isArray(d.cast))state.movie.cast=d.cast;
    if(d.overview)state.movie.overview=d.overview;
    if(d.suggested_category&&d.suggested_category.name){state.categoryDetected=d.suggested_category.name;if(!state.categoryManual){$("fCategory").value=d.suggested_category.name;const h=$("categoryHint");h.className="hint show";h.textContent="Detected category: "+d.suggested_category.name+" — change it any time, or type a new category.";}}
    updateOrigNote();render();
  }catch(e){}
}


/* badges */
$("titleBadge").addEventListener("click",()=>{state.titleBadge=!state.titleBadge;if(state.titleBadge){state.titleVerified=true;if(!$("fDate").value||!$("fCountry").value.trim()||!$("fGenre").value.trim())fetchMovieDetails(baseName(),yearOf());}updateTitleWarn();render();});
$("posterBadge").addEventListener("click",()=>{state.posterBadge=!state.posterBadge;render();});

/* 8A Frosted Step Rail (gallery uiux-errors-10c): 1 Title,
   2 Video Links, 3 Details, 4 Languages, 5 Cast, 6 Upload — the
   same numbering as the panel headings. Done = the step's real
   completion check (same criteria as the progress %); current =
   first unfinished step, or the step last clicked. Click scrolls
   to the section, flashes it (gallery .panel.flash) and focuses
   its first field. One DOM/logic set serves desktop + mobile. */
let upStepClicked=null;
function updateSteps(){
  const linksOk=hasVideoLink()&&!uploadLinkErrors().length;
  const done=[state.titleBadge,linksOk,
    !!($("fGenre").value.trim()&&$("fCountry").value.trim()&&$("fDate").value),
    state.langs.length>0,!!$("fActor").value.trim(),
    !!(state.titleBadge&&state.posterBadge&&linksOk)];
  const firstOpen=done.indexOf(false);
  const cur=upStepClicked!==null?upStepClicked:(firstOpen===-1?5:firstOpen);
  document.querySelectorAll(".up-step").forEach((b,i)=>{
    b.classList.toggle("done",done[i]);
    b.classList.toggle("cur",i===cur);
    if(i===cur)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current");
    b.querySelector("b").textContent=done[i]?"✓":String(i+1);
  });
}
document.querySelectorAll("[data-goto]").forEach((b,i)=>b.addEventListener("click",()=>{
  upStepClicked=i;updateSteps();
  const el=$(b.dataset.goto);if(!el)return;
  el.scrollIntoView({behavior:"smooth",block:"start"});
  el.classList.add("flash");setTimeout(()=>el.classList.remove("flash"),700);
  const f=$(b.dataset.focus);if(f)f.focus({preventScroll:true});
}));
/* Ctrl+K */
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();titleInput.focus();titleInput.select();}});

/* date */
function updateOrigNote(){
  const changed=$("fDate").value!==state.origDate;
  $("origText").innerHTML='<span data-view="desktop">Original release: '+DRMUtils.esc(state.origDateLong)+'</span><span data-view="mobile">Original: '+DRMUtils.esc(state.origDateLong)+"</span>";
  $("origNote").classList.toggle("show",changed||document.activeElement===$("fDate"));
}
$("fDate").addEventListener("input",()=>{updateOrigNote();render();});
$("fDate").addEventListener("focus",updateOrigNote);
$("fDate").addEventListener("blur",updateOrigNote);
$("restoreDate").addEventListener("click",()=>{$("fDate").value=state.origDate;updateOrigNote();render();});
$("fGenre").addEventListener("input",render);

/* country */
/* lev() is defined in desktop-upload-automation.js (loaded next, same scope) */
function checkCountry(){
  const v=$("fCountry").value.trim(),hint=$("countryHint");
  if(!v){$("flagIcon").textContent="🏳️";hint.className="hint";hint.innerHTML="";render();return;}
  const exact=Object.keys(COUNTRIES).find(k=>k.toLowerCase()===v.toLowerCase());
  if(exact){$("flagIcon").textContent=COUNTRIES[exact];hint.className="hint";hint.innerHTML="";render();return;}
  let best=null,bd=99;for(const k of Object.keys(COUNTRIES)){const d=lev(v.toLowerCase(),k.toLowerCase());if(d<bd){bd=d;best=k;}}
  if(best&&bd<=3){$("flagIcon").textContent="🏳️";hint.className="hint show";hint.innerHTML='Did you mean <button type="button" id="fixCountry">'+COUNTRIES[best]+" "+DRMUtils.esc(best)+"</button>?";const fb=$("fixCountry");if(fb)fb.addEventListener("click",()=>{$("fCountry").value=best;$("flagIcon").textContent=COUNTRIES[best];hint.className="hint";hint.innerHTML="";render();});}
  else{$("flagIcon").textContent="🏳️";hint.className="hint err show";hint.textContent="That country name looks off — check the spelling.";}
  render();
}
$("fCountry").addEventListener("input",checkCountry);


/* video links: 7 qualities, vertical list, at least one required */
const LINK_FIELDS=[["480P","link480P"],["720P","link720P"],["720P HEVC","link720PHEVC"],["1080P","link1080P"],["1080P HEVC","link1080PHEVC"],["2K","link2K"],["4K","link4K"]];
/* 5A Unit Segment MB | GB (gallery uiux-errors-10f): the size
   field holds only the number, the segment holds the unit, and
   the stored string always carries both ("1.4 GB"). Existing
   values are parsed back: "700 MB" / "1.4GB" / "1.4 GiB" split
   into number + segment; a bare "1.4" keeps the segment's unit
   (the old unit-less save is fixed on the next save); anything
   unparseable is preserved verbatim, never dropped. */
function sizeUnitOf(input){
 const seg=input?.closest(".linksize-wrap")?.querySelector(".size-seg");
 return seg?.querySelector("button.on")?.dataset.unit||"GB";
}
function setSizeUnit(input,unit){
 const seg=input?.closest(".linksize-wrap")?.querySelector(".size-seg");
 if(!seg)return;
 seg.querySelectorAll("button").forEach(b=>{
  const on=b.dataset.unit===unit;
  b.classList.toggle("on",on);
  b.setAttribute("aria-pressed",String(on));
 });
}
function parseSize(raw){
 const m=String(raw||"").trim().match(/^~?\s*(\d+(?:[.,]\d+)?)\s*(MB|GB|MiB|GiB)?$/i);
 if(!m)return null;
 const unit=m[2]?({mb:"MB",mib:"MB",gb:"GB",gib:"GB"})[m[2].toLowerCase()]:null;
 return {num:m[1].replace(",","."),unit};
}
function setSizeValue(input,raw){
 if(!input)return;
 const p=parseSize(raw);
 if(p){input.value=p.num;if(p.unit)setSizeUnit(input,p.unit);}
 else input.value=String(raw||"");
}
function collectSize(input){
 const raw=(input?.value||"").trim();
 if(!raw)return "";
 const p=parseSize(raw);
 return p?p.num+" "+(p.unit||sizeUnitOf(input)):raw;
}
document.querySelectorAll(".size-seg button").forEach(b=>b.addEventListener("click",()=>{
 const input=b.closest(".linksize-wrap")?.querySelector(".linksize");
 if(input)setSizeUnit(input,b.dataset.unit);
}));
LINK_FIELDS.forEach(([,id])=>{
 const input=$("size"+id.slice(4));
 /* Typing/pasting a full "1.4 GB" normalises into number + segment. */
 input?.addEventListener("change",()=>setSizeValue(input,input.value));
});
function collectVideoLinks(){const out={};for(const [q,id] of LINK_FIELDS){const v=$(id).value.trim();if(v)out[q]={url:v,size:collectSize($("size"+id.slice(4)))};}return out;}
function hasVideoLink(){return Object.keys(collectVideoLinks()).length>0;}
/* 9A Inline Row Error (gallery uiux-errors-10e) + 2A-modified
   Trailer link: every non-empty link row is validated as it is
   typed; the invalid row gets the red frosted error under it and
   Ready/Upload stay locked until it is fixed. Trailer is optional,
   but a non-empty trailer must be a real YouTube video link. */
function videoLinkError(v){
 if(!v)return "";
 if(!/^https?:\/\//i.test(v))return "⚠ This link has no https:// — fix it here and try again.";
 let u;try{u=new URL(v);}catch(e){return "⚠ This link is not a valid URL — fix it here and try again.";}
 if(!u.hostname.includes("."))return "⚠ This link is not a valid URL — fix it here and try again.";
 return "";
}
function trailerLinkError(v){
 if(!v)return "";
 let u;try{u=new URL(v);}catch(e){return "⚠ Trailer link must be a YouTube link — youtube.com/watch?v=… or youtu.be/…";}
 const host=u.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/,"");
 const id=host==="youtu.be"?u.pathname.split("/").filter(Boolean)[0]
  :(host==="youtube.com"||host==="youtube-nocookie.com")
   ?(u.pathname==="/watch"?u.searchParams.get("v"):(u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/)||[])[1])
   :null;
 if(!id||!/^[A-Za-z0-9_-]{6,20}$/.test(id))return "⚠ Trailer link must be a YouTube link — youtube.com/watch?v=… or youtu.be/…";
 return "";
}
function uploadLinkErrors(){
 const errs=[];
 for(const [q,id] of LINK_FIELDS){const msg=videoLinkError($(id).value.trim());if(msg)errs.push({id,label:q,msg});}
 const tmsg=trailerLinkError($("trailerLink").value.trim());
 if(tmsg)errs.push({id:"trailerLink",label:"Trailer link",msg:tmsg});
 return errs;
}
function renderLinkErrors(errs){
 const byId=new Map((errs||uploadLinkErrors()).map(e=>[e.id,e.msg]));
 for(const id of [...LINK_FIELDS.map(x=>x[1]),"trailerLink"]){
  const input=$(id),box=$("error-"+id),msg=byId.get(id)||"";
  input.classList.toggle("invalid",!!msg);
  input.setAttribute("aria-invalid",msg?"true":"false");
  if(box){box.textContent=msg;box.hidden=!msg;}
 }
}
$("trailerLink").addEventListener("input",render);
LINK_FIELDS.forEach(([label,id])=>{$(id).addEventListener("input",()=>{render();renderLinkBadges(id,label);scheduleDuplicateCheck();});$(id).addEventListener("paste",()=>setTimeout(async()=>{await maybeFillTitleFromLink($(id).value,label);parseLinkText($(id).value,label);render();renderLinkBadges(id,label);},0));$(id).addEventListener("change",async()=>{if(!$(id).value.trim()){if(state.langSource===label)state.langSource=null;if(state.qualitySource===label)state.qualitySource=null;}await maybeFillTitleFromLink($(id).value,label);parseLinkText($(id).value,label);render();renderLinkBadges(id,label);scheduleDuplicateCheck();});});

/* 9A Live Duplicate Radar (gallery uiux-errors-10b), shared by the
   desktop + mobile views (one DOM, one handler): empty form stays
   neutral Waiting — never a false green "No duplicate found".
   Entered links debounce to POST /api/videos/duplicate-check
   {links, exclude_id} -> {results:[{url,duplicate,title,quality}]};
   the green clear shows only after that real check passes for
   every entered link. A failed/incomplete check is never clear. */
let dupTimer=null,dupSeq=0;
function dupRender(kind,chip,text){
 const el=$("dupRadar");if(!el)return;
 el.className="dup-radar"+(kind?" "+kind:"");
 el.innerHTML='<span class="dup-chip">'+DRMUtils.esc(chip)+'</span><span class="dup-text">'+DRMUtils.esc(text)+"</span>";
 if(kind!=="bad"){$("dupFound").hidden=true;$("dupFound").innerHTML="";}
}
function dupLinkUrls(){
 return LINK_FIELDS.map(([,id])=>$(id).value.trim()).filter(v=>/^https?:\/\/\S+$/i.test(v));
}
function scheduleDuplicateCheck(){
 clearTimeout(dupTimer);
 const urls=dupLinkUrls();
 const anyText=LINK_FIELDS.some(([,id])=>$(id).value.trim());
 if(!urls.length){
  dupSeq++; /* invalidate any in-flight check */
  dupRender("",anyText?"Waiting":"Waiting",anyText?"Finish the link (https://…) — duplicate check runs automatically.":"Add a video link — duplicate check runs automatically.");
  return;
 }
 dupRender("warn","Checking…","Checking "+urls.length+" link"+(urls.length===1?"":"s")+" against existing cards…");
 const seq=++dupSeq;
 dupTimer=setTimeout(()=>runDuplicateCheck(urls,seq),600);
}
async function runDuplicateCheck(urls,seq){
 try{
  const r=await fetch("/api/videos/duplicate-check",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({links:urls,exclude_id:EDIT_ID||null})});
  const d=await r.json().catch(()=>({}));
  if(seq!==dupSeq)return; /* links changed while checking */
  if(!r.ok)throw new Error(d.error||"Duplicate check failed.");
  const results=Array.isArray(d.results)?d.results:null;
  if(!results||results.length<urls.length)throw new Error("Duplicate check incomplete.");
  const dups=results.filter(x=>x&&x.duplicate);
  if(dups.length){
   const first=dups[0];
   dupRender("bad","Duplicate found","“"+(first.title||"An existing card")+"”"+(first.quality?" ("+first.quality+")":"")+" already uses this link."+(dups.length>1?" "+dups.length+" duplicate links in total.":""));
   $("dupFound").innerHTML=dups.map(x=>'<div class="dup-row"><div><b>'+DRMUtils.esc(x.title||"Existing card")+'</b><div class="dup-meta">'+DRMUtils.esc([x.quality,x.url].filter(Boolean).join(" · "))+"</div></div></div>").join("");
   $("dupFound").hidden=false;
  }else{
   dupRender("ok","No duplicate","Checked just now — no existing card uses "+(urls.length===1?"this link":"these links")+".");
  }
 }catch(e){
  if(seq!==dupSeq)return;
  dupRender("warn","Check failed","Duplicate check could not run — not cleared yet. Edit the link to retry.");
 }
}
scheduleDuplicateCheck();

/* publish / copy / reset */
$("publishBtn").addEventListener("click",async()=>{
  if(state.uploading||state.redirecting||$("publishBtn").disabled)return;
  if(!effTitle()){toast("Pick a title first.","warning");return;}
  if(effTitle().length>120){toast("Final title is too long (max 120 characters). Shorten it first.","warning");return;}
  if(($("fCategory").value.trim()||"Movie").length>50){toast("Category name is too long (max 50 characters).","warning");return;}
  const linkErrs=uploadLinkErrors();
  if(linkErrs.length){render();const first=$(linkErrs[0].id);first.scrollIntoView({behavior:"smooth",block:"center"});first.focus({preventScroll:true});return;}
  const btn=$("publishBtn");state.uploading=true;btn.disabled=true;btn.textContent=EDIT_ID?"Updating…":"Uploading…";
  let succeeded=false;
  try{
    const genre=$("fGenre").value.trim();
    const langs=state.langs.map(l=>l+" "+(state.fmts[l]||"ORG")).join(", ");
    const desc="Country: "+$("fCountry").value.trim()+" | Genre: "+(genre||"—")+" | Audio: "+(langs||"—")+" | Cast: "+$("fActor").value.trim()+(state.movie.dur?" | Runtime: "+state.movie.dur:"");
    const r=await fetch(EDIT_ID?"/api/admin/videos/"+encodeURIComponent(EDIT_ID):"/api/admin/videos",{method:EDIT_ID?"PUT":"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      title:effTitle(),
      category:$("fCategory").value.trim()||"Movie",
      category_name:$("fCategory").value.trim()||"Movie",
      category_slug:slugifyCategory($("fCategory").value)||"movie",
      thumbnail_url:state.poster||"",
      release_date:$("fDate").value||"",
      rating:parseFloat(state.movie.rating)||null,
      actor_name:$("fActor").value.trim(),
      actor_photo:(photos[$("fActor").value.trim()]||state.movie.actorPhoto||""),
      description:desc,
      storyline:state.movie.overview||"",
      runtime:state.movie.dur||"",
      cast:Array.isArray(state.movie.cast)?state.movie.cast.slice(0,8):[],
      video_links:collectVideoLinks(),
      trailer_url:$("trailerLink").value.trim()
    })});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(d.error||d.message||((EDIT_ID?"Update":"Upload")+" failed ("+r.status+")."));
    const pending=d.pending_edit===true||d.approval_status==="pending";
    succeeded=true;state.redirecting=true;try{localStorage.removeItem("drm-upload-draft");}catch(e){}
    state.uploadedAt=Date.now();state.uploadedPending=pending;
    $("pubTitle").textContent=EDIT_ID?(pending?"Update sent — Pending approval":d.unchanged?"No changes":"Updated — live now"):(pending?"Uploaded — Pending approval":"Uploaded — live now");
    $("pubText").textContent=(EDIT_ID
      ?(pending?"Your update to “"+effTitle()+"” is waiting for review. The live card stays as it is until a moderator approves."
        :d.unchanged?"Nothing was changed, so no approval is needed."
        :"“"+effTitle()+"” now shows the updated version.")
      :(pending
        ?"“"+effTitle()+"” is waiting for review. A moderator will approve your card."
        :"“"+effTitle()+"” is live on the site now."))+" Taking you to the homepage…";
    $("pubClose").textContent="Go to homepage";
    $("pubModal").classList.add("open");
    toast(EDIT_ID?(pending?"Update sent — pending approval.":"Updated — live now."):(pending?"Uploaded — pending approval.":"Uploaded — live now."));
  }catch(e){
    $("pubTitle").textContent=EDIT_ID?"Update failed":"Upload failed";
    $("pubText").textContent=String(e.message||e);
    $("pubClose").textContent="Close";
    $("pubModal").classList.add("open");
  }
  state.uploading=false;
  if(succeeded){
    /* Upload complete (published or pending accepted): keep the button
       locked so it cannot submit twice, show the success state briefly,
       then leave /upload for the homepage. Same shared logic, so mobile
       and PC behave identically. Failure never reaches here. */
    btn.disabled=true;render();
    setTimeout(()=>{location.href="/";},1600);
  }else{
    btn.textContent=EDIT_ID?"Update":"Upload Now";render();
  }
});
$("pubClose").addEventListener("click",()=>{if(state.redirecting)location.href="/";else $("pubModal").classList.remove("open");});
$("uncutBtn").addEventListener("click",()=>{state.uncut=!state.uncut;render();});
document.addEventListener("input",()=>{if(state.redirecting)return;if(state.uploadedAt){state.uploadedAt=null;state.uploadedPending=false;render();}},{capture:true});
$("queuedContactBtn").addEventListener("click",()=>{location.href="/?find-online=1";});
const pcb=$("pendingContactBtn");if(pcb)pcb.addEventListener("click",()=>{location.href="/?find-online=1";});
$("pubModal").addEventListener("click",e=>{if(e.target!==$("pubModal"))return;if(state.redirecting)location.href="/";else $("pubModal").classList.remove("open");});
$("finalTitle").addEventListener("input",()=>{const v=$("finalTitle").value;state.finalOverride=v.trim()?v.trim():null;render();});
$("reviveBtn").addEventListener("click",()=>{state.finalOverride=null;const t=buildFinal();$("finalTitle").value=t;render();toast(t?"Title revived — back to auto.":"Nothing to revive yet — add a title or a link first.");});
$("copyBtn").addEventListener("click",async()=>{const t=effTitle();try{await navigator.clipboard.writeText(t);toast("Title copied.");}catch(e){const ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");toast("Title copied.");}catch(_){toast(t);}ta.remove();}});


/* Draft autosave + 8B Recovery Card: every field and the exact
   automation state (poster, languages/formats, quality, badges,
   final-title override, poster rail) is saved as it changes. On
   return nothing is silently restored: a summary card offers
   Resume exact draft / Discard, and autosave stays paused while
   the card is up so the saved draft cannot be overwritten by the
   blank form behind it. A successful upload clears the draft. */
const DRAFT_KEY="drm-upload-draft";
let pendingDraft=null,draftSaveTimer=null;
function draftHasContent(d){
 if(!d)return false;
 const f=d.fields||{};
 if(d.poster||(Array.isArray(d.langs)&&d.langs.length))return true;
 return ["titleInput","finalTitle","fActor","fGenre","fCountry","fDate","trailerLink",...LINK_FIELDS.map(x=>x[1])].some(id=>String(f[id]||"").trim());
}
function captureDraft(){
 const fields={};
 document.querySelectorAll("input[id],textarea[id],select[id]").forEach(el=>{
  if(el.type==="file"||el.type==="password")return;
  fields[el.id]=el.type==="checkbox"?el.checked:el.value;
 });
 const sizeUnits={};LINK_FIELDS.forEach(([,id])=>{const input=$("size"+id.slice(4));if(input)sizeUnits[input.id]=sizeUnitOf(input);});
 return {savedAt:Date.now(),fields,sizeUnits,movie:state.movie,poster:state.poster,
  langs:state.langs,fmts:state.fmts,uncut:state.uncut,
  titleBadge:state.titleBadge,posterBadge:state.posterBadge,
  titleVerified:!!state.titleVerified,postersArrived:!!state.postersArrived,
  finalOverride:state.finalOverride??null,origDate:state.origDate,origDateLong:state.origDateLong,
  altSel:state.altSel,categoryManual:!!state.categoryManual,categoryDetected:state.categoryDetected||"",
  manualFmt:state.manualFmt||{},manualLangOff:state.manualLangOff||{},
  langSource:state.langSource||null,qualitySource:state.qualitySource||null,
  quality:qualityDropdown.value,
  manualQuality:typeof manualQuality!=="undefined"?manualQuality:false,
  railUrls:typeof railUrls!=="undefined"?railUrls.slice():[],
  flag:$("flagIcon").textContent,langPanelOpen:$("langPanel").classList.contains("open"),
  categoryHint:{cls:$("categoryHint").className,text:$("categoryHint").textContent}};
}
function saveDraft(){
 if(state.redirecting||EDIT_ID||pendingDraft)return;
 clearTimeout(draftSaveTimer);draftSaveTimer=null;
 const d=captureDraft();
 try{
  if(draftHasContent(d))localStorage.setItem(DRAFT_KEY,JSON.stringify(d));
  else localStorage.removeItem(DRAFT_KEY);
 }catch(e){}
}
function queueDraftSave(){
 if(state.redirecting||EDIT_ID||pendingDraft)return;
 clearTimeout(draftSaveTimer);draftSaveTimer=setTimeout(saveDraft,150);
}
function draftAge(savedAt){
 const ms=Date.now()-Number(savedAt||0);
 if(!savedAt||ms<60000)return "Saved draft";
 const m=Math.floor(ms/60000);if(m<60)return m+"m ago";
 const h=Math.floor(m/60);if(h<24)return h+"h ago";
 return Math.floor(h/24)+"d ago";
}
function applyDraft(d){
 Object.entries(d.fields||{}).forEach(([id,v])=>{const el=document.getElementById(id);if(!el||el.type==="file"||el.type==="password")return;if(el.type==="checkbox")el.checked=!!v;else el.value=v;});
 /* 5A: split any stored "700 MB" into number + segment; a saved
    segment unit wins over the parsed one for number-only drafts. */
 LINK_FIELDS.forEach(([,id])=>{const input=$("size"+id.slice(4));if(!input)return;setSizeValue(input,input.value);const u=(d.sizeUnits||{})[input.id];if(u==="MB"||u==="GB")setSizeUnit(input,u);});
 if(d.movie)state.movie=Object.assign({},EMPTY_MOVIE,d.movie);
 state.poster=d.poster||"";
 state.langs=Array.isArray(d.langs)?d.langs.slice():[];
 state.fmts=d.fmts||{};state.uncut=!!d.uncut;
 state.titleBadge=!!d.titleBadge;state.posterBadge=!!d.posterBadge;
 state.titleVerified=!!d.titleVerified;state.postersArrived=!!d.postersArrived;state.postersPending=false;
 state.finalOverride=d.finalOverride??null;
 state.origDate=d.origDate||"";state.origDateLong=d.origDateLong||"";
 state.altSel=d.altSel||0;state.categoryManual=!!d.categoryManual;state.categoryDetected=d.categoryDetected||"";
 state.manualFmt=d.manualFmt||{};state.manualLangOff=d.manualLangOff||{};
 state.langSource=d.langSource||null;state.qualitySource=d.qualitySource||null;
 if(d.quality)qualityDropdown.value=d.quality;
 if(typeof manualQuality!=="undefined")manualQuality=!!d.manualQuality;
 if(typeof railUrls!=="undefined"&&Array.isArray(d.railUrls)){railUrls=d.railUrls.slice();if(typeof renderAltRail==="function")renderAltRail();}
 if(d.flag)$("flagIcon").textContent=d.flag;
 $("langPanel").classList.toggle("open",d.langPanelOpen!==false);
 if(d.categoryHint){$("categoryHint").className=d.categoryHint.cls||"hint";$("categoryHint").textContent=d.categoryHint.text||"";}
 if(typeof renderLangs==="function")renderLangs();
 LINK_FIELDS.forEach(([label,id])=>{if(typeof renderLinkBadges==="function")renderLinkBadges(id,label);});
 checkCountry();updateOrigNote();
 if(typeof updateTitleWarn==="function")updateTitleWarn();
 render();scheduleDuplicateCheck();
}
function showDraftRecovery(d){
 pendingDraft=d;
 const f=d.fields||{};
 const title=String(f.titleInput||"").trim()||(d.movie&&d.movie.title)||String(f.finalTitle||"").trim()||"Untitled draft";
 const langs=(Array.isArray(d.langs)?d.langs:[]).map(l=>l+" "+((d.fmts||{})[l]||"ORG")).join(", ");
 const links=[...LINK_FIELDS.filter(([,id])=>String(f[id]||"").trim()).map(([q])=>q+" ✓"),...(String(f.trailerLink||"").trim()?["Trailer ✓"]:[])].join(" • ");
 const card=document.createElement("section");
 card.className="draft-recovery";card.id="draftRecovery";card.setAttribute("aria-live","polite");
 card.innerHTML='<div class="draft-recovery-head"><b>Unfinished draft found</b><span class="draft-recovery-pill">'+DRMUtils.esc(draftAge(d.savedAt))+'</span></div>'
  +'<div class="draft-recovery-summary">'
  +(d.poster?'<div class="draft-recovery-poster"><img src="'+DRMUtils.esc(d.poster)+'" alt=""></div>'
            :'<div class="draft-recovery-poster">'+DRMUtils.esc((title[0]||"M").toUpperCase())+'</div>')
  +'<div class="draft-recovery-meta"><b>'+DRMUtils.esc(title)+'</b><br>'
  +DRMUtils.esc((langs||"No language picked")+" • "+(d.quality||"WEB-DL"))+'<br>'
  +DRMUtils.esc(links?"Link: "+links:"No link yet")+'</div></div>'
  +'<div class="draft-recovery-actions"><button type="button" class="draft-recovery-btn green" id="draftResume">Resume exact draft</button>'
  +'<button type="button" class="draft-recovery-btn ghost" id="draftDiscard">Discard</button></div>';
 const main=document.querySelector(".studio-main");
 main.insertBefore(card,main.querySelector(".head"));
 $("draftResume").addEventListener("click",()=>{
  const draft=pendingDraft;pendingDraft=null;card.remove();
  applyDraft(draft);saveDraft();
 });
 $("draftDiscard").addEventListener("click",()=>{
  pendingDraft=null;card.remove();
  try{localStorage.removeItem(DRAFT_KEY);}catch(e){}
 });
}
function checkDraftRecovery(){
 if(EDIT_ID)return;
 let d=null;try{d=JSON.parse(localStorage.getItem(DRAFT_KEY)||"null");}catch(e){}
 if(!draftHasContent(d)){if(d)try{localStorage.removeItem(DRAFT_KEY);}catch(e){}return;}
 showDraftRecovery(d);
}
document.addEventListener("input",queueDraftSave);
document.addEventListener("change",queueDraftSave);
document.addEventListener("click",()=>setTimeout(queueDraftSave,0));
window.addEventListener("pagehide",saveDraft);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")saveDraft();});
checkDraftRecovery();

/* 8A Frosted Loading Veil (gallery uiux-errors-10g): edit form
   locked (inert + frosted veil, ring counting to 90% while the
   fetch runs, 100% on arrival) until prefill is fully applied —
   early typing can never be overwritten. Failure keeps the lock
   and offers Retry / Back; the form never opens half-loaded. */
let editVeilTimer=null,editVeilPct=0;
function editVeilSetPct(p){
 editVeilPct=p;
 const ring=$("editVeilRing"),pct=$("editVeilPct");
 if(ring)ring.style.setProperty("--p",p+"%");
 if(pct)pct.textContent=p+"%";
}
function editVeilSetLocked(locked){
 document.querySelectorAll(".studio > .rail,.studio > .studio-main,.studio > .prev-wrap").forEach(el=>{el.inert=locked;});
 document.querySelector(".studio")?.setAttribute("aria-busy",String(locked));
}
function editVeilLock(){
 const veil=$("editVeil");if(!veil)return;
 veil.hidden=false;veil.classList.remove("off");
 $("editVeilRetry").hidden=$("editVeilBack").hidden=true;
 $("editVeilMsg").textContent="Loading card data…";
 editVeilSetLocked(true);
 editVeilSetPct(0);clearInterval(editVeilTimer);
 editVeilTimer=setInterval(()=>{editVeilSetPct(Math.min(90,editVeilPct+5));if(editVeilPct>=90)clearInterval(editVeilTimer);},55);
}
function editVeilUnlock(){
 clearInterval(editVeilTimer);editVeilSetPct(100);
 const veil=$("editVeil");
 editVeilSetLocked(false);
 if(!veil)return;
 veil.classList.add("off");
 setTimeout(()=>{veil.hidden=true;veil.classList.remove("off");},400);
}
function editVeilFail(){
 clearInterval(editVeilTimer);
 $("editVeilMsg").textContent="⚠ Card data didn't load — network problem";
 $("editVeilRetry").hidden=$("editVeilBack").hidden=false;
 /* Lock stays on: Retry re-runs the prefill, Back leaves. */
}
$("editVeilRetry")?.addEventListener("click",()=>loadEditCard());
$("editVeilBack")?.addEventListener("click",()=>{if(history.length>1)history.back();else location.href="/";});

/* Edit-mode prefill: every field from the card (or its pending
   edit), badges on so Update is ready, final title = stored title. */
async function loadEditCard(){
 if(!EDIT_ID)return;
 editVeilLock();
 try{
  const r=await fetch("/api/admin/videos/"+encodeURIComponent(EDIT_ID)+"/edit-data",{credentials:"same-origin",cache:"no-store"});
  const v=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(v.error||"This card could not be loaded for editing.");
  const desc={};
  String(v.description||"").split("|").forEach(part=>{const i=part.indexOf(":");if(i>0)desc[part.slice(0,i).trim().toLowerCase()]=part.slice(i+1).trim();});
  const year=v.release_date?String(v.release_date).slice(0,4):"";
  state.movie=Object.assign({},state.movie,{
   title:String(v.title||"").replace(/\s*\(\d{4}\)\s*$/,""),year,
   country:desc.country&&desc.country!=="—"?desc.country:"",flag:COUNTRIES[desc.country]||"🏳️",
   genre:desc.genre&&desc.genre!=="—"?desc.genre:"",rating:v.rating?String(v.rating):"",
   date:v.release_date||"",dateLong:v.release_date?fmtDateLong(v.release_date):"",
   dur:v.runtime||desc.runtime||"",actor:v.actor_name||desc.cast||"",
   actorPhoto:v.actor_photo||"",cast:Array.isArray(v.cast)?v.cast:[],overview:v.storyline||""});
  state.poster=v.thumbnail_url||"";
  state.origDate=v.release_date||"";state.origDateLong=state.movie.dateLong;
  $("titleInput").value=state.movie.title+(year?" ("+year+")":"");
  state.finalOverride=v.title||null;$("finalTitle").value=v.title||"";
  $("fDate").value=v.release_date||"";
  $("fCountry").value=state.movie.country;$("flagIcon").textContent=state.movie.flag;
  $("fGenre").value=state.movie.genre;$("fActor").value=state.movie.actor;
  $("fCategory").value=v.category||"Movie";state.categoryManual=true;
  const qm=String(v.title||"").match(/\b(4K WEB-DL|WEB-DL|WEBRip|BluRay|HDRip|HDTC|HDCAM|Hall Print|IMAX|HDTV|DVDRip|CAMRip)\b/i);
  if(qm)qualityDropdown.value=QUALITIES.find(q=>q.toLowerCase()===qm[1].toLowerCase())||qualityDropdown.value;
  state.uncut=/\bUNCUT\b/i.test(v.title||"");
  state.langs=[];state.fmts={};
  String(desc.audio||"").split(",").map(x=>x.trim()).filter(Boolean).forEach(part=>{
   const lang=LANGS.find(l=>part.toLowerCase().startsWith(l.toLowerCase()));
   if(lang&&!state.langs.includes(lang)){state.langs.push(lang);state.fmts[lang]=part.slice(lang.length).trim()||"ORG";}
  });
  if(typeof renderLangs==="function")renderLangs();
  for(const l of v.video_links||[]){
   const f=LINK_FIELDS.find(([q])=>q===l.quality);if(!f)continue;
   $(f[1]).value=l.url||"";
   setSizeValue($("size"+f[1].slice(4)),l.size||""); /* 5A: existing size split into number + unit segment */
   if(typeof renderLinkBadges==="function")renderLinkBadges(f[1],f[0]);
  }
  $("trailerLink").value=v.trailer_url||"";
  state.titleBadge=true;state.posterBadge=true;state.titleVerified=true;
  checkCountry();updateOrigNote();render();scheduleDuplicateCheck();
  editVeilUnlock();
  toast(v.pending_edit?"Editing your pending update — Update replaces it.":"Editing this card — Update sends it for approval.");
 }catch(e){editVeilFail();toast(String(e.message||e),"warning");}
}
loadEditCard();
