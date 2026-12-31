/* ================= SECTION: Audio player — Soft Capsule (header) ================= */
/* Soft Capsule design V1.0 (2026-12-14, owner zip): seek row + capsule
   controls, surface #3b3d3e / hover #4f5051 (DRM-AudioPlayer-v1.0/audio-player.css). From the
   previous player only the button animations and the playlist Patel
   animation were kept. Engine unchanged:
   Mini audio player (2026-12-04): playlist from GET /api/audio-tracks; starts
   paused on every page load and plays only after an explicit player action.
   Position + volume + current track remembered (logged-in: account via
   /api/audio-pref; guest: localStorage only, no server); saved
   position is restored while paused, and saved playing state is never resumed.
   Repeat-one loops the current song, repeat-all cycles the playlist, and off
   stops after the current song; one tab plays at a time via BroadcastChannel.
   The player stays hidden until tracks load.
   Playlist control; Previous/Next live inside the player (2026-12-14).
   The playlist panel opens with the Patel animation (direct panel.animate()
   with the Patel keyframes — NOT window.DRMAnim, whose reduced-motion gate
   made the panel snap; see
   openPlaylist). Owner-only star ranking: the owner ranks
   songs 1/2/3 (gold/silver/bronze) and ranked songs are selected first, in rank
   order. Visitors still have to press Play. Non-owners see no star boxes. */
