import { deleteCard, syncReleaseYear } from "../_video-card.js";
import { notifyFollowersOfUpload } from "../_follower-notifications.js";
import { RECRUIT_DEADLINE_MS, recruitOpen, ensureRecruitment, seatCounts, notifyUsers, staffSiteIds, notifyStaffTelegram, verdictApplication } from "../_recruitment.js";
const COOKIE="frame_admin_session",VISITOR_COOKIE="frame_visitor_id",SESSION_SECONDS=604800,ITERATIONS=100000,LEGACY_ITERATIONS=210000;
const RESERVED_USERNAMES=new Set(["admin","messages","profile","signup","upload","user","movies","api","assets","public","audio","functions","migrations","index","favicon","robots","sitemap","homepage","brand","toast-popup","header","sidebar","desktop-sidebar","mobile-sidebar","desktop-upload","mobile-upload","notifications","emoji-picker","profile-menu","profile-complete-bar","site-builder","public-profile","dropdown","poster-finder","drmfinder","drm-audioplayer-v1.0","content-card","content-detail","search","go","ad-gateway","telegram","stats","dmca","title","content","terms","privacy","legal","shared","docs","telegram-bot","scripts","dist","cast","src","owner","moderator","drmpremium","drm_premium","developer","support","help","official","system"]);

const BUILDER_NODE_TYPES=new Set(["section","container","grid","column","text","heading","image","button","link","icon","card","list","divider","spacer","video","form","input","textarea","select","checkbox","navbar","footer","hero"]);
const BUILDER_DEFAULT={schemaVersion:1,pages:[{id:"home",slug:"/",title:"Home",nodes:[]}],designTokens:{}};
async function readBuilderBody(req){
 const len=Number(req.headers.get("content-length")||0);if(len>250000)return null;
 try{const raw=await req.text();if(new TextEncoder().encode(raw).length>250000)return null;return JSON.parse(raw)}catch{return null}
}
function plainObject(v){return !!v&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype}
function safeBuilderValue(v,depth=0){
 if(depth>6)return false;
 if(v===null||typeof v==="boolean"||typeof v==="number")return Number.isFinite(v);
 if(typeof v==="string")return v.length<=2000;
 if(Array.isArray(v))return v.length<=100&&v.every(x=>safeBuilderValue(x,depth+1));
 if(!plainObject(v)||Object.keys(v).length>100)return false;
 return Object.entries(v).every(([k,x])=>k.length<=80&&!/^(?:__proto__|prototype|constructor|innerHTML|outerHTML|srcdoc)$/i.test(k)&&safeBuilderValue(x,depth+1));
}
function validateBuilderDocument(doc){
 if(!plainObject(doc)||doc.schemaVersion!==1||!Array.isArray(doc.pages)||doc.pages.length<1||doc.pages.length>30||!plainObject(doc.designTokens)||!safeBuilderValue(doc.designTokens))return false;
 const pageIds=new Set(),slugs=new Set();let nodeCount=0;
 function validNode(node,depth=0){
  if(depth>8||!plainObject(node)||typeof node.id!=="string"||node.id.length<1||node.id.length>80||typeof node.type!=="string"||!BUILDER_NODE_TYPES.has(node.type)||!plainObject(node.props||{})||!safeBuilderValue(node.props||{}))return false;
  nodeCount++;if(nodeCount>1500)return false;
  if(node.children!==undefined&&(!Array.isArray(node.children)||node.children.length>100||!node.children.every(n=>validNode(n,depth+1))))return false;
  return true;
 }
 for(const page of doc.pages){
  if(!plainObject(page)||typeof page.id!=="string"||page.id.length>80||typeof page.slug!=="string"||page.slug.length>180||!/^\/(?:[a-z0-9-]+\/?)*$/.test(page.slug)||typeof page.title!=="string"||page.title.length>120||!Array.isArray(page.nodes)||page.nodes.length>100||!page.nodes.every(n=>validNode(n)))return false;
  if(pageIds.has(page.id)||slugs.has(page.slug))return false;pageIds.add(page.id);slugs.add(page.slug);
 }
 return true;
}
const DEFAULT_SETTINGS={site_name:"FRAME",hero_eyebrow:"EDITOR'S PICK",hero_title:"",hero_description:"",library_eyebrow:"DISCOVER",library_title:"Video Library",footer_text:"A personal video library",hero_image:"",accent_color:"#e50914"};
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...headers}});
const fail=(message,status=400)=>json({error:message},status);
function safeJsonArray(value){try{const parsed=JSON.parse(value);return Array.isArray(parsed)?parsed:[]}catch{return []}}
function displayMovieFolderName(value){const clean=String(value??"").replaceAll("_"," ").trim();const label=clean.split(" ").map(part=>part.toLowerCase()==="cinema"?"Movies":part).join(" ");if(label.toLowerCase()==="dhallywood")return "Bangla Movies";return label}

import { canonicalAudioPath, githubAudioCatalog, mergeAudioTracks } from "../../DRM-AudioPlayer-v1.0/audio-catalog.js";

