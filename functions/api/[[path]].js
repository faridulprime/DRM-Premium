const COOKIE="frame_admin_session",VISITOR_COOKIE="frame_visitor_id",SESSION_SECONDS=604800,ITERATIONS=100000,LEGACY_ITERATIONS=210000;
const RESERVED_USERNAMES=new Set(["admin","messages","profile","signup","upload","user","movies","api","assets","public","audio","functions","migrations","index","favicon","robots","sitemap","homepage","homepage-login","header","sidebar","notifications","emoji-picker","public-profile","live-users","poster-finder","drmfinder","ui-customization","drm-audioplayer-v1.0","content-card","movie-card","content-detail","movie-detail","search","shared","docs","cast","src","owner","moderator","drmpremium","drm_premium","support","help","official","system"]);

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
const UI_SCHEMA=globalThis.DRMUIPreferenceSchema;
const UI_CUSTOMIZATION_PAGES=new Set(["appearance","overview","branding","navigation","library","cards","player","typography","studio","advanced","controls"]);
const DEFAULT_UI_PREFERENCES=UI_SCHEMA.defaults;
function validUiPreferences(p){
 if(!plainObject(p))return false;
		const keys=Object.keys(p),current=Object.keys(DEFAULT_UI_PREFERENCES),legacy=Object.keys(UI_SCHEMA.legacyDefaults);
		const isCurrent=keys.length===current.length&&current.every(k=>Object.hasOwn(p,k));
		const previous=Object.keys(UI_SCHEMA.previousDefaults);
		const isPrevious=keys.length===previous.length&&previous.every(k=>Object.hasOwn(p,k));
		const isLegacy=keys.length===legacy.length&&legacy.every(k=>Object.hasOwn(p,k));
		const isLegacyWithOldTheme=keys.length===legacy.length+1&&legacy.every(k=>Object.hasOwn(p,k))&&Object.keys(p).every(k=>k==="theme"||legacy.includes(k));
		if(!isCurrent&&!isPrevious&&!isLegacy&&!isLegacyWithOldTheme)return false;
		const enums=UI_SCHEMA.baseEnums;
 for(const [k,values] of Object.entries(enums))if(!values.includes(p[k]))return false;
 for(const k of UI_SCHEMA.baseBooleans)if(typeof p[k]!=="boolean")return false;
 for(const k of UI_SCHEMA.baseColors)if(typeof p[k]!=="string"||!/^#[0-9a-f]{6}$/i.test(p[k]))return false;
 if(typeof p.siteName!=="string"||!p.siteName.trim()||p.siteName.length>80)return false;
	if(isCurrent&&!UI_SCHEMA.controls.every(control=>UI_SCHEMA.validateValue(control,p[control.key])))return false;
	if(isPrevious&&!UI_SCHEMA.previousControls.every(control=>UI_SCHEMA.validateValue(control,p[control.key])))return false;
 return true;
}
function normalizeUiPreferences(p){
 /* Per-key salvage (2026-12-08): one stale, extra or invalid value must never
    discard the whole saved profile. Valid values are kept; the rest fall back
    to schema defaults, mirroring the parent's cleanUIPreferences. */
 const clean={...DEFAULT_UI_PREFERENCES};
 if(plainObject(p)){
  for(const [key,values] of Object.entries(UI_SCHEMA.baseEnums))if(values.includes(p[key]))clean[key]=p[key];
  for(const key of UI_SCHEMA.baseBooleans)if(typeof p[key]==="boolean")clean[key]=p[key];
  for(const key of UI_SCHEMA.baseColors)if(typeof p[key]==="string"&&/^#[0-9a-f]{6}$/i.test(p[key]))clean[key]=p[key];
  if(typeof p.siteName==="string"&&p.siteName.trim()&&p.siteName.length<=80)clean.siteName=p.siteName.trim();
  for(const control of UI_SCHEMA.controls)if(Object.hasOwn(p,control.key)&&UI_SCHEMA.validateValue(control,p[control.key]))clean[control.key]=p[control.key];
 }
 // Dark-only site (2026-12-08, Maria's call): the page canvas can never be
 // light. A saved light canvas (the old #F2F2F2 default) is forced dark.
 const _canvas=/^#([0-9a-f]{6})$/i.exec(clean.siteCanvas||"");
 if(_canvas){const _n=parseInt(_canvas[1],16),_lum=0.2126*(_n>>16)+0.7152*((_n>>8)&255)+0.0722*(_n&255);if(_lum>90)clean.siteCanvas="#0D0D0D";}
 return clean;
}
function validUiCustomizationConfig(c){
		 if(!plainObject(c)||![1,2,3,4].includes(c.version)||!new Set(["comfortable","compact","spacious"]).has(c.density)||!plainObject(c.pages)||Object.keys(c.pages).length>12||!plainObject(c.site))return false;
 for(const [page,state] of Object.entries(c.pages)){
  if(!UI_CUSTOMIZATION_PAGES.has(page)||!plainObject(state)||Object.keys(state).length!==4||!Array.isArray(state.switches)||state.switches.length>20||!state.switches.every(v=>typeof v==="boolean")||!Array.isArray(state.selects)||state.selects.length>20||!state.selects.every(v=>typeof v==="string"&&v.length<=200)||!Array.isArray(state.choices)||state.choices.length>20||!state.choices.every(v=>Number.isInteger(v)&&v>=-1&&v<=20)||!Array.isArray(state.texts)||state.texts.length>10||!state.texts.every(v=>typeof v==="string"&&v.length<=500))return false;
 }
 try{return new TextEncoder().encode(JSON.stringify(c)).length<=19000}catch{return false}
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
const DEFAULT_SETTINGS={site_name:"FRAME",hero_eyebrow:"EDITOR'S PICK",hero_title:"",hero_description:"",library_eyebrow:"DISCOVER",library_title:"ভিডিও লাইব্রেরি",footer_text:"একটি ব্যক্তিগত ভিডিও লাইব্রেরি",hero_image:"",accent_color:"#e50914"};
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...headers}});
const fail=(message,status=400)=>json({error:message},status);
function safeJsonArray(value){try{const parsed=JSON.parse(value);return Array.isArray(parsed)?parsed:[]}catch{return []}}
function displayDufsFolderName(value){const clean=String(value??"").replaceAll("_"," ").trim();const label=clean.split(" ").map(part=>part.toLowerCase()==="cinema"?"Movies":part).join(" ");if(label.toLowerCase()==="dhallywood")return "Bangla Movies";if(label.toUpperCase()==="DUMC")return "DUFS";return label}
const displayDumcFolderName=displayDufsFolderName;
import "../../shared/ui-preference-schema.js";
import { canonicalAudioPath, githubAudioCatalog, mergeAudioTracks } from "../../src/audio-catalog.js";