(function(){
"use strict";
var LS_KEY="drm_audio_pref";
var BC_NAME="drm-audio";
var DEFAULT_PREF={playing:false,position:0,volume:0.8,track_id:null};
var tabId=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():"tab-"+Date.now()+"-"+Math.random().toString(36).slice(2);

var player=document.getElementById("drmAudioPlayer");
var audio=document.getElementById("drmAudio");
var playBtn=document.getElementById("dapPlay");
var repeatBtn=document.getElementById("dapRepeat");
var titleEl=document.getElementById("dapTitle");
var artistEl=document.getElementById("dapArtist");
var timeCurrentEl=document.getElementById("dapTimeCurrent");
var timeDurationEl=document.getElementById("dapTimeDuration");
var progressEl=document.getElementById("dapProgress");
var progressFill=document.getElementById("dapProgressFill");
var playlistBtn=document.getElementById("dapPlaylist");
var panel=document.getElementById("dapPlaylistPanel");
var plList=document.getElementById("dapPlList");
var plCount=document.getElementById("dapPlCount");
var rankMenu=document.getElementById("dapRankMenu");
var rankErr=document.getElementById("dapRankErr");
var muteBtn=document.getElementById("dapMute");
var volumeEl=document.getElementById("dapVolume");
var prevBtn=document.getElementById("dapPrev");
var errorEl=document.getElementById("dapError");
var volumeWrap=document.getElementById("dapVolumeWrap");
var mutePopBtn=document.getElementById("dapMutePop");
var nextBtn=document.getElementById("dapNext");
var loadingPill=document.getElementById("dapLoadingPill");
var topbar=player&&player.closest?player.closest(".topbar"):null;
if(!player||!audio||!playBtn||!titleEl||!progressEl||!progressFill||!muteBtn||!volumeEl)return;

var tracks=[],currentIndex=0,pref={playing:false,position:0,volume:0.8,track_id:null};
var repeatMode="all";
var failedIds={},bc=null,silentPause=false;
var shouldPlay=false,restorePosition=0,playAfterLoad=false;
var isOwner=false,panelOpen=false,rankMenuTrackId=null,durations={};
var lastLocalSave=0,lastServerSave=0,volumeSaveTimer=null,lastVolume=0.8;
/* 1A Auto-Duck Cinema (gallery uiux-errors-10g): while a trailer is
   open the site music fades out and pauses, then resumes at the same
   volume on close — only if it was playing (or loading to play).
   duckState holds the user's real volume + resume intent; duckVolume
   is that same volume exposed to prefState() while the fade envelope
   owns audio.volume, so a save mid-fade never stores the ducked
   level as the user's volume. */
var duckState=null,duckFadeTimer=null,duckVolume=null;

function setVolumeUI(v){volumeEl.value=String(v);volumeEl.style.setProperty("--volume",(v*100)+"%");var pct=document.getElementById("dapVolumePct");if(pct)pct.textContent=String(Math.round(v*100));}
function clampVolume(v){v=Number(v);if(!Number.isFinite(v))return 0.8;return Math.min(1,Math.max(0,v));}
function currentTrack(){return tracks[currentIndex]||null;}
function currentTrackId(){var t=currentTrack();return t?t.id:null;}
function isOwnerUser(){return isOwner||(typeof window!=="undefined"&&window.DUFSOwner===true);}
function fmtDur(sec){if(!Number.isFinite(sec)||sec<=0)return "";sec=Math.round(sec);var m=Math.floor(sec/60),s=sec%60;return m+":"+(s<10?"0":"")+s;}
function showError(msg){if(errorEl){errorEl.textContent=msg||"";errorEl.hidden=!msg;}}
function setTitle(t){if(!titleEl)return;titleEl.textContent=t?t.title:"No track";titleEl.title=t?(t.title+(t.artist?" \u2014 "+t.artist:"")):"No track";if(artistEl){artistEl.textContent=t&&t.artist?t.artist:"";artistEl.hidden=!(t&&t.artist);}}
function setRepeatMode(mode,animate){
 repeatMode=mode==="one"||mode==="all"?mode:"off";
 audio.loop=repeatMode==="one";
 if(!repeatBtn)return;
 var label=repeatMode==="one"?"Repeat one":repeatMode==="all"?"Repeat all":"Repeat off";
 repeatBtn.dataset.repeatMode=repeatMode;
 repeatBtn.setAttribute("aria-label",label);
 repeatBtn.setAttribute("aria-pressed",repeatMode==="off"?"false":"true");
 repeatBtn.title=label;
 if(animate){repeatBtn.classList.remove("is-rotating");void repeatBtn.offsetWidth;repeatBtn.classList.add("is-rotating");}
}
setRepeatMode(repeatMode,false);
/* 2A Frosted Buffer Ring: ring + Loading pill show only while a
   requested playback is actually buffering (waiting/stalled, or a
   play() whose data is not ready yet); playing/canplay/pause/error
   clear it. A paused restore-load never shows it. */
var buffering=false;
function setBuffering(on){
 buffering=!!on;
 player.classList.toggle("is-buffering",buffering);
 if(loadingPill)loadingPill.hidden=!buffering;
 playBtn.setAttribute("aria-busy",buffering?"true":"false");
 if(buffering)playBtn.setAttribute("aria-label","Loading");
 else playBtn.setAttribute("aria-label",audio.paused?"Play":"Pause");
}
function setPlayingUI(playing){
 var active=!!playing;
 if(active){player.classList.add("is-playing");playBtn.setAttribute("aria-label","Pause");}
 else{player.classList.remove("is-playing");playBtn.setAttribute("aria-label","Play");}
 if(active&&topbar)topbar.classList.add("has-audio-started");
 if(topbar)topbar.classList.toggle("is-audio-playing",active);
 markPlayingRow(active); /* 2A: row eq bars + ❚❚/▶ follow real state */
}
function setProgressUI(){
 var d=audio.duration,pct=0;
 if(Number.isFinite(d)&&d>0)pct=Math.min(100,Math.max(0,(audio.currentTime/d)*100));
 if(progressFill)progressFill.style.width=pct+"%";
 if(progressEl)progressEl.setAttribute("aria-valuenow",String(Math.round(pct)));
 if(timeCurrentEl)timeCurrentEl.textContent=fmtDur(audio.currentTime)||"0:00";
 if(timeDurationEl)timeDurationEl.textContent=fmtDur(d)||"0:00";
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
 return {playing:!audio.paused,position:Number.isFinite(audio.currentTime)?audio.currentTime:0,volume:duckVolume!==null?duckVolume:audio.volume,track_id:currentTrackId(),repeat:repeatMode};
}
function saveLocal(){
 try{localStorage.setItem(LS_KEY,JSON.stringify(prefState()));}catch(e){}
 lastLocalSave=Date.now();
}
function saveServerNow(){
 try{if(!localStorage.getItem("drm-header-state"))return;}catch(e){return;} /* guest: device only */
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
 try{if(!localStorage.getItem("drm-header-state"))return;}catch(e){return;}
 try{
  fetch("/api/audio-pref",{method:"POST",credentials:"same-origin",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify(prefState())}).catch(function(){});
 }catch(e){}
}

function setTrack(index,autoplay){
 if(!tracks.length)return;
 currentIndex=((index%tracks.length)+tracks.length)%tracks.length;
 var t=currentTrack();
 if(!t)return;
 setTitle(t);showError("");
 restorePosition=0;
 if(audio.getAttribute("src")!==t.url){
  // New track: setting audio.src ALREADY starts loading the new resource
  // (the resource selection algorithm) — do NOT call audio.load(): the
  // explicit load() reset the element and raced the play() call, so the
  // track loaded paused (H1). And do NOT defer play() to loadedmetadata
  // as the primary path: a play() from an async handler has no user
  // activation, so the browser's autoplay policy blocks it (H2 — why the
  // dap-05 playAfterLoad fix also failed). Call attemptPlay() SYNCHRONOUSLY
  // here instead: a playlist-row selection reaches setTrack directly inside
  // the user click, so that path creates the play() promise with activation.
  // Repeat-all end-of-track advance keeps its existing continuation path.
  // The loadedmetadata retry below stays as a harmless fallback only.
  // dap-07 — PAUSE FIRST when switching while playing: the src change is
  // async, so at the moment the synchronous attemptPlay() below runs, the
  // element is STILL playing the old track and play() on an already-playing
  // element is a no-op (resolved promise, no new "play" event); the src
  // change then leaves the element paused on the new track and the async
  // loadedmetadata retry (no user activation) does not rescue it — this is
  // why choosing a different playlist row while playing loaded the new track
  // paused. Pausing first puts the element in
  // the paused state, so the synchronous play() is a real playback
  // initiation for the new track — the same state as the working
  // row-click-while-paused case. Only when autoplay is true: BroadcastChannel
  // sync and the error handler pass autoplay=false and must not interrupt
  // playback. Repeat-all switches tracks from the paused ended state.
  playAfterLoad=!!autoplay;
  if(autoplay&&!audio.paused)audio.pause();
  audio.src=t.url;
  if(autoplay)attemptPlay();
 }else{
  audio.currentTime=0;
  if(autoplay)attemptPlay();
 }
 savePref("state");
 broadcast("track");
 markPlayingRow();
}
function setTrackById(id,autoplay){
 for(var i=0;i<tracks.length;i++){if(tracks[i].id===id){setTrack(i,autoplay);return true;}}
 return false;
}
function nextTrack(autoplay){
 if(!tracks.length)return;
 setTrack(currentIndex+1,autoplay);
}
function previousTrack(autoplay){
 if(!tracks.length)return;
 setTrack(currentIndex-1,autoplay);
}
function attemptPlay(){
 if(audio.readyState<3)setBuffering(true); /* HAVE_FUTURE_DATA not reached yet */
 var p;
 try{p=audio.play();}catch(e){setBuffering(false);setPlayingUI(false);shouldPlay=false;return;}
 if(p&&typeof p.then==="function"){
  p.then(function(){setPlayingUI(true);broadcast("playing");})
   .catch(function(){setBuffering(false);setPlayingUI(false);shouldPlay=false;});
 }else{setPlayingUI(true);}
}
function togglePlay(){
 /* Manual play/pause while a trailer duck is active (keyboard can
    still reach the player behind the modal) is the user taking
    control back: the trailer close must not undo their choice. */
 if(duckState)duckState.resume=false;
 if(buffering&&shouldPlay){shouldPlay=false;playAfterLoad=false;setBuffering(false);audio.pause();return;}
 if(audio.paused){shouldPlay=true;attemptPlay();}
 else{shouldPlay=false;playAfterLoad=false;audio.pause();}
}
/* 1A Auto-Duck Cinema: the trailer player (content-card) calls
   duckForTrailer() on open and resumeAfterTrailer() on close; this
   player owns the fade/pause/resume so its state machine
   (shouldPlay, silentPause, pref saving, BroadcastChannel) stays
   the single source of truth. Both return true only when music was
   actually ducked / resumed, so the caller toasts only then. */
function cancelDuckFade(){if(duckFadeTimer){clearInterval(duckFadeTimer);duckFadeTimer=null;}}
function fadeDuckVolume(target,duration,done){
 cancelDuckFade();
 var start=audio.volume,steps=Math.max(1,Math.round(duration/30)),step=0;
 if(start===target){if(done)done();return;}
 duckFadeTimer=setInterval(function(){
  step++;
  audio.volume=clampVolume(start+(target-start)*(step/steps));
  if(step>=steps){cancelDuckFade();audio.volume=target;if(done)done();}
 },30);
}
function duckForTrailer(){
 if(duckState)return false; /* already ducked (trailer replaced): keep the original volume + resume intent */
 var intent=!audio.paused||playAfterLoad||(shouldPlay&&buffering);
 if(!intent)return false; /* was paused: trailer changes nothing, close resumes nothing */
 var state={volume:audio.volume,resume:true,pausedByDuck:false,wasPaused:audio.paused};
 duckState=state;
 duckVolume=state.volume;
 playAfterLoad=false; /* a track still loading must not start over the trailer; resume replays it */
 fadeDuckVolume(0,350,function(){
  if(duckState!==state)return;
  if(audio.paused&&!state.wasPaused){
   /* Ended (repeat off), errored out, or the user paused during the
      fade: do not resurrect it on trailer close. */
   state.resume=false;
   audio.volume=state.volume;
   return;
  }
  if(!audio.paused){silentPause=true;audio.pause();}
  setBuffering(false);
  state.pausedByDuck=true;
  audio.volume=state.volume; /* paused now: user volume restored, slider/pref never saw the duck */
 });
 return true;
}
function resumeAfterTrailer(){
 if(!duckState)return false;
 var state=duckState;
 duckState=null;
 cancelDuckFade();
 if(!state.resume){audio.volume=state.volume;duckVolume=null;return false;}
 if(!audio.paused){
  /* Closed during the fade-out (or the user already resumed):
     fade back up, playback never stopped. */
  fadeDuckVolume(state.volume,250,function(){duckVolume=null;});
  return true;
 }
 shouldPlay=true;
 audio.volume=0;
 attemptPlay();
 fadeDuckVolume(state.volume,400,function(){duckVolume=null;});
 return true;
}
function dropDuck(){
 /* Another tab took playback over while ducked: it owns the music
    now, so this tab must not resume on trailer close. */
 if(!duckState)return;
 var volume=duckState.volume;
 duckState=null;
 cancelDuckFade();
 duckVolume=null;
 audio.volume=volume;
}
window.DRMAudioPlayer={duckForTrailer:duckForTrailer,resumeAfterTrailer:resumeAfterTrailer};
function seekToRatio(ratio){
 var d=audio.duration;
 if(!Number.isFinite(d)||d<=0)return;
 audio.currentTime=Math.min(Math.max(0,ratio),1)*d;
 setProgressUI();
 savePref("position");
}

/* ---- Playlist panel (Patel open/close) + owner star ranking ---- */
function panelReducedMotion(){
 // Owner explicitly requested the Patel animation (2026-12-04): her Windows/
 // Chrome has prefers-reduced-motion on, which was suppressing the playlist
 // panel (and the sidebar) in her browser while they animated fine in the
 // cloud browser. The panel now always animates, regardless of the setting.
 return false;
}
function renderPlaylist(){
 if(!plList)return;
 var owner=isOwnerUser();
 var html="";
 for(var i=0;i<tracks.length;i++){
  var t=tracks[i],rank=(t.rank===1||t.rank===2||t.rank===3)?t.rank:null;
  var star="";
  if(owner){
   star='<button type="button" class="dap-pl-star'+(rank?(" rank-"+rank):"")+'" data-id="'+DRMUtils.esc(t.id)+'" aria-label="Rank song"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.28 1.72 Q14.56 2.44 16.03 2.46 Q17.50 2.47 18.25 3.74 Q19.00 5.00 20.26 5.75 Q21.53 6.50 21.54 7.97 Q21.56 9.44 22.28 10.72 Q23.00 12.00 22.28 13.28 Q21.56 14.56 21.54 16.03 Q21.53 17.50 20.26 18.25 Q19.00 19.00 18.25 20.26 Q17.50 21.53 16.03 21.54 Q14.56 21.56 13.28 22.28 Q12.00 23.00 10.72 22.28 Q9.44 21.56 7.97 21.54 Q6.50 21.53 5.75 20.26 Q5.00 19.00 3.74 18.25 Q2.47 17.50 2.46 16.03 Q2.44 14.56 1.72 13.28 Q1.00 12.00 1.72 10.72 Q2.44 9.44 2.46 7.97 Q2.47 6.50 3.74 5.75 Q5.00 5.00 5.75 3.74 Q6.50 2.47 7.97 2.46 Q9.44 2.44 10.72 1.72 Q12.00 1.00 13.28 1.72 Z"/></svg><span class="dap-pl-rank-num">'+(rank||"")+'</span></button>';
  }
  var dur=durations[t.id]?fmtDur(durations[t.id]):"--:--";
  /* 2A Toggle Row (gallery uiux-errors-10f): the current row carries
     the gallery eq bars + ❚❚/▶ toggle icon; tapping it pauses/resumes
     in place (see the plList click handler), never restarts. */
  var isCurrent=i===currentIndex,isPlaying=isCurrent&&!audio.paused;
  /* 3A Skip Notice (gallery uiux-errors-10h): a track that failed
     this session keeps the gallery red Unavailable pill on its row
     until a retry of that same track loads successfully. */
  var unavailable=!!failedIds[t.id];
  html+='<div class="dap-pl-row'+(isCurrent?" is-current":"")+(isPlaying?" is-playing":"")+(unavailable?" is-unavailable-track":"")+'" role="option" aria-selected="'+isCurrent+'" aria-label="'+DRMUtils.esc((isCurrent?(isPlaying?"Pause ":"Resume "):"Play ")+t.title+(unavailable?" (unavailable)":""))+'" data-id="'+DRMUtils.esc(t.id)+'" data-index="'+i+'">'
   +'<span class="dap-pl-num">'+String(i+1).padStart(2,"0")+'</span>'
   +star
   +'<div class="dap-pl-meta"><span class="dap-pl-title">'+DRMUtils.esc(t.title)+'</span>'
   +(t.artist?'<span class="dap-pl-artist">'+DRMUtils.esc(t.artist)+'</span>':"")
   +'</div>'+(unavailable?'<span class="dap-pl-unavailable">Unavailable</span>':"")
   +'<span class="dap-pl-eq" aria-hidden="true"><i></i><i></i><i></i></span>'
   +'<span class="dap-pl-toggle" aria-hidden="true">'+(isPlaying?"\u275A\u275A":"\u25B6")+'</span>'
   +'<span class="dap-pl-dur">'+dur+'</span></div>';
 }
 plList.innerHTML=html;
 if(plCount)plCount.textContent=tracks.length+(tracks.length===1?" song":" songs");
}
/* 2A: is-current = the loaded track (highlight, eq, toggle icon);
   is-playing = actually playing right now (eq bars animate). The old
   single is-playing class meant "current" even while paused. */
function markPlayingRow(playingOverride){
 if(!plList)return;
 var playing=typeof playingOverride==="boolean"?playingOverride:!audio.paused;
 var rows=plList.children;
 for(var i=0;i<rows.length;i++){
  var row=rows[i],isCurrent=row.getAttribute("data-id")===currentTrackId();
  var t=tracks[Number(row.getAttribute("data-index"))];
  row.classList.toggle("is-current",isCurrent);
  row.classList.toggle("is-playing",isCurrent&&playing);
  row.setAttribute("aria-selected",String(isCurrent));
  if(t)row.setAttribute("aria-label",(isCurrent?(playing?"Pause ":"Resume "):"Play ")+t.title+(failedIds[t.id]?" (unavailable)":""));
  var icon=row.querySelector(".dap-pl-toggle");
  if(icon)icon.textContent=(isCurrent&&playing)?"\u275A\u275A":"\u25B6";
 }
}
function updateRowDuration(id){
 if(!plList||!durations[id])return;
 var rows=plList.children;
 for(var i=0;i<rows.length;i++){
  if(rows[i].getAttribute("data-id")===id){
   var d=rows[i].querySelector(".dap-pl-dur");
   if(d)d.textContent=fmtDur(durations[id]);
   return;
  }
 }
}
function refreshTracks(){
 var curId=currentTrackId();
 return fetch("/api/audio-tracks?v="+Date.now(),{credentials:"same-origin",cache:"no-store"})
  .then(function(r){return r.ok?r.json():null;})
  .catch(function(){return null;})
  .then(function(data){
   if(!data||!Array.isArray(data.tracks))return false;
   var list=data.tracks.filter(function(t){return t&&typeof t.id==="string"&&typeof t.url==="string"&&t.url;});
   if(!list.length)return false;
   var idx=-1;
   for(var i=0;i<list.length;i++){if(list[i].id===curId){idx=i;break;}}
   tracks=list;
   if(idx>=0)currentIndex=idx;
   else currentIndex=Math.min(currentIndex,tracks.length-1);
   if(panelOpen)renderPlaylist();
   markPlayingRow();
   return true;
  });
}
function openPlaylist(){
 if(!panel||panelOpen)return;
 panelOpen=true;
 if(playlistBtn)playlistBtn.setAttribute("aria-expanded","true");
 renderPlaylist();
 refreshTracks();
 if(panel.getAnimations)panel.getAnimations().forEach(function(a){try{a.cancel();}catch(e){}});
 panel.hidden=false;
 // Force a reflow so the panel is laid out in its base state before the
 // animation starts — otherwise the first keyframe can be skipped and the
 // panel appears to snap open with no visible motion.
 void panel.offsetHeight;
 // Animate the panel DIRECTLY with panel.animate() (bypass window.DRMAnim):
 // DRMAnim.popOpen returns null when prefers-reduced-motion matches, and
 // the old if(DRMAnim)/else-if(panel.animate) chain then never reached the
 // fallback — the panel snapped open with no animation. Same Patel
 // keyframes/duration/easing (700ms cubic-bezier(.16,1,.3,1), fill both);
 // reduced-motion users still get the instant (correct) behaviour, checked
 // explicitly above via panelReducedMotion().
 if(!panelReducedMotion()&&panel.animate){
  panel.animate([{opacity:0,transform:"translateY(22px) scale(.965)"},{opacity:1,transform:"translateY(0) scale(1)"}],{duration:700,easing:"cubic-bezier(.16,1,.3,1)",fill:"both"});
 }
}
function closePlaylist(){
 if(!panel||!panelOpen)return;
 panelOpen=false;
 if(playlistBtn)playlistBtn.setAttribute("aria-expanded","false");
 closeRankMenu();
 // Cancel any running open animation first so the close starts cleanly from
 // the panel's base state (a mid-open close would otherwise fight it).
 // panel.hidden=true is set ONLY inside done() (close onfinish).
 if(panel.getAnimations)panel.getAnimations().forEach(function(a){try{a.cancel();}catch(e){}});
 var done=function(){panel.hidden=true;if(panel.getAnimations)panel.getAnimations().forEach(function(a){try{a.cancel();}catch(e){}});};
 // Direct panel.animate() (see openPlaylist): bypass DRMAnim, whose
 // popClose calls done() immediately under prefers-reduced-motion AND whose
 // presence made the panel.animate() fallback unreachable — the panel
 // snapped shut. Same Patel close keyframes (350ms cubic-bezier(.4,0,1,1)).
 if(!panelReducedMotion()&&panel.animate){
  var a=panel.animate([{opacity:1,transform:"translateY(0) scale(1)"},{opacity:0,transform:"translateY(14px) scale(.975)"}],{duration:350,easing:"cubic-bezier(.4,0,1,1)",fill:"forwards"});
  a.onfinish=done;
 }else done();
}
function togglePlaylist(){if(panelOpen)closePlaylist();else openPlaylist();}
function closeRankMenu(){
 if(!rankMenu||!rankMenuTrackId)return;
 rankMenuTrackId=null;
 rankMenu.hidden=true;
 if(rankErr)rankErr.hidden=true;
}
function openRankMenu(trackId,anchorBtn){
 if(!rankMenu)return;
 var t=null;
 for(var i=0;i<tracks.length;i++){if(tracks[i].id===trackId){t=tracks[i];break;}}
 if(!t)return;
 rankMenuTrackId=trackId;
 if(rankErr)rankErr.hidden=true;
 var stars=rankMenu.querySelectorAll(".dap-rank-star");
 for(var j=0;j<stars.length;j++){
  if(Number(stars[j].getAttribute("data-rank"))===t.rank)stars[j].classList.add("is-current");
  else stars[j].classList.remove("is-current");
 }
 rankMenu.hidden=false;
 var top=4;
 if(anchorBtn&&panel){
  var row=anchorBtn.closest?anchorBtn.closest(".dap-pl-row"):null;
  if(row)top=row.offsetTop;
 }
 var mh=rankMenu.offsetHeight||120;
 var maxTop=Math.max(4,(panel?panel.scrollHeight:400)-mh-8);
 if(top>maxTop)top=maxTop;
 rankMenu.style.top=top+"px";
}
function postRank(id,rank){
 return fetch("/api/audio-tracks/rank",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:id,rank:rank})})
  .then(function(r){return r.json().then(function(d){return {ok:r.ok,status:r.status,data:d};}).catch(function(){return {ok:r.ok,status:r.status,data:null};});})
  .catch(function(){return {ok:false,status:0,data:null};});
}
function refreshTracksAfterRank(){
 refreshTracks();
}

