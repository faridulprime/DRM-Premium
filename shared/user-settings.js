/* DRM-Premium user settings persistence (2026-12-14, owner spec 1C/2/3B/4C/5B/6A/7A/9A/10B).
   Guest: settings live ONLY on this device (localStorage), namespaced by a
   stable per-browser device id so people sharing one IP/WiFi never clash.
   No server calls for guests. Logged-in: settings save to the account
   (GET/POST/DELETE /api/user-settings), debounced; device settings apply
   immediately first, then the account copy is fetched and, if it differs
   from this device's guest settings, the user is asked (in-page dialog)
   which to keep. Logout erases settings from the browser; the account
   copy stays. Passwords/tokens/OTP are NEVER stored here — preferences only. */
(function(){
"use strict";
if(window.DRMSettings)return;
var DEVICE_KEY="drm-device-id";
var GUEST_PREFIX="drm-settings:guest:";
var DECIDED_PREFIX="drm-settings:decided:";
/* Every preference key the site already keeps in localStorage. */
var PREF_KEYS=["drm_audio_pref","drm-theme","drm-emoji-tone","drm-emoji-recent",
 "drm-upload-actor-photos"];
/* One-time cleanup of legacy UI Customization snapshots. Do not repeat
   six localStorage removals on every page load after migration completes. */
try{
 if(localStorage.getItem("drm-ui-customization-cleanup-v1")!=="1"){
   ["drm-ui-root-snapshot","drm-ui-pinned-controls","drm-ui-fullscreen",
    "drm-ui-window-accent","drm-premium-settings-studio-v2.0","drm-ui-recent-movies"]
    .forEach(function(k){localStorage.removeItem(k);});
   localStorage.setItem("drm-ui-customization-cleanup-v1","1");
 }
}catch(e){}
var SECRET_RE=/(password|passwd|token|secret|otp|credential|api_?key)/i;
function lsGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function lsSet(k,v){try{localStorage.setItem(k,v);}catch(e){}}
function lsDel(k){try{localStorage.removeItem(k);}catch(e){}}
function deviceId(){
 var id=lsGet(DEVICE_KEY);
 if(!id){id=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():"dev-"+Date.now()+"-"+Math.random().toString(36).slice(2,12);lsSet(DEVICE_KEY,id);}
 return id;
}
var DEV=deviceId();
var user=null;              /* logged-in user or null (guest) */
var boundUserId=null,bindingPromise=null; /* account bind dedupe */
var extra={};               /* language / notifications / sidebar etc. */
try{var _bootGuest=JSON.parse(lsGet(GUEST_PREFIX+DEV)||"null");if(_bootGuest&&_bootGuest.extra&&typeof _bootGuest.extra==="object")extra=_bootGuest.extra;}catch(e){}
var saveTimer=null,lastSent="";
var accountRevision=null;  /* server revision this device last synced */
var baseSnapshot=null;     /* settings as last known on the server */
function snapshot(){
 var out={v:1,keys:{},extra:extra};
 PREF_KEYS.forEach(function(k){var v=lsGet(k);if(v!==null)out.keys[k]=v;});
 return out;
}
function meaningful(s){
 if(!s)return false;
 if(s.keys&&Object.keys(s.keys).length)return true;
 return !!(s.extra&&Object.keys(s.extra).length);
}
function stripSecrets(o){
 if(!o||typeof o!=="object")return o;
 Object.keys(o).forEach(function(k){if(SECRET_RE.test(k))delete o[k];else stripSecrets(o[k]);});
 return o;
}
function applySnapshot(s){
 if(!s||typeof s!=="object")return;
 if(s.keys)PREF_KEYS.forEach(function(k){
   if(typeof s.keys[k]==="string")lsSet(k,s.keys[k]);else lsDel(k);
 });
 extra=(s.extra&&typeof s.extra==="object")?s.extra:{};
 applyExtra();
 try{window.dispatchEvent(new CustomEvent("drm-settings-applied",{detail:{settings:s}}));}catch(e){}
}
function applyExtra(){
 if(extra.language)document.documentElement.lang=extra.language;
 document.documentElement.classList.toggle("drm-reduce-motion",!!extra.displayReduceMotion);
 /* 7B: S/M/L/XL text size; legacy Larger-text toggle migrates to L. */
 var ts=extra.displayTextSize;
 if(["s","m","l","xl"].indexOf(ts)===-1)ts=extra.displayLargerText?"l":"m";
 document.documentElement.dataset.textSize=ts;
}
function guestSave(){
 lsSet(GUEST_PREFIX+DEV,JSON.stringify(snapshot()));
}
function guestLoad(){
 try{return JSON.parse(lsGet(GUEST_PREFIX+DEV)||"null");}catch(e){return null;}
}
function clone(o){try{return JSON.parse(JSON.stringify(o));}catch(e){return o;}}
/* Merge only this device's changes (base -> local) onto the latest
   server settings, so a change made on another device in the
   meantime is kept instead of being overwritten. */
function mergeLocalChanges(base,local,server){
 var out=clone(server)||{v:1,keys:{},extra:{}};
 out.keys=out.keys||{};out.extra=out.extra||{};
 [["keys"],["extra"]].forEach(function(part){
   var k=part[0],b=(base&&base[k])||{},l=(local&&local[k])||{};
   var names={};Object.keys(b).forEach(function(n){names[n]=1;});
   Object.keys(l).forEach(function(n){names[n]=1;});
   Object.keys(names).forEach(function(n){
     if(JSON.stringify(b[n])===JSON.stringify(l[n]))return; /* unchanged here */
     if(n in l)out[k][n]=clone(l[n]);else delete out[k][n];
   });
 });
 return out;
}
async function saveNow(settingsObj,retried){
 var payload={settings:settingsObj};
 if(accountRevision!==null)payload.baseRevision=accountRevision;
 var body=JSON.stringify(payload);
 if(body===lastSent&&!retried)return;
 lastSent=body;
 var r;
 try{
   r=await origFetch("/api/user-settings",{method:"POST",credentials:"same-origin",
     headers:{"Content-Type":"application/json"},body:body});
 }catch(e){lastSent="";return;}
 if(r.ok){
   var d=null;try{d=await r.json();}catch(e){}
   if(d&&typeof d.revision==="number")accountRevision=d.revision;
   baseSnapshot=clone(settingsObj);
   return;
 }
 if(r.status===409&&!retried){
   /* Another device saved first: pull its settings, reapply only
      this device's changes on top, retry once with the new base. */
   var c=null;try{c=await r.json();}catch(e){}
   if(c&&typeof c.revision==="number"){
     var merged=mergeLocalChanges(baseSnapshot,settingsObj,c.settings);
     accountRevision=c.revision;
     baseSnapshot=clone(c.settings);
     applySnapshot(merged);
     lastSent="";
     return saveNow(merged,true);
   }
 }
 lastSent="";
}
function scheduleSave(){
 clearTimeout(saveTimer);
 saveTimer=setTimeout(function(){
   if(!user){guestSave();return;}          /* guest: device only, zero server */
   saveNow(stripSecrets(snapshot()),false);
 },2000);                                   /* debounced: no server pressure */
}
/* Capture existing preference writes site-wide without touching every feature. */
var origSet=Storage.prototype.setItem,origDel=Storage.prototype.removeItem;
Storage.prototype.setItem=function(k,v){
 origSet.call(this,k,v);
 if(this===window.localStorage&&PREF_KEYS.indexOf(k)!==-1)scheduleSave();
};
Storage.prototype.removeItem=function(k){
 origDel.call(this,k);
 if(this===window.localStorage&&PREF_KEYS.indexOf(k)!==-1)scheduleSave();
};
function eraseBrowserSettings(){
 PREF_KEYS.forEach(lsDel);
 lsDel(GUEST_PREFIX+DEV);
 extra={};
}
/* Logout (6A): account copy stays, browser copy is erased. */
var origFetch=window.fetch;
window.fetch=function(input,init){
 var url=typeof input==="string"?input:(input&&input.url)||"";
 var method=((init&&init.method)||(input&&input.method)||"GET").toUpperCase();
 var p=origFetch.apply(this,arguments);
 if(/\/api\/auth\/logout/.test(url)&&method==="POST"){
   p=p.then(function(r){if(r.ok){user=null;boundUserId=null;accountRevision=null;baseSnapshot=null;lastSent="";eraseBrowserSettings();applyExtra();}return r;});
 }
 return p;
};
function dialogCss(){
 /* Classes are unique to this dialog and the style element is appended
    last to <head>, so plain specificity wins; no doubled classes and
    no force flags (the old global button:hover force is deleted).
    Only the reduced-motion transition kill keeps its flag: a user
    preference must beat every component transition. */
 return ".drm-settings-backdrop{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.55)}"
  +".drm-settings-backdrop .drm-settings-dlg{box-sizing:border-box;max-height:calc(100dvh - 32px);overflow-y:auto;overscroll-behavior:contain;position:relative;color:#e4e6eb;text-align:left;font-family:'Segoe UI',system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased}"
  +".drm-settings-backdrop .drm-settings-dlg *{box-sizing:border-box}"
  +".drm-settings-backdrop .drm-settings-dlg h3{margin:0;font-size:20px;font-weight:700;line-height:1.25;color:#e4e6eb}"
  +".drm-settings-backdrop button.drm-settings-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:2.25rem;font:inherit;font-size:15px;font-weight:600;border:0;border-radius:8px;padding:0 18px;height:40px;cursor:pointer;white-space:nowrap;box-shadow:none;transition:background-color .15s,filter .15s,transform .1s}"
  +".drm-settings-backdrop button.drm-settings-btn:active{transform:scale(.98)}"
  +".drm-settings-backdrop button.drm-settings-btn.drm-settings-primary{background-color:#0866ff;color:#fff}"
  +".drm-settings-backdrop button.drm-settings-btn.drm-settings-primary:hover{background-color:#075ce0}"
  +".drm-settings-backdrop button.drm-settings-btn.is-saved{background-color:#1f7a3d;color:#fff;cursor:default;transform:none}"
  +".drm-settings-backdrop button.drm-settings-btn.is-saved:hover{background-color:#1f7a3d}"
  +".drm-settings-backdrop .drm-settings-ic{flex:none;display:grid;place-items:center;border-radius:50%}"
  +".drm-settings-backdrop .drm-settings-ic svg{width:22px;height:22px;display:block}"
  /* ---- PC: #07 Bottom Sheet (centered small floating) ---- */
  +".drm-settings-backdrop .drm-settings-d7{width:100%;max-width:430px;background:#242526;border-radius:22px;padding:10px 20px 24px;box-shadow:0 24px 60px rgba(0,0,0,.55)}"
  +".drm-settings-backdrop .drm-settings-grab{width:44px;height:5px;border-radius:99px;background:#4e4f50;margin:4px auto 16px}"
  +".drm-settings-backdrop .drm-settings-sub{color:#b0b3b8;font-size:14.5px;line-height:1.5;margin:8px 0 16px}"
  +".drm-settings-backdrop button.drm-settings-opt-card{display:flex;align-items:center;gap:13px;width:100%;text-align:left;padding:14px 15px;border:1.5px solid #3e4042;border-radius:14px;background-color:#2a2b2c;background-clip:padding-box;-webkit-background-clip:padding-box;overflow:hidden;transform:none;will-change:auto;-webkit-tap-highlight-color:transparent;color:#e4e6eb;font:inherit;cursor:pointer;box-shadow:none;min-height:68px;transition:border-color .15s,background-color .15s}"
  +".drm-settings-backdrop button.drm-settings-opt-card+button.drm-settings-opt-card{margin-top:11px}"
  +".drm-settings-backdrop button.drm-settings-opt-card:hover{background-color:#303132}"
  +".drm-settings-backdrop button.drm-settings-opt-card:active{transform:none}"
  +".drm-settings-backdrop button.drm-settings-opt-card:focus:not(:focus-visible){outline:none}"
  +".drm-settings-backdrop button.drm-settings-opt-card.sel{border-color:#2d88ff;background-color:rgba(45,136,255,.09)}"
  +".drm-settings-backdrop button.drm-settings-opt-card:focus-visible{outline:2px solid #2d88ff;outline-offset:2px}"
  +".drm-settings-backdrop .drm-settings-opt-card .drm-settings-ic{width:44px;height:44px}"
  +".drm-settings-backdrop .drm-settings-ic-blue{background:rgba(45,136,255,.16);color:#5aa7ff}"
  +".drm-settings-backdrop .drm-settings-ic-amber{background:rgba(247,185,40,.16);color:#f7c948}"
  +".drm-settings-backdrop .drm-settings-grow{flex:1;min-width:0}"
  +".drm-settings-backdrop .drm-settings-t{display:block;font-size:15.5px;font-weight:650;color:#e4e6eb}"
  +".drm-settings-backdrop .drm-settings-s{display:block;font-size:13px;color:#b0b3b8;margin-top:2px;line-height:1.4}"
  +".drm-settings-backdrop .drm-settings-radio{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid #6b6e73;display:grid;place-items:center;background:transparent;transition:border-color .15s}"
  +".drm-settings-backdrop .drm-settings-radio::after{content:'';width:12px;height:12px;border-radius:50%;background:#2d88ff;transform:scale(0);transition:transform .16s}"
  +".drm-settings-backdrop .drm-settings-opt-card.sel .drm-settings-radio{border-color:#2d88ff}"
  +".drm-settings-backdrop .drm-settings-opt-card.sel .drm-settings-radio::after{transform:scale(1)}"
  +".drm-settings-backdrop .drm-settings-d7 button.drm-settings-btn{margin-top:18px;width:100%;height:48px;border-radius:12px;font-size:15.5px}"
  /* ---- Mobile: #05 Frosted Glass ---- */
  +".drm-settings-backdrop .drm-settings-d5{width:min(364px,100%);padding:24px 22px 20px;border-radius:22px;background:rgba(38,39,41,.66);backdrop-filter:blur(22px) saturate(1.3);-webkit-backdrop-filter:blur(22px) saturate(1.3);border:1px solid rgba(255,255,255,.11);box-shadow:0 24px 50px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.12)}"
  +".drm-settings-backdrop .drm-settings-top{display:flex;align-items:center;gap:11px;margin-bottom:12px}"
  +".drm-settings-backdrop .drm-settings-top .drm-settings-ic{width:38px;height:38px;background:rgba(45,136,255,.2);color:#7db8ff}"
  +".drm-settings-backdrop .drm-settings-body-txt{margin:0;font-size:15px;line-height:1.5;color:#cfd2d7}"
  +".drm-settings-backdrop .drm-settings-pills{display:flex;gap:10px;margin-top:20px}"
  +".drm-settings-backdrop .drm-settings-pills button.drm-settings-btn{flex:1;border-radius:999px;height:44px}"
  +".drm-settings-backdrop button.drm-settings-btn.drm-settings-grey{background-color:rgba(255,255,255,.1);color:#e4e6eb}"
  +".drm-settings-backdrop button.drm-settings-btn.drm-settings-grey:hover{background-color:rgba(255,255,255,.17)}"
  +"@media (max-width:480px){.drm-settings-backdrop .drm-settings-pills{flex-direction:column}}"
  +"@media (prefers-reduced-motion:reduce){.drm-settings-backdrop *{transition:none!important}}"
  +".drm-settings-backdrop .drm-settings-d7 button.drm-settings-btn.drm-settings-notnow{margin-top:11px;background-color:#3a3b3c;color:#e4e6eb}"
  +".drm-settings-backdrop .drm-settings-d7 button.drm-settings-btn.drm-settings-notnow:hover{background-color:#4e4f50}";
}
function askMerge(accountSettings){
 return new Promise(function(resolve){
  var selected="account"; /* default: Use my account */
  /* Owner picked two exact example designs (2026-12-14):
     PC (>760px): #07 Bottom Sheet option cards + Continue, centered
     small floating. Mobile (<=760px): #05 Frosted Glass, gear icon,
     pill buttons (tap a pill = choose). CSS values verbatim from the
     owner's zips; see dialogCss for the few justified force flags. */
  var mobile=window.matchMedia&&window.matchMedia("(max-width:760px)").matches;
  var style=document.createElement("style");
  style.textContent=dialogCss();
  var wrap=document.createElement("div");
  wrap.className="drm-settings-backdrop";
  wrap.setAttribute("role","dialog");wrap.setAttribute("aria-modal","true");
  wrap.setAttribute("aria-labelledby","drmSettingsTitle");
  var CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="width:18px;height:18px" aria-hidden="true"><path d="M4.5 12.5 9.5 17.5 19.5 6.5"/></svg>';
  if(mobile){
   var gear='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/></svg>';
   wrap.innerHTML='<div class="drm-settings-dlg drm-settings-d5">'
    +'<div class="drm-settings-top"><span class="drm-settings-ic">'+gear+'</span>'
    +'<h3 id="drmSettingsTitle">Your settings</h3></div>'
    +'<p class="drm-settings-body-txt">This device has its own settings, and your account has saved settings too. Which ones should we keep?</p>'
    +'<div class="drm-settings-pills">'
    +'<button type="button" class="drm-settings-btn drm-settings-grey" data-choice="device">This device</button>'
    +'<button type="button" class="drm-settings-btn drm-settings-primary" data-choice="account">My account</button>'
    +'</div></div>';
  }else{
   var phone='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 18.8h3"/></svg>';
   var userIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c1.4-3.4 4.2-5 7.5-5s6.1 1.6 7.5 5"/></svg>';
   wrap.innerHTML='<div class="drm-settings-dlg drm-settings-d7">'
    +'<div class="drm-settings-grab" aria-hidden="true"></div>'
    +'<h3 id="drmSettingsTitle">Your settings</h3>'
    +'<p class="drm-settings-sub">This device has its own settings, and your account has saved settings too. Which ones should we keep?</p>'
    +'<button type="button" class="drm-settings-opt-card" data-choice="device" aria-pressed="false">'
    +'<span class="drm-settings-ic drm-settings-ic-blue">'+phone+'</span>'
    +'<span class="drm-settings-grow"><span class="drm-settings-t">Use this device</span><span class="drm-settings-s">Keep the settings saved on this browser</span></span>'
    +'<span class="drm-settings-radio" aria-hidden="true"></span></button>'
    +'<button type="button" class="drm-settings-opt-card sel" data-choice="account" aria-pressed="true">'
    +'<span class="drm-settings-ic drm-settings-ic-amber">'+userIcon+'</span>'
    +'<span class="drm-settings-grow"><span class="drm-settings-t">Use my account</span><span class="drm-settings-s">Load the settings saved to your account</span></span>'
    +'<span class="drm-settings-radio" aria-hidden="true"></span></button>'
    +'<button type="button" class="drm-settings-btn drm-settings-primary" data-confirm>Continue</button>'
    +'</div>';
  }
  document.head.appendChild(style);
  document.body.appendChild(wrap);
  var prevOverflow=document.body.style.overflow;document.body.style.overflow="hidden";
  var sheet=wrap.querySelector(".drm-settings-dlg");
  /* Playlist Patel open animation: 700ms cubic-bezier(.16,1,.3,1).
     Sheet opacity/transform are not declared in CSS so WAAPI can run. */
  if(sheet.animate)sheet.animate(
   [{opacity:0,transform:"translateY(22px) scale(.965)"},{opacity:1,transform:"translateY(0) scale(1)"}],
   {duration:700,easing:"cubic-bezier(.16,1,.3,1)",fill:"both"});
  var closing=false;
  function finish(btn){
   if(closing)return;closing=true;
   /* Zip flashSaved: green check "Saved" first, then close. */
   if(btn){btn.classList.add("is-saved");btn.innerHTML=CHECK+"Saved";btn.setAttribute("aria-live","polite");}
   setTimeout(closeSheet,900);
  }
  function closeSheet(){
   var done=function(){document.removeEventListener("keydown",onKey,true);document.body.style.overflow=prevOverflow;wrap.remove();style.remove();resolve(selected);};
   /* Playlist Patel close animation: 350ms cubic-bezier(.4,0,1,1). */
   if(sheet.animate){
    var a=sheet.animate(
     [{opacity:1,transform:"translateY(0) scale(1)"},{opacity:0,transform:"translateY(14px) scale(.975)"}],
     {duration:350,easing:"cubic-bezier(.4,0,1,1)",fill:"forwards"});
    if(a&&a.finished&&a.finished.then)a.finished.then(done,done);
    else setTimeout(done,350);
   }else done();
  }
  function onKey(e){if(e.key==="Escape"){e.preventDefault();selected=null;closeSheet();}}
  document.addEventListener("keydown",onKey,true);
  wrap.addEventListener("click",function(e){
   if(closing)return;
   if(e.target===wrap){selected=null;closeSheet();return;}
   var confirmBtn=e.target.closest("[data-confirm]");
   if(confirmBtn){finish(confirmBtn);return;}
   var card=e.target.closest("[data-choice]");
   if(!card)return;
   selected=card.dataset.choice;
   if(mobile){finish(card);return;} /* pill tap = choose + Saved + close */
   wrap.querySelectorAll("[data-choice]").forEach(function(b){
    var on=b===card;
    b.classList.toggle("sel",on);
    b.setAttribute("aria-pressed",on?"true":"false");
   });
  });
  var focusBtn=wrap.querySelector("[data-confirm]")||wrap.querySelector('[data-choice="account"]');
  if(focusBtn&&window.matchMedia("(hover:hover) and (pointer:fine)").matches)focusBtn.focus({preventScroll:true});
 });
}
/* Guest "Settings Sync" dialog: same two owner designs, login invitation. */
function askGuest(){
 return new Promise(function(resolve){
  var mobile=window.matchMedia&&window.matchMedia("(max-width:760px)").matches;
  var style=document.createElement("style");
  style.textContent=dialogCss();
  var wrap=document.createElement("div");
  wrap.className="drm-settings-backdrop";
  wrap.setAttribute("role","dialog");wrap.setAttribute("aria-modal","true");
  wrap.setAttribute("aria-labelledby","drmSettingsTitle");
  var text="Log in to keep your settings on all your devices. Right now they are saved only on this browser.";
  if(mobile){
   var gear='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/></svg>';
   wrap.innerHTML='<div class="drm-settings-dlg drm-settings-d5">'
    +'<div class="drm-settings-top"><span class="drm-settings-ic">'+gear+'</span>'
    +'<h3 id="drmSettingsTitle">Your settings</h3></div>'
    +'<p class="drm-settings-body-txt">'+text+'</p>'
    +'<div class="drm-settings-pills">'
    +'<button type="button" class="drm-settings-btn drm-settings-grey" data-close>Not now</button>'
    +'<button type="button" class="drm-settings-btn drm-settings-primary" data-login>Log in</button>'
    +'</div></div>';
  }else{
   wrap.innerHTML='<div class="drm-settings-dlg drm-settings-d7">'
    +'<div class="drm-settings-grab" aria-hidden="true"></div>'
    +'<h3 id="drmSettingsTitle">Your settings</h3>'
    +'<p class="drm-settings-sub">'+text+'</p>'
    +'<button type="button" class="drm-settings-btn drm-settings-primary" data-login>Log in</button>'
    +'<button type="button" class="drm-settings-btn drm-settings-notnow" data-close>Not now</button>'
    +'</div>';
  }
  document.head.appendChild(style);
  document.body.appendChild(wrap);
  var prevOverflow=document.body.style.overflow;document.body.style.overflow="hidden";
  var sheet=wrap.querySelector(".drm-settings-dlg");
  if(sheet.animate)sheet.animate(
   [{opacity:0,transform:"translateY(22px) scale(.965)"},{opacity:1,transform:"translateY(0) scale(1)"}],
   {duration:700,easing:"cubic-bezier(.16,1,.3,1)",fill:"both"});
  var closing=false;
  function closeSheet(result){
   if(closing)return;closing=true;
   var done=function(){wrap.remove();style.remove();resolve(result);};
   if(sheet.animate){
    var a=sheet.animate(
     [{opacity:1,transform:"translateY(0) scale(1)"},{opacity:0,transform:"translateY(14px) scale(.975)"}],
     {duration:350,easing:"cubic-bezier(.4,0,1,1)",fill:"forwards"});
    if(a&&a.finished&&a.finished.then)a.finished.then(done,done);
    else setTimeout(done,350);
   }else done();
  }
  wrap.addEventListener("click",function(e){
   if(e.target.closest("[data-login]")){location.assign("/signup");return;}
   if(e.target.closest("[data-close]")||e.target===wrap)closeSheet("close");
  });
  document.addEventListener("keydown",function esc(e){
   if(e.key==="Escape"){document.removeEventListener("keydown",esc);closeSheet("close");}
  });
  var loginBtn=wrap.querySelector("[data-login]");
  if(loginBtn)loginBtn.focus();
 });
}
/* "Settings Sync" menu entry: open the popup in-page, no reload. */
async function openSettings(){
 if(document.querySelector(".drm-settings-backdrop"))return;
 if(!user&&lsGet("drm-header-state")){
  try{
   var me=await (await origFetch("/api/auth/me",{credentials:"same-origin"})).json();
   if(me&&me.authenticated&&me.user)user=me.user;
  }catch(e){}
 }
 if(!user){askGuest();return;}
 var account=null;
 try{
   var r=await origFetch("/api/user-settings",{credentials:"same-origin"});
   if(r.ok){var gd=await r.json();account=gd.settings||null;
     if(typeof gd.revision==="number")accountRevision=gd.revision;
     baseSnapshot=clone(account);}
 }catch(e){}
 var choice=await askMerge(account);
 if(!choice)return;
 lsSet(DECIDED_PREFIX+user.id+":"+DEV,choice);
 if(choice==="account"&&account){
   applySnapshot(account);
   if(!sessionStorage.getItem("drm-settings-reloaded")){
     sessionStorage.setItem("drm-settings-reloaded","1");location.reload();
   }
 }else{
   lastSent="";scheduleSave();           /* device wins -> save to account */
 }
}
document.addEventListener("click",function(e){
 if(!e.target.closest||!e.target.closest("[data-settings-sync]"))return;
 /* Close the menu first so the popup floats over the page. On mobile route
    through DRMAnimations: stripping classes alone left its inline
    inline transform/opacity behind and the drawer stayed visible. */
 var sb=document.getElementById("ytSidebar");
 var t=document.getElementById("menuToggle");
 if(sb&&sb.classList.contains("mobile-open")&&window.matchMedia("(max-width: 760px)").matches&&window.DRMAnimations){
  window.DRMAnimations.drawer({sidebar:sb,backdrop:document.getElementById("sidebarBackdrop"),toggle:t,open:false});
 }else{
  document.body.classList.remove("sidebar-open","drawer-open");
  if(sb){sb.classList.remove("mobile-open");["transition","animation","transform","opacity","visibility","pointer-events","will-change"].forEach(function(prop){sb.style.removeProperty(prop);});}
  ["sidebarBackdrop"].forEach(function(id){var b=document.getElementById(id);if(b)b.hidden=true;});
  if(t)t.setAttribute("aria-expanded","false");
 }
 openSettings();
});
function sameSettings(a,b){
 return JSON.stringify(a&&a.keys||{})===JSON.stringify(b&&b.keys||{})
     && JSON.stringify(a&&a.extra||{})===JSON.stringify(b&&b.extra||{});
}
/* Bind to the signed-in account: fetch account settings and run the
   same merge decision as page boot. Called at boot AND right after
   an in-page login/register (homepage setSignedIn), so settings
   changed after logging in save to the account without a reload.
   Deduped per user; switching accounts resets the sync base. */
function bindAccount(knownUser){
 if(knownUser&&knownUser.id&&boundUserId===knownUser.id)return bindingPromise||Promise.resolve();
 if(bindingPromise)return knownUser?bindingPromise.then(function(){return bindAccount(knownUser);}):bindingPromise;
 bindingPromise=initAccount(knownUser).catch(function(){}).then(function(){bindingPromise=null;});
 return bindingPromise;
}
async function initAccount(knownUser){
 if(!knownUser){
  /* Guest fast path: no signed-in hint -> zero server calls. */
  if(!lsGet("drm-header-state")){guestSave();return;}
  var me;
  try{me=await (await origFetch("/api/auth/me",{credentials:"same-origin"})).json();}catch(e){return;}
  if(!me||!me.authenticated||!me.user){guestSave();return;}
  knownUser=me.user;
 }
 if(boundUserId===knownUser.id&&user)return;
 if(user&&user.id!==knownUser.id){accountRevision=null;baseSnapshot=null;lastSent="";}
 user=knownUser;boundUserId=user.id;
 var account=null;
 try{
   var r=await origFetch("/api/user-settings",{credentials:"same-origin"});
   if(r.ok){var gd2=await r.json();account=gd2.settings||null;
     if(typeof gd2.revision==="number")accountRevision=gd2.revision;
     baseSnapshot=clone(account);}
 }catch(e){}
 var device=guestLoad()||snapshot();       /* 5B: device settings already applied */
 var decidedRaw=lsGet(DECIDED_PREFIX+user.id+":"+DEV),decided=!!decidedRaw;
 if(account&&meaningful(device)&&!sameSettings(device,account)&&!decided){
   var choice=await askMerge(account);     /* 4C: ask the user */
   if(!choice){/* not now: keep device settings, ask again next load */}
   else{lsSet(DECIDED_PREFIX+user.id+":"+DEV,choice);
   if(choice==="account"){
     applySnapshot(account);
     if(!sessionStorage.getItem("drm-settings-reloaded")){
       sessionStorage.setItem("drm-settings-reloaded","1");location.reload();return;
     }
   }else{
     lastSent="";scheduleSave();           /* device wins -> save to account */
   }}
 }else if(account&&(!meaningful(device)||sameSettings(device,account)||decidedRaw!=="device")){
   /* Account extra must reach DRMSettings.get() on every load (chat
      prefs etc.), not only on a fresh device. Old decided="1" records
      predate storing the choice; account was the dialog default. */
   if(account.extra&&typeof account.extra==="object"){extra=account.extra;applyExtra();}
   if(!meaningful(device))applySnapshot(account);
 }else if(!account&&meaningful(device)){
   lastSent="";scheduleSave();             /* first login: device settings go to account */
 }
 lsDel(GUEST_PREFIX+DEV);                  /* logged-in copy lives in the account */
}
window.DRMSettings={
 get:function(k){return extra[k];},
 set:function(k,v){if(SECRET_RE.test(k))return;extra[k]=v;applyExtra();scheduleSave();},
 snapshot:snapshot,
 /* 7B Hold-to-Reset + Undo: reset returns the previous snapshot —
    including unsaved edits still waiting on the save debounce
    (extra is in memory, pref keys are already in localStorage) —
    and never reloads, so unsaved work elsewhere on the page
    survives. The pending debounce is cancelled so it cannot
    re-save over the reset or race the Undo restore. */
 reset:async function(){
   clearTimeout(saveTimer);saveTimer=null;
   var prev=clone(stripSecrets(snapshot()));
   eraseBrowserSettings();
   clearTimeout(saveTimer);saveTimer=null;
   applyExtra();
   try{window.dispatchEvent(new CustomEvent("drm-settings-applied",{detail:{settings:snapshot()}}));}catch(e){}
   if(user){
     try{
       var r=await origFetch("/api/user-settings",{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({})});
       if(!r.ok)throw new Error("reset failed");
     }catch(e){
       applySnapshot(clone(prev));
       clearTimeout(saveTimer);saveTimer=null;
       throw e;
     }
   }
   accountRevision=0;baseSnapshot=null;lastSent="";
   return prev;
 },
 restore:async function(prev){
   if(!prev||typeof prev!=="object")return;
   clearTimeout(saveTimer);saveTimer=null;
   applySnapshot(clone(prev));
   clearTimeout(saveTimer);saveTimer=null;
   lastSent="";
   if(user)await saveNow(stripSecrets(snapshot()),false);
   else guestSave();
 },
 user:function(){return user;},
 bindAccount:bindAccount,
 open:openSettings
};
function boot(){delete extra.sidebarOpen;applyExtra();if(/[?&]settings-popup=1/.test(location.search)){askMerge(null);return;}bindAccount();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);
else boot();
})();
