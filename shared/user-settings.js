/* DRM-Premium user settings persistence (2026-12-14, owner spec 1C/2/3B/4C/5B/6A/7A/9A/10B).
   Guest: settings live ONLY on this device (localStorage), namespaced by a
   stable per-browser device id so people sharing one IP/WiFi never clash.
   No server calls for guests. Logged-in (7A, gallery site-big-errors-10):
   the ACCOUNT copy is always the base and this device's changes are an
   overlay diff layered on top — a reload in "This device" mode starts
   from the account values, never from defaults, so one toggle can no
   longer overwrite the whole account set. "Saved" is shown only after
   the server confirms; a failed save keeps the overlay on this device
   and offers Retry. Logout erases settings from the browser; the
   account copy stays. Passwords/tokens/OTP are NEVER stored here. */
(function(){
"use strict";
if(window.DRMSettings)return;
var DEVICE_KEY="drm-device-id";
var GUEST_PREFIX="drm-settings:guest:";
var DECIDED_PREFIX="drm-settings:decided:";
var OVERLAY_PREFIX="drm-settings:overlay:";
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
var saveTimer=null;
var accountRevision=null;  /* server revision this device last synced */
var baseSnapshot=null;     /* account base: settings as last known on the server */
var deviceOverlay=null;    /* this device's diff layered over the account base */
var prevLocal=null;        /* last local snapshot (diff source before base loads) */
var applyingSnapshot=false;/* applying base/overlay must not record itself as a change */
var saveState="idle",saveUiArmed=false,saveInFlight=null,savePill=null,savePillTimer=null;
function snapshot(){
 var out={v:1,keys:{},extra:clone(extra)};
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
 applyingSnapshot=true;
 if(s.keys)PREF_KEYS.forEach(function(k){
   if(typeof s.keys[k]==="string")lsSet(k,s.keys[k]);else lsDel(k);
 });
 extra=(s.extra&&typeof s.extra==="object")?clone(s.extra):{};
 applyingSnapshot=false;
 applyExtra();
 try{window.dispatchEvent(new CustomEvent("drm-settings-applied",{detail:{settings:clone(s)}}));}catch(e){}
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
/* ---- 7A account base + device overlay ----
   Effective settings = account base with the device overlay applied.
   The overlay holds ONLY keys this device actually changed (null =
   deleted here), persisted per account+device so an unsaved change
   survives a reload and can be retried — it is never a whole
   snapshot, so defaults can never clobber the account. */
function emptySettings(){return {v:1,keys:{},extra:{}};}
function normalizeSettings(s){
 var out=emptySettings();
 if(s&&typeof s==="object"){
  if(s.keys&&typeof s.keys==="object")out.keys=clone(s.keys);
  if(s.extra&&typeof s.extra==="object")out.extra=clone(s.extra);
 }
 return out;
}
function overlayIsEmpty(o){
 return !o||(!Object.keys(o.keys||{}).length&&!Object.keys(o.extra||{}).length);
}
function overlayStorageKey(){return user?OVERLAY_PREFIX+user.id+":"+DEV:null;}
function loadOverlay(){
 var k=overlayStorageKey();if(!k)return null;
 try{var o=JSON.parse(lsGet(k)||"null");
  if(o&&typeof o==="object")return {keys:(o.keys&&typeof o.keys==="object")?o.keys:{},
   extra:(o.extra&&typeof o.extra==="object")?o.extra:{}};
 }catch(e){}
 return null;
}
function persistOverlay(){
 var k=overlayStorageKey();if(!k)return;
 if(overlayIsEmpty(deviceOverlay))lsDel(k);
 else lsSet(k,JSON.stringify(deviceOverlay));
}
function clearOverlay(){deviceOverlay=null;var k=overlayStorageKey();if(k)lsDel(k);}
function applyOverlay(base,overlay){
 var out=normalizeSettings(base);
 if(!overlay)return out;
 ["keys","extra"].forEach(function(part){
  var entries=overlay[part]||{};
  Object.keys(entries).forEach(function(k){
   if(entries[k]===null)delete out[part][k];else out[part][k]=clone(entries[k]);
  });
 });
 return out;
}
/* Diff of local against a known base (deletions included). Only used
   when local was derived from that base, so a missing key is a real
   deletion — never an unloaded default. */
function diffOverlay(base,local){
 var out={keys:{},extra:{}};
 ["keys","extra"].forEach(function(part){
  var b=(base&&base[part])||{},l=(local&&local[part])||{};
  var names={};Object.keys(b).forEach(function(n){names[n]=1;});
  Object.keys(l).forEach(function(n){names[n]=1;});
  Object.keys(names).forEach(function(n){
   if(JSON.stringify(b[n])===JSON.stringify(l[n]))return;
   out[part][n]=(n in l)?clone(l[n]):null;
  });
 });
 return out;
}
/* Overlay from a standalone device snapshot ("This device" choice /
   first login): only keys the device actually has count as choices;
   anything missing inherits the account value instead of deleting it. */
function presentOverlay(local){
 var out={keys:{},extra:{}};
 if(!local)return out;
 ["keys","extra"].forEach(function(part){
  var l=local[part]||{};
  Object.keys(l).forEach(function(n){out[part][n]=clone(l[n]);});
 });
 return out;
}
function pruneOverlay(){
 if(!baseSnapshot||overlayIsEmpty(deviceOverlay))return;
 deviceOverlay=diffOverlay(baseSnapshot,applyOverlay(baseSnapshot,deviceOverlay));
 if(overlayIsEmpty(deviceOverlay))deviceOverlay=null;
 persistOverlay();
}
function recordLocalChange(){
 if(!user||applyingSnapshot)return;
 var local=stripSecrets(clone(snapshot()));
 if(baseSnapshot){
  deviceOverlay=diffOverlay(baseSnapshot,local);
  if(overlayIsEmpty(deviceOverlay))deviceOverlay=null;
 }else{
  /* Base not loaded yet (offline boot): record only what changed
     since the last local snapshot, as explicit overlay entries. */
  deviceOverlay=deviceOverlay||{keys:{},extra:{}};
  if(prevLocal){
   var d=diffOverlay(prevLocal,local);
   ["keys","extra"].forEach(function(part){
    Object.keys(d[part]).forEach(function(n){deviceOverlay[part][n]=d[part][n];});
   });
  }
  if(overlayIsEmpty(deviceOverlay))deviceOverlay=null;
 }
 prevLocal=local;
 persistOverlay();
}
/* Save status: "Saved" exists only after the server confirms (or a
   guest's local write). Failure keeps the overlay and shows Retry —
   in the settings sheet footer when open, else a small pill. */
function saveStatusHtml(){
 if(saveState==="saving")return "Saving\u2026";
 if(saveState==="saved")return "<b>\u2713 Saved</b> \u00b7 "+
  new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",second:"2-digit"})+" \u00b7 no reload";
 if(saveState==="error")return "Could not save. "+
  '<button type="button" data-drm-settings-retry style="background:#0866ff;color:#fff;border:0;border-radius:999px;padding:4px 14px;font:inherit;font-weight:700;cursor:pointer">Retry</button>';
 return "";
}
function setSaveState(state,arm){
 saveState=state;
 if(arm)saveUiArmed=true;
 var footer=document.querySelector("[data-set-saved]");
 if(footer&&(state==="saving"||state==="saved"||state==="error")){
  footer.classList.toggle("is-error",state==="error");
  footer.innerHTML=saveStatusHtml();
 }
 clearTimeout(savePillTimer);
 var showPill=!footer&&(state==="error"||(saveUiArmed&&(state==="saving"||state==="saved")));
 if(showPill){
  if(!savePill){
   savePill=document.createElement("div");
   savePill.setAttribute("role","status");savePill.setAttribute("aria-live","polite");
   savePill.style.cssText="position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:100000;display:flex;align-items:center;gap:10px;background:rgba(28,28,29,.82);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.16);border-radius:999px;padding:10px 18px;color:#f5f5f7;font:14px 'Segoe UI',system-ui,sans-serif;box-shadow:0 16px 40px rgba(0,0,0,.45)";
   document.body.appendChild(savePill);
  }
  savePill.style.display="flex";
  savePill.innerHTML=saveStatusHtml();
  if(state==="saved")savePillTimer=setTimeout(function(){
   if(savePill)savePill.style.display="none";saveUiArmed=false;
  },2600);
 }else if(savePill)savePill.style.display="none";
 try{window.dispatchEvent(new CustomEvent("drm-settings-save-state",{detail:{state:state}}));}catch(e){}
}
document.addEventListener("click",function(e){
 if(e.target.closest&&e.target.closest("[data-drm-settings-retry]"))flushSave();
});
async function fetchAccountBase(){
 try{
  var r=await origFetch("/api/user-settings",{credentials:"same-origin"});
  if(!r.ok)return false;
  var d=await r.json();
  baseSnapshot=normalizeSettings(d.settings);
  if(typeof d.revision==="number")accountRevision=d.revision;
  return true;
 }catch(e){return false;}
}
async function doSave(retried){
 if(!user){guestSave();setSaveState("saved");return true;}
 recordLocalChange();
 if(!baseSnapshot){
  setSaveState("saving");
  if(!await fetchAccountBase()){setSaveState("error");return false;}
  /* Start from the account values, overlay on top. */
  applySnapshot(applyOverlay(baseSnapshot,deviceOverlay));
  prevLocal=stripSecrets(clone(snapshot()));
  pruneOverlay();
 }
 if(overlayIsEmpty(deviceOverlay)){setSaveState("saved");return true;}
 setSaveState("saving");
 var merged=stripSecrets(applyOverlay(baseSnapshot,deviceOverlay));
 var payload={settings:merged};
 if(accountRevision!==null)payload.baseRevision=accountRevision;
 var r;
 try{
  r=await origFetch("/api/user-settings",{method:"POST",credentials:"same-origin",
    headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 }catch(e){setSaveState("error");return false;}
 if(r.ok){
  var d=null;try{d=await r.json();}catch(e){}
  if(d&&typeof d.revision==="number")accountRevision=d.revision;
  baseSnapshot=merged;
  clearOverlay();
  prevLocal=clone(merged);
  setSaveState("saved");
  return true;
 }
 if(r.status===409&&!retried){
  /* Another device saved first: its settings become the new base,
     this device's overlay reapplies on top, one retry. */
  var c=null;try{c=await r.json();}catch(e){}
  if(c&&typeof c.revision==="number"){
   baseSnapshot=normalizeSettings(c.settings);
   accountRevision=c.revision;
   applySnapshot(applyOverlay(baseSnapshot,deviceOverlay));
   prevLocal=stripSecrets(clone(snapshot()));
   return doSave(true);
  }
 }
 setSaveState("error");
 return false;
}
function saveNow(){
 if(saveInFlight)return saveInFlight;
 var run=doSave(false);
 saveInFlight=run;
 run.then(function(){if(saveInFlight===run)saveInFlight=null;},
          function(){if(saveInFlight===run)saveInFlight=null;});
 return run;
}
function flushSave(){
 clearTimeout(saveTimer);saveTimer=null;
 saveUiArmed=true;
 return saveNow();
}
function scheduleSave(){
 recordLocalChange();
 setSaveState("saving");
 clearTimeout(saveTimer);
 saveTimer=setTimeout(function(){
  if(!user){guestSave();setSaveState("saved");return;} /* guest: device only, zero server */
  saveNow();
 },2000);                                   /* debounced: no server pressure */
}
/* Capture existing preference writes site-wide without touching every feature. */
var origSet=Storage.prototype.setItem,origDel=Storage.prototype.removeItem;
Storage.prototype.setItem=function(k,v){
 origSet.call(this,k,v);
 if(this===window.localStorage&&!applyingSnapshot&&PREF_KEYS.indexOf(k)!==-1)scheduleSave();
};
Storage.prototype.removeItem=function(k){
 origDel.call(this,k);
 if(this===window.localStorage&&!applyingSnapshot&&PREF_KEYS.indexOf(k)!==-1)scheduleSave();
};
function eraseBrowserSettings(){
 applyingSnapshot=true;
 PREF_KEYS.forEach(lsDel);
 applyingSnapshot=false;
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
   p=p.then(function(r){if(r.ok){clearOverlay();user=null;boundUserId=null;accountRevision=null;baseSnapshot=null;prevLocal=null;saveUiArmed=false;setSaveState("idle");eraseBrowserSettings();applyExtra();}return r;});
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
  +".drm-settings-backdrop button.drm-settings-opt-card{display:flex;align-items:center;gap:13px;width:100%;text-align:left;padding:14px 15px;border:1.5px solid #3e4042;border-radius:14px;background-color:#2a2b2c;background-clip:padding-box;-webkit-background-clip:padding-box;overflow:hidden;transform:none;will-change:auto;color:#e4e6eb;font:inherit;cursor:pointer;box-shadow:none;min-height:68px;transition:border-color .15s,background-color .15s}"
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
   /* 7A: no "Saved" flash here — the choice is only saved once the
      server confirms (flushSave status pill / sheet footer). */
   setTimeout(closeSheet,250);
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
 /* 7A: always start from the account base. If it cannot be loaded,
    nothing is chosen or overwritten — Retry re-runs the save path. */
 if(!await fetchAccountBase()){setSaveState("error",true);return;}
 var account=baseSnapshot;
 var choice=await askMerge(account);
 if(!choice)return;
 lsSet(DECIDED_PREFIX+user.id+":"+DEV,choice);
 if(choice==="account"){
   clearOverlay();
   applySnapshot(account); /* applied in place, never a reload */
   prevLocal=stripSecrets(clone(snapshot()));
   setSaveState("saved",true); /* account copy is already on the server */
 }else{
   /* This device: its present keys become the overlay over the
      account base (missing keys inherit, never delete), then save —
      "Saved" only when the server confirms, Retry on failure. */
   deviceOverlay=presentOverlay(stripSecrets(clone(snapshot())));
   pruneOverlay();
   applySnapshot(applyOverlay(baseSnapshot,deviceOverlay));
   prevLocal=stripSecrets(clone(snapshot()));
   flushSave();
 }
}
/* 6A Frosted Settings Sheet (gallery uiux-errors-10d): Settings &
   privacy opens this real sheet — every section, every toggle wired
   to the same DRMSettings extra keys the components already read
   (chat/notifications/display) plus profile bio/location visibility.
   Saved in place, never a reload. The sync question lives inside as
   the Account section's Settings Sync row (openSettings above). */
var SET_TOGGLES=[
 ["Chat","Enter to send, read receipts",[
  ["chatEnterToSend","Enter to send","Off: Enter adds a new line, Ctrl+Enter sends",true],
  ["chatReadReceipts","Read receipts","Let people see when you've read their messages",true],
  ["chatSounds","Message sounds","Play a sound for new messages",true],
  ["chatPopup","Pop-up new messages","Open the chat dock when a message arrives",true],
  ["chatDnd","Do Not Disturb","Pause message sounds and pop-ups",false],
  ["chatActiveStatus","Active Status","Show when you're online",true]]],
 ["Notifications","Mentions, uploads, reports",[
  ["notifBadge","Unread badge","Show the count on the bell",true],
  ["notifAutoRefresh","Auto-refresh","Check for new notifications every 15 seconds",true]]],
 ["Display","Compact cards, animations",[
  ["displayReduceMotion","Reduce motion","Turn off animations",false]]]
];
function setSheetCss(){
 /* Gallery 6A exact: .sheet frosted values, .setrow, .switch,
    .status; backdrop/close/segmented reuse the sheet's own scale. */
 return ".drm-set-backdrop{position:fixed;inset:0;z-index:99998;display:flex;align-items:flex-end;justify-content:center;padding:16px;background:rgba(0,0,0,.55)}"
  +"@media(min-width:761px){.drm-set-backdrop{align-items:center}}"
  +".drm-set-sheet{box-sizing:border-box;width:min(480px,100%);max-height:calc(100dvh - 32px);overflow-y:auto;overscroll-behavior:contain;background:rgba(28,28,29,.72);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.14);border-radius:18px;padding:14px;box-shadow:0 16px 40px rgba(0,0,0,.45);color:#f5f5f7;font-family:'Segoe UI',system-ui,-apple-system,Arial,sans-serif;animation:drmSetUp .28s ease}"
  +"@keyframes drmSetUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}"
  +".drm-set-sheet *{box-sizing:border-box}"
  +".drm-set-head{display:flex;align-items:center;gap:10px}"
  +".drm-set-head h3{margin:0;font-size:17px;flex:1;min-width:0}"
  +".drm-set-x{width:36px;height:36px;flex:none;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#fff;font-size:15px;cursor:pointer}"
  +".drm-set-sec{margin-top:16px}"
  +".drm-set-sec h4{margin:0;font-size:14px}"
  +".drm-set-sec p{margin:2px 0 4px;color:#98989d;font-size:12.5px;line-height:1.45}"
  +".drm-set-row{display:flex;align-items:center;gap:12px;padding:11px 2px;border-bottom:1px solid rgba(255,255,255,.07);width:100%;text-align:left;background:transparent;border-top:0;border-left:0;border-right:0;color:#f5f5f7;font:inherit;cursor:pointer;text-decoration:none}"
  +".drm-set-row:last-child{border-bottom:0}"
  +".drm-set-grow{flex:1;min-width:0}"
  +".drm-set-t{display:block;font-size:14px}"
  +".drm-set-s{display:block;color:#98989d;font-size:12.5px;line-height:1.45;margin-top:1px}"
  +".drm-set-switch{width:48px;height:28px;border-radius:999px;background:#48484a;border:0;position:relative;flex:none;padding:0;cursor:pointer}"
  +".drm-set-switch::after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.2s}"
  +".drm-set-switch[aria-checked='true']{background:#00e676}"
  +".drm-set-switch[aria-checked='true']::after{left:23px}"
  +".drm-set-switch:disabled{opacity:.38;cursor:not-allowed}"
  +".drm-set-seg{display:flex;gap:6px;flex:none}"
  +".drm-set-seg button{border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#fff;border-radius:999px;padding:7px 11px;font:inherit;font-size:13px;cursor:pointer}"
  +".drm-set-seg button.on{background:#00e676;color:#052b18;border-color:#00e676;font-weight:800}"
  +".drm-set-saved{margin-top:12px;font-size:13px;color:#aeaeb2}"
  +".drm-set-saved b{color:#00e676}"
  +".drm-set-saved.is-error{color:#ff6961;font-weight:750}"
  /* 3A Frosted Security Vault (gallery uiux-errors-10g) exact:
     .fl labels, inputs, .btn/.btn-g/.btn-r pills, .list/.item,
     .badge.g, .small — same values, vault-prefixed names. */
  +".drm-vault{margin-top:14px}"
  +".drm-vault-h{font-size:14px}"
  +".drm-vault-fl{display:block;font-size:12.5px;color:#b8babd;margin:10px 0 6px}"
  +".drm-vault-input{width:100%;background:#2b2c2d;border:1px solid rgba(255,255,255,.12);color:#fff;border-radius:11px;padding:11px 12px;font:inherit;font-size:14px;min-width:0}"
  +".drm-vault-input:focus-visible{outline:2px solid #5aa7ff;outline-offset:2px}"
  /* 9 custom: normal eye, manual show/hide only; sheet is rebuilt per
     open, so reopening always starts masked. */
  +".drm-vault-passwrap{position:relative;display:block}"
  +".drm-vault-passwrap .drm-vault-input{padding-right:44px;box-sizing:border-box}"
  +".drm-vault-eye{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:36px;height:36px;min-width:36px;min-height:36px;margin:0;padding:0;border:0;border-radius:50%;background:transparent;color:#9a9da2;display:grid;place-items:center;cursor:pointer}"
  +".drm-vault-eye:hover{background:rgba(255,255,255,.08);color:#e5e8eb}"
  +".drm-vault-eye svg{width:19px;height:19px;fill:none;stroke:currentColor}"
  +".drm-vault-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0;margin-top:12px}"
  +".drm-vault-btn{background:#3a3b3c;color:#fff;padding:9px 14px;border-radius:999px;font-weight:650;font-size:13.5px;border:1px solid rgba(255,255,255,.09);font-family:inherit;cursor:pointer}"
  +".drm-vault-btn:hover{background:#4f5051}"
  +".drm-vault-btn-g{background:#00e676;color:#04150b}"
  +".drm-vault-btn-g:hover{background:#35ef92}"
  +".drm-vault-btn-r{background:transparent;color:#ff6b5e;border:1px solid rgba(245,63,39,.65)}"
  +".drm-vault-btn-r:hover{background:rgba(245,63,39,.14)}"
  +".drm-vault-btn:disabled{opacity:.55;cursor:default}"
  +".drm-vault-msg{font-size:12px;color:#9a9da1}"
  +".drm-vault-msg.is-error{color:#ff6b5e}"
  +".drm-vault-sess-h{display:block;margin:18px 0 10px;font-size:14px}"
  +".drm-vault-list{display:grid;gap:9px}"
  +".drm-vault-item{display:flex;gap:11px;align-items:center;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.07);border-radius:13px;padding:11px;min-width:0}"
  +".drm-vault-ico{font-size:20px;flex:none}"
  +".drm-vault-grow{flex:1;min-width:0}"
  +".drm-vault-title{font-weight:700;line-height:1.35}"
  +".drm-vault-small{font-size:12px;color:#9a9da1}"
  +".drm-vault-badge{font-size:11px;font-weight:750;padding:3px 8px;border-radius:999px;background:rgba(0,230,118,.14);color:#00e676;flex:none}"
  +"@media(prefers-reduced-motion:reduce){.drm-set-sheet{animation:none}.drm-set-switch::after{transition:none}}";
}
function setPrefValue(key,def){
 var v=extra[key];
 if(key==="displayReduceMotion"&&v===undefined)v=lsGet("drm-displayReduceMotion")==="1";
 return v===undefined?def:!!v;
}
function openSettingsSheet(){
 if(document.querySelector(".drm-set-backdrop"))return;
 var style=document.createElement("style");style.textContent=setSheetCss();
 var wrap=document.createElement("div");
 wrap.className="drm-set-backdrop";
 wrap.setAttribute("role","dialog");wrap.setAttribute("aria-modal","true");
 wrap.setAttribute("aria-labelledby","drmSetTitle");
 var toggleRow=function(key,label,sub,def){
  return '<div class="drm-set-row"><span class="drm-set-grow"><span class="drm-set-t">'+label+'</span>'
   +'<span class="drm-set-s">'+sub+'</span></span>'
   +'<button type="button" class="drm-set-switch" role="switch" data-set-pref="'+key+'" data-set-def="'+(def?1:0)+'" aria-checked="'+setPrefValue(key,def)+'" aria-label="'+label+'"></button></div>';
 };
 var sections=SET_TOGGLES.map(function(sec){
  return '<div class="drm-set-sec"><h4>'+sec[0]+'</h4><p>'+sec[1]+'</p>'
   +sec[2].map(function(t){return toggleRow(t[0],t[1],t[2],t[3]);}).join("")
   +(sec[0]==="Display"
     ?'<div class="drm-set-row"><span class="drm-set-grow"><span class="drm-set-t">Text size</span><span class="drm-set-s">Make text easier to read</span></span>'
      +'<span class="drm-set-seg" role="group" aria-label="Text size">'
      +["s","m","l","xl"].map(function(v){return '<button type="button" data-set-textsize="'+v+'" aria-pressed="false">'+v.toUpperCase()+'</button>';}).join("")
      +'</span></div>'
     :"")
   +'</div>';
 }).join("");
 wrap.innerHTML='<div class="drm-set-sheet">'
  +'<div class="drm-set-head"><h3 id="drmSetTitle">Settings &amp; privacy</h3>'
  +'<button type="button" class="drm-set-x" data-set-close aria-label="Close settings">✕</button></div>'
  +'<div class="drm-set-sec"><h4>Account</h4><p>Email, password, sessions</p>'
  +'<a class="drm-set-row" href="/profile"><span class="drm-set-grow"><span class="drm-set-t">Edit profile</span><span class="drm-set-s">Name, photo, bio and location</span></span><span aria-hidden="true">›</span></a>'
  +'<button type="button" class="drm-set-row" data-set-sync><span class="drm-set-grow"><span class="drm-set-t">Settings Sync</span><span class="drm-set-s">Keep these settings on your account or this device</span></span><span aria-hidden="true">›</span></button>'
  /* 3A Frosted Security Vault: real change-password + sessions. */
  +'<div class="drm-vault"><b class="drm-vault-h">🔒 Password</b>'
  +'<form data-vault-form novalidate>'
  +'<label class="drm-vault-fl" for="drmVaultCurrent">Current password</label>'
  +'<span class="drm-vault-passwrap"><input class="drm-vault-input" type="password" id="drmVaultCurrent" data-vault-current placeholder="••••••••" autocomplete="current-password"><button type="button" class="drm-vault-eye" data-vault-eye="drmVaultCurrent" aria-label="Show password" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="eye-open" d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle class="eye-open" cx="12" cy="12" r="3.2"/><path class="eye-off" d="M4 4l16 16" hidden/><path class="eye-off" d="M9.9 5.2A9.4 9.4 0 0 1 12 5c6 0 9.5 7 9.5 7a17.6 17.6 0 0 1-3.3 4M6 7.5A16.8 16.8 0 0 0 2.5 12S6 19 12 19c1.4 0 2.7-.4 3.9-1" hidden/><path class="eye-off" d="M9.9 9.9a3.2 3.2 0 0 0 4.2 4.2" hidden/></svg></button></span>'
  +'<label class="drm-vault-fl" for="drmVaultNew">New password (কমপক্ষে 8 অক্ষর)</label>'
  +'<span class="drm-vault-passwrap"><input class="drm-vault-input" type="password" id="drmVaultNew" data-vault-new placeholder="New password" autocomplete="new-password"><button type="button" class="drm-vault-eye" data-vault-eye="drmVaultNew" aria-label="Show password" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="eye-open" d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle class="eye-open" cx="12" cy="12" r="3.2"/><path class="eye-off" d="M4 4l16 16" hidden/><path class="eye-off" d="M9.9 5.2A9.4 9.4 0 0 1 12 5c6 0 9.5 7 9.5 7a17.6 17.6 0 0 1-3.3 4M6 7.5A16.8 16.8 0 0 0 2.5 12S6 19 12 19c1.4 0 2.7-.4 3.9-1" hidden/><path class="eye-off" d="M9.9 9.9a3.2 3.2 0 0 0 4.2 4.2" hidden/></svg></button></span>'
  +'<div class="drm-vault-row"><button class="drm-vault-btn drm-vault-btn-g" type="submit" data-vault-submit>Change password</button>'
  +'<span class="drm-vault-msg" data-vault-msg role="status" aria-live="polite"></span></div></form>'
  +'<b class="drm-vault-sess-h">Active sessions</b>'
  +'<div class="drm-vault-list" data-vault-sessions><span class="drm-vault-small">Loading sessions…</span></div>'
  +'</div>'
  +'</div>'
  +sections
  +'<div class="drm-set-sec"><h4>Privacy</h4><p>Who can follow / message</p>'
  +'<div class="drm-set-row"><span class="drm-set-grow"><span class="drm-set-t">Bio public</span><span class="drm-set-s">Show your bio on your public profile</span></span>'
  +'<button type="button" class="drm-set-switch" role="switch" data-set-privacy="bio_public" aria-checked="true" aria-label="Bio public" disabled></button></div>'
  +'<div class="drm-set-row"><span class="drm-set-grow"><span class="drm-set-t">Location public</span><span class="drm-set-s">Show your location on your public profile</span></span>'
  +'<button type="button" class="drm-set-switch" role="switch" data-set-privacy="location_public" aria-checked="true" aria-label="Location public" disabled></button></div>'
  +'<p data-set-privacy-note>Loading privacy…</p></div>'
  +'<div class="drm-set-saved" data-set-saved role="status" aria-live="polite">Changes are saved automatically</div>'
  +'</div>';
 document.head.appendChild(style);
 document.body.appendChild(wrap);
 var prevOverflow=document.body.style.overflow;document.body.style.overflow="hidden";
 var prevFocus=document.activeElement;
 var savedEl=wrap.querySelector("[data-set-saved]");
 /* 7A: markSaved is only for server-confirmed saves (privacy PUT);
    settings toggles go through scheduleSave -> setSaveState. */
 function markSaved(){setSaveState("saved",true);}
 var privacyRetry=null;
 function markError(msg,retryFn){
  savedEl.classList.add("is-error");
  privacyRetry=retryFn||null;
  savedEl.innerHTML="";
  savedEl.appendChild(document.createTextNode(msg+" "));
  if(retryFn){
   var rb=document.createElement("button");
   rb.type="button";rb.textContent="Retry";rb.setAttribute("data-set-privacy-retry","");
   rb.style.cssText="background:#0866ff;color:#fff;border:0;border-radius:999px;padding:4px 14px;font:inherit;font-weight:700;cursor:pointer";
   savedEl.appendChild(rb);
  }
 }
 function syncValues(){
  wrap.querySelectorAll("[data-set-pref]").forEach(function(b){
   b.setAttribute("aria-checked",String(setPrefValue(b.dataset.setPref,b.dataset.setDef==="1")));
  });
  var ts=extra.displayTextSize;
  if(["s","m","l","xl"].indexOf(ts)===-1)ts=extra.displayLargerText?"l":"m";
  wrap.querySelectorAll("[data-set-textsize]").forEach(function(b){
   var on=b.dataset.setTextsize===ts;
   b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on));
  });
 }
 function announce(){
  try{window.dispatchEvent(new CustomEvent("drm-settings-applied",{detail:{settings:snapshot()}}));}catch(e){}
 }
 syncValues();
 if(saveState==="saving"||saveState==="error")setSaveState(saveState);
 /* Account base may still be loading: re-sync once it lands so the
    sheet never shows defaults over account values (7A). */
 bindAccount().then(function(){if(wrap.isConnected)syncValues();});
 /* Privacy: real profile visibility, loaded then saved per toggle. */
 var privacyNote=wrap.querySelector("[data-set-privacy-note]");
 (async function(){
  try{
   var r=await origFetch("/api/profile",{credentials:"same-origin"});
   if(r.status===401){privacyNote.textContent="Log in to change profile privacy.";return;}
   var d=await r.json().catch(function(){return {};});
   if(!r.ok||!d.profile)throw new Error("load");
   if(!String(d.profile.full_name||"").trim()){
    privacyNote.innerHTML='Complete your profile first — <a href="/profile" style="color:#5aa7ff">Edit profile</a>';
    return;
   }
   privacyNote.remove();
   wrap.querySelectorAll("[data-set-privacy]").forEach(function(b){
    b.disabled=false;
    b.setAttribute("aria-checked",String(d.profile[b.dataset.setPrivacy]!==0));
   });
  }catch(e){privacyNote.textContent="Could not load privacy settings.";}
 })();
 /* 3A Security Vault wiring: server verifies the current password
    and revokes other sessions; the list shows real sessions only
    (device/location captured at sign-in, never any token). */
 var vaultMsg=wrap.querySelector("[data-vault-msg]");
 var vaultList=wrap.querySelector("[data-vault-sessions]");
 var vaultForm=wrap.querySelector("[data-vault-form]");
 function vaultNote(text,isError){
  vaultMsg.textContent=text||"";
  vaultMsg.classList.toggle("is-error",!!isError);
 }
 function vaultEsc(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){
  return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
 function vaultAgo(sec){
  var diff=Math.max(0,Math.floor(Date.now()/1000)-Number(sec||0));
  if(diff<60)return"Just now";
  if(diff<3600){var m=Math.floor(diff/60);return m+(m===1?" min ago":" mins ago");}
  if(diff<86400){var h=Math.floor(diff/3600);return h+(h===1?" hour ago":" hours ago");}
  if(diff<2592000){var d=Math.floor(diff/86400);return d+(d===1?" day ago":" days ago");}
  return new Date(Number(sec)*1000).toLocaleDateString([],{day:"numeric",month:"short",year:"numeric"});
 }
 async function loadVaultSessions(){
  try{
   var r=await origFetch("/api/auth/sessions",{credentials:"same-origin"});
   var d=await r.json().catch(function(){return {};});
   if(r.status===401){
    vaultList.innerHTML='<span class="drm-vault-small">Log in to manage password and sessions.</span>';
    vaultForm.querySelectorAll("input,button").forEach(function(el){el.disabled=true;});
    return;
   }
   if(!r.ok||!Array.isArray(d.sessions))throw new Error(d.error||"load");
   vaultList.innerHTML=d.sessions.map(function(sess){
    var icon=sess.kind==="mobile"||sess.kind==="tablet"?"📱":"💻";
    var sub=sess.current
     ?[sess.location,"This device","Active now"].filter(Boolean).join(" · ")
     :[sess.location,vaultAgo(sess.created_at)].filter(Boolean).join(" · ");
    return '<div class="drm-vault-item"><span class="drm-vault-ico" aria-hidden="true">'+icon+'</span>'
     +'<div class="drm-vault-grow"><div class="drm-vault-title">'+vaultEsc(sess.device||"Unknown device")+'</div>'
     +'<div class="drm-vault-small">'+vaultEsc(sub)+'</div></div>'
     +(sess.current
       ?'<span class="drm-vault-badge">Current</span>'
       :'<button type="button" class="drm-vault-btn drm-vault-btn-r" data-vault-revoke="'+vaultEsc(sess.id)+'">Revoke</button>')
     +'</div>';
   }).join("")||'<span class="drm-vault-small">No active sessions.</span>';
  }catch(e){
   vaultList.innerHTML='<span class="drm-vault-small">Could not load sessions.</span>';
  }
 }
 loadVaultSessions();
 function setVaultVisible(btn,show){
  var input=wrap.querySelector("#"+btn.dataset.vaultEye);
  if(!input)return;
  input.type=show?"text":"password";
  btn.querySelectorAll(".eye-open").forEach(function(p){p.hidden=show;});
  btn.querySelectorAll(".eye-off").forEach(function(p){p.hidden=!show;});
  btn.setAttribute("aria-label",show?"Hide password":"Show password");
  btn.setAttribute("aria-pressed",show?"true":"false");
 }
 wrap.querySelectorAll("[data-vault-eye]").forEach(function(btn){
  btn.addEventListener("click",function(){
   var input=wrap.querySelector("#"+btn.dataset.vaultEye);
   if(input){setVaultVisible(btn,input.type==="password");input.focus();}
  });
 });
 vaultForm.addEventListener("submit",async function(e){
  e.preventDefault();
  var cur=wrap.querySelector("[data-vault-current]"),nw=wrap.querySelector("[data-vault-new]");
  var btn=wrap.querySelector("[data-vault-submit]");
  if(!cur.value){vaultNote("Current password দিন",true);cur.focus();return;}
  if(nw.value.length<8){vaultNote("New password কমপক্ষে 8 অক্ষর",true);nw.focus();return;}
  btn.disabled=true;vaultNote("");
  try{
   var r=await origFetch("/api/auth/change-password",{method:"POST",credentials:"same-origin",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({current_password:cur.value,new_password:nw.value})});
   var d=await r.json().catch(function(){return {};});
   if(!r.ok)throw new Error(d.error||"Could not change password.");
   cur.value="";nw.value="";
   wrap.querySelectorAll("[data-vault-eye]").forEach(function(b){setVaultVisible(b,false);});
   vaultNote("Password বদলে গেল ✓ অন্য session গুলো logout");
   loadVaultSessions();
  }catch(err){vaultNote(err.message||"Could not change password.",true);}
  btn.disabled=false;
 });
 vaultList.addEventListener("click",async function(e){
  var btn=e.target.closest("[data-vault-revoke]");
  if(!btn||btn.disabled)return;
  btn.disabled=true;
  try{
   var r=await origFetch("/api/auth/sessions/revoke",{method:"POST",credentials:"same-origin",
    headers:{"Content-Type":"application/json"},body:JSON.stringify({id:btn.dataset.vaultRevoke})});
   var d=await r.json().catch(function(){return {};});
   if(!r.ok)throw new Error(d.error||"Could not revoke session.");
   var item=btn.closest(".drm-vault-item");if(item)item.remove();
   vaultNote("Session revoke হলো — ওই device logout");
  }catch(err){btn.disabled=false;vaultNote(err.message||"Could not revoke session.",true);}
 });
 function closeSheet(){
  document.removeEventListener("keydown",onKey,true);
  window.removeEventListener("drm-settings-applied",onApplied);
  document.body.style.overflow=prevOverflow;
  wrap.remove();style.remove();
  if(prevFocus&&prevFocus.isConnected)prevFocus.focus({preventScroll:true});
 }
 function onKey(e){
  if(e.key!=="Escape")return;
  if(document.querySelector(".drm-settings-backdrop"))return; /* sync dialog owns Esc */
  e.preventDefault();closeSheet();
 }
 function onApplied(){syncValues();}
 document.addEventListener("keydown",onKey,true);
 window.addEventListener("drm-settings-applied",onApplied);
 wrap.addEventListener("click",async function(e){
  if(e.target.closest("[data-set-privacy-retry]")){if(privacyRetry)privacyRetry();return;}
  if(e.target===wrap||e.target.closest("[data-set-close]")){closeSheet();return;}
  if(e.target.closest("[data-set-sync]")){await openSettings();syncValues();return;}
  var tsBtn=e.target.closest("[data-set-textsize]");
  if(tsBtn){
   var v=tsBtn.dataset.setTextsize;
   extra.displayTextSize=v;delete extra.displayLargerText;applyExtra();scheduleSave();
   try{lsSet("drm-displayTextSize",v);lsDel("drm-displayLargerText");}catch(err){}
   syncValues();announce();return; /* Saved after server OK only */
  }
  var priv=e.target.closest("[data-set-privacy]");
  if(priv){
   var nextPriv=priv.getAttribute("aria-checked")!=="true";
   var savePrivacy=async function(){
    priv.disabled=true;
    setSaveState("saving",true);
    var payload={};payload[priv.dataset.setPrivacy]=nextPriv;
    try{
     var pr=await origFetch("/api/profile",{method:"PUT",credentials:"same-origin",
      headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
     var pd=await pr.json().catch(function(){return {};});
     if(!pr.ok)throw new Error(pd.error||"Could not save privacy.");
     priv.setAttribute("aria-checked",String(pd.profile[priv.dataset.setPrivacy]!==0));
     markSaved(); /* server confirmed */
    }catch(err){markError(err.message||"Could not save privacy.",savePrivacy);}
    priv.disabled=false;
   };
   savePrivacy();return;
  }
  var sw=e.target.closest("[data-set-pref]");
  if(!sw)return;
  var key=sw.dataset.setPref,next=sw.getAttribute("aria-checked")!=="true";
  extra[key]=next;applyExtra();scheduleSave();
  if(key==="displayReduceMotion")try{lsSet("drm-displayReduceMotion",next?"1":"0");}catch(err){}
  sw.setAttribute("aria-checked",String(next));
  if(key==="chatActiveStatus"){
   origFetch("/api/presence",{method:"POST",headers:{"Content-Type":"application/json"},
    credentials:"same-origin",body:JSON.stringify(next?{}:{active:false})}).catch(function(){});
  }
  announce(); /* Saved after server OK only (scheduleSave status) */
 });
 wrap.querySelector("[data-set-close]").focus({preventScroll:true});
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
 if(user&&user.id!==knownUser.id){accountRevision=null;baseSnapshot=null;deviceOverlay=null;prevLocal=null;}
 user=knownUser;boundUserId=user.id;
 var account=null,accountLoaded=false;
 try{
   var r=await origFetch("/api/user-settings",{credentials:"same-origin"});
   if(r.ok){var gd2=await r.json();account=gd2.settings||null;accountLoaded=true;
     if(typeof gd2.revision==="number")accountRevision=gd2.revision;
     baseSnapshot=normalizeSettings(account);}
 }catch(e){}
 var device=guestLoad()||snapshot();
 var decidedRaw=lsGet(DECIDED_PREFIX+user.id+":"+DEV),decided=!!decidedRaw;
 deviceOverlay=loadOverlay();
 var overlayPending=!overlayIsEmpty(deviceOverlay);
 if(!accountLoaded){
  /* Offline / server error: keep local values, keep the overlay,
     never save a whole snapshot blind. Retry fetches the base
     first, then layers the overlay on it. */
  prevLocal=stripSecrets(clone(snapshot()));
  if(overlayPending)setSaveState("error",true);
  lsDel(GUEST_PREFIX+DEV);
  return;
 }
 if(meaningful(account)&&meaningful(device)&&!sameSettings(device,account)&&!decided&&!overlayPending){
   var choice=await askMerge(account);     /* 4C: ask the user */
   if(!choice){
     /* Not now: device keys ride as an unsaved overlay over the
        account base; ask again next load, overwrite nothing. */
     deviceOverlay=presentOverlay(device);pruneOverlay();
     applySnapshot(applyOverlay(baseSnapshot,deviceOverlay));
   }else{
     lsSet(DECIDED_PREFIX+user.id+":"+DEV,choice);
     if(choice==="account"){
       clearOverlay();
       applySnapshot(account); /* applied in place, never a reload */
     }else{
       deviceOverlay=presentOverlay(device);pruneOverlay();
       applySnapshot(applyOverlay(baseSnapshot,deviceOverlay));
       flushSave(); /* Saved only after server OK, Retry on failure */
     }
   }
 }else if(decidedRaw==="device"){
   /* 7A core fix: "This device" reload starts from the ACCOUNT
      base with the device overlay on top — never from defaults —
      so the next toggle cannot overwrite the account set. A legacy
      device copy (pre-overlay) contributes only its present keys. */
   if(!overlayPending&&meaningful(device)&&!sameSettings(device,account)){
     deviceOverlay=presentOverlay(device);pruneOverlay();
   }
   applySnapshot(applyOverlay(baseSnapshot,deviceOverlay));
 }else if(account){
   /* Account base (+ any unsaved overlay from a failed save). */
   applySnapshot(applyOverlay(baseSnapshot,deviceOverlay));
 }else if(meaningful(device)){
   /* First login, no account copy yet: device keys become the
      overlay over an empty base and save to the account. */
   deviceOverlay=presentOverlay(device);pruneOverlay();
   applySnapshot(applyOverlay(baseSnapshot,deviceOverlay));
   flushSave();
 }else{
   applySnapshot(applyOverlay(baseSnapshot,deviceOverlay));
 }
 prevLocal=stripSecrets(clone(snapshot()));
 lsDel(GUEST_PREFIX+DEV);                  /* logged-in copy lives in the account */
 /* An overlay that survived a reload was never confirmed by the
    server: surface Retry instead of pretending it saved. */
 if(overlayPending&&!overlayIsEmpty(deviceOverlay))setSaveState("error",true);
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
       recordLocalChange();
       throw e;
     }
   }
   accountRevision=0;baseSnapshot=emptySettings();clearOverlay();
   prevLocal=stripSecrets(clone(snapshot()));
   return prev;
 },
 restore:async function(prev){
   if(!prev||typeof prev!=="object")return;
   clearTimeout(saveTimer);saveTimer=null;
   applySnapshot(clone(prev));
   clearTimeout(saveTimer);saveTimer=null;
   if(user){
     deviceOverlay=presentOverlay(stripSecrets(clone(prev)));
     pruneOverlay();
     prevLocal=stripSecrets(clone(snapshot()));
     var restored=await saveNow(); /* Saved/Retry status via setSaveState */
     if(!restored)throw new Error("restore save failed");
   }else guestSave();
 },
 user:function(){return user;},
 bindAccount:bindAccount,
 open:openSettings,
 openSheet:openSettingsSheet
};
function boot(){delete extra.sidebarOpen;applyExtra();if(/[?&]settings-popup=1/.test(location.search)){askMerge(null);return;}bindAccount();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);
else boot();
})();