const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
async function hash(s){return b64(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))}
async function hexHash(s){return [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,"0")).join("")}
async function passwordHash(password,salt,iterations=ITERATIONS){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);return b64(await crypto.subtle.deriveBits({name:"PBKDF2",salt:un64(salt),iterations,hash:"SHA-256"},key,256))}
async function makePassword(password){const salt=b64(crypto.getRandomValues(new Uint8Array(16)));return salt+"."+await passwordHash(password,salt)}
async function passwordHashMatches(password,stored,iterations){const [salt,want]=String(stored||"").split(".");if(!salt||!want)return false;try{const got=await passwordHash(password,salt,iterations);let d=got.length^want.length;for(let i=0;i<Math.max(got.length,want.length);i++)d|=(got.charCodeAt(i)||0)^(want.charCodeAt(i)||0);return d===0}catch{return false}}
async function makePasswordForRegistrationCheck(password,stored){return await verifyPassword(password,stored)?stored:""}
async function verifyPassword(password,stored){if(await passwordHashMatches(password,stored,ITERATIONS))return true;return LEGACY_ITERATIONS!==ITERATIONS&&await passwordHashMatches(password,stored,LEGACY_ITERATIONS)}
const cookie=v=>`${COOKIE}=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`;
const clearCookie=()=>`${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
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
function yt(s){if(typeof s!=="string")return"";const v=s.trim();if(/^[\w-]{11}$/.test(v))return v;try{const u=new URL(v),host=u.hostname.toLowerCase();if(host==="youtu.be"){const id=u.pathname.split("/").filter(Boolean)[0]||"";return /^[\w-]{11}$/.test(id)?id:""}if(!["youtube.com","www.youtube.com","m.youtube.com","youtube-nocookie.com","www.youtube-nocookie.com"].includes(host))return"";const id=u.searchParams.get("v")||u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1]||"";return /^[\w-]{11}$/.test(id)?id:""}catch{return""}}
function releaseDateOK(v){if(typeof v!=="string")return false;const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);if(!m)return false;const y=+m[1],mo=+m[2],d=+m[3];if(y<1888||y>2100||mo<1||mo>12||d<1)return false;return d<=new Date(Date.UTC(y,mo,0)).getUTCDate();}
function releaseDateValue(v){if(v==null||v==="")return null;const s=String(v).trim();return releaseDateOK(s)?s:null;}
function safeJSON(v,fb){try{const x=JSON.parse(v);return x??fb}catch{return fb}}
function ratingValue(v){if(v==null||v==="")return null;const n=Number(v);return Number.isFinite(n)&&n>=0&&n<=10?Math.round(n*10)/10:null;}
function sectionOK(d){if(!d||typeof d!=="object")return null;const title=typeof d.title==="string"?d.title.trim():"";if(!title||title.length>60)return null;const sortBy=["release_date","rating","title"].includes(d.sort_by)?d.sort_by:"release_date";const sortDir=d.sort_dir==="asc"?"asc":"desc";let cats=Array.isArray(d.categories)?d.categories.filter(c=>typeof c==="string"&&c.trim().length>0&&c.trim().length<=50).map(c=>c.trim()):[];if(!cats.length||cats.includes("all"))cats=["all"];const limit=Number.isFinite(Number(d.card_limit))?Math.max(1,Math.min(60,Math.floor(Number(d.card_limit)))):30;const visible=d.visible===false||d.visible===0?0:1;return {title,sort_by:sortBy,sort_dir:sortDir,categories:JSON.stringify(cats),card_limit:limit,visible};}
/* Add Tab (2026-12-05): validate a strip tab. kind is 'filter' (target = a
   category name, max 50 chars) or 'link' (target = a site-relative path or an
   http(s) URL, max 500 chars). icon is an override keyword from TAB_ICON_KEYS
   or null (auto-pick from the label, same keyword rules as categoryTabIcon in
   app.js). Returns the cleaned row, or null when the label/target is invalid. */
const TAB_ICON_KEYS=new Set(["film","video","reference","book","science","folder","default"]);
function tabOK(d){
 if(!d||typeof d!=="object")return null;
 const label=typeof d.label==="string"?d.label.trim():"";
 if(!label||label.length>50)return null;
 const kind=d.kind==="link"?"link":"filter";
 const target=typeof d.target==="string"?d.target.trim():"";
 if(!target||target.length>500)return null;
 if(kind==="filter"){if(target.length>50)return null;}
 else if(target.startsWith("/")){if(target.length<2||/\s/.test(target))return null;}
 else{try{const u=new URL(target);if(!["http:","https:"].includes(u.protocol))return null;}catch{return null;}}
 const icon=typeof d.icon==="string"&&TAB_ICON_KEYS.has(d.icon.trim())?d.icon.trim():null;
 const sort_order=Number.isFinite(Number(d.sort_order))?Math.floor(Number(d.sort_order)):null;
 const visible=d.visible===false||d.visible===0?0:1;
 return {label,kind,target,icon,sort_order,visible};
}
function tabRow(r){return r?{id:r.id,label:r.label,kind:r.kind,target:r.target,icon:r.icon||null,sort_order:Number(r.sort_order)||0,visible:Number(r.visible)===1?1:0}:null;}
async function adminsExist(DB){const r=await DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role IN ('owner','admin')").first();return Number(r.n)>0}
async function getSession(req,env){const token=cookieToken(req);if(!token)return null;const now=Math.floor(Date.now()/1000);return await env.DB.prepare("SELECT u.id,u.email,u.username,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?").bind(await hash(token),now).first()}
// Mini audio player: preference key is user:<id> when logged in, else ip:<sha256-hex of the IP>.
// The raw IP is never stored — only its SHA-256 hex. IP is a fallback only; the
// reliable keys are the account (logged in) and localStorage (guest) on the client.
async function audioPrefKey(req,env){const u=await getSession(req,env);if(u)return "user:"+u.id;const ip=(req.headers.get("cf-connecting-ip")||"").trim()||(req.headers.get("x-forwarded-for")||"").split(",")[0].trim()||"unknown";return "ip:"+(await hexHash(ip))}
async function newSession(id,env){const token=b64(crypto.getRandomValues(new Uint8Array(32))),now=Math.floor(Date.now()/1000);await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await hash(token),id,now+SESSION_SECONDS,now).run();return token}
// Public settings: never expose secret-like keys (tmdb_api_key, *_key,
// *_secret, *token*, passwords...). Poster/TMDB lookups run server-side
// and read the key from env/D1 directly; the frontend only gets a boolean.
const SECRET_SETTING_KEY=/(^|_)(api_?key|secret|token|password|passwd|credential|private_?key)(_|$)|(_key|_secret)$/i;
async function settings(env){const rows=await env.DB.prepare("SELECT key,value FROM settings").all(),out={...DEFAULT_SETTINGS};let hasTmdbKey=!!env.TMDB_API_KEY;for(const r of rows.results||[]){const key=String(r.key||"");if(key==="tmdb_api_key"&&r.value)hasTmdbKey=true;if(key!=="ui_customization_config"&&!key.startsWith("dumc_folder_name_override:")&&!SECRET_SETTING_KEY.test(key))out[key]=r.value}out.has_tmdb_key=hasTmdbKey;return out}
function originOK(req){const origin=req.headers.get("Origin");return !!origin&&origin===new URL(req.url).origin}
async function sendVerificationEmail(env,{to,code,type="user-registration",expiresInMinutes=10,expiresAt,reason}){
 const apiKey=env.RESEND_API_KEY;
 if(!apiKey)throw new Error("RESEND_API_KEY is not configured");
 const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
 const suspended=type==="account-suspended";
 const subject=suspended?"Your DRM Premium account is temporarily suspended":"Verify Your DRM– Premium. </>";
 const expiry=suspended&&expiresAt?new Date(Number(expiresAt)*1000).toUTCString():"";
 const html=suspended
  ? `<div style="background:#f5f6f8;padding:32px 16px;font-family:Arial,sans-serif;color:#15171c"><div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e4e7ec;border-radius:12px;padding:28px"><h1 style="margin:0 0 20px;color:#111827;font-size:22px">DRM– <span style="color:#2563eb">Premium</span></h1><h2 style="font-size:18px">Account temporarily suspended</h2><p>Your DRM Premium account has been temporarily suspended.</p>${reason?`<p><strong>Reason:</strong> ${escapeHtml(reason)}</p>`:""}${expiry?`<p>Access is expected to be restored after ${escapeHtml(expiry)}.</p>`:""}<p style="color:#667085;font-size:13px">If you believe this is a mistake, contact the site administrator.</p></div></div>`
  : `<div style="background:#f5f6f8;padding:32px 16px;font-family:Arial,sans-serif;color:#15171c"><div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e4e7ec;border-radius:12px;padding:28px"><h1 style="margin:0 0 20px;color:#111827;font-size:22px">DRM– <span style="color:#2563eb">Premium</span></h1><h2 style="font-size:18px">Verify your email</h2><p>Use this within 10 minutes.</p><div style="margin:24px 0;padding:18px;background:#f6f8fc;border:1px solid #dce3ef;border-radius:8px;text-align:center;font-size:30px;font-weight:700;letter-spacing:8px;color:#111827">${escapeHtml(code)}</div><p style="color:#667085;font-size:13px">Our website may face suspension. So please join our Telegram channels before you lose us. Telegram is our primary hub, and we’ll share updates via Telegram. Kindly join both channels:</p><ul style="color:#2563eb;font-size:13px;line-height:1.8;padding-left:20px"><li>Channel: <a href="https://t.me/DRM_Premium" style="color:#2563eb">https://t.me/DRM_Premium</a></li><li>Backup: <a href="https://t.me/DRM_Backup" style="color:#2563eb">https://t.me/DRM_Backup</a></li></ul></div></div>`;
 const text=suspended
  ? `DRM– Premium account temporarily suspended.\n${reason?`Reason: ${String(reason).slice(0,500)}\n`:""}${expiry?`Access is expected to be restored after ${expiry}.\n`:""}`
  : `DRM– Premium verification code: ${String(code||"")}\nUse this within 10 minutes.\n\nOur website may face suspension. So please join our Telegram channels before you lose us. Telegram is our primary hub, and we’ll share updates via Telegram. Kindly join both channels:\n- Channel: https://t.me/DRM_Premium\n- Backup: https://t.me/DRM_Backup`;
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from:"DRM– Premium <verification@drmpremium.bond>",to:[to],subject,html,text})});
 let result={};try{result=await response.json()}catch{}
 if(!response.ok||!result.id)throw new Error("Resend email API failed with status "+response.status);
 return {provider:"resend",id:result.id};
}
async function handle(req,env){
 const u=new URL(req.url),p=u.pathname.replace(/^\/api\/?/,"").split("/").filter(Boolean),m=req.method;
 if(p[0]==="dufs"&&p[1]==="system"&&p.length===2&&m==="GET")return json({system:"DUFS",name:"DRM Universal Folder System",version:"1.0.0",api:{public:"/api/dufs",admin:"/api/admin/dufs"},taxonomy:"/shared/taxonomy.json",storage:{provider:"Cloudflare D1",legacySchema:"dumc_*"},compatibility:{legacyNamespace:"/api/dumc",status:"supported"}});
 if(!env.DB)return fail("D1 database binding DB is not configured. Follow the setup guide.",503);
 // DUFS is the canonical public/API namespace; DUMC routes remain as compatibility aliases.
 if(p[0]==="dufs")p[0]="dumc";
 if(p[0]==="admin"&&p[1]==="dufs")p[1]="dumc";
 if(m!=="GET"){if(!originOK(req))return fail("Cross-origin request blocked.",403);if(!(req.headers.get("content-type")||"").toLowerCase().includes("application/json"))return fail("JSON content type required.",415)}
 if(p[0]==="presence"&&m==="POST"){
  const now=Math.floor(Date.now()/1000),visitor=await getSession(req,env);
  if(visitor){const hourStart=Math.floor(now/3600)*3600;await env.DB.prepare("INSERT INTO user_activity_hours(user_id,hour_start,last_seen) VALUES(?,?,?) ON CONFLICT(user_id,hour_start) DO UPDATE SET last_seen=excluded.last_seen").bind(visitor.id,hourStart,now).run();await env.DB.prepare("DELETE FROM user_activity_hours WHERE hour_start<?").bind(now-7776000).run();const key="u:"+visitor.id;await env.DB.prepare("INSERT INTO visitor_presence(presence_key,user_id,guest_label,last_seen) VALUES(?,?,NULL,?) ON CONFLICT(presence_key) DO UPDATE SET user_id=excluded.user_id,guest_label=NULL,last_seen=excluded.last_seen").bind(key,visitor.id,now).run();await env.DB.prepare("DELETE FROM visitor_presence WHERE last_seen<?").bind(now-120).run();return json({ok:true});}
  let token=visitorToken(req),isNew=!/^[A-Za-z0-9_-]{30,80}$/.test(token);if(isNew)token=b64(crypto.getRandomValues(new Uint8Array(32)));
  const visitorHash=await hash(token),key="g:"+visitorHash,label="Guest "+visitorHash.slice(0,5).toUpperCase();
  await env.DB.prepare("INSERT INTO visitor_presence(presence_key,user_id,guest_label,last_seen) VALUES(?,NULL,?,?) ON CONFLICT(presence_key) DO UPDATE SET last_seen=excluded.last_seen").bind(key,label,now).run();await env.DB.prepare("DELETE FROM visitor_presence WHERE last_seen<?").bind(now-120).run();
  return json({ok:true},200,isNew?{"set-cookie":VISITOR_COOKIE+"="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000"}:{});
 }
 if(p[0]==="auth"&&p[1]==="register-otp"&&m==="POST"){
  if(!env.SESSION_SECRET||!env.OWNER_EMAIL||!env.RESEND_API_KEY)return fail("Account registration email service is not configured. Set RESEND_API_KEY in Cloudflare Pages.",503);
  const d=await readBody(req),email=String(d?.email||"").trim().toLowerCase(),username=String(d?.username||"").trim(),password=d?.password;
  if(!emailOK(email)||!/^[a-zA-Z0-9_]{3,30}$/.test(username)||!passwordOK(password))return fail("সঠিক ইমেইল, ৩–৩০ অক্ষরের username এবং অন্তত ৮ অক্ষরের password দিন।",400);
  if(RESERVED_USERNAMES.has(username.toLowerCase()))return fail("This username is not available.",409);
  if(email===String(env.OWNER_EMAIL).trim().toLowerCase())return fail("এই ইমেইলটি সংরক্ষিত Owner অ্যাকাউন্টের জন্য নির্ধারিত।",409);
  const emailTaken=await env.DB.prepare("SELECT id FROM users WHERE email=? COLLATE NOCASE").bind(email).first();
  if(emailTaken)return fail("This email is already registered.",409);
  const usernameTaken=await env.DB.prepare("SELECT id FROM users WHERE username=? COLLATE NOCASE").bind(username).first();
  if(usernameTaken)return fail("This username is not available.",409);
  const now=Math.floor(Date.now()/1000),ip=req.headers.get("CF-Connecting-IP")||"unknown",ipHash=await hash(ip+env.SESSION_SECRET);
  await env.DB.prepare("DELETE FROM user_registration_otps WHERE created_at<?").bind(now-900).run();
  const recent=await env.DB.prepare("SELECT created_at FROM user_registration_otps WHERE email=?").bind(email).first();
  if(recent&&now-Number(recent.created_at)<60)return fail("নতুন কোড পাঠানোর আগে ১ মিনিট অপেক্ষা করুন।",429);
  const tries=await env.DB.prepare("SELECT COUNT(*) AS n FROM user_registration_otps WHERE ip_hash=? AND created_at>?").bind(ipHash,now-900).first();
  if(Number(tries?.n||0)>=5)return fail("এই নেটওয়ার্ক থেকে অনেকবার কোড চাওয়া হয়েছে। ১৫ মিনিট পরে চেষ্টা করুন।",429);
  const random=new Uint32Array(1);crypto.getRandomValues(random);const code=String(100000+(random[0]%900000));
  const codeHash=await hash(email+":"+code+":"+env.SESSION_SECRET),passwordHashValue=await makePassword(password);
  await env.DB.prepare("INSERT INTO user_registration_otps(email,username,password_hash,code_hash,ip_hash,expires_at,attempts,created_at) VALUES(?,?,?,?,?,?,0,?) ON CONFLICT(email) DO UPDATE SET username=excluded.username,password_hash=excluded.password_hash,code_hash=excluded.code_hash,ip_hash=excluded.ip_hash,expires_at=excluded.expires_at,attempts=0,created_at=excluded.created_at").bind(email,username,passwordHashValue,codeHash,ipHash,now+600,now).run();
  try{await sendVerificationEmail(env,{to:email,code,type:"user-registration",expiresInMinutes:10});}catch(e){await env.DB.prepare("DELETE FROM user_registration_otps WHERE email=?").bind(email).run();console.error("Registration email failed",String(e?.message||e));return fail("Verification email পাঠানো যায়নি। Email service configuration পরীক্ষা করুন।",502)}
  return json({ok:true,message:"ইমেইলে ৬ সংখ্যার verification code পাঠানো হয়েছে। ১০ মিনিটের মধ্যে কোডটি দিন।"});
 }
 if(p[0]==="auth"&&p[1]==="register-verify"&&m==="POST"){
  if(!env.SESSION_SECRET)return fail("Session service is not configured.",503);
  const d=await readBody(req),email=String(d?.email||"").trim().toLowerCase(),username=String(d?.username||"").trim(),password=d?.password,code=String(d?.code||"").trim();
  if(!emailOK(email)||!/^[a-zA-Z0-9_]{3,30}$/.test(username)||!passwordOK(password)||!/^[0-9]{6}$/.test(code))return fail("ইমেইল, username, password অথবা verification code সঠিক নয়।",400);
  const now=Math.floor(Date.now()/1000),pending=await env.DB.prepare("SELECT * FROM user_registration_otps WHERE email=?").bind(email).first();
  if(!pending||Number(pending.expires_at)<now)return fail("কোডের মেয়াদ শেষ হয়েছে। নতুন কোড নিন।",403);
  if(Number(pending.attempts)>=5)return fail("ভুল কোড দেওয়ার সর্বোচ্চ চেষ্টা শেষ। নতুন কোড নিন।",403);
  if(pending.username!==username||pending.password_hash!==await makePasswordForRegistrationCheck(password,pending.password_hash))return fail("Registration তথ্য পরিবর্তিত হয়েছে। নতুন verification code নিন।",400);
  const expected=await hash(email+":"+code+":"+env.SESSION_SECRET);
  if(expected!==pending.code_hash){await env.DB.prepare("UPDATE user_registration_otps SET attempts=attempts+1 WHERE email=?").bind(email).run();return fail("Verification code সঠিক নয়।",403)}
  const emailTaken=await env.DB.prepare("SELECT id FROM users WHERE email=? COLLATE NOCASE").bind(email).first();
  if(emailTaken){await env.DB.prepare("DELETE FROM user_registration_otps WHERE email=?").bind(email).run();return fail("This email is already registered.",409)}
  if(RESERVED_USERNAMES.has(username.toLowerCase())){await env.DB.prepare("DELETE FROM user_registration_otps WHERE email=?").bind(email).run();return fail("This username is not available.",409)}
  const usernameTaken=await env.DB.prepare("SELECT id FROM users WHERE username=? COLLATE NOCASE").bind(username).first();
  if(usernameTaken){await env.DB.prepare("DELETE FROM user_registration_otps WHERE email=?").bind(email).run();return fail("This username is not available.",409)}
  const id=crypto.randomUUID();
  try{await env.DB.prepare("INSERT INTO users(id,email,username,password_hash,role,email_verified,created_at) VALUES(?,?,?,?,'user',1,?)").bind(id,email,username.toLowerCase(),pending.password_hash,now).run();}
  catch(e){console.error("Public user registration failed",e);return fail("অ্যাকাউন্ট তৈরি করা যায়নি। ইমেইল বা Username আগে থেকেই ব্যবহৃত হতে পারে।",409)}
  await env.DB.prepare("DELETE FROM user_registration_otps WHERE email=?").bind(email).run();
  const token=await newSession(id,env);return json({ok:true,user:{id,email,username,role:"user"},message:"অ্যাকাউন্ট তৈরি হয়েছে।"},201,{"set-cookie":cookie(token)});
 }
 if(p[0]==="auth"&&p[1]==="status"&&m==="GET")return json({configured:await adminsExist(env.DB)});
 if(p[0]==="auth"&&p[1]==="owner-otp"&&m==="POST"){
  if(await adminsExist(env.DB))return fail("Initial setup is already complete.",409);
  if(!env.OWNER_EMAIL||!env.SESSION_SECRET||!env.RESEND_API_KEY)return fail("Owner email verification is not configured. Set OWNER_EMAIL, SESSION_SECRET and RESEND_API_KEY in Cloudflare Pages.",503);
  const d=await readBody(req),email=String(d?.email||"").trim().toLowerCase();
  if(!emailOK(email)||email!==env.OWNER_EMAIL.toLowerCase())return fail("ইমেইলটি Owner-এর নির্ধারিত ইমেইলের সঙ্গে মিলছে না।",403);
  const now=Math.floor(Date.now()/1000),recent=await env.DB.prepare("SELECT created_at FROM owner_setup_otps ORDER BY created_at DESC LIMIT 1").first();
  if(recent&&now-Number(recent.created_at)<60)return fail("নতুন কোড পাঠানোর আগে ১ মিনিট অপেক্ষা করুন।",429);
  const random=new Uint32Array(1);crypto.getRandomValues(random);const code=String(100000+(random[0]%900000));
  const codeHash=await hash(email+":"+code+":"+env.SESSION_SECRET);
  await env.DB.prepare("DELETE FROM owner_setup_otps").run();
  await env.DB.prepare("INSERT INTO owner_setup_otps(email,code_hash,expires_at,attempts,created_at) VALUES(?,?,?,0,?)").bind(email,codeHash,now+600,now).run();
   try{await sendVerificationEmail(env,{to:email,code,type:"owner-verification",expiresInMinutes:10});}catch(e){await env.DB.prepare("DELETE FROM owner_setup_otps").run();console.error("Owner OTP email failed",String(e?.message||e));return fail("Verification email পাঠানো যায়নি। Email service configuration পরীক্ষা করুন।",502)}
  return json({ok:true,message:"ইমেইলে verification code পাঠানো হয়েছে।"});
 }
 if(p[0]==="auth"&&p[1]==="setup"&&m==="POST"){
  if(await adminsExist(env.DB))return fail("Initial setup is already complete.",409);
  if(!env.SESSION_SECRET)return fail("Cloudflare SESSION_SECRET is not configured.",503);
  const d=await readBody(req),email=String(d?.email||"").trim().toLowerCase(),otp=String(d?.code||"").trim();
  if(!emailOK(email)||email!==String(env.OWNER_EMAIL||"").toLowerCase()||!passwordOK(d?.password)||!textOK(d?.username,30)||!/^[a-zA-Z0-9_]{3,30}$/.test(d.username)||!/^\d{6}$/.test(otp))return fail("সঠিক Owner email, ৬ সংখ্যার কোড, username এবং অন্তত ৮ অক্ষরের password দিন।");
  const now=Math.floor(Date.now()/1000),record=await env.DB.prepare("SELECT * FROM owner_setup_otps WHERE email=?").bind(email).first();
  if(!record||Number(record.expires_at)<now||Number(record.attempts)>=5)return fail("কোডের মেয়াদ শেষ বা চেষ্টা সীমা অতিক্রম হয়েছে। নতুন কোড নিন।",403);
  const expected=await hash(email+":"+otp+":"+env.SESSION_SECRET);
  if(expected!==record.code_hash){await env.DB.prepare("UPDATE owner_setup_otps SET attempts=attempts+1 WHERE email=?").bind(email).run();return fail("Verification code সঠিক নয়।",403)}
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
  const token=await newSession(id,env);return json({ok:true},201,{"set-cookie":cookie(token)});
 }
 if(p[0]==="auth"&&p[1]==="login"&&m==="POST"){
  if(!env.SESSION_SECRET)return fail("Cloudflare SESSION_SECRET is not configured.",503);
  const d=await readBody(req),identifier=String(d?.identifier??d?.email??"").trim();
  const isEmail=identifier.includes("@")&&!identifier.startsWith("@");
  const username=identifier.replace(/^@/,"");
  if(typeof d?.password!=="string"||(isEmail?!emailOK(identifier):!/^[a-zA-Z0-9_]{3,30}$/.test(username)))return fail("Email/Username এবং password প্রয়োজন।");
  const now=Math.floor(Date.now()/1000);
  const user=isEmail
   ?await env.DB.prepare("SELECT id,email,username,password_hash,role,email_verified FROM users WHERE email=? COLLATE NOCASE").bind(identifier.toLowerCase()).first()
   :await env.DB.prepare("SELECT id,email,username,password_hash,role,email_verified FROM users WHERE username=? COLLATE NOCASE").bind(username).first();
  if(!user){await verifyPassword(d.password,"AAAAAAAAAAAAAAAAAAAAAA==.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");return fail("তথ্য সঠিক নয়।",401);}
  if(user.email_verified===0||!await verifyPassword(d.password,user.password_hash))return fail("তথ্য সঠিক নয়।",401);
  const restriction=await env.DB.prepare("SELECT restriction_type,expires_at,reason FROM user_restrictions WHERE user_id=? AND (expires_at IS NULL OR expires_at>?)").bind(user.id,now).first();
  if(restriction){const until=restriction.expires_at?new Date(Number(restriction.expires_at)*1000).toISOString():"";return fail(restriction.restriction_type==="ban"?"এই অ্যাকাউন্ট স্থায়ীভাবে নিষিদ্ধ করা হয়েছে।":("এই অ্যাকাউন্ট সাময়িকভাবে স্থগিত। পুনরায় চেষ্টা করুন: "+until),403)}
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at<?").bind(now).run();
  const token=await newSession(user.id,env);return json({ok:true},200,{"set-cookie":cookie(token)});
 }
 if(p[0]==="auth"&&p[1]==="access-state"&&m==="GET"){const u=await getSession(req,env);if(!u)return json({authenticated:false,restricted:false});const now=Math.floor(Date.now()/1000),r=await env.DB.prepare("SELECT restriction_type,expires_at,reason,created_at FROM user_restrictions WHERE user_id=? AND (expires_at IS NULL OR expires_at>?)").bind(u.id,now).first();return json({authenticated:true,restricted:!!r,user:u,restriction:r?{type:r.restriction_type,expiresAt:r.expires_at,reason:r.reason,createdAt:r.created_at}:null})}
 if(p[0]==="auth"&&p[1]==="me"&&m==="GET"){const u=await getSession(req,env);return json(u?{authenticated:true,user:u}:{authenticated:false})}
 if(p[0]==="auth"&&p[1]==="logout"&&m==="POST"){const t=cookieToken(req);if(t)await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await hash(t)).run();return json({ok:true},200,{"set-cookie":clearCookie()})}
 const sessionUser=await getSession(req,env);if(sessionUser){const now=Math.floor(Date.now()/1000),restriction=await env.DB.prepare("SELECT restriction_type,expires_at,reason,created_at FROM user_restrictions WHERE user_id=? AND (expires_at IS NULL OR expires_at>?)").bind(sessionUser.id,now).first();if(restriction&&!(p[0]==="auth"&&p[1]==="access-state"))return json({error:"Account access is restricted.",restricted:true,restriction:{type:restriction.restriction_type,expiresAt:restriction.expires_at,reason:restriction.reason,createdAt:restriction.created_at}},423)}

 if(p[0]==="dumc"&&p[1]==="folder-name-overrides"&&p.length===2&&m==="GET"){
  try{
   const prefix="dumc_folder_name_override:";
   const rows=await env.DB.prepare("SELECT key,value FROM settings WHERE substr(key,1,?)=?").bind(prefix.length,prefix).all();
   const overrides={};
   for(const row of rows.results||[]){
    const id=String(row.key||"").slice(prefix.length);
    if(/^[A-Za-z0-9_-]{1,120}$/.test(id)&&typeof row.value==="string"&&row.value.length<=100)overrides[id]=displayDumcFolderName(row.value);
   }
   return json({overrides});
  }catch{return fail("Folder name overrides are unavailable.",503)}
 }
 if(p[0]==="dumc"&&p[1]==="browse"&&m==="GET"){
  const folderId=(u.searchParams.get("folder_id")||"").trim().slice(0,120)||null;
  const searchTerm=(u.searchParams.get("q")||"").trim().slice(0,100);
  const yearParam=(u.searchParams.get("year")||"").trim();
  if(yearParam&&yearParam!=="unknown"&&(!/^\d{4}$/.test(yearParam)||Number(yearParam)<1888||Number(yearParam)>2100))return fail("Invalid release year.",400);
  const requestedLimit=Number(u.searchParams.get("limit")||36),requestedOffset=Number(u.searchParams.get("offset")||0);
  const limit=Number.isFinite(requestedLimit)?Math.min(60,Math.max(1,Math.floor(requestedLimit))):36;
  const offset=Number.isFinite(requestedOffset)?Math.min(1000000,Math.max(0,Math.floor(requestedOffset))):0;
  try{
   const folders=await env.DB.prepare(`SELECT f.id,f.parent_id,COALESCE((SELECT value FROM settings WHERE key='dumc_folder_name_override:'||f.id),f.name) AS name,f.description,f.kind,f.sort_order,
    (SELECT COUNT(DISTINCT v.id) FROM videos v
      WHERE v.published=1 AND (
       EXISTS(SELECT 1 FROM dumc_movies dm WHERE dm.video_id=v.id AND
        (dm.original_language_folder_id=f.id OR dm.industry_folder_id=f.id OR dm.production_country_folder_id=f.id))
       OR EXISTS(SELECT 1 FROM dumc_movie_folder_assignments a WHERE a.video_id=v.id AND a.folder_id=f.id)
      )
    ) AS movie_count
    FROM dumc_folders f WHERE f.is_archived=0 ORDER BY f.parent_id,f.sort_order,name`).all();
   const byId=new Map((folders.results||[]).map(x=>[x.id,{...x,name:displayDumcFolderName(x.name),children:[]}]));
   const roots=[];
   for(const node of byId.values()){if(node.parent_id&&byId.has(node.parent_id))byId.get(node.parent_id).children.push(node);else if(!node.parent_id)roots.push(node);}
   let movieSql=`SELECT v.id,v.title,v.category,v.youtube_id,v.thumbnail_url,v.description,v.featured,v.release_date,v.created_at,
      dm.original_language_folder_id,dm.industry_folder_id,dm.production_country_folder_id,dm.release_year
     FROM videos v LEFT JOIN dumc_movies dm ON dm.video_id=v.id WHERE v.published=1`;
   const binds=[];
   if(searchTerm){movieSql+=" AND lower(v.title||' '||coalesce(v.description,'')||' '||coalesce(v.category,'')) LIKE ?";binds.push("%"+searchTerm.toLowerCase()+"%");}
   if(folderId==="ARCHIVED")return fail("Archived movies are not available in public browsing.",404);
   if(folderId==="FEATURED"){movieSql+=" AND v.featured=1";}
   else if(folderId==="UNCLASSIFIED"){movieSql+=" AND (dm.video_id IS NULL OR (dm.original_language_folder_id IS NULL AND dm.industry_folder_id IS NULL AND dm.production_country_folder_id IS NULL AND NOT EXISTS(SELECT 1 FROM dumc_movie_folder_assignments a WHERE a.video_id=v.id)))";}
   else if(/^YEAR_[0-9]{4}$/.test(folderId)){movieSql+=" AND dm.release_year=?";binds.push(Number(folderId.slice(5)));}
   else if(/^YEAR_[0-9]{4}S$/.test(folderId)){const decade=Number(folderId.slice(5,9));movieSql+=" AND dm.release_year BETWEEN ? AND ?";binds.push(decade,decade+9);}
   else if(folderId==="YEAR_BEFORE_1960"){movieSql+=" AND dm.release_year<1960";}
   else if(folderId==="YEAR_UNKNOWN_YEAR"){movieSql+=" AND dm.release_year IS NULL";}
   else if(folderId&&!["01_MOVIE_LIBRARY","ALL_MOVIES","DUMC","08_RELEASE_YEARS"].includes(folderId)){
    movieSql+=` AND EXISTS(
     WITH RECURSIVE descendants(id) AS (
      SELECT id FROM dumc_folders WHERE id=? AND is_archived=0
      UNION ALL SELECT f.id FROM dumc_folders f JOIN descendants d ON f.parent_id=d.id WHERE f.is_archived=0
     )
     SELECT 1 WHERE
      dm.original_language_folder_id IN (SELECT id FROM descendants)
      OR dm.industry_folder_id IN (SELECT id FROM descendants)
      OR dm.production_country_folder_id IN (SELECT id FROM descendants)
      OR EXISTS(SELECT 1 FROM dumc_movie_folder_assignments a WHERE a.video_id=v.id AND a.folder_id IN (SELECT id FROM descendants))
    )`;
    binds.push(folderId);
   }
   if(yearParam==="unknown"){movieSql+=" AND dm.release_year IS NULL";}
   else if(yearParam){movieSql+=" AND dm.release_year=?";binds.push(Number(yearParam));}
   movieSql+=" ORDER BY v.featured DESC,v.created_at DESC LIMIT ? OFFSET ?";
   binds.push(limit,offset);
   const movies=await env.DB.prepare(movieSql).bind(...binds).all();
   return json({system:"DUFS",version:"1.0.0",folders:roots,movies:movies.results||[],folder_id:folderId,year:yearParam||null,limit,offset});
  }catch{return fail("DUFS folder database is not installed yet. Apply the existing folder schema migration.",503)}
 }
 if(p[0]==="videos"&&m==="GET"){let r;try{r=await env.DB.prepare("SELECT id,title,category,category_slug,youtube_id,thumbnail_url,description,featured,published,release_date,rating,actor_name,actor_photo,storyline,runtime,cast_json,created_at FROM videos WHERE published=1 AND COALESCE(approval_status,'approved')='approved' ORDER BY featured DESC,sort_order ASC,created_at DESC").all();}catch(e){if(!/storyline|runtime|cast_json|no such column/i.test(String(e?.message||e)))throw e;r=await env.DB.prepare("SELECT id,title,category,category_slug,youtube_id,thumbnail_url,description,featured,published,release_date,rating,actor_name,actor_photo,created_at FROM videos WHERE published=1 AND COALESCE(approval_status,'approved')='approved' ORDER BY featured DESC,sort_order ASC,created_at DESC").all();}for(const v of (r.results||[])){try{v.cast=v.cast_json?JSON.parse(v.cast_json):[]}catch{v.cast=[]}}const rows=r.results||[];if(rows.length){try{const links=await env.DB.prepare("SELECT video_id,quality,url,sort_order FROM video_links WHERE video_id IN ("+rows.map(()=>"?").join(",")+") ORDER BY video_id,sort_order").bind(...rows.map(x=>x.id)).all();const byId={};for(const l of (links.results||[])){(byId[l.video_id]=byId[l.video_id]||[]).push({quality:l.quality,url:l.url});}for(const v of rows)v.video_links=byId[v.id]||[];}catch(e){console.warn("video_links lookup failed",String(e?.message||e));}}return json(rows)}
 if(p[0]==="categories"&&m==="GET"){const r=await env.DB.prepare("SELECT id,slug,name,sort_order FROM categories ORDER BY sort_order,name").all();return json((r.results||[]).map(c=>({...c,slug:c.slug||String(c.name||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")})))}
 if(p[0]==="settings"&&m==="GET")return json(await settings(env));
 if(p[0]==="site-ui-preferences"&&p.length===1&&m==="GET"){
  const row=await env.DB.prepare("SELECT value FROM settings WHERE key='ui_customization_config'").first();let preferences={...DEFAULT_UI_PREFERENCES};
  try{const config=JSON.parse(row?.value||"null");if(config?.site&&plainObject(config.site))preferences=normalizeUiPreferences(config.site)}catch{}
  return json({preferences});
 }
 if(p[0]==="poster-search"&&m==="GET"){const user=await getSession(req,env);if(!user||!["owner","admin","moderator"].includes(user.role))return fail("শুধু Admin ও Owner পোস্টার খুঁজতে পারবেন।",403);const q=(u.searchParams.get("q")||"").trim().slice(0,80);if(q.length<2)return fail("সিনেমার নাম লিখুন।",400);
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
  return json({ok:true,found:true,title:det.title||title,year:year||(det.release_date?det.release_date.slice(0,4):""),poster:det.poster_path?("https://image.tmdb.org/t/p/w500"+det.poster_path):"",overview:det.overview||"",cast})}
 if(p[0]==="home-sections"&&m==="GET"){const user=await getSession(req,env);const isOwner=Boolean(user&&user.role==="owner");const r=await env.DB.prepare(isOwner?"SELECT id,title,sort_by,sort_dir,categories,card_limit,sort_order,visible FROM home_sections ORDER BY sort_order ASC":"SELECT id,title,sort_by,sort_dir,categories,card_limit,sort_order,visible FROM home_sections WHERE visible=1 ORDER BY sort_order ASC").all();return json((r.results||[]).map(x=>({...x,categories:safeJSON(x.categories,["all"])})))}
 if(p[0]==="home-sections"&&m==="POST"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner হোমপেজ সেকশন তৈরি করতে পারবেন।",403);const d=await readBody(req),v=sectionOK(d);if(!v)return fail("সেকশনের টাইটেল প্রয়োজন (সর্বোচ্চ ৬০ অক্ষর)।");const id=crypto.randomUUID(),now=Math.floor(Date.now()/1000);const mx=await env.DB.prepare("SELECT COALESCE(MAX(sort_order),0) AS n FROM home_sections").first();await env.DB.prepare("INSERT INTO home_sections(id,title,sort_by,sort_dir,categories,card_limit,sort_order,visible,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(id,v.title,v.sort_by,v.sort_dir,v.categories,v.card_limit,Number(mx.n)+1,v.visible,now,now).run();return json({ok:true,id},201)}
 if(p[0]==="home-sections"&&p.length===2&&m==="PUT"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner হোমপেজ সেকশন এডিট করতে পারবেন।",403);const d=await readBody(req),v=sectionOK(d);if(!v)return fail("সেকশনের টাইটেল প্রয়োজন (সর্বোচ্চ ৬০ অক্ষর)।");const sets=["title=?","sort_by=?","sort_dir=?","categories=?","card_limit=?","visible=?"],vals=[v.title,v.sort_by,v.sort_dir,v.categories,v.card_limit,v.visible];if(Number.isFinite(Number(d.sort_order))){sets.push("sort_order=?");vals.push(Math.floor(Number(d.sort_order)));}sets.push("updated_at=?");vals.push(Math.floor(Date.now()/1000));const r=await env.DB.prepare("UPDATE home_sections SET "+sets.join(",")+" WHERE id=?").bind(...vals,p[1]).run();return r.meta.changes?json({ok:true}):fail("সেকশন পাওয়া যায়নি।",404)}
 if(p[0]==="home-sections"&&p.length===2&&m==="DELETE"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner হোমপেজ সেকশন ডিলিট করতে পারবেন।",403);const r=await env.DB.prepare("DELETE FROM home_sections WHERE id=?").bind(p[1]).run();return r.meta.changes?json({ok:true}):fail("সেকশন পাওয়া যায়নি।",404)}
 // Add Tab (2026-12-05): owner-managed strip tabs. GET is public (guests see
 // visible tabs only; the owner sees all, including hidden ones). POST/PUT/
 // DELETE are owner-only. "All" and "Movies" are NOT rows here — they stay
 // hardcoded in app.js renderCategoryTabs. Deleting a tab removes ONLY the tab
 // row; videos and categories are never touched. Creating/editing a filter tab
 // also INSERT OR IGNOREs its category into categories, so videos can be
 // assigned to it in Upload Studio right away.
 if(p[0]==="tabs"&&m==="GET"){const user=await getSession(req,env);const isOwner=Boolean(user&&user.role==="owner");const r=await env.DB.prepare(isOwner?"SELECT id,label,kind,target,icon,sort_order,visible FROM tabs ORDER BY sort_order ASC, id ASC":"SELECT id,label,kind,target,icon,sort_order,visible FROM tabs WHERE visible=1 ORDER BY sort_order ASC, id ASC").all();return json((r.results||[]).map(tabRow))}
 if(p[0]==="tabs"&&m==="POST"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner ট্যাব তৈরি করতে পারবেন।",403);const d=await readBody(req),v=tabOK(d);if(!v)return fail("ট্যাবের নাম (সর্বোচ্চ ৫০ অক্ষর) এবং সঠিক টার্গেট প্রয়োজন।",400);const id=crypto.randomUUID(),now=Math.floor(Date.now()/1000);const order=v.sort_order!==null?v.sort_order:Number((await env.DB.prepare("SELECT COALESCE(MAX(sort_order),0) AS n FROM tabs").first()).n)+1;await env.DB.prepare("INSERT INTO tabs(id,label,kind,target,icon,sort_order,visible,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(id,v.label,v.kind,v.target,v.icon,order,v.visible,now,now).run();if(v.kind==="filter"){await env.DB.prepare("INSERT OR IGNORE INTO categories(id,name,owner_id,sort_order) VALUES(?,?,?,?)").bind(crypto.randomUUID(),v.target,user.id,Date.now()).run();}return json({ok:true,id},201)}
 if(p[0]==="tabs"&&p.length===2&&m==="PUT"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner ট্যাব এডিট করতে পারবেন।",403);const d=await readBody(req),v=tabOK(d);if(!v)return fail("ট্যাবের নাম (সর্বোচ্চ ৫০ অক্ষর) এবং সঠিক টার্গেট প্রয়োজন।",400);const sets=["label=?","kind=?","target=?","icon=?","visible=?"],vals=[v.label,v.kind,v.target,v.icon,v.visible];if(v.sort_order!==null){sets.push("sort_order=?");vals.push(v.sort_order);}sets.push("updated_at=?");vals.push(Math.floor(Date.now()/1000));const r=await env.DB.prepare("UPDATE tabs SET "+sets.join(",")+" WHERE id=?").bind(...vals,p[1]).run();if(!r.meta.changes)return fail("ট্যাব পাওয়া যায়নি।",404);if(v.kind==="filter"){await env.DB.prepare("INSERT OR IGNORE INTO categories(id,name,owner_id,sort_order) VALUES(?,?,?,?)").bind(crypto.randomUUID(),v.target,user.id,Date.now()).run();}return json({ok:true})}
 if(p[0]==="tabs"&&p.length===2&&m==="DELETE"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner ট্যাব ডিলিট করতে পারবেন।",403);const r=await env.DB.prepare("DELETE FROM tabs WHERE id=?").bind(p[1]).run();return r.meta.changes?json({ok:true}):fail("ট্যাব পাওয়া যায়নি।",404)}
 // Mini audio player (2026-12-04): playlist tracks + remembered play/pause.
 // Owner star ranking (2026-12-04): audio_tracks.rank (NULL = unranked, 1/2/3 =
 // top 3). GET returns play order (rank 1, 2, 3 first, then unranked by
 // sort_order); POST /api/audio-tracks/rank is owner-only and keeps each rank
 // unique (assigning a rank clears it from any other song).
 // Existing D1 rows retain owner-managed metadata, active state and ordering;
 // root-level MP3s in the GitHub /audio/ folder are discovered and merged at read time.
 // Ranked new discoveries are materialized in D1 so their Owner-assigned rank persists.
 if(p[0]==="audio-tracks"&&m==="GET"){
  const [rows,catalog]=await Promise.all([
   env.DB.prepare("SELECT id,title,artist,url,rank,sort_order,active FROM audio_tracks ORDER BY CASE WHEN rank IS NULL THEN 1 ELSE 0 END, rank ASC, sort_order ASC").all(),
   githubAudioCatalog(u.origin)
  ]);
  return json({tracks:mergeAudioTracks(rows.results||[],catalog,u.origin)});
 }
 if(p[0]==="audio-tracks"&&p.length===2&&p[1]==="rank"&&m==="POST"){
  const user=await getSession(req,env);
  if(!user||user.role!=="owner")return fail("শুধু Owner গানের র‍্যাঙ্ক বদলাতে পারবেন।",403);
  const d=await readBody(req);
  if(typeof d?.id!=="string"||!d.id)return fail("ট্র্যাক ID প্রয়োজন।",400);
  const rank=d.rank===null?null:(d.rank===1||d.rank===2||d.rank===3?d.rank:null);
  if(d.rank!==null&&rank===null)return fail("rank 1, 2, 3 অথবা null দিন।",400);
  let targetId=d.id;
  let row=await env.DB.prepare("SELECT id FROM audio_tracks WHERE id=?").bind(d.id).first();
  if(!row){
   const catalog=await githubAudioCatalog(u.origin);
   const file=catalog.find(track=>track.id===d.id);
   if(!file)return fail("ট্র্যাক পাওয়া যায়নি।",404);
   const existingRows=await env.DB.prepare("SELECT id,url,active FROM audio_tracks").all();
   const path=canonicalAudioPath(file.url,u.origin);
   const matching=(existingRows.results||[]).find(track=>canonicalAudioPath(track.url,u.origin)===path);
   if(matching){
    if(Number(matching.active)!==1)return fail("ট্র্যাক পাওয়া যায়নি।",404);
    targetId=matching.id;
   }else{
    const max=await env.DB.prepare("SELECT COALESCE(MAX(sort_order),0) AS n FROM audio_tracks").first();
    const sortOrder=Math.floor(Number(max?.n)||0)+1;
    await env.DB.prepare("INSERT OR IGNORE INTO audio_tracks(id,title,artist,url,sort_order,active) VALUES(?,?,?,?,?,1)").bind(file.id,file.title,file.artist,file.url,sortOrder).run();
    row=await env.DB.prepare("SELECT id FROM audio_tracks WHERE id=?").bind(file.id).first();
    if(!row)return fail("ট্র্যাকটি সংরক্ষণ করা যায়নি।",500);
    targetId=file.id;
   }
  }
  if(rank!==null){await env.DB.prepare("UPDATE audio_tracks SET rank=NULL WHERE rank=? AND id!=?").bind(rank,targetId).run();}
  await env.DB.prepare("UPDATE audio_tracks SET rank=? WHERE id=?").bind(rank,targetId).run();
  return json({ok:true});
 }
 if(p[0]==="audio-tracks"&&m==="POST"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner অডিও ট্র্যাক যোগ করতে পারবেন।",403);const d=await readBody(req);if(!textOK(d?.title,120)||typeof d?.url!=="string"||!d.url.trim()||d.url.length>2000)return fail("ট্র্যাকের টাইটেল এবং URL প্রয়োজন।",400);try{const u2=new URL(d.url.trim());if(!["http:","https:"].includes(u2.protocol))return fail("ট্র্যাক URL সঠিক নয়।",400)}catch{return fail("ট্র্যাক URL সঠিক নয়।",400)}const id=crypto.randomUUID();await env.DB.prepare("INSERT INTO audio_tracks(id,title,artist,url,sort_order,active) VALUES(?,?,?,?,?,1)").bind(id,d.title.trim(),String(d.artist||"").trim().slice(0,120),d.url.trim(),Number.isInteger(d.sort_order)?d.sort_order:Math.floor(Date.now()/1000)).run();return json({ok:true,id},201)}
 if(p[0]==="audio-tracks"&&m==="PUT"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner অডিও ট্র্যাক এডিট করতে পারবেন।",403);const d=await readBody(req);if(typeof d?.id!=="string"||!d.id)return fail("ট্র্যাক ID প্রয়োজন।",400);const sets=[],vals=[];if(d.title!==undefined){if(!textOK(d.title,120))return fail("টাইটেল ১–১২০ অক্ষরের মধ্যে দিন।",400);sets.push("title=?");vals.push(d.title.trim());}if(d.artist!==undefined){if(typeof d.artist!=="string")return fail("Artist সঠিক নয়।",400);sets.push("artist=?");vals.push(d.artist.slice(0,120));}if(d.url!==undefined){if(typeof d.url!=="string"||!d.url.trim()||d.url.length>2000)return fail("ট্র্যাক URL সঠিক নয়।",400);try{const u2=new URL(d.url.trim());if(!["http:","https:"].includes(u2.protocol))return fail("ট্র্যাক URL সঠিক নয়।",400)}catch{return fail("ট্র্যাক URL সঠিক নয়।",400)}sets.push("url=?");vals.push(d.url.trim());}if(d.sort_order!==undefined){if(!Number.isInteger(d.sort_order))return fail("sort_order সঠিক নয়।",400);sets.push("sort_order=?");vals.push(d.sort_order);}if(d.active!==undefined){sets.push("active=?");vals.push(d.active?1:0);}if(!sets.length)return fail("পরিবর্তনের কিছু নেই।",400);const r=await env.DB.prepare("UPDATE audio_tracks SET "+sets.join(",")+" WHERE id=?").bind(...vals,d.id).run();return r.meta.changes?json({ok:true}):fail("ট্র্যাক পাওয়া যায়নি।",404)}
 if(p[0]==="audio-tracks"&&m==="DELETE"){const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner অডিও ট্র্যাক ডিলিট করতে পারবেন।",403);const d=await readBody(req);if(typeof d?.id!=="string"||!d.id)return fail("ট্র্যাক ID প্রয়োজন।",400);const r=await env.DB.prepare("DELETE FROM audio_tracks WHERE id=?").bind(d.id).run();return r.meta.changes?json({ok:true}):fail("ট্র্যাক পাওয়া যায়নি।",404)}
 // User settings (2026-12-14): logged-in only. Guests keep settings on
 // their own device (localStorage) — no guest server storage/load.
 if(p[0]==="user-settings"&&p.length===1){
  const user=await getSession(req,env);if(!user)return fail("Login required.",401);
  if(m==="GET"){let row=null;try{row=await env.DB.prepare("SELECT settings_json FROM user_settings WHERE user_id=?").bind(user.id).first();}catch{return json({settings:null,needsMigration:true})}let settings=null;try{settings=row?JSON.parse(row.settings_json):null;}catch{}return json({settings});}
  if(m==="POST"){const d=await readBody(req);const settings=d?.settings;if(!settings||typeof settings!=="object"||Array.isArray(settings))return fail("Settings object required.",400);const encoded=JSON.stringify(settings);if(new TextEncoder().encode(encoded).length>65536)return fail("Settings are too large.",400);if(/(password|passwd|token|secret|otp|credential|api_?key)/i.test(encoded.replace(/"[^"]*":/g,m2=>m2))&&/"(password|passwd|token|secret|otp|credential|api_?key)"\s*:/i.test(encoded))return fail("Secrets cannot be stored in settings.",400);try{await env.DB.prepare("INSERT INTO user_settings(user_id,settings_json,updated_at) VALUES(?,?,datetime('now')) ON CONFLICT(user_id) DO UPDATE SET settings_json=excluded.settings_json,updated_at=datetime('now')").bind(user.id,encoded).run();}catch{return fail("Settings storage is not installed yet. Apply migration 0025.",503)}return json({ok:true});}
  if(m==="DELETE"){try{await env.DB.prepare("DELETE FROM user_settings WHERE user_id=?").bind(user.id).run();}catch{}return json({ok:true});}
 }
 if(p[0]==="audio-pref"&&m==="GET"){const key=await audioPrefKey(req,env);const row=await env.DB.prepare("SELECT playing,position,volume,track_id FROM audio_prefs WHERE key=?").bind(key).first();return json(row?{playing:row.playing===1,position:Number(row.position)||0,volume:Number(row.volume)||0,track_id:row.track_id||null}:{playing:true,position:0,volume:0.8,track_id:null})}
 if(p[0]==="audio-pref"&&m==="POST"){const d=await readBody(req);if(!d||typeof d!=="object"||Array.isArray(d))return fail("Audio preference object required.",400);if(!(d.playing===true||d.playing===false||d.playing===0||d.playing===1))return fail("playing must be true/false or 0/1.",400);const pos=Number(d.position);if(!Number.isFinite(pos)||pos<0)return fail("position must be a number >= 0.",400);const vol=Number(d.volume);if(!Number.isFinite(vol)||vol<0||vol>1)return fail("volume must be a number between 0 and 1.",400);if(!(d.track_id===null||d.track_id===undefined||(typeof d.track_id==="string"&&d.track_id.length<=120)))return fail("track_id must be a string or null.",400);const key=await audioPrefKey(req,env);await env.DB.prepare("INSERT INTO audio_prefs(key,playing,position,volume,track_id,updated_at) VALUES(?,?,?,?,?,datetime('now')) ON CONFLICT(key) DO UPDATE SET playing=excluded.playing,position=excluded.position,volume=excluded.volume,track_id=excluded.track_id,updated_at=datetime('now')").bind(key,d.playing===true||d.playing===1?1:0,pos,vol,d.track_id||null).run();return json({ok:true})}
 // Color Hacker (2026-12-05): owner-managed live theme. Tokens live in D1
 // site_theme (one row per mode) and theme_presets (saved named themes).
 // GET /api/theme is public (the page paints from it); all writes are owner-only.
 // Defaults below MUST match the live CSS (site-shell.css site-shell-65) and the
 // D1 seed rows; GET falls back to them when a mode has no row.
 const THEME_TOKENS=["accent","accent2","bg","ink","badge_bg","border","success","danger","warning","info","heart_start","heart_end","star_gold","star_silver","star_bronze","hover"];
 const THEME_DEFAULTS={
  dark:{accent:"#FF1717",accent2:"#FF1742",bg:"#0D0D0D",ink:"#F3F0ED",badge_bg:"rgba(10,10,14,.78)",border:"rgba(235,238,245,.10)",success:"#16a34a",danger:"#ef8383",warning:"#dfbd8d",info:"#3b82f6",heart_start:"#FF4D8D",heart_end:"#E01135",star_gold:"#FFD700",star_silver:"#C0C0C0",star_bronze:"#CD7F32",hover:"#F3F0ED"}
 };
 function themeColorOK(v){
  if(typeof v!=="string")return false;
  const s=v.trim();
  if(/^#[0-9a-f]{3}$/i.test(s)||/^#[0-9a-f]{6}$/i.test(s))return true;
  const m=/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(0|1|0?\.\d+)\s*)?\)$/i.exec(s);
  if(!m)return false;
  return +m[1]<=255&&+m[2]<=255&&+m[3]<=255;
 }
 function themeTokensOK(d){
  if(!d||typeof d!=="object"||Array.isArray(d))return null;
  const out={};
  for(const k of Object.keys(d)){
   if(!THEME_TOKENS.includes(k)||!themeColorOK(d[k]))return null;
   out[k]=String(d[k]).trim();
  }
  return out;
 }
 function themeParseTokens(v,fb){
  try{const x=JSON.parse(v);if(!x||typeof x!=="object"||Array.isArray(x))return {...fb};const clean=themeTokensOK(x);return clean?{...fb,...clean}:{...fb}}catch{return {...fb}}
 }
 if(p[0]==="theme"&&p.length===1&&m==="GET"){
  const row=await env.DB.prepare("SELECT tokens FROM site_theme WHERE mode='dark'").first();
  return json({dark:themeParseTokens(row?.tokens,THEME_DEFAULTS.dark)});
 }
 if(p[0]==="theme"&&p.length===1&&m==="POST"){
  const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner থিম পরিবর্তন করতে পারবেন।",403);
  const d=await readBody(req);
  if(d?.mode!=="dark")return fail("mode 'dark' is required.",400);
  const clean=themeTokensOK(d?.tokens);
  if(!clean||!Object.keys(clean).length)return fail("কমপক্ষে একটি সঠিক রং দিন।",400);
  const row=await env.DB.prepare("SELECT tokens FROM site_theme WHERE mode='dark'").first();
  const merged={...THEME_DEFAULTS.dark,...themeParseTokens(row?.tokens,THEME_DEFAULTS.dark),...clean};
  const now=new Date().toISOString();
  await env.DB.prepare("INSERT INTO site_theme(mode,tokens,updated_at) VALUES('dark',?,?) ON CONFLICT(mode) DO UPDATE SET tokens=excluded.tokens,updated_at=excluded.updated_at").bind(JSON.stringify(merged),now).run();
  return json({ok:true,mode:"dark",tokens:merged});
 }
 if(p[0]==="theme"&&p[1]==="presets"&&p.length===2&&m==="GET"){
  const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner থিম প্রিসেট দেখতে পারবেন।",403);
  const rows=await env.DB.prepare("SELECT id,name,mode,tokens,created_at FROM theme_presets WHERE mode='dark' ORDER BY name").all();
  return json({presets:(rows.results||[]).map(r=>({id:r.id,name:r.name,mode:"dark",tokens:themeParseTokens(r.tokens,THEME_DEFAULTS.dark),created_at:r.created_at}))});
 }
 if(p[0]==="theme"&&p[1]==="presets"&&p.length===2&&m==="POST"){
  const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner থিম প্রিসেট সেভ করতে পারবেন।",403);
  const d=await readBody(req);
  if(!textOK(d?.name,60))return fail("প্রিসেটের নাম ১–৬০ অক্ষরের মধ্যে দিন।",400);
  if(d?.mode!=="dark")return fail("mode 'dark' is required.",400);
  const clean=themeTokensOK(d?.tokens);
  if(!clean||!Object.keys(clean).length)return fail("কমপক্ষে একটি সঠিক রং দিন।",400);
  const merged={...THEME_DEFAULTS.dark,...clean},id="preset-"+crypto.randomUUID(),now=new Date().toISOString();
  await env.DB.prepare("INSERT INTO theme_presets(id,name,mode,tokens,created_at) VALUES(?,?,'dark',?,?)").bind(id,d.name.trim(),JSON.stringify(merged),now).run();
  return json({ok:true,id,name:d.name.trim(),mode:"dark",tokens:merged},201);
 }
 if(p[0]==="theme"&&p[1]==="presets"&&p.length===3&&m==="DELETE"){
  const user=await getSession(req,env);if(!user||user.role!=="owner")return fail("শুধু Owner থিম প্রিসেট ডিলিট করতে পারবেন।",403);
  const r=await env.DB.prepare("DELETE FROM theme_presets WHERE id=?").bind(p[2]).run();
  return r.meta.changes?json({ok:true}):fail("প্রিসেট পাওয়া যায়নি।",404);
 }

 if(p[0]==="analytics"&&p[1]==="event"&&p.length===2&&m==="POST"){const d=await readBody(req),allowed=new Set(["home","browse","references","articles","books","admin","overview","videos","categories","site","admins"]);if(!allowed.has(d?.tab))return fail("Invalid analytics tab.",400);await env.DB.prepare("INSERT INTO analytics_events(tab,created_at) VALUES(?,?)").bind(d.tab,Math.floor(Date.now()/1000)).run();return json({ok:true},201)}
 if(p[0]==="public-profile"&&p.length===1&&m==="GET"){
  const uname=String(u.searchParams.get("u")||"").trim().toLowerCase();
  if(!/^[a-z0-9_.-]{2,40}$/.test(uname))return fail("User not found.",404);
  const row=await env.DB.prepare("SELECT u.id,u.username,u.role,u.created_at,up.full_name,up.bio,up.location,up.avatar_key,up.updated_at AS avatar_updated FROM users u LEFT JOIN user_profiles up ON up.user_id=u.id WHERE lower(u.username)=?").bind(uname).first();
  if(!row)return fail("User not found.",404);
  const ups=(await env.DB.prepare("SELECT id,title,thumbnail_url,rating,release_date,created_at FROM videos WHERE owner_id=? AND published=1 AND approval_status='approved' ORDER BY created_at DESC LIMIT 30").bind(row.id).all()).results||[];
  return json({user:{id:row.id,username:row.username,role:row.role||"user",name:String(row.full_name||"").trim()||row.username,bio:row.bio||"",location:row.location||"",joined:Number(row.created_at)||0,avatar_url:row.avatar_key?"/api/admin/users/"+encodeURIComponent(row.id)+"/avatar?v="+Number(row.avatar_updated||0):null},uploads:ups});
 }
 if(p[0]==="profile"){
  const session=await getSession(req,env);if(!session)return fail("Login required.",401);
  if(p.length===1&&m==="GET"){
   const profile=await env.DB.prepare("SELECT full_name,bio,date_of_birth,gender,location,avatar_key,created_at,updated_at FROM user_profiles WHERE user_id=?").bind(session.id).first();
   return json({profile:profile?{...profile,avatar_url:profile.avatar_key?"/api/profile/avatar?v="+profile.updated_at:null}:{full_name:"",bio:"",date_of_birth:"",gender:"",location:"",avatar_url:null}});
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
   const fullName=String(d?.full_name||"").trim(),bio=String(d?.bio||"").trim(),dob=String(d?.date_of_birth||""),gender=String(d?.gender||""),location=String(d?.location||"").trim();
   if(!fullName||fullName.length>100)return fail("Full name ১–১০০ অক্ষরের মধ্যে দিন।",400);
   if(bio.length>500||location.length>120)return fail("Bio অথবা Location নির্ধারিত সীমা অতিক্রম করেছে।",400);
   if(dob&&!/^\d{4}-\d{2}-\d{2}$/.test(dob))return fail("Date of birth সঠিক নয়।",400);
   if(gender&&!["female","male","non_binary","prefer_not_to_say"].includes(gender))return fail("Gender option সঠিক নয়।",400);
   const now=Math.floor(Date.now()/1000),existing=await env.DB.prepare("SELECT avatar_key,created_at FROM user_profiles WHERE user_id=?").bind(session.id).first();
   let avatarKey=existing?.avatar_key||null;
   if((d?.remove_avatar===true||d?.avatar_data_url)&&!env.PROFILE_ASSETS)return fail("Profile image storage is not configured. Configure the PROFILE_ASSETS R2 binding.",503);
   if(d?.remove_avatar===true)avatarKey=null;
   if(d?.avatar_data_url){
    const match=String(d.avatar_data_url).match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
    if(!match)return fail("Profile picture হিসেবে JPEG, PNG অথবা WebP ফাইল দিন।",400);
    let binary;try{binary=atob(match[2])}catch{return fail("Profile picture data invalid.",400)}
    if(binary.length>2*1024*1024)return fail("Profile picture সর্বোচ্চ 2 MB হতে পারবে।",413);
    if(binary.length===0)return fail("Profile picture খালি।",400);
    const key="profiles/"+session.id+"/avatar";
    await env.PROFILE_ASSETS.put(key,match[2],{metadata:{contentType:match[1]}});
    avatarKey=key;
   }
   await env.DB.prepare("INSERT INTO user_profiles(user_id,full_name,bio,date_of_birth,gender,location,avatar_key,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name,bio=excluded.bio,date_of_birth=excluded.date_of_birth,gender=excluded.gender,location=excluded.location,avatar_key=excluded.avatar_key,updated_at=excluded.updated_at").bind(session.id,fullName,bio,dob,gender,location,avatarKey,existing?.created_at||now,now).run();
   if(existing?.avatar_key&&avatarKey!==existing.avatar_key)await env.PROFILE_ASSETS.delete(existing.avatar_key).catch(()=>{});
   return json({ok:true,profile:{full_name:fullName,bio,date_of_birth:dob,gender,location,avatar_url:avatarKey?"/api/profile/avatar?v="+now:null}});
  }
  return fail("Profile route not found.",404);
 }
 /* Messages (0019, 2026-12-12): direct messages between site users.
   Any signed-in user can send; Live Users "Send Message", Inbox, /messages. */
 if(p[0]==="messages"&&!p[1]&&m==="POST"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in to send messages.",401);
  const d=await readBody(req),to=String(d?.recipient_id||"").trim(),body=String(d?.body||"").trim();
  if(!to)return fail("Choose who to message.",400);
  if(to===user.id)return fail("You cannot message yourself.",400);
  if(!body||body.length>2000)return fail("Write a message (up to 2000 characters).",400);
  const peer=await env.DB.prepare("SELECT id FROM users WHERE id=?").bind(to).first();
  if(!peer)return fail("That user was not found.",404);
  const blk=await env.DB.prepare("SELECT blocked FROM conversation_flags WHERE (user_id=? AND peer_id=?) OR (user_id=? AND peer_id=?)").bind(user.id,to,to,user.id).all();
  if((blk.results||[]).some(r=>r.blocked))return fail("You can't message this user.",403);
  const replyTo=String(d?.reply_to_id||"").trim()||null;
  if(replyTo){
   const orig=await env.DB.prepare("SELECT id FROM messages WHERE id=? AND ((sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?))").bind(replyTo,user.id,to,to,user.id).first();
   if(!orig)return fail("That message was not found.",400);
  }
  const id=crypto.randomUUID(),now=Math.floor(Date.now()/1000);
  await env.DB.prepare("INSERT INTO messages(id,sender_id,recipient_id,body,created_at,read_at,reply_to_id) VALUES(?,?,?,?,?,NULL,?)").bind(id,user.id,to,body,now,replyTo).run();await env.DB.prepare("UPDATE conversation_flags SET archived=0 WHERE user_id=? AND peer_id=?").bind(to,user.id).run();
  return json({ok:true,id,created_at:now},201);
 }
 if(p[0]==="messages"&&p[1]==="conversations"&&m==="GET"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const rows=(await env.DB.prepare("SELECT id,sender_id,recipient_id,body,created_at,read_at FROM messages WHERE sender_id=? OR recipient_id=? ORDER BY created_at DESC LIMIT 200").bind(user.id,user.id).all()).results||[];
  const peerIds=[...new Set(rows.map(r=>r.sender_id===user.id?r.recipient_id:r.sender_id))];
  const peers={};
  if(peerIds.length){
   const pr=(await env.DB.prepare("SELECT u.id,u.username,u.role,up.full_name,up.avatar_key,up.updated_at AS avatar_updated FROM users u LEFT JOIN user_profiles up ON up.user_id=u.id WHERE u.id IN ("+peerIds.map(()=>"?").join(",")+")").bind(...peerIds).all()).results||[];
   for(const x of pr)peers[x.id]=x;
  }
  const flags={};
  {const fr=(await env.DB.prepare("SELECT peer_id,muted,archived,blocked FROM conversation_flags WHERE user_id=?").bind(user.id).all()).results||[];for(const x of fr)flags[x.peer_id]=x;}
  const convs=[];
  for(const r of rows){
   const pid=r.sender_id===user.id?r.recipient_id:r.sender_id;
   let c=convs.find(x=>x.peer_id===pid);
   if(!c){const px=peers[pid]||{},fl=flags[pid]||{};c={muted:!!fl.muted,archived:!!fl.archived,blocked:!!fl.blocked,peer_id:pid,peer_name:String(px.full_name||"").trim()||px.username||"User",peer_username:px.username||"",peer_role:px.role||"user",peer_avatar_url:px.avatar_key?"/api/admin/users/"+encodeURIComponent(pid)+"/avatar?v="+Number(px.avatar_updated||0):null,last_body:r.body,last_at:Number(r.created_at),last_sender_id:r.sender_id,unread:0};convs.push(c);}
   if(r.recipient_id===user.id&&!r.read_at)c.unread++;
  }
  return json({conversations:convs.filter(c=>!c.archived)});
 }
 if(p[0]==="messages"&&p[1]==="thread"&&m==="GET"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const peerId=(u.searchParams.get("with")||"").trim();
  if(!peerId)return fail("Choose a conversation.",400);
  const peer=await env.DB.prepare("SELECT u.id,u.username,u.role,up.full_name,up.avatar_key,up.updated_at AS avatar_updated FROM users u LEFT JOIN user_profiles up ON up.user_id=u.id WHERE u.id=?").bind(peerId).first();
  if(!peer)return fail("That user was not found.",404);
  const now=Math.floor(Date.now()/1000);
  await env.DB.prepare("UPDATE messages SET read_at=? WHERE recipient_id=? AND sender_id=? AND read_at IS NULL").bind(now,user.id,peerId).run();
  const rows=(await env.DB.prepare("SELECT id,sender_id,body,created_at,read_at,reply_to_id FROM messages WHERE (sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?) ORDER BY created_at ASC LIMIT 200").bind(user.id,peerId,peerId,user.id).all()).results||[];
  const mids=rows.map(r=>r.id);
  let reactById={};
  if(mids.length){const rr=(await env.DB.prepare("SELECT message_id,emoji,user_id FROM message_reactions WHERE message_id IN ("+mids.map(()=>" ? ").join(",").replace(/ /g,"")+")").bind(...mids).all()).results||[];for(const x of rr){(reactById[x.message_id]=reactById[x.message_id]||[]).push(x);}}
  const replyIds=[...new Set(rows.map(r=>r.reply_to_id).filter(Boolean))];
  let replyById={};
  if(replyIds.length){const rp=(await env.DB.prepare("SELECT m.id,m.body,m.sender_id,u.username,up.full_name FROM messages m LEFT JOIN users u ON u.id=m.sender_id LEFT JOIN user_profiles up ON up.user_id=m.sender_id WHERE m.id IN ("+replyIds.map(()=>" ? ").join(",").replace(/ /g,"")+")").bind(...replyIds).all()).results||[];for(const x of rp)replyById[x.id]=x;}
  return json({peer:{id:peer.id,name:String(peer.full_name||"").trim()||peer.username||"User",username:peer.username||"",role:peer.role||"user",avatar_url:peer.avatar_key?"/api/admin/users/"+encodeURIComponent(peer.id)+"/avatar?v="+Number(peer.avatar_updated||0):null},messages:rows.map(r=>{const rs=reactById[r.id]||[];const counts={};for(const x of rs)counts[x.emoji]=(counts[x.emoji]||0)+1;const reactions=Object.entries(counts).map(([emoji,count])=>({emoji,count,mine:rs.some(x=>x.user_id===user.id&&x.emoji===emoji)}));const rp=r.reply_to_id?replyById[r.reply_to_id]:null;return {id:r.id,sender_id:r.sender_id,body:r.body,created_at:Number(r.created_at),read_at:r.read_at?Number(r.read_at):null,reply:rp?{body:rp.body,sender_id:rp.sender_id,sender_name:String(rp.full_name||"").trim()||rp.username||"User"}:null,reactions};})});
 }
 if(p[0]==="messages"&&p[1]==="unread-count"&&m==="GET"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const n=await env.DB.prepare("SELECT COUNT(*) AS n FROM messages m WHERE m.recipient_id=? AND m.read_at IS NULL AND NOT EXISTS (SELECT 1 FROM conversation_flags f WHERE f.user_id=m.recipient_id AND f.peer_id=m.sender_id AND (f.muted=1 OR f.blocked=1))").bind(user.id).first();
  return json({unread:Number(n?.n||0)});
 }
 /* Messages (0021): chat row menu actions (Facebook exact copy). */
 if(p[0]==="messages"&&p[1]==="conversation-action"&&m==="POST"){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const d=await readBody(req),peerId=String(d?.peer_id||"").trim(),action=String(d?.action||"").trim();
  if(!peerId||peerId===user.id)return fail("Choose a conversation.",400);
  const peer=await env.DB.prepare("SELECT id FROM users WHERE id=?").bind(peerId).first();
  if(!peer)return fail("That user was not found.",404);
  const now=Math.floor(Date.now()/1000);
  const setFlag=async(col,val)=>{await env.DB.prepare("INSERT INTO conversation_flags(user_id,peer_id,"+col+",updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id,peer_id) DO UPDATE SET "+col+"=excluded."+col+",updated_at=excluded.updated_at").bind(user.id,peerId,val,now).run();};
  if(action==="mark-unread"){await env.DB.prepare("UPDATE messages SET read_at=NULL WHERE id=(SELECT id FROM messages WHERE recipient_id=? AND sender_id=? ORDER BY created_at DESC LIMIT 1)").bind(user.id,peerId).run();}
  else if(action==="mark-read"){await env.DB.prepare("UPDATE messages SET read_at=? WHERE recipient_id=? AND sender_id=? AND read_at IS NULL").bind(now,user.id,peerId).run();}
  else if(action==="mute")await setFlag("muted",1);
  else if(action==="unmute")await setFlag("muted",0);
  else if(action==="archive")await setFlag("archived",1);
  else if(action==="unarchive")await setFlag("archived",0);
  else if(action==="block")await setFlag("blocked",1);
  else if(action==="unblock")await setFlag("blocked",0);
  else if(action==="delete-chat"){
   const ids=(await env.DB.prepare("SELECT id FROM messages WHERE (sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?)").bind(user.id,peerId,peerId,user.id).all()).results||[];
   for(const x of ids)await env.DB.prepare("DELETE FROM message_reactions WHERE message_id=?").bind(x.id).run();
   await env.DB.prepare("DELETE FROM messages WHERE (sender_id=? AND recipient_id=?) OR (sender_id=? AND recipient_id=?)").bind(user.id,peerId,peerId,user.id).run();
  }
  else if(action==="report"){await env.DB.prepare("INSERT INTO user_reports(id,reporter_id,reported_id,created_at) VALUES(?,?,?,?)").bind(crypto.randomUUID(),user.id,peerId,now).run();}
  else return fail("Unknown action.",400);
  return json({ok:true});
 }
 /* Messages (0020): reactions + delete. One reaction per user per message. */
 if(p[0]==="messages"&&p[1]&&p[2]==="reactions"&&(m==="POST"||m==="DELETE")){
  const user=await getSession(req,env);if(!user)return fail("Please sign in.",401);
  const mid=p[1];
  const msg=await env.DB.prepare("SELECT id FROM messages WHERE id=? AND (sender_id=? OR recipient_id=?)").bind(mid,user.id,user.id).first();
  if(!msg)return fail("That message was not found.",404);
  if(m==="DELETE"){await env.DB.prepare("DELETE FROM message_reactions WHERE message_id=? AND user_id=?").bind(mid,user.id).run();return json({ok:true});}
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
  if(msg.sender_id!==user.id)return fail("You can only delete your own messages.",403);
  await env.DB.prepare("DELETE FROM message_reactions WHERE message_id=?").bind(mid).run();
  await env.DB.prepare("DELETE FROM messages WHERE id=?").bind(mid).run();
  return json({ok:true});
 }
 async function notify(env,userIds,type,videoId,title,body,actorId){const now=Date.now();for(const uid of [...new Set(userIds.filter(Boolean))]){try{await env.DB.prepare("INSERT INTO notifications(id,user_id,type,video_id,title,body,actor_id,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),uid,type,videoId||null,title,body||"",actorId||null,now).run();}catch(e){console.warn("notify failed",String(e?.message||e));}}}
 if(p[0]==="notifications"){
  const nUser=await getSession(req,env);if(!nUser)return fail("Login required.",401);
  if(p.length===1&&m==="GET"){
   const rows=(await env.DB.prepare("SELECT n.*,v.title AS video_title,v.thumbnail_url,v.category,v.release_date,v.rating,v.actor_name,v.approval_status,u.username AS actor_username FROM notifications n LEFT JOIN videos v ON v.id=n.video_id LEFT JOIN users u ON u.id=n.actor_id WHERE n.user_id=? ORDER BY n.created_at DESC LIMIT 50").bind(nUser.id).all()).results||[];
   const unread=rows.filter(r=>!r.read_at).length;
   return json({notifications:rows,unread});
  }
  if(p[1]==="read"&&m==="POST"){const d=await readBody(req);if(d?.all)await env.DB.prepare("UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL").bind(Date.now(),nUser.id).run();else if(d?.id)await env.DB.prepare("UPDATE notifications SET read_at=? WHERE id=? AND user_id=?").bind(Date.now(),String(d.id),nUser.id).run();return json({ok:true});}
  return fail("Notification route not found.",404);
 }
 /* Moderation (0017): pending-approval workflow. Admin uploads land as
   'pending' (published=0); owner or moderator approves (published=1) or
   rejects. Plain admins cannot approve, not even their own cards. */
 if(p[0]==="moderation"){
  const mUser=await getSession(req,env);
  if(!mUser||!["owner","moderator"].includes(mUser.role))return fail("Moderator login required.",403);
  if(p[1]==="pending"&&m==="GET"){
   const rows=await env.DB.prepare("SELECT v.*,u.email AS owner_email,u.username AS owner_username FROM videos v LEFT JOIN users u ON u.id=v.owner_id WHERE COALESCE(v.approval_status,'approved')='pending' ORDER BY v.created_at DESC").all();
   const list=rows.results||[];
   if(list.length){
    const ids=list.map(x=>x.id);
    const links=await env.DB.prepare("SELECT video_id,quality,url,sort_order FROM video_links WHERE video_id IN ("+ids.map(()=>" ? ").join(",").replace(/ /g,"")+ ") ORDER BY video_id,sort_order").bind(...ids).all().catch(()=>({results:[]}));
    const byId={};for(const l of (links.results||[])){(byId[l.video_id]=byId[l.video_id]||[]).push({quality:l.quality,url:l.url,sort_order:l.sort_order});}
    for(const v of list)v.video_links=byId[v.id]||[];
   }
   return json(list);
  }
  if((p[1]==="approve"||p[1]==="reject")&&m==="POST"){
   const d=await readBody(req),id=String(d?.id||"").trim();
   if(!id)return fail("Video id required.",400);
   const target=await env.DB.prepare("SELECT id,approval_status,title,owner_id FROM videos WHERE id=?").bind(id).first();
   if(!target)return fail("Video not found.",404);
   const verdict=p[1]==="approve"?"approved":"rejected";
   await env.DB.prepare("UPDATE videos SET approval_status=?,published=?,updated_at=? WHERE id=?").bind(verdict,verdict==="approved"?1:0,Date.now(),id).run();
   await env.DB.prepare("UPDATE notifications SET read_at=? WHERE video_id=? AND type='pending_upload' AND read_at IS NULL").bind(Date.now(),id).run().catch(()=>{});
   if(target.owner_id&&target.owner_id!==mUser.id)await notify(env,[target.owner_id],verdict,id,target.title,verdict==="approved"?"Your upload was approved and is now live.":"Your upload was rejected by a moderator.",mUser.id);
   return json({ok:true,id,approval_status:verdict});
  }
  return fail("Moderation route not found.",404);
 }
 const user=await getSession(req,env);if(!user||!["owner","admin","moderator"].includes(user.role))return fail("Admin login required.",401);


 if(p[0]==="admin"&&p[1]==="dumc"){
  if(p.length===3&&p[2]==="folder-name-overrides"&&m==="PUT"){
   if(user.role!=="owner")return fail("শুধু Owner Folder-এর নাম পরিবর্তন করতে পারবেন।",403);
   const d=await readBody(req),folderId=String(d?.folder_id||"").trim(),name=displayDumcFolderName(String(d?.name||"").normalize("NFC"));
   if(!/^[A-Za-z0-9_-]{1,120}$/.test(folderId))return fail("Folder ID সঠিক নয়।",400);
   if(!textOK(name,100)||Array.from(name).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127))return fail("Folder name ১–১০০ অক্ষরের মধ্যে দিন।",400);
   const folder=await env.DB.prepare("SELECT id,parent_id,is_archived FROM dumc_folders WHERE id=?").bind(folderId).first();
   const missingYearParent=folderId==="YEAR_1956"||folderId==="YEAR_1957"||folderId==="YEAR_1958"||folderId==="YEAR_1959"?"YEAR_BEFORE_1960":null;
   if(!folder&&!missingYearParent)return fail("Folder পাওয়া যায়নি। পৃষ্ঠাটি Refresh করে আবার চেষ্টা করুন।",404);
   if(folder&&Number(folder.is_archived))return fail("Archived Folder-এর নাম পরিবর্তন করা যাবে না।",404);
   const parentId=folder?.parent_id||missingYearParent;
   if(parentId){
    const siblings=await env.DB.prepare("SELECT f.id,f.name,s.value AS override_name FROM dumc_folders f LEFT JOIN settings s ON s.key=?||f.id WHERE f.parent_id=? AND f.is_archived=0 AND f.id<>?").bind("dumc_folder_name_override:",parentId,folderId).all();
    const displayName=value=>displayDumcFolderName(value);
    if(parentId==="YEAR_BEFORE_1960"){
     for(const year of ["1956","1957","1958","1959"]){
      const siblingId="YEAR_"+year;if(siblingId===folderId)continue;
      const savedName=await env.DB.prepare("SELECT value FROM settings WHERE key=?").bind("dumc_folder_name_override:"+siblingId).first();
      siblings.results.push({id:siblingId,name:year,override_name:savedName?.value||null});
     }
    }
    const target=name.toLocaleLowerCase();
    const duplicate=(siblings.results||[]).some(row=>displayName(row.override_name||row.name).toLocaleLowerCase()===target);
    if(duplicate)return fail("এই Folder-এর মধ্যে একই নামে আরেকটি Folder রয়েছে।",409);
   }
   const key="dumc_folder_name_override:"+folderId;
   try{
    await env.DB.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(key,name).run();
    const saved=await env.DB.prepare("SELECT value FROM settings WHERE key=?").bind(key).first();
    if(saved?.value!==name)return fail("Folder name সংরক্ষণ যাচাই করা যায়নি।",500);
   }catch(e){console.error("DUMC folder rename failed",String(e?.message||e));return fail("Folder name সংরক্ষণ করা যায়নি।",409)}
   return json({ok:true,folder_id:folderId,name});
  }
  const canAccessVideo=async(videoId)=>!!(await env.DB.prepare("SELECT id FROM videos WHERE id=? AND (?='owner' OR owner_id=?)").bind(videoId,user.role,user.id).first());
  const canAccessFolder=async(folderId)=>await env.DB.prepare("SELECT id,parent_id,name,description,kind,sort_order,is_system,owner_id,is_archived FROM dumc_folders WHERE id=? AND is_archived=0 AND (is_system=1 OR owner_id=? OR ?='owner')").bind(folderId,user.id,user.role).first();
  const folderParent=async(folderId,parentId)=>{const f=await canAccessFolder(folderId);return !!f&&f.parent_id===parentId};
  const folderRelations={
   dubbed_language:"04_DUBBED_MOVIES",genre:"05_GENRES",country:"06_COUNTRIES",
   collection:"07_COLLECTIONS",subtitle_language:"09_SUBTITLES",
   artwork:"10_ARTWORK",metadata:"11_METADATA"
  };
  if(p.length===3&&p[2]==="folders"&&m==="GET"){
   const rows=await env.DB.prepare("SELECT f.id,f.parent_id,COALESCE((SELECT value FROM settings WHERE key='dumc_folder_name_override:'||f.id),f.name) AS name,f.description,f.kind,f.sort_order,f.is_system,f.owner_id,f.is_archived,COUNT(DISTINCT a.video_id) AS movie_count FROM dumc_folders f LEFT JOIN dumc_movie_folder_assignments a ON a.folder_id=f.id WHERE f.is_archived=0 AND (f.is_system=1 OR f.owner_id=? OR ?='owner') GROUP BY f.id ORDER BY f.parent_id,f.sort_order,name").bind(user.id,user.role).all();
   const byId=new Map((rows.results||[]).map(x=>[x.id,{...x,name:displayDumcFolderName(x.name),children:[]}]));
   const roots=[];
   for(const node of byId.values()){if(node.parent_id&&byId.has(node.parent_id))byId.get(node.parent_id).children.push(node);else if(!node.parent_id)roots.push(node);}
   return json({system:"DUFS",version:"1.0.0",folders:roots,total:(rows.results||[]).length});
  }
  if(p.length===3&&p[2]==="folders"&&m==="POST"){
   const d=await readBody(req);if(!textOK(d?.name,100)||!textOK(d?.parent_id,120))return fail("Folder name and parent_id are required.",400);
   const parent=await canAccessFolder(d.parent_id);if(!parent)return fail("Parent folder not found or not accessible.",404);
   const id="custom_"+crypto.randomUUID(),now=Math.floor(Date.now()/1000);
   try{await env.DB.prepare("INSERT INTO dumc_folders(id,parent_id,name,description,kind,sort_order,is_system,owner_id,is_archived,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,0,?,?)") .bind(id,parent.id,displayDumcFolderName(d.name),String(d.description||"").slice(0,500),"Custom",Number.isInteger(d.sort_order)?d.sort_order:now,0,user.id,now,now).run();}
   catch{return fail("A folder with this name already exists at this level.",409)}
   return json({ok:true,id},201);
  }
  if(p.length===4&&p[2]==="folders"&&m==="PATCH"){
   const d=await readBody(req),old=await env.DB.prepare("SELECT id FROM dumc_folders WHERE id=? AND is_system=0 AND is_archived=0 AND (?='owner' OR owner_id=?)").bind(p[3],user.role,user.id).first();
   if(!old)return fail("Custom folder not found.",404);
   if(d?.name!==undefined&&!textOK(d.name,100))return fail("Folder name must be 1–100 characters.",400);
   if(d?.description!==undefined&&(typeof d.description!=="string"||d.description.length>500))return fail("Folder description is too long.",400);
   if(d?.sort_order!==undefined&&(!Number.isInteger(d.sort_order)||d.sort_order<0||d.sort_order>2147483647))return fail("Folder sort_order must be a non-negative integer.",400);
   const now=Math.floor(Date.now()/1000);
   try{await env.DB.prepare("UPDATE dumc_folders SET name=COALESCE(?,name),description=COALESCE(?,description),sort_order=COALESCE(?,sort_order),updated_at=? WHERE id=? AND (?='owner' OR owner_id=?)").bind(d.name===undefined?null:displayDumcFolderName(d.name.trim()),d.description===undefined?null:d.description,d.sort_order===undefined?null:d.sort_order,now,p[3],user.role,user.id).run();}
   catch{return fail("Folder name conflicts with another folder.",409)}
   return json({ok:true});
  }
  if(p.length===4&&p[2]==="folders"&&m==="DELETE"){
   const old=await env.DB.prepare("SELECT id FROM dumc_folders WHERE id=? AND is_system=0 AND owner_id=? AND is_archived=0").bind(p[3],user.id).first();if(!old)return fail("Custom folder not found.",404);
   const [children,assignments]=await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS n FROM dumc_folders WHERE parent_id=? AND is_archived=0").bind(p[3]).first(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM dumc_movie_folder_assignments WHERE folder_id=?").bind(p[3]).first()
   ]);
   if(Number(children.n)||Number(assignments.n))return fail("Folder has subfolders or movie assignments. Move them before deleting.",409);
   await env.DB.prepare("UPDATE dumc_folders SET is_archived=1,updated_at=? WHERE id=? AND (?='owner' OR owner_id=?)").bind(Math.floor(Date.now()/1000),p[3],user.role,user.id).run();
   return json({ok:true,archived:true});
  }
  if(p.length===3&&p[2]==="movies"&&m==="GET"){
   const limit=Math.min(100,Math.max(1,Number(u.searchParams.get("limit")||50))),offset=Math.max(0,Number(u.searchParams.get("offset")||0));
   const rows=await env.DB.prepare("SELECT v.id,v.title,v.category,v.youtube_id,v.thumbnail_url,v.description,v.featured,v.published,v.release_date,v.created_at,v.updated_at,dm.original_language_folder_id,dm.industry_folder_id,dm.production_country_folder_id,dm.release_year,dm.runtime_seconds FROM videos v LEFT JOIN dumc_movies dm ON dm.video_id=v.id WHERE (?='owner' OR v.owner_id=?) ORDER BY v.created_at DESC LIMIT ? OFFSET ?").bind(user.role,user.id,limit,offset).all();
   const total=await env.DB.prepare("SELECT COUNT(*) AS n FROM videos WHERE (?='owner' OR owner_id=?)").bind(user.role,user.id).first();
   return json({movies:rows.results||[],total:Number(total.n||0),limit,offset});
  }
  if(p.length===4&&p[2]==="movies"&&m==="GET"){
   const videoId=p[3];if(!await canAccessVideo(videoId))return fail("Movie not found or not accessible.",404);
   const [movie,assignments,audio,subtitles]=await Promise.all([
    env.DB.prepare("SELECT v.id,v.title,v.category,v.youtube_id,v.thumbnail_url,v.description,v.featured,v.published,v.release_date,v.created_at,v.updated_at,dm.original_language_folder_id,dm.industry_folder_id,dm.production_country_folder_id,dm.release_year,dm.runtime_seconds,dm.metadata_json FROM videos v LEFT JOIN dumc_movies dm ON dm.video_id=v.id WHERE v.id=?").bind(videoId).first(),
    env.DB.prepare("SELECT a.folder_id,a.relation_type,COALESCE((SELECT value FROM settings WHERE key='dumc_folder_name_override:'||f.id),f.name) AS name,f.parent_id FROM dumc_movie_folder_assignments a JOIN dumc_folders f ON f.id=a.folder_id WHERE a.video_id=? ORDER BY a.relation_type,name").bind(videoId).all(),
    env.DB.prepare("SELECT id,language_folder_id,track_type,label,asset_key,source_url,is_default,sort_order FROM dumc_audio_tracks WHERE video_id=? ORDER BY track_type,sort_order").bind(videoId).all(),
    env.DB.prepare("SELECT id,language_folder_id,label,asset_key,source_url,is_default FROM dumc_subtitles WHERE video_id=? ORDER BY language_folder_id").bind(videoId).all()
   ]);
   return json({movie,assignments:(assignments.results||[]).map(x=>({...x,name:displayDumcFolderName(x.name)})),audioTracks:audio.results||[],subtitles:subtitles.results||[]});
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
   await env.DB.prepare("INSERT INTO dumc_movies(video_id,original_language_folder_id,industry_folder_id,production_country_folder_id,release_year,runtime_seconds,metadata_json,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(video_id) DO UPDATE SET original_language_folder_id=excluded.original_language_folder_id,industry_folder_id=excluded.industry_folder_id,production_country_folder_id=excluded.production_country_folder_id,release_year=excluded.release_year,runtime_seconds=excluded.runtime_seconds,metadata_json=excluded.metadata_json,updated_at=excluded.updated_at").bind(videoId,d.original_language_folder_id??null,d.industry_folder_id??null,d.production_country_folder_id??null,d.release_year??null,d.runtime_seconds??null,JSON.stringify(metadata),now,now).run();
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
    stmts.push(env.DB.prepare("INSERT INTO dumc_movie_folder_assignments(video_id,folder_id,relation_type,created_by,created_at) VALUES(?,?,?,?,?)").bind(videoId,item.folder_id,item.relation_type,user.id,now));
   }
   await env.DB.batch([
    env.DB.prepare("DELETE FROM dumc_movie_folder_assignments WHERE video_id=?").bind(videoId),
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
   const stmts=[];if(isDefault)stmts.push(env.DB.prepare("UPDATE dumc_audio_tracks SET is_default=0 WHERE video_id=? AND track_type=?").bind(videoId,d.track_type));
   stmts.push(env.DB.prepare("INSERT INTO dumc_audio_tracks(id,video_id,language_folder_id,track_type,label,asset_key,source_url,is_default,sort_order,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)").bind(id,videoId,d.language_folder_id,d.track_type,label,null,sourceUrl,isDefault,Number.isInteger(d.sort_order)?d.sort_order:now,now,now));
   await env.DB.batch(stmts);return json({ok:true,id},201);
  }
  if(p.length===6&&p[2]==="movies"&&p[4]==="audio"&&m==="DELETE"){
   const videoId=p[3];if(!await canAccessVideo(videoId))return fail("Movie not found or not accessible.",404);
   const result=await env.DB.prepare("DELETE FROM dumc_audio_tracks WHERE id=? AND video_id=?").bind(p[5],videoId).run();
   return result.meta.changes?json({ok:true}):fail("Audio track not found.",404);
  }
  if(p.length===5&&p[2]==="movies"&&p[4]==="subtitles"&&m==="POST"){
   const videoId=p[3];if(!await canAccessVideo(videoId))return fail("Movie not found or not accessible.",404);
   const d=await readBody(req);if(!d||!textOK(d.language_folder_id,120)||!await folderParent(d.language_folder_id,"09_SUBTITLES"))return fail("Valid subtitle language folder is required.",400);
   const sourceUrl=typeof d.source_url==="string"?d.source_url.trim():"";
   if(!sourceUrl)return fail("Provide an HTTPS subtitle source URL. Subtitle files are not uploaded to this website.",400);
   try{const parsed=new URL(sourceUrl);if(parsed.protocol!=="https:"||parsed.username||parsed.password||sourceUrl.length>2000)return fail("Subtitle source must be a valid HTTPS URL.",400)}catch{return fail("Subtitle source URL is invalid.",400)}
   const id=crypto.randomUUID(),now=Math.floor(Date.now()/1000),label=String(d.label||"").trim().slice(0,100),isDefault=d.is_default===true?1:0;
   const stmts=[];if(isDefault)stmts.push(env.DB.prepare("UPDATE dumc_subtitles SET is_default=0 WHERE video_id=?").bind(videoId));
   stmts.push(env.DB.prepare("INSERT INTO dumc_subtitles(id,video_id,language_folder_id,label,asset_key,source_url,is_default,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(id,videoId,d.language_folder_id,label,null,sourceUrl,isDefault,now,now));
   await env.DB.batch(stmts);return json({ok:true,id},201);
  }
  if(p.length===6&&p[2]==="movies"&&p[4]==="subtitles"&&m==="DELETE"){
  const videoId=p[3];if(!await canAccessVideo(videoId))return fail("Movie not found or not accessible.",404);
  const result=await env.DB.prepare("DELETE FROM dumc_subtitles WHERE id=? AND video_id=?").bind(p[5],videoId).run();
  return result.meta.changes?json({ok:true}):fail("Subtitle not found.",404);
 }
 return fail("DUFS route not found.",404);
}

 // Owner-only UI customization settings, stored separately from public site settings.
 if(p[0]==="admin"&&p[1]==="ui-customization"&&p.length===2){
  const owner=await getSession(req,env);if(!owner||owner.role!=="owner")return fail("শুধু Owner UI settings দেখতে বা সংরক্ষণ করতে পারবেন।",403);
  if(m==="GET"){
   const row=await env.DB.prepare("SELECT value FROM settings WHERE key='ui_customization_config'").first();let config=null;
   try{const parsed=JSON.parse(row?.value||"null");
    if(plainObject(parsed)){
     /* Salvage whatever is recognisable instead of returning null, which made
        the window treat the profile as absent and risk overwriting it. */
     const pages={};
     if(plainObject(parsed.pages))for(const [page,state] of Object.entries(parsed.pages)){
      if(!UI_CUSTOMIZATION_PAGES.has(page)||!plainObject(state))continue;
      pages[page]={
       switches:Array.isArray(state.switches)?state.switches.filter(v=>typeof v==="boolean").slice(0,20):[],
       selects:Array.isArray(state.selects)?state.selects.filter(v=>typeof v==="string"&&v.length<=200).slice(0,20):[],
       choices:Array.isArray(state.choices)?state.choices.filter(v=>Number.isInteger(v)&&v>=-1&&v<=20).slice(0,20):[],
       texts:Array.isArray(state.texts)?state.texts.filter(v=>typeof v==="string"&&v.length<=500).slice(0,20):[]
      };
     }
     const site=normalizeUiPreferences(parsed.site);
     config={version:4,density:site.density,pages,site};
    }
   }catch{}
   return json({config});
  }
  if(m==="PUT"){
   const d=await readBody(req),raw=d?.config;if(!validUiCustomizationConfig(raw))return fail("UI customization settings are invalid or too large.",400);
   const site=normalizeUiPreferences(raw.site);
   const config={version:4,density:site.density,pages:raw.pages,site};
   const encoded=JSON.stringify(config);
   if(new TextEncoder().encode(encoded).length>19000)return fail("UI customization settings are invalid or too large.",400);
   await env.DB.prepare("INSERT INTO settings(key,value) VALUES('ui_customization_config',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(encoded).run();
   const saved=await env.DB.prepare("SELECT value FROM settings WHERE key='ui_customization_config'").first();if(saved?.value!==encoded)return fail("Settings save verification failed. Please retry.",500);
   return json({ok:true,saved:true,preferences:site});
  }
  return fail("UI customization method not allowed.",405);
 }

 // Owner-only website builder APIs.
 if(p[0]==="builder"){
  if(!user||user.role!=="owner")return fail("শুধু Owner Website Builder ব্যবহার করতে পারবেন।",403);
  if(p.length===2&&p[1]==="style"&&m==="PUT"){
   const d=await readBody(req),cfg=d?.config;
   if(!cfg||typeof cfg!=="object"||Array.isArray(cfg)||Object.keys(cfg).length>100)return fail("Style configuration অবৈধ অথবা ১০০টি element সীমা অতিক্রম করেছে।",400);
   for(const item of Object.values(cfg)){
    const s=item?.style,sh=s?.shadow;
    if(typeof item?.selector!=="string"||!item.selector.length||item.selector.length>500||typeof item.text!=="string"||item.text.length>2000||typeof item.replaceText!=="boolean"||!s||!Number.isFinite(s.fontSize)||s.fontSize<8||s.fontSize>96||!/^#[0-9a-f]{6}$/i.test(s.color||"")||!/^#[0-9a-f]{6}$/i.test(s.background||"")||!sh||!/^#[0-9a-f]{6}$/i.test(sh.color||"")||![sh.x,sh.y,sh.blur].every(Number.isFinite)||Math.abs(sh.x)>20||Math.abs(sh.y)>20||sh.blur<0||sh.blur>30)return fail("এক বা একাধিক style value সঠিক নয়।",400);
   }
   const encoded=JSON.stringify(cfg);
   if(new TextEncoder().encode(encoded).length>25000)return fail("Style configuration 25 KB সীমা অতিক্রম করেছে।",413);
   await env.DB.prepare("INSERT INTO settings(key,value) VALUES('visual_editor_config',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(encoded).run();
   const row=await env.DB.prepare("SELECT value FROM settings WHERE key='visual_editor_config'").first();
   if(row?.value!==encoded)return fail("D1 read-back verification ব্যর্থ হয়েছে।",500);
   return json({ok:true,saved:true,bytes:new TextEncoder().encode(encoded).length,config:JSON.parse(row.value)});
  }

  if(p.length===2&&p[1]==="state"&&m==="GET"){
   const row=await env.DB.prepare("SELECT draft_json,revision,updated_at,published_at FROM site_builder_documents WHERE id='primary'").first();
   return json({document:row?JSON.parse(row.draft_json):BUILDER_DEFAULT,revision:Number(row?.revision||0),updatedAt:row?.updated_at||null,publishedAt:row?.published_at||null,publishEnabled:false});
  }
  if(p.length===2&&p[1]==="draft"&&m==="PUT"){
   const d=await readBuilderBody(req);if(!d||!Number.isInteger(d.baseRevision)||d.baseRevision<0||!validateBuilderDocument(d.document))return fail("Draft document বা revision সঠিক নয়।",400);
   const encoded=JSON.stringify(d.document),now=Math.floor(Date.now()/1000);
   if(new TextEncoder().encode(encoded).length>200000)return fail("Draft 200 KB সীমা অতিক্রম করেছে।",413);
   const current=await env.DB.prepare("SELECT revision FROM site_builder_documents WHERE id='primary'").first();
   if(!current){
    if(d.baseRevision!==0)return fail("Draft অন্য জায়গায় পরিবর্তিত হয়েছে। Reload করে আবার চেষ্টা করুন।",409);
    try{await env.DB.batch([
     env.DB.prepare("INSERT INTO site_builder_documents(id,draft_json,published_json,revision,updated_at,published_at) VALUES('primary',?,NULL,1,?,NULL)").bind(encoded,now),
     env.DB.prepare("INSERT INTO site_builder_revisions(document_id,revision,snapshot_json,created_at,actor_id,summary) VALUES('primary',1,?,?,?,'Initial draft save')").bind(encoded,now,user.id)
    ])}catch{return fail("Draft তৈরি করা যায়নি; আবার Load করে চেষ্টা করুন।",409)}
    return json({ok:true,revision:1,updatedAt:now});
   }
   if(Number(current.revision)!==d.baseRevision)return fail("Draft অন্য জায়গায় পরিবর্তিত হয়েছে। Reload করে আবার চেষ্টা করুন।",409);
   const result=await env.DB.batch([
    env.DB.prepare("UPDATE site_builder_documents SET draft_json=?,revision=revision+1,updated_at=? WHERE id='primary' AND revision=?").bind(encoded,now,d.baseRevision),
    env.DB.prepare("INSERT INTO site_builder_revisions(document_id,revision,snapshot_json,created_at,actor_id,summary) SELECT 'primary',revision,draft_json,?,?, 'Draft auto-save' FROM site_builder_documents WHERE id='primary' AND revision=? AND changes()=1").bind(now,user.id,d.baseRevision+1),
    env.DB.prepare("DELETE FROM site_builder_revisions WHERE document_id='primary' AND created_at<?").bind(now-2592000)
   ]);
   if(!result?.[0]?.meta?.changes)return fail("Draft conflict হয়েছে। সর্বশেষ সংস্করণ Reload করুন।",409);
   return json({ok:true,revision:d.baseRevision+1,updatedAt:now});
  }
  if(p.length===2&&p[1]==="history"&&m==="GET"){
   const rows=await env.DB.prepare("SELECT revision,created_at,summary FROM site_builder_revisions WHERE document_id='primary' AND created_at>=? ORDER BY revision DESC LIMIT 500").bind(Math.floor(Date.now()/1000)-2592000).all();
   return json({revisions:rows.results||[],retentionDays:30});
  }
  return fail("Builder API route not found.",404);
 }
 if(p[0]==="admin"&&p[1]==="users"&&p.length===4&&p[3]==="avatar"&&m==="GET"){
  if(!env.PROFILE_ASSETS)return fail("Profile image storage is not configured.",503);
  const target=await env.DB.prepare("SELECT up.avatar_key FROM users u LEFT JOIN user_profiles up ON up.user_id=u.id WHERE u.id=?").bind(p[2]).first();
  if(!target?.avatar_key)return fail("Profile image not found.",404);
  const object=await env.PROFILE_ASSETS.getWithMetadata(target.avatar_key,"text");if(!object?.value)return fail("Profile image not found.",404);
  let binary;try{binary=atob(object.value)}catch{return fail("Stored profile image is invalid.",500)}
  const bytes=Uint8Array.from(binary,ch=>ch.charCodeAt(0));
  return new Response(bytes,{headers:{"content-type":object.metadata?.contentType||"image/webp","cache-control":"private, max-age=300","x-content-type-options":"nosniff"}});
 }
 if(p[0]==="admin"&&p[1]==="active-users"&&m==="GET"){
  if(!["owner","admin","moderator"].includes(user.role))return fail("শুধু Owner ও Admin সক্রিয় ব্যবহারকারীদের তালিকা দেখতে পারবেন।",403);
  const now=Math.floor(Date.now()/1000);await env.DB.prepare("DELETE FROM visitor_presence WHERE last_seen<?").bind(now-120).run();
  const rows=await env.DB.prepare("SELECT u.id,u.username,u.email,u.role,up.full_name,up.avatar_key,up.updated_at AS profile_updated_at,p.guest_label,p.last_seen FROM visitor_presence p LEFT JOIN users u ON u.id=p.user_id LEFT JOIN user_profiles up ON up.user_id=u.id WHERE p.last_seen>=? ORDER BY CASE WHEN u.role IN ('owner','admin') THEN 0 WHEN u.id IS NOT NULL THEN 1 ELSE 2 END,p.last_seen DESC").bind(now-90).all();
  const result={admins:[],members:[],guests:[]};for(const row of rows.results||[]){const displayName=String(row.full_name||"").trim()||row.username||row.email,avatar_url=row.avatar_key?"/api/admin/users/"+encodeURIComponent(row.id)+"/avatar?v="+Number(row.profile_updated_at||0):null;if(row.role==="owner"||row.role==="admin"||row.role==="moderator")result.admins.push({id:row.id,name:displayName,email:row.email,role:row.role,avatar_url,last_seen:Number(row.last_seen)});else if(row.id)result.members.push({id:row.id,name:displayName,email:row.email,role:"user",avatar_url,last_seen:Number(row.last_seen)});else result.guests.push({name:row.guest_label||"Guest",role:"guest",last_seen:Number(row.last_seen)});}
  if(user.role!=="owner")for(const k of ["admins","members","guests"])for(const x of result[k])delete x.email;
  return json({updated_at:now,active_window_seconds:90,total:result.admins.length+result.members.length+result.guests.length,...result});
 }
 if(p[0]==="admin"&&p[1]==="presence"&&m==="POST"){const now=Math.floor(Date.now()/1000);await env.DB.prepare("INSERT INTO admin_presence(user_id,last_seen) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET last_seen=excluded.last_seen").bind(user.id,now).run();await env.DB.prepare("DELETE FROM admin_presence WHERE last_seen<?").bind(now-120).run();return json({ok:true})}
 if(p[0]==="admin"&&p[1]==="analytics"&&m==="GET"){const now=Math.floor(Date.now()/1000);await env.DB.prepare("DELETE FROM admin_presence WHERE last_seen<?").bind(now-120).run();const [online,admins,posts,tabs]=await Promise.all([env.DB.prepare("SELECT COUNT(*) AS n FROM admin_presence p JOIN users u ON u.id=p.user_id WHERE u.role IN ('owner','admin') AND p.last_seen>=?").bind(now-90).first(),env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role IN ('owner','admin')").first(),env.DB.prepare("SELECT u.id,u.email,u.role,u.created_at,COUNT(v.id) AS post_count FROM users u LEFT JOIN videos v ON v.owner_id=u.id WHERE u.role IN ('owner','admin') GROUP BY u.id ORDER BY post_count DESC,u.created_at ASC").all(),env.DB.prepare("SELECT tab,COUNT(*) AS view_count FROM analytics_events GROUP BY tab ORDER BY view_count DESC").all()]);const labels={home:"মূল পৃষ্ঠা",browse:"ভিডিও",references:"রেফারেন্স",articles:"আর্টিকেল",books:"বইপত্র",admin:"এডমিন",overview:"Overview",videos:"Admin Videos",categories:"Categories",site:"Website Settings",admins:"Users & Admins"};const tabRows=(tabs.results||[]).map(x=>({label:labels[x.tab]||x.tab,view_count:Number(x.view_count)}));return json({online_count:Number(online.n),admin_count:Number(admins.n),total_posts:(posts.results||[]).reduce((n,x)=>n+Number(x.post_count),0),total_tab_views:tabRows.reduce((n,x)=>n+x.view_count,0),admins:(posts.results||[]).map(x=>({email:x.email,role:x.role,created_at:x.created_at,post_count:Number(x.post_count)})),tabs:tabRows})}

 if(p[0]==="admin"&&p[1]==="videos"&&p.length===2&&m==="GET"){const r=await env.DB.prepare("SELECT * FROM videos WHERE (?='owner' OR ?='moderator' OR owner_id=? OR COALESCE(approval_status,'approved')='pending') ORDER BY created_at DESC").bind(user.role,user.role,user.id).all();const rows=r.results||[];if(rows.length){const ids=rows.map(x=>x.id);try{const links=await env.DB.prepare("SELECT video_id,quality,url,sort_order FROM video_links WHERE video_id IN ("+ids.map(()=>" ? ").join(",").replace(/ /g,"")+ ") ORDER BY video_id,sort_order").bind(...ids).all();const byId={};for(const l of (links.results||[])){(byId[l.video_id]=byId[l.video_id]||[]).push({quality:l.quality,url:l.url,sort_order:l.sort_order});}for(const v of rows)v.video_links=byId[v.id]||[];}catch(e){console.warn("video_links lookup failed",String(e?.message||e));}}return json(rows)}
 if(p[0]==="admin"&&p[1]==="videos"&&p.length===2&&m==="POST"){
  const d=await readBody(req),id=yt(d?.youtube_id||"");
  const QUALITY_ORDER=["480P","720P","720P HEVC","1080P","1080P HEVC","2K","4K"];
  const links=[];const rawLinks=(d?.video_links&&typeof d.video_links==="object")?d.video_links:{};
  for(const q of QUALITY_ORDER){const u=typeof rawLinks[q]==="string"?rawLinks[q].trim():"";if(!u)continue;if(!/^https?:\/\//i.test(u)||u.length>1000)return fail("Video link for "+q+" must be a valid http(s) URL.",400);links.push({quality:q,url:u});}
  if(!textOK(d?.title,120)||!textOK(d?.category,50)||(!id&&!links.length))return fail("Title, category and at least one video link (or a YouTube ID) are required.",400);
  const rd=releaseDateValue(d?.release_date);if(d?.release_date!=null&&d?.release_date!==""&&rd===null)return fail("সঠিক Release Date দিন (YYYY-MM-DD)।");
  const actorName=textOK(d?.actor_name,100)?String(d.actor_name).trim():"";
  const actorPhoto=(typeof d?.actor_photo==="string"&&/^https?:\/\//i.test(d.actor_photo.trim()))?d.actor_photo.trim().slice(0,1000):"";
  const storyline=typeof d?.storyline==="string"?d.storyline.trim().slice(0,2000):"";
  const runtime=typeof d?.runtime==="string"?d.runtime.trim().slice(0,30):(Number.isFinite(Number(d?.runtime))&&Number(d.runtime)>0?String(Math.floor(Number(d.runtime))):"");
  const castList=(Array.isArray(d?.cast)?d.cast:[]).filter(c=>c&&typeof c.name==="string"&&c.name.trim()).slice(0,8).map(c=>({name:c.name.trim().slice(0,100),character:typeof c.character==="string"?c.character.trim().slice(0,100):"",photo:(typeof c.photo==="string"&&/^https?:\/\//i.test(c.photo.trim()))?c.photo.trim().slice(0,1000):""}));
  const castJson=castList.length?JSON.stringify(castList):"";
  const slugify=v=>String(v||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,50).replace(/-+$/,"");
  const catName=(textOK(d?.category_name,50)?d.category_name.trim():d.category.trim());
  const catSlug=slugify(d?.category_slug||catName);
  if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(catSlug))return fail("Category name is not valid.",400);
  let cat=await env.DB.prepare("SELECT id,name,slug FROM categories WHERE slug=? OR lower(name)=lower(?)").bind(catSlug,catName).first();
  if(!cat){try{await env.DB.prepare("INSERT OR IGNORE INTO categories(id,slug,name,owner_id,sort_order) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),catSlug,catName,user.id,Date.now()).run();cat=await env.DB.prepare("SELECT id,name,slug FROM categories WHERE slug=?").bind(catSlug).first();}catch(e){return fail("Category could not be created.",400);}}
  if(!cat)return fail("Category could not be created.",400);
  const finalCatName=cat.name||catName;const finalCatSlug=cat.slug||catSlug;
  const isPending=user.role==="admin";
  const approval=isPending?"pending":"approved";
  const published=isPending?0:(d.published===false?0:1);
  const vid=crypto.randomUUID(),now=Date.now();
  try{await env.DB.prepare("INSERT INTO videos(id,title,category,category_slug,youtube_id,thumbnail_url,description,featured,published,release_date,rating,owner_id,created_at,updated_at,approval_status,actor_name,actor_photo,storyline,runtime,cast_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(vid,d.title.trim(),finalCatName,finalCatSlug,id,String(d.thumbnail_url||"").slice(0,1000),String(d.description||"").slice(0,1000),d.featured?1:0,published,rd,ratingValue(d?.rating),user.id,now,now,approval,actorName,actorPhoto,storyline,runtime,castJson).run();}catch(e){if(!/storyline|runtime|cast_json|no such column/i.test(String(e?.message||e)))throw e;await env.DB.prepare("INSERT INTO videos(id,title,category,category_slug,youtube_id,thumbnail_url,description,featured,published,release_date,rating,owner_id,created_at,updated_at,approval_status,actor_name,actor_photo) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(vid,d.title.trim(),finalCatName,finalCatSlug,id,String(d.thumbnail_url||"").slice(0,1000),String(d.description||"").slice(0,1000),d.featured?1:0,published,rd,ratingValue(d?.rating),user.id,now,now,approval,actorName,actorPhoto).run();}
  for(let k=0;k<links.length;k++){await env.DB.prepare("INSERT INTO video_links(id,video_id,quality,url,sort_order,created_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),vid,links[k].quality,links[k].url,k,now).run();}
  try{const ts=Math.floor(now/1000);await env.DB.prepare("INSERT OR IGNORE INTO dumc_movies(video_id,created_at,updated_at) VALUES(?,?,?)").bind(vid,ts,ts).run();if(rd)await env.DB.prepare("UPDATE dumc_movies SET release_year=?,updated_at=? WHERE video_id=?").bind(Number(rd.slice(0,4)),ts,vid).run();}catch(e){console.warn("DUMC migration is not applied; movie metadata row will be created on first DUMC edit.");}
  if(isPending){const mods=(await env.DB.prepare("SELECT id FROM users WHERE role IN ('owner','moderator')").all()).results||[];await notify(env,mods.map(x=>x.id),"pending_upload",vid,d.title.trim(),"New upload awaiting approval",user.id);}
  return json({ok:true,id:vid,approval_status:approval,category:{slug:finalCatSlug,name:finalCatName}},201)}
 if(p[0]==="admin"&&p[1]==="videos"&&p.length===3&&m==="PUT"){const d=await readBody(req),id=yt(d?.youtube_id);if(!textOK(d?.title,120)||!textOK(d?.category,50)||!id)return fail("Title, category ও সঠিক YouTube ID প্রয়োজন।");const hasRd=d&&Object.prototype.hasOwnProperty.call(d,"release_date"),rd=hasRd?releaseDateValue(d.release_date):null;if(hasRd&&d.release_date!=null&&d.release_date!==""&&rd===null)return fail("সঠিক Release Date দিন (YYYY-MM-DD)।");const cat=await env.DB.prepare("SELECT id FROM categories WHERE name=? AND (?='owner' OR owner_id=?)").bind(d.category.trim(),user.role,user.id).first();if(!cat)return fail("এই ক্যাটাগরি আপনার নিয়ন্ত্রণে নেই।",403);const sets=["title=?","category=?","youtube_id=?","thumbnail_url=?","description=?","featured=?","published=?"],vals=[d.title.trim(),d.category.trim(),id,String(d.thumbnail_url||"").slice(0,1000),String(d.description||"").slice(0,1000),d.featured?1:0,d.published===false?0:1];if(d&&Object.prototype.hasOwnProperty.call(d,"rating")){sets.push("rating=?");vals.push(ratingValue(d.rating));}if(d&&Object.prototype.hasOwnProperty.call(d,"actor_name")&&textOK(d.actor_name,100)){sets.push("actor_name=?");vals.push(String(d.actor_name).trim());}if(d&&Object.prototype.hasOwnProperty.call(d,"actor_photo")){sets.push("actor_photo=?");vals.push((typeof d.actor_photo==="string"&&/^https?:\/\//i.test(d.actor_photo.trim()))?d.actor_photo.trim().slice(0,1000):"");}if(hasRd){sets.push("release_date=?");vals.push(rd);}if(d&&Object.prototype.hasOwnProperty.call(d,"storyline")){sets.push("storyline=?");vals.push(typeof d.storyline==="string"?d.storyline.trim().slice(0,2000):"");}if(d&&Object.prototype.hasOwnProperty.call(d,"runtime")){sets.push("runtime=?");vals.push(typeof d.runtime==="string"?d.runtime.trim().slice(0,30):"");}if(d&&Object.prototype.hasOwnProperty.call(d,"cast")){const cl=(Array.isArray(d.cast)?d.cast:[]).filter(c=>c&&typeof c.name==="string"&&c.name.trim()).slice(0,8).map(c=>({name:c.name.trim().slice(0,100),character:typeof c.character==="string"?c.character.trim().slice(0,100):"",photo:(typeof c.photo==="string"&&/^https?:\/\//i.test(c.photo.trim()))?c.photo.trim().slice(0,1000):""}));sets.push("cast_json=?");vals.push(cl.length?JSON.stringify(cl):"");}sets.push("updated_at=?");vals.push(Date.now());const r=await env.DB.prepare("UPDATE videos SET "+sets.join(",")+" WHERE id=? AND (?='owner' OR owner_id=?)").bind(...vals,p[2],user.role,user.id).run();if(hasRd&&rd&&r.meta.changes){try{await env.DB.prepare("UPDATE dumc_movies SET release_year=?,updated_at=? WHERE video_id=?").bind(Number(rd.slice(0,4)),Math.floor(Date.now()/1000),p[2]).run()}catch{}}return r.meta.changes?json({ok:true}):fail("ভিডিও পাওয়া যায়নি।",404)}
 // Backfill (2026-12-14): owner-only. Fills storyline/runtime/cast_json
 // (and actor_name/actor_photo) from TMDB for an existing video, only where
 // empty. Optional JSON body: {force:true} overwrites, {title,year} override
 // the search when the stored final title is ambiguous.
 if(p[0]==="admin"&&p[1]==="videos"&&p.length===4&&p[3]==="backfill"&&m==="POST"){
  if(user.role!=="owner")return fail("শুধু Owner backfill চালাতে পারবেন।",403);
  const d=await readBody(req).catch(()=>({}));
  let v;try{v=await env.DB.prepare("SELECT id,title,release_date,actor_name,actor_photo,storyline,runtime,cast_json FROM videos WHERE id=?").bind(p[2]).first();}
  catch(e){if(/storyline|runtime|cast_json|no such column/i.test(String(e?.message||e)))return fail("Migration 0024 (storyline/runtime/cast) has not been applied yet.",409);throw e;}
  if(!v)return fail("ভিডিও পাওয়া যায়নি।",404);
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
  if(sets.length){sets.push("updated_at=?");vals.push(Date.now());await env.DB.prepare("UPDATE videos SET "+sets.join(",")+" WHERE id=?").bind(...vals,v.id).run();}
  return json({ok:true,id:v.id,filled,found:true,matched:{title:det.title||det.name||searchTitle,year:yearOfX(pick),media_type:mediaType}});
 }
 if(p[0]==="admin"&&p[1]==="videos"&&p.length===3&&m==="DELETE"){const r=await env.DB.prepare("DELETE FROM videos WHERE id=? AND (?='owner' OR owner_id=?)").bind(p[2],user.role,user.id).run();return r.meta.changes?json({ok:true}):fail("ভিডিও পাওয়া যায়নি অথবা এটি আপনার নয়।",404)}
 if(p[0]==="admin"&&p[1]==="categories"&&p.length===2&&m==="GET"){const r=await env.DB.prepare("SELECT id,name,sort_order FROM categories WHERE (?='owner' OR owner_id=?) ORDER BY sort_order,name").bind(user.role,user.id).all();return json(r.results||[])}
 if(p[0]==="admin"&&p[1]==="categories"&&p.length===2&&m==="POST"){const d=await readBody(req);if(!textOK(d?.name,50))return fail("ক্যাটাগরির নাম প্রয়োজন।");const id=crypto.randomUUID();try{await env.DB.prepare("INSERT INTO categories(id,name,owner_id,sort_order) VALUES(?,?,?,?)").bind(id,d.name.trim(),user.id,Date.now()).run()}catch{return fail("এই ক্যাটাগরি আগে থেকেই আছে।",409)}return json({ok:true,id},201)}
 if(p[0]==="admin"&&p[1]==="categories"&&p.length===3&&m==="PUT"){const d=await readBody(req);if(!textOK(d?.name,50))return fail("ক্যাটাগরির নাম প্রয়োজন।");const old=await env.DB.prepare("SELECT name FROM categories WHERE id=? AND (?='owner' OR owner_id=?)").bind(p[2],user.role,user.id).first();if(!old)return fail("ক্যাটাগরি পাওয়া যায়নি অথবা এটি আপনার নয়।",404);try{await env.DB.batch([env.DB.prepare("UPDATE categories SET name=? WHERE id=?").bind(d.name.trim(),p[2]),env.DB.prepare("UPDATE videos SET category=? WHERE category=? AND (?='owner' OR owner_id=?)").bind(d.name.trim(),old.name,user.role,user.id)]);}catch{return fail("এই নামে অন্য ক্যাটাগরি আছে।",409)}return json({ok:true})}
 if(p[0]==="admin"&&p[1]==="categories"&&p.length===3&&m==="DELETE"){const n=await env.DB.prepare("SELECT COUNT(*) AS n FROM videos WHERE category=(SELECT name FROM categories WHERE id=? AND (?='owner' OR owner_id=?)) AND (?='owner' OR owner_id=?)").bind(p[2],user.role,user.id,user.role,user.id).first();if(Number(n.n)>0)return fail("এই ক্যাটাগরিতে ভিডিও আছে। আগে ভিডিওগুলো অন্য ক্যাটাগরিতে সরান।",409);const r=await env.DB.prepare("DELETE FROM categories WHERE id=? AND (?='owner' OR owner_id=?)").bind(p[2],user.role,user.id).run();return r.meta.changes?json({ok:true}):fail("ক্যাটাগরি পাওয়া যায়নি অথবা এটি আপনার নয়।",404)}
 if(p[0]==="admin"&&p[1]==="settings"&&m==="PUT"){if(user.role!=="owner")return fail("শুধু Owner ওয়েবসাইটের সেটিংস পরিবর্তন করতে পারবেন।",403);const d=await readBody(req),keys=["site_name","hero_eyebrow","hero_title","hero_description","library_eyebrow","library_title","footer_text","hero_image","accent_color","show_hero","show_library","visual_editor_config"],stmts=[];for(const k of keys){const maxLength=k==="visual_editor_config"?25000:1000;if(typeof d?.[k]!=="string"||d[k].length>maxLength)continue;if(k==="hero_image"&&d[k]&&!/^https:\/\//i.test(d[k]))return fail("Hero image অবশ্যই HTTPS URL হতে হবে।");if(k==="accent_color"&&!/^#[0-9a-f]{6}$/i.test(d[k]))return fail("Accent color সঠিক নয়।");if(k==="visual_editor_config"){if(d[k].length>25000)return fail("Visual editor configuration is too large.");let cfg;try{cfg=JSON.parse(d[k]);}catch{return fail("Visual editor data is invalid.");}if(!cfg||typeof cfg!=="object"||Array.isArray(cfg)||Object.keys(cfg).length>100)return fail("Visual editor data is invalid.");for(const item of Object.values(cfg)){const s=item?.style,sh=s?.shadow;if(typeof item?.selector!=="string"||item.selector.length>500||typeof item.text!=="string"||item.text.length>2000||!s||!Number.isFinite(s.fontSize)||s.fontSize<8||s.fontSize>96||!/^#[0-9a-f]{6}$/i.test(s.color||"")||!/^#[0-9a-f]{6}$/i.test(s.background||"")||!sh||!/^#[0-9a-f]{6}$/i.test(sh.color||"")||![sh.x,sh.y,sh.blur].every(Number.isFinite)||Math.abs(sh.x)>20||Math.abs(sh.y)>20||sh.blur<0||sh.blur>30)return fail("Visual editor style values are invalid.");}}stmts.push(env.DB.prepare("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(k,d[k]))}if(stmts.length)await env.DB.batch(stmts);return json({ok:true})}
 if(p[0]==="admin"&&p[1]==="users"&&p.length===2&&m==="GET"){if(user.role!=="owner")return fail("শুধু Owner account management করতে পারবেন।",403);const r=await env.DB.prepare("SELECT u.id,u.email,u.username,u.role,u.email_verified,u.created_at,up.full_name AS name,up.avatar_key,up.updated_at AS profile_updated_at,r.restriction_type,r.expires_at AS restriction_expires_at,r.reason AS restriction_reason FROM users u LEFT JOIN user_profiles up ON up.user_id=u.id LEFT JOIN user_restrictions r ON r.user_id=u.id ORDER BY u.created_at").all();return json((r.results||[]).map(row=>{const {avatar_key,profile_updated_at,...safe}=row;return {...safe,avatar_url:avatar_key?"/api/admin/users/"+encodeURIComponent(row.id)+"/avatar?v="+Number(profile_updated_at||0):null}}))}
 if(p[0]==="admin"&&p[1]==="users"&&p.length===4&&p[3]==="activity"&&m==="GET"){if(user.role!=="owner")return fail("শুধু Owner activity history দেখতে পারবেন।",403);const target=await env.DB.prepare("SELECT id,role FROM users WHERE id=?").bind(p[2]).first();if(!target)return fail("ব্যবহারকারী পাওয়া যায়নি।",404);const rows=await env.DB.prepare("SELECT hour_start,last_seen FROM user_activity_hours WHERE user_id=? AND hour_start>=? ORDER BY hour_start DESC LIMIT 2160").bind(p[2],Math.floor(Date.now()/1000)-7776000).all();return json({hours:rows.results||[],window_days:90})}
 if(p[0]==="admin"&&p[1]==="users"&&p.length===2&&m==="POST"){return fail("প্রথমে ব্যবহারকারীকে ওয়েবসাইটে নিবন্ধন ও ইমেইল যাচাই করতে হবে; তারপর Owner তাকে Admin করতে পারবেন।",405)}
 if(p[0]==="admin"&&p[1]==="users"&&p.length===3&&m==="PATCH"){if(user.role!=="owner")return fail("শুধু Owner account management করতে পারবেন।",403);const d=await readBody(req);if(["suspend_24h","ban_permanent","restore_access"].includes(d?.action)){if(p[2]===user.id)return fail("নিজের Owner account সীমাবদ্ধ করা যাবে না।",400);const target=await env.DB.prepare("SELECT id,role FROM users WHERE id=?").bind(p[2]).first();if(!target||target.role==="owner")return fail("এই account সুরক্ষিত; পরিবর্তন করা যাবে না।",403);if(d.action==="restore_access"){await env.DB.prepare("DELETE FROM user_restrictions WHERE user_id=?").bind(p[2]).run();return json({ok:true,restored:true})}const now=Math.floor(Date.now()/1000),type=d.action==="ban_permanent"?"ban":"suspend",expires=type==="suspend"?now+86400:null,reason=String(d.reason||"").trim().slice(0,500);await env.DB.prepare("INSERT INTO user_restrictions(user_id,restriction_type,expires_at,reason,created_at,created_by) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET restriction_type=excluded.restriction_type,expires_at=excluded.expires_at,reason=excluded.reason,created_at=excluded.created_at,created_by=excluded.created_by").bind(p[2],type,expires,reason,now,user.id).run();if(type==="suspend"){const recipient=await env.DB.prepare("SELECT email FROM users WHERE id=?").bind(p[2]).first();try{await sendVerificationEmail(env,{to:recipient.email,type:"account-suspended",expiresAt:expires,reason})}catch(e){console.error("Suspension notice email failed",String(e?.message||e));return json({ok:true,restriction:type,expiresAt:expires,emailNotification:"failed"})}}return json({ok:true,restriction:type,expiresAt:expires,emailNotification:type==="suspend"?"sent":"not_applicable"})}if(d?.action==="revoke_sessions"){if(p[2]===user.id)return fail("নিজের Owner session এখান থেকে বাতিল করা যাবে না।",400);const target=await env.DB.prepare("SELECT id,role FROM users WHERE id=?").bind(p[2]).first();if(!target||target.role==="owner")return fail("এই account-এর session পরিবর্তন করা যাবে না।",403);const result=await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(p[2]).run();return json({ok:true,revokedSessions:Number(result.meta.changes||0)})}if(!["user","admin","moderator"].includes(d?.role))return fail("অনুমোদিত role দিন।");if(p[2]===user.id)return fail("Owner নিজের role পরিবর্তন করতে পারবেন না।",400);const target=await env.DB.prepare("SELECT id,role,email_verified FROM users WHERE id=?").bind(p[2]).first();if(!target)return fail("ব্যবহারকারী পাওয়া যায়নি।",404);if(target.role==="owner")return fail("Owner role পরিবর্তন করা যাবে না।",403);if(target.email_verified!==1)return fail("ইমেইল যাচাই না হওয়া পর্যন্ত role পরিবর্তন করা যাবে না।",403);if(d.role==="user"){await env.DB.batch([env.DB.prepare("UPDATE users SET role='user' WHERE id=?").bind(p[2]),env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(p[2])]);}else{await env.DB.prepare("UPDATE users SET role=? WHERE id=?").bind(d.role,p[2]).run()}return json({ok:true})}
 if(p[0]==="admin"&&p[1]==="users"&&p.length===3&&m==="DELETE"){if(user.role!=="owner")return fail("শুধু Owner Admin সরাতে পারবেন।",403);if(p[2]===user.id)return fail("নিজের Owner account নিজে মুছতে পারবেন না।",400);const target=await env.DB.prepare("SELECT role FROM users WHERE id=?").bind(p[2]).first();if(!target||target.role==="owner")return fail("Owner account সরানো যাবে না।",403);await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(p[2]).run();const r=await env.DB.prepare("UPDATE users SET role='user' WHERE id=?").bind(p[2]).run();return r.meta.changes?json({ok:true}):fail("Admin পাওয়া যায়নি。",404)}
 return fail("API route not found.",404)
}
export async function onRequest({request,env}){try{return await handle(request,env)}catch(e){console.error("FRAME API error",e);return fail("Server error. Check D1 migration and bindings.",500)}}