playBtn.addEventListener("click",function(){togglePlay();});
if(repeatBtn){
 repeatBtn.addEventListener("click",function(){setRepeatMode(repeatMode==="off"?"one":repeatMode==="one"?"all":"off",true);savePref("state");});
 repeatBtn.addEventListener("animationend",function(ev){if(ev.animationName==="dapRepeatRotate")repeatBtn.classList.remove("is-rotating");});
}
if(prevBtn)prevBtn.addEventListener("click",function(){previousTrack(!audio.paused);});
if(nextBtn)nextBtn.addEventListener("click",function(){nextTrack(!audio.paused);});
if(playlistBtn)playlistBtn.addEventListener("click",function(){togglePlaylist();});
/* 9A Isolated Glass Playlist (gallery uiux-errors-10g): wheeling
   over the open playlist scrolls ONLY the playlist list — never the
   page behind it and never the volume. The panel is a child of the
   player, whose own wheel handler adjusts volume, so this handler
   stops propagation (and the player handler's scope excludes the
   panel): playlist scroll and volume can no longer both fire from
   one gesture. CSS overscroll-behavior:contain handles the
   scrollable case; this JS also covers the short-playlist case
   (content fits, so the panel is not scrollable and the gesture
   would otherwise chain to the page) and the top/bottom edges.
   Ctrl+wheel (browser zoom) is untouched. Touch-dragging over the
   playlist is contained the same way below. */