const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
async function hash(s){return b64(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))}
async function hexHash(s){return [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,"0")).join("")}
async function passwordHash(password,salt,iterations=ITERATIONS){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);return b64(await crypto.subtle.deriveBits({name:"PBKDF2",salt:un64(salt),iterations,hash:"SHA-256"},key,256))}
async function makePassword(password){const salt=b64(crypto.getRandomValues(new Uint8Array(16)));return salt+"."+await passwordHash(password,salt)}
async function passwordHashMatches(password,stored,iterations){const [salt,want]=String(stored||"").split(".");if(!salt||!want)return false;try{const got=await passwordHash(password,salt,iterations);let d=got.length^want.length;for(let i=0;i<Math.max(got.length,want.length);i++)d|=(got.charCodeAt(i)||0)^(want.charCodeAt(i)||0);return d===0}catch{return false}}
async function makePasswordForRegistrationCheck(password,stored){return await verifyPassword(password,stored)?stored:""}
async function verifyPassword(password,stored){if(await passwordHashMatches(password,stored,ITERATIONS))return true;return LEGACY_ITERATIONS!==ITERATIONS&&await passwordHashMatches(password,stored,LEGACY_ITERATIONS)}
const cookie=v=>`${COOKIE}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_SECONDS}`;
const clearCookie=()=>`${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
function cookieToken(req){return (req.headers.get("Cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(COOKIE+"="))?.slice(COOKIE.length+1)||""}
function visitorToken(req){return (req.headers.get("Cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(VISITOR_COOKIE+"="))?.slice(VISITOR_COOKIE.length+1)||""}
async function readBody(req){
 const declaredLength=req.headers.get("content-length");
 if(declaredLength!==null){const len=Number(declaredLength);if(Number.isFinite(len)&&len>20000)return null}
 if(!req.body)return null;
 const reader=req.body.getReader(),chunks=[];let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   const chunk=value instanceof Uint8Array?value:new Uint8Array(value);
   total+=chunk.byteLength;
   if(total>20000){try{await reader.cancel()}catch{}return null}
   chunks.push(chunk);
  }
  const bytes=new Uint8Array(total);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 }catch{return null}finally{try{reader.releaseLock()}catch{}}
}
const emailOK=v=>typeof v==="string"&&v.length<255&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const passwordOK=v=>typeof v==="string"&&v.length>=8&&v.length<=200;
const textOK=(v,n)=>typeof v==="string"&&v.trim().length>0&&v.length<=n;
function releaseDateOK(v){if(typeof v!=="string")return false;const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);if(!m)return false;const y=+m[1],mo=+m[2],d=+m[3];if(y<1888||y>2100||mo<1||mo>12||d<1)return false;return d<=new Date(Date.UTC(y,mo,0)).getUTCDate();}
function releaseDateValue(v){if(v==null||v==="")return null;const s=String(v).trim();return releaseDateOK(s)?s:null;}
function safeJSON(v,fb){try{const x=JSON.parse(v);return x??fb}catch{return fb}}
function ratingValue(v){if(v==null||v==="")return null;const n=Number(v);return Number.isFinite(n)&&n>=0&&n<=10?Math.round(n*10)/10:null;}
/* Builder style item: validate only fields present (2026-12-26).
   The builder saves changed fields only, so a color-only edit must
   not fail for missing fontSize/background/shadow. */
function builderStyleOK(item){
 if(!item||typeof item!=="object"||Array.isArray(item))return false;
 if(typeof item.selector!=="string"||!item.selector.length||item.selector.length>500)return false;
 if("text" in item&&(typeof item.text!=="string"||item.text.length>2000))return false;
 if("replaceText" in item&&typeof item.replaceText!=="boolean")return false;
 const s=item.style;
 if(s!==undefined){
  if(!s||typeof s!=="object"||Array.isArray(s))return false;
  if("fontSize" in s&&(!Number.isFinite(s.fontSize)||s.fontSize<8||s.fontSize>96))return false;
  if("color" in s&&!/^#[0-9a-f]{6}$/i.test(s.color||""))return false;
  if("background" in s&&!/^#[0-9a-f]{6}$/i.test(s.background||""))return false;
  const sh=s.shadow;
  if(sh!==undefined){
   if(!sh||typeof sh!=="object"||Array.isArray(sh))return false;
   if("color" in sh&&!/^#[0-9a-f]{6}$/i.test(sh.color||""))return false;
   if("x" in sh&&(!Number.isFinite(sh.x)||Math.abs(sh.x)>20))return false;
   if("y" in sh&&(!Number.isFinite(sh.y)||Math.abs(sh.y)>20))return false;
   if("blur" in sh&&(!Number.isFinite(sh.blur)||sh.blur<0||sh.blur>30))return false;
  }
 }
 return true;
}
function sectionOK(d){if(!d||typeof d!=="object")return null;const title=typeof d.title==="string"?d.title.trim():"";if(!title||title.length>60)return null;const sortBy=["release_date","rating","title"].includes(d.sort_by)?d.sort_by:"release_date";const sortDir=d.sort_dir==="asc"?"asc":"desc";let cats=Array.isArray(d.categories)?d.categories.filter(c=>typeof c==="string"&&c.trim().length>0&&c.trim().length<=50).map(c=>c.trim()):[];if(!cats.length||cats.includes("all"))cats=["all"];const limit=Number.isFinite(Number(d.card_limit))?Math.max(1,Math.min(60,Math.floor(Number(d.card_limit)))):30;const visible=d.visible===false||d.visible===0?0:1;return {title,sort_by:sortBy,sort_dir:sortDir,categories:JSON.stringify(cats),card_limit:limit,visible};}
/* Server catalogue pagination + search (big-errors 1A): GET /api/videos
   never returns the whole table. page/limit (offset overrides the page
   start for section Show-more steps), q (every word must match, ranked
   exact-title-first like search/search.js), category / categories,
   filters (the homepage folder groups, ANDed), ids (Saved, caller order
   preserved), sort/dir, and counts=<group> for folder count pills.
   Folder predicates mirror homepage.js matchesFolder() over the fields
   upload stores (description "Country: X | Genre: Y | Audio: Z |
   Cast: W"), so a count pill promises exactly what the filter opens. */
const CATALOGUE_GROUPS=new Set(["all-movies","dubbed-movies","country","collections","genre","subtitles","year"]);
const FOLDER_COUNT_LABELS={
 "all-movies":["Bangla Movies","Bengali Movies India","Bollywood","Telugu Movies","Tamil Movies","Malayalam Movies","Kannada Movies","Hollywood","Marathi Movies","Punjabi Movies","Korean Movies","Japanese Movies","Chinese Movies","Other Industries"],
 "dubbed-movies":["Bangla Dubbed","Hindi Dubbed","English Dubbed","Other Dubbed"],
 country:["Bangladesh","India","United States","United Kingdom","South Korea","Japan","China","Hong Kong","Taiwan","France","Germany","Italy","Spain","Turkey","Iran","Thailand","Indonesia","Malaysia","Australia","Canada","Other Countries"],
 collections:["Movie Franchises","Movie Series","Cinematic Universe","Sequels","Prequels","Standalone Collections","Award Winners","DRM Editor Picks"],
 genre:["Action","Adventure","Animation","Comedy","Crime","Drama","Documentary","Fantasy","Historical","Horror","Mystery","Romance","Science Fiction","Thriller","War","Western","Musical","Family","Biography","Sports","Superhero","Psychological","Noir","Disaster","Music"],
 subtitles:["Bangla","English","Hindi","Arabic","Spanish","French","Other Subtitles"]
};
const catalogueSlug=s=>String(s||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
const catalogueLike=s=>"%"+String(s).replace(/[\\%_]/g,"\\$&")+"%";
const CAT_DESC="lower(coalesce(description,''))";
const CAT_HAY="(lower(coalesce(title,''))||' '||"+CAT_DESC+")";
/* One "Key: value" segment of the composed description, lowercased. */
function catalogueSeg(name){
 const rest="substr("+CAT_DESC+",instr("+CAT_DESC+",'"+name+":')+"+(name.length+1)+")";
 return "(case when instr("+CAT_DESC+",'"+name+":')=0 then '' else trim(substr("+rest+",1,case when instr("+rest+",'|')>0 then instr("+rest+",'|')-1 else length("+rest+") end)) end)";
}
/* Comma/slash token list (genre, country) as ",a,b," for exact-token LIKE,
   so genre Music never matches Musical. */
const catalogueTokens=seg=>"(','||replace(replace(replace("+seg+",' / ',','),'/',','),', ',',')||',')";
function catalogueCategoryPred(value,binds){
 const slug=catalogueSlug(value);if(!slug)return "1=0";
 binds.push(slug,slug);
 return "(lower(coalesce(category_slug,''))=? or replace(replace(lower(coalesce(category,'')),' ','-'),'_','-')=?)";
}
function catalogueFolderPred(f,binds){
 if(!f||!CATALOGUE_GROUPS.has(f.group))return null;
 const label=String(f.canonical||f.label||"").trim().slice(0,60);
 const key=label.toLowerCase().replaceAll("_"," ");
 const like=(expr,needle)=>{binds.push(catalogueLike(needle));return expr+" like ? escape '\\'";};
 const audioSeg=catalogueSeg("audio"),genreSeg=catalogueSeg("genre"),countrySeg=catalogueSeg("country");
 const audioHas=lang=>like("("+audioSeg+"||' '||"+CAT_HAY+")",lang);
 const countryIs=name=>{binds.push("%,"+name+",%");return catalogueTokens(countrySeg)+" like ?";};
 if(f.group==="year"||f.year){
  const y=String(f.year||label);
  if(!/^\d{4}$/.test(y))return "1=0";
  binds.push(y);return "substr(coalesce(release_date,''),1,4)=?";
 }
 if(f.group==="genre"){
  const wants=key==="science fiction"?["science fiction","sci-fi"]:[key];
  const parts=wants.map(w=>{binds.push("%,"+w+",%");return catalogueTokens(genreSeg)+" like ?";});
  parts.push(catalogueCategoryPred(label,binds));
  return "("+parts.join(" or ")+")";
 }
 if(f.group==="country"){
  if(key==="other countries"){
   const known=FOLDER_COUNT_LABELS.country.slice(0,-1).map(c=>c.toLowerCase());
   binds.push(...known);
   return "("+countrySeg+"<>'' and "+countrySeg+" not in ("+known.map(()=>"?").join(",")+"))";
  }
  return countryIs(key);
 }
 if(f.group==="dubbed-movies"){
  const dubbed="("+like(CAT_HAY,"dubbed")+" or "+like(CAT_HAY,"dual audio")+" or "+like(CAT_HAY,"multi audio")+")";
  const lang=key.replace(/\s*dubbed$/,"").trim();
  if(lang==="other")return "("+dubbed+" and not ("+audioHas("bangla")+" or "+audioHas("bengali")+" or "+audioHas("hindi")+" or "+audioHas("english")+"))";
  const langPred=lang==="bangla"?"("+audioHas("bangla")+" or "+audioHas("bengali")+")":audioHas(lang);
  return "("+dubbed+" and "+langPred+")";
 }
 if(f.group==="subtitles"){
  const sub="("+["subtitle","subtitles","esub","bsub","subbed"].map(w=>like(CAT_HAY,w)).join(" or ")+")";
  const lang=key.replace(/\s*subtitles?$/,"").trim();
  if(lang==="other")return "("+sub+" and not ("+["bangla","bengali","english","hindi","arabic","spanish","french"].map(w=>like(CAT_HAY,w)).join(" or ")+"))";
  const langPred=lang==="bangla"?"("+like(CAT_HAY,"bangla")+" or "+like(CAT_HAY,"bengali")+")":like(CAT_HAY,lang);
  return "("+sub+" and "+langPred+")";
 }
 if(f.group==="collections"){
  if(key.includes("editor"))return "coalesce(featured,0)<>0";
  if(key.includes("award"))return "coalesce(rating,0)>=8.5";
  if(key.includes("series"))return "(lower(coalesce(category_slug,'')) in ('web-series','tv-show') or "+like(CAT_HAY,"series")+" or "+like(CAT_HAY,"season")+" or "+like(CAT_HAY,"episode")+")";
  if(/franchise|universe|sequel|prequel/.test(key)){
   const title="lower(coalesce(title,''))";
   return "("+like(CAT_HAY,key.replace(/s$/,""))+" or "+["part","chapter","sequel","prequel"].map(w=>like(title,w)).join(" or ")+")";
  }
  return "("+catalogueCategoryPred(label,binds)+" or "+like(CAT_HAY,key)+")";
 }
 /* all-movies children are film industries. */
 const industry={
  "bangla movies":()=>"("+audioHas("bangla")+" or "+audioHas("bengali")+" or "+countryIs("bangladesh")+")",
  "bengali movies india":()=>"("+audioHas("bangla")+" or "+audioHas("bengali")+") and "+countryIs("india"),
  "bollywood":()=>"("+like(audioSeg,"hindi")+" or ("+countryIs("india")+" and "+like(CAT_HAY,"hindi")+"))",
  "hollywood":()=>"("+like(audioSeg,"english")+" or "+countryIs("united states")+")",
  "korean movies":()=>"("+like(audioSeg,"korean")+" or "+countryIs("south korea")+")",
  "japanese movies":()=>"("+like(audioSeg,"japanese")+" or "+countryIs("japan")+")",
  "chinese movies":()=>"("+like(audioSeg,"chinese")+" or "+countryIs("china")+" or "+countryIs("hong kong")+" or "+countryIs("taiwan")+")"
 };
 if(industry[key])return "("+industry[key]()+")";
 if(key==="other industries")return "(not ("+Object.values(industry).map(fn=>fn()).join(" or ")+"))";
 const lang=key.replace(/\s*movies?$/,"").trim();
 return lang?audioHas(lang):"1=0";
}
function catalogueScopeWhere(u,full,opts){
 const binds=[];const parts=["published=1","coalesce(approval_status,'approved')='approved'"];
 const category=(u.searchParams.get("category")||"").trim();
 if(category&&category!=="all")parts.push(catalogueCategoryPred(category,binds));
 const categories=(u.searchParams.get("categories")||"").split(",").map(s=>s.trim()).filter(s=>s&&s!=="all").slice(0,10);
 if(categories.length)parts.push("("+categories.map(c=>catalogueCategoryPred(c,binds)).join(" or ")+")");
 let filters=[];
 try{filters=JSON.parse(u.searchParams.get("filters")||"[]");}catch{filters=null;}
 if(!Array.isArray(filters)||filters.length>7)return null;
 for(const f of filters){
  if(opts&&opts.excludeGroup&&f&&f.group===opts.excludeGroup)continue;
  const pred=catalogueFolderPred(f,binds);
  if(pred===null)return null;
  parts.push(pred);
 }
 const ids=(u.searchParams.get("ids")||"").split(",").map(s=>s.trim()).filter(s=>/^[A-Za-z0-9_-]{1,64}$/.test(s)).slice(0,1000);
 if(ids.length){binds.push(","+ids.join(",")+",");parts.push("instr(?,','||id||',')>0");}
 if(!opts||opts.includeQ!==false){
  const q=(u.searchParams.get("q")||"").toLowerCase().trim().slice(0,160);
  const words=q?q.split(/\s+/).slice(0,8):[];
  const hay="(lower(coalesce(title,''))||' '||lower(coalesce(category,''))||' '||lower(coalesce(category_slug,''))||' '||"+CAT_DESC+"||' '||lower(coalesce(actor_name,''))"+(full?"||' '||lower(coalesce(storyline,''))||' '||lower(coalesce(cast_json,''))":"")+"||' '||coalesce(release_date,''))";
  for(const w of words){
   binds.push(catalogueLike(w),catalogueLike(w));
   parts.push("("+hay+" like ? escape '\\' or exists(select 1 from video_links vl where vl.video_id=videos.id and lower(vl.quality) like ? escape '\\'))");
  }
 }
 return {sql:parts.join(" and "),binds,ids};
}
function catalogueRank(u,full){
 const q=(u.searchParams.get("q")||"").toLowerCase().trim().slice(0,160);
 if(!q)return null;
 const words=q.split(/\s+/).slice(0,8),binds=[];
 const title="lower(coalesce(title,''))";
 const like=(expr,needle)=>{binds.push(catalogueLike(needle));return expr+" like ? escape '\\'";};
 binds.push(q);
 const exact="trim("+title+")=?";
 binds.push(catalogueLike(q).replace(/^%/,""));
 const prefix=title+" like ? escape '\\'";
 const contains=like(title,q);
 const allTitle="("+words.map(w=>like(title,w)).join(" and ")+")";
 const anyTitle="("+words.map(w=>like(title,w)).join(" or ")+")";
 const castExpr="(lower(coalesce(actor_name,''))"+(full?"||' '||lower(coalesce(cast_json,''))":"")+"||' '||"+catalogueSeg("cast")+")";
 const anyCast="("+words.map(w=>like(castExpr,w)).join(" or ")+")";
 const genreExpr="(lower(coalesce(category,''))||' '||lower(coalesce(category_slug,''))||' '||"+catalogueSeg("genre")+")";
 const anyGenre="("+words.map(w=>like(genreExpr,w)).join(" or ")+")";
 const storyExpr="("+CAT_DESC+(full?"||' '||lower(coalesce(storyline,''))":"")+")";
 const anyStory="("+words.map(w=>like(storyExpr,w)).join(" or ")+")";
 return {binds,sql:"case when "+exact+" then 1000 when "+prefix+" then 700 when "+contains+" then 500 when "+allTitle+" then 400 when "+anyTitle+" then 300 when "+anyCast+" then 200 when "+anyGenre+" then 150 when "+anyStory+" then 100 else 50 end"};
}
/* Did-you-mean over the filtered scope (search/search.js algorithm):
   only paid on a weak/no-result search, titles only leave the server
   as the single suggestion. */
function catalogueSuggestion(q,rows){
 if(q.length<3)return null;
 const norm=t=>String(t||"").toLowerCase().replace(/\([^)]*\)/g," ").replace(/[^\p{L}\p{N} ]/gu," ").replace(/\s+/g," ").trim();
 const dist=(a,b)=>{
  if(Math.abs(a.length-b.length)>3)return 99;
  let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
   const cur=[i];
   for(let j=1;j<=b.length;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
   prev=cur;
  }
  return prev[b.length];
 };
 const maxDist=q.length<=4?1:q.length<=8?2:3;
 let best=null,bestScore=Infinity;
 for(const v of rows){
  const title=norm(v.title);
  if(!title||title===q)continue;
  let d=dist(q,title);
  for(const word of title.split(" "))if(word.length>=3)d=Math.min(d,dist(q,word));
  let prefix=0;
  while(prefix<Math.min(q.length,title.length)&&q[prefix]===title[prefix])prefix++;
  const score=d-(prefix>=4?0.5:0);
  if(d<=maxDist&&score<bestScore){best=v;bestScore=score;}
 }
 return best;
}
async function catalogueQuery(env,u){
 await ensureTrailerColumn(env).catch(()=>{});
 const countsGroup=(u.searchParams.get("counts")||"").trim();
 if(countsGroup){
  if(!CATALOGUE_GROUPS.has(countsGroup))return {error:"Unknown folder group."};
  const labels=countsGroup==="year"
   ?Array.from({length:78},(_,i)=>String(2027-i))
   :FOLDER_COUNT_LABELS[countsGroup];
  const attempt=async()=>{
   const scope=catalogueScopeWhere(u,true,{includeQ:false,excludeGroup:countsGroup});
   const totalScope=catalogueScopeWhere(u,true,{includeQ:false});
   if(!scope||!totalScope)return null;
   const predBinds=[];
   const sums=labels.map((label,i)=>{
    const pred=catalogueFolderPred({group:countsGroup,canonical:label,year:countsGroup==="year"?label:undefined},predBinds);
    return "sum(case when "+pred+" then 1 else 0 end) as c"+i;
   });
   const row=await env.DB.prepare("SELECT "+sums.join(",")+" FROM videos WHERE "+scope.sql).bind(...predBinds,...scope.binds).first();
   const totalRow=await env.DB.prepare("SELECT COUNT(*) AS n FROM videos WHERE "+totalScope.sql).bind(...totalScope.binds).first();
   const counts={};
   labels.forEach((label,i)=>{counts[label]=Number(row?.["c"+i]||0);});
   return {group:countsGroup,total:Number(totalRow?.n||0),counts};
  };
  const out=await attempt();
  return out||{error:"Invalid filters."};
 }
 const limitRaw=Number(u.searchParams.get("limit"));
 const limit=Number.isFinite(limitRaw)&&limitRaw>0?Math.min(60,Math.floor(limitRaw)):24;
 const pageRaw=Number(u.searchParams.get("page"));
 const page=Number.isFinite(pageRaw)&&pageRaw>0?Math.floor(pageRaw):1;
 const offsetRaw=Number(u.searchParams.get("offset"));
 const offset=u.searchParams.has("offset")&&Number.isFinite(offsetRaw)&&offsetRaw>=0?Math.floor(offsetRaw):(page-1)*limit;
 const sort=(u.searchParams.get("sort")||"").trim();
 const dir=(u.searchParams.get("dir")||"").trim()==="asc"?"asc":"desc";
 const q=(u.searchParams.get("q")||"").toLowerCase().trim().slice(0,160);
 const attempt=async(full)=>{
  const where=catalogueScopeWhere(u,full,{});
  if(!where)return null;
  const rank=q?catalogueRank(u,full):null;
  const cols=full
   ?"id,title,category,category_slug,thumbnail_url,description,featured,published,release_date,rating,actor_name,actor_photo,storyline,runtime,cast_json,trailer_url,created_at,(SELECT COUNT(*) FROM card_reactions cr WHERE cr.video_id=videos.id) AS react_count"
   :"id,title,category,category_slug,thumbnail_url,description,featured,published,release_date,rating,actor_name,actor_photo,created_at";
  let order;
  if(rank)order="_rank desc,coalesce(rating,0) desc,(release_date is null or release_date='') asc,release_date desc,id asc";
  else if(where.ids.length)order="instr(?,','||id||',') asc";
  else if(sort==="release_date")order="(release_date is null or release_date='') asc,release_date "+dir+",featured desc,sort_order asc,created_at desc,id asc";
  else if(sort==="rating")order="coalesce(rating,0) "+dir+",featured desc,sort_order asc,created_at desc,id asc";
  else if(sort==="title")order="lower(coalesce(title,'')) "+dir+",id asc";
  else if(sort==="created_at")order="created_at "+dir+",id asc";
  else order="featured desc,sort_order asc,created_at desc,id asc";
  const totalRow=await env.DB.prepare("SELECT COUNT(*) AS n FROM videos WHERE "+where.sql).bind(...where.binds).first();
  const orderBinds=rank?[]:(where.ids.length?[","+where.ids.join(",")+","]:[]);
  const r=await env.DB.prepare("SELECT "+cols+(rank?", ("+rank.sql+") AS _rank":"")+" FROM videos WHERE "+where.sql+" ORDER BY "+order+" LIMIT ? OFFSET ?")
   .bind(...(rank?rank.binds:[]),...where.binds,...orderBinds,limit,offset).all();
  return {total:Number(totalRow?.n||0),rows:r.results||[]};
 };
 let result;
 try{result=await attempt(true);}
 catch(e){
  if(!/storyline|runtime|cast_json|trailer_url|no such column/i.test(String(e?.message||e)))throw e;
  result=await attempt(false);
 }
 if(!result)return {error:"Invalid filters."};
 const items=result.rows;
 const topRank=items.length?Number(items[0]._rank||0):0;
 for(const v of items){
  delete v._rank;
  let cast=[];try{cast=v.cast_json?JSON.parse(v.cast_json):[]}catch{cast=[]}
  if(!Array.isArray(cast))cast=[];
  v.cast=cast.slice(0,1);
  v.cast_names=cast.map(c=>c?[c.name,c.character].filter(Boolean).join(" "):"").filter(Boolean).join(", ");
  delete v.cast_json;
 }
 /* Quality NAMES only (never links), for this page's ids only. */
 if(items.length){
  try{
   const qrows=(await env.DB.prepare("SELECT video_id,quality FROM video_links WHERE video_id IN ("+items.map(()=>"?").join(",")+") ORDER BY sort_order").bind(...items.map(v=>v.id)).all()).results||[];
   const byId={};for(const l of qrows)(byId[l.video_id]=byId[l.video_id]||[]).push(l.quality);
   for(const v of items)v.quality_names=(byId[v.id]||[]).join(" ");
  }catch(e){console.warn("quality lookup failed",String(e?.message||e));}
 }
 let suggestion=null;
 if(q&&offset===0&&(!result.total||topRank<=150)){
  const scope=catalogueScopeWhere(u,true,{includeQ:false});
  if(scope){
   const rows=(await env.DB.prepare("SELECT id,title,thumbnail_url,rating,category,release_date FROM videos WHERE "+scope.sql).bind(...scope.binds).all().catch(()=>({results:[]}))).results||[];
   suggestion=catalogueSuggestion(q,rows);
   if(suggestion&&items.some(v=>v.id===suggestion.id))suggestion=null;
  }
 }
 return {items,total:result.total,page:Math.floor(offset/limit)+1,limit,offset,
  has_more:offset+items.length<result.total,
  next_page:offset+items.length<result.total?Math.floor(offset/limit)+2:null,
  ...(q?{suggestion}:{})};
}
/* True Related, server-scored (content-detail 3A): shared cast / genre /
   category / year over the whole catalogue, zero-score titles fill the
   remaining slots newest-first. The homepage no longer holds every
   title in the browser, so this cannot be scored client-side. */
async function relatedVideos(env,v){
 const seg=(name)=>{
  const m=String(v.description||"").match(new RegExp(name+":\\s*([^|]+)","i"));
  return m?m[1].trim():"";
 };
 let cast=[];try{cast=Array.isArray(v.cast)?v.cast:(v.cast_json?JSON.parse(v.cast_json):[]);}catch{cast=[]}
 const castNames=[...new Set([
  ...(Array.isArray(cast)?cast.map(c=>c&&c.name):[]),
  v.actor_name,
  ...seg("Cast").split(",")
 ].map(s=>String(s||"").trim().toLowerCase()).filter(Boolean))].slice(0,8);
 const genres=[...new Set(String(v.genre||seg("Genre")||"").toLowerCase().replace(/science fiction/g,"sci-fi")
  .split(/[,/]/).map(g=>g.trim()).filter(Boolean))].slice(0,6);
 const year=/^\d{4}$/.test(String(v.release_date||"").slice(0,4))?Number(String(v.release_date).slice(0,4)):0;
 const attempt=async(full)=>{
  const binds=[];
  const like=(expr,needle)=>{binds.push(catalogueLike(needle));return expr+" like ? escape '\\'";};
  const castCheck=()=>{
   if(!castNames.length)return "0";
   const expr="(lower(coalesce(actor_name,''))"+(full?"||' '||lower(coalesce(cast_json,''))":"")+"||' '||"+catalogueSeg("cast")+")";
   return "("+castNames.map(n=>like(expr,n)).join(" or ")+")";
  };
  const castScore=()=>{
   if(!castNames.length)return "0";
   const expr="(lower(coalesce(actor_name,''))"+(full?"||' '||lower(coalesce(cast_json,''))":"")+"||' '||"+catalogueSeg("cast")+")";
   return "min("+castNames.map(n=>"(case when "+like(expr,n)+" then 1 else 0 end)").join("+")+",2)*40";
  };
  const genreCheck=()=>{
   if(!genres.length)return "0";
   return "("+genres.map(g=>{
    const wants=g==="sci-fi"?["sci-fi","science fiction"]:[g];
    return "("+wants.map(w=>{binds.push("%,"+w+",%");return catalogueTokens(catalogueSeg("genre"))+" like ?";}).join(" or ")+")";
   }).join(" or ")+")";
  };
  const genreScore=()=>{
   if(!genres.length)return "0";
   return "min("+genres.map(g=>{
    const wants=g==="sci-fi"?["sci-fi","science fiction"]:[g];
    return "(case when ("+wants.map(w=>{binds.push("%,"+w+",%");return catalogueTokens(catalogueSeg("genre"))+" like ?";}).join(" or ")+") then 1 else 0 end)";
   }).join("+")+",2)*30";
  };
  const categoryCheck=()=>{
   if(!v.category)return "0";
   binds.push(String(v.category).toLowerCase());
   return "lower(coalesce(category,''))=?";
  };
  const yearScore=()=>{
   if(!year)return "0";
   binds.push(String(year),String(year-1),String(year+1),String(year-3),String(year+3));
   return "(case when substr(coalesce(release_date,''),1,4)=? then 15 when substr(coalesce(release_date,''),1,4) in (?,?) then 8 when substr(coalesce(release_date,''),1,4) between ? and ? then 4 else 0 end)";
  };
  const score="("+castScore()+"+"+genreScore()+"+(case when "+categoryCheck()+" then 25 else 0 end)+"+yearScore()+")";
  const reason="(case when "+castCheck()+" then 'Same cast' when "+genreCheck()+" then 'Same genre' when "+categoryCheck()+" then 'Same category' when "+(year?(binds.push(String(year)),"substr(coalesce(release_date,''),1,4)=?"):"0")+" then 'Same year' else '' end)";
  binds.push(v.id);
  const cols="id,title,category,category_slug,thumbnail_url,description,featured,published,release_date,rating,actor_name,actor_photo,created_at"+(full?",trailer_url":"");
  const r=await env.DB.prepare("SELECT "+cols+", "+score+" AS _score, "+reason+" AS related_reason FROM videos WHERE published=1 AND coalesce(approval_status,'approved')='approved' AND id<>? ORDER BY _score desc,(release_date is null or release_date='') asc,release_date desc,coalesce(rating,0) desc,id asc LIMIT 30").bind(...binds).all();
  return (r.results||[]).map(x=>{delete x._score;return x;});
 };
 try{return await attempt(true);}
 catch(e){
  if(!/cast_json|trailer_url|no such column/i.test(String(e?.message||e)))throw e;
  return attempt(false);
 }
}
async function adminsExist(DB){const r=await DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role IN ('owner','admin')").first();return Number(r.n)>0}
async function getSession(req,env){const token=cookieToken(req);if(!token)return null;const now=Math.floor(Date.now()/1000);return await env.DB.prepare("SELECT u.id,u.email,u.username,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?").bind(await hash(token),now).first()}
/* D1 caps bound variables per statement (100). Every IN (...) built from a
   caller-sized id list goes through here in chunks of 50, so 100+ videos /
   peers / messages cannot crash the query. sqlFn(placeholders) builds the
   SQL; extraBinds are appended after each chunk. */
async function inQuery(env,ids,sqlFn,extraBinds=[]){
 const unique=[...new Set((ids||[]).filter(Boolean))],out=[];
 for(let i=0;i<unique.length;i+=50){
  const chunk=unique.slice(i,i+50);
  const r=await env.DB.prepare(sqlFn(chunk.map(()=>"?").join(","))).bind(...chunk,...extraBinds).all();
  out.push(...(r.results||[]));
 }
 return out;
}
async function videoLinksById(env,ids){
 const byId={};
 let links;
 try{links=await inQuery(env,ids,ph=>"SELECT id,video_id,quality,url,sort_order,size FROM video_links WHERE video_id IN ("+ph+") ORDER BY video_id,sort_order");}
 catch(e){if(!/size|no such column/i.test(String(e?.message||e)))throw e;
  links=await inQuery(env,ids,ph=>"SELECT id,video_id,quality,url,sort_order FROM video_links WHERE video_id IN ("+ph+") ORDER BY video_id,sort_order");}
 for(const l of links)(byId[l.video_id]=byId[l.video_id]||[]).push({id:l.id,quality:l.quality,url:l.url,sort_order:l.sort_order,size:l.size||"",go:"/go?t="+await goToken(env,l.id,"link",Math.floor(Date.now()/1000))});
 return byId;
}

/* Card edit (2026-12-26): an Admin editing a LIVE card does not
   unpublish it. The submitted version is stored in pending_edits
   (one row per card, re-editing updates the same row) and only
   replaces the live card when a Moderator/Owner approves; reject
   discards it. video_links.size is the uploader-entered file size
   shown inside the download button. Both are created lazily so the
   code is fail-safe before migration 0042 lands. */
const LINK_QUALITY_ORDER=["480P","720P","720P HEVC","1080P","1080P HEVC","2K","4K"];
let profileVisReady=false;
async function ensureProfileVisibility(env){
 if(profileVisReady)return;
 for(const c of ["bio_public","location_public"]){
  try{await env.DB.prepare("ALTER TABLE user_profiles ADD COLUMN "+c+" INTEGER NOT NULL DEFAULT 1").run();}
  catch(e){if(!/duplicate column|already exists/i.test(String(e?.message||e)))throw e;}
 }
 profileVisReady=true;
}
/* Card report (1A Frosted Report Sheet, gallery uiux-errors-10d):
   video_reports is created lazily so the code is fail-safe before
   migration 0045 lands. */
let videoReportsReady=false;
async function ensureVideoReports(env){
 if(videoReportsReady)return;
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS video_reports(id TEXT PRIMARY KEY,reporter_id TEXT NOT NULL,video_id TEXT NOT NULL,reason TEXT NOT NULL,created_at INTEGER NOT NULL)").run();
 await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_video_reports_video ON video_reports(video_id,created_at)").run();
 videoReportsReady=true;
}
let editTablesReady=false;
async function ensureEditTables(env){
 if(editTablesReady)return;
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS pending_edits(video_id TEXT PRIMARY KEY,editor_id TEXT,payload_json TEXT NOT NULL,changes_json TEXT NOT NULL DEFAULT '[]',created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL)").run();
 try{await env.DB.prepare("ALTER TABLE video_links ADD COLUMN size TEXT").run();}catch(e){if(!/duplicate column|already exists/i.test(String(e?.message||e)))throw e;}
 await ensureTrailerColumn(env);
 editTablesReady=true;
}
/* Trailer (2A-modified, gallery uiux-errors-10e): videos.trailer_url
   holds ONE canonical YouTube watch URL (or ""), created lazily so
   code is fail-safe before migration 0046 lands. Only real YouTube
   video URLs are accepted — watch / youtu.be / shorts / embed —
   and the stored value is always rebuilt from the extracted ID, so
   no other host or path can ever reach the card's embed. */
let trailerColumnReady=false;
async function ensureTrailerColumn(env){
 if(trailerColumnReady)return;
 try{await env.DB.prepare("ALTER TABLE videos ADD COLUMN trailer_url TEXT").run();}
 catch(e){if(!/duplicate column|already exists/i.test(String(e?.message||e)))throw e;}
 trailerColumnReady=true;
}
function youtubeTrailerId(value){
 const raw=String(value||"").trim();
 if(!raw||raw.length>500)return null;
 let u;try{u=new URL(raw);}catch(e){return null;}
 if(u.protocol!=="https:"&&u.protocol!=="http:")return null;
 const host=u.hostname.toLowerCase();
 const idOK=id=>/^[A-Za-z0-9_-]{11}$/.test(id||"")?id:null;
 if(host==="youtu.be")return idOK(u.pathname.split("/").filter(Boolean)[0]);
 if(!["youtube.com","www.youtube.com","m.youtube.com","music.youtube.com","youtube-nocookie.com","www.youtube-nocookie.com"].includes(host))return null;
 const parts=u.pathname.split("/").filter(Boolean);
 if(parts[0]==="watch")return idOK(u.searchParams.get("v"));
 if(["shorts","embed","live","v"].includes(parts[0]))return idOK(parts[1]);
 return null;
}
/* "" = no trailer; null = submitted but not a valid YouTube URL. */
function trailerUrlValue(value){
 const raw=String(value??"").trim();
 if(!raw)return "";
 const id=youtubeTrailerId(raw);
 return id?"https://www.youtube.com/watch?v="+id:null;
}
/* Demote/ban (owner decision 2026-12-26): the user's pending
   uploads and pending edits leave the queue with them, so nothing
   of theirs can go live after they lose the role. Live cards stay. */
async function clearPendingWork(env,userId){
 await ensureEditTables(env).catch(()=>{});
 const pend=(await env.DB.prepare("SELECT id FROM videos WHERE owner_id=? AND COALESCE(approval_status,'approved')='pending'").bind(userId).all().catch(()=>({results:[]}))).results||[];
 await env.DB.prepare("DELETE FROM pending_edits WHERE editor_id=?").bind(userId).run().catch(()=>{});
 for(const v of pend)await deleteCard(env,v.id).catch(()=>{});
 bumpPublicLists();
}
/* video_links input: {quality: url} (legacy) or
   {quality:{url,size}}, plus optional link_sizes {quality:size}. */
function parseLinkInput(d){
 const links=[],raw=(d?.video_links&&typeof d.video_links==="object")?d.video_links:{};
 const sizes=(d?.link_sizes&&typeof d.link_sizes==="object")?d.link_sizes:{};
 for(const q of LINK_QUALITY_ORDER){
  const v=raw[q];
  const url=(typeof v==="string"?v:(v&&typeof v.url==="string"?v.url:"")).trim();
  if(!url)continue;
  if(!/^https?:\/\//i.test(url)||url.length>1000)return{error:"Video link for "+q+" must be a valid http(s) URL."};
  const size=String((v&&typeof v==="object"&&v.size)||sizes[q]||"").trim().slice(0,20);
  links.push({quality:q,url,size});
 }
 return{links};
}
function linkInsertStmts(env,vid,links,now,withSize){
 return links.map((l,k)=>withSize
  ?env.DB.prepare("INSERT INTO video_links(id,video_id,quality,url,sort_order,created_at,size) VALUES(?,?,?,?,?,?,?)").bind(crypto.randomUUID(),vid,l.quality,l.url,k,now,l.size||"")
  :env.DB.prepare("INSERT INTO video_links(id,video_id,quality,url,sort_order,created_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),vid,l.quality,l.url,k,now));
}
/* Link sync for edits (2026-12-26): update rows in place per
   quality so existing /go links and download stats keep their IDs;
   only added qualities get new rows, removed qualities are deleted. */
function linkSyncStmts(env,vid,links,now,withSize,oldLinks){
 const oldByQ={},stmts=[],keep=new Set();
 for(const o of oldLinks||[]){if(oldByQ[o.quality])stmts.push(env.DB.prepare("DELETE FROM video_links WHERE id=?").bind(o.id));else oldByQ[o.quality]=o;}
 (links||[]).forEach((l,k)=>{
  const o=oldByQ[l.quality];
  if(o){keep.add(o.id);stmts.push(withSize
   ?env.DB.prepare("UPDATE video_links SET url=?,sort_order=?,size=? WHERE id=?").bind(l.url,k,l.size||"",o.id)
   :env.DB.prepare("UPDATE video_links SET url=?,sort_order=? WHERE id=?").bind(l.url,k,o.id));}
  else stmts.push(withSize
   ?env.DB.prepare("INSERT INTO video_links(id,video_id,quality,url,sort_order,created_at,size) VALUES(?,?,?,?,?,?,?)").bind(crypto.randomUUID(),vid,l.quality,l.url,k,now,l.size||"")
   :env.DB.prepare("INSERT INTO video_links(id,video_id,quality,url,sort_order,created_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),vid,l.quality,l.url,k,now));
 });
 for(const o of oldLinks||[])if(oldByQ[o.quality]===o&&!keep.has(o.id))stmts.push(env.DB.prepare("DELETE FROM video_links WHERE id=?").bind(o.id));
 return stmts;
}
/* Human-readable change list for the approval notification. Link
   changes are named by quality, e.g. "720P link updated". */
function editChanges(oldV,oldLinks,pay){
 const out=[],norm=v=>String(v??"").trim();
 const field=(label,a,b)=>{if(norm(a)!==norm(b))out.push(label+" updated");};
 field("Title",oldV.title,pay.title);
 field("Category",oldV.category,pay.category);
 field("Poster",oldV.thumbnail_url,pay.thumbnail_url);
 field("Release date",oldV.release_date||"",pay.release_date||"");
 if(Number(oldV.rating||0)!==Number(pay.rating||0))out.push("Rating updated");
 field("Description",oldV.description,pay.description);
 field("Lead cast",oldV.actor_name,pay.actor_name);
 field("Storyline",oldV.storyline,pay.storyline);
 field("Runtime",oldV.runtime,pay.runtime);
 field("Trailer",oldV.trailer_url,pay.trailer_url);
 if(norm(oldV.cast_json)!==norm(pay.cast_json))out.push("Cast updated");
 const oldByQ={},newByQ={};
 for(const l of oldLinks||[])oldByQ[l.quality]=l;
 for(const l of pay.links||[])newByQ[l.quality]=l;
 for(const q of LINK_QUALITY_ORDER){
  const o=oldByQ[q],n=newByQ[q];
  if(o&&!n)out.push(q+" link removed");
  else if(!o&&n)out.push(q+" link added");
  else if(o&&n){
   if(o.url!==n.url)out.push(q+" link updated");
   if(norm(o.size)!==norm(n.size))out.push(q+" size updated");
  }
 }
 return out;
}
/* Apply a stored/submitted edit payload to the live card + links in
   one batch. Approval state is the caller's decision. */
/* Edit with a brand-new category (2026-12-26): the category row is
   created only when the edit goes live — Owner/Moderator direct
   edit, or pending-edit approval — never while an Admin edit is
   still waiting, so an unapproved category never becomes public.
   Idempotent: an existing slug/name wins and its canonical
   name/slug are written back into the payload. */
const slugifyCategoryName=v=>String(v||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,50).replace(/-+$/,"");
async function ensureCategory(env,name,slug,ownerId){
 const catName=String(name||"").trim(),catSlug=slugifyCategoryName(slug||catName);
 if(!catName||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(catSlug))return null;
 let cat=await env.DB.prepare("SELECT id,name,slug FROM categories WHERE slug=? OR lower(name)=lower(?)").bind(catSlug,catName).first();
 if(!cat){
  await env.DB.prepare("INSERT OR IGNORE INTO categories(id,slug,name,owner_id,sort_order) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),catSlug,catName,ownerId||null,Date.now()).run();
  cat=await env.DB.prepare("SELECT id,name,slug FROM categories WHERE slug=? OR lower(name)=lower(?)").bind(catSlug,catName).first();
 }
 return cat?{name:cat.name||catName,slug:cat.slug||catSlug}:null;
}
async function applyEditPayload(env,vid,pay,extraSets,extraVals,createCategoryOwnerId){
 await ensureTrailerColumn(env);
 /* A pending payload stored before trailers existed carries no
    trailer_url: keep the live card's trailer instead of wiping it. */
 if(pay.trailer_url===undefined){
  const cur=await env.DB.prepare("SELECT trailer_url FROM videos WHERE id=?").bind(vid).first().catch(()=>null);
  pay.trailer_url=cur?.trailer_url||"";
 }
 if(createCategoryOwnerId!==undefined){
  const cat=await ensureCategory(env,pay.category,pay.category_slug,createCategoryOwnerId);
  if(cat){pay.category=cat.name;pay.category_slug=cat.slug;}
 }
 const now=Date.now();
 const sets=["title=?","category=?","category_slug=?","thumbnail_url=?","description=?","featured=?","release_date=?","rating=?","actor_name=?","actor_photo=?","storyline=?","runtime=?","cast_json=?","trailer_url=?",...(extraSets||[]),"updated_at=?"];
 const vals=[pay.title,pay.category,pay.category_slug,pay.thumbnail_url,pay.description,pay.featured?1:0,pay.release_date||null,pay.rating,pay.actor_name,pay.actor_photo,pay.storyline,pay.runtime,pay.cast_json,pay.trailer_url||"",...(extraVals||[]),now];
 const head=[env.DB.prepare("UPDATE videos SET "+sets.join(",")+" WHERE id=?").bind(...vals,vid)];
 const oldLinks=(await env.DB.prepare("SELECT id,quality FROM video_links WHERE video_id=?").bind(vid).all()).results||[];
 try{await env.DB.batch([...head,...linkSyncStmts(env,vid,pay.links||[],now,true,oldLinks)]);}
 catch(e){if(!/size|no such column/i.test(String(e?.message||e)))throw e;
  await env.DB.batch([...head,...linkSyncStmts(env,vid,pay.links||[],now,false,oldLinks)]);}
 /* Year filter/folders read movie_metadata.release_year: keep it in
    step with the live release_date (clearing the date clears it). */
 await syncReleaseYear(env,vid,pay.release_date);
}

/* Pending-edit approve recheck (2026-12-26): a link that was free
   when the edit was submitted may have gone live on another card
   while the edit waited. Approving must not put the same download
   link on two cards, so approve re-runs the duplicate guard
   (excluding this card) and blocks, naming the other card; the
   pending edit stays for the moderator to resolve. */
async function pendingEditDuplicate(env,vid,pay){
 const urls=[...new Set((pay?.links||[]).map(l=>l.url).filter(Boolean))];
 if(!urls.length)return null;
 const dupes=await inQuery(env,urls,ph=>"SELECT l.quality,l.url,v.title FROM video_links l JOIN videos v ON v.id=l.video_id WHERE l.url IN ("+ph+") AND l.video_id<>? LIMIT 1",[vid]);
 return dupes[0]||null;
}

/* Ad gateway (/go): download buttons never carry the raw link. Public
   /api/videos returns only {id,quality,go} where go is an HMAC-signed
   opaque token naming the video_links row; the raw URL is released
   only by POST /api/go/<token>/resolve after the countdown, or at
   once for staff (owner/admin/moderator) and inside the 10-minute
   frequency-cap cookie window. Ad scripts live in
   ad-gateway/ad-config.js (Adsterra popunder here only; no pop
   formats on homepage/profiles; staff never load ads). */
const GO_COUNTDOWN_SECONDS=8,GO_CAP_SECONDS=600,GO_COOKIE="drm_ad_seen";
async function goSign(env,payload){
 const secret=String(env.SESSION_SECRET||"drm-go-gateway");
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return b64(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload)));
}
async function goToken(env,linkId,purpose,iat){
 const payload="v1."+linkId+"."+purpose+"."+iat;
 return payload+"."+await goSign(env,payload);
}
async function goParse(env,token){
 const parts=String(token||"").split(".");
 if(parts.length!==5||parts[0]!=="v1"||!/^[A-Za-z0-9_-]{8,80}$/.test(parts[1])||!["link","resolve"].includes(parts[2])||!/^\d+$/.test(parts[3]))return null;
 const payload=parts.slice(0,4).join("."),want=await goSign(env,payload);
 let d=want.length^parts[4].length;for(let i=0;i<Math.max(want.length,parts[4].length);i++)d|=(want.charCodeAt(i)||0)^(parts[4].charCodeAt(i)||0);
 return d===0?{linkId:parts[1],purpose:parts[2],iat:Number(parts[3])}:null;
}
async function goCapActive(req,env){
 const raw=(req.headers.get("Cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(GO_COOKIE+"="))?.slice(GO_COOKIE.length+1)||"";
 const [ts,sig]=raw.split(".");
 if(!/^\d+$/.test(ts||"")||!sig)return false;
 const want=await goSign(env,"cap."+ts);
 let d=want.length^sig.length;for(let i=0;i<Math.max(want.length,sig.length);i++)d|=(want.charCodeAt(i)||0)^(sig.charCodeAt(i)||0);
 return d===0&&Math.floor(Date.now()/1000)-Number(ts)<GO_CAP_SECONDS;
}
/* Visitor identity for click dedupe: session user, else the same
   server-signed drm_guest cookie the card reactions use (issued here
   when missing/invalid, so a first /go visit is still identifiable). */
async function goVisitor(req,env,sessionUser){
 if(sessionUser)return{key:"u:"+sessionUser.id,cookie:null};
 const raw=(req.headers.get("Cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith("drm_guest="))?.slice(10)||"";
 const [gid,gsig]=raw.split(".");
 let valid=false;
 if(/^[A-Za-z0-9-]{8,64}$/.test(gid||"")&&gsig){
  const want=await goSign(env,"guest."+gid);
  let d=want.length^gsig.length;for(let i=0;i<Math.max(want.length,gsig.length);i++)d|=(want.charCodeAt(i)||0)^(gsig.charCodeAt(i)||0);
  valid=d===0;
 }
 const id=valid?gid:crypto.randomUUID();
 return{key:"guest:"+id,cookie:valid?null:"drm_guest="+id+"."+await goSign(env,"guest."+id)+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000"};
}
async function goCount(req,env,row,userId,event,visitorKey){
 /* Country only (Cloudflare req.cf.country, two-letter code) — the IP
    itself is never stored. Migration 0032 adds the column; until it
    is applied the insert retries without country (fail-safe).
    Dedupe (migration 0039 visitor_key): the same visitor + link +
    event counts once per 10 minutes, so refreshing /go or resolving
    repeatedly cannot inflate the stats. Until 0039 is applied the
    dedupe check fails open to the plain insert below. */
 const country=/^[A-Z]{2}$/.test(req?.cf?.country||"")?req.cf.country:"";
 const now=Math.floor(Date.now()/1000);
 const base=[crypto.randomUUID(),row.video_id,row.id,row.quality||"",userId||null,event,now];
 if(visitorKey){
  try{
   const prev=await env.DB.prepare("SELECT id FROM download_clicks WHERE link_id=? AND event=? AND visitor_key=? AND created_at>=? LIMIT 1").bind(row.id,event,visitorKey,now-600).first();
   if(prev)return;
   try{await env.DB.prepare("INSERT INTO download_clicks(id,video_id,link_id,quality,user_id,event,created_at,country,visitor_key) VALUES(?,?,?,?,?,?,?,?,?)")
    .bind(...base,country,visitorKey).run();return;}
   catch(e){if(!/country|no such column/i.test(String(e?.message||e)))throw e;
    await env.DB.prepare("INSERT INTO download_clicks(id,video_id,link_id,quality,user_id,event,created_at,visitor_key) VALUES(?,?,?,?,?,?,?,?)")
     .bind(...base,visitorKey).run();return;}
  }catch(e){if(!/visitor_key|no such column/i.test(String(e?.message||e))){console.warn("download_clicks unavailable (migration 0031?)",String(e?.message||e));return;}}
 }
 try{await env.DB.prepare("INSERT INTO download_clicks(id,video_id,link_id,quality,user_id,event,created_at,country) VALUES(?,?,?,?,?,?,?,?)")
  .bind(...base,country).run();return;}
 catch(e){if(!/country|no such column/i.test(String(e?.message||e))){console.warn("download_clicks unavailable (migration 0031?)",String(e?.message||e));return;}}
 try{await env.DB.prepare("INSERT INTO download_clicks(id,video_id,link_id,quality,user_id,event,created_at) VALUES(?,?,?,?,?,?,?)")
  .bind(...base).run();}
 catch(e){console.warn("download_clicks unavailable (migration 0031?)",String(e?.message||e));}
}
/* 4A Download Receipt (gallery uiux-errors-10h): every quality of the
   same title, each with its OWN signed resolve token minted at the
   same iat as the selected one — so the countdown the visitor just
   waited covers whichever quality they pick on the receipt, and an
   early resolve of any of them still gets 425. Raw URLs never leave
   the server here; only POST resolve releases one, per quality. */
async function goQualities(env,videoId,iat){
 let rows;
 try{rows=(await env.DB.prepare("SELECT id,quality,size FROM video_links WHERE video_id=? ORDER BY sort_order").bind(videoId).all()).results||[];}
 catch(e){rows=(await env.DB.prepare("SELECT id,quality FROM video_links WHERE video_id=? ORDER BY sort_order").bind(videoId).all()).results||[];}
 return Promise.all(rows.map(async l=>({id:l.id,quality:l.quality||"Download",size:l.size||"",resolve_token:await goToken(env,l.id,"resolve",iat)})));
}
/* Public list cache (speed phase 4): GET /api/videos and /api/categories
   only — never admin/moderation/pending or any per-user payload. Both
   payloads are role-invariant public data (videos are filtered in SQL to
   published=1 AND approved; categories expose no owner/private fields),
   so no pending or private row can enter an entry. The key still names
   the visibility scope and the caller's role bucket, so a future
   role-dependent field cannot silently share an entry across roles.
   Neither handler reads a query parameter, so the query string is
   canonicalised out of the key (including it would only fragment or
   poison the cache); extra path segments bypass the cache entirely.
   Entries live 20s in this isolate, concurrent misses share one load,
   and every successful video/category/link write below bumps the
   version and clears the map, so this isolate never serves a pre-write
   list to a request that starts after the write. Other isolates, and a
   shared cache holding the anonymous s-maxage copy, converge within the
   same 20s TTL — that bounded staleness is the accepted trade. */
const PUBLIC_LIST_TTL_MS=20000;
let publicListVersion=0;
let lastAnalyticsCleanup=0;
const publicListCache=new Map();
/* IP rate limit (hashed bucket in login_rate_limits, raw IP never
   stored; fail-open if the bucket table is unavailable, like login/
   analytics). Returns true when the caller must be rejected 429. */
 /* OTP send rules (owner decision 2026-12-26): a code can be resent
    every 30 seconds, each code stays valid 10 minutes, and at most
    50 codes per email per day (Asia/Dhaka day) for register and reset. */
 async function otpDailyCount(env,email,kind,now){
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS otp_send_counts(email TEXT NOT NULL,kind TEXT NOT NULL,day INTEGER NOT NULL,count INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(email,kind,day))").run();
  const day=Math.floor((now+21600)/86400);
  const row=await env.DB.prepare("SELECT count FROM otp_send_counts WHERE email=? AND kind=? AND day=?").bind(email,kind,day).first();
  return Number(row?.count||0);
 }
 async function otpDailyIncrement(env,email,kind,now){
  const day=Math.floor((now+21600)/86400);
  await env.DB.prepare("INSERT INTO otp_send_counts(email,kind,day,count) VALUES(?,?,?,1) ON CONFLICT(email,kind,day) DO UPDATE SET count=count+1").bind(email,kind,day).run();
  await env.DB.prepare("DELETE FROM otp_send_counts WHERE day<?").bind(day-2).run();
 }
async function ipRateLimited(env,req,prefix,limit,windowSec=60){
 const ip=(req.headers.get("cf-connecting-ip")||"").trim()||(req.headers.get("x-forwarded-for")||"").split(",")[0].trim();
 if(!ip)return false;
 const now=Math.floor(Date.now()/1000);
 try{
  const key=prefix+await hexHash(ip);
  const row=await env.DB.prepare("SELECT locked_until FROM login_rate_limits WHERE bucket_key=?").bind(key).first();
  if(row&&Number(row.locked_until)>now)return true;
  await env.DB.prepare("INSERT INTO login_rate_limits(bucket_key,attempts,window_start,locked_until,updated_at) VALUES(?,1,?,0,?) ON CONFLICT(bucket_key) DO UPDATE SET attempts=CASE WHEN ?-window_start>=? THEN 1 ELSE attempts+1 END,window_start=CASE WHEN ?-window_start>=? THEN ? ELSE window_start END,locked_until=CASE WHEN (CASE WHEN ?-window_start>=? THEN 1 ELSE attempts+1 END)>=? THEN ?+? ELSE locked_until END,updated_at=?")
   .bind(key,now,now,now,windowSec,now,windowSec,now,now,windowSec,limit,now,windowSec,now).run();
 }catch(e){console.warn(prefix+"throttle unavailable",String(e?.message||e));}
 return false;
}
/* /api/cast result cache: same title looked up repeatedly (every
   detail open) must not re-spend TMDB quota. Found results only,
   1h TTL, bounded size. */
const castCache=new Map();
function bumpPublicLists(){publicListVersion++;publicListCache.clear()}
function publicListResponse(req,sessionUser,body){
 /* Shared-cache permission is anonymous-only: no session user and no
    session cookie at all. Signed-in responses stay no-store, exactly as
    before, even though the body itself is the same public list. */
 const anonymous=!sessionUser&&!cookieToken(req);
 return new Response(body,{status:200,headers:{"content-type":"application/json; charset=utf-8","cache-control":anonymous?"public, max-age=0, s-maxage=20":"no-store","x-content-type-options":"nosniff"}});
}
async function cachedPublicList(req,sessionUser,name,load){
 const role=!sessionUser?"anonymous":["owner","admin","moderator","user"].includes(sessionUser.role)?sessionUser.role:"other";
 const key=publicListVersion+":"+name+":visibility=public:role="+role;
 let entry=publicListCache.get(key);
 if(!entry||entry.expires<=Date.now()){
  const version=publicListVersion;
  const promise=(async()=>JSON.stringify(await load()))();
  entry={promise,expires:Date.now()+PUBLIC_LIST_TTL_MS};
  /* A write that lands while load() is in flight bumps the version and
     clears the map; only store while this entry still belongs to the
     current version, so a pre-write snapshot cannot repopulate it. */
  if(version===publicListVersion)publicListCache.set(key,entry);
  promise.catch(()=>{if(publicListCache.get(key)===entry)publicListCache.delete(key)});
 }
 return publicListResponse(req,sessionUser,await entry.promise);
}
async function activeRestriction(env,userId){
 const now=Math.floor(Date.now()/1000);
 return await env.DB.prepare("SELECT restriction_type,expires_at,reason,created_at FROM user_restrictions WHERE user_id=? AND (expires_at IS NULL OR expires_at>?)").bind(userId,now).first();
}
const restrictionJson=r=>r?{type:r.restriction_type,expiresAt:r.expires_at,reason:r.reason,createdAt:r.created_at}:null;
/* 6A peerVisibility (gallery site-big-errors-10): ONE central server
   guard for every peer-to-peer surface — presence, profile, follow,
   thread, thread-search, composer/send, reactions, unread/read-all,
   avatar, card react, follower notifications. Block = full
   separation both directions: neither side sees presence or the
   thread, and contact answers a generic not-found that never reveals
   the block. Restrict is directional: the restrictor keeps their
   Restricted folder readable/searchable; the restricted side loses
   presence + contact (same generic not-found). Exempt by design:
   own-state cleanup (unblock/flag toggles, delete-chat-for-me,
   remove-for-me, removing my own reaction, deleting my own message)
   and safety reports — blocking must never trap either side. */
function peerVisibilityFromRows(viewerId,peerId,rows){
 const mine=(rows||[]).find(r=>r.user_id===viewerId&&r.peer_id===peerId);
 const theirs=(rows||[]).find(r=>r.user_id===peerId&&r.peer_id===viewerId);
 const blockedByViewer=!!mine?.blocked,blockedByPeer=!!theirs?.blocked;
 const restrictedByViewer=!!mine?.restricted,restrictedByPeer=!!theirs?.restricted;
 const blocked=blockedByViewer||blockedByPeer;
 return {blocked,blockedByViewer,blockedByPeer,restrictedByViewer,restrictedByPeer,
  canContact:!blocked&&!restrictedByPeer,canSeePresence:!blocked&&!restrictedByPeer};
}
const PEER_VISIBILITY_OK=peerVisibilityFromRows(null,null,[]);
async function peerVisibilityRows(env,viewerId,peerIds){
 const ids=[...new Set((peerIds||[]).filter(id=>id&&id!==viewerId))];
 if(!viewerId||!ids.length)return [];
 const sql=cols=>"SELECT user_id,peer_id,"+cols+" FROM conversation_flags WHERE (user_id=? AND peer_id IN (SELECT value FROM json_each(?))) OR (peer_id=? AND user_id IN (SELECT value FROM json_each(?)))";
 const binds=[viewerId,JSON.stringify(ids),viewerId,JSON.stringify(ids)];
 try{return (await env.DB.prepare(sql("blocked,restricted")).bind(...binds).all()).results||[];}
 catch{try{return (await env.DB.prepare(sql("blocked")).bind(...binds).all()).results||[];}catch{return[]}}
}
async function peerVisibility(env,viewerId,peerId){
 if(!viewerId||!peerId||viewerId===peerId)return PEER_VISIBILITY_OK;
 return peerVisibilityFromRows(viewerId,peerId,await peerVisibilityRows(env,viewerId,[peerId]));
}
async function peerVisibilityMap(env,viewerId,peerIds){
 const rows=await peerVisibilityRows(env,viewerId,peerIds),out={};
 for(const id of new Set(peerIds||[]))if(id&&id!==viewerId)out[id]=peerVisibilityFromRows(viewerId,id,rows);
 return out;
}
// Mini audio player: preference key is user:<id> when logged in, else the
// server-signed drm_guest cookie identity (per browser, issued when
// missing) — never the IP, which guests on one network would share.
async function audioPrefKey(req,env){const u=await getSession(req,env);if(u)return{key:"user:"+u.id,cookie:null};const g=await goVisitor(req,env,null);return{key:"audio:"+g.key,cookie:g.cookie}}
/* Security Vault (3A Frosted Security Vault, gallery
   uiux-errors-10g): sessions carry a device label + coarse location
   captured at sign-in so the Settings sheet can list real devices.
   Columns are added lazily (migration 0047) and every write falls
   back to the original four columns, so sign-in never breaks before
   the migration lands. Only the SHA-256 token hash is ever stored,
   exactly as before; the raw token lives only in the HttpOnly
   cookie and is never returned by any endpoint. */
let sessionDeviceReady=false;
async function ensureSessionDeviceColumns(env){
 if(sessionDeviceReady)return;
 for(const c of ["device_label","device_kind","location_label"]){
  try{await env.DB.prepare("ALTER TABLE sessions ADD COLUMN "+c+" TEXT").run();}
  catch(e){if(!/duplicate column|already exists/i.test(String(e?.message||e)))throw e;}
 }
 sessionDeviceReady=true;
}
function sessionDevice(req){
 const ua=String(req?.headers?.get("user-agent")||"");
 const os=/Windows/i.test(ua)?"Windows":/Android/i.test(ua)?"Android":/iPhone/i.test(ua)?"iPhone":/iPad/i.test(ua)?"iPad":/Macintosh|Mac OS X/i.test(ua)?"macOS":/Linux/i.test(ua)?"Linux":"Unknown device";
 const browser=/Edg\//i.test(ua)?"Edge":/OPR\//i.test(ua)?"Opera":/Firefox\//i.test(ua)?"Firefox":/Chrome\//i.test(ua)?"Chrome":/Safari\//i.test(ua)?"Safari":"";
 const kind=/iPad/i.test(ua)?"tablet":/Android|iPhone|Mobile/i.test(ua)?"mobile":"desktop";
 const city=String(req?.cf?.city||"").trim().slice(0,60),country=String(req?.cf?.country||"").trim().slice(0,60);
 return{label:browser&&os!=="Unknown device"?os+" \u00b7 "+browser:os,kind,location:[city,country].filter(Boolean).join(", ")};
}
/* Public session id for the vault list/revoke: a one-way derivation
   of the stored hash, so neither the token nor its hash is exposed. */
async function sessionPublicId(env,tokenHash){return (await hash("session-id:"+tokenHash+":"+(env.SESSION_SECRET||""))).slice(0,32)}
async function newSession(id,env,req){const token=b64(crypto.getRandomValues(new Uint8Array(32))),now=Math.floor(Date.now()/1000),tokenHash=await hash(token);
 try{await ensureSessionDeviceColumns(env);const d=sessionDevice(req);
  await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires_at,created_at,device_label,device_kind,location_label) VALUES(?,?,?,?,?,?,?)").bind(tokenHash,id,now+SESSION_SECONDS,now,d.label,d.kind,d.location).run();
 }catch(e){await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(tokenHash,id,now+SESSION_SECONDS,now).run();}
 return token}
// Public settings: never expose secret-like keys (tmdb_api_key, *_key,
// *_secret, *token*, passwords...). Poster/TMDB lookups run server-side
// and read the key from env/D1 directly; the frontend only gets a boolean.
const SECRET_SETTING_KEY=/(^|_)(api_?key|secret|token|password|passwd|credential|private_?key)(_|$)|(_key|_secret)$/i;
async function settings(env){const rows=await env.DB.prepare("SELECT key,value FROM settings").all(),out={...DEFAULT_SETTINGS};let hasTmdbKey=!!env.TMDB_API_KEY;for(const r of rows.results||[]){const key=String(r.key||"");if(key==="tmdb_api_key"&&r.value)hasTmdbKey=true;if(key!=="ui_customization_config"&&!key.startsWith("movie_folder_name_override:")&&!SECRET_SETTING_KEY.test(key))out[key]=r.value}out.has_tmdb_key=hasTmdbKey;return out}
function originOK(req){const origin=req.headers.get("Origin");return !!origin&&origin===new URL(req.url).origin}
async function sendVerificationEmail(env,{to,code,type="user-registration",expiresInMinutes=10,expiresAt,reason}){
 const apiKey=env.RESEND_API_KEY;
 if(!apiKey)throw new Error("RESEND_API_KEY is not configured");
 const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
 const suspended=type==="account-suspended",reset=type==="password-reset";
 const subject=suspended?"Your DRM Premium account is temporarily suspended":`${String(code||"")} is your DRM– Premium code`;
 const expiry=suspended&&expiresAt?new Date(Number(expiresAt)*1000).toUTCString():"";
 const html=suspended
  ? `<div style="background:#f5f6f8;padding:32px 16px;font-family:Arial,sans-serif;color:#15171c"><div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e4e7ec;border-radius:12px;padding:28px"><h1 style="margin:0 0 20px;color:#111827;font-size:20px;letter-spacing:.06em"><img src="https://drmpremium.bond/apple-touch-icon.png" width="30" height="30" alt="" style="vertical-align:-8px;border-radius:7px;margin-right:9px">DRM– Premium. <span style="font-size:12px">&lt;/&gt;</span></h1><h2 style="font-size:18px">Account temporarily suspended</h2><p>Your DRM Premium account has been temporarily suspended.</p>${reason?`<p><strong>Reason:</strong> ${escapeHtml(reason)}</p>`:""}${expiry?`<p>Access is expected to be restored after ${escapeHtml(expiry)}.</p>`:""}<p style="color:#667085;font-size:13px">If you believe this is a mistake, contact the site administrator.</p></div></div>`
  : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#111112;margin:0;padding:0"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#1c1c1d;background-image:radial-gradient(300px 300px at 85% 0,rgba(90,167,255,.28),rgba(28,28,29,0) 60%);border:1px solid rgba(255,255,255,.1);border-radius:22px;font-family:'Segoe UI',Arial,sans-serif"><tr><td style="padding:28px 24px"><div style="font-family:'Segoe UI',Arial,sans-serif;font-size:19px;font-weight:700;letter-spacing:.08em;color:#ffffff;white-space:nowrap"><img src="https://drmpremium.bond/apple-touch-icon.png" width="30" height="30" alt="" style="vertical-align:-8px;border-radius:7px;margin-right:9px">DRM– Premium. <span style="font-size:12px;color:#d9e0ea">&lt;/&gt;</span></div><h2 style="font-size:25px;line-height:1.2;color:#e8eaed;margin:22px 0 8px">${reset?"Reset your password":"Verify your email"}</h2><p style="color:#b7bcc4;font-size:14px;line-height:1.65;margin:0">${reset?"Use this code to reset your DRM– Premium password.":"Welcome to DRM– Premium. Use this code to verify your email address."}</p><div style="white-space:nowrap;text-align:center;font-family:Consolas,'Courier New',monospace;font-weight:700;letter-spacing:8px;font-size:38px;padding:18px 6px 18px 14px;border-radius:16px;margin:22px 0 14px;background:rgba(90,167,255,.1);border:1px solid rgba(90,167,255,.4);color:#cfe6ff">${escapeHtml(code)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td><span style="display:inline-block;border-radius:999px;padding:5px 10px;font-size:11px;font-weight:700;background:rgba(90,167,255,.16);color:#8fc2ff">Valid 10 minutes</span></td><td align="right" style="font-size:12px;color:#9aa0a6">Use within 10 minutes</td></tr></table><div style="font-size:11px;color:#666c76;margin-top:20px;text-align:center">DRM– Premium. · drmpremium.bond</div></td></tr></table></td></tr></table>`;
 const text=suspended
  ? `DRM– Premium account temporarily suspended.\n${reason?`Reason: ${String(reason).slice(0,500)}\n`:""}${expiry?`Access is expected to be restored after ${expiry}.\n`:""}`
  : `DRM– Premium ${reset?"password reset":"verification"} code: ${String(code||"")}\nUse within 10 minutes.`;
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from:"DRM– Premium <verification@drmpremium.bond>",to:[to],subject,html,text})});
 let result={};try{result=await response.json()}catch{}
 if(!response.ok||!result.id)throw new Error("Resend email API failed with status "+response.status);
 return {provider:"resend",id:result.id};
}
async function handle(req,env){
 const u=new URL(req.url),p=u.pathname.replace(/^\/api\/?/,"").split("/").filter(Boolean),m=req.method;
 
 if(!env.DB)return fail("D1 database binding DB is not configured. Follow the setup guide.",503);
 
 if(m!=="GET"){if(!originOK(req))return fail("Cross-origin request blocked.",403);if(!(req.headers.get("content-type")||"").toLowerCase().includes("application/json"))return fail("JSON content type required.",415)}
 if(p[0]==="presence"&&m==="POST"){
  const now=Math.floor(Date.now()/1000),visitor=await getSession(req,env);
   if(visitor&&await activeRestriction(env,visitor.id)){await env.DB.prepare("DELETE FROM visitor_presence WHERE presence_key=?").bind("u:"+visitor.id).run().catch(()=>{});await env.DB.prepare("DELETE FROM admin_presence WHERE user_id=?").bind(visitor.id).run().catch(()=>{});return json({ok:true,restricted:true});}
  /* Active Status OFF (chat settings): never publish presence, and
     remove any row already there so the online list drops them now. */
  if(visitor){const d=await readBody(req).catch(()=>null);let activeOff=d?.active===false;if(!activeOff){try{const sr=await env.DB.prepare("SELECT settings_json FROM user_settings WHERE user_id=?").bind(visitor.id).first();const extra=sr?JSON.parse(sr.settings_json)?.extra:null;if(extra&&extra.chatActiveStatus===false)activeOff=true;}catch{}}if(activeOff){await env.DB.prepare("DELETE FROM visitor_presence WHERE presence_key=?").bind("u:"+visitor.id).run().catch(()=>{});await env.DB.prepare("DELETE FROM admin_presence WHERE user_id=?").bind(visitor.id).run().catch(()=>{});return json({ok:true,active:false});}}
  if(visitor){const hourStart=Math.floor(now/3600)*3600;await env.DB.prepare("INSERT INTO user_activity_hours(user_id,hour_start,last_seen) VALUES(?,?,?) ON CONFLICT(user_id,hour_start) DO UPDATE SET last_seen=excluded.last_seen").bind(visitor.id,hourStart,now).run();await env.DB.prepare("DELETE FROM user_activity_hours WHERE hour_start<?").bind(now-7776000).run();const key="u:"+visitor.id;await env.DB.prepare("INSERT INTO visitor_presence(presence_key,user_id,guest_label,last_seen) VALUES(?,?,NULL,?) ON CONFLICT(presence_key) DO UPDATE SET user_id=excluded.user_id,guest_label=NULL,last_seen=excluded.last_seen").bind(key,visitor.id,now).run();await env.DB.prepare("DELETE FROM visitor_presence WHERE last_seen<?").bind(now-45).run();return json({ok:true});}
  let token=visitorToken(req),isNew=!/^[A-Za-z0-9_-]{30,80}$/.test(token);
  /* New-guest creation is rate-limited per IP so scripts cannot flood
     the active list with fake guests; heartbeats carrying an existing
     visitor cookie are unaffected. */
  if(isNew&&await ipRateLimited(env,req,"presence-guest:",10))return fail("Too many new visitors from this network. Try again shortly.",429);
  if(isNew)token=b64(crypto.getRandomValues(new Uint8Array(32)));
  const visitorHash=await hash(token),key="g:"+visitorHash,label="Guest "+visitorHash.slice(0,5).toUpperCase();
  await env.DB.prepare("INSERT INTO visitor_presence(presence_key,user_id,guest_label,last_seen) VALUES(?,NULL,?,?) ON CONFLICT(presence_key) DO UPDATE SET last_seen=excluded.last_seen").bind(key,label,now).run();await env.DB.prepare("DELETE FROM visitor_presence WHERE last_seen<?").bind(now-45).run();
  return json({ok:true},200,isNew?{"set-cookie":VISITOR_COOKIE+"="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000"}:{});
 }
 if(p[0]==="auth"&&p[1]==="register-otp"&&m==="POST"){
  if(!env.SESSION_SECRET||!env.OWNER_EMAIL||!env.RESEND_API_KEY)return fail("Account registration email service is not configured. Set RESEND_API_KEY in Cloudflare Pages.",503);
  const d=await readBody(req),email=String(d?.email||"").trim().toLowerCase(),username=String(d?.username||"").trim(),password=d?.password;
  if(!emailOK(email)||!/^[a-zA-Z0-9_]{3,30}$/.test(username)||!passwordOK(password))return fail("Enter a valid email, a 3–30 character username and a password of at least 8 characters.",400);
  if(RESERVED_USERNAMES.has(username.toLowerCase()))return fail("This username is not available.",409);
  if(email===String(env.OWNER_EMAIL).trim().toLowerCase())return fail("This email is reserved for the Owner account.",409);
  const emailTaken=await env.DB.prepare("SELECT id FROM users WHERE email=? COLLATE NOCASE").bind(email).first();
  if(emailTaken)return fail("This email is already registered.",409);
  const usernameTaken=await env.DB.prepare("SELECT id FROM users WHERE username=? COLLATE NOCASE").bind(username).first();
  if(usernameTaken)return fail("This username is not available.",409);
  const now=Math.floor(Date.now()/1000),ip=req.headers.get("CF-Connecting-IP")||"unknown",ipHash=await hash(ip+env.SESSION_SECRET);
  await env.DB.prepare("DELETE FROM user_registration_otps WHERE expires_at<?").bind(now).run();
  const recent=await env.DB.prepare("SELECT created_at FROM user_registration_otps WHERE email=?").bind(email).first();
  if(recent&&now-Number(recent.created_at)<30)return fail("Wait 30 seconds before requesting a new code.",429);
  if(await otpDailyCount(env,email,"register",now)>=50)return fail("Daily code limit reached. Try again tomorrow.",429);
  if(await ipRateLimited(env,req,"otp:",30,3600))return fail("Too many codes requested from this network. Try again later.",429);
  const random=new Uint32Array(1);crypto.getRandomValues(random);const code=String(100000+(random[0]%900000));
  const codeHash=await hash(email+":"+code+":"+env.SESSION_SECRET),passwordHashValue=await makePassword(password);
  await env.DB.prepare("INSERT INTO user_registration_otps(email,username,password_hash,code_hash,ip_hash,expires_at,attempts,created_at) VALUES(?,?,?,?,?,?,0,?) ON CONFLICT(email) DO UPDATE SET username=excluded.username,password_hash=excluded.password_hash,code_hash=excluded.code_hash,ip_hash=excluded.ip_hash,expires_at=excluded.expires_at,attempts=0,created_at=excluded.created_at").bind(email,username,passwordHashValue,codeHash,ipHash,now+600,now).run();
  try{await sendVerificationEmail(env,{to:email,code,type:"user-registration",expiresInMinutes:10});}catch(e){await env.DB.prepare("DELETE FROM user_registration_otps WHERE email=?").bind(email).run();console.error("Registration email failed",String(e?.message||e));return fail("Could not send the verification email. Check the email service configuration.",502)}
  await otpDailyIncrement(env,email,"register",now);
  return json({ok:true,message:"A 6-digit verification code has been sent to your email. Enter it within 10 minutes."});
 }
 if(p[0]==="auth"&&p[1]==="register-verify"&&m==="POST"){
  if(!env.SESSION_SECRET)return fail("Session service is not configured.",503);
  const d=await readBody(req),email=String(d?.email||"").trim().toLowerCase(),username=String(d?.username||"").trim(),password=d?.password,code=String(d?.code||"").trim();
  if(!emailOK(email)||!/^[a-zA-Z0-9_]{3,30}$/.test(username)||!passwordOK(password)||!/^[0-9]{6}$/.test(code))return fail("Email, username, password or verification code is incorrect.",400);
  const now=Math.floor(Date.now()/1000),pending=await env.DB.prepare("SELECT * FROM user_registration_otps WHERE email=?").bind(email).first();
  if(!pending||Number(pending.expires_at)<now)return fail("The code has expired. Request a new code.",403);
  if(Number(pending.attempts)>=5)return fail("Maximum wrong-code attempts reached. Request a new code.",403);
  if(pending.username!==username||pending.password_hash!==await makePasswordForRegistrationCheck(password,pending.password_hash))return fail("Registration details have changed. Request a new verification code.",400);
  const expected=await hash(email+":"+code+":"+env.SESSION_SECRET);
  if(expected!==pending.code_hash){await env.DB.prepare("UPDATE user_registration_otps SET attempts=attempts+1 WHERE email=?").bind(email).run();return fail("Verification code is incorrect.",403)}
  const emailTaken=await env.DB.prepare("SELECT id FROM users WHERE email=? COLLATE NOCASE").bind(email).first();
  if(emailTaken){await env.DB.prepare("DELETE FROM user_registration_otps WHERE email=?").bind(email).run();return fail("This email is already registered.",409)}
  if(RESERVED_USERNAMES.has(username.toLowerCase())){await env.DB.prepare("DELETE FROM user_registration_otps WHERE email=?").bind(email).run();return fail("This username is not available.",409)}
  const usernameTaken=await env.DB.prepare("SELECT id FROM users WHERE username=? COLLATE NOCASE").bind(username).first();
  if(usernameTaken){await env.DB.prepare("DELETE FROM user_registration_otps WHERE email=?").bind(email).run();return fail("This username is not available.",409)}
  const id=crypto.randomUUID();
  try{await env.DB.prepare("INSERT INTO users(id,email,username,password_hash,role,email_verified,created_at) VALUES(?,?,?,?,'user',1,?)").bind(id,email,username.toLowerCase(),pending.password_hash,now).run();}
  catch(e){console.error("Public user registration failed",e);return fail("Could not create the account. The email or username may already be in use.",409)}
  await env.DB.prepare("DELETE FROM user_registration_otps WHERE email=?").bind(email).run();
  const token=await newSession(id,env,req);return json({ok:true,user:{id,email,username,role:"user"},message:"Account created."},201,{"set-cookie":cookie(token)});
 }
 if(p[0]==="auth"&&p[1]==="reset-otp"&&m==="POST"){
  /* Password reset (2026-12-26): same OTP pattern as registration.
     Response is identical whether or not the email has an account
     (a dummy row keeps rate-limit behaviour uniform), so this route
     cannot be used to enumerate registered emails. */
  if(!env.SESSION_SECRET||!env.RESEND_API_KEY)return fail("Password reset email service is not configured.",503);
  const d=await readBody(req),email=String(d?.email||"").trim().toLowerCase();
  const generic={ok:true,message:"If an account exists for that email, a 6-digit reset code has been sent. Enter it within 10 minutes."};
  if(!emailOK(email))return json(generic);
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS password_reset_otps(email TEXT PRIMARY KEY,user_id TEXT,code_hash TEXT NOT NULL,ip_hash TEXT,expires_at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL)").run();
  const now=Math.floor(Date.now()/1000),ip=req.headers.get("CF-Connecting-IP")||"unknown",ipHash=await hash(ip+env.SESSION_SECRET);
  await env.DB.prepare("DELETE FROM password_reset_otps WHERE expires_at<?").bind(now).run();
  const recent=await env.DB.prepare("SELECT created_at FROM password_reset_otps WHERE email=?").bind(email).first();
  if(recent&&now-Number(recent.created_at)<30)return fail("Wait 30 seconds before requesting a new code.",429);
  if(await otpDailyCount(env,email,"reset",now)>=50)return fail("Daily code limit reached. Try again tomorrow.",429);
  if(await ipRateLimited(env,req,"otp:",30,3600))return fail("Too many codes requested from this network. Try again later.",429);
  const user=await env.DB.prepare("SELECT id FROM users WHERE email=? COLLATE NOCASE").bind(email).first();
  const random=new Uint32Array(1);crypto.getRandomValues(random);const code=String(100000+(random[0]%900000));
  const codeHash=await hash("reset:"+email+":"+(user?code:String(random[0]))+":"+env.SESSION_SECRET);
  await env.DB.prepare("INSERT INTO password_reset_otps(email,user_id,code_hash,ip_hash,expires_at,attempts,created_at) VALUES(?,?,?,?,?,0,?) ON CONFLICT(email) DO UPDATE SET user_id=excluded.user_id,code_hash=excluded.code_hash,ip_hash=excluded.ip_hash,expires_at=excluded.expires_at,attempts=0,created_at=excluded.created_at").bind(email,user?user.id:null,codeHash,ipHash,now+600,now).run();
  if(user){try{await sendVerificationEmail(env,{to:email,code,type:"password-reset",expiresInMinutes:10});}catch(e){await env.DB.prepare("DELETE FROM password_reset_otps WHERE email=?").bind(email).run();console.error("Password reset email failed",String(e?.message||e));return fail("Could not send the reset email. Check the email service configuration.",502)}}
  await otpDailyIncrement(env,email,"reset",now);
  return json(generic);
 }
 if(p[0]==="auth"&&p[1]==="reset-verify"&&m==="POST"){
  if(!env.SESSION_SECRET)return fail("Session service is not configured.",503);
  const d=await readBody(req),email=String(d?.email||"").trim().toLowerCase(),code=String(d?.code||"").trim(),password=d?.password;
  if(!emailOK(email)||!/^[0-9]{6}$/.test(code))return fail("Email or reset code is incorrect.",400);
  if(!passwordOK(password))return fail("Enter a new password of at least 8 characters.",400);
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS password_reset_otps(email TEXT PRIMARY KEY,user_id TEXT,code_hash TEXT NOT NULL,ip_hash TEXT,expires_at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL)").run();
  const now=Math.floor(Date.now()/1000),pending=await env.DB.prepare("SELECT * FROM password_reset_otps WHERE email=?").bind(email).first();
  if(!pending||!pending.user_id||Number(pending.expires_at)<now)return fail("The code has expired. Request a new code.",403);
  if(Number(pending.attempts)>=5)return fail("Maximum wrong-code attempts reached. Request a new code.",403);
  const expected=await hash("reset:"+email+":"+code+":"+env.SESSION_SECRET);
  if(expected!==pending.code_hash){await env.DB.prepare("UPDATE password_reset_otps SET attempts=attempts+1 WHERE email=?").bind(email).run();return fail("Reset code is incorrect.",403)}
  /* New password + every existing session invalidated + code consumed,
     in one batch. */
  await env.DB.batch([
   env.DB.prepare("UPDATE users SET password_hash=? WHERE id=?").bind(await makePassword(password),pending.user_id),
   env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(pending.user_id),
   env.DB.prepare("DELETE FROM password_reset_otps WHERE email=?").bind(email)
  ]);
  return json({ok:true,message:"Password updated. Sign in with your new password."});
 }
 if(p[0]==="auth"&&p[1]==="status"&&m==="GET")return json({configured:await adminsExist(env.DB)});
 if(p[0]==="auth"&&p[1]==="owner-otp"&&m==="POST"){
  if(await adminsExist(env.DB))return fail("Initial setup is already complete.",409);
  if(!env.OWNER_EMAIL||!env.SESSION_SECRET||!env.RESEND_API_KEY)return fail("Owner email verification is not configured. Set OWNER_EMAIL, SESSION_SECRET and RESEND_API_KEY in Cloudflare Pages.",503);
  const d=await readBody(req),email=String(d?.email||"").trim().toLowerCase();
  if(!emailOK(email)||email!==env.OWNER_EMAIL.toLowerCase())return fail("The email does not match the designated Owner email.",403);
  const now=Math.floor(Date.now()/1000),recent=await env.DB.prepare("SELECT created_at FROM owner_setup_otps ORDER BY created_at DESC LIMIT 1").first();
  if(recent&&now-Number(recent.created_at)<60)return fail("Wait 1 minute before requesting a new code.",429);
  const random=new Uint32Array(1);crypto.getRandomValues(random);const code=String(100000+(random[0]%900000));
  const codeHash=await hash(email+":"+code+":"+env.SESSION_SECRET);
  await env.DB.prepare("DELETE FROM owner_setup_otps").run();
  await env.DB.prepare("INSERT INTO owner_setup_otps(email,code_hash,expires_at,attempts,created_at) VALUES(?,?,?,0,?)").bind(email,codeHash,now+600,now).run();
   try{await sendVerificationEmail(env,{to:email,code,type:"owner-verification",expiresInMinutes:10});}catch(e){await env.DB.prepare("DELETE FROM owner_setup_otps").run();console.error("Owner OTP email failed",String(e?.message||e));return fail("Could not send the verification email. Check the email service configuration.",502)}
  return json({ok:true,message:"A verification code has been sent by email."});
 }
 if(p[0]==="auth"&&p[1]==="setup"&&m==="POST"){
  if(await adminsExist(env.DB))return fail("Initial setup is already complete.",409);
  if(!env.SESSION_SECRET)return fail("Cloudflare SESSION_SECRET is not configured.",503);
  const d=await readBody(req),email=String(d?.email||"").trim().toLowerCase(),otp=String(d?.code||"").trim();
  if(!emailOK(email)||email!==String(env.OWNER_EMAIL||"").toLowerCase()||!passwordOK(d?.password)||!textOK(d?.username,30)||!/^[a-zA-Z0-9_]{3,30}$/.test(d.username)||!/^\d{6}$/.test(otp))return fail("Enter the correct Owner email, 6-digit code, username and a password of at least 8 characters.");
  const now=Math.floor(Date.now()/1000),record=await env.DB.prepare("SELECT * FROM owner_setup_otps WHERE email=?").bind(email).first();
  if(!record||Number(record.expires_at)<now||Number(record.attempts)>=5)return fail("The code has expired or the attempt limit was exceeded. Request a new code.",403);
  const expected=await hash(email+":"+otp+":"+env.SESSION_SECRET);
  if(expected!==record.code_hash){await env.DB.prepare("UPDATE owner_setup_otps SET attempts=attempts+1 WHERE email=?").bind(email).run();return fail("Verification code is incorrect.",403)}
  const id=crypto.randomUUID();
  try {
   await env.DB.batch([
    env.DB.prepare("INSERT INTO users(id,email,username,password_hash,role,email_verified,created_at) VALUES(?,?,?,?,'owner',1,?)").bind(id,email,String(d.username).toLowerCase(),await makePassword(d.password),Date.now()),
    env.DB.prepare("UPDATE videos SET owner_id=? WHERE owner_id IS NULL").bind(id),
    env.DB.prepare("UPDATE categories SET owner_id=? WHERE owner_id IS NULL").bind(id),
    env.DB.prepare("DELETE FROM owner_setup_otps").bind()
   ]);
  } catch(e) {
   if(await adminsExist(env.DB))return fail("Initial setup is already complete.",409);
   console.error("Owner bootstrap failed",e);
   return fail("DB_ERROR: "+String(e?.message||e).slice(0,240),409);
  }
  const token=await newSession(id,env,req);return json({ok:true},201,{"set-cookie":cookie(token)});
 }
 if(p[0]==="auth"&&p[1]==="login"&&m==="POST"){
  if(!env.SESSION_SECRET)return fail("Cloudflare SESSION_SECRET is not configured.",503);
  const d=await readBody(req),identifier=String(d?.identifier??d?.email??"").trim();
  const isEmail=identifier.includes("@")&&!identifier.startsWith("@");
  const username=identifier.replace(/^@/,"");
  if(typeof d?.password!=="string"||(isEmail?!emailOK(identifier):!/^[a-zA-Z0-9_]{3,30}$/.test(username)))return fail("Email/Username and password are required.");
   const now=Math.floor(Date.now()/1000);
   /* No login lockout (owner decision 2026-12-26): repeated wrong
      passwords never block anyone from signing in. */
  const user=isEmail
   ?await env.DB.prepare("SELECT id,email,username,password_hash,role,email_verified FROM users WHERE email=? COLLATE NOCASE").bind(identifier.toLowerCase()).first()
   :await env.DB.prepare("SELECT id,email,username,password_hash,role,email_verified FROM users WHERE username=? COLLATE NOCASE").bind(username).first();
   if(!user){await verifyPassword(d.password,"AAAAAAAAAAAAAAAAAAAAAA==.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");return fail("Incorrect credentials.",401);}
   if(!await verifyPassword(d.password,user.password_hash))return fail("Incorrect credentials.",401);
   if(user.email_verified===0)return fail("Incorrect credentials.",401);
  const restriction=await env.DB.prepare("SELECT restriction_type,expires_at,reason,created_at FROM user_restrictions WHERE user_id=? AND (expires_at IS NULL OR expires_at>?)").bind(user.id,now).first();
  /* Restriction is revealed only AFTER the password verified, so this
     leaks nothing to credential guessers. The real message (reason +
     expiry) goes in error for text-status login forms, and structured
     in restriction so the homepage can show the suspension screen. */
  if(restriction){const until=restriction.expires_at?new Date(Number(restriction.expires_at)*1000).toUTCString():"";const reason=String(restriction.reason||"").trim();const msg=(restriction.restriction_type==="ban"?"This account has been permanently banned.":"This account is temporarily suspended.")+(reason?" Reason: "+reason:"")+(until?" Access is restored after "+until+".":"");return json({error:msg,restricted:true,restriction:restrictionJson(restriction)},403)}
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at<?").bind(now).run();
  const token=await newSession(user.id,env,req);return json({ok:true},200,{"set-cookie":cookie(token)});
 }
  if(p[0]==="auth"&&p[1]==="access-state"&&m==="GET"){const u=await getSession(req,env);if(!u)return json({authenticated:false,restricted:false});const r=await activeRestriction(env,u.id);return json({authenticated:!r,restricted:!!r,user:r?null:u,restriction:restrictionJson(r)})}
  /* A banned/suspended session is NOT signed in anywhere: auth/me reports
     authenticated:false (+ the restriction) so no page renders signed-in
     UI that then breaks on 423s. The homepage reads access-state and
     shows the ban/suspension screen instead. */
  if(p[0]==="auth"&&p[1]==="me"&&m==="GET"){const u=await getSession(req,env);if(!u)return json({authenticated:false});const r=await activeRestriction(env,u.id);return json(r?{authenticated:false,restricted:true,restriction:restrictionJson(r)}:{authenticated:true,user:u})}
 if(p[0]==="auth"&&p[1]==="logout"&&m==="POST"){const t=cookieToken(req);if(t)await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await hash(t)).run();return json({ok:true},200,{"set-cookie":clearCookie()})}
 const sessionUser=await getSession(req,env);if(sessionUser){const restriction=await activeRestriction(env,sessionUser.id);if(restriction&&!(p[0]==="auth"&&p[1]==="access-state"))return json({error:"Account access is restricted.",restricted:true,restriction:restrictionJson(restriction)},423)}

 /* Recruitment Program 2027 (/developer): public seat counts +
    own application; apply/withdraw for members; verdict for
    Owner/Moderator. Rules live in functions/_recruitment.js,
    shared with the Telegram bot buttons. Banned/suspended
    sessions already stopped at the restriction gate above. */
 if(p[0]==="developer"&&p.length===1){
  await ensureRecruitment(env);
  const publicApp=a=>a?{id:a.id,position:a.position,full_name:a.full_name,experience:a.experience,availability:a.availability,category:a.category,telegram_username:a.telegram_username,status:a.status,created_at:Number(a.created_at),decided_at:a.decided_at?Number(a.decided_at):null}:null;
  if(m==="GET"){
   const seats=await seatCounts(env);
   const out={ok:true,open:recruitOpen(),deadline:RECRUIT_DEADLINE_MS,seats,
    me:sessionUser?{username:sessionUser.username,role:sessionUser.role}:null,
    my_application:null,staff:null};
   if(sessionUser){
    out.my_application=publicApp(await env.DB.prepare(
     "SELECT * FROM recruitment_applications WHERE user_id=? ORDER BY created_at DESC LIMIT 1").bind(sessionUser.id).first());
    if(["owner","moderator"].includes(sessionUser.role)){
     const pending=(await env.DB.prepare(
      "SELECT a.*,u.username AS site_username FROM recruitment_applications a JOIN users u ON u.id=a.user_id WHERE a.status='pending' ORDER BY a.created_at ASC LIMIT 200").all()).results||[];
     const counts=(await env.DB.prepare(
      "SELECT status,COUNT(*) AS n FROM recruitment_applications GROUP BY status").all()).results||[];
     out.staff={pending:pending.map(a=>({...publicApp(a),site_username:a.site_username})),
      counts:Object.fromEntries(counts.map(c=>[c.status,Number(c.n)]))};
    }
   }
   return json(out);
  }
  if(m==="POST"){
   if(!sessionUser)return fail("Login required. Create a free account, then apply.",401);
   const d=await readBody(req),action=String(d?.action||"");
   if(action==="apply"){
    if(!recruitOpen())return fail("Applications closed on 31 January 2027.",410);
    if(["owner","moderator","admin"].includes(sessionUser.role))
     return fail("You already hold a staff position on DRM– Premium.",409);
    if(await ipRateLimited(env,req,"developer-apply:",5,3600))
     return fail("Too many applications from this network. Try again later.",429);
    const position=d?.position==="moderator"?"moderator":d?.position==="admin"?"admin":null;
    const fullName=String(d?.full_name||"").trim().slice(0,80);
    const experience=String(d?.experience||"").trim().slice(0,1500);
    const availability=String(d?.availability||"").trim().slice(0,120);
    const category=String(d?.category||"").trim().slice(0,80);
    const tgUser=String(d?.telegram_username||"").trim().replace(/^@/,"").toLowerCase();
    if(!position)return fail("Choose a position: Administrator or Moderator.",400);
    if(fullName.length<3)return fail("Enter your full name.",400);
    if(experience.length<10)return fail("Tell us your previous experience and how long you did it.",400);
    if(!availability)return fail("Enter your daily availability.",400);
    if(!category)return fail("Enter the content category you intend to upload.",400);
    if(!/^[a-z0-9_]{5,32}$/.test(tgUser))return fail("Enter a valid Telegram username (5-32 letters, numbers or underscores).",400);
    if(d?.confirm_hidden!==true)
     return fail("Confirm that your Telegram profile picture and phone number are hidden. Applications without this are rejected.",400);
    const mine=await env.DB.prepare(
     "SELECT status,created_at FROM recruitment_applications WHERE user_id=? ORDER BY created_at DESC LIMIT 1").bind(sessionUser.id).first();
    if(mine?.status==="pending")return fail("You already have a pending application. Withdraw it before applying again.",409);
    if(mine?.status==="approved")return fail("Your application was already approved.",409);
    const recent=await env.DB.prepare(
     "SELECT COUNT(*) AS n FROM recruitment_applications WHERE user_id=? AND created_at>?").bind(sessionUser.id,Date.now()-86400000).first();
    if(Number(recent?.n)>=3)return fail("Too many applications today. Try again tomorrow.",429);
    const dupe=await env.DB.prepare(
     "SELECT id FROM recruitment_applications WHERE telegram_username=? AND status='pending' AND user_id<>? LIMIT 1").bind(tgUser,sessionUser.id).first();
    if(dupe)return fail("This Telegram username already has a pending application.",409);
    const app={id:crypto.randomUUID(),user_id:sessionUser.id,position,full_name:fullName,
     experience,availability,category,telegram_username:tgUser,status:"pending",created_at:Date.now()};
    await env.DB.prepare(
     "INSERT INTO recruitment_applications(id,user_id,position,full_name,experience,availability,category,telegram_username,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)")
     .bind(app.id,app.user_id,app.position,app.full_name,app.experience,app.availability,app.category,app.telegram_username,"pending",app.created_at).run();
    const posLabel=position==="moderator"?"Moderator":"Administrator";
    await notifyUsers(env,await staffSiteIds(env),"application",
     `New ${posLabel} application`,
     `${fullName} (@${sessionUser.username}) applied for ${posLabel}. Review at drmpremium.bond/developer`,sessionUser.id);
    await notifyStaffTelegram(env,app,sessionUser.username);
    return json({ok:true,application:publicApp(app)});
   }
   if(action==="withdraw"){
    const mine=await env.DB.prepare(
     "SELECT id FROM recruitment_applications WHERE user_id=? AND status='pending' ORDER BY created_at DESC LIMIT 1").bind(sessionUser.id).first();
    if(!mine)return fail("No pending application to withdraw.",404);
    await env.DB.prepare(
     "UPDATE recruitment_applications SET status='withdrawn',decided_at=? WHERE id=? AND status='pending'").bind(Date.now(),mine.id).run();
    await env.DB.prepare(
     "UPDATE notifications SET read_at=? WHERE type='application' AND actor_id=? AND read_at IS NULL").bind(Date.now(),sessionUser.id).run().catch(()=>{});
    return json({ok:true});
   }
   if(action==="verdict"){
    if(!["owner","moderator"].includes(sessionUser.role))return fail("Owner/Moderator only.",403);
    const decision=d?.decision==="approved"?"approved":d?.decision==="rejected"?"rejected":null;
    if(!decision||typeof d?.id!=="string")return fail("Invalid verdict.",400);
    const r=await verdictApplication(env,d.id,decision,sessionUser.id);
    if(!r.ok)return fail(r.error,r.status||400);
    return json({ok:true,application:publicApp(r.app),seats:await seatCounts(env)});
   }
   return fail("Unknown action.",400);
  }
  return fail("Method not allowed.",405);
 }

 /* Security Vault (3A): change password + active sessions, Settings
    sheet Account section. Signed-in only (restriction gate above
    already ran). Responses never contain the session token or its
    hash — sessions are named by sessionPublicId only. */
 if(p[0]==="auth"&&p[1]==="change-password"&&p.length===2&&m==="POST"){
  if(!sessionUser)return fail("Login required.",401);
  if(await ipRateLimited(env,req,"change-password:",10))return fail("Too many attempts. Try again in a minute.",429);
  const d=await readBody(req),current=d?.current_password,next=d?.new_password;
  if(typeof current!=="string"||!current)return fail("Enter your current password.",400);
  if(!passwordOK(next))return fail("Enter a new password of at least 8 characters.",400);
  if(next===current)return fail("New password must be different from the current password.",400);
  const row=await env.DB.prepare("SELECT password_hash FROM users WHERE id=?").bind(sessionUser.id).first();
  if(!row||!await verifyPassword(current,row.password_hash))return fail("Current password is incorrect.",403);
  /* New hash + every OTHER session revoked in one batch; this
     device stays signed in (gallery 3A behaviour). */
  const currentHash=await hash(cookieToken(req));
  const results=await env.DB.batch([
   env.DB.prepare("UPDATE users SET password_hash=? WHERE id=?").bind(await makePassword(next),sessionUser.id),
   env.DB.prepare("DELETE FROM sessions WHERE user_id=? AND token_hash<>?").bind(sessionUser.id,currentHash)]);
  return json({ok:true,revoked_sessions:Number(results?.[1]?.meta?.changes||0)});
 }
 if(p[0]==="auth"&&p[1]==="sessions"&&p.length===2&&m==="GET"){
  if(!sessionUser)return fail("Login required.",401);
  const now=Math.floor(Date.now()/1000),currentHash=await hash(cookieToken(req));
  await ensureSessionDeviceColumns(env).catch(()=>{});
  /* Backfill this device's label for sessions created before 3A. */
  try{const d=sessionDevice(req);
   await env.DB.prepare("UPDATE sessions SET device_label=?,device_kind=?,location_label=? WHERE token_hash=? AND (device_label IS NULL OR device_label='')").bind(d.label,d.kind,d.location,currentHash).run();
  }catch(e){}
  let rows;
  try{rows=(await env.DB.prepare("SELECT token_hash,created_at,expires_at,device_label,device_kind,location_label FROM sessions WHERE user_id=? AND expires_at>? ORDER BY created_at DESC").bind(sessionUser.id,now).all()).results||[];}
  catch(e){rows=(await env.DB.prepare("SELECT token_hash,created_at,expires_at FROM sessions WHERE user_id=? AND expires_at>? ORDER BY created_at DESC").bind(sessionUser.id,now).all()).results||[];}
  const sessions=[];
  for(const r of rows)sessions.push({id:await sessionPublicId(env,r.token_hash),current:r.token_hash===currentHash,
   device:r.device_label||"Unknown device",kind:r.device_kind||"desktop",location:r.location_label||"",
   created_at:Number(r.created_at)||0,expires_at:Number(r.expires_at)||0});
  sessions.sort((a,b)=>(b.current-a.current)||(b.created_at-a.created_at));
  return json({ok:true,sessions});
 }
 if(p[0]==="auth"&&p[1]==="sessions"&&p[2]==="revoke"&&p.length===3&&m==="POST"){
  if(!sessionUser)return fail("Login required.",401);
  const d=await readBody(req),id=typeof d?.id==="string"?d.id:"";
  if(!/^[A-Za-z0-9_-]{32}$/.test(id))return fail("Session not found.",404);
  const now=Math.floor(Date.now()/1000),currentHash=await hash(cookieToken(req));
  const rows=(await env.DB.prepare("SELECT token_hash FROM sessions WHERE user_id=? AND expires_at>?").bind(sessionUser.id,now).all()).results||[];
  let target=null;
  for(const r of rows)if(await sessionPublicId(env,r.token_hash)===id){target=r.token_hash;break;}
  if(!target)return fail("Session not found.",404);
  if(target===currentHash)return fail("This is your current session. Use Log out to end it.",400);
  const result=await env.DB.prepare("DELETE FROM sessions WHERE user_id=? AND token_hash=?").bind(sessionUser.id,target).run();
  return json({ok:true,revoked:Number(result.meta.changes||0)});
 }
 if(p[0]==="auth"&&p[1]==="sessions"&&p[2]==="revoke-others"&&p.length===3&&m==="POST"){
  if(!sessionUser)return fail("Login required.",401);
  const currentHash=await hash(cookieToken(req));
  const result=await env.DB.prepare("DELETE FROM sessions WHERE user_id=? AND token_hash<>?").bind(sessionUser.id,currentHash).run();
  return json({ok:true,revoked_sessions:Number(result.meta.changes||0)});
 }

 if(p[0]==="movie-library"&&p[1]==="folder-name-overrides"&&p.length===2&&m==="GET"){
  try{
   const prefix="movie_folder_name_override:";
   const rows=await env.DB.prepare("SELECT key,value FROM settings WHERE substr(key,1,?)=?").bind(prefix.length,prefix).all();
   const overrides={};
   for(const row of rows.results||[]){
    const id=String(row.key||"").slice(prefix.length);
    if(/^[A-Za-z0-9_-]{1,120}$/.test(id)&&typeof row.value==="string"&&row.value.length<=100)overrides[id]=displayMovieFolderName(row.value);
   }
   return json({overrides});
  }catch{return fail("Folder name overrides are unavailable.",503)}
 }
 /* Custom folders are PUBLIC collections (owner decision
    2026-12-26): every folder, custom ones included, is listed and
    browsable by guests here. There is no private-folder promise. */
 if(p[0]==="movie-library"&&p[1]==="browse"&&m==="GET"){
  const folderId=(u.searchParams.get("folder_id")||"").trim().slice(0,120)||null;
  const searchTerm=(u.searchParams.get("q")||"").trim().slice(0,100);
  const yearParam=(u.searchParams.get("year")||"").trim();
  if(yearParam&&yearParam!=="unknown"&&(!/^\d{4}$/.test(yearParam)||Number(yearParam)<1888||Number(yearParam)>2100))return fail("Invalid release year.",400);
  const requestedLimit=Number(u.searchParams.get("limit")||36),requestedOffset=Number(u.searchParams.get("offset")||0);
  const limit=Number.isFinite(requestedLimit)?Math.min(60,Math.max(1,Math.floor(requestedLimit))):36;
  const offset=Number.isFinite(requestedOffset)?Math.min(1000000,Math.max(0,Math.floor(requestedOffset))):0;
  try{
   await ensureTrailerColumn(env).catch(()=>{});
   const folders=await env.DB.prepare(`SELECT f.id,f.parent_id,COALESCE((SELECT value FROM settings WHERE key='movie_folder_name_override:'||f.id),f.name) AS name,f.description,f.kind,f.sort_order,
    (SELECT COUNT(DISTINCT v.id) FROM videos v
      WHERE v.published=1 AND COALESCE(v.approval_status,'approved')='approved' AND (
       EXISTS(SELECT 1 FROM movie_metadata dm WHERE dm.video_id=v.id AND
        (dm.original_language_folder_id=f.id OR dm.industry_folder_id=f.id OR dm.production_country_folder_id=f.id))
       OR EXISTS(SELECT 1 FROM movie_folder_assignments a WHERE a.video_id=v.id AND a.folder_id=f.id)
      )
    ) AS movie_count
    FROM movie_folders f WHERE f.is_archived=0 ORDER BY f.parent_id,f.sort_order,name`).all();
   const byId=new Map((folders.results||[]).map(x=>[x.id,{...x,name:displayMovieFolderName(x.name),children:[]}]));
   const roots=[];
   for(const node of byId.values()){if(node.parent_id&&byId.has(node.parent_id))byId.get(node.parent_id).children.push(node);else if(!node.parent_id)roots.push(node);}
   let movieSql=`SELECT v.id,v.title,v.category,v.thumbnail_url,v.description,v.featured,v.release_date,v.trailer_url,v.created_at,
      dm.original_language_folder_id,dm.industry_folder_id,dm.production_country_folder_id,dm.release_year
     FROM videos v LEFT JOIN movie_metadata dm ON dm.video_id=v.id WHERE v.published=1 AND COALESCE(v.approval_status,'approved')='approved'`;
   const binds=[];
   if(searchTerm){movieSql+=" AND lower(v.title||' '||coalesce(v.description,'')||' '||coalesce(v.category,'')) LIKE ? ESCAPE '\\'";binds.push("%"+searchTerm.toLowerCase().replace(/[\\%_]/g,c=>"\\"+c)+"%");}
   if(folderId==="ARCHIVED")return fail("Archived movies are not available in public browsing.",404);
   if(folderId==="FEATURED"){movieSql+=" AND v.featured=1";}
   else if(folderId==="UNCLASSIFIED"){movieSql+=" AND (dm.video_id IS NULL OR (dm.original_language_folder_id IS NULL AND dm.industry_folder_id IS NULL AND dm.production_country_folder_id IS NULL AND NOT EXISTS(SELECT 1 FROM movie_folder_assignments a WHERE a.video_id=v.id)))";}
   else if(/^YEAR_[0-9]{4}$/.test(folderId)){movieSql+=" AND dm.release_year=?";binds.push(Number(folderId.slice(5)));}
   else if(/^YEAR_[0-9]{4}S$/.test(folderId)){const decade=Number(folderId.slice(5,9));movieSql+=" AND dm.release_year BETWEEN ? AND ?";binds.push(decade,decade+9);}
   else if(folderId==="YEAR_BEFORE_1960"){movieSql+=" AND dm.release_year<1960";}
   else if(folderId==="YEAR_UNKNOWN_YEAR"){movieSql+=" AND dm.release_year IS NULL";}
   else if(folderId&&!["01_MOVIE_LIBRARY","ALL_MOVIES","MOVIE_LIBRARY_ROOT","08_RELEASE_YEARS"].includes(folderId)){
    movieSql+=` AND EXISTS(
     WITH RECURSIVE descendants(id) AS (
      SELECT id FROM movie_folders WHERE id=? AND is_archived=0
      UNION ALL SELECT f.id FROM movie_folders f JOIN descendants d ON f.parent_id=d.id WHERE f.is_archived=0
     )
     SELECT 1 WHERE
      dm.original_language_folder_id IN (SELECT id FROM descendants)
      OR dm.industry_folder_id IN (SELECT id FROM descendants)
      OR dm.production_country_folder_id IN (SELECT id FROM descendants)
      OR EXISTS(SELECT 1 FROM movie_folder_assignments a WHERE a.video_id=v.id AND a.folder_id IN (SELECT id FROM descendants))
    )`;
    binds.push(folderId);
   }
   if(yearParam==="unknown"){movieSql+=" AND dm.release_year IS NULL";}
   else if(yearParam){movieSql+=" AND dm.release_year=?";binds.push(Number(yearParam));}
   movieSql+=" ORDER BY v.featured DESC,v.created_at DESC LIMIT ? OFFSET ?";
   binds.push(limit,offset);
   const movies=await env.DB.prepare(movieSql).bind(...binds).all();
   return json({feature:"movie-library",version:"1.0.0",folders:roots,movies:movies.results||[],folder_id:folderId,year:yearParam||null,limit,offset});
  }catch{return fail("Movie library database is not installed yet. Apply the existing folder schema migration.",503)}
 }

 if(p[0]==="go"&&p.length===2&&m==="GET"){
  const parsed=await goParse(env,p[1]);if(!parsed||parsed.purpose!=="link")return fail("This download link is invalid.",404);
  const row=await env.DB.prepare("SELECT l.id,l.video_id,l.quality,v.title,v.thumbnail_url,v.published,v.approval_status FROM video_links l JOIN videos v ON v.id=l.video_id WHERE l.id=?").bind(parsed.linkId).first();
  const staff=sessionUser&&["owner","admin","moderator"].includes(sessionUser.role);
  if(!row||(!staff&&!(row.published===1&&(!row.approval_status||row.approval_status==="approved"))))return fail("This download is no longer available.",404);
  const capped=!staff&&await goCapActive(req,env);
  const wait=staff||capped?0:GO_COUNTDOWN_SECONDS;
  const visitor=await goVisitor(req,env,sessionUser);
  if(!staff)await goCount(req,env,row,sessionUser?.id,"view",visitor.key); /* staff test views never count in stats */
  const iat=Math.floor(Date.now()/1000);
  return json({ok:true,title:row.title,quality:row.quality||"Download",poster:row.thumbnail_url||"",wait_seconds:wait,bypass:!!staff,capped,selected_id:row.id,resolve_token:await goToken(env,row.id,"resolve",iat),qualities:await goQualities(env,row.video_id,iat)},200,visitor.cookie?{"set-cookie":visitor.cookie}:undefined);
 }
 if(p[0]==="go"&&p.length===3&&p[2]==="resolve"&&m==="POST"){
  const parsed=await goParse(env,p[1]);if(!parsed||parsed.purpose!=="resolve")return fail("This download link is invalid.",404);
  const row=await env.DB.prepare("SELECT l.id,l.video_id,l.quality,l.url,v.published,v.approval_status FROM video_links l JOIN videos v ON v.id=l.video_id WHERE l.id=?").bind(parsed.linkId).first();
  const staff=sessionUser&&["owner","admin","moderator"].includes(sessionUser.role);
  if(!row||!/^https?:\/\//i.test(row.url||"")||(!staff&&!(row.published===1&&(!row.approval_status||row.approval_status==="approved"))))return fail("This download is no longer available.",404);
  const capped=!staff&&await goCapActive(req,env);
  const now=Math.floor(Date.now()/1000),remaining=GO_COUNTDOWN_SECONDS-(now-parsed.iat);
  /* 8B Silent Renewal (gallery uiux-errors-10f): an expired resolve
     token never returns the URL and never dead-ends. It mints a
     fresh resolve token for the SAME link row (same quality) and
     reports the wait the current staff/cap state requires, exactly
     like a fresh GET /api/go/<link>: staff/capped wait 0, everyone
     else waits the full countdown again, enforced by the new
     token's iat below (early resolve still gets 425). The client
     swaps the token silently and re-runs that wait. */
  if(!staff&&now-parsed.iat>300)return json({ok:false,expired:true,renewed:true,wait_seconds:capped?0:GO_COUNTDOWN_SECONDS,bypass:false,capped,selected_id:row.id,resolve_token:await goToken(env,row.id,"resolve",now),qualities:await goQualities(env,row.video_id,now)},410);
  if(!staff&&!capped&&remaining>0)return json({error:"Please wait for the countdown to finish.",remaining},425);
  const visitor=await goVisitor(req,env,sessionUser);
  if(!staff)await goCount(req,env,row,sessionUser?.id,"download",visitor.key); /* staff test downloads never count in stats */
  /* Fixed 10-minute cap (2026-12-26): the cookie is set only when
     the real countdown ran. A capped resolve must not refresh it,
     or downloading every 9 minutes would bypass ads forever. */
  const headers={};
  if(!staff&&!capped)headers["set-cookie"]=GO_COOKIE+"="+now+"."+await goSign(env,"cap."+now)+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+GO_CAP_SECONDS;
  const res=json({ok:true,url:row.url},200,headers);
  if(visitor.cookie)res.headers.append("set-cookie",visitor.cookie);
  return res;
 }
 if(p[0]==="stats"&&p[1]==="downloads"&&p.length===2&&m==="GET"){
  if(!sessionUser||sessionUser.role!=="owner")return fail("Owner only.",403);
  const daysParam=Number(u.searchParams.get("days"));
  const days=[7,30,90].includes(daysParam)?daysParam:daysParam===0?0:30;
  const since=days?Math.floor(Date.now()/1000)-days*86400:0;
  const agg="SUM(event='view') AS views,SUM(event='download') AS downloads";
  try{
   const totals=await env.DB.prepare("SELECT "+agg+" FROM download_clicks WHERE created_at>=?").bind(since).first();
   const byDay=(await env.DB.prepare("SELECT date(created_at,'unixepoch','+6 hours') AS day,"+agg+" FROM download_clicks WHERE created_at>=? GROUP BY day ORDER BY day").bind(since).all()).results||[];
   const byContent=(await env.DB.prepare("SELECT c.video_id,v.title,v.thumbnail_url,"+agg.replaceAll("event","c.event")+" FROM download_clicks c LEFT JOIN videos v ON v.id=c.video_id WHERE c.created_at>=? GROUP BY c.video_id ORDER BY downloads DESC,views DESC LIMIT 50").bind(since).all()).results||[];
   const byLink=(await env.DB.prepare("SELECT c.link_id,c.quality,v.title,"+agg.replaceAll("event","c.event")+" FROM download_clicks c LEFT JOIN videos v ON v.id=c.video_id WHERE c.created_at>=? GROUP BY c.link_id,c.quality ORDER BY downloads DESC,views DESC LIMIT 50").bind(since).all()).results||[];
   let byCountry=[];
   try{byCountry=(await env.DB.prepare("SELECT country,"+agg+" FROM download_clicks WHERE created_at>=? GROUP BY country ORDER BY downloads DESC,views DESC LIMIT 100").bind(since).all()).results||[];}catch(e){if(!/country|no such column/i.test(String(e?.message||e)))throw e;}
   const num=r=>({views:Number(r?.views||0),downloads:Number(r?.downloads||0)});
   return json({ok:true,days,totals:num(totals),
    by_day:byDay.map(r=>({day:r.day,...num(r)})),
    by_content:byContent.map(r=>({video_id:r.video_id,title:r.title||"(deleted content)",thumbnail_url:r.thumbnail_url||"",...num(r)})),
    by_link:byLink.map(r=>({link_id:r.link_id,quality:r.quality||"",title:r.title||"(deleted content)",...num(r)})),
    by_country:byCountry.map(r=>({country:r.country||"",...num(r)}))});
  }catch(e){if(/download_clicks|no such table/i.test(String(e?.message||e)))return json({ok:true,days,totals:{views:0,downloads:0},by_day:[],by_content:[],by_link:[],by_country:[]});throw e;}
 }
 /* React identity: session user, else the server-signed drm_guest
    cookie. Read paths never issue a cookie — no identity means
    reacted_by_me=false everywhere. */
 async function reactorId(){
  if(sessionUser)return sessionUser.id;
  const raw=(req.headers.get("Cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith("drm_guest="))?.slice(10)||"";
  const [gid,gsig]=raw.split(".");
  if(!/^[A-Za-z0-9-]{8,64}$/.test(gid||"")||!gsig)return null;
  const want=await goSign(env,"guest."+gid);
  let d=want.length^gsig.length;for(let i=0;i<Math.max(want.length,gsig.length);i++)d|=(want.charCodeAt(i)||0)^(gsig.charCodeAt(i)||0);
  return d===0?"guest:"+gid:null;
 }
 async function markReacted(rows){
  const rid=await reactorId().catch(()=>null);
  let mine=new Set();
  if(rid&&rows.length){try{const r=await env.DB.prepare("SELECT video_id FROM card_reactions WHERE user_id=?").bind(rid).all();mine=new Set((r.results||[]).map(x=>x.video_id));}catch{}}
  for(const v of rows)v.reacted_by_me=mine.has(v.id);
  return rows;
 }
 /* 9A Live Duplicate Radar API (gallery uiux-errors-10b): staff-only.
    POST /api/videos/duplicate-check
    Body: {links:[{url,quality?}|"url",...], exclude_video_id?}
    (video_id accepted as an alias for exclude_video_id, edit mode).
    Returns {ok:true,has_duplicate,results:[{url,quality,duplicate,
    match:null|{video_id,title,quality}}]} in input order. A link
    repeated inside the same submission flags duplicate on the later
    copies (match.video_id null). Invalid/empty links report
    duplicate:false, match:null — the upload form owns URL validity.
    This is a live check only; upload/update/approve guards remain. */
 if(p[0]==="videos"&&p[1]==="duplicate-check"&&p.length===2&&m==="POST"){
  const user=await getSession(req,env);
  if(!user||!["owner","admin","moderator"].includes(user.role))return fail("Staff login required.",403);
  const d=await readBody(req);
  const raw=Array.isArray(d?.links)?d.links.slice(0,20):[];
  const excludeId=String(d?.exclude_video_id||d?.exclude_id||d?.video_id||"").trim()||null;
  const items=raw.map(x=>({url:String(typeof x==="string"?x:(x?.url||"")).trim().slice(0,1000),quality:String((x&&typeof x==="object"&&x.quality)||"").trim().slice(0,30)||null}));
  const urls=[...new Set(items.map(x=>x.url).filter(x=>/^https?:\/\//i.test(x)))];
  const byUrl={};
  if(urls.length){
   const rows=await inQuery(env,urls,ph=>"SELECT l.url,l.quality,l.video_id,v.title FROM video_links l JOIN videos v ON v.id=l.video_id WHERE l.url IN ("+ph+")"+(excludeId?" AND l.video_id<>?":""),excludeId?[excludeId]:[]);
   for(const r of rows)if(!byUrl[r.url])byUrl[r.url]={video_id:r.video_id,title:String(r.title||"another card").slice(0,120),quality:r.quality};
  }
  const seen=new Map();
  const results=items.map(x=>{
   const valid=/^https?:\/\//i.test(x.url);
   let match=valid?(byUrl[x.url]||null):null;
   if(valid&&!match&&seen.has(x.url))match={video_id:null,title:"Same link entered twice in this form",quality:seen.get(x.url)};
   if(valid&&!seen.has(x.url))seen.set(x.url,x.quality);
   return {url:x.url,quality:match?match.quality:x.quality,duplicate:!!match,title:match?match.title:null,match};
  });
  return json({ok:true,has_duplicate:results.some(r=>r.duplicate),results});
 }
 if(p[0]==="videos"&&p[1]&&p[2]==="react"&&m==="POST"){
  const vid=decodeURIComponent(p[1]);
  /* Guest identity is a server-signed cookie; any client-sent device
     string is ignored so counts cannot be inflated with fake IDs. */
  let reactor=await reactorId(),guestCookie=null;
  if(!reactor){
   const id=crypto.randomUUID();
   reactor="guest:"+id;
   guestCookie="drm_guest="+id+"."+await goSign(env,"guest."+id)+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000";
  }
  const exists=await env.DB.prepare("SELECT id,owner_id FROM videos WHERE id=? AND published=1").bind(vid).first();
  if(!exists)return fail("Not found.",404);
  /* 6A: a signed-in user separated by a block cannot react to the
     uploader's card (guests have no peer identity to guard). */
  if(sessionUser&&exists.owner_id&&exists.owner_id!==sessionUser.id&&(await peerVisibility(env,sessionUser.id,exists.owner_id)).blocked)return fail("Not found.",404);
  const mine=await env.DB.prepare("SELECT video_id FROM card_reactions WHERE video_id=? AND user_id=?").bind(vid,reactor).first();
  if(mine)await env.DB.prepare("DELETE FROM card_reactions WHERE video_id=? AND user_id=?").bind(vid,reactor).run();
  else await env.DB.prepare("INSERT OR IGNORE INTO card_reactions(video_id,user_id,created_at) VALUES(?,?,?)").bind(vid,reactor,Math.floor(Date.now()/1000)).run();
  const c=await env.DB.prepare("SELECT COUNT(*) AS n FROM card_reactions WHERE video_id=?").bind(vid).first();
  return json({ok:true,reacted:!mine,count:Number(c?.n||0)},200,guestCookie?{"set-cookie":guestCookie}:undefined);
 }
 /* 1A Frosted Report Sheet (gallery uiux-errors-10d): card-menu
    Report submits here in place — the old homepage reload with a
    dead report parameter is deleted. Identity is the session user or
    the same server-signed guest cookie as react (issued here when
    absent), so guests can report a broken link too. One report per
    identity+card per 24h (repeat returns already:true, no second
    moderator notification); reasons are the gallery chips only. */
 if(p[0]==="videos"&&p[1]&&p[2]==="report"&&p.length===3&&m==="POST"){
  const vid=decodeURIComponent(p[1]);
  const d=await readBody(req);
  const reason=String(d?.reason||"").trim();
  if(!["Broken link","Wrong quality","Wrong title","Spam","Other"].includes(reason))return fail("Choose a reason.",400);
  const video=await env.DB.prepare("SELECT id,title FROM videos WHERE id=? AND published=1 AND COALESCE(approval_status,'approved')='approved'").bind(vid).first();
  if(!video)return fail("Not found.",404);
  if(await ipRateLimited(env,req,"video-report:",20,3600))return fail("Too many reports from this network. Try again shortly.",429);
  let reporter=await reactorId(),guestCookie=null;
  if(!reporter){
   const id=crypto.randomUUID();
   reporter="guest:"+id;
   guestCookie="drm_guest="+id+"."+await goSign(env,"guest."+id)+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000";
  }
  await ensureVideoReports(env);
  const now=Math.floor(Date.now()/1000);
  const prev=await env.DB.prepare("SELECT id FROM video_reports WHERE reporter_id=? AND video_id=? AND created_at>=? LIMIT 1").bind(reporter,vid,now-86400).first().catch(()=>null);
  if(prev)return json({ok:true,already:true},200,guestCookie?{"set-cookie":guestCookie}:undefined);
  await env.DB.prepare("INSERT INTO video_reports(id,reporter_id,video_id,reason,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),reporter,vid,reason,now).run();
  const mods=(await env.DB.prepare("SELECT id FROM users WHERE role IN ('owner','moderator')").all()).results||[];
  const who=sessionUser?"@"+sessionUser.username:"A guest";
  await notify(env,mods.map(x=>x.id).filter(id=>!sessionUser||id!==sessionUser.id),"video_report",vid,"Title reported",who+" reported \u201C"+String(video.title||"a title").slice(0,120)+"\u201D: "+reason+".",sessionUser?sessionUser.id:null);
  return json({ok:true,already:false},200,guestCookie?{"set-cookie":guestCookie}:undefined);
 }
 if(p[0]==="videos"&&p.length===2&&m==="GET"){
  /* Detail fetch (2026-12-26): heavy fields (full cast, download
     links) live here, fetched when a card is opened; the list below
     stays light. Staff/uploader may open a pending card's detail. */
  const vid=decodeURIComponent(p[1]);
  await ensureTrailerColumn(env).catch(()=>{});
  let v;try{v=await env.DB.prepare("SELECT id,title,category,category_slug,thumbnail_url,description,featured,published,release_date,rating,actor_name,actor_photo,storyline,runtime,cast_json,trailer_url,created_at,owner_id,approval_status,(SELECT COUNT(*) FROM card_reactions cr WHERE cr.video_id=videos.id) AS react_count FROM videos WHERE id=?").bind(vid).first();}
  catch(e){if(!/storyline|runtime|cast_json|trailer_url|no such column/i.test(String(e?.message||e)))throw e;v=await env.DB.prepare("SELECT id,title,category,category_slug,thumbnail_url,description,featured,published,release_date,rating,actor_name,actor_photo,created_at,owner_id,approval_status FROM videos WHERE id=?").bind(vid).first();}
  const staff=sessionUser&&["owner","moderator"].includes(sessionUser.role);
  if(!v||!(staff||(sessionUser&&sessionUser.id===v.owner_id)||(v.published===1&&(!v.approval_status||v.approval_status==="approved"))))return fail("Not found.",404);
  try{v.cast=v.cast_json?JSON.parse(v.cast_json):[]}catch{v.cast=[]}
  /* Edit pen (design 02): Admin on own card, Moderator/Owner on any
     card. Decided server-side; owner_id itself never leaves. */
  v.can_edit=!!(sessionUser&&(["owner","moderator"].includes(sessionUser.role)||(sessionUser.role==="admin"&&sessionUser.id===v.owner_id)));
  delete v.cast_json;delete v.owner_id;
  await markReacted([v]);
  try{const byId=await videoLinksById(env,[v.id]);v.video_links=(byId[v.id]||[]).map(l=>({id:l.id,quality:l.quality,size:l.size||"",go:l.go}));}catch(e){console.warn("video_links lookup failed",String(e?.message||e));v.video_links=[];}
  try{v.related=await relatedVideos(env,v);}catch(e){console.warn("related lookup failed",String(e?.message||e));v.related=[];}
  return json(v);
 }
 if(p[0]==="videos"&&p.length===1&&m==="GET"){
  /* 1A server pagination + search: one page only, envelope
     {items,total,page,limit,offset,has_more,next_page[,suggestion]},
     or {group,total,counts} for counts=<folder group>. The old
     whole-catalogue array response is deleted. reacted_by_me is
     per-identity, stamped on this page only; identity responses are
     no-store, anonymous pages keep the 20s shared-cache permission. */
  const data=await catalogueQuery(env,u);
  if(data.error)return fail(data.error,400);
  if(Array.isArray(data.items))await markReacted(data.items);
  const rid=await reactorId().catch(()=>null);
  return rid?json(data):publicListResponse(req,sessionUser,JSON.stringify(data));
 }
 if(p[0]==="categories"&&m==="GET"){
  const loadCategories=async()=>{
   const r=await env.DB.prepare("SELECT id,slug,name,sort_order FROM categories ORDER BY sort_order,name").all();
   return (r.results||[]).map(c=>({...c,slug:c.slug||String(c.name||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")}));
  };
  return p.length===1?cachedPublicList(req,sessionUser,"categories",loadCategories):json(await loadCategories());
 }
 if(p[0]==="settings"&&m==="GET")return json(await settings(env));
 if(p[0]==="poster-search"&&m==="GET"){const user=await getSession(req,env);if(!user||!["owner","admin","moderator"].includes(user.role))return fail("Only Admins and the Owner can search for posters.",403);const q=(u.searchParams.get("q")||"").trim().slice(0,80);if(q.length<2)return fail("Enter a movie name.",400);
  const fetchSug=async query=>{try{const r=await fetch("https://v3.sg.media-imdb.com/suggestion/"+encodeURIComponent(query[0].toLowerCase())+"/"+encodeURIComponent(query.toLowerCase())+".json",{headers:{"user-agent":"Mozilla/5.0"}});if(!r.ok)return[];const d=await r.json();return Array.isArray(d?.d)?d.d:[]}catch{return[]}};
  let items=await fetchSug(q);
  const titlesOf=list=>list.filter(x=>typeof x?.id==="string"&&x.id.startsWith("tt"));
  if(!/(19|20)\d{2}/.test(q)&&titlesOf(items).length<5){const nowY=new Date().getFullYear();const years=Array.from({length:10},(_,i)=>nowY-i);const extra=await Promise.all(years.map(y=>fetchSug(q+" "+y)));items=items.concat(...extra)}
  const seen=new Set(),uniq=[];for(const x of titlesOf(items)){if(seen.has(x.id))continue;seen.add(x.id);uniq.push(x)}
  const qNorm=q.replace(/(19|20)\d{2}/g,"").trim().toLowerCase();
  uniq.sort((a,b)=>{const ea=(a.l||"").toLowerCase()===qNorm?0:1,eb=(b.l||"").toLowerCase()===qNorm?0:1;if(ea!==eb)return ea-eb;return (b.y||0)-(a.y||0)});
  const results=uniq.slice(0,24).map(x=>({id:x.id,title:x.l||"",year:x.y||null,type:x.qid||x.q||"",cast:x.s||"",poster:x.i?.imageUrl||null,width:x.i?.width||null,height:x.i?.height||null}));
  return json({ok:true,query:q,results})}
 if(p[0]==="alt-posters"&&m==="GET"){const user=await getSession(req,env);if(!user||!["owner","admin","moderator"].includes(user.role))return fail("Only Owner, Admin and Moderator can search posters.",403);const q=(u.searchParams.get("q")||"").trim().slice(0,80);if(q.length<2)return fail("Type a title first.",400);
  let key=env.TMDB_API_KEY||"";if(!key){try{const row=await env.DB.prepare("SELECT value FROM settings WHERE key='tmdb_api_key'").first();key=row?.value||"";}catch{}}if(!key)return json({ok:true,query:q,posters:[],needsKey:true});
  const ym=q.match(/\((19|20)\d{2}\)/);const year=ym?ym[0].slice(1,5):"";const title=q.replace(/\s*\((19|20)\d{2}\)\s*/,"").trim()||q;
  const tmdb=async path=>{try{const r=await fetch("https://api.themoviedb.org/3"+path,{headers:{"accept":"application/json"}});if(!r.ok)return null;return await r.json()}catch{return null}};
  const found=await tmdb("/search/movie?api_key="+key+"&query="+encodeURIComponent(title)+(year?"&year="+year:"")+"&include_adult=false");
  const list=Array.isArray(found?.results)?found.results:[];
  const norm=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const exact=list.filter(x=>norm(x.title)===norm(title));
  const pick=(exact[0]||list[0]);if(!pick)return json({ok:true,query:q,posters:[]});
  const imgs=await tmdb("/movie/"+pick.id+"/images?api_key="+key);
  const posters=Array.isArray(imgs?.posters)?imgs.posters:[];
  const seen=new Set(),out=[];
  const sorted=[...posters].sort((a,b)=>{const ea=(a.iso_639_1==="en"||!a.iso_639_1)?0:1,eb=(b.iso_639_1==="en"||!b.iso_639_1)?0:1;if(ea!==eb)return ea-eb;return (b.vote_average||0)-(a.vote_average||0)});
  for(const p of sorted){if(out.length>=8)break;if(!p.file_path||seen.has(p.file_path))continue;if(!p.width||!p.height||p.height<p.width*1.2)continue;seen.add(p.file_path);out.push({url:"https://image.tmdb.org/t/p/w500"+p.file_path,title:title+" poster",source:"TMDB",width:p.width,height:p.height});}
  return json({ok:true,query:q,posters:out})}
 if(p[0]==="movie-details"&&m==="GET"){const user=await getSession(req,env);if(!user||!["owner","admin","moderator"].includes(user.role))return fail("Only Owner, Admin and Moderator can search movies.",403);const q=(u.searchParams.get("q")||"").trim().slice(0,80);if(q.length<2)return fail("Type a title first.",400);
  let key=env.TMDB_API_KEY||"";if(!key){try{const row=await env.DB.prepare("SELECT value FROM settings WHERE key='tmdb_api_key'").first();key=row?.value||"";}catch{}}if(!key)return json({ok:true,needsKey:true});
  const ym=q.match(/\((19|20)\d{2}\)/);const year=ym?ym[0].slice(1,5):"";const title=q.replace(/\s*\((19|20)\d{2}\)\s*/,"").trim()||q;
  const tmdb=async path=>{try{const r=await fetch("https://api.themoviedb.org/3"+path,{headers:{"accept":"application/json"}});if(!r.ok)return null;return await r.json()}catch{return null}};
  const found=await tmdb("/search/multi?api_key="+key+"&query="+encodeURIComponent(title)+"&include_adult=false");
  const list=(Array.isArray(found?.results)?found.results:[]).filter(x=>x&&(x.media_type==="movie"||x.media_type==="tv"));
  const norm=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const nameOf=x=>x.title||x.name||"";
  const yearOfX=x=>String(x.release_date||x.first_air_date||"").slice(0,4);
  const exact=list.filter(x=>norm(nameOf(x))===norm(title)&&(!year||yearOfX(x)===year));
  const exactAny=list.filter(x=>norm(nameOf(x))===norm(title));
  const pick=(exact[0]||exactAny[0]||list[0]);if(!pick)return json({ok:true,found:false});
  const mediaType=pick.media_type==="tv"?"tv":"movie";
  const det=await tmdb("/"+mediaType+"/"+pick.id+"?api_key="+key);if(!det)return json({ok:true,found:false});
  const flagOf=code=>{if(!code||code.length!==2)return "";return String.fromCodePoint(...[...code.toUpperCase()].map(c=>0x1F1E6+c.charCodeAt(0)-65));};
  const countries=(det.production_countries||[]).map(c=>({code:c.iso_3166_1,name:c.name}));
  const originCountries=Array.isArray(det.origin_country)?det.origin_country:countries.map(c=>c.code);
  const first=countries[0]||null;
  const rd=det.release_date||det.first_air_date||"";let dateLong="";if(rd){const d=new Date(rd+"T00:00:00Z");if(!isNaN(d))dateLong=d.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});}
  const languages=(det.spoken_languages||[]).map(l=>l.english_name||l.name).filter(Boolean);
  let imdbRating=null;let imdbId=det.imdb_id||"";if(!imdbId&&mediaType==="tv"){try{const ex=await tmdb("/tv/"+pick.id+"/external_ids?api_key="+key);imdbId=ex?.imdb_id||"";}catch{}}if(imdbId){try{const cr=await fetch("https://v3-cinemeta.strem.io/meta/"+(mediaType==="tv"?"series":"movie")+"/"+imdbId+".json",{headers:{"accept":"application/json"}});if(cr.ok){const cm=await cr.json();const v=parseFloat(cm?.meta?.imdbRating);if(Number.isFinite(v))imdbRating=v;}}catch{}}
  let actor="",actorCharacter="",actorPhoto="",cast=[];
  try{const cr=await tmdb("/"+mediaType+"/"+pick.id+"/credits?api_key="+key);const cl=Array.isArray(cr?.cast)?cr.cast.filter(c=>c&&c.name):[];cast=cl.slice(0,8).map(c=>({name:c.name,character:c.character||"",photo:c.profile_path?("https://image.tmdb.org/t/p/w185"+c.profile_path):""}));if(cl[0]){actor=cl[0].name;actorCharacter=cl[0].character||"";actorPhoto=cl[0].profile_path?("https://image.tmdb.org/t/p/w185"+cl[0].profile_path):"";}}catch{}
  const genreIds=(det.genres||[]).map(g=>g.id);
  const isAnime=genreIds.includes(16)&&(det.original_language==="ja"||originCountries.includes("JP"));
  const suggested_category=isAnime?{slug:"anime",name:"Anime"}:genreIds.includes(99)?{slug:"documentary",name:"Documentary"}:mediaType==="tv"?{slug:"tv-show",name:"TV Show"}:{slug:"movie",name:"Movie"};
  return json({ok:true,found:true,title:det.title||det.name||title,year:year||(rd?rd.slice(0,4):""),release_date:rd,dateLong,country:first?.name||"",flag:first?flagOf(first.code):"",countries,genre:(det.genres||[]).map(g=>g.name).join(", "),rating:det.vote_average||null,imdbRating,languages,poster:det.poster_path?("https://image.tmdb.org/t/p/w500"+det.poster_path):"",runtime:det.runtime||(Array.isArray(det.episode_run_time)?det.episode_run_time[0]:null)||null,overview:det.overview||"",actor,actorCharacter,actorPhoto,cast,media_type:mediaType,genre_ids:genreIds,original_language:det.original_language||"",origin_country:originCountries,suggested_category})}
 if(p[0]==="cast"&&m==="GET"){const q=(u.searchParams.get("q")||"").trim().slice(0,80);if(q.length<2)return fail("Type a title first.",400);
  const castKey=q.toLowerCase(),castHit=castCache.get(castKey);
  if(castHit&&castHit.exp>Date.now())return json(castHit.body);
  if(await ipRateLimited(env,req,"cast:",30))return fail("Too many cast lookups. Try again shortly.",429);
  let key=env.TMDB_API_KEY||"";if(!key){try{const row=await env.DB.prepare("SELECT value FROM settings WHERE key='tmdb_api_key'").first();key=row?.value||"";}catch{}}if(!key)return json({ok:true,found:false});
  const tmdb=async path=>{try{const r=await fetch("https://api.themoviedb.org/3"+path,{headers:{"accept":"application/json"}});if(!r.ok)return null;return await r.json()}catch{return null}};
  const ym=q.match(/\((19|20)\d{2}\)/);const year=ym?ym[0].slice(1,5):"";const title=q.replace(/\s*\((19|20)\d{2}\)\s*/,"").trim()||q;
  const found=await tmdb("/search/movie?api_key="+key+"&query="+encodeURIComponent(title)+(year?"&year="+year:"")+"&include_adult=false");
  const list=Array.isArray(found?.results)?found.results:[];
  const norm=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const exact=list.filter(x=>norm(x.title)===norm(title));
  const pick=(exact[0]||list[0]);if(!pick)return json({ok:true,found:false});
  const [det,cr]=await Promise.all([tmdb("/movie/"+pick.id+"?api_key="+key),tmdb("/movie/"+pick.id+"/credits?api_key="+key)]);
  if(!det)return json({ok:true,found:false});
  const cl=Array.isArray(cr?.cast)?cr.cast.filter(c=>c&&c.name):[];
  const cast=cl.slice(0,10).map(c=>({name:c.name,character:c.character||"",photo:c.profile_path?("https://image.tmdb.org/t/p/w185"+c.profile_path):""}));
  const castBody={ok:true,found:true,title:det.title||title,year:year||(det.release_date?det.release_date.slice(0,4):""),poster:det.poster_path?("https://image.tmdb.org/t/p/w500"+det.poster_path):"",overview:det.overview||"",cast};
  if(castCache.size>=200)castCache.delete(castCache.keys().next().value);
  castCache.set(castKey,{exp:Date.now()+3600000,body:castBody});
  return json(castBody)}
 if(p[0]==="home-sections"){
  const user=await getSession(req,env),isOwner=Boolean(user&&user.role==="owner");
  if(m==="GET"&&p.length===1){const r=await env.DB.prepare(isOwner?"SELECT id,title,sort_by,sort_dir,categories,card_limit,sort_order,visible FROM home_sections ORDER BY sort_order ASC":"SELECT id,title,sort_by,sort_dir,categories,card_limit,sort_order,visible FROM home_sections WHERE visible=1 ORDER BY sort_order ASC").all();return json((r.results||[]).map(x=>({...x,categories:safeJSON(x.categories,["all"])})))}
  /* Owner-only section management (2026-12-26): create / edit /
     hide / reorder / delete homepage sections. sectionOK validates
     the payload; sort_order is rewritten as 1..n on reorder. */
  if(!isOwner)return fail("Only the Owner can manage homepage sections.",403);
  const nowS=Math.floor(Date.now()/1000);
  if(m==="POST"&&p.length===1){const d=await readBody(req),v=sectionOK(d);if(!v)return fail("Section title is required (max 60 characters).",400);
   const mx=await env.DB.prepare("SELECT COALESCE(MAX(sort_order),0) AS n FROM home_sections").first();
   const id="sec_"+crypto.randomUUID().slice(0,8);
   await env.DB.prepare("INSERT INTO home_sections(id,title,sort_by,sort_dir,categories,card_limit,sort_order,visible,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(id,v.title,v.sort_by,v.sort_dir,v.categories,v.card_limit,Number(mx.n||0)+1,v.visible,nowS,nowS).run();
   return json({ok:true,id},201);}
  if(m==="POST"&&p.length===2&&p[1]==="reorder"){const d=await readBody(req),ids=Array.isArray(d?.ids)?d.ids.filter(x=>typeof x==="string"&&x.length<=80):null;
   if(!ids||!ids.length||ids.length>50||new Set(ids).size!==ids.length)return fail("Provide the section ids in their new order.",400);
   const existing=(await env.DB.prepare("SELECT id FROM home_sections").all()).results||[];
   if(existing.length!==ids.length||existing.some(x=>!ids.includes(x.id)))return fail("Section list changed. Refresh and try again.",409);
   await env.DB.batch(ids.map((id,i)=>env.DB.prepare("UPDATE home_sections SET sort_order=?,updated_at=? WHERE id=?").bind(i+1,nowS,id)));
   return json({ok:true});}
  if(m==="PUT"&&p.length===2){const d=await readBody(req),v=sectionOK(d);if(!v)return fail("Section title is required (max 60 characters).",400);
   const r=await env.DB.prepare("UPDATE home_sections SET title=?,sort_by=?,sort_dir=?,categories=?,card_limit=?,visible=?,updated_at=? WHERE id=?").bind(v.title,v.sort_by,v.sort_dir,v.categories,v.card_limit,v.visible,nowS,p[1]).run();
   return r.meta.changes?json({ok:true}):fail("Section not found.",404);}
  if(m==="DELETE"&&p.length===2){const r=await env.DB.prepare("DELETE FROM home_sections WHERE id=?").bind(p[1]).run();
   return r.meta.changes?json({ok:true}):fail("Section not found.",404);}
  return fail("Home section route not found.",404);
 }
 // Mini audio player (2026-12-04): playlist tracks + remembered play/pause.
 // Owner star ranking (2026-12-04): audio_tracks.rank (NULL = unranked, 1/2/3 =
 // top 3). GET returns play order (rank 1, 2, 3 first, then unranked by
 // sort_order); POST /api/audio-tracks/rank is owner-only and keeps each rank
 // unique (assigning a rank clears it from any other song).
 // Existing D1 rows retain owner-managed metadata, active state and ordering;
 // root-level audio files in the GitHub /audio/ folder are auto-discovered
 // and merged at read time (15s catalog TTL + ETag revalidation, cache-bust
 // headers). The GitHub folder is the source of truth for /audio/ files:
 // deleting a file there removes its D1-backed track from the playlist too.
 // Ranked new discoveries are materialized in D1 so their Owner-assigned rank persists.
 if(p[0]==="audio-tracks"&&m==="GET"){
  const [rows,catalog]=await Promise.all([
   env.DB.prepare("SELECT id,title,artist,url,rank,sort_order,active FROM audio_tracks ORDER BY CASE WHEN rank IS NULL THEN 1 ELSE 0 END, rank ASC, sort_order ASC").all(),
   githubAudioCatalog(u.origin,env)
  ]);
  return json({tracks:mergeAudioTracks(rows.results||[],catalog.tracks,u.origin,catalog.authoritative),catalog:{authoritative:catalog.authoritative,files:catalog.tracks.length,source:catalog.source||null,error:catalog.error||null}});
 }
 if(p[0]==="audio-tracks"&&p.length===2&&p[1]==="rank"&&m==="POST"){
  const user=await getSession(req,env);
  if(!user||user.role!=="owner")return fail("Only the Owner can change track ranks.",403);
  const d=await readBody(req);
  if(typeof d?.id!=="string"||!d.id)return fail("Track ID is required.",400);
  const rank=d.rank===null?null:(d.rank===1||d.rank===2||d.rank===3?d.rank:null);
  if(d.rank!==null&&rank===null)return fail("Provide rank 1, 2, 3 or null.",400);
  let targetId=d.id;
  let row=await env.DB.prepare("SELECT id FROM audio_tracks WHERE id=?").bind(d.id).first();
  if(!row){
   const catalog=await githubAudioCatalog(u.origin,env);
   const file=catalog.tracks.find(track=>track.id===d.id);
   if(!file)return fail("Track not found.",404);
   const existingRows=await env.DB.prepare("SELECT id,url,active FROM audio_tracks").all();
   const path=canonicalAudioPath(file.url,u.origin);
   const matching=(existingRows.results||[]).find(track=>canonicalAudioPath(track.url,u.origin)===path);
   if(matching){
    if(Number(matching.active)!==1)return fail("Track not found.",404);
    targetId=matching.id;
   }else{
    const max=await env.DB.prepare("SELECT COALESCE(MAX(sort_order),0) AS n FROM audio_tracks").first();
    const sortOrder=Math.floor(Number(max?.n)||0)+1;
    await env.DB.prepare("INSERT OR IGNORE INTO audio_tracks(id,title,artist,url,sort_order,active) VALUES(?,?,?,?,?,1)").bind(file.id,file.title,file.artist,file.url,sortOrder).run();
    row=await env.DB.prepare("SELECT id FROM audio_tracks WHERE id=?").bind(file.id).first();
    if(!row)return fail("The track could not be saved.",500);
    targetId=file.id;
   }
  }
  /* Rank swap (same as Telegram): holder of the target rank takes
     this track's old rank, or its list place when unranked. */
  const me=await env.DB.prepare("SELECT rank,sort_order FROM audio_tracks WHERE id=?").bind(targetId).first().catch(()=>null);
  if(rank!==null&&me&&me.rank!==rank){
   const holder=await env.DB.prepare("SELECT id,sort_order FROM audio_tracks WHERE rank=? AND id!=?").bind(rank,targetId).first().catch(()=>null);
   if(holder){
    await env.DB.prepare("UPDATE audio_tracks SET rank=?,sort_order=? WHERE id=?").bind(me.rank??null,me.sort_order,holder.id).run();
    await env.DB.prepare("UPDATE audio_tracks SET sort_order=? WHERE id=?").bind(holder.sort_order,targetId).run();
   }
  }
  await env.DB.prepare("UPDATE audio_tracks SET rank=? WHERE id=?").bind(rank,targetId).run();
  return json({ok:true});
 }
 if(p[0]==="audio-tracks"&&m==="POST"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("Only the Owner can add audio tracks.",403);const d=await readBody(req);if(!textOK(d?.title,120)||typeof d?.url!=="string"||!d.url.trim()||d.url.length>2000)return fail("Track title and URL are required.",400);try{const u2=new URL(d.url.trim());if(!["http:","https:"].includes(u2.protocol))return fail("Track URL is invalid.",400)}catch{return fail("Track URL is invalid.",400)}const id=crypto.randomUUID();await env.DB.prepare("INSERT INTO audio_tracks(id,title,artist,url,sort_order,active) VALUES(?,?,?,?,?,1)").bind(id,d.title.trim(),String(d.artist||"").trim().slice(0,120),d.url.trim(),Number.isInteger(d.sort_order)?d.sort_order:Math.floor(Date.now()/1000)).run();return json({ok:true,id},201)}
 if(p[0]==="audio-tracks"&&m==="PUT"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("Only the Owner can edit audio tracks.",403);const d=await readBody(req);if(typeof d?.id!=="string"||!d.id)return fail("Track ID is required.",400);const sets=[],vals=[];if(d.title!==undefined){if(!textOK(d.title,120))return fail("Title must be 1–120 characters.",400);sets.push("title=?");vals.push(d.title.trim());}if(d.artist!==undefined){if(typeof d.artist!=="string")return fail("Artist is invalid.",400);sets.push("artist=?");vals.push(d.artist.slice(0,120));}if(d.url!==undefined){if(typeof d.url!=="string"||!d.url.trim()||d.url.length>2000)return fail("Track URL is invalid.",400);try{const u2=new URL(d.url.trim());if(!["http:","https:"].includes(u2.protocol))return fail("Track URL is invalid.",400)}catch{return fail("Track URL is invalid.",400)}sets.push("url=?");vals.push(d.url.trim());}if(d.sort_order!==undefined){if(!Number.isInteger(d.sort_order))return fail("sort_order is invalid.",400);sets.push("sort_order=?");vals.push(d.sort_order);}if(d.active!==undefined){sets.push("active=?");vals.push(d.active?1:0);}if(!sets.length)return fail("Nothing to change.",400);const r=await env.DB.prepare("UPDATE audio_tracks SET "+sets.join(",")+" WHERE id=?").bind(...vals,d.id).run();return r.meta.changes?json({ok:true}):fail("Track not found.",404)}
 if(p[0]==="audio-tracks"&&m==="DELETE"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("Only the Owner can delete audio tracks.",403);const d=await readBody(req);if(typeof d?.id!=="string"||!d.id)return fail("Track ID is required.",400);const r=await env.DB.prepare("DELETE FROM audio_tracks WHERE id=?").bind(d.id).run();return r.meta.changes?json({ok:true}):fail("Track not found.",404)}
 // User settings (2026-12-14): logged-in only. Guests keep settings on
 // their own device (localStorage) — no guest server storage/load.
 if(p[0]==="user-settings"&&p.length===1){
  const user=await getSession(req,env);if(!user)return fail("Login required.",401);
  if(m==="GET"){let row=null;try{row=await env.DB.prepare("SELECT settings_json,revision FROM user_settings WHERE user_id=?").bind(user.id).first();}
   catch(e){if(!/revision|no such column/i.test(String(e?.message||e)))return json({settings:null,needsMigration:true});
    try{row=await env.DB.prepare("SELECT settings_json FROM user_settings WHERE user_id=?").bind(user.id).first();}catch{return json({settings:null,needsMigration:true})}}
   let settings=null;try{settings=row?JSON.parse(row.settings_json):null;}catch{}
   return json({settings,revision:Number(row?.revision||0)});}
  if(m==="POST"){const d=await readBody(req);const settings=d?.settings;if(!settings||typeof settings!=="object"||Array.isArray(settings))return fail("Settings object required.",400);const encoded=JSON.stringify(settings);if(new TextEncoder().encode(encoded).length>65536)return fail("Settings are too large.",400);if(/(password|passwd|token|secret|otp|credential|api_?key)/i.test(encoded.replace(/"[^"]*":/g,m2=>m2))&&/"(password|passwd|token|secret|otp|credential|api_?key)"\s*:/i.test(encoded))return fail("Secrets cannot be stored in settings.",400);/* Revision check (migration 0040): two devices must not silently
     overwrite each other. A save carrying a stale baseRevision is
     rejected 409 with the current settings+revision so the client
     can merge its local change onto the latest and retry. Saves
     without baseRevision (old clients) stay unconditional. Until
     0040 is applied this fails safe to the legacy upsert. */
    const baseRev=Number.isInteger(d?.baseRevision)&&d.baseRevision>=0?d.baseRevision:null;
    try{
     const cur=await env.DB.prepare("SELECT settings_json,revision FROM user_settings WHERE user_id=?").bind(user.id).first();
     const curRev=Number(cur?.revision||0);
     if(baseRev!==null&&baseRev!==curRev){
      let curSettings=null;try{curSettings=cur?JSON.parse(cur.settings_json):null;}catch{}
      return json({error:"Settings changed on another device.",settings:curSettings,revision:curRev},409);
     }
     let r;
     if(cur)r=await env.DB.prepare("UPDATE user_settings SET settings_json=?,revision=revision+1,updated_at=datetime('now') WHERE user_id=? AND revision=?").bind(encoded,user.id,curRev).run();
     else r=await env.DB.prepare("INSERT INTO user_settings(user_id,settings_json,revision,updated_at) VALUES(?,?,1,datetime('now'))").bind(user.id,encoded).run();
     if(!r.meta?.changes){
      const nowRow=await env.DB.prepare("SELECT settings_json,revision FROM user_settings WHERE user_id=?").bind(user.id).first();
      let nowSettings=null;try{nowSettings=nowRow?JSON.parse(nowRow.settings_json):null;}catch{}
      return json({error:"Settings changed on another device.",settings:nowSettings,revision:Number(nowRow?.revision||0)},409);
     }
     return json({ok:true,revision:curRev+1});
    }catch(e){
     if(!/revision|no such column/i.test(String(e?.message||e)))return fail("Settings storage is not installed yet. Apply migration 0025.",503);
     try{await env.DB.prepare("INSERT INTO user_settings(user_id,settings_json,updated_at) VALUES(?,?,datetime('now')) ON CONFLICT(user_id) DO UPDATE SET settings_json=excluded.settings_json,updated_at=datetime('now')").bind(user.id,encoded).run();}
     catch{return fail("Settings storage is not installed yet. Apply migration 0025.",503)}
     return json({ok:true,revision:null});
    }}
  if(m==="DELETE"){try{await env.DB.prepare("DELETE FROM user_settings WHERE user_id=?").bind(user.id).run();}catch{}return json({ok:true});}
 }
 if(p[0]==="audio-pref"&&m==="GET"){const {key,cookie}=await audioPrefKey(req,env);const row=await env.DB.prepare("SELECT playing,position,volume,track_id FROM audio_prefs WHERE key=?").bind(key).first();return json(row?{playing:row.playing===1,position:Number(row.position)||0,volume:Number(row.volume)||0,track_id:row.track_id||null}:{playing:true,position:0,volume:0.8,track_id:null},200,cookie?{"set-cookie":cookie}:undefined)}
 if(p[0]==="audio-pref"&&m==="POST"){const d=await readBody(req);if(!d||typeof d!=="object"||Array.isArray(d))return fail("Audio preference object required.",400);if(!(d.playing===true||d.playing===false||d.playing===0||d.playing===1))return fail("playing must be true/false or 0/1.",400);const pos=Number(d.position);if(!Number.isFinite(pos)||pos<0)return fail("position must be a number >= 0.",400);const vol=Number(d.volume);if(!Number.isFinite(vol)||vol<0||vol>1)return fail("volume must be a number between 0 and 1.",400);if(!(d.track_id===null||d.track_id===undefined||(typeof d.track_id==="string"&&d.track_id.length<=120)))return fail("track_id must be a string or null.",400);const {key,cookie}=await audioPrefKey(req,env);await env.DB.prepare("INSERT INTO audio_prefs(key,playing,position,volume,track_id,updated_at) VALUES(?,?,?,?,?,datetime('now')) ON CONFLICT(key) DO UPDATE SET playing=excluded.playing,position=excluded.position,volume=excluded.volume,track_id=excluded.track_id,updated_at=datetime('now')").bind(key,d.playing===true||d.playing===1?1:0,pos,vol,d.track_id||null).run();return json({ok:true},200,cookie?{"set-cookie":cookie}:undefined)}
 if(p[0]==="analytics"&&p[1]==="event"&&p.length===2&&m==="POST"){
  const d=await readBody(req),allowed=new Set(["home","browse","references","articles","books","admin","overview","videos","categories","site","admins"]);
  if(!allowed.has(d?.tab))return fail("Invalid analytics tab.",400);
  const now=Math.floor(Date.now()/1000);
  /* Rate limit 30/min per IP (hashed bucket in login_rate_limits, raw
     IP never stored) so scripts cannot inflate stats or flood the
     table. Fail-open if the bucket table is unavailable, like login. */
  const aIp=(req.headers.get("cf-connecting-ip")||"").trim()||(req.headers.get("x-forwarded-for")||"").split(",")[0].trim();
  if(aIp){
   try{
    const key="analytics:"+await hexHash(aIp);
    const row=await env.DB.prepare("SELECT attempts,window_start,locked_until FROM login_rate_limits WHERE bucket_key=?").bind(key).first();
    if(row&&Number(row.locked_until)>now)return json({error:"Too many analytics events."},429,{"retry-after":String(Math.max(1,Number(row.locked_until)-now))});
    await env.DB.prepare("INSERT INTO login_rate_limits(bucket_key,attempts,window_start,locked_until,updated_at) VALUES(?,1,?,0,?) ON CONFLICT(bucket_key) DO UPDATE SET attempts=CASE WHEN ?-window_start>=60 THEN 1 ELSE attempts+1 END,window_start=CASE WHEN ?-window_start>=60 THEN ? ELSE window_start END,locked_until=CASE WHEN (CASE WHEN ?-window_start>=60 THEN 1 ELSE attempts+1 END)>=30 THEN ?+60 ELSE locked_until END,updated_at=?")
     .bind(key,now,now,now,now,now,now,now,now).run();
   }catch(e){console.warn("analytics throttle unavailable",String(e?.message||e));}
  }
  await env.DB.prepare("INSERT INTO analytics_events(tab,created_at) VALUES(?,?)").bind(d.tab,now).run();
  /* Retention: drop events older than 90 days, at most once an hour
     per isolate so the insert path stays cheap. */
  if(now-lastAnalyticsCleanup>3600){lastAnalyticsCleanup=now;try{await env.DB.prepare("DELETE FROM analytics_events WHERE created_at<?").bind(now-7776000).run();}catch{}}
  return json({ok:true},201);
 }
 /* Follows (0026, 2026-12-16): Facebook-style followers/following on the
   public profile — counts under the name, intro/bio right below, clickable
   lists, Follow/Following button. One row per edge in user_follows.
   Privacy (2026-12-16): others (guest or signed-in, incl. staff roles) see
   only the follower COUNT — never the following count and never who the
   followers/following are. Only the profile owner (is_self) sees all. */
 async function followCounts(env,userId){
  try{
   const r=await env.DB.prepare("SELECT (SELECT COUNT(*) FROM user_follows WHERE following_id=?) AS followers,(SELECT COUNT(*) FROM user_follows WHERE follower_id=?) AS following").bind(userId,userId).first();
   return {followers:Number(r?.followers||0),following:Number(r?.following||0)};
  }catch{return {followers:0,following:0}}
 }
 async function followTarget(env,d){
  const uname=String(d?.username||"").trim().toLowerCase(),uid=String(d?.user_id||"").trim();
  if(uid)return await env.DB.prepare("SELECT id,username FROM users WHERE id=?").bind(uid).first();
  if(/^[a-z0-9_.-]{2,40}$/.test(uname))return await env.DB.prepare("SELECT id,username FROM users WHERE lower(username)=?").bind(uname).first();
  return null;
 }
 if(p[0]==="public-profile"&&p.length===1&&m==="GET"){
  const uname=String(u.searchParams.get("u")||"").trim().toLowerCase();
  if(!/^[a-z0-9_.-]{2,40}$/.test(uname))return fail("User not found.",404);
  await ensureProfileVisibility(env).catch(()=>{});
  const row=await env.DB.prepare("SELECT u.id,u.username,u.role,u.created_at,up.full_name,up.bio,up.location,COALESCE(up.bio_public,1) AS bio_public,COALESCE(up.location_public,1) AS location_public,up.avatar_key,up.updated_at AS avatar_updated,(EXISTS(SELECT 1 FROM visitor_presence vp WHERE vp.presence_key='u:'||u.id AND vp.last_seen>=?)) AS online FROM users u LEFT JOIN user_profiles up ON up.user_id=u.id WHERE lower(u.username)=?").bind(Math.floor(Date.now()/1000)-30,uname).first();
  if(!row)return fail("User not found.",404);
  /* Permanently banned: profile hidden from everyone except staff
     (moderation); their uploads stay live in the grids. */
  const viewer0=await getSession(req,env);
  if(!["owner","moderator","admin"].includes(viewer0?.role)){const ban=await activeRestriction(env,row.id).catch(()=>null);if(ban?.restriction_type==="ban")return fail("User not found.",404);}
  const viewerVis=viewer0?await peerVisibility(env,viewer0.id,row.id):PEER_VISIBILITY_OK;
  if(viewerVis.blocked)return fail("User not found.",404);
  const upOffset=Math.min(1000000,Math.max(0,Math.floor(Number(u.searchParams.get("offset")||0))||0));
  const upTotal=Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM videos WHERE owner_id=? AND published=1 AND COALESCE(approval_status,'approved')='approved'").bind(row.id).first())?.n||0);
  await ensureTrailerColumn(env).catch(()=>{});
  const ups=(await env.DB.prepare("SELECT id,title,category,category_slug,thumbnail_url,description,release_date,rating,actor_name,actor_photo,storyline,runtime,cast_json,trailer_url,created_at,(SELECT COUNT(*) FROM card_reactions cr WHERE cr.video_id=videos.id) AS react_count FROM videos WHERE owner_id=? AND published=1 AND COALESCE(approval_status,'approved')='approved' ORDER BY created_at DESC LIMIT 30 OFFSET ?").bind(row.id,upOffset).all()).results||[];
  for(const v of ups){try{v.cast=v.cast_json?JSON.parse(v.cast_json):[]}catch{v.cast=[]}delete v.cast_json}await markReacted(ups);
  const counts=await followCounts(env,row.id),viewer=await getSession(req,env);
  let isFollowing=false,isMuted=false;
  if(viewer&&viewer.id!==row.id){try{isFollowing=!!await env.DB.prepare("SELECT 1 AS x FROM user_follows WHERE follower_id=? AND following_id=?").bind(viewer.id,row.id).first();}catch{}
   /* 9A More Sheet: the Mute row must open in its real state. */
   try{const fl=await env.DB.prepare("SELECT muted FROM conversation_flags WHERE user_id=? AND peer_id=?").bind(viewer.id,row.id).first();isMuted=!!fl?.muted;}catch{}}
  return json({user:{id:row.id,username:row.username,role:row.role||"user",name:String(row.full_name||"").trim()||row.username,bio:(viewer&&viewer.id===row.id)||row.bio_public!==0?(row.bio||""):"",location:(viewer&&viewer.id===row.id)||row.location_public!==0?(row.location||""):"",joined:Number(row.created_at)||0,avatar_url:row.avatar_key?"/api/admin/users/"+encodeURIComponent(row.id)+"/avatar?v="+Number(row.avatar_updated||0):null,online:!!row.online&&viewerVis.canSeePresence,followers:counts.followers,following:(viewer&&viewer.id===row.id)?counts.following:null},viewer:viewer?{id:viewer.id,username:viewer.username,is_self:viewer.id===row.id,is_following:isFollowing,is_muted:isMuted}:null,uploads:ups,uploads_total:upTotal,uploads_offset:upOffset,uploads_has_more:upOffset+ups.length<upTotal});
 }
 if(p[0]==="public-profile"&&p[1]==="search"&&p.length===2&&m==="GET"){
  const uname=String(u.searchParams.get("u")||"").trim().toLowerCase();
  if(!/^[a-z0-9_.-]{2,40}$/.test(uname))return fail("User not found.",404);
  const row=await env.DB.prepare("SELECT id,username FROM users WHERE lower(username)=?").bind(uname).first();
  if(!row)return fail("User not found.",404);
  const viewer0=await getSession(req,env);
  if(!["owner","moderator","admin"].includes(viewer0?.role)){const ban=await activeRestriction(env,row.id).catch(()=>null);if(ban?.restriction_type==="ban")return fail("User not found.",404);}
  if(viewer0&&(await peerVisibility(env,viewer0.id,row.id)).blocked)return fail("User not found.",404);
  const q=String(u.searchParams.get("q")||"").trim().slice(0,120);
  const terms=q.split(/\s+/).filter(Boolean).slice(0,6);
  const escLike=t=>t.replace(/[\\%_]/g,c=>"\\"+c);
  let sql="SELECT id,title,thumbnail_url,rating,category,release_date,created_at,(SELECT COUNT(*) FROM card_reactions cr WHERE cr.video_id=videos.id) AS react_count FROM videos WHERE owner_id=? AND published=1 AND COALESCE(approval_status,'approved')='approved'";
  const binds=[row.id];
  for(const t of terms){sql+=" AND lower(title) LIKE ? ESCAPE '\\'";binds.push("%"+escLike(t.toLowerCase())+"%");}
  const sOffset=Math.min(1000000,Math.max(0,Math.floor(Number(u.searchParams.get("offset")||0))||0));
  const countSql=sql.replace(/^SELECT [^F]+FROM/,"SELECT COUNT(*) AS n FROM");
  const sTotal=Number((await env.DB.prepare(countSql).bind(...binds).first())?.n||0);
  sql+=" ORDER BY created_at DESC LIMIT 30 OFFSET ?";
  const rows=(await env.DB.prepare(sql).bind(...binds,sOffset).all()).results||[];
  await markReacted(rows);
  return json({username:row.username,q,results:rows,total:sTotal,offset:sOffset,has_more:sOffset+rows.length<sTotal});
 }
 if(p[0]==="follows"&&p.length===1&&m==="GET"){
  const type=u.searchParams.get("type")==="following"?"following":"followers";
  const target=await followTarget(env,{username:u.searchParams.get("u")||"",user_id:u.searchParams.get("user_id")||""});
  if(!target)return fail("User not found.",404);
  const viewer=await getSession(req,env);
  if(!viewer||viewer.id!==target.id)return fail("This list is private.",403);
  const joinCol=type==="followers"?"f.follower_id":"f.following_id",whereCol=type==="followers"?"f.following_id":"f.follower_id";
  const fOffset=Math.min(1000000,Math.max(0,Math.floor(Number(u.searchParams.get("offset")||0))||0));
  let rows=[];
  try{await ensureProfileVisibility(env).catch(()=>{});rows=(await env.DB.prepare("SELECT u.id,u.username,u.role,up.full_name,CASE WHEN COALESCE(up.bio_public,1)=0 AND u.id<>? THEN '' ELSE up.bio END AS bio,up.avatar_key,up.updated_at AS avatar_updated,f.created_at AS followed_at,(EXISTS(SELECT 1 FROM visitor_presence vp WHERE vp.presence_key='u:'||u.id AND vp.last_seen>=?)) AS online FROM user_follows f JOIN users u ON u.id="+joinCol+" LEFT JOIN user_profiles up ON up.user_id=u.id WHERE "+whereCol+"=? ORDER BY f.created_at DESC LIMIT 50 OFFSET ?").bind(viewer?viewer.id:"",Math.floor(Date.now()/1000)-30,target.id,fOffset).all()).results||[];}catch{rows=[]}
  let mine=new Set();
  if(viewer&&rows.length){try{const mr=(await env.DB.prepare("SELECT following_id FROM user_follows WHERE follower_id=?").bind(viewer.id).all()).results||[];mine=new Set(mr.map(x=>x.following_id));}catch{}}
  const counts=await followCounts(env,target.id);
  const fTotal=type==="followers"?counts.followers:counts.following;
  /* 6A: stale follow edges across a block never list, and a peer who
     restricted the owner shows no presence here either. */
  const fVis=await peerVisibilityMap(env,viewer.id,rows.map(x=>x.id));
  const visibleRows=rows.filter(x=>!(fVis[x.id]||PEER_VISIBILITY_OK).blocked);
  return json({type,username:target.username,followers:counts.followers,following:counts.following,total:fTotal,offset:fOffset,has_more:fOffset+rows.length<fTotal,users:visibleRows.map(x=>({id:x.id,username:x.username,role:x.role||"user",name:String(x.full_name||"").trim()||x.username,bio:x.bio||"",avatar_url:x.avatar_key?"/api/admin/users/"+encodeURIComponent(x.id)+"/avatar?v="+Number(x.avatar_updated||0):null,followed_at:Number(x.followed_at)||0,online:!!x.online&&(fVis[x.id]||PEER_VISIBILITY_OK).canSeePresence,is_self:!!viewer&&viewer.id===x.id,is_following:mine.has(x.id)}))});
 }
 if(p[0]==="follows"&&p.length===1&&(m==="POST"||m==="DELETE")){
  const viewer=await getSession(req,env);if(!viewer)return fail("Please sign in to follow people.",401);
  const d=await readBody(req),target=await followTarget(env,d);
  if(!target)return fail("That user was not found.",404);
  if(target.id===viewer.id)return fail("You cannot follow yourself.",400);
  /* Banned accounts are gone from social surfaces: no new follow. */
  if(m==="POST"){const ban=await activeRestriction(env,target.id).catch(()=>null);if(ban?.restriction_type==="ban")return fail("That user was not found.",404);}
  if((await peerVisibility(env,viewer.id,target.id)).blocked)return fail("That user was not found.",404);
  let following=false;
  if(m==="POST"){
   const now=Math.floor(Date.now()/1000);
   const r=await env.DB.prepare("INSERT OR IGNORE INTO user_follows(follower_id,following_id,created_at) VALUES(?,?,?)").bind(viewer.id,target.id,now).run();
   following=true;
   if(r.meta?.changes){
    /* Follow/unfollow cycling must not spam the bell: the same
       follower -> followed pair notifies at most once per 24h.
       The follow itself always works. */
    let recentFollow=false;
    try{recentFollow=!!await env.DB.prepare("SELECT 1 AS x FROM notifications WHERE user_id=? AND actor_id=? AND type='follow' AND created_at>=? LIMIT 1").bind(target.id,viewer.id,Date.now()-86400000).first();}catch{}
    if(!recentFollow)await notify(env,[target.id],"follow",null,"New follower","@"+viewer.username+" started following you.",viewer.id);
   }
  }else{
   await env.DB.prepare("DELETE FROM user_follows WHERE follower_id=? AND following_id=?").bind(viewer.id,target.id).run();
  }
  const counts=await followCounts(env,target.id);
  return json({ok:true,following,followers:counts.followers,following_count:null});
 }
 if(p[0]==="profile"){
  const session=await getSession(req,env);if(!session)return fail("Login required.",401);
  if(p.length===1&&m==="GET"){
   await ensureProfileVisibility(env).catch(()=>{});
   const profile=await env.DB.prepare("SELECT full_name,bio,date_of_birth,gender,location,COALESCE(bio_public,1) AS bio_public,COALESCE(location_public,1) AS location_public,avatar_key,created_at,updated_at FROM user_profiles WHERE user_id=?").bind(session.id).first();
   const serialRow=await env.DB.prepare("SELECT rowid AS serial FROM users WHERE id=?").bind(session.id).first();
   return json({profile:profile?{...profile,serial:Number(serialRow?.serial)||1,avatar_url:profile.avatar_key?"/api/profile/avatar?v="+profile.updated_at:null}:{full_name:"",bio:"",date_of_birth:"",gender:"",location:"",bio_public:1,location_public:1,serial:Number(serialRow?.serial)||1,avatar_url:null}});
  }
  if(p.length===2&&p[1]==="avatar"&&m==="GET"){
   if(!env.PROFILE_ASSETS)return fail("Profile image storage is not configured.",503);
   const profile=await env.DB.prepare("SELECT avatar_key FROM user_profiles WHERE user_id=?").bind(session.id).first();
   if(!profile?.avatar_key)return fail("Profile image not found.",404);
   const object=await env.PROFILE_ASSETS.getWithMetadata(profile.avatar_key,"text");if(!object?.value)return fail("Profile image not found.",404);
   let binary;try{binary=atob(object.value)}catch{return fail("Stored profile image is invalid.",500)}
   const bytes=Uint8Array.from(binary,ch=>ch.charCodeAt(0));
   return new Response(bytes,{headers:{"content-type":object.metadata?.contentType||"image/webp","cache-control":"private, max-age=300","x-content-type-options":"nosniff"}});
  }
  if(p.length===1&&m==="PUT"){
   const length=Number(req.headers.get("content-length")||0);if(length>2900000)return fail("Profile payload is too large.",413);
   let d;try{const raw=await req.text();if(new TextEncoder().encode(raw).length>2900000)return fail("Profile payload is too large.",413);d=JSON.parse(raw)}catch{return fail("Invalid profile data.",400)}
   /* 6A settings sheet saves visibility alone: an absent field keeps
      its stored value; a provided field replaces it (profile page
      still sends every field). */
   const prevProfile=await env.DB.prepare("SELECT full_name,bio,date_of_birth,gender,location FROM user_profiles WHERE user_id=?").bind(session.id).first().catch(()=>null);
   const keep=(k,cur)=>d&&k in d?String(d[k]??""):String(cur??"");
   const fullName=keep("full_name",prevProfile?.full_name).trim(),bio=keep("bio",prevProfile?.bio).trim(),dob=keep("date_of_birth",prevProfile?.date_of_birth),gender=keep("gender",prevProfile?.gender),location=keep("location",prevProfile?.location).trim();
   if(!fullName||fullName.length>100)return fail("Full name must be 1–100 characters.",400);
   if(bio.length>500||location.length>120)return fail("Bio or location exceeds the allowed limit.",400);
   if(dob&&!/^\d{4}-\d{2}-\d{2}$/.test(dob))return fail("Date of birth is invalid.",400);
   if(gender&&!["female","male","non_binary","prefer_not_to_say"].includes(gender))return fail("Gender option is invalid.",400);
   const now=Math.floor(Date.now()/1000);await ensureProfileVisibility(env).catch(()=>{});
   const existing=await env.DB.prepare("SELECT avatar_key,created_at,COALESCE(bio_public,1) AS bio_public,COALESCE(location_public,1) AS location_public FROM user_profiles WHERE user_id=?").bind(session.id).first();
   /* Visibility toggles: absent = keep current (default public). */
   const bioPublic=d&&"bio_public" in d?(d.bio_public?1:0):(existing?.bio_public??1);
   const locationPublic=d&&"location_public" in d?(d.location_public?1:0):(existing?.location_public??1);
   let avatarKey=existing?.avatar_key||null;
   if((d?.remove_avatar===true||d?.avatar_data_url)&&!env.PROFILE_ASSETS)return fail("Profile image storage is not configured. Configure the PROFILE_ASSETS R2 binding.",503);
   if(d?.remove_avatar===true)avatarKey=null;
   if(d?.avatar_data_url){
    const match=String(d.avatar_data_url).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
    if(!match)return fail("Provide a JPEG, PNG or WebP file as the profile picture.",400);
    let binary;try{binary=atob(match[2])}catch{return fail("Profile picture data invalid.",400)}
    if(binary.length>2*1024*1024)return fail("Profile picture must be at most 2 MB.",413);
    if(binary.length===0)return fail("Profile picture is empty.",400);
    /* Magic bytes: the declared data-URL type is not trusted. The
       real signature decides the stored content type; a mismatch
       (e.g. another file renamed as image/png) is rejected. No
       re-encode, so image quality and speed are untouched. */
    const b=i=>binary.charCodeAt(i);
    const detected=(b(0)===0xFF&&b(1)===0xD8&&b(2)===0xFF)?"image/jpeg"
     :(b(0)===0x89&&b(1)===0x50&&b(2)===0x4E&&b(3)===0x47&&b(4)===0x0D&&b(5)===0x0A&&b(6)===0x1A&&b(7)===0x0A)?"image/png"
     :(binary.slice(0,4)==="RIFF"&&binary.slice(8,12)==="WEBP")?"image/webp":null;
    if(!detected||detected!==match[1])return fail("Provide a JPEG, PNG or WebP file as the profile picture.",400);
    const key="profiles/"+session.id+"/avatar";
    await env.PROFILE_ASSETS.put(key,match[2],{metadata:{contentType:detected}});
    avatarKey=key;
   }
   try{await env.DB.prepare("INSERT INTO user_profiles(user_id,full_name,bio,date_of_birth,gender,location,bio_public,location_public,avatar_key,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name,bio=excluded.bio,date_of_birth=excluded.date_of_birth,gender=excluded.gender,location=excluded.location,bio_public=excluded.bio_public,location_public=excluded.location_public,avatar_key=excluded.avatar_key,updated_at=excluded.updated_at").bind(session.id,fullName,bio,dob,gender,location,bioPublic,locationPublic,avatarKey,existing?.created_at||now,now).run();}
   catch(e){if(!/bio_public|location_public|no such column/i.test(String(e?.message||e)))throw e;
    await env.DB.prepare("INSERT INTO user_profiles(user_id,full_name,bio,date_of_birth,gender,location,avatar_key,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name,bio=excluded.bio,date_of_birth=excluded.date_of_birth,gender=excluded.gender,location=excluded.location,avatar_key=excluded.avatar_key,updated_at=excluded.updated_at").bind(session.id,fullName,bio,dob,gender,location,avatarKey,existing?.created_at||now,now).run();}
   if(existing?.avatar_key&&avatarKey!==existing.avatar_key)await env.PROFILE_ASSETS.delete(existing.avatar_key).catch(()=>{});
   return json({ok:true,profile:{full_name:fullName,bio,date_of_birth:dob,gender,location,bio_public:bioPublic,location_public:locationPublic,avatar_url:avatarKey?"/api/profile/avatar?v="+now:null}});
  }
  return fail("Profile route not found.",404);
 }
 /* Chat settings (2026-12-17): per-account prefs in user_settings.extra
   (chatSounds/chatDnd/chatPopup/chatActiveStatus are client-enforced;
   chatReadReceipts is enforced here). */
 async function chatSettingsFor(uid){try{const r=await env.DB.prepare("SELECT settings_json FROM user_settings WHERE user_id=?").bind(uid).first();const extra=r?JSON.parse(r.settings_json)?.extra:null;return extra&&typeof extra==="object"?extra:{};}catch{return {}}}
 /* Messages (0019, 2026-12-12): direct messages between site users.
   Any signed-in user can send; Online People "Send Message", Inbox, /messages. */
 if(p[0]==="messages"&&p[1]==="people-search"&&m==="GET"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const q=String(u.searchParams.get("q")||"").trim().replace(/^@+/,"").slice(0,60).toLowerCase();
  if(q.length<2)return json({people:[]});
  const escLike=t=>t.replace(/[\\%_]/g,c=>"\\"+c);
  const like="%"+escLike(q)+"%";
  /* Compose people-search (4A): banned AND suspended accounts never
     appear, and block/restrict in either direction hides both sides
     (the restricted sender is not told; send also enforces this).
     Restricted column ships with migration 0027 — fall back to the
     block-only query until it exists instead of erroring. */
  const nowSec=Math.floor(Date.now()/1000);
  const peopleSql=restrict=> "SELECT u.id,u.username,u.role,u.rowid AS serial,up.full_name,up.avatar_key,up.updated_at AS avatar_updated,(vp.last_seen>=? AND NOT EXISTS (SELECT 1 FROM conversation_flags bf WHERE bf.user_id=u.id AND bf.peer_id=? AND bf.blocked=1)) AS online FROM users u LEFT JOIN user_profiles up ON up.user_id=u.id LEFT JOIN visitor_presence vp ON vp.presence_key='u:'||u.id LEFT JOIN user_restrictions br ON br.user_id=u.id AND br.restriction_type IN ('ban','suspend') AND (br.expires_at IS NULL OR br.expires_at>?) WHERE br.user_id IS NULL AND u.id<>? AND NOT EXISTS (SELECT 1 FROM conversation_flags xb WHERE (xb.blocked=1"+(restrict?" OR xb.restricted=1":"")+") AND ((xb.user_id=? AND xb.peer_id=u.id) OR (xb.user_id=u.id AND xb.peer_id=?))) AND (lower(u.username) LIKE ? ESCAPE '\\' OR lower(COALESCE(up.full_name,'')) LIKE ? ESCAPE '\\') ORDER BY (lower(u.username)=?) DESC,(lower(u.username) LIKE ?) DESC,u.username LIMIT 8";
  const peopleBinds=[nowSec-30,user.id,nowSec,user.id,user.id,user.id,like,like,q,escLike(q)+"%"];
  let rows;
  try{rows=(await env.DB.prepare(peopleSql(true)).bind(...peopleBinds).all()).results||[];}
  catch{rows=(await env.DB.prepare(peopleSql(false)).bind(...peopleBinds).all()).results||[];}
  return json({people:rows.map(x=>({id:x.id,username:x.username,role:x.role||"user",name:drmDisplayName(x.full_name,x.serial),avatar_url:x.avatar_key?"/api/admin/users/"+encodeURIComponent(x.id)+"/avatar?v="+Number(x.avatar_updated||0):null,online:!!x.online}))});
 }
 /* 4A Deep Jump Search (gallery uiux-errors-10g): server-side search
   across ALL messages in the thread, never just the loaded page.
   Participant-only pair, messages removed-for-me excluded, and the
   block/restrict/banned rules answer the same generic not-found as
   send/people-search (a peer I restricted myself stays searchable —
   that thread lives in my Restricted folder). Results newest-first,
   paged by offset; total counts every match in the whole history. */
 if(p[0]==="messages"&&p[1]==="thread-search"&&m==="GET"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const peerId=(u.searchParams.get("with")||"").trim();
  const q=String(u.searchParams.get("q")||"").trim().slice(0,120);
  if(!peerId||peerId===user.id)return fail("Choose a conversation.",400);
  if(!q)return json({results:[],total:0,has_more:false});
  const peer=await env.DB.prepare("SELECT id FROM users WHERE id=?").bind(peerId).first();
  if(!peer)return fail("That user was not found.",404);
  const peerRestriction=await activeRestriction(env,peerId).catch(()=>null);
  if(peerRestriction?.restriction_type==="ban")return fail("That user was not found.",404);
  if(!(await peerVisibility(env,user.id,peerId)).canContact)return fail("That user was not found.",404);
  const escLike=t=>t.replace(/[\\%_]/g,c=>"\\"+c);
  const like="%"+escLike(q.toLowerCase())+"%";
  const pair="((sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?)) AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=? AND mr.message_id=messages.id) AND lower(body) LIKE ? ESCAPE '\\'";
  const binds=[user.id,peerId,peerId,user.id,user.id,like];
  const rawOffset=Number(u.searchParams.get("offset")||0);
  const offset=Number.isFinite(rawOffset)?Math.min(100000,Math.max(0,Math.floor(rawOffset))):0;
  const countRow=await env.DB.prepare("SELECT COUNT(*) AS n FROM messages WHERE "+pair).bind(...binds).first();
  const total=Number(countRow?.n||0);
  const rows=(await env.DB.prepare("SELECT id,sender_id,body,created_at FROM messages WHERE "+pair+" ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET ?").bind(...binds,offset).all()).results||[];
  return json({results:rows.map(r=>({id:r.id,sender_id:r.sender_id,body:r.body,created_at:Number(r.created_at)})),total,offset,has_more:offset+rows.length<total});
 }
 /* 7A Role-Aware Find people online (gallery uiux-errors-10g): the
   member view is "People you follow" who are online now — never the
   staff-only full list and never a dead-end error. Banned/suspended
   accounts and block/restrict in either direction are hidden
   server-side, no email/guest data, Active Status OFF never appears
   (presence row is deleted server-side). Staff keep admin/active-users. */
 if(p[0]==="messages"&&p[1]==="online-following"&&m==="GET"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const nowSec=Math.floor(Date.now()/1000);
  const onlineSql=restrict=>"SELECT u.id,u.username,u.role,u.rowid AS serial,up.full_name,up.avatar_key,up.updated_at AS avatar_updated,vp.last_seen FROM user_follows f JOIN users u ON u.id=f.following_id JOIN visitor_presence vp ON vp.presence_key='u:'||u.id AND vp.last_seen>=? LEFT JOIN user_profiles up ON up.user_id=u.id LEFT JOIN user_restrictions br ON br.user_id=u.id AND br.restriction_type IN ('ban','suspend') AND (br.expires_at IS NULL OR br.expires_at>?) WHERE f.follower_id=? AND br.user_id IS NULL AND u.id<>? AND NOT EXISTS (SELECT 1 FROM conversation_flags xb WHERE (xb.blocked=1"+(restrict?" OR xb.restricted=1":"")+") AND ((xb.user_id=? AND xb.peer_id=u.id) OR (xb.user_id=u.id AND xb.peer_id=?))) ORDER BY vp.last_seen DESC LIMIT 50";
  const onlineBinds=[nowSec-30,nowSec,user.id,user.id,user.id,user.id];
  let rows;
  try{rows=(await env.DB.prepare(onlineSql(true)).bind(...onlineBinds).all()).results||[];}
  catch{rows=(await env.DB.prepare(onlineSql(false)).bind(...onlineBinds).all()).results||[];}
  return json({people:rows.map(x=>({id:x.id,username:x.username||"",role:x.role||"user",name:drmDisplayName(x.full_name,x.serial),avatar_url:x.avatar_key?"/api/admin/users/"+encodeURIComponent(x.id)+"/avatar?v="+Number(x.avatar_updated||0):null,online:true,last_seen:Number(x.last_seen||0)}))});
 }
 if(p[0]==="messages"&&!p[1]&&m==="POST"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in to send messages.",401);
  const d=await readBody(req),to=String(d?.recipient_id||"").trim(),body=String(d?.body||"").trim();
  if(!to)return fail("Choose who to message.",400);
  if(to===user.id)return fail("You cannot message yourself.",400);
  if(!body||body.length>2000)return fail("Write a message (up to 2000 characters).",400);
  const peer=await env.DB.prepare("SELECT id FROM users WHERE id=?").bind(to).first();
  if(!peer)return fail("That user was not found.",404);
  const peerRestriction=await activeRestriction(env,to).catch(()=>null);
  if(peerRestriction?.restriction_type==="ban")return fail("That user was not found.",404);
  if(peerRestriction?.restriction_type==="suspend")return fail("This user is temporarily unavailable.",403);
  if(!(await peerVisibility(env,user.id,to)).canContact)return fail("That user was not found.",404);
  const replyTo=String(d?.reply_to_id||"").trim()||null;
  if(replyTo){
   const orig=await env.DB.prepare("SELECT id FROM messages WHERE id=? AND ((sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?))").bind(replyTo,user.id,to,to,user.id).first();
   if(!orig)return fail("That message was not found.",400);
  }
  const nowSec=Math.floor(Date.now()/1000);
  const recent=await env.DB.prepare("SELECT SUM(created_at>=?) AS per_minute,COUNT(*) AS per_hour FROM messages WHERE sender_id=? AND created_at>=?").bind(nowSec-60,user.id,nowSec-3600).first();
  if(Number(recent?.per_minute||0)>=20||Number(recent?.per_hour||0)>=200)return fail("You are sending messages too fast. Please wait a moment and try again.",429);
  const id=crypto.randomUUID(),now=nowSec;
  await env.DB.prepare("INSERT INTO messages(id,sender_id,recipient_id,body,created_at,read_at,reply_to_id) VALUES(?,?,?,?,?,NULL,?)").bind(id,user.id,to,body,now,replyTo).run();await env.DB.prepare("UPDATE conversation_flags SET archived=0 WHERE user_id=? AND peer_id=?").bind(to,user.id).run();
  return json({ok:true,id,created_at:now},201);
 }
 if(p[0]==="messages"&&p[1]==="conversations"&&m==="GET"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  /* Folders (2026-12-17, Facebook Chats menu): chats (default inbox),
     archived, spam, restricted, blocked. Precedence when several flags
     are set: blocked > restricted > spam > archived. spam/restricted
     columns arrive with migration 0027; until then they read as 0 and
     those folders are empty (needsMigration) instead of erroring. */
  const folder=["archived","spam","restricted","blocked"].includes(u.searchParams.get("folder"))?u.searchParams.get("folder"):"chats";
  let flags={},needsMigration=false;
  try{const fr=(await env.DB.prepare("SELECT peer_id,muted,archived,blocked,spam,restricted,updated_at FROM conversation_flags WHERE user_id=?").bind(user.id).all()).results||[];for(const x of fr)flags[x.peer_id]=x;}
  catch{needsMigration=true;const fr=(await env.DB.prepare("SELECT peer_id,muted,archived,blocked,updated_at FROM conversation_flags WHERE user_id=?").bind(user.id).all()).results||[];for(const x of fr)flags[x.peer_id]={...x,spam:0,restricted:0};}
  const folderOf=fl=>fl?.blocked?"blocked":fl?.restricted?"restricted":fl?.spam?"spam":fl?.archived?"archived":"chats";
   /* Per-peer latest + true unread in SQL. The old global LIMIT 200 meant
      one busy chat pushed every other conversation (and its unread count)
      out of the list. ROW_NUMBER picks each peer's newest visible message;
      the window SUM counts all unread from that peer, however old. */
   const rows=(await env.DB.prepare(
    "WITH visible AS (SELECT id,sender_id,recipient_id,body,created_at,read_at,"+
    "CASE WHEN sender_id=? THEN recipient_id ELSE sender_id END AS peer_id "+
    "FROM messages WHERE (sender_id=? OR recipient_id=?) "+
    "AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=? AND mr.message_id=messages.id)),"+
    "ranked AS (SELECT *,ROW_NUMBER() OVER (PARTITION BY peer_id ORDER BY created_at DESC,id DESC) AS rn,"+
    "SUM(CASE WHEN recipient_id=? AND read_at IS NULL THEN 1 ELSE 0 END) OVER (PARTITION BY peer_id) AS unread_count FROM visible) "+
    "SELECT id,sender_id,recipient_id,body,created_at,read_at,peer_id,unread_count FROM ranked WHERE rn=1 ORDER BY created_at DESC,id DESC"
   ).bind(user.id,user.id,user.id,user.id,user.id).all()).results||[];
   const peerIds=[...new Set([...rows.map(r=>r.peer_id),...Object.keys(flags)])];
   const peers={};
   if(peerIds.length){
    const pr=await inQuery(env,peerIds,ph=>"SELECT u.id,u.username,u.role,u.rowid AS serial,up.full_name,up.avatar_key,up.updated_at AS avatar_updated,(EXISTS(SELECT 1 FROM visitor_presence vp WHERE vp.presence_key='u:'||u.id AND vp.last_seen>="+(Math.floor(Date.now()/1000)-30)+")) AS online FROM users u LEFT JOIN user_profiles up ON up.user_id=u.id WHERE u.id IN ("+ph+")");
    for(const x of pr)peers[x.id]=x;
   }
   /* 6A: a peer who blocked me vanishes from every folder (no row,
      no preview, no presence, no unread); a peer who restricted me
      keeps the row but loses presence + read receipts. My own
      blocked/restricted/spam folders stay manageable. */
   const visMap=await peerVisibilityMap(env,user.id,peerIds);
   const convs=[];
   for(const r of rows){
    const pid=r.peer_id,px=peers[pid]||{},fl=flags[pid]||{},vis=visMap[pid]||PEER_VISIBILITY_OK;
    if(vis.blockedByPeer)continue;
    convs.push({muted:!!fl.muted,archived:!!fl.archived,blocked:!!fl.blocked,spam:!!fl.spam,restricted:!!fl.restricted,folder:folderOf(fl),peer_id:pid,peer_name:drmDisplayName(px.full_name,px.serial),peer_username:px.username||"",peer_role:px.role||"user",peer_avatar_url:px.avatar_key?"/api/admin/users/"+encodeURIComponent(pid)+"/avatar?v="+Number(px.avatar_updated||0):null,peer_online:!!px.online&&vis.canSeePresence,last_body:r.body,last_at:Number(r.created_at),last_sender_id:r.sender_id,last_read_at:(r.read_at&&!vis.restrictedByPeer)?Number(r.read_at):null,unread:(fl.blocked||fl.spam||fl.restricted)?0:Number(r.unread_count||0)});
   }
  /* Blocked/Restricted/Spam/Archived lists also show flagged accounts
     with no message history (e.g. blocked before ever chatting). */
  for(const pid of Object.keys(flags)){
   if(convs.some(c=>c.peer_id===pid)||!peers[pid])continue;
   const px=peers[pid],fl=flags[pid],vis=visMap[pid]||PEER_VISIBILITY_OK;
   if(vis.blockedByPeer)continue;
   convs.push({muted:!!fl.muted,archived:!!fl.archived,blocked:!!fl.blocked,spam:!!fl.spam,restricted:!!fl.restricted,folder:folderOf(fl),peer_id:pid,peer_name:drmDisplayName(px.full_name,px.serial),peer_username:px.username||"",peer_role:px.role||"user",peer_avatar_url:px.avatar_key?"/api/admin/users/"+encodeURIComponent(pid)+"/avatar?v="+Number(px.avatar_updated||0):null,peer_online:!!px.online&&vis.canSeePresence,last_body:"",last_at:Number(fl.updated_at||0),last_sender_id:null,last_read_at:null,unread:0});
  }
   convs.sort((a,b)=>b.last_at-a.last_at);
   const receiptPeerIds=[...new Set(convs.filter(c=>c.last_sender_id===user.id&&c.last_read_at).map(c=>c.peer_id))];
  const receiptSettings={};
  if(receiptPeerIds.length){
   try{
    const rows=await env.DB.prepare("SELECT user_id,settings_json FROM user_settings WHERE user_id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(receiptPeerIds)).all();
    for(const row of rows.results||[]){
     try{const extra=JSON.parse(row.settings_json)?.extra;receiptSettings[row.user_id]=extra&&typeof extra==="object"?extra:{};}catch{receiptSettings[row.user_id]={};}
    }
   }catch{}
  }
  for(const c of convs){if(c.last_sender_id===user.id&&c.last_read_at&&receiptSettings[c.peer_id]?.chatReadReceipts===false)c.last_read_at=null;}
  const folder_counts={archived:0,spam:0,restricted:0,blocked:0};
  for(const c of convs)if(folder_counts[c.folder]!==undefined)folder_counts[c.folder]++;
  return json({conversations:convs.filter(c=>c.folder===folder),folder,folder_counts,needsMigration});
 }
 if(p[0]==="messages"&&p[1]==="thread"&&m==="GET"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const peerId=(u.searchParams.get("with")||"").trim();
  if(!peerId)return fail("Choose a conversation.",400);
  /* 6A: the whole thread (latest, older cursor and around window)
     sits behind peerVisibility — blocked either way or restricted
     by the peer answers the same generic not-found as send/search,
     and a banned peer's thread is gone too. My own restrict keeps
     the thread readable (Restricted folder). */
  if(!(await peerVisibility(env,user.id,peerId)).canContact)return fail("That user was not found.",404);
  const peerRestriction=await activeRestriction(env,peerId).catch(()=>null);
  if(peerRestriction?.restriction_type==="ban")return fail("That user was not found.",404);
  const peer=await env.DB.prepare("SELECT u.id,u.username,u.role,u.rowid AS serial,up.full_name,up.avatar_key,up.updated_at AS avatar_updated,(EXISTS(SELECT 1 FROM visitor_presence vp WHERE vp.presence_key='u:'||u.id AND vp.last_seen>=?) AND NOT EXISTS (SELECT 1 FROM conversation_flags bf WHERE bf.user_id=u.id AND bf.peer_id=? AND bf.blocked=1)) AS online FROM users u LEFT JOIN user_profiles up ON up.user_id=u.id WHERE u.id=?").bind(Math.floor(Date.now()/1000)-30,user.id,peerId).first();
  if(!peer)return fail("That user was not found.",404);
   /* Newest page first (the old ASC LIMIT 200 hid every message after the
      first 200). ?limit=1..100 (default 50); ?before=<created_at>:<id>
      cursor loads the next older page. Response carries has_more +
      next_cursor; messages are returned oldest->newest within the page.
      Seen-marking only on the latest page (no cursor): loading older
      history must not mark a just-arrived, unseen message as read. */
   const rawLimit=Number(u.searchParams.get("limit")||50);
   const limit=Number.isFinite(rawLimit)?Math.min(100,Math.max(1,Math.floor(rawLimit))):50;
   const beforeRaw=(u.searchParams.get("before")||"").trim();
   let beforeAt=null,beforeId="";
   if(beforeRaw){const cut=beforeRaw.indexOf(":");beforeAt=Number(cut>0?beforeRaw.slice(0,cut):beforeRaw);beforeId=cut>0?beforeRaw.slice(cut+1):"";if(!Number.isFinite(beforeAt)||beforeAt<0)return fail("Invalid message cursor.",400);}
   /* 4A Deep Jump: ?around=<message_id> loads the window around one
      message (25 older + target + 25 newer) so a search result click
      lands in context however old it is. Same guards as thread-search;
      no Seen-marking (it is not the latest page). has_more/next_cursor
      still describe the older side, has_newer the newer side. */
   const aroundId=(u.searchParams.get("around")||"").trim();
   let aroundTarget=null;
   if(aroundId){
    aroundTarget=await env.DB.prepare("SELECT id,created_at FROM messages WHERE id=? AND ((sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?)) AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=? AND mr.message_id=messages.id)").bind(aroundId,user.id,peerId,peerId,user.id,user.id).first();
    if(!aroundTarget)return fail("That message was not found.",404);
   }
   const now=Math.floor(Date.now()/1000);
   /* Blocked/spam/restricted peer: opening the thread must not set
      read_at, so the sender never sees Seen ("They won't be told"). */
   let peerFlagged=false;
   try{const fl=await env.DB.prepare("SELECT blocked,spam,restricted FROM conversation_flags WHERE user_id=? AND peer_id=?").bind(user.id,peerId).first();peerFlagged=!!(fl&&(fl.blocked||fl.spam||fl.restricted));}
   catch{const fl=await env.DB.prepare("SELECT blocked FROM conversation_flags WHERE user_id=? AND peer_id=?").bind(user.id,peerId).first().catch(()=>null);peerFlagged=!!fl?.blocked;}
   if(beforeAt===null&&!aroundId&&!peerFlagged)await env.DB.prepare("UPDATE messages SET read_at=? WHERE recipient_id=? AND sender_id=? AND read_at IS NULL AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=? AND mr.message_id=messages.id)").bind(now,user.id,peerId,user.id).run();
   const receiptsOff=(await chatSettingsFor(peerId)).chatReadReceipts===false;
   const cursorSql=beforeAt===null?"":" AND (created_at<? OR (created_at=? AND id<?))";
   const cursorBinds=beforeAt===null?[]:[beforeAt,beforeAt,beforeId];
   const pairSql="((sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?)) AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=? AND mr.message_id=messages.id)";
   const pairBinds=[user.id,peerId,peerId,user.id,user.id];
   let rows,hasMore,hasNewer=false;
   if(aroundTarget){
    const at=Number(aroundTarget.created_at);
    const older=(await env.DB.prepare("SELECT id,sender_id,body,created_at,read_at,reply_to_id FROM messages WHERE "+pairSql+" AND (created_at<? OR (created_at=? AND id<=?)) ORDER BY created_at DESC,id DESC LIMIT 27").bind(...pairBinds,at,at,aroundId).all()).results||[];
    const newer=(await env.DB.prepare("SELECT id,sender_id,body,created_at,read_at,reply_to_id FROM messages WHERE "+pairSql+" AND (created_at>? OR (created_at=? AND id>?)) ORDER BY created_at ASC,id ASC LIMIT 26").bind(...pairBinds,at,at,aroundId).all()).results||[];
    hasMore=older.length>26;hasNewer=newer.length>25;
    rows=[...older.slice(0,26).reverse(),...newer.slice(0,25)];
   }else{
    const fetched=(await env.DB.prepare("SELECT id,sender_id,body,created_at,read_at,reply_to_id FROM messages WHERE "+pairSql+cursorSql+" ORDER BY created_at DESC,id DESC LIMIT ?").bind(...pairBinds,...cursorBinds,limit+1).all()).results||[];
    hasMore=fetched.length>limit;
    rows=fetched.slice(0,limit).reverse();
   }
   const nextCursor=hasMore&&rows.length?Number(rows[0].created_at)+":"+rows[0].id:null;
   const mids=rows.map(r=>r.id);
   let reactById={};
   if(mids.length){const rr=await inQuery(env,mids,ph=>"SELECT message_id,emoji,user_id FROM message_reactions WHERE message_id IN ("+ph+")");for(const x of rr){(reactById[x.message_id]=reactById[x.message_id]||[]).push(x);}}
   const replyIds=[...new Set(rows.map(r=>r.reply_to_id).filter(Boolean))];
   let replyById={};
   if(replyIds.length){const rp=await inQuery(env,replyIds,ph=>"SELECT m.id,m.body,m.sender_id,u.username,up.full_name FROM messages m LEFT JOIN users u ON u.id=m.sender_id LEFT JOIN user_profiles up ON up.user_id=m.sender_id WHERE m.id IN ("+ph+") AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=? AND mr.message_id=m.id)",[user.id]);for(const x of rp)replyById[x.id]=x;}
  return json({peer:{id:peer.id,name:drmDisplayName(peer.full_name,peer.serial),username:peer.username||"",role:peer.role||"user",online:!!peer.online,avatar_url:peer.avatar_key?"/api/admin/users/"+encodeURIComponent(peer.id)+"/avatar?v="+Number(peer.avatar_updated||0):null},messages:rows.map(r=>{const rs=reactById[r.id]||[];const counts={};for(const x of rs)counts[x.emoji]=(counts[x.emoji]||0)+1;const reactions=Object.entries(counts).map(([emoji,count])=>({emoji,count,mine:rs.some(x=>x.user_id===user.id&&x.emoji===emoji)}));const rp=r.reply_to_id?replyById[r.reply_to_id]:null;return {id:r.id,sender_id:r.sender_id,body:r.body,created_at:Number(r.created_at),read_at:(r.read_at&&!(receiptsOff&&r.sender_id===user.id))?Number(r.read_at):null,reply:rp?{body:rp.body,sender_id:rp.sender_id,sender_name:String(rp.full_name||"").trim()||rp.username||"User"}:null,reactions};}),has_more:hasMore,next_cursor:nextCursor,has_newer:hasNewer,around_id:aroundId||null});
 }
 if(p[0]==="messages"&&p[1]==="unread-count"&&m==="GET"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  let n=null;
  try{n=await env.DB.prepare("SELECT COUNT(*) AS n FROM messages m WHERE m.recipient_id=? AND m.read_at IS NULL AND NOT EXISTS (SELECT 1 FROM conversation_flags f WHERE f.user_id=m.recipient_id AND f.peer_id=m.sender_id AND (f.muted=1 OR f.blocked=1 OR f.spam=1 OR f.restricted=1)) AND NOT EXISTS (SELECT 1 FROM conversation_flags bf WHERE bf.user_id=m.sender_id AND bf.peer_id=m.recipient_id AND bf.blocked=1) AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=m.recipient_id AND mr.message_id=m.id)").bind(user.id).first();}
  catch{n=await env.DB.prepare("SELECT COUNT(*) AS n FROM messages m WHERE m.recipient_id=? AND m.read_at IS NULL AND NOT EXISTS (SELECT 1 FROM conversation_flags f WHERE f.user_id=m.recipient_id AND f.peer_id=m.sender_id AND (f.muted=1 OR f.blocked=1)) AND NOT EXISTS (SELECT 1 FROM conversation_flags bf WHERE bf.user_id=m.sender_id AND bf.peer_id=m.recipient_id AND bf.blocked=1) AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=m.recipient_id AND mr.message_id=m.id)").bind(user.id).first();}
  return json({unread:Number(n?.n||0)});
 }
 if(p[0]==="messages"&&p[1]==="read-all"&&m==="POST"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const now=Math.floor(Date.now()/1000);
  try{await env.DB.prepare("UPDATE messages SET read_at=? WHERE recipient_id=? AND read_at IS NULL AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=? AND mr.message_id=messages.id) AND NOT EXISTS (SELECT 1 FROM conversation_flags f WHERE f.user_id=messages.recipient_id AND f.peer_id=messages.sender_id AND (f.blocked=1 OR f.spam=1 OR f.restricted=1)) AND NOT EXISTS (SELECT 1 FROM conversation_flags bf WHERE bf.user_id=messages.sender_id AND bf.peer_id=messages.recipient_id AND bf.blocked=1)").bind(now,user.id,user.id).run();}
  catch{await env.DB.prepare("UPDATE messages SET read_at=? WHERE recipient_id=? AND read_at IS NULL AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=? AND mr.message_id=messages.id) AND NOT EXISTS (SELECT 1 FROM conversation_flags f WHERE f.user_id=messages.recipient_id AND f.peer_id=messages.sender_id AND f.blocked=1) AND NOT EXISTS (SELECT 1 FROM conversation_flags bf WHERE bf.user_id=messages.sender_id AND bf.peer_id=messages.recipient_id AND bf.blocked=1)").bind(now,user.id,user.id).run();}
  return json({ok:true});
 }
 /* Messages (0021): chat row menu actions (Facebook exact copy). */
 if(p[0]==="messages"&&p[1]==="conversation-action"&&m==="POST"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const d=await readBody(req),peerId=String(d?.peer_id||"").trim(),action=String(d?.action||"").trim();
  if(!peerId||peerId===user.id)return fail("Choose a conversation.",400);
  const peer=await env.DB.prepare("SELECT id FROM users WHERE id=?").bind(peerId).first();
  if(!peer)return fail("That user was not found.",404);
  /* 6A: flag toggles / delete-for-me / report stay available (own
     state + safety), but mark-read must never leak Seen across a
     block/restrict and delete-for-everyone cannot wipe the other
     side's history while separated. */
  const actionVis=await peerVisibility(env,user.id,peerId);
  if(action==="delete-chat-everyone"&&!actionVis.canContact)return fail("That user was not found.",404);
  const now=Math.floor(Date.now()/1000);
  const setFlag=async(col,val)=>{await env.DB.prepare("INSERT INTO conversation_flags(user_id,peer_id,"+col+",updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,peer_id) DO UPDATE SET "+col+"=excluded."+col+",updated_at=excluded.updated_at").bind(user.id,peerId,val,now).run();};
  if(action==="mark-unread"){await env.DB.prepare("UPDATE messages SET read_at=NULL WHERE id=(SELECT id FROM messages WHERE recipient_id=? AND sender_id=? AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=? AND mr.message_id=messages.id) ORDER BY created_at DESC LIMIT 1)").bind(user.id,peerId,user.id).run();}
  else if(action==="mark-read"){let flagged=!actionVis.canContact;try{const fl=await env.DB.prepare("SELECT blocked,spam,restricted FROM conversation_flags WHERE user_id=? AND peer_id=?").bind(user.id,peerId).first();flagged=flagged||!!(fl&&(fl.blocked||fl.spam||fl.restricted));}catch{const fl=await env.DB.prepare("SELECT blocked FROM conversation_flags WHERE user_id=? AND peer_id=?").bind(user.id,peerId).first().catch(()=>null);flagged=flagged||!!fl?.blocked;}if(!flagged)await env.DB.prepare("UPDATE messages SET read_at=? WHERE recipient_id=? AND sender_id=? AND read_at IS NULL").bind(now,user.id,peerId).run();}
  else if(action==="mute")await setFlag("muted",1);
  else if(action==="unmute")await setFlag("muted",0);
  else if(action==="archive")await setFlag("archived",1);
  else if(action==="unarchive")await setFlag("archived",0);
  else if(action==="block"){
   /* Block = full separation (Facebook): flag + follow edges both
      directions deleted in one batch, so counts/lists stay truthful. */
   await env.DB.batch([
    env.DB.prepare("INSERT INTO conversation_flags(user_id,peer_id,blocked,updated_at) VALUES(?,?,1,?) ON CONFLICT(user_id,peer_id) DO UPDATE SET blocked=1,updated_at=excluded.updated_at").bind(user.id,peerId,now),
    env.DB.prepare("DELETE FROM user_follows WHERE (follower_id=? AND following_id=?) OR (follower_id=? AND following_id=?)").bind(user.id,peerId,peerId,user.id)
   ]).catch(async()=>{await setFlag("blocked",1);});
  }
  else if(action==="unblock")await setFlag("blocked",0);
  else if(action==="spam"||action==="unspam"||action==="restrict"||action==="unrestrict"){
   try{await setFlag(action.includes("spam")?"spam":"restricted",action.startsWith("un")?0:1);}
   catch{return fail("Spam/Restricted folders need migration 0027 applied first.",503);}
  }
  else if(action==="delete-chat"){
   /* Delete chat = for me only (Facebook): bulk-hide every existing
      message via message_removed; the peer still sees everything and a
      new message (not in message_removed) brings the chat back. */
   await env.DB.prepare("INSERT OR IGNORE INTO message_removed(user_id,message_id,created_at) SELECT ?,id,? FROM messages WHERE (sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?)").bind(user.id,now,user.id,peerId,peerId,user.id).run();
  }
  else if(action==="delete-chat-everyone"){
   /* Delete chat for everyone: remove the whole thread for both sides.
      Reported messages are kept (hidden for both) so moderator evidence
      in message_reports survives. */
   const pair="(sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?)";
   const binds=[user.id,peerId,peerId,user.id];
   await env.DB.prepare("INSERT OR IGNORE INTO message_removed(user_id,message_id,created_at) SELECT ?,id,? FROM messages WHERE ("+pair+") AND id IN (SELECT message_id FROM message_reports)").bind(user.id,now,...binds).run().catch(()=>{});
   await env.DB.prepare("INSERT OR IGNORE INTO message_removed(user_id,message_id,created_at) SELECT ?,id,? FROM messages WHERE ("+pair+") AND id IN (SELECT message_id FROM message_reports)").bind(peerId,now,...binds).run().catch(()=>{});
   await env.DB.prepare("DELETE FROM message_reactions WHERE message_id IN (SELECT id FROM messages WHERE ("+pair+") AND id NOT IN (SELECT message_id FROM message_reports))").bind(...binds).run().catch(()=>{});
   await env.DB.prepare("DELETE FROM message_removed WHERE message_id IN (SELECT id FROM messages WHERE ("+pair+") AND id NOT IN (SELECT message_id FROM message_reports))").bind(...binds).run().catch(()=>{});
   await env.DB.prepare("DELETE FROM messages WHERE ("+pair+") AND id NOT IN (SELECT message_id FROM message_reports)").bind(...binds).run();
  }
  else if(action==="report"){
   const prev=await env.DB.prepare("SELECT id FROM user_reports WHERE reporter_id=? AND reported_id=? AND created_at>=? LIMIT 1").bind(user.id,peerId,now-86400).first().catch(()=>null);
   if(prev)return json({ok:true,already:true});
   await env.DB.prepare("INSERT INTO user_reports(id,reporter_id,reported_id,created_at) VALUES(?,?,?,?)").bind(crypto.randomUUID(),user.id,peerId,now).run();
   const names=(await env.DB.prepare("SELECT id,username FROM users WHERE id IN (?,?)").bind(user.id,peerId).all()).results||[];
   const un=id=>{const x=names.find(n=>n.id===id);return x&&x.username?"@"+x.username:"a user";};
   const mods=(await env.DB.prepare("SELECT id FROM users WHERE role IN ('owner','moderator')").all()).results||[];
   await notify(env,mods.map(x=>x.id).filter(id=>id!==user.id),"user_report",null,"User reported",un(user.id)+" reported "+un(peerId)+".",user.id);
  }
  else return fail("Unknown action.",400);
  return json({ok:true});
 }
 /* Messages (0028, 2026-12-17): dock More menu Remove (for me only) + Report.
   Remove hides the message for the remover only (message_removed); thread,
   conversations preview/unread and unread-count filter it out. Report stores
   one row per reporter+message (UNIQUE dedupes) and notifies Owner/Moderators. */
 if(p[0]==="messages"&&p[1]&&(p[2]==="remove"||p[2]==="report")&&m==="POST"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const mid=p[1];
  const msg=await env.DB.prepare("SELECT id,sender_id,recipient_id,body FROM messages WHERE id=? AND (sender_id=? OR recipient_id=?)").bind(mid,user.id,user.id).first();
  if(!msg)return fail("That message was not found.",404);
  const now=Math.floor(Date.now()/1000);
  if(p[2]==="remove"){
   await env.DB.prepare("INSERT OR IGNORE INTO message_removed(user_id,message_id,created_at) VALUES(?,?,?)").bind(user.id,mid,now).run();
   return json({ok:true});
  }
  if(msg.sender_id===user.id)return fail("You can't report your own message.",400);
  const ins=await env.DB.prepare("INSERT OR IGNORE INTO message_reports(id,reporter_id,message_id,reported_id,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),user.id,mid,msg.sender_id,now).run();
  const already=!(ins.meta&&ins.meta.changes);
  if(!already){
   const names=(await env.DB.prepare("SELECT id,username FROM users WHERE id IN (?,?)").bind(user.id,msg.sender_id).all()).results||[];
   const un=id=>{const x=names.find(n=>n.id===id);return x&&x.username?"@"+x.username:"a user";};
   const mods=(await env.DB.prepare("SELECT id FROM users WHERE role IN ('owner','moderator')").all()).results||[];
   const excerpt=String(msg.body||"").slice(0,200);
   await notify(env,mods.map(x=>x.id).filter(id=>id!==user.id),"message_report",null,"Message reported",un(user.id)+" reported a message from "+un(msg.sender_id)+": \u201C"+excerpt+"\u201D",user.id);
   await env.DB.prepare("INSERT INTO user_reports(id,reporter_id,reported_id,created_at) VALUES(?,?,?,?)").bind(crypto.randomUUID(),user.id,msg.sender_id,now).run().catch(()=>{});
  }
  return json({ok:true,already});
 }
 /* Messages (0020): reactions + delete. One reaction per user per message. */
 if(p[0]==="messages"&&p[1]&&p[2]==="reactions"&&(m==="POST"||m==="DELETE")){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const mid=p[1];
  const msg=await env.DB.prepare("SELECT id,sender_id,recipient_id FROM messages WHERE id=? AND (sender_id=? OR recipient_id=?) AND NOT EXISTS (SELECT 1 FROM message_removed mr WHERE mr.user_id=? AND mr.message_id=messages.id)").bind(mid,user.id,user.id,user.id).first();
  if(!msg)return fail("That message was not found.",404);
  if(m==="DELETE"){await env.DB.prepare("DELETE FROM message_reactions WHERE message_id=? AND user_id=?").bind(mid,user.id).run();return json({ok:true});}
  /* 6A: reacting is contact — blocked/restricted-by-peer is closed. */
  const reactPeerId=msg.sender_id===user.id?msg.recipient_id:msg.sender_id;
  if(!(await peerVisibility(env,user.id,reactPeerId)).canContact)return fail("That message was not found.",404);
  const d=await readBody(req),emoji=String(d?.emoji||"");
  if(!["\u{1F44D}","\u2764\uFE0F","\u{1F606}","\u{1F62E}","\u{1F622}","\u{1F621}"].includes(emoji))return fail("Choose a reaction.",400);
  const now=Math.floor(Date.now()/1000);
  await env.DB.prepare("INSERT INTO message_reactions(message_id,user_id,emoji,created_at) VALUES(?,?,?,?) ON CONFLICT(message_id,user_id) DO UPDATE SET emoji=excluded.emoji,created_at=excluded.created_at").bind(mid,user.id,emoji,now).run();
  return json({ok:true});
 }
 if(p[0]==="messages"&&p[1]&&!p[2]&&m==="DELETE"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const mid=p[1];
  const msg=await env.DB.prepare("SELECT id,sender_id FROM messages WHERE id=?").bind(mid).first();
  if(!msg)return fail("That message was not found.",404);
  if(msg.sender_id!==user.id)return fail("You can only delete your own messages for everyone.",403);
  /* Reported message: hide for both sides but keep the message and its
     message_reports row so moderator evidence survives the delete. */
  const reported=await env.DB.prepare("SELECT id FROM message_reports WHERE message_id=? LIMIT 1").bind(mid).first().catch(()=>null);
  if(reported){
   const full=await env.DB.prepare("SELECT sender_id,recipient_id FROM messages WHERE id=?").bind(mid).first();
   const now=Math.floor(Date.now()/1000);
   await env.DB.prepare("INSERT OR IGNORE INTO message_removed(user_id,message_id,created_at) VALUES(?,?,?),(?,?,?)").bind(full.sender_id,mid,now,full.recipient_id,mid,now).run();
   return json({ok:true});
  }
  await env.DB.prepare("DELETE FROM message_reactions WHERE message_id=?").bind(mid).run();
  await env.DB.prepare("DELETE FROM message_removed WHERE message_id=?").bind(mid).run().catch(()=>{});
  await env.DB.prepare("DELETE FROM messages WHERE id=?").bind(mid).run();
  return json({ok:true});
 }
 function drmDisplayName(fullName,serial){const n=String(fullName||"").trim();return n||("DRM User "+(Number(serial)||1));}
 async function notify(env,userIds,type,videoId,title,body,actorId){const now=Date.now();for(const uid of [...new Set(userIds.filter(Boolean))]){try{await env.DB.prepare("INSERT INTO notifications(id,user_id,type,video_id,title,body,actor_id,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),uid,type,videoId||null,title,body||"",actorId||null,now).run();}catch(e){console.warn("notify failed",String(e?.message||e));}}}
 if(p[0]==="notifications"){
  const nUser=await getSession(req,env);if(!nUser)return fail("Login required.",401);
  if(p.length===1&&m==="GET"){
   const offset=Math.max(0,Math.min(100000,Number(u.searchParams.get("offset"))||0));
   await ensureEditTables(env).catch(()=>{});
   /* 6A Deep Search (gallery uiux-errors-10b): ?q= searches ALL of
      the user's notifications server-side (title/body/type, card
      title/category, actor username/name) — never just the loaded
      50. ?unread=1 applies the Unread pill server-side too, so the
      match count is honest. search_total counts every match;
      total stays the full notification count. */
   const q=String(u.searchParams.get("q")||"").trim().slice(0,120).toLowerCase();
   const unreadOnly=u.searchParams.get("unread")==="1";
   /* 10A Needs-Action Segment (gallery uiux-errors-10g): ?action=1
      filters server-side to still-actionable pending upload/edit
      (state, read or not) plus unread report-family rows — the
      exact predicate of notifNeedsAction() in notifications.js;
      action_total below uses the same clause for the segment count. */
   const actionOnly=u.searchParams.get("action")==="1";
   const actionClause="((n.type='pending_upload' AND v.approval_status='pending') OR (n.type='pending_edit' AND EXISTS(SELECT 1 FROM pending_edits pe WHERE pe.video_id=n.video_id)) OR (n.read_at IS NULL AND (n.type LIKE '%report%' OR n.type LIKE '%apply%' OR n.type LIKE '%application%' OR n.type LIKE '%approval%')))";
   const escLike=t=>t.replace(/[\\%_]/g,c=>"\\"+c);
   const like="%"+escLike(q)+"%";
   /* 6A/8A: follow-family rows from a peer separated by a block
      (either direction) never list and never count toward the bell. */
   const blockHidden="NOT (n.type IN ('follow','follower_upload') AND n.actor_id IS NOT NULL AND EXISTS (SELECT 1 FROM conversation_flags cf WHERE cf.blocked=1 AND ((cf.user_id=n.user_id AND cf.peer_id=n.actor_id) OR (cf.user_id=n.actor_id AND cf.peer_id=n.user_id))))";
   const where=["n.user_id=?",blockHidden],binds=[nUser.id];
   if(unreadOnly)where.push("n.read_at IS NULL");
   if(actionOnly)where.push(actionClause);
   if(q){where.push("(lower(COALESCE(n.title,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(n.body,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(n.type,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(v.title,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(v.category,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(u.username,'')) LIKE ? ESCAPE '\\' OR lower(COALESCE(up.full_name,'')) LIKE ? ESCAPE '\\')");binds.push(like,like,like,like,like,like,like);}
   const fromWhere="FROM notifications n LEFT JOIN videos v ON v.id=n.video_id LEFT JOIN users u ON u.id=n.actor_id LEFT JOIN user_profiles up ON up.user_id=n.actor_id WHERE "+where.join(" AND ");
   const rows=(await env.DB.prepare("SELECT n.*,EXISTS(SELECT 1 FROM pending_edits pe WHERE pe.video_id=n.video_id) AS has_pending_edit,v.title AS video_title,v.thumbnail_url,v.category,v.release_date,v.rating,v.actor_name,v.approval_status,u.username AS actor_username,u.role AS actor_role,u.rowid AS actor_serial,up.full_name AS actor_full_name,up.avatar_key AS actor_avatar_key,up.updated_at AS actor_avatar_updated "+fromWhere+" ORDER BY n.created_at DESC LIMIT 50 OFFSET ?").bind(...binds,offset).all()).results||[];
   const matchCount=(q||unreadOnly||actionOnly)?await env.DB.prepare("SELECT COUNT(*) AS n "+fromWhere).bind(...binds).first():null;
   const counts=await env.DB.prepare("SELECT COUNT(*) AS total,SUM(n.read_at IS NULL) AS unread,SUM(n.read_at IS NULL AND (n.type LIKE '%pending%' OR n.type LIKE '%report%' OR n.type LIKE '%apply%' OR n.type LIKE '%application%' OR n.type LIKE '%approval%')) AS action_unread,SUM(CASE WHEN "+actionClause+" THEN 1 ELSE 0 END) AS action_total FROM notifications n LEFT JOIN videos v ON v.id=n.video_id WHERE n.user_id=? AND "+blockHidden).bind(nUser.id).first();
   const total=Number(counts?.total||0),unread=Number(counts?.unread||0),action_unread=Number(counts?.action_unread||0),action_total=Number(counts?.action_total||0);
   const search_total=matchCount?Number(matchCount.n||0):total;
   return json({notifications:rows.map(r=>({...r,actor_name:r.actor_id?drmDisplayName(r.actor_full_name,r.actor_serial):"",actor_avatar_url:r.actor_avatar_key?"/api/admin/users/"+encodeURIComponent(r.actor_id)+"/avatar?v="+Number(r.actor_avatar_updated||0):null})),unread,action_unread,action_total,total,search_total,q,has_more:offset+rows.length<search_total});
  }
  if(p[1]==="read"&&m==="POST"){const d=await readBody(req);if(d?.all)await env.DB.prepare("UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL").bind(Date.now(),nUser.id).run();else if(d?.id&&d?.unread)await env.DB.prepare("UPDATE notifications SET read_at=NULL WHERE id=? AND user_id=?").bind(String(d.id),nUser.id).run();else if(d?.id)await env.DB.prepare("UPDATE notifications SET read_at=? WHERE id=? AND user_id=?").bind(Date.now(),String(d.id),nUser.id).run();return json({ok:true});}
  if(p[1]==="delete"&&m==="POST"){const d=await readBody(req);if(d?.id)await env.DB.prepare("DELETE FROM notifications WHERE id=? AND user_id=?").bind(String(d.id),nUser.id).run();return json({ok:true});}
  return fail("Notification route not found.",404);
 }
 /* Moderation (0017): pending-approval workflow. Admin uploads land as
   'pending' (published=0); owner or moderator approves (published=1) or
   rejects. Plain admins cannot approve, not even their own cards. */
 if(p[0]==="moderation"){
  const mUser=await getSession(req,env);
  if(!mUser||!["owner","moderator"].includes(mUser.role))return fail("Moderator login required.",403);
  if(p[1]==="pending"&&m==="GET"){
   await ensureEditTables(env).catch(()=>{});
   const rows=await env.DB.prepare("SELECT v.*,u.email AS owner_email,u.username AS owner_username FROM videos v LEFT JOIN users u ON u.id=v.owner_id WHERE COALESCE(v.approval_status,'approved')='pending' ORDER BY v.created_at DESC").all();
   const list=rows.results||[];
   /* Live cards with a pending edit join the queue too (old version
      stays live until the edit is approved). */
   const edits=(await env.DB.prepare("SELECT pe.video_id,pe.editor_id,pe.payload_json,pe.changes_json,pe.updated_at,v.title,v.category,v.thumbnail_url,v.release_date,v.rating,v.actor_name,v.trailer_url,v.approval_status,u.username AS owner_username,eu.username AS editor_username FROM pending_edits pe JOIN videos v ON v.id=pe.video_id LEFT JOIN users u ON u.id=v.owner_id LEFT JOIN users eu ON eu.id=pe.editor_id ORDER BY pe.updated_at DESC").all().catch(()=>({results:[]}))).results||[];
   for(const e of edits)list.push({id:e.video_id,title:e.title,category:e.category,thumbnail_url:e.thumbnail_url,release_date:e.release_date,rating:e.rating,actor_name:e.actor_name,trailer_url:(safeJSON(e.payload_json,{})||{}).trailer_url??e.trailer_url??"",approval_status:e.approval_status,owner_username:e.owner_username,editor_username:e.editor_username,pending_edit:true,changes:safeJSON(e.changes_json,[]),created_at:e.updated_at});
   if(mUser.role!=="owner")for(const v of list)delete v.owner_email;
   if(list.length){
     const byId=await videoLinksById(env,list.map(x=>x.id)).catch(()=>({}));
    for(const v of list)v.video_links=byId[v.id]||[];
   }
   return json(list);
  }
  if((p[1]==="approve"||p[1]==="reject")&&m==="POST"){
   const d=await readBody(req),id=String(d?.id||"").trim();
   if(!id)return fail("Video id required.",400);
   const target=await env.DB.prepare("SELECT id,approval_status,title,owner_id,featured,category,category_slug FROM videos WHERE id=?").bind(id).first();
   if(!target)return fail("Video not found.",404);
   const verdict=p[1]==="approve"?"approved":"rejected";
   /* Pending edit of a live card: approve applies the stored version,
      reject discards it; the live card is untouched either way until
      approval. Checked first — a live card is not 'pending'. */
   await ensureEditTables(env).catch(()=>{});
   const pe=await env.DB.prepare("SELECT editor_id,payload_json,changes_json,updated_at FROM pending_edits WHERE video_id=?").bind(id).first().catch(()=>null);
   if(pe&&(target.approval_status||"approved")==="approved"){
    let pay=null;
    if(verdict==="approved"){
     pay=safeJSON(pe.payload_json,null);
     if(!pay||!Array.isArray(pay.links))return fail("Stored edit is unreadable.",500);
     /* Featured stays as-is unless the editor was Owner/Moderator. */
     const editor=pe.editor_id?await env.DB.prepare("SELECT role FROM users WHERE id=?").bind(pe.editor_id).first().catch(()=>null):null;
     if(!editor||!["owner","moderator"].includes(editor.role))pay.featured=!!target.featured;
    }
    if(verdict==="approved"){const dupe=await pendingEditDuplicate(env,id,pay);
     if(dupe)return fail("Cannot approve: this download link already exists on \""+String(dupe.title||"another card").slice(0,80)+"\" ("+dupe.quality+"). The pending update stays until that is resolved.",409);}
    /* Claim first: conditional DELETE on the exact version read.
       Only one verdict wins; a re-edit landing mid-verdict changes
       updated_at, so this claim misses and that newer edit stays
       pending instead of being silently discarded. */
    if(verdict==="approved")await ensureTrailerColumn(env); /* before the claim: a failed ALTER must not lose the edit */
    const claim=await env.DB.prepare("DELETE FROM pending_edits WHERE video_id=? AND updated_at=?").bind(id,pe.updated_at).run();
    if(!claim.meta.changes)return fail("This update was just changed or already decided. Refresh and review the latest version.",409);
    if(verdict==="approved")await applyEditPayload(env,id,pay,["approval_status=?","published=?"],["approved",1],pe.editor_id||mUser.id);
    await env.DB.prepare("UPDATE notifications SET read_at=? WHERE video_id=? AND type IN ('pending_upload','pending_edit') AND read_at IS NULL").bind(Date.now(),id).run().catch(()=>{});
    if(pe.editor_id&&pe.editor_id!==mUser.id)await notify(env,[pe.editor_id],verdict,id,target.title,verdict==="approved"?"Your update was approved and is now live.":"Your update was rejected by a moderator. The live card is unchanged.",mUser.id);
    bumpPublicLists();return json({ok:true,id,approval_status:verdict,pending_edit:true});
   }
    /* Only a pending video can receive a verdict. The conditional UPDATE
       is the guard (not the read above): a second/concurrent verdict, or
       approve-after-reject, changes 0 rows and sends no notification. */
    const upd=await env.DB.prepare("UPDATE videos SET approval_status=?,published=?,updated_at=? WHERE id=? AND COALESCE(approval_status,'approved')='pending'").bind(verdict,verdict==="approved"?1:0,Date.now(),id).run();
    if(!upd.meta.changes)return fail("This upload is no longer pending, so it cannot be "+(verdict==="approved"?"approved":"rejected")+" again.",409);
   /* A card edited into a brand-new category while pending gets its
      category row now that it goes live. */
   if(verdict==="approved"){const cat=await ensureCategory(env,target.category,target.category_slug,target.owner_id).catch(()=>null);
    if(cat&&(cat.name!==target.category||cat.slug!==target.category_slug))await env.DB.prepare("UPDATE videos SET category=?,category_slug=? WHERE id=?").bind(cat.name,cat.slug,id).run().catch(()=>{});}
   await env.DB.prepare("UPDATE notifications SET read_at=? WHERE video_id=? AND type='pending_upload' AND read_at IS NULL").bind(Date.now(),id).run().catch(()=>{});
   if(target.owner_id&&target.owner_id!==mUser.id)await notify(env,[target.owner_id],verdict,id,target.title,verdict==="approved"?"Your upload was approved and is now live.":"Your upload was rejected by a moderator.",mUser.id);
   /* 8A: approval is the moment followers hear about the upload. */
   if(verdict==="approved")await notifyFollowersOfUpload(env,{ownerId:target.owner_id,videoId:id,title:target.title});
   bumpPublicLists();return json({ok:true,id,approval_status:verdict});
  }
  return fail("Moderation route not found.",404);
 }
 /* Public avatar: profile photos are public (shown on /<username> to
    guests too), so this handler must stay ABOVE the admin guard below —
    behind it, guests/members got 401 and the avatar rendered blank. */
 if(p[0]==="admin"&&p[1]==="users"&&p.length===4&&p[3]==="avatar"&&m==="GET"){
  if(!env.PROFILE_ASSETS)return fail("Profile image storage is not configured.",503);
  /* 6A: public for guests, closed across a block for signed-in peers. */
  const avatarViewer=cookieToken(req)?await getSession(req,env):null;
  if(avatarViewer&&avatarViewer.id!==p[2]&&(await peerVisibility(env,avatarViewer.id,p[2])).blocked)return fail("Profile image not found.",404);
  const target=await env.DB.prepare("SELECT up.avatar_key FROM users u LEFT JOIN user_profiles up ON up.user_id=u.id WHERE u.id=?").bind(p[2]).first();
  if(!target?.avatar_key)return fail("Profile image not found.",404);
  const object=await env.PROFILE_ASSETS.getWithMetadata(target.avatar_key,"text");if(!object?.value)return fail("Profile image not found.",404);
  let binary;try{binary=atob(object.value)}catch{return fail("Stored profile image is invalid.",500)}
  const bytes=Uint8Array.from(binary,ch=>ch.charCodeAt(0));
  return new Response(bytes,{headers:{"content-type":object.metadata?.contentType||"image/webp","cache-control":"public, max-age=300","x-content-type-options":"nosniff"}});
 }
 const user=await getSession(req,env);if(!user||!["owner","admin","moderator"].includes(user.role))return fail("Admin login required.",401);


 if(p[0]==="admin"&&p[1]==="movie-library"){
  if(p.length===3&&p[2]==="folder-name-overrides"&&m==="PUT"){
   if(!["owner","moderator"].includes(user.role))return fail("Only the Owner or a Moderator can rename folders.",403);
   const d=await readBody(req),folderId=String(d?.folder_id||"").trim(),name=displayMovieFolderName(String(d?.name||"").normalize("NFC"));
   if(!/^[A-Za-z0-9_-]{1,120}$/.test(folderId))return fail("Folder ID is invalid.",400);
   if(!textOK(name,100)||Array.from(name).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127))return fail("Folder name must be 1–100 characters.",400);
   const folder=await env.DB.prepare("SELECT id,parent_id,is_archived FROM movie_folders WHERE id=?").bind(folderId).first();
   const missingYearParent=folderId==="YEAR_1956"||folderId==="YEAR_1957"||folderId==="YEAR_1958"||folderId==="YEAR_1959"?"YEAR_BEFORE_1960":null;
   if(!folder&&!missingYearParent)return fail("Folder not found. Refresh the page and try again.",404);
   if(folder&&Number(folder.is_archived))return fail("Archived folders cannot be renamed.",404);
   const parentId=folder?.parent_id||missingYearParent;
   if(parentId){
    const siblings=await env.DB.prepare("SELECT f.id,f.name,s.value AS override_name FROM movie_folders f LEFT JOIN settings s ON s.key=?||f.id WHERE f.parent_id=? AND f.is_archived=0 AND f.id<>?").bind("movie_folder_name_override:",parentId,folderId).all();
    const displayName=value=>displayMovieFolderName(value);
    if(parentId==="YEAR_BEFORE_1960"){
     for(const year of ["1956","1957","1958","1959"]){
      const siblingId="YEAR_"+year;if(siblingId===folderId)continue;
      const savedName=await env.DB.prepare("SELECT value FROM settings WHERE key=?").bind("movie_folder_name_override:"+siblingId).first();
      siblings.results.push({id:siblingId,name:year,override_name:savedName?.value||null});
     }
    }
    const target=name.toLocaleLowerCase();
    const duplicate=(siblings.results||[]).some(row=>displayName(row.override_name||row.name).toLocaleLowerCase()===target);
    if(duplicate)return fail("Another folder with the same name exists in this folder.",409);
   }
   const key="movie_folder_name_override:"+folderId;
   try{
    await env.DB.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(key,name).run();
    const saved=await env.DB.prepare("SELECT value FROM settings WHERE key=?").bind(key).first();
    if(saved?.value!==name)return fail("Folder name save could not be verified.",500);
   }catch(e){console.error("Movie folder rename failed",String(e?.message||e));return fail("Folder name could not be saved.",409)}
   return json({ok:true,folder_id:folderId,name});
  }
  /* Moderator super power (2026-12-26): Owner-like access across
     categories and the movie library — every card's metadata and
     folder assignments, every category. Category DELETE stays
     Owner-only (settled rule); custom folder delete is
     Owner/Moderator/creator. */
  const canAccessVideo=async(videoId)=>!!(await env.DB.prepare("SELECT id FROM videos WHERE id=? AND (? IN ('owner','moderator') OR owner_id=?)").bind(videoId,user.role,user.id).first());
  const canAccessFolder=async(folderId)=>await env.DB.prepare("SELECT id,parent_id,name,description,kind,sort_order,is_system,owner_id,is_archived FROM movie_folders WHERE id=? AND is_archived=0 AND (is_system=1 OR owner_id=? OR ? IN ('owner','moderator'))").bind(folderId,user.id,user.role).first();
  const folderParent=async(folderId,parentId)=>{const f=await canAccessFolder(folderId);return !!f&&f.parent_id===parentId};
  const folderRelations={
   dubbed_language:"04_DUBBED_MOVIES",genre:"05_GENRES",country:"06_COUNTRIES",
   collection:"07_COLLECTIONS",subtitle_language:"09_SUBTITLES",
   artwork:"10_ARTWORK",metadata:"11_METADATA"
  };
  if(p.length===3&&p[2]==="folders"&&m==="GET"){
   const rows=await env.DB.prepare("SELECT f.id,f.parent_id,COALESCE((SELECT value FROM settings WHERE key='movie_folder_name_override:'||f.id),f.name) AS name,f.description,f.kind,f.sort_order,f.is_system,f.owner_id,f.is_archived,COUNT(DISTINCT a.video_id) AS movie_count FROM movie_folders f LEFT JOIN movie_folder_assignments a ON a.folder_id=f.id WHERE f.is_archived=0 AND (f.is_system=1 OR f.owner_id=? OR ? IN ('owner','moderator')) GROUP BY f.id ORDER BY f.parent_id,f.sort_order,name").bind(user.id,user.role).all();
   const byId=new Map((rows.results||[]).map(x=>[x.id,{...x,name:displayMovieFolderName(x.name),children:[]}]));
   const roots=[];
   for(const node of byId.values()){if(node.parent_id&&byId.has(node.parent_id))byId.get(node.parent_id).children.push(node);else if(!node.parent_id)roots.push(node);}
   return json({feature:"movie-library",version:"1.0.0",folders:roots,total:(rows.results||[]).length});
  }
  if(p.length===3&&p[2]==="folders"&&m==="POST"){
   const d=await readBody(req);if(!textOK(d?.name,100)||!textOK(d?.parent_id,120))return fail("Folder name and parent_id are required.",400);
   const parent=await canAccessFolder(d.parent_id);if(!parent)return fail("Parent folder not found or not accessible.",404);
   const id="custom_"+crypto.randomUUID(),now=Math.floor(Date.now()/1000);
   try{await env.DB.prepare("INSERT INTO movie_folders(id,parent_id,name,description,kind,sort_order,is_system,owner_id,is_archived,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,0,?,?)") .bind(id,parent.id,displayMovieFolderName(d.name),String(d.description||"").slice(0,500),"Custom",Number.isInteger(d.sort_order)?d.sort_order:now,0,user.id,now,now).run();}
   catch{return fail("A folder with this name already exists at this level.",409)}
   return json({ok:true,id},201);
  }
  if(p.length===4&&p[2]==="folders"&&m==="PATCH"){
   const d=await readBody(req),old=await env.DB.prepare("SELECT id FROM movie_folders WHERE id=? AND is_system=0 AND is_archived=0 AND (? IN ('owner','moderator') OR owner_id=?)").bind(p[3],user.role,user.id).first();
   if(!old)return fail("Custom folder not found.",404);
   if(d?.name!==undefined&&!textOK(d.name,100))return fail("Folder name must be 1–100 characters.",400);
   if(d?.description!==undefined&&(typeof d.description!=="string"||d.description.length>500))return fail("Folder description is too long.",400);
   if(d?.sort_order!==undefined&&(!Number.isInteger(d.sort_order)||d.sort_order<0||d.sort_order>2147483647))return fail("Folder sort_order must be a non-negative integer.",400);
   const now=Math.floor(Date.now()/1000);
   try{await env.DB.prepare("UPDATE movie_folders SET name=COALESCE(?,name),description=COALESCE(?,description),sort_order=COALESCE(?,sort_order),updated_at=? WHERE id=? AND (? IN ('owner','moderator') OR owner_id=?)").bind(d.name===undefined?null:displayMovieFolderName(d.name.trim()),d.description===undefined?null:d.description,d.sort_order===undefined?null:d.sort_order,now,p[3],user.role,user.id).run();}
   catch{return fail("Folder name conflicts with another folder.",409)}
   return json({ok:true});
  }
  if(p.length===4&&p[2]==="folders"&&m==="DELETE"){
   const old=await env.DB.prepare("SELECT id FROM movie_folders WHERE id=? AND is_system=0 AND is_archived=0 AND (? IN ('owner','moderator') OR owner_id=?)").bind(p[3],user.role,user.id).first();if(!old)return fail("Custom folder not found.",404);
   const [children,assignments]=await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS n FROM movie_folders WHERE parent_id=? AND is_archived=0").bind(p[3]).first(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM movie_folder_assignments WHERE folder_id=?").bind(p[3]).first()
   ]);
   if(Number(children.n)||Number(assignments.n))return fail("Folder has subfolders or movie assignments. Move them before deleting.",409);
   await env.DB.prepare("UPDATE movie_folders SET is_archived=1,updated_at=? WHERE id=? AND (? IN ('owner','moderator') OR owner_id=?)").bind(Math.floor(Date.now()/1000),p[3],user.role,user.id).run();
   return json({ok:true,archived:true});
  }
  if(p.length===3&&p[2]==="movies"&&m==="GET"){
   const limit=Math.min(100,Math.max(1,Number(u.searchParams.get("limit")||50))),offset=Math.max(0,Number(u.searchParams.get("offset")||0));
   const rows=await env.DB.prepare("SELECT v.id,v.title,v.category,v.thumbnail_url,v.description,v.featured,v.published,v.release_date,v.created_at,v.updated_at,dm.original_language_folder_id,dm.industry_folder_id,dm.production_country_folder_id,dm.release_year,dm.runtime_seconds FROM videos v LEFT JOIN movie_metadata dm ON dm.video_id=v.id WHERE (? IN ('owner','moderator') OR v.owner_id=?) ORDER BY v.created_at DESC LIMIT ? OFFSET ?").bind(user.role,user.id,limit,offset).all();
   const total=await env.DB.prepare("SELECT COUNT(*) AS n FROM videos WHERE (? IN ('owner','moderator') OR owner_id=?)").bind(user.role,user.id).first();
   return json({movies:rows.results||[],total:Number(total.n||0),limit,offset});
  }
  if(p.length===4&&p[2]==="movies"&&m==="GET"){
   const videoId=p[3];if(!await canAccessVideo(videoId))return fail("Movie not found or not accessible.",404);
   const [movie,assignments,audio,subtitles]=await Promise.all([
    env.DB.prepare("SELECT v.id,v.title,v.category,v.thumbnail_url,v.description,v.featured,v.published,v.release_date,v.created_at,v.updated_at,dm.original_language_folder_id,dm.industry_folder_id,dm.production_country_folder_id,dm.release_year,dm.runtime_seconds,dm.metadata_json FROM videos v LEFT JOIN movie_metadata dm ON dm.video_id=v.id WHERE v.id=?").bind(videoId).first(),
    env.DB.prepare("SELECT a.folder_id,a.relation_type,COALESCE((SELECT value FROM settings WHERE key='movie_folder_name_override:'||f.id),f.name) AS name,f.parent_id FROM movie_folder_assignments a JOIN movie_folders f ON f.id=a.folder_id WHERE a.video_id=? ORDER BY a.relation_type,name").bind(videoId).all(),
    env.DB.prepare("SELECT id,language_folder_id,track_type,label,asset_key,source_url,is_default,sort_order FROM movie_audio_tracks WHERE video_id=? ORDER BY track_type,sort_order").bind(videoId).all(),
    env.DB.prepare("SELECT id,language_folder_id,label,asset_key,source_url,is_default FROM movie_subtitles WHERE video_id=? ORDER BY language_folder_id").bind(videoId).all()
   ]);
   return json({movie,assignments:(assignments.results||[]).map(x=>({...x,name:displayMovieFolderName(x.name)})),audioTracks:audio.results||[],subtitles:subtitles.results||[]});
  }
  if(p.length===4&&p[2]==="movies"&&m==="PUT"){
   const videoId=p[3];if(!await canAccessVideo(videoId))return fail("Movie not found or not accessible.",404);
   const d=await readBody(req);if(!d||typeof d!=="object"||Array.isArray(d))return fail("Movie metadata object required.",400);
   const fields=["original_language_folder_id","industry_folder_id","production_country_folder_id"];
   for(const field of fields)if(d[field]!==undefined&&d[field]!==null&&typeof d[field]!=="string")return fail("Invalid "+field+".",400);
   if(d.original_language_folder_id&&!await folderParent(d.original_language_folder_id,"02_LANGUAGE"))return fail("Original language must be a folder under 02_LANGUAGE.",400);
   if(d.industry_folder_id&&!await folderParent(d.industry_folder_id,"03_FILM_INDUSTRY"))return fail("Film industry must be a folder under 03_FILM_INDUSTRY.",400);
   if(d.production_country_folder_id&&!await folderParent(d.production_country_folder_id,"06_COUNTRIES"))return fail("Production country must be a folder under 06_COUNTRIES.",400);
   if(d.release_year!==undefined&&d.release_year!==null&&(!Number.isInteger(d.release_year)||d.release_year<1888||d.release_year>2100))return fail("Release year must be between 1888 and 2100.",400);
   if(d.runtime_seconds!==undefined&&d.runtime_seconds!==null&&(!Number.isInteger(d.runtime_seconds)||d.runtime_seconds<1||d.runtime_seconds>100000))return fail("Runtime is outside the accepted range.",400);
   const metadata=d.metadata===undefined?{}:d.metadata;if(!metadata||typeof metadata!=="object"||Array.isArray(metadata)||Object.keys(metadata).length>50||JSON.stringify(metadata).length>8000)return fail("Metadata must be a small JSON object.",400);
   const now=Math.floor(Date.now()/1000);
   await env.DB.prepare("INSERT INTO movie_metadata(video_id,original_language_folder_id,industry_folder_id,production_country_folder_id,release_year,runtime_seconds,metadata_json,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(video_id) DO UPDATE SET original_language_folder_id=excluded.original_language_folder_id,industry_folder_id=excluded.industry_folder_id,production_country_folder_id=excluded.production_country_folder_id,release_year=excluded.release_year,runtime_seconds=excluded.runtime_seconds,metadata_json=excluded.metadata_json,updated_at=excluded.updated_at").bind(videoId,d.original_language_folder_id??null,d.industry_folder_id??null,d.production_country_folder_id??null,d.release_year??null,d.runtime_seconds??null,JSON.stringify(metadata),now,now).run();
   return json({ok:true,video_id:videoId});
  }
  if(p.length===5&&p[2]==="movies"&&p[4]==="folders"&&m==="PUT"){
   const videoId=p[3];if(!await canAccessVideo(videoId))return fail("Movie not found or not accessible.",404);
   const d=await readBody(req),items=d?.assignments;if(!Array.isArray(items)||items.length>100)return fail("Assignments must be an array of at most 100 items.",400);
   const seen=new Set(),stmts=[],allowed=Object.keys(folderRelations),now=Math.floor(Date.now()/1000);
   for(const item of items){
    if(!item||!allowed.includes(item.relation_type)||typeof item.folder_id!=="string"||seen.has(item.relation_type+":"+item.folder_id))return fail("Invalid or duplicate folder assignment.",400);
    seen.add(item.relation_type+":"+item.folder_id);
    if(!await folderParent(item.folder_id,folderRelations[item.relation_type]))return fail("Folder does not match relation type: "+item.relation_type,400);
    stmts.push(env.DB.prepare("INSERT INTO movie_folder_assignments(video_id,folder_id,relation_type,created_by,created_at) VALUES(?,?,?,?,?)").bind(videoId,item.folder_id,item.relation_type,user.id,now));
   }
   await env.DB.batch([
    env.DB.prepare("DELETE FROM movie_folder_assignments WHERE video_id=?").bind(videoId),
    ...stmts
   ]);
   return json({ok:true,assignment_count:items.length});
  }
  if(p.length===5&&p[2]==="movies"&&p[4]==="audio"&&m==="POST"){
   const videoId=p[3];if(!await canAccessVideo(videoId))return fail("Movie not found or not accessible.",404);
   const d=await readBody(req);if(!d||!["original","dubbed"].includes(d.track_type)||!textOK(d.language_folder_id,120)||!await folderParent(d.language_folder_id,"02_LANGUAGE"))return fail("Valid audio type and language folder are required.",400);
   const sourceUrl=typeof d.source_url==="string"?d.source_url.trim():"";
   if(!sourceUrl)return fail("Provide an HTTPS audio source URL. Media files are not uploaded to this website.",400);
   try{const parsed=new URL(sourceUrl);if(parsed.protocol!=="https:"||parsed.username||parsed.password||sourceUrl.length>2000)return fail("Audio source must be a valid HTTPS URL.",400)}catch{return fail("Audio source URL is invalid.",400)}
   const id=crypto.randomUUID(),now=Math.floor(Date.now()/1000),label=String(d.label||"").trim().slice(0,100),isDefault=d.is_default===true?1:0;
   const stmts=[];if(isDefault)stmts.push(env.DB.prepare("UPDATE movie_audio_tracks SET is_default=0 WHERE video_id=? AND track_type=?").bind(videoId,d.track_type));
   stmts.push(env.DB.prepare("INSERT INTO movie_audio_tracks(id,video_id,language_folder_id,track_type,label,asset_key,source_url,is_default,sort_order,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(id,videoId,d.language_folder_id,d.track_type,label,null,sourceUrl,isDefault,Number.isInteger(d.sort_order)?d.sort_order:now,now,now));
   await env.DB.batch(stmts);return json({ok:true,id},201);
  }
  if(p.length===6&&p[2]==="movies"&&p[4]==="audio"&&m==="DELETE"){
   const videoId=p[3];if(!await canAccessVideo(videoId))return fail("Movie not found or not accessible.",404);
   const result=await env.DB.prepare("DELETE FROM movie_audio_tracks WHERE id=? AND video_id=?").bind(p[5],videoId).run();
   return result.meta.changes?json({ok:true}):fail("Audio track not found.",404);
  }
  if(p.length===5&&p[2]==="movies"&&p[4]==="subtitles"&&m==="POST"){
   const videoId=p[3];if(!await canAccessVideo(videoId))return fail("Movie not found or not accessible.",404);
   const d=await readBody(req);if(!d||!textOK(d.language_folder_id,120)||!await folderParent(d.language_folder_id,"09_SUBTITLES"))return fail("Valid subtitle language folder is required.",400);
   const sourceUrl=typeof d.source_url==="string"?d.source_url.trim():"";
   if(!sourceUrl)return fail("Provide an HTTPS subtitle source URL. Subtitle files are not uploaded to this website.",400);
   try{const parsed=new URL(sourceUrl);if(parsed.protocol!=="https:"||parsed.username||parsed.password||sourceUrl.length>2000)return fail("Subtitle source must be a valid HTTPS URL.",400)}catch{return fail("Subtitle source URL is invalid.",400)}
   const id=crypto.randomUUID(),now=Math.floor(Date.now()/1000),label=String(d.label||"").trim().slice(0,100),isDefault=d.is_default===true?1:0;
   const stmts=[];if(isDefault)stmts.push(env.DB.prepare("UPDATE movie_subtitles SET is_default=0 WHERE video_id=?").bind(videoId));
   stmts.push(env.DB.prepare("INSERT INTO movie_subtitles(id,video_id,language_folder_id,label,asset_key,source_url,is_default,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(id,videoId,d.language_folder_id,label,null,sourceUrl,isDefault,now,now));
   await env.DB.batch(stmts);return json({ok:true,id},201);
  }
  if(p.length===6&&p[2]==="movies"&&p[4]==="subtitles"&&m==="DELETE"){
  const videoId=p[3];if(!await canAccessVideo(videoId))return fail("Movie not found or not accessible.",404);
  const result=await env.DB.prepare("DELETE FROM movie_subtitles WHERE id=? AND video_id=?").bind(p[5],videoId).run();
  return result.meta.changes?json({ok:true}):fail("Subtitle not found.",404);
 }
 return fail("Movie library route not found.",404);
}

 // Owner-only website builder APIs.
 if(p[0]==="builder"){
  if(!user||user.role!=="owner")return fail("Only the Owner can use the Website Builder.",403);
  if(p.length===2&&p[1]==="style"&&m==="PUT"){
   const d=await readBody(req),cfg=d?.config;
   if(!cfg||typeof cfg!=="object"||Array.isArray(cfg)||Object.keys(cfg).length>100)return fail("Style configuration is invalid or exceeds the 100-element limit.",400);
   for(const item of Object.values(cfg)){
    if(!builderStyleOK(item))return fail("One or more style values are invalid.",400);
   }
   const encoded=JSON.stringify(cfg);
   if(new TextEncoder().encode(encoded).length>25000)return fail("Style configuration exceeds the 25 KB limit.",413);
   await env.DB.prepare("INSERT INTO settings(key,value) VALUES('visual_editor_config',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(encoded).run();
   const row=await env.DB.prepare("SELECT value FROM settings WHERE key='visual_editor_config'").first();
   if(row?.value!==encoded)return fail("D1 read-back verification failed.",500);
   return json({ok:true,saved:true,bytes:new TextEncoder().encode(encoded).length,config:JSON.parse(row.value)});
  }

  if(p.length===2&&p[1]==="state"&&m==="GET"){
   const row=await env.DB.prepare("SELECT draft_json,revision,updated_at,published_at FROM site_builder_documents WHERE id='primary'").first();
   return json({document:row?JSON.parse(row.draft_json):BUILDER_DEFAULT,revision:Number(row?.revision||0),updatedAt:row?.updated_at||null,publishedAt:row?.published_at||null,publishEnabled:false});
  }
  if(p.length===2&&p[1]==="draft"&&m==="PUT"){
   const d=await readBuilderBody(req);if(!d||!Number.isInteger(d.baseRevision)||d.baseRevision<0||!validateBuilderDocument(d.document))return fail("Draft document or revision is invalid.",400);
   const encoded=JSON.stringify(d.document),now=Math.floor(Date.now()/1000);
   if(new TextEncoder().encode(encoded).length>200000)return fail("Draft exceeds the 200 KB limit.",413);
   const current=await env.DB.prepare("SELECT revision FROM site_builder_documents WHERE id='primary'").first();
   if(!current){
    if(d.baseRevision!==0)return fail("The draft was changed elsewhere. Reload and try again.",409);
    try{await env.DB.batch([
     env.DB.prepare("INSERT INTO site_builder_documents(id,draft_json,published_json,revision,updated_at,published_at) VALUES('primary',?,NULL,1,?,NULL)").bind(encoded,now),
     env.DB.prepare("INSERT INTO site_builder_revisions(document_id,revision,snapshot_json,created_at,actor_id,summary) VALUES('primary',1,?,?,?,'Initial draft save')").bind(encoded,now,user.id)
    ])}catch{return fail("Draft could not be created; load again and retry.",409)}
    return json({ok:true,revision:1,updatedAt:now});
   }
   if(Number(current.revision)!==d.baseRevision)return fail("The draft was changed elsewhere. Reload and try again.",409);
   const result=await env.DB.batch([
    env.DB.prepare("UPDATE site_builder_documents SET draft_json=?,revision=revision+1,updated_at=? WHERE id='primary' AND revision=?").bind(encoded,now,d.baseRevision),
    env.DB.prepare("INSERT INTO site_builder_revisions(document_id,revision,snapshot_json,created_at,actor_id,summary) SELECT 'primary',revision,draft_json,?,?, 'Draft auto-save' FROM site_builder_documents WHERE id='primary' AND revision=? AND changes()=1").bind(now,user.id,d.baseRevision+1),
    env.DB.prepare("DELETE FROM site_builder_revisions WHERE document_id='primary' AND created_at<?").bind(now-2592000)
   ]);
   if(!result?.[0]?.meta?.changes)return fail("Draft conflict. Reload the latest version.",409);
   return json({ok:true,revision:d.baseRevision+1,updatedAt:now});
  }
  if(p.length===2&&p[1]==="history"&&m==="GET"){
   const rows=await env.DB.prepare("SELECT revision,created_at,summary FROM site_builder_revisions WHERE document_id='primary' AND created_at>=? ORDER BY revision DESC LIMIT 500").bind(Math.floor(Date.now()/1000)-2592000).all();
   return json({revisions:rows.results||[],retentionDays:30});
  }
  return fail("Builder API route not found.",404);
 }
 if(p[0]==="admin"&&p[1]==="active-users"&&m==="GET"){
  if(!["owner","admin","moderator"].includes(user.role))return fail("Only the Owner and Admins can view the active users list.",403);
  const now=Math.floor(Date.now()/1000);await env.DB.prepare("DELETE FROM visitor_presence WHERE last_seen<?").bind(now-45).run();
  const rows=await env.DB.prepare("SELECT u.id,u.username,u.email,u.role,up.full_name,up.avatar_key,up.updated_at AS profile_updated_at,p.guest_label,p.last_seen FROM visitor_presence p LEFT JOIN users u ON u.id=p.user_id LEFT JOIN user_profiles up ON up.user_id=u.id WHERE p.last_seen>=? AND NOT EXISTS (SELECT 1 FROM conversation_flags bf WHERE bf.blocked=1 AND ((bf.user_id=p.user_id AND bf.peer_id=?) OR (bf.user_id=? AND bf.peer_id=p.user_id))) ORDER BY CASE WHEN u.role IN ('owner','admin') THEN 0 WHEN u.id IS NOT NULL THEN 1 ELSE 2 END,p.last_seen DESC").bind(now-30,user.id,user.id).all();
  const result={admins:[],members:[],guests:[]};for(const row of rows.results||[]){const displayName=String(row.full_name||"").trim()||row.username||row.email,avatar_url=row.avatar_key?"/api/admin/users/"+encodeURIComponent(row.id)+"/avatar?v="+Number(row.profile_updated_at||0):null;if(row.role==="owner"||row.role==="admin"||row.role==="moderator")result.admins.push({id:row.id,name:displayName,email:row.email,role:row.role,avatar_url,last_seen:Number(row.last_seen)});else if(row.id)result.members.push({id:row.id,name:displayName,email:row.email,role:"user",avatar_url,last_seen:Number(row.last_seen)});else result.guests.push({name:row.guest_label||"Guest",role:"guest",last_seen:Number(row.last_seen)});}
  /* Email rule: staff emails visible to Owner + Moderator, member
     emails Owner only, Admin sees no emails. */
  if(user.role!=="owner"){for(const x of result.members)delete x.email;for(const x of result.guests)delete x.email;if(user.role!=="moderator")for(const x of result.admins)delete x.email;}
  return json({updated_at:now,active_window_seconds:90,total:result.admins.length+result.members.length+result.guests.length,...result});
 }
 if(p[0]==="admin"&&p[1]==="presence"&&m==="POST"){const now=Math.floor(Date.now()/1000);await env.DB.prepare("INSERT INTO admin_presence(user_id,last_seen) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET last_seen=excluded.last_seen").bind(user.id,now).run();await env.DB.prepare("DELETE FROM admin_presence WHERE last_seen<?").bind(now-45).run();return json({ok:true})}
 if(p[0]==="admin"&&p[1]==="analytics"&&m==="GET"){const now=Math.floor(Date.now()/1000);await env.DB.prepare("DELETE FROM admin_presence WHERE last_seen<?").bind(now-45).run();const [online,admins,posts,tabs]=await Promise.all([env.DB.prepare("SELECT COUNT(*) AS n FROM admin_presence p JOIN users u ON u.id=p.user_id WHERE u.role IN ('owner','admin','moderator') AND p.last_seen>=?").bind(now-30).first(),env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role IN ('owner','admin','moderator')").first(),env.DB.prepare("SELECT u.id,u.email,u.role,u.created_at,COUNT(v.id) AS post_count FROM users u LEFT JOIN videos v ON v.owner_id=u.id WHERE u.role IN ('owner','admin','moderator') GROUP BY u.id ORDER BY post_count DESC,u.created_at ASC").all(),env.DB.prepare("SELECT tab,COUNT(*) AS view_count FROM analytics_events GROUP BY tab ORDER BY view_count DESC").all()]);const labels={home:"Home page",browse:"Videos",references:"References",articles:"Articles",books:"Books",admin:"Admin",overview:"Overview",videos:"Admin Videos",categories:"Categories",site:"Website Settings",admins:"Users & Admins"};const tabRows=(tabs.results||[]).map(x=>({label:labels[x.tab]||x.tab,view_count:Number(x.view_count)}));return json({online_count:Number(online.n),admin_count:Number(admins.n),total_posts:(posts.results||[]).reduce((n,x)=>n+Number(x.post_count),0),total_tab_views:tabRows.reduce((n,x)=>n+x.view_count,0),admins:(posts.results||[]).map(x=>({email:["owner","moderator"].includes(user.role)?x.email:undefined,role:x.role,created_at:x.created_at,post_count:Number(x.post_count)})),tabs:tabRows})}

 if(p[0]==="admin"&&p[1]==="videos"&&p.length===2&&m==="GET"){
   /* Pending cards + their download links: Owner/Moderator see all pending;
      an Admin sees only their OWN uploads (incl. own pending). The old
      "OR pending" clause handed every admin every pending card and link. */
   await ensureTrailerColumn(env).catch(()=>{});
   const r=await env.DB.prepare("SELECT id,title,category,category_slug,thumbnail_url,description,featured,published,release_date,rating,owner_id,created_at,updated_at,approval_status,actor_name,actor_photo,storyline,runtime,cast_json,trailer_url,sort_order FROM videos WHERE (?='owner' OR ?='moderator' OR owner_id=?) ORDER BY created_at DESC").bind(user.role,user.role,user.id).all();const rows=r.results||[];
   if(rows.length){try{const byId=await videoLinksById(env,rows.map(x=>x.id));for(const v of rows)v.video_links=byId[v.id]||[];}catch(e){console.warn("video_links lookup failed",String(e?.message||e));}}
   return json(rows)}
 if(p[0]==="admin"&&p[1]==="videos"&&p.length===2&&m==="POST"){
  const d=await readBody(req);
  const parsedLinks=parseLinkInput(d);if(parsedLinks.error)return fail(parsedLinks.error,400);
  const links=parsedLinks.links;
  if(!textOK(d?.title,120)||!textOK(d?.category,50)||!links.length)return fail("Title, category and at least one video link are required.",400);
  const rd=releaseDateValue(d?.release_date);if(d?.release_date!=null&&d?.release_date!==""&&rd===null)return fail("Enter a valid release date (YYYY-MM-DD)।");
  const actorName=textOK(d?.actor_name,100)?String(d.actor_name).trim():"";
  const actorPhoto=(typeof d?.actor_photo==="string"&&/^https?:\/\//i.test(d.actor_photo.trim()))?d.actor_photo.trim().slice(0,1000):"";
  const storyline=typeof d?.storyline==="string"?d.storyline.trim().slice(0,2000):"";
  const runtime=typeof d?.runtime==="string"?d.runtime.trim().slice(0,30):(Number.isFinite(Number(d?.runtime))&&Number(d.runtime)>0?String(Math.floor(Number(d.runtime))):"");
  const castList=(Array.isArray(d?.cast)?d.cast:[]).filter(c=>c&&typeof c.name==="string"&&c.name.trim()).slice(0,8).map(c=>({name:c.name.trim().slice(0,100),character:typeof c.character==="string"?c.character.trim().slice(0,100):"",photo:(typeof c.photo==="string"&&/^https?:\/\//i.test(c.photo.trim()))?c.photo.trim().slice(0,1000):""}));
  const castJson=castList.length?JSON.stringify(castList):"";
  const trailerUrl=trailerUrlValue(d?.trailer_url);
  if(trailerUrl===null)return fail("Trailer link must be a valid YouTube URL (watch, youtu.be, Shorts or embed).",400);
  const slugify=v=>String(v||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,50).replace(/-+$/,"");
  const catName=(textOK(d?.category_name,50)?d.category_name.trim():d.category.trim());
  const catSlug=slugify(d?.category_slug||catName);
  if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(catSlug))return fail("Category name is not valid.",400);
  /* Brand-new category (2026-12-26, same rule as edits): lookup
     only here. The row is created after validation passes AND the
     card goes live — immediately for Owner/Moderator, on approve
     for an Admin pending upload (moderation/telegram verdict), and
     never for a failed or rejected upload, so an unapproved empty
     category never becomes public. Until then the name/slug ride
     on the video row itself. */
  const cat=await env.DB.prepare("SELECT id,name,slug FROM categories WHERE slug=? OR lower(name)=lower(?)").bind(catSlug,catName).first();
  let finalCatName=cat?.name||catName;let finalCatSlug=cat?.slug||catSlug;
  const isPending=user.role==="admin";
  const approval=isPending?"pending":"approved";
  const published=isPending?0:(d.published===false?0:1);
  /* Duplicate guard: the same download link may not be uploaded
     twice (also catches double-submit). Names the existing card. */
  if(links.length){
   const seen=new Set();
   for(const l of links){if(seen.has(l.url))return fail("The same download link was submitted twice ("+l.quality+").",409);seen.add(l.url);}
   const dupes=await inQuery(env,links.map(l=>l.url),ph=>"SELECT l.quality,l.url,v.title FROM video_links l JOIN videos v ON v.id=l.video_id WHERE l.url IN ("+ph+") LIMIT 1");
   if(dupes.length)return fail("This download link already exists on \""+String(dupes[0].title||"another card").slice(0,80)+"\" ("+dupes[0].quality+"). Upload cancelled to avoid a duplicate card.",409);
  }
  const vid=crypto.randomUUID(),now=Date.now();
  /* Featured is an Owner/Moderator decision: an Admin's submitted
     featured flag is ignored, never self-promoted. */
  const featuredVal=(["owner","moderator"].includes(user.role)&&d.featured)?1:0;
  /* Atomic: video row + every download link in ONE D1 batch, so a
     mid-upload failure can never leave a half card behind. */
  await ensureEditTables(env);
  const videoStmt=env.DB.prepare("INSERT INTO videos(id,title,category,category_slug,thumbnail_url,description,featured,published,release_date,rating,owner_id,created_at,updated_at,approval_status,actor_name,actor_photo,storyline,runtime,cast_json,trailer_url) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(vid,d.title.trim(),finalCatName,finalCatSlug,String(d.thumbnail_url||"").slice(0,1000),String(d.description||"").slice(0,1000),featuredVal,published,rd,ratingValue(d?.rating),user.id,now,now,approval,actorName,actorPhoto,storyline,runtime,castJson,trailerUrl);
  try{await env.DB.batch([videoStmt,...linkInsertStmts(env,vid,links,now,true)]);}
  catch(e){
   if(/size|no such column/i.test(String(e?.message||e))&&!/storyline|runtime|cast_json/i.test(String(e?.message||e))){
    await env.DB.batch([videoStmt,...linkInsertStmts(env,vid,links,now,false)]);
   }else if(/storyline|runtime|cast_json|no such column/i.test(String(e?.message||e))){
    const legacyStmt=env.DB.prepare("INSERT INTO videos(id,title,category,category_slug,thumbnail_url,description,featured,published,release_date,rating,owner_id,created_at,updated_at,approval_status,actor_name,actor_photo,trailer_url) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(vid,d.title.trim(),finalCatName,finalCatSlug,String(d.thumbnail_url||"").slice(0,1000),String(d.description||"").slice(0,1000),featuredVal,published,rd,ratingValue(d?.rating),user.id,now,now,approval,actorName,actorPhoto,trailerUrl);
    try{await env.DB.batch([legacyStmt,...linkInsertStmts(env,vid,links,now,true)]);}
    catch(e2){if(!/size|no such column/i.test(String(e2?.message||e2)))throw e2;
     await env.DB.batch([legacyStmt,...linkInsertStmts(env,vid,links,now,false)]);}
   }else throw e;
  }
  if(!cat&&!isPending){const made=await ensureCategory(env,finalCatName,finalCatSlug,user.id).catch(()=>null);
   if(made&&(made.name!==finalCatName||made.slug!==finalCatSlug)){finalCatName=made.name;finalCatSlug=made.slug;await env.DB.prepare("UPDATE videos SET category=?,category_slug=? WHERE id=?").bind(finalCatName,finalCatSlug,vid).run().catch(()=>{});}}
  try{const ts=Math.floor(now/1000);await env.DB.prepare("INSERT OR IGNORE INTO movie_metadata(video_id,created_at,updated_at) VALUES(?,?,?)").bind(vid,ts,ts).run();if(rd)await env.DB.prepare("UPDATE movie_metadata SET release_year=?,updated_at=? WHERE video_id=?").bind(Number(rd.slice(0,4)),ts,vid).run();}catch(e){console.warn("Movie library migration is not applied; movie metadata row will be created on first Movie library edit.");}
  if(isPending){const mods=(await env.DB.prepare("SELECT id FROM users WHERE role IN ('owner','moderator')").all()).results||[];await notify(env,mods.map(x=>x.id),"pending_upload",vid,d.title.trim(),"New upload awaiting approval",user.id);}
  /* 8A: a direct Owner/Moderator publish is live now, so followers
     hear about it now; a pending Admin upload waits for approval. */
  else if(published===1)await notifyFollowersOfUpload(env,{ownerId:user.id,videoId:vid,title:d.title.trim()});
  bumpPublicLists();return json({ok:true,id:vid,approval_status:approval,trailer_url:trailerUrl,category:{slug:finalCatSlug,name:finalCatName}},201)}
 if(p[0]==="admin"&&p[1]==="videos"&&p.length===4&&p[3]==="edit-data"&&m==="GET"){
  /* Prefill for the upload page in edit mode: every field plus raw
     links/sizes. If a pending edit exists, its version is what the
     editor sees (re-editing updates that same pending version). */
  await ensureEditTables(env).catch(()=>{});
  const v=await env.DB.prepare("SELECT id,title,category,category_slug,thumbnail_url,description,featured,published,release_date,rating,actor_name,actor_photo,storyline,runtime,cast_json,trailer_url,approval_status,owner_id FROM videos WHERE id=? AND (?='owner' OR ?='moderator' OR owner_id=?)").bind(p[2],user.role,user.role,user.id).first();
  if(!v)return fail("Video not found or it is not yours.",404);
  const byId=await videoLinksById(env,[v.id]).catch(()=>({}));
  let links=(byId[v.id]||[]).map(l=>({quality:l.quality,url:l.url,size:l.size||""}));
  let pendingEdit=false;
  const pe=await env.DB.prepare("SELECT payload_json,changes_json FROM pending_edits WHERE video_id=?").bind(v.id).first().catch(()=>null);
  if(pe){
   const pay=safeJSON(pe.payload_json,null);
   if(pay){pendingEdit=true;Object.assign(v,{title:pay.title,category:pay.category,category_slug:pay.category_slug,thumbnail_url:pay.thumbnail_url,description:pay.description,featured:pay.featured,release_date:pay.release_date,rating:pay.rating,actor_name:pay.actor_name,actor_photo:pay.actor_photo,storyline:pay.storyline,runtime:pay.runtime,cast_json:pay.cast_json,trailer_url:pay.trailer_url??v.trailer_url??""});links=pay.links||links;}
  }
  let cast=[];try{cast=v.cast_json?JSON.parse(v.cast_json):[]}catch{cast=[]}
  delete v.cast_json;delete v.owner_id;
  return json({...v,cast,video_links:links,pending_edit:pendingEdit});
 }
 if(p[0]==="admin"&&p[1]==="videos"&&p.length===3&&m==="PUT"){
  const d=await readBody(req);
  if(!textOK(d?.title,120)||!textOK(d?.category,50))return fail("Title and category are required.");
  const hasRd=d&&Object.prototype.hasOwnProperty.call(d,"release_date"),rd=hasRd?releaseDateValue(d.release_date):null;
  if(hasRd&&d.release_date!=null&&d.release_date!==""&&rd===null)return fail("Enter a valid release date (YYYY-MM-DD).");
  /* Existing category: canonical name/slug, need not be owned by the
     editor. Brand-new category: kept in the edit payload only; the
     row is created when the edit goes live (direct Owner/Moderator
     edit now, Admin pending edit on approval), so an unapproved
     category never shows in the public list. */
  const cat=await env.DB.prepare("SELECT id,name,slug FROM categories WHERE lower(name)=lower(?)").bind(d.category.trim()).first();
  const catSlug=cat?.slug||slugifyCategoryName(d.category);
  if(!cat&&!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(catSlug))return fail("Category name is not valid.",400);
  await ensureEditTables(env).catch(()=>{});
  const existing=await env.DB.prepare("SELECT id,title,category,category_slug,thumbnail_url,description,featured,published,release_date,rating,actor_name,actor_photo,storyline,runtime,cast_json,trailer_url,approval_status,owner_id FROM videos WHERE id=? AND (?='owner' OR ?='moderator' OR owner_id=?)").bind(p[2],user.role,user.role,user.id).first();
  if(!existing)return fail("Video not found.",404);
  const wasStatus=existing.approval_status||"approved",isAdminEdit=user.role==="admin";
  /* Links: sent by the upload page in edit mode. Absent = keep the
     current links (legacy callers); present must have >=1 valid. */
  const byId=await videoLinksById(env,[p[2]]).catch(()=>({}));
  const oldLinks=(byId[p[2]]||[]).map(l=>({quality:l.quality,url:l.url,size:l.size||""}));
  let links=oldLinks;
  if(d&&Object.prototype.hasOwnProperty.call(d,"video_links")){
   const parsed=parseLinkInput(d);if(parsed.error)return fail(parsed.error,400);
   if(!parsed.links.length)return fail("At least one video link is required.",400);
   links=parsed.links;
   /* Duplicate guard, excluding this card's own links. */
   const seen=new Set();
   for(const l of links){if(seen.has(l.url))return fail("The same download link was submitted twice ("+l.quality+").",409);seen.add(l.url);}
   const dupes=await inQuery(env,links.map(l=>l.url),ph=>"SELECT l.quality,l.url,v.title FROM video_links l JOIN videos v ON v.id=l.video_id WHERE l.url IN ("+ph+") AND l.video_id<>? LIMIT 1",[p[2]]);
   if(dupes.length)return fail("This download link already exists on \""+String(dupes[0].title||"another card").slice(0,80)+"\" ("+dupes[0].quality+"). Update cancelled to avoid a duplicate card.",409);
  }
  const castList=(Array.isArray(d?.cast)?d.cast:[]).filter(c=>c&&typeof c.name==="string"&&c.name.trim()).slice(0,8).map(c=>({name:c.name.trim().slice(0,100),character:typeof c.character==="string"?c.character.trim().slice(0,100):"",photo:(typeof c.photo==="string"&&/^https?:\/\//i.test(c.photo.trim()))?c.photo.trim().slice(0,1000):""}));
  const pay={
   title:d.title.trim(),category:cat?.name||d.category.trim(),category_slug:catSlug,
   thumbnail_url:String(d.thumbnail_url??existing.thumbnail_url??"").slice(0,1000),
   description:String(d.description??existing.description??"").slice(0,1000),
   /* Admin edit cannot change featured (Owner/Moderator only);
      the current value carries into any pending version. */
   featured:isAdminEdit?!!existing.featured:(d.featured===undefined?!!existing.featured:!!d.featured),
   release_date:hasRd?rd:(existing.release_date||null),
   rating:d&&Object.prototype.hasOwnProperty.call(d,"rating")?ratingValue(d.rating):existing.rating,
   actor_name:textOK(d?.actor_name,100)?String(d.actor_name).trim():(existing.actor_name||""),
   actor_photo:d&&Object.prototype.hasOwnProperty.call(d,"actor_photo")?((typeof d.actor_photo==="string"&&/^https?:\/\//i.test(d.actor_photo.trim()))?d.actor_photo.trim().slice(0,1000):""):(existing.actor_photo||""),
   storyline:d&&Object.prototype.hasOwnProperty.call(d,"storyline")?(typeof d.storyline==="string"?d.storyline.trim().slice(0,2000):""):(existing.storyline||""),
   runtime:d&&Object.prototype.hasOwnProperty.call(d,"runtime")?(typeof d.runtime==="string"?d.runtime.trim().slice(0,30):""):(existing.runtime||""),
   cast_json:d&&Object.prototype.hasOwnProperty.call(d,"cast")?(castList.length?JSON.stringify(castList):""):(existing.cast_json||""),
   trailer_url:d&&Object.prototype.hasOwnProperty.call(d,"trailer_url")?trailerUrlValue(d.trailer_url):(existing.trailer_url||""),
   links
  };
  if(pay.trailer_url===null)return fail("Trailer link must be a valid YouTube URL (watch, youtu.be, Shorts or embed).",400);
  const changes=editChanges(existing,oldLinks,pay);
  if(isAdminEdit&&wasStatus==="approved"&&existing.published===1){
   /* Live card: old version stays live, new version waits in
      pending_edits. Re-editing replaces the same pending row and
      refreshes the approval notification with the latest changes. */
   if(!changes.length){
   /* Revert to the live values: any pending edit is withdrawn. */
   await env.DB.prepare("DELETE FROM pending_edits WHERE video_id=?").bind(p[2]).run().catch(()=>{});
   await env.DB.prepare("DELETE FROM notifications WHERE video_id=? AND type='pending_edit' AND read_at IS NULL").bind(p[2]).run().catch(()=>{});
   return json({ok:true,pending_edit:false,unchanged:true,approval_status:wasStatus,published:1});
  }
   const now=Date.now();
   await env.DB.prepare("INSERT INTO pending_edits(video_id,editor_id,payload_json,changes_json,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(video_id) DO UPDATE SET editor_id=excluded.editor_id,payload_json=excluded.payload_json,changes_json=excluded.changes_json,updated_at=excluded.updated_at")
    .bind(p[2],user.id,JSON.stringify(pay),JSON.stringify(changes),now,now).run();
   await env.DB.prepare("DELETE FROM notifications WHERE video_id=? AND type='pending_edit' AND read_at IS NULL").bind(p[2]).run().catch(()=>{});
   const mods=(await env.DB.prepare("SELECT id FROM users WHERE role IN ('owner','moderator')").all()).results||[];
   await notify(env,mods.map(x=>x.id),"pending_edit",p[2],pay.title,"Edited upload awaiting approval: "+changes.join(", ")+"\n"+changes.map(c=>"• "+c).join("\n"),user.id);
   return json({ok:true,pending_edit:true,changes,trailer_url:pay.trailer_url,approval_status:wasStatus,published:1});
  }
  /* Owner/Moderator edit applies at once; Admin edit of a pending or
     rejected card applies and (re-)pends it as before. */
  const nextStatus=isAdminEdit?"pending":wasStatus;
  const nextPublished=isAdminEdit?0:(nextStatus==="approved"?(d.published===false?0:1):0);
  await applyEditPayload(env,p[2],pay,["published=?","approval_status=?"],[nextPublished,nextStatus],isAdminEdit?undefined:user.id);
  /* A direct edit supersedes any pending edit: clear it and its
     approval notification so a stale version can never be approved
     over this one later. */
  await env.DB.prepare("DELETE FROM pending_edits WHERE video_id=?").bind(p[2]).run().catch(()=>{});
  await env.DB.prepare("DELETE FROM notifications WHERE video_id=? AND type='pending_edit' AND read_at IS NULL").bind(p[2]).run().catch(()=>{});
  if(isAdminEdit&&wasStatus!=="pending"){const mods=(await env.DB.prepare("SELECT id FROM users WHERE role IN ('owner','moderator')").all()).results||[];await notify(env,mods.map(x=>x.id),"pending_upload",p[2],pay.title,"Edited upload awaiting approval",user.id);}
  /* 8A: an approved draft going live for the first time notifies
     followers (the helper dedupes the same card, so publish
     toggling cannot spam). */
  if(existing.published!==1&&nextPublished===1&&nextStatus==="approved")await notifyFollowersOfUpload(env,{ownerId:existing.owner_id,videoId:p[2],title:pay.title});
  bumpPublicLists();return json({ok:true,approval_status:nextStatus,published:nextPublished,trailer_url:pay.trailer_url,changes});
 }
 // Backfill (2026-12-14): owner-only. Fills storyline/runtime/cast_json
 // (and actor_name/actor_photo) from TMDB for an existing video, only where
 // empty. Optional JSON body: {force:true} overwrites, {title,year} override
 // the search when the stored final title is ambiguous.
 if(p[0]==="admin"&&p[1]==="videos"&&p.length===4&&p[3]==="backfill"&&m==="POST"){
  if(user.role!=="owner")return fail("Only the Owner can run backfill.",403);
  const d=await readBody(req).catch(()=>({}));
  let v;try{v=await env.DB.prepare("SELECT id,title,release_date,actor_name,actor_photo,storyline,runtime,cast_json FROM videos WHERE id=?").bind(p[2]).first();}
  catch(e){if(/storyline|runtime|cast_json|no such column/i.test(String(e?.message||e)))return fail("Migration 0024 (storyline/runtime/cast) has not been applied yet.",409);throw e;}
  if(!v)return fail("Video not found.",404);
  const force=d?.force===true;
  const hasCast=(()=>{try{const c=JSON.parse(v.cast_json||"[]");return Array.isArray(c)&&c.length>0;}catch{return false;}})();
  const missing={storyline:!String(v.storyline||"").trim(),runtime:!String(v.runtime||"").trim(),cast:!hasCast,actor_name:!String(v.actor_name||"").trim(),actor_photo:!String(v.actor_photo||"").trim()};
  if(!force&&!Object.values(missing).some(Boolean))return json({ok:true,id:v.id,filled:[],alreadyComplete:true});
  let key=env.TMDB_API_KEY||"";if(!key){try{const row=await env.DB.prepare("SELECT value FROM settings WHERE key='tmdb_api_key'").first();key=row?.value||"";}catch{}}
  if(!key)return fail("TMDB key is not configured.",409);
  const stored=String(v.title||"");
  const ym=stored.match(/\((19|20)\d{2}\)/);
  const searchTitle=(typeof d?.title==="string"&&d.title.trim())?d.title.trim().slice(0,80):(ym?stored.slice(0,ym.index).trim():stored.replace(/\s*[-|].*$/,"").trim())||stored;
  const searchYear=(typeof d?.year==="string"&&/^(19|20)\d{2}$/.test(d.year))?d.year:(ym?ym[0].slice(1,5):String(v.release_date||"").slice(0,4));
  const tmdb=async path=>{try{const r=await fetch("https://api.themoviedb.org/3"+path,{headers:{"accept":"application/json"}});if(!r.ok)return null;return await r.json()}catch{return null}};
  const found=await tmdb("/search/multi?api_key="+key+"&query="+encodeURIComponent(searchTitle)+"&include_adult=false");
  const list=(Array.isArray(found?.results)?found.results:[]).filter(x=>x&&(x.media_type==="movie"||x.media_type==="tv"));
  const norm=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const nameOf=x=>x.title||x.name||"";
  const yearOfX=x=>String(x.release_date||x.first_air_date||"").slice(0,4);
  const pick=list.find(x=>norm(nameOf(x))===norm(searchTitle)&&(!searchYear||yearOfX(x)===searchYear))||list.find(x=>norm(nameOf(x))===norm(searchTitle))||null;
  if(!pick)return json({ok:true,id:v.id,filled:[],found:false,searched:{title:searchTitle,year:searchYear}});
  const mediaType=pick.media_type==="tv"?"tv":"movie";
  const [det,cr]=await Promise.all([tmdb("/"+mediaType+"/"+pick.id+"?api_key="+key),tmdb("/"+mediaType+"/"+pick.id+"/credits?api_key="+key)]);
  if(!det)return json({ok:true,id:v.id,filled:[],found:false,searched:{title:searchTitle,year:searchYear}});
  const cl=Array.isArray(cr?.cast)?cr.cast.filter(c=>c&&c.name):[];
  const castList=cl.slice(0,8).map(c=>({name:String(c.name).slice(0,100),character:String(c.character||"").slice(0,100),photo:c.profile_path?("https://image.tmdb.org/t/p/w185"+c.profile_path):""}));
  const mins=det.runtime||(Array.isArray(det.episode_run_time)?det.episode_run_time[0]:null)||null;
  const runtimeStr=mins?(Math.floor(mins/60)+"h "+(mins%60)+"m"):"";
  const sets=[],vals=[],filled=[];
  const put=(col,val,name)=>{if(val&&(force||missing[name])){sets.push(col+"=?");vals.push(val);filled.push(name);}};
  put("storyline",String(det.overview||"").trim().slice(0,2000),"storyline");
  put("runtime",runtimeStr,"runtime");
  put("cast_json",castList.length?JSON.stringify(castList):"","cast");
  put("actor_name",castList[0]?.name||"","actor_name");
  put("actor_photo",castList[0]?.photo||"","actor_photo");
  if(sets.length){sets.push("updated_at=?");vals.push(Date.now());await env.DB.prepare("UPDATE videos SET "+sets.join(",")+" WHERE id=?").bind(...vals,v.id).run();bumpPublicLists();}
  return json({ok:true,id:v.id,filled,found:true,matched:{title:det.title||det.name||searchTitle,year:yearOfX(pick),media_type:mediaType}});
 }
 if(p[0]==="admin"&&p[1]==="videos"&&p.length===3&&m==="DELETE"){
  /* Delete rule (owner decision 2026-12-26): an Admin deletes their
     OWN uploads freely, approved included, no approval step; an
     Admin can never delete someone else's upload. Moderator and
     Owner can delete anything. */
  const target=await env.DB.prepare("SELECT id FROM videos WHERE id=? AND (?='owner' OR ?='moderator' OR owner_id=?)").bind(p[2],user.role,user.role,user.id).first();
  if(!target)return fail("Video not found or it is not yours.",404);
  /* Delete the card and everything that references it in one batch,
     so no orphan links/reactions/notifications/metadata survive. */
  await ensureEditTables(env).catch(()=>{});
  await deleteCard(env,p[2]);
  bumpPublicLists();return json({ok:true});
 }
 if(p[0]==="admin"&&p[1]==="categories"&&p.length===2&&m==="GET"){const r=await env.DB.prepare("SELECT id,name,sort_order FROM categories WHERE (? IN ('owner','moderator') OR owner_id=?) ORDER BY sort_order,name").bind(user.role,user.id).all();return json(r.results||[])}
 if(p[0]==="admin"&&p[1]==="categories"&&p.length===2&&m==="POST"){const d=await readBody(req);if(!textOK(d?.name,50))return fail("Category name is required.");const catName=d.name.trim(),catSlug=catName.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,50).replace(/-+$/,"");if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(catSlug))return fail("Category name is not valid.",400);const dupe=await env.DB.prepare("SELECT id FROM categories WHERE slug=? OR lower(name)=lower(?)").bind(catSlug,catName).first();if(dupe)return fail("This category already exists.",409);const id=crypto.randomUUID();try{await env.DB.prepare("INSERT INTO categories(id,slug,name,owner_id,sort_order) VALUES(?,?,?,?,?)").bind(id,catSlug,catName,user.id,Date.now()).run()}catch{return fail("This category already exists.",409)}bumpPublicLists();return json({ok:true,id,slug:catSlug},201)}
 if(p[0]==="admin"&&p[1]==="categories"&&p.length===3&&m==="PUT"){const d=await readBody(req);if(!textOK(d?.name,50))return fail("Category name is required.");const old=await env.DB.prepare("SELECT name FROM categories WHERE id=? AND (? IN ('owner','moderator') OR owner_id=?)").bind(p[2],user.role,user.id).first();if(!old)return fail("Category not found or it is not yours.",404);const nameDupe=await env.DB.prepare("SELECT id FROM categories WHERE lower(name)=lower(?) AND id<>?").bind(d.name.trim(),p[2]).first();if(nameDupe)return fail("Another category has this name.",409);try{await env.DB.batch([env.DB.prepare("UPDATE categories SET name=? WHERE id=?").bind(d.name.trim(),p[2]),env.DB.prepare("UPDATE videos SET category=? WHERE category=?").bind(d.name.trim(),old.name)]);}catch{return fail("Another category has this name.",409)}bumpPublicLists();return json({ok:true})}
 if(p[0]==="admin"&&p[1]==="categories"&&p.length===3&&m==="DELETE"){if(user.role!=="owner")return fail("Only the Owner can delete a category.",403);const n=await env.DB.prepare("SELECT COUNT(*) AS n FROM videos WHERE category=(SELECT name FROM categories WHERE id=? AND (?='owner' OR owner_id=?)) AND (?='owner' OR owner_id=?)").bind(p[2],user.role,user.id,user.role,user.id).first();if(Number(n.n)>0)return fail("This category has videos. Move the videos to another category first.",409);const r=await env.DB.prepare("DELETE FROM categories WHERE id=? AND (?='owner' OR owner_id=?)").bind(p[2],user.role,user.id).run();if(r.meta.changes)bumpPublicLists();return r.meta.changes?json({ok:true}):fail("Category not found or it is not yours.",404)}
 if(p[0]==="admin"&&p[1]==="settings"&&m==="PUT"){if(user.role!=="owner")return fail("Only the Owner can change website settings.",403);const d=await readBody(req),keys=["site_name","hero_eyebrow","hero_title","hero_description","library_eyebrow","library_title","footer_text","hero_image","accent_color","show_hero","show_library","visual_editor_config"],stmts=[];for(const k of keys){const maxLength=k==="visual_editor_config"?25000:1000;if(typeof d?.[k]!=="string"||d[k].length>maxLength)continue;if(k==="hero_image"&&d[k]&&!/^https:\/\//i.test(d[k]))return fail("Hero image must be an HTTPS URL.");if(k==="accent_color"&&!/^#[0-9a-f]{6}$/i.test(d[k]))return fail("Accent color is invalid.");if(k==="visual_editor_config"){if(d[k].length>25000)return fail("Visual editor configuration is too large.");let cfg;try{cfg=JSON.parse(d[k]);}catch{return fail("Visual editor data is invalid.");}if(!cfg||typeof cfg!=="object"||Array.isArray(cfg)||Object.keys(cfg).length>100)return fail("Visual editor data is invalid.");for(const item of Object.values(cfg)){if(!builderStyleOK(item))return fail("Visual editor style values are invalid.");}}stmts.push(env.DB.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(k,d[k]))}if(stmts.length)await env.DB.batch(stmts);return json({ok:true})}
 if(p[0]==="admin"&&p[1]==="users"&&p.length===2&&m==="GET"){if(user.role!=="owner")return fail("Only the Owner can manage accounts.",403);const r=await env.DB.prepare("SELECT u.id,u.email,u.username,u.role,u.email_verified,u.created_at,up.full_name AS name,up.avatar_key,up.updated_at AS profile_updated_at,r.restriction_type,r.expires_at AS restriction_expires_at,r.reason AS restriction_reason FROM users u LEFT JOIN user_profiles up ON up.user_id=u.id LEFT JOIN user_restrictions r ON r.user_id=u.id ORDER BY u.created_at").all();return json((r.results||[]).map(row=>{const {avatar_key,profile_updated_at,...safe}=row;return {...safe,avatar_url:avatar_key?"/api/admin/users/"+encodeURIComponent(row.id)+"/avatar?v="+Number(profile_updated_at||0):null}}))}
 if(p[0]==="admin"&&p[1]==="users"&&p.length===4&&p[3]==="activity"&&m==="GET"){if(user.role!=="owner")return fail("Only the Owner can view activity history.",403);const target=await env.DB.prepare("SELECT id,role FROM users WHERE id=?").bind(p[2]).first();if(!target)return fail("User not found.",404);const rows=await env.DB.prepare("SELECT hour_start,last_seen FROM user_activity_hours WHERE user_id=? AND hour_start>=? ORDER BY hour_start DESC LIMIT 2160").bind(p[2],Math.floor(Date.now()/1000)-7776000).all();return json({hours:rows.results||[],window_days:90})}
 if(p[0]==="admin"&&p[1]==="users"&&p.length===2&&m==="POST"){return fail("The user must first register on the website and verify their email; then the Owner can make them an Admin.",405)}
 if(p[0]==="admin"&&p[1]==="users"&&p.length===3&&m==="PATCH"){if(user.role!=="owner")return fail("Only the Owner can manage accounts.",403);const d=await readBody(req);if(["suspend_24h","ban_permanent","restore_access"].includes(d?.action)){if(p[2]===user.id)return fail("You cannot restrict your own Owner account.",400);const target=await env.DB.prepare("SELECT id,role FROM users WHERE id=?").bind(p[2]).first();if(!target||target.role==="owner")return fail("This account is protected; it cannot be changed.",403);if(d.action==="restore_access"){await env.DB.prepare("DELETE FROM user_restrictions WHERE user_id=?").bind(p[2]).run();return json({ok:true,restored:true})}const now=Math.floor(Date.now()/1000),type=d.action==="ban_permanent"?"ban":"suspend",expires=type==="suspend"?now+86400:null,reason=String(d.reason||"").trim().slice(0,500);await env.DB.prepare("INSERT INTO user_restrictions(user_id,restriction_type,expires_at,reason,created_at,created_by) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET restriction_type=excluded.restriction_type,expires_at=excluded.expires_at,reason=excluded.reason,created_at=excluded.created_at,created_by=excluded.created_by").bind(p[2],type,expires,reason,now,user.id).run();await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(p[2]).run();if(type==="ban")await clearPendingWork(env,p[2]);if(type==="suspend"){const recipient=await env.DB.prepare("SELECT email FROM users WHERE id=?").bind(p[2]).first();try{await sendVerificationEmail(env,{to:recipient.email,type:"account-suspended",expiresAt:expires,reason})}catch(e){console.error("Suspension notice email failed",String(e?.message||e));return json({ok:true,restriction:type,expiresAt:expires,emailNotification:"failed"})}}return json({ok:true,restriction:type,expiresAt:expires,emailNotification:type==="suspend"?"sent":"not_applicable"})}if(d?.action==="revoke_sessions"){if(p[2]===user.id)return fail("You cannot revoke your own Owner session from here.",400);const target=await env.DB.prepare("SELECT id,role FROM users WHERE id=?").bind(p[2]).first();if(!target||target.role==="owner")return fail("Sessions for this account cannot be changed.",403);const result=await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(p[2]).run();return json({ok:true,revokedSessions:Number(result.meta.changes||0)})}if(!["user","admin","moderator"].includes(d?.role))return fail("Provide an allowed role.");if(p[2]===user.id)return fail("The Owner cannot change their own role.",400);const target=await env.DB.prepare("SELECT id,role,email_verified FROM users WHERE id=?").bind(p[2]).first();if(!target)return fail("User not found.",404);if(target.role==="owner")return fail("The Owner role cannot be changed.",403);if(target.email_verified!==1)return fail("The role cannot be changed until the email is verified.",403);if(d.role==="user"){await env.DB.batch([env.DB.prepare("UPDATE users SET role='user' WHERE id=?").bind(p[2]),env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(p[2])]);await clearPendingWork(env,p[2]);}else{await env.DB.prepare("UPDATE users SET role=? WHERE id=?").bind(d.role,p[2]).run()}return json({ok:true})}
 if(p[0]==="admin"&&p[1]==="users"&&p.length===3&&m==="DELETE"){if(user.role!=="owner")return fail("Only the Owner can remove an Admin.",403);if(p[2]===user.id)return fail("You cannot delete your own Owner account.",400);const target=await env.DB.prepare("SELECT role FROM users WHERE id=?").bind(p[2]).first();if(!target||target.role==="owner")return fail("The Owner account cannot be removed.",403);await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(p[2]).run();const r=await env.DB.prepare("UPDATE users SET role='user' WHERE id=?").bind(p[2]).run();if(r.meta.changes)await clearPendingWork(env,p[2]);return r.meta.changes?json({ok:true}):fail("Admin not found.",404)}
 return fail("API route not found.",404)
}
export async function onRequest({request,env}){try{return await handle(request,env)}catch(e){console.error("FRAME API error",e);return fail("Server error. Check D1 migration and bindings.",500)}}
