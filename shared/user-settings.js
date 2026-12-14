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
var PREF_KEYS=["drm_audio_pref","drm-theme","drm-ui-root-snapshot","drm-ui-pinned-controls",
 "drm-ui-fullscreen","drm-ui-window-accent","drm-premium-settings-studio-v2.0",
 "drm-emoji-tone","drm-emoji-recent","drm-ui-recent-movies","drm-upload-actor-photos"];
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
var extra={};               /* language / notifications / sidebar etc. */
var saveTimer=null,lastSent="";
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
 if(typeof extra.sidebarOpen==="boolean"&&window.innerWidth>760){
   document.body&&document.body.classList.toggle("sidebar-open",extra.sidebarOpen);
 }
}
function guestSave(){
 lsSet(GUEST_PREFIX+DEV,JSON.stringify(snapshot()));
}
function guestLoad(){
 try{return JSON.parse(lsGet(GUEST_PREFIX+DEV)||"null");}catch(e){return null;}
}
function scheduleSave(){
 clearTimeout(saveTimer);
 saveTimer=setTimeout(function(){
   if(!user){guestSave();return;}          /* guest: device only, zero server */
   var body=JSON.stringify({settings:stripSecrets(snapshot())});
   if(body===lastSent)return;
   lastSent=body;
   fetch("/api/user-settings",{method:"POST",credentials:"same-origin",
     headers:{"Content-Type":"application/json"},body:body}).catch(function(){lastSent="";});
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
/* Sidebar state (desktop). */
function watchSidebar(){
 if(!document.body)return;
 var last=document.body.classList.contains("sidebar-open");
 new MutationObserver(function(){
   var now=document.body.classList.contains("sidebar-open");
   if(now!==last){last=now;extra.sidebarOpen=now;scheduleSave();}
 }).observe(document.body,{attributes:true,attributeFilter:["class"]});
}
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
   p=p.then(function(r){if(r.ok){user=null;eraseBrowserSettings();}return r;});
 }
 return p;
};
function askMerge(accountSettings){
 return new Promise(function(resolve){
   var wrap=document.createElement("div");
   wrap.setAttribute("role","dialog");wrap.setAttribute("aria-modal","true");
   wrap.style.cssText="position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:rgba(0,0,0,.55)";
   wrap.innerHTML='<div style="background:#252728;color:#e5e8eb;border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:22px;max-width:400px;width:calc(100vw - 40px);font:15px/1.5 Manrope,system-ui,sans-serif">'
     +'<h2 style="margin:0 0 8px;font-size:18px">Your settings</h2>'
     +'<p style="margin:0 0 18px;color:#aeb4ba">This device has its own settings, and your account has saved settings too. Which ones should we keep?</p>'
     +'<div style="display:flex;gap:10px;flex-wrap:wrap">'
     +'<button type="button" data-choice="device" style="flex:1;padding:11px;border:0;border-radius:10px;background:#0866ff;color:#fff;font-weight:700;cursor:pointer">Use this device</button>'
     +'<button type="button" data-choice="account" style="flex:1;padding:11px;border:0;border-radius:10px;background:#3b3d3e;color:#e5e8eb;font-weight:700;cursor:pointer">Use my account</button>'
     +'</div></div>';
   wrap.addEventListener("click",function(e){
     var b=e.target.closest("[data-choice]");
     if(!b)return;
     wrap.remove();resolve(b.dataset.choice);
   });
   document.body.appendChild(wrap);
 });
}
function sameSettings(a,b){
 return JSON.stringify(a&&a.keys||{})===JSON.stringify(b&&b.keys||{})
     && JSON.stringify(a&&a.extra||{})===JSON.stringify(b&&b.extra||{});
}
async function initAccount(){
 /* Guest fast path: no signed-in hint -> zero server calls. */
 if(!lsGet("drm-header-state")){guestSave();return;}
 var me;
 try{me=await (await origFetch("/api/auth/me",{credentials:"same-origin"})).json();}catch(e){return;}
 if(!me||!me.authenticated||!me.user){guestSave();return;}
 user=me.user;
 var account=null;
 try{
   var r=await origFetch("/api/user-settings",{credentials:"same-origin"});
   if(r.ok)account=(await r.json()).settings||null;
 }catch(e){}
 var device=guestLoad()||snapshot();       /* 5B: device settings already applied */
 var decided=lsGet(DECIDED_PREFIX+user.id+":"+DEV)==="1";
 if(account&&meaningful(device)&&!sameSettings(device,account)&&!decided){
   var choice=await askMerge(account);     /* 4C: ask the user */
   lsSet(DECIDED_PREFIX+user.id+":"+DEV,"1");
   if(choice==="account"){
     applySnapshot(account);
     if(!sessionStorage.getItem("drm-settings-reloaded")){
       sessionStorage.setItem("drm-settings-reloaded","1");location.reload();return;
     }
   }else{
     lastSent="";scheduleSave();           /* device wins -> save to account */
   }
 }else if(account&&!meaningful(device)){
   applySnapshot(account);                 /* new device, nothing local: account wins */
 }else if(!account&&meaningful(device)){
   lastSent="";scheduleSave();             /* first login: device settings go to account */
 }
 lsDel(GUEST_PREFIX+DEV);                  /* logged-in copy lives in the account */
}
window.DRMSettings={
 get:function(k){return extra[k];},
 set:function(k,v){if(SECRET_RE.test(k))return;extra[k]=v;applyExtra();scheduleSave();},
 snapshot:snapshot,
 reset:async function(){                  /* 9A */
   eraseBrowserSettings();
   if(user){try{await origFetch("/api/user-settings",{method:"DELETE",credentials:"same-origin"});}catch(e){}}
   location.reload();
 },
 user:function(){return user;}
};
function boot(){watchSidebar();applyExtra();initAccount();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);
else boot();
})();