if(panel){
 panel.addEventListener("wheel",function(ev){
  if(!panelOpen||ev.ctrlKey)return;
  ev.preventDefault();
  ev.stopPropagation();
  var dy=ev.deltaY||0;
  if(ev.deltaMode===1)dy*=16;
  else if(ev.deltaMode===2)dy*=panel.clientHeight||300;
  panel.scrollTop+=dy;
 },{passive:false});
 var plTouchY=null;
 panel.addEventListener("touchstart",function(ev){
  plTouchY=(ev.touches&&ev.touches[0])?ev.touches[0].clientY:null;
 },{passive:true});
 panel.addEventListener("touchmove",function(ev){
  if(!panelOpen||plTouchY===null||!ev.touches||!ev.touches[0])return;
  var y=ev.touches[0].clientY,dy=plTouchY-y;
  var max=panel.scrollHeight-panel.clientHeight;
  var atTop=panel.scrollTop<=0,atBottom=panel.scrollTop>=max-1;
  if(max<=0||(dy<0&&atTop)||(dy>0&&atBottom))ev.preventDefault();
  plTouchY=y;
 },{passive:false});
}
if(plList)plList.addEventListener("click",function(ev){
 var starBtn=ev.target&&ev.target.closest?ev.target.closest(".dap-pl-star"):null;
 if(starBtn){
  ev.stopPropagation();
  var sid=starBtn.getAttribute("data-id");
  if(rankMenuTrackId===sid)closeRankMenu();
  else openRankMenu(sid,starBtn);
  return;
 }
 var row=ev.target&&ev.target.closest?ev.target.closest(".dap-pl-row"):null;
 if(row){
  var idx=Number(row.getAttribute("data-index"));
  if(Number.isFinite(idx)){
   /* 2A Toggle Row (gallery uiux-errors-10f): tapping the current
      row pauses/resumes at the same position — togglePlay() never
      seeks and setTrack() (which resets currentTime to 0) is not
      called — and the panel stays open. */
   if(idx===currentIndex){togglePlay();return;}
   if(duckState)duckState.resume=false; /* manual song pick during a trailer duck: user took control (see togglePlay) */
   /* setTrack first, synchronously inside the click (user activation
      for play()), then close the playlist (owner request 2026-12-16:
      choosing a song dismisses the panel). The star button returns
      above, so ranking never closes it. */
   setTrack(idx,true);
   closePlaylist();
  }
 }
});
if(rankMenu)rankMenu.addEventListener("click",function(ev){
 var btn=ev.target&&ev.target.closest?ev.target.closest(".dap-rank-star"):null;
 if(!btn||!rankMenuTrackId)return;
 var rank=Number(btn.getAttribute("data-rank"));
 var t=null;
 for(var i=0;i<tracks.length;i++){if(tracks[i].id===rankMenuTrackId){t=tracks[i];break;}}
 if(!t)return;
 var newRank=(t.rank===rank)?null:rank;
 var id=rankMenuTrackId;
 closeRankMenu();
 postRank(id,newRank).then(function(res){
  if(!res.ok){
   openRankMenu(id,null);
   if(rankErr){rankErr.textContent=(res.data&&res.data.error)||"Only the owner can rank songs.";rankErr.hidden=false;}
   return;
  }
  refreshTracksAfterRank();
 });
});
document.addEventListener("pointerdown",function(ev){
 if(!ev||!ev.target||!ev.target.closest)return;
 if(panelOpen&&!ev.target.closest(".drm-audio-player"))closePlaylist();
 if(rankMenuTrackId&&!ev.target.closest("#dapRankMenu")&&!ev.target.closest(".dap-pl-star"))closeRankMenu();
 if(volumeWrap&&volumeWrap.classList.contains("is-open")&&!ev.target.closest("#dapVolumeWrap"))closeVolume();
},true);
document.addEventListener("keydown",function(ev){
 if(!ev||ev.key!=="Escape")return;
 if(volumeWrap&&volumeWrap.classList.contains("is-open"))closeVolume();
 else if(rankMenuTrackId)closeRankMenu();
 else if(panelOpen)closePlaylist();
});
/* Volume state machine (dap-34; click-only — hover never opens):
   - CLOSED --click/tap icon--> PINNED-OPEN: stays open,
     no 4s fade, until the icon is clicked/tapped again (unpin+close),
     a click lands outside, or Escape is pressed.
   - HOVER-OPEN --mouse leaves icon AND popup--> 4s timer, then the
     popup closes. The timer is paused while the mouse is over the
     icon itself or the popup, and while dragging inside the popup;
     leaving/ending restarts the full 4s.
   - Touch has no hover: tap is the pin toggle above.
   Open/close use the SAME Patel animation as the playlist panel
   (direct element.animate(), bypassing DRMAnim like openPlaylist):
   open 700ms cubic-bezier(.16,1,.3,1) from translateY(22px)
   scale(.965), close 350ms cubic-bezier(.4,0,1,1) to
   translateY(14px) scale(.975) — the 4s auto-close therefore ends
   with the playlist close animation, not the old plain CSS fade
   (CSS transitions on the popup were removed so nothing doubles).
   Keyframes keep translateX(-50%) because the popup is centred
   under the icon with left:50%.
   Mute lives inside the popup (dapMutePop) since the icon click
   pins/unpins the popup. */
