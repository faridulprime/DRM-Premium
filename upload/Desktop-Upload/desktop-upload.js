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
fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json()).then(me=>{if(!me.authenticated||!me.user||(me.user.role!=="owner"&&me.user.role!=="admin"&&me.user.role!=="moderator"))location.replace("/");else{myRole=me.user.role;fillUpProfile(me.user);refreshUpInbox();setInterval(refreshUpInbox,30000);}}).catch(()=>location.replace("/"));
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
  $("checks").innerHTML=checks.map(c=>'<span class="check'+(c[1]?" ok":"")+'">'+(c[1]?"✓ ":"")+c[0]+"</span>").join("")+(state.titleBadge&&state.posterBadge?(hasVideoLink()?'<span class="check ok">'+(window.innerWidth<=760?'✓ Ready — '+Object.keys(collectVideoLinks()).length+' link'+(Object.keys(collectVideoLinks()).length===1?"":"s")+' added':'✓ Ready to upload')+'</span>':'<span class="check">Add at least one video link</span>'):'<span class="check">Both blue badges unlock Upload Now</span>');
  $("publishBtn").disabled=state.uploading||state.redirecting||!(state.titleBadge&&state.posterBadge&&hasVideoLink());
  /* progress: title badge 20 + poster badge 20 + languages 15 + actor 10 + genre+country+date 10 + video link 25 = 100. No free points — 100% needs a video link. */
  let p=0;if(state.titleBadge)p+=20;if(state.posterBadge)p+=20;if(state.langs.length)p+=15;if(actor&&actor!=="—")p+=10;
  if($("fGenre").value.trim()&&country&&$("fDate").value)p+=10;
  if(hasVideoLink())p+=25;
  $("progPct").textContent=p+"%";$("progFill").style.width=p+"%";
  $("publishBtn").classList.toggle("ready",p===100);
  $("uncutBtn").classList.toggle("on",!!state.uncut);$("uncutBtn").setAttribute("aria-pressed",String(!!state.uncut));
  if(state.uploadedAt){$("publishBtn").textContent=state.uploadedPending?"Queued":"Uploaded";$("publishBtn").disabled=true;renderUploadedNote();}
  else{$("publishBtn").textContent="Upload Now";}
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

/* rail nav + Ctrl+K */
document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-goto]").forEach(x=>x.classList.toggle("on",x===b));const el=$(b.dataset.goto);if(!el)return;el.scrollIntoView({behavior:"smooth",block:"center"});el.focus({preventScroll:true});}));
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
function collectVideoLinks(){const out={};for(const [q,id] of LINK_FIELDS){const v=$(id).value.trim();if(v)out[q]=v;}return out;}
function hasVideoLink(){return Object.keys(collectVideoLinks()).length>0;}
LINK_FIELDS.forEach(([label,id])=>{$(id).addEventListener("input",()=>{render();renderLinkBadges(id,label);});$(id).addEventListener("paste",()=>setTimeout(async()=>{await maybeFillTitleFromLink($(id).value,label);parseLinkText($(id).value,label);render();renderLinkBadges(id,label);},0));$(id).addEventListener("change",async()=>{if(!$(id).value.trim()){if(state.langSource===label)state.langSource=null;if(state.qualitySource===label)state.qualitySource=null;}await maybeFillTitleFromLink($(id).value,label);parseLinkText($(id).value,label);render();renderLinkBadges(id,label);});});

