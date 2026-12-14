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
  var selected="account"; /* default: Use my account (design 07 example) */
  var style=document.createElement("style");
  /* Cascade-proof: site global button/text rules (theme/site-shell/
     ui-preferences, some !important) were overriding these styles live
     (cards lost border/bg, Continue rendered black). Every declaration
     below is !important with doubled specificity. Sheet opacity/transform
     are NOT declared here so the Patel WAAPI animation can run. */
  style.textContent=
   ".drm-settings-sheet-backdrop.drm-settings-sheet-backdrop{position:fixed!important;inset:0!important;z-index:99999!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:16px!important;background:rgba(0,0,0,.55)!important}"
  +".drm-settings-sheet-backdrop .drm-settings-sheet.drm-settings-sheet{box-sizing:border-box!important;width:min(430px,100%)!important;max-width:430px!important;background:#242526!important;color:#e4e6eb!important;border-radius:22px!important;padding:10px 20px 24px!important;box-shadow:0 24px 60px rgba(0,0,0,.55)!important;font-family:Manrope,system-ui,-apple-system,'Segoe UI',sans-serif!important}"
  +".drm-settings-sheet-backdrop .drm-settings-sheet *{box-sizing:border-box!important}"
  +".drm-settings-sheet-backdrop .drm-settings-grab.drm-settings-grab{width:44px!important;height:5px!important;border-radius:99px!important;background:#4e4f50!important;margin:4px auto 16px!important}"
  +".drm-settings-sheet-backdrop .drm-settings-title.drm-settings-title{margin:0!important;font-size:20px!important;line-height:1.25!important;font-weight:700!important;color:#e4e6eb!important}"
  +".drm-settings-sheet-backdrop .drm-settings-sub.drm-settings-sub{margin:8px 0 16px!important;font-size:14.5px!important;line-height:1.5!important;color:#b0b3b8!important}"
  +".drm-settings-sheet-backdrop .drm-settings-options.drm-settings-options{display:flex!important;flex-direction:column!important;gap:10px!important;margin:0!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-option.drm-settings-option{display:flex!important;align-items:center!important;gap:13px!important;width:100%!important;min-height:68px!important;padding:14px 15px!important;border:1.5px solid #3e4042!important;border-radius:14px!important;background-color:#2a2b2c!important;background-clip:padding-box!important;-webkit-background-clip:padding-box!important;overflow:hidden!important;transform:none!important;will-change:auto!important;-webkit-tap-highlight-color:transparent!important;color:#e4e6eb!important;text-align:left!important;cursor:pointer!important;font:inherit!important;box-shadow:none!important;transition:background-color .18s,border-color .18s!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-option.drm-settings-option:hover{background-color:#303132!important;border-radius:14px!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-option.drm-settings-option:active{border-radius:14px!important;transform:none!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-option.drm-settings-option:focus:not(:focus-visible){outline:none!important;border-radius:14px!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-option.drm-settings-option.is-selected{border-color:#2d88ff!important;background-color:rgba(45,136,255,.09)!important;background-clip:padding-box!important;-webkit-background-clip:padding-box!important;border-radius:14px!important;overflow:hidden!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-option.drm-settings-option:focus-visible{outline:2px solid #2d88ff!important;outline-offset:2px!important}"
  +".drm-settings-sheet-backdrop .drm-settings-icon.drm-settings-icon{flex:0 0 44px!important;width:44px!important;height:44px!important;border-radius:50%!important;display:grid!important;place-items:center!important}"
  +".drm-settings-sheet-backdrop .drm-settings-icon svg{width:22px!important;height:22px!important;display:block!important}"
  +".drm-settings-sheet-backdrop .drm-settings-icon-device.drm-settings-icon-device{background:rgba(45,136,255,.16)!important;color:#5aa7ff!important}"
  +".drm-settings-sheet-backdrop .drm-settings-icon-account.drm-settings-icon-account{background:rgba(247,185,40,.16)!important;color:#f7c948!important}"
  +".drm-settings-sheet-backdrop .drm-settings-copy.drm-settings-copy{flex:1!important;min-width:0!important}"
  +".drm-settings-sheet-backdrop .drm-settings-copy strong{display:block!important;font-size:15.5px!important;line-height:1.3!important;font-weight:650!important;color:#e4e6eb!important}"
  +".drm-settings-sheet-backdrop .drm-settings-copy span{display:block!important;margin-top:2px!important;font-size:13px!important;line-height:1.35!important;color:#b0b3b8!important}"
  +".drm-settings-sheet-backdrop .drm-settings-radio.drm-settings-radio{flex:0 0 22px!important;width:22px!important;height:22px!important;border-radius:50%!important;border:2px solid #4e4f50!important;display:grid!important;place-items:center!important;background:transparent!important}"
  +".drm-settings-sheet-backdrop .drm-settings-radio::after{content:''!important;width:12px!important;height:12px!important;border-radius:50%!important;background-color:transparent!important;transition:none!important}"
  +".drm-settings-sheet-backdrop .drm-settings-option.is-selected .drm-settings-radio{border-color:#2d88ff!important}"
  +".drm-settings-sheet-backdrop .drm-settings-option.is-selected .drm-settings-radio::after{background-color:#2d88ff!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-continue.drm-settings-continue{display:block!important;width:100%!important;height:48px!important;margin-top:18px!important;border:0!important;border-radius:12px!important;background:#0866ff!important;color:#fff!important;font:inherit!important;font-size:15.5px!important;font-weight:600!important;cursor:pointer!important;box-shadow:none!important;transition:background .18s,transform .12s!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-continue.drm-settings-continue:hover{background:#075ce0!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-continue.drm-settings-continue:active{transform:scale(.98)!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-continue.drm-settings-continue:focus-visible{outline:2px solid #2d88ff!important;outline-offset:2px!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-continue.drm-settings-continue.is-saved{background:#1f9d55!important;color:#fff!important;cursor:default!important;transform:none!important}"
  +".drm-settings-sheet-backdrop button.drm-settings-continue.drm-settings-continue.is-saved:hover{background:#1f9d55!important}";
  var wrap=document.createElement("div");
  wrap.className="drm-settings-sheet-backdrop";
  wrap.setAttribute("role","dialog");wrap.setAttribute("aria-modal","true");
  wrap.setAttribute("aria-labelledby","drmSettingsTitle");
  var phone='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>';
  var userIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c1.4-3.2 4-4.8 7-4.8s5.6 1.6 7 4.8"/></svg>';
  wrap.innerHTML='<div class="drm-settings-sheet">'
   +'<div class="drm-settings-grab" aria-hidden="true"></div>'
   +'<h2 class="drm-settings-title" id="drmSettingsTitle">Your settings</h2>'
   +'<p class="drm-settings-sub">This device has its own settings, and your account has saved settings too. Which ones should we keep?</p>'
   +'<div class="drm-settings-options" role="radiogroup" aria-label="Settings to keep">'
   +'<button type="button" class="drm-settings-option" data-choice="device" role="radio" aria-checked="false">'
   +'<span class="drm-settings-icon drm-settings-icon-device">'+phone+'</span>'
   +'<span class="drm-settings-copy"><strong>Use this device</strong><span>Keep the settings saved on this browser</span></span>'
   +'<span class="drm-settings-radio" aria-hidden="true"></span></button>'
   +'<button type="button" class="drm-settings-option is-selected" data-choice="account" role="radio" aria-checked="true">'
   +'<span class="drm-settings-icon drm-settings-icon-account">'+userIcon+'</span>'
   +'<span class="drm-settings-copy"><strong>Use my account</strong><span>Load the settings saved to your account</span></span>'
   +'<span class="drm-settings-radio" aria-hidden="true"></span></button>'
   +'</div>'
   +'<button type="button" class="drm-settings-continue">Continue</button>'
   +'</div>';
  document.head.appendChild(style);
  document.body.appendChild(wrap);
  var sheet=wrap.querySelector(".drm-settings-sheet");
  /* Playlist Patel open animation: 700ms cubic-bezier(.16,1,.3,1). */
  if(sheet.animate)sheet.animate(
   [{opacity:0,transform:"translateY(22px) scale(.965)"},{opacity:1,transform:"translateY(0) scale(1)"}],
   {duration:700,easing:"cubic-bezier(.16,1,.3,1)",fill:"both"});
  var closing=false;
  function finish(){
   if(closing)return;closing=true;
   /* Design 07 example: Continue turns green "✓ Saved" first, holds
      ~900ms, only then the close animation runs. */
   var contBtn=wrap.querySelector(".drm-settings-continue");
   if(contBtn){contBtn.classList.add("is-saved");contBtn.textContent="\u2713 Saved";contBtn.setAttribute("aria-live","polite");}
   setTimeout(closeSheet,900);
  }
  function closeSheet(){
   var done=function(){wrap.remove();style.remove();resolve(selected);};
   /* Playlist Patel close animation: 350ms cubic-bezier(.4,0,1,1). */
   if(sheet.animate){
    var a=sheet.animate(
     [{opacity:1,transform:"translateY(0) scale(1)"},{opacity:0,transform:"translateY(14px) scale(.975)"}],
     {duration:350,easing:"cubic-bezier(.4,0,1,1)",fill:"forwards"});
    if(a&&a.finished&&a.finished.then)a.finished.then(done,done);
    else setTimeout(done,350);
   }else done();
  }
  wrap.addEventListener("click",function(e){
   var card=e.target.closest("[data-choice]");
   if(card&&!closing){ /* Tap selects only; Continue confirms. */
    selected=card.dataset.choice;
    wrap.querySelectorAll("[data-choice]").forEach(function(b){
     var on=b===card;
     b.classList.toggle("is-selected",on);
     b.setAttribute("aria-checked",on?"true":"false");
    });
    return;
   }
   if(e.target.closest(".drm-settings-continue"))finish();
  });
  var cont=wrap.querySelector(".drm-settings-continue");
  if(cont)cont.focus();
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
function boot(){watchSidebar();applyExtra();if(/[?&]settings-popup=1/.test(location.search)){askMerge(null);return;}initAccount();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);
else boot();
})();