var volumePop=volumeWrap?volumeWrap.querySelector(".dap-volume-pop"):null;
/* At 761-1240px CSS owns the volume motion (1A overlay .25s at
   761-1100px, 3B inline slider .3s at 1101-1240px) — the vertical
   popup's WAAPI translate(-50%,...) motion must not run there. */
function volumeInline(){return window.matchMedia("(min-width:761px) and (max-width:1240px)").matches;}
var volumeFadeTimer=null,volumePinned=false,volumeClosing=false;
var volumeIconHover=false,volumePopHover=false,volumeInteracting=false;
function volumeIsOpen(){return !!(volumeWrap&&volumeWrap.classList.contains("is-open"));}
function clearVolumeFade(){if(volumeFadeTimer){clearTimeout(volumeFadeTimer);volumeFadeTimer=null;}}
function scheduleVolumeFade(){
 clearVolumeFade();
 if(!volumeIsOpen()||volumeClosing||volumePinned)return; /* pinned: never auto-closes */
 if(volumeIconHover||volumePopHover||volumeInteracting)return; /* paused in use */
 volumeFadeTimer=setTimeout(function(){volumeFadeTimer=null;closeVolume();},4000);
}
function cancelVolumeAnimations(){
 if(volumePop&&volumePop.getAnimations)volumePop.getAnimations().forEach(function(a){try{a.cancel();}catch(e){}});
}
function openVolume(pinned){
 if(!volumeWrap)return;
 var wasOpen=volumeIsOpen()&&!volumeClosing;
 volumePinned=!!pinned;
 volumeClosing=false;
 volumeWrap.classList.add("is-open");
 volumeWrap.classList.toggle("is-pinned",volumePinned);
 muteBtn.setAttribute("aria-expanded","true");
 if(!wasOpen&&volumePop&&!volumeInline()){
  /* Patel open, identical to openPlaylist (700ms
     cubic-bezier(.16,1,.3,1), fill both), with translateX(-50%)
     kept so the popup stays centred under the icon. Cancel any
     running close first; force reflow like the playlist so the
     first keyframe is not skipped. Pinning an already-open popup
     (hover then click) does not replay the animation. */
  cancelVolumeAnimations();
  void volumePop.offsetHeight;
  if(!panelReducedMotion()&&volumePop.animate){
   volumePop.animate([{opacity:0,transform:"translate(-50%,22px) scale(.965)"},{opacity:1,transform:"translate(-50%,0) scale(1)"}],{duration:700,easing:"cubic-bezier(.16,1,.3,1)",fill:"both"});
  }
 }
 scheduleVolumeFade(); /* no-op while pinned or hovered */
}
function closeVolume(){
 if(!volumeWrap||!volumeIsOpen()||volumeClosing)return;
 volumePinned=false;
 volumeWrap.classList.remove("is-pinned");
 muteBtn.setAttribute("aria-expanded","false");
 clearVolumeFade();
 /* Patel close, identical to closePlaylist (350ms
    cubic-bezier(.4,0,1,1)): is-open (visibility + active icon
    colour) is removed only when the animation finishes, exactly
    like panel.hidden in closePlaylist. Re-hovering/clicking during
    the close reopens cleanly via openVolume cancelling this. */
 volumeClosing=true;
 var done=function(){
  volumeClosing=false;
  volumeWrap.classList.remove("is-open");
  cancelVolumeAnimations();
 };
 cancelVolumeAnimations();
 if(volumeInline())done(); /* CSS transition (overlay/inline) closes it */
 else if(volumePop&&!panelReducedMotion()&&volumePop.animate){
  var a=volumePop.animate([{opacity:1,transform:"translate(-50%,0) scale(1)"},{opacity:0,transform:"translate(-50%,14px) scale(.975)"}],{duration:350,easing:"cubic-bezier(.4,0,1,1)",fill:"forwards"});
  a.onfinish=done;
 }else done();
}
muteBtn.addEventListener("click",function(){
 if(volumeIsOpen()&&!volumeClosing)closeVolume(); /* click toggles: open only on click, never on hover */
 else openVolume(true);
});
if(volumePop){
 volumePop.addEventListener("pointerenter",function(ev){
  if(ev.pointerType&&ev.pointerType!=="mouse")return;
  volumePopHover=true;clearVolumeFade();
 });
 volumePop.addEventListener("pointerleave",function(ev){
  if(ev.pointerType&&ev.pointerType!=="mouse")return;
  volumePopHover=false;scheduleVolumeFade();
 });
 volumePop.addEventListener("pointerdown",function(){volumeInteracting=true;clearVolumeFade();});
 document.addEventListener("pointerup",function(){
  if(!volumeInteracting)return;
  volumeInteracting=false;scheduleVolumeFade();
 });
 document.addEventListener("pointercancel",function(){
  if(!volumeInteracting)return;
  volumeInteracting=false;scheduleVolumeFade();
 });
}
function toggleMute(){
 if(audio.muted||audio.volume===0){
  audio.muted=false;
  audio.volume=lastVolume>0?lastVolume:0.8;
  setVolumeUI(audio.volume);
  player.classList.remove("is-muted");
 }else{
  lastVolume=audio.volume;
  audio.muted=true;
  setVolumeUI(0);
  player.classList.add("is-muted");
 }
 var label=(audio.muted||audio.volume===0)?"Unmute":"Mute";
 if(mutePopBtn){mutePopBtn.setAttribute("aria-label",label);mutePopBtn.title=label;}
}
if(mutePopBtn)mutePopBtn.addEventListener("click",toggleMute);
function applyVolume(v){
 scheduleVolumeFade();
 v=clampVolume(v);
 if(duckState){
  /* 1A: the duck envelope owns audio.volume until the trailer
     closes; a volume change meanwhile only retargets the resume
     level (slider, mute state and saved pref still update). */
  duckState.volume=v;duckVolume=v;setVolumeUI(v);
  if(v>0)lastVolume=v;
  if(v>0&&audio.muted)audio.muted=false;
  if(v===0){player.classList.add("is-muted");}else{player.classList.remove("is-muted");}
  if(volumeSaveTimer)clearTimeout(volumeSaveTimer);
  volumeSaveTimer=setTimeout(function(){savePref("state");},500);
  return;
 }
 if(duckFadeTimer){cancelDuckFade();duckVolume=null;} /* user volume wins over the resume fade-in */
 audio.volume=v;setVolumeUI(v);
 if(v>0)lastVolume=v;
 if(v>0&&audio.muted)audio.muted=false;
 if(v===0){player.classList.add("is-muted");}else{player.classList.remove("is-muted");}
 if(volumeSaveTimer)clearTimeout(volumeSaveTimer);
 volumeSaveTimer=setTimeout(function(){savePref("state");},500);
}
volumeEl.addEventListener("input",function(){applyVolume(volumeEl.value);});
/* Wheel over the player adjusts ONLY the volume — the page behind
   never scrolls (owner request 2026-12-16). 9A exception: wheel
   over the open playlist panel scrolls the list and must NOT change
   volume, so the panel is outside this handler's scope (its own
   handler above scrolls it and stops propagation). Wheel anywhere
   else on the player — capsule, volume popup — is still volume.
   Non-passive + preventDefault, so it holds even at volume 0/100%.
   Scroll up = louder, down = quieter; one standard wheel notch
   (~100px) = 5%, trackpad deltas stay proportional. Ctrl+wheel
   (browser zoom) is untouched. */