/* publish / copy / reset */
$("publishBtn").addEventListener("click",async()=>{
  if(state.uploading||state.redirecting||$("publishBtn").disabled)return;
  if(!effTitle()){toast("Pick a title first.","warning");return;}
  if(effTitle().length>120){toast("Final title is too long (max 120 characters). Shorten it first.","warning");return;}
  if(($("fCategory").value.trim()||"Movie").length>50){toast("Category name is too long (max 50 characters).","warning");return;}
  const badLink=Object.entries(collectVideoLinks()).find(([,v])=>!/^https?:\/\//i.test(v));if(badLink){toast("The "+badLink[0]+" link must start with http:// or https://","warning");return;}
  const btn=$("publishBtn");state.uploading=true;btn.disabled=true;btn.textContent="Uploading…";
  let succeeded=false;
  try{
    const genre=$("fGenre").value.trim();
    const langs=state.langs.map(l=>l+" "+(state.fmts[l]||"ORG")).join(", ");
    const desc="Country: "+$("fCountry").value.trim()+" | Genre: "+(genre||"—")+" | Audio: "+(langs||"—")+" | Cast: "+$("fActor").value.trim()+(state.movie.dur?" | Runtime: "+state.movie.dur:"");
    const r=await fetch("/api/admin/videos",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      title:effTitle(),
      category:$("fCategory").value.trim()||"Movie",
      category_name:$("fCategory").value.trim()||"Movie",
      category_slug:slugifyCategory($("fCategory").value)||"movie",
      youtube_id:"",
      thumbnail_url:state.poster||"",
      release_date:$("fDate").value||"",
      rating:parseFloat(state.movie.rating)||null,
      actor_name:$("fActor").value.trim(),
      actor_photo:(photos[$("fActor").value.trim()]||state.movie.actorPhoto||""),
      description:desc,
      storyline:state.movie.overview||"",
      runtime:state.movie.dur||"",
      cast:Array.isArray(state.movie.cast)?state.movie.cast.slice(0,8):[],
      video_links:collectVideoLinks()
    })});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(d.error||d.message||("Upload failed ("+r.status+")."));
    const pending=d.approval_status==="pending";
    succeeded=true;state.redirecting=true;try{localStorage.removeItem("drm-upload-draft");}catch(e){}
    state.uploadedAt=Date.now();state.uploadedPending=pending;
    $("pubTitle").textContent=pending?"Uploaded — Pending approval":"Uploaded — live now";
    $("pubText").textContent=(pending
      ?"“"+effTitle()+"” is waiting for review. A moderator will approve your card."
      :"“"+effTitle()+"” is live on the site now.")+" Taking you to the homepage…";
    $("pubClose").textContent="Go to homepage";
    $("pubModal").classList.add("open");
    toast(pending?"Uploaded — pending approval.":"Uploaded — live now.");
  }catch(e){
    $("pubTitle").textContent="Upload failed";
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
    btn.textContent="Upload Now";render();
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


/* Draft autosave: reloading /upload must not lose field data.
   Every field with an id plus the automation state is saved on input
   and restored on load; a successful upload clears the draft. */
const DRAFT_KEY="drm-upload-draft";
function saveDraft(){
 if(state.redirecting)return;
 const fields={};
 document.querySelectorAll("input[id],textarea[id],select[id]").forEach(el=>{
  if(el.type==="file"||el.type==="password")return;
  fields[el.id]=el.type==="checkbox"?el.checked:el.value;
 });
 try{localStorage.setItem(DRAFT_KEY,JSON.stringify({fields,movie:state.movie,poster:state.poster,langs:state.langs,fmts:state.fmts,uncut:state.uncut}));}catch(e){}
}
function restoreDraft(){
 let d=null;try{d=JSON.parse(localStorage.getItem(DRAFT_KEY)||"null");}catch(e){}
 if(!d)return;
 Object.entries(d.fields||{}).forEach(([id,v])=>{const el=document.getElementById(id);if(!el)return;if(el.type==="checkbox")el.checked=!!v;else el.value=v;});
 if(d.movie)state.movie=Object.assign({},state.movie,d.movie);
 if(d.poster)state.poster=d.poster;
 if(Array.isArray(d.langs))state.langs=d.langs;
 if(d.fmts)state.fmts=d.fmts;
 state.uncut=!!d.uncut;
 render();
}
document.addEventListener("input",saveDraft);
document.addEventListener("change",saveDraft);
restoreDraft();
