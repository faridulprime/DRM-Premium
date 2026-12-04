/* ================= SECTION: Mini audio player (header) ================= */
/* Mini audio player (2026-12-04): playlist from GET /api/audio-tracks, autoplay
   attempt with a first-interaction fallback (browsers block autoplay with sound
   for new visitors — the song starts on the visitor's first click/tap), play/pause
   + position + volume + current track remembered forever (logged-in: account via
   /api/audio-pref; guest: localStorage primary + server IP fallback), resume
   where stopped, auto-advance to the next track, one tab playing at a time via
   BroadcastChannel('drm-audio'). The player stays hidden until tracks load. */
(function(){
"use strict";
var LS_KEY="drm_audio_pref";
var BC_NAME="drm-audio";
var DEFAULT_PREF={playing:true,position:0,volume:0.8,track_id:null};
var tabId=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():"tab-"+Date.now()+"-"+Math.random().toString(36).slice(2);

var player=document.getElementById("drmAudioPlayer");
var audio=document.getElementById("drmAudio");
var playBtn=document.getElementById("dapPlay");
var titleEl=document.getElementById("dapTitle");
var progressEl=document.getElementById("dapProgress");
var progressFill=document.getElementById("dapProgressFill");
var nextBtn=document.getElementById("dapNext");
var muteBtn=document.getElementById("dapMute");
var volumeEl=document.getElementById("dapVolume");
if(!player||!audio||!playBtn||!titleEl||!progressEl||!progressFill||!nextBtn||!muteBtn||!volumeEl)return;

var tracks=[],currentIndex=0,pref={playing:true,position:0,volume:0.8,track_id:null};
var failedIds={},bc=null,firstInteractArmed=false,firstInteractHandler=null,silentPause=false;
var shouldPlay=true,restorePosition=0;
var lastLocalSave=0,lastServerSave=0,volumeSaveTimer=null,lastVolume=0.8;

function clampVolume(v){v=Number(v);if(!Number.isFinite(v))return 0.8;return Math.min(1,Math.max(0,v));}
function currentTrack(){return tracks[currentIndex]||null;}
function currentTrackId(){var t=currentTrack();return t?t.id:null;}
function setTitle(t){if(!titleEl)return;titleEl.textContent=t?t.title:"No track";titleEl.title=t?(t.title+(t.artist?" \u2014 "+t.artist:"")):"No track";}
function setPlayingUI(playing){
 if(playing){player.classList.add("is-playing");playBtn.setAttribute("aria-label","Pause");}
 else{player.classList.remove("is-playing");playBtn.setAttribute("aria-label","Play");}
}
function setProgressUI(){
 var d=audio.duration,pct=0;
 if(Number.isFinite(d)&&d>0)pct=Math.min(100,Math.max(0,(audio.currentTime/d)*100));
 if(progressFill)progressFill.style.width=pct+"%";
 if(progressEl)progressEl.setAttribute("aria-valuenow",String(Math.round(pct)));
}
function broadcast(type){
 if(!bc)return;
 try{bc.postMessage({type:type,tabId:tabId,trackId:currentTrackId()});}catch(e){}
}
function readLocalPref(){
 try{
  var raw=localStorage.getItem(LS_KEY);
  if(!raw)return null;
  var p=JSON.parse(raw);
  if(!p||typeof p!=="object")return null;
  return p;
 }catch(e){return null;}
}
function prefState(){
 return {playing:!audio.paused,position:Number.isFinite(audio.currentTime)?audio.currentTime:0,volume:audio.volume,track_id:currentTrackId()};
}
function saveLocal(){
 try{localStorage.setItem(LS_KEY,JSON.stringify(prefState()));}catch(e){}
 lastLocalSave=Date.now();
}
function saveServerNow(){
 var body=prefState();
 fetch("/api/audio-pref",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}).catch(function(){});
 lastServerSave=Date.now();
}
function savePref(kind){
 // kind: "state" (play/pause/track/volume — save now) or "position" (throttled).
 saveLocal();
 var now=Date.now();
 if(kind==="state"){saveServerNow();return;}
 if(now-lastServerSave>=15000)saveServerNow();
}
function saveBeforeUnload(){
 saveLocal();
 try{
  fetch("/api/audio-pref",{method:"POST",credentials:"same-origin",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify(prefState())}).catch(function(){});
 }catch(e){}
}

function setTrack(index,autoplay){
 if(!tracks.length)return;
 currentIndex=((index%tracks.length)+tracks.length)%tracks.length;
 var t=currentTrack();
 if(!t)return;
 setTitle(t);
 restorePosition=0;
 if(audio.getAttribute("src")!==t.url){audio.src=t.url;audio.load();}
 else{audio.currentTime=0;}
 if(autoplay){attemptPlay();}
 savePref("state");
 broadcast("track");
}
function setTrackById(id,autoplay){
 for(var i=0;i<tracks.length;i++){if(tracks[i].id===id){setTrack(i,autoplay);return true;}}
 return false;
}
function nextTrack(autoplay){
 if(!tracks.length)return;
 setTrack(currentIndex+1,autoplay);
}
function attemptPlay(){
 var p;
 try{p=audio.play();}catch(e){setPlayingUI(false);return;}
 if(p&&typeof p.then==="function"){
  p.then(function(){setPlayingUI(true);broadcast("playing");})
   .catch(function(err){
    setPlayingUI(false);
    // Autoplay was blocked by the browser (new visitor): start on the first
    // click/tap/keypress anywhere on the page instead.
    if(err&&err.name==="NotAllowedError")armFirstInteraction();
   });
 }else{setPlayingUI(true);}
}
function disarmFirstInteraction(){
 if(!firstInteractArmed)return;
 firstInteractArmed=false;
 if(firstInteractHandler){
  document.removeEventListener("pointerdown",firstInteractHandler,true);
  document.removeEventListener("keydown",firstInteractHandler,true);
  firstInteractHandler=null;
 }
}
function armFirstInteraction(){
 if(firstInteractArmed)return;
 firstInteractArmed=true;
 firstInteractHandler=function(ev){
  // A click/tap/keypress on the player's own controls handles playback
  // itself — do not auto-attempt here or it double-toggles with the
  // button's own click handler (first click would cancel itself).
  // Stay armed for the next interaction outside the player.
  if(ev&&ev.target&&ev.target.closest&&ev.target.closest(".drm-audio-player"))return;
  disarmFirstInteraction();
  if(shouldPlay&&audio.paused)attemptPlay();
 };
 document.addEventListener("pointerdown",firstInteractHandler,true);
 document.addEventListener("keydown",firstInteractHandler,true);
}
function togglePlay(){
 if(audio.paused){shouldPlay=true;attemptPlay();}
 else{shouldPlay=false;audio.pause();}
}
function seekToRatio(ratio){
 var d=audio.duration;
 if(!Number.isFinite(d)||d<=0)return;
 audio.currentTime=Math.min(Math.max(0,ratio),1)*d;
 setProgressUI();
 savePref("position");
}

playBtn.addEventListener("click",function(){togglePlay();});
nextBtn.addEventListener("click",function(){nextTrack(true);});
muteBtn.addEventListener("click",function(){
 if(audio.muted){
  audio.muted=false;
  audio.volume=lastVolume;
  volumeEl.value=String(lastVolume);
  player.classList.remove("is-muted");
 }else{
  lastVolume=audio.volume>0?audio.volume:0.8;
  audio.muted=true;
  volumeEl.value="0";
  player.classList.add("is-muted");
 }
});
volumeEl.addEventListener("input",function(){
 var v=clampVolume(volumeEl.value);
 audio.volume=v;
 if(v>0&&audio.muted)audio.muted=false;
 if(v===0){player.classList.add("is-muted");}else{player.classList.remove("is-muted");}
 if(volumeSaveTimer)clearTimeout(volumeSaveTimer);
 volumeSaveTimer=setTimeout(function(){savePref("state");},500);
});
progressEl.addEventListener("click",function(ev){
 var rect=progressEl.getBoundingClientRect();
 if(!rect||rect.width<=0)return;
 seekToRatio((ev.clientX-rect.left)/rect.width);
});
progressEl.addEventListener("keydown",function(ev){
 var d=audio.duration;
 if(!Number.isFinite(d)||d<=0)return;
 if(ev.key==="ArrowRight"){audio.currentTime=Math.min(d,audio.currentTime+5);ev.preventDefault();}
 else if(ev.key==="ArrowLeft"){audio.currentTime=Math.max(0,audio.currentTime-5);ev.preventDefault();}
 else if(ev.key==="Home"){audio.currentTime=0;ev.preventDefault();}
 else if(ev.key==="End"){audio.currentTime=d;ev.preventDefault();}
 else{return;}
 setProgressUI();
 savePref("position");
});

audio.addEventListener("play",function(){shouldPlay=true;setPlayingUI(true);broadcast("playing");savePref("state");disarmFirstInteraction();});
audio.addEventListener("pause",function(){
 setPlayingUI(false);
 if(!silentPause)savePref("state");
 silentPause=false;
});
audio.addEventListener("ended",function(){nextTrack(shouldPlay);});
audio.addEventListener("timeupdate",function(){
 setProgressUI();
 if(!audio.paused){
  var now=Date.now();
  if(now-lastLocalSave>=5000)savePref("position");
 }
});
audio.addEventListener("loadedmetadata",function(){
 failedIds={};
 var d=audio.duration;
 if(Number.isFinite(d)&&d>0&&restorePosition>0){
  audio.currentTime=Math.min(restorePosition,Math.max(0,d-0.5));
 }
 restorePosition=0;
 setProgressUI();
 if(shouldPlay)attemptPlay();
});
audio.addEventListener("error",function(){
 // A track URL failed (bad link, offline host): try the next track once each.
 // If every track failed, stay paused on the current title — never crash the page.
 var t=currentTrack();
 if(t)failedIds[t.id]=true;
 var failedCount=0;
 for(var k in failedIds){if(failedIds[k])failedCount++;}
 if(tracks.length&&failedCount<tracks.length){nextTrack(shouldPlay);}
 else{setPlayingUI(false);}
});
window.addEventListener("beforeunload",saveBeforeUnload);

if("BroadcastChannel" in window){
 try{
  bc=new BroadcastChannel(BC_NAME);
  bc.onmessage=function(ev){
   var d=ev.data||{};
   if(!d||d.tabId===tabId)return;
   if(d.type==="playing"){
    // Another tab started playing: yield (pause silently so the shared
    // stored preference still says "playing" — yielding is not a user pause).
    if(!audio.paused){silentPause=true;audio.pause();}
    if(d.trackId&&d.trackId!==currentTrackId())setTrackById(d.trackId,false);
    setPlayingUI(false);
   }else if(d.type==="track"){
    if(d.trackId&&d.trackId!==currentTrackId())setTrackById(d.trackId,false);
   }
   // "paused" from another tab: nothing to do — this tab stays as it is.
  };
 }catch(e){bc=null;}
}

function loadPref(){
 return fetch("/api/auth/me",{credentials:"same-origin"})
  .then(function(r){return r.ok?r.json():{authenticated:false};})
  .catch(function(){return {authenticated:false};})
  .then(function(me){
   if(me&&me.authenticated){
    // Logged in: the account is the source of truth.
    return fetch("/api/audio-pref",{credentials:"same-origin"})
     .then(function(r){return r.ok?r.json():null;})
     .catch(function(){return null;});
   }
   var local=readLocalPref();
   if(local)return local;
   // Guest with no local preference: fall back to the server IP record.
   return fetch("/api/audio-pref",{credentials:"same-origin"})
    .then(function(r){return r.ok?r.json():null;})
    .catch(function(){return null;});
  })
  .then(function(p){
   var out={playing:DEFAULT_PREF.playing,position:DEFAULT_PREF.position,volume:DEFAULT_PREF.volume,track_id:DEFAULT_PREF.track_id};
   if(p&&typeof p==="object"){
    if(p.playing===true||p.playing===false)out.playing=p.playing;
    else if(p.playing===1)out.playing=true;
    else if(p.playing===0)out.playing=false;
    if(Number.isFinite(Number(p.position))&&Number(p.position)>=0)out.position=Number(p.position);
    out.volume=clampVolume(p.volume);
    if(typeof p.track_id==="string"&&p.track_id)out.track_id=p.track_id;
   }
   return out;
  });
}

fetch("/api/audio-tracks",{credentials:"same-origin"})
 .then(function(r){return r.ok?r.json():null;})
 .catch(function(){return null;})
 .then(function(data){
  var list=(data&&Array.isArray(data.tracks))?data.tracks:[];
  tracks=list.filter(function(t){return t&&typeof t.id==="string"&&typeof t.url==="string"&&t.url;});
  if(!tracks.length)return;
  return loadPref().then(function(p){
   pref=p;
   shouldPlay=pref.playing;
   restorePosition=pref.position;
   var idx=0;
   if(pref.track_id){
    for(var i=0;i<tracks.length;i++){if(tracks[i].id===pref.track_id){idx=i;break;}}
   }
   currentIndex=idx;
   var t=currentTrack();
   setTitle(t);
   audio.volume=clampVolume(pref.volume);
   volumeEl.value=String(audio.volume);
   lastVolume=audio.volume>0?audio.volume:0.8;
   if(audio.volume===0)player.classList.add("is-muted");
   audio.src=t.url;
   player.classList.add("is-ready");
   setPlayingUI(false);
   // Position is restored in loadedmetadata; autoplay is attempted there too.
   // If metadata is already cached, loadedmetadata may have fired already —
   // cover that case here as well.
   if(audio.readyState>=1){
    var d=audio.duration;
    if(Number.isFinite(d)&&d>0&&restorePosition>0)audio.currentTime=Math.min(restorePosition,Math.max(0,d-0.5));
    restorePosition=0;
    if(shouldPlay)attemptPlay();
   }
  });
 })
 .catch(function(){/* Player stays hidden; the page never breaks. */});
})();