player.addEventListener("wheel",function(ev){
 if(ev.ctrlKey)return;
 if(panel&&ev.target&&panel.contains(ev.target))return; /* 9A: playlist scroll is isolated from volume */
 ev.preventDefault();
 var dy=ev.deltaY||0;
 if(ev.deltaMode===1)dy*=16;
 else if(ev.deltaMode===2)dy*=400;
 if(!dy)return;
 applyVolume(audio.volume-dy*0.0005);
},{passive:false});
var seekDrag=false;
function seekFromEvent(ev){var rect=progressEl.getBoundingClientRect();if(!rect||rect.width<=0)return;seekToRatio((ev.clientX-rect.left)/rect.width);}
progressEl.addEventListener("pointerdown",function(ev){seekDrag=true;try{progressEl.setPointerCapture(ev.pointerId);}catch(e){}seekFromEvent(ev);});
progressEl.addEventListener("pointermove",function(ev){if(seekDrag)seekFromEvent(ev);});
progressEl.addEventListener("pointerup",function(){seekDrag=false;});
progressEl.addEventListener("pointercancel",function(){seekDrag=false;});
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

audio.addEventListener("play",function(){playAfterLoad=false;shouldPlay=true;setPlayingUI(true);broadcast("playing");savePref("state");});
audio.addEventListener("playing",function(){setBuffering(false);});
audio.addEventListener("canplay",function(){if(!audio.paused)setBuffering(false);});
audio.addEventListener("waiting",function(){if(shouldPlay)setBuffering(true);});
audio.addEventListener("stalled",function(){if(shouldPlay&&!audio.paused)setBuffering(true);});
audio.addEventListener("pause",function(){
 if(!shouldPlay)setBuffering(false);
 setPlayingUI(false);
 if(!silentPause)savePref("state");
 silentPause=false;
});
audio.addEventListener("ended",function(){
 setBuffering(false);
 if(shouldPlay&&repeatMode==="one"){
  audio.currentTime=0;
  attemptPlay();
  return;
 }
 if(shouldPlay&&repeatMode==="all"){
  nextTrack(true);
  return;
 }
 shouldPlay=false;
 playAfterLoad=false;
 if(!audio.paused)audio.pause();
 try{audio.currentTime=0;}catch(e){}
 setProgressUI();
 setPlayingUI(false);
 savePref("state");
});
audio.addEventListener("timeupdate",function(){
 setProgressUI();
 if(!audio.paused){
  var now=Date.now();
  if(now-lastLocalSave>=5000)savePref("position");
 }
});
audio.addEventListener("loadedmetadata",function(){
 /* 3A: only this track proved playable again — other failed tracks
    keep their Unavailable pill (the old blanket reset erased it the
    moment the skip target loaded). */
 if(failedIds[currentTrackId()]){delete failedIds[currentTrackId()];if(panelOpen)renderPlaylist();}
 var d=audio.duration;
 if(Number.isFinite(d)&&d>0){durations[currentTrackId()]=d;updateRowDuration(currentTrackId());}
 if(Number.isFinite(d)&&d>0&&restorePosition>0){
  audio.currentTime=Math.min(restorePosition,Math.max(0,d-0.5));
 }
 restorePosition=0;
 setProgressUI();
 if(playAfterLoad){playAfterLoad=false;attemptPlay();}
});
/* 3A Skip Notice (gallery uiux-errors-10h): a failed track still
   skips, but never silently — toast naming the failed track and the
   one taking over, plus the red Unavailable pill on its playlist
   row. Toast only (window.DRMToast, the site toast): no alert sound
   is played here, so sound-effect/ stays untouched. */
function skipNotice(failed,next){
 var msg=next
  ?"\u26A0 \u201C"+failed.title+"\u201D unavailable \u2014 "+(shouldPlay?"playing \u201C"+next.title+"\u201D instead.":"switched to \u201C"+next.title+"\u201D.")
  :"\u26A0 \u201C"+failed.title+"\u201D unavailable \u2014 no playable track left.";
 if(window.DRMToast&&typeof window.DRMToast.show==="function")window.DRMToast.show(msg,"error");
 else showError(msg);
}
audio.addEventListener("error",function(){
 setBuffering(false);
 // A track URL failed (bad link, offline host): mark it Unavailable
 // and skip to the next track that has not failed this session.
 // If every track failed, stay paused on the current title — never crash the page.
 var t=currentTrack();
 if(!t)return;
 failedIds[t.id]=true;
 var nextIndex=-1;
 for(var step=1;step<tracks.length;step++){
  var cand=(currentIndex+step)%tracks.length;
  if(!failedIds[tracks[cand].id]){nextIndex=cand;break;}
 }
 if(panelOpen)renderPlaylist();
 if(nextIndex>=0){skipNotice(t,tracks[nextIndex]);setTrack(nextIndex,shouldPlay);}
 else{shouldPlay=false;playAfterLoad=false;setPlayingUI(false);skipNotice(t,null);showError("Unable to play this track. Check your connection or try another track.");}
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
    // Also cancel any pending autoplay so a track still loading here does
    // not start playing while the other tab owns playback, and drop any
    // trailer duck so closing a trailer here cannot resume over it.
    playAfterLoad=false;shouldPlay=false;setBuffering(false);dropDuck();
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
   isOwner=Boolean(me&&me.authenticated&&me.user&&me.user.role==="owner");
   if(me&&me.authenticated){
    // Logged in: the account is the source of truth.
    return fetch("/api/audio-pref",{credentials:"same-origin"})
     .then(function(r){return r.ok?r.json():null;})
     .catch(function(){return null;});
   }
   /* Guest: device only (owner spec) — no server/IP record. */
   return readLocalPref();
  })
  .then(function(p){
   var out={playing:DEFAULT_PREF.playing,position:DEFAULT_PREF.position,volume:DEFAULT_PREF.volume,track_id:DEFAULT_PREF.track_id,repeat:"all"};
   if(p&&typeof p==="object"){
    if(p.playing===true||p.playing===false)out.playing=p.playing;
    else if(p.playing===1)out.playing=true;
    else if(p.playing===0)out.playing=false;
    if(Number.isFinite(Number(p.position))&&Number(p.position)>=0)out.position=Number(p.position);
    out.volume=clampVolume(p.volume);
    if(typeof p.track_id==="string"&&p.track_id)out.track_id=p.track_id;
    if(p.repeat==="one"||p.repeat==="all"||p.repeat==="off")out.repeat=p.repeat;
   }
   return out;
  });
}

fetch("/api/audio-tracks?v="+Date.now(),{credentials:"same-origin",cache:"no-store"})
 .then(function(r){return r.ok?r.json():null;})
 .catch(function(){return null;})
 .then(function(data){
  var list=(data&&Array.isArray(data.tracks))?data.tracks:[];
  tracks=list.filter(function(t){return t&&typeof t.id==="string"&&typeof t.url==="string"&&t.url;});
  if(!tracks.length){player.classList.add("is-unavailable");return;}
  tracks.forEach(function(t){if(durations[t.id])return;var probe=new Audio();probe.preload="metadata";probe.src=t.url;probe.addEventListener("loadedmetadata",function(){if(Number.isFinite(probe.duration)&&probe.duration>0){durations[t.id]=probe.duration;updateRowDuration(t.id);}},{once:true});});
  return loadPref().then(function(p){
   pref=p;if(p.repeat)setRepeatMode(p.repeat,false);
   // Saved playback state is never permission to start audio on a fresh page.
   shouldPlay=false;
   restorePosition=pref.position;
   var idx=0;
   if(pref.track_id){
    for(var i=0;i<tracks.length;i++){if(tracks[i].id===pref.track_id){idx=i;break;}}
   }
   currentIndex=idx;
   var t=currentTrack();
   setTitle(t);
   audio.volume=clampVolume(pref.volume);
   setVolumeUI(audio.volume);
   lastVolume=audio.volume>0?audio.volume:0.8;
   if(audio.volume===0)player.classList.add("is-muted");
   audio.src=t.url;
   player.classList.add("is-ready");
   setPlayingUI(false);
   // Restore position only; playback waits for an explicit Play action.
   // If metadata is already cached, restore it here because loadedmetadata may
   // already have fired before this initialization path.
   if(audio.readyState>=1){
    var d=audio.duration;
    if(Number.isFinite(d)&&d>0&&restorePosition>0)audio.currentTime=Math.min(restorePosition,Math.max(0,d-0.5));
    restorePosition=0;
   }
  });
 })
 .catch(function(){player.classList.add("is-unavailable");/* Player stays hidden; the page never breaks. */});
})();
