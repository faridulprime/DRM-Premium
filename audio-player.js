/* ================= SECTION: Mini audio player (header) ================= */
/* Mini audio player (2026-12-04): playlist from GET /api/audio-tracks; starts
   paused on every page load and plays only after an explicit player action.
   Position + volume + current track remembered (logged-in: account via
   /api/audio-pref; guest: localStorage primary + server IP fallback); saved
   position is restored while paused, and saved playing state is never resumed.
   Repeat-one loops the current song, repeat-all cycles the playlist, and off
   stops after the current song; one tab plays at a time via BroadcastChannel.
   The player stays hidden until tracks load.
   Playlist control; external Previous/Next controls expand only while audio is active.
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
var transportTray=document.getElementById("dapTransportTray");
var prevBtn=document.getElementById("dapPrev");
var nextBtn=document.getElementById("dapNext");
var searchBtn=document.getElementById("searchSubmit");
var topbar=player&&player.closest?player.closest(".topbar"):null;
if(!player||!audio||!playBtn||!titleEl||!progressEl||!progressFill||!muteBtn||!volumeEl)return;

var tracks=[],currentIndex=0,pref={playing:false,position:0,volume:0.8,track_id:null};
var repeatMode="off";
var failedIds={},bc=null,silentPause=false;
var shouldPlay=false,restorePosition=0,playAfterLoad=false;
var isOwner=false,panelOpen=false,rankMenuTrackId=null,durations={};
var lastLocalSave=0,lastServerSave=0,volumeSaveTimer=null,lastVolume=0.8;

function clampVolume(v){v=Number(v);if(!Number.isFinite(v))return 0.8;return Math.min(1,Math.max(0,v));}
function currentTrack(){return tracks[currentIndex]||null;}
function currentTrackId(){var t=currentTrack();return t?t.id:null;}
function isOwnerUser(){return isOwner||(typeof window!=="undefined"&&window.DUFSOwner===true);}
function fmtDur(sec){if(!Number.isFinite(sec)||sec<=0)return "";sec=Math.round(sec);var m=Math.floor(sec/60),s=sec%60;return m+":"+(s<10?"0":"")+s;}
function escHtml(v){return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function setTitle(t){if(!titleEl)return;titleEl.textContent=t?t.title:"No track";titleEl.title=t?(t.title+(t.artist?" \u2014 "+t.artist:"")):"No track";}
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
function positionPlayerNearSearch(){
 if(!player)return;
 if(!searchBtn||!topbar||window.innerWidth<=760){player.style.left="";return;}
 var searchRect=searchBtn.getBoundingClientRect(),playerRect=player.getBoundingClientRect();
 if(!searchRect.width||!playerRect.width){player.style.left="";return;}
 var currentOffset=parseFloat(player.style.left)||0;
 var naturalLeft=playerRect.left-currentOffset;
 player.style.left=(searchRect.right+15-naturalLeft)+"px";
}
setRepeatMode(repeatMode,false);
positionPlayerNearSearch();
function positionTransportTray(){
 if(!player||!transportTray||!topbar)return;
 var playerRect=player.getBoundingClientRect(),headerRect=topbar.getBoundingClientRect(),trayRect=transportTray.getBoundingClientRect();
 if(!playerRect.width||!headerRect.width||!trayRect.width)return;
 var minLeft=8,maxLeft=Math.max(minLeft,headerRect.width-trayRect.width-8);
 var left=playerRect.left-headerRect.left+(playerRect.width-trayRect.width)/2;
 var trayTop=playerRect.bottom-headerRect.top+6;
 transportTray.style.left=Math.min(maxLeft,Math.max(minLeft,left))+"px";
 transportTray.style.top=trayTop+"px";
 topbar.style.setProperty("--dap-transport-reserved-height",Math.ceil(trayTop+34+10)+"px");
}
function setPlayingUI(playing){
 var active=!!playing;
 if(active){player.classList.add("is-playing");playBtn.setAttribute("aria-label","Pause");}
 else{player.classList.remove("is-playing");playBtn.setAttribute("aria-label","Play");}
 if(active&&topbar)topbar.classList.add("has-audio-started");
 if(topbar)topbar.classList.toggle("is-audio-playing",active);
 if(transportTray){
  transportTray.classList.toggle("is-expanded",active);
  transportTray.setAttribute("aria-hidden",active?"false":"true");
  transportTray.inert=!active;
  if(active)positionTransportTray();
 }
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
 var p;
 try{p=audio.play();}catch(e){setPlayingUI(false);shouldPlay=false;return;}
 if(p&&typeof p.then==="function"){
  p.then(function(){setPlayingUI(true);broadcast("playing");})
   .catch(function(){setPlayingUI(false);shouldPlay=false;});
 }else{setPlayingUI(true);}
}
function togglePlay(){
 if(audio.paused){shouldPlay=true;attemptPlay();}
 else{shouldPlay=false;playAfterLoad=false;audio.pause();}
}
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
   star='<button type="button" class="dap-pl-star'+(rank?(" rank-"+rank):"")+'" data-id="'+escHtml(t.id)+'" aria-label="Rank song"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg><span class="dap-pl-rank-num">'+(rank||"")+'</span></button>';
  }
  var dur=durations[t.id]?fmtDur(durations[t.id]):"";
  html+='<div class="dap-pl-row'+(i===currentIndex?" is-playing":"")+'" role="option" data-id="'+escHtml(t.id)+'" data-index="'+i+'">'
   +star
   +'<div class="dap-pl-meta"><span class="dap-pl-title">'+escHtml(t.title)+'</span>'
   +(t.artist?'<span class="dap-pl-artist">'+escHtml(t.artist)+'</span>':"")
   +'</div><span class="dap-pl-dur">'+dur+'</span></div>';
 }
 plList.innerHTML=html;
 if(plCount)plCount.textContent=tracks.length+(tracks.length===1?" song":" songs");
}
function markPlayingRow(){
 if(!plList)return;
 var rows=plList.children;
 for(var i=0;i<rows.length;i++){
  if(rows[i].getAttribute("data-id")===currentTrackId())rows[i].classList.add("is-playing");
  else rows[i].classList.remove("is-playing");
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
 return fetch("/api/audio-tracks",{credentials:"same-origin",cache:"no-store"})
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
 repeatBtn.addEventListener("click",function(){setRepeatMode(repeatMode==="off"?"one":repeatMode==="one"?"all":"off",true);});
 repeatBtn.addEventListener("animationend",function(ev){if(ev.animationName==="dapRepeatRotate")repeatBtn.classList.remove("is-rotating");});
}
if(prevBtn)prevBtn.addEventListener("click",function(){previousTrack(!audio.paused);});
if(nextBtn)nextBtn.addEventListener("click",function(){nextTrack(!audio.paused);});
if(playlistBtn)playlistBtn.addEventListener("click",function(){togglePlaylist();});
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
  if(Number.isFinite(idx))setTrack(idx,!audio.paused);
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
 if(panelOpen&&!ev.target.closest(".drm-audio-player")){closePlaylist();return;}
 if(rankMenuTrackId&&!ev.target.closest("#dapRankMenu")&&!ev.target.closest(".dap-pl-star"))closeRankMenu();
},true);
document.addEventListener("keydown",function(ev){
 if(!ev||ev.key!=="Escape")return;
 if(rankMenuTrackId)closeRankMenu();
 else if(panelOpen)closePlaylist();
});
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

audio.addEventListener("play",function(){playAfterLoad=false;shouldPlay=true;setPlayingUI(true);broadcast("playing");savePref("state");});
audio.addEventListener("pause",function(){
 setPlayingUI(false);
 if(!silentPause)savePref("state");
 silentPause=false;
});
audio.addEventListener("ended",function(){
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
 failedIds={};
 var d=audio.duration;
 if(Number.isFinite(d)&&d>0){durations[currentTrackId()]=d;updateRowDuration(currentTrackId());}
 if(Number.isFinite(d)&&d>0&&restorePosition>0){
  audio.currentTime=Math.min(restorePosition,Math.max(0,d-0.5));
 }
 restorePosition=0;
 setProgressUI();
 if(playAfterLoad){playAfterLoad=false;attemptPlay();}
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
function positionAudioLayout(){positionPlayerNearSearch();positionTransportTray();}
window.addEventListener("resize",positionAudioLayout,{passive:true});
if(topbar&&window.ResizeObserver){
 var transportObserver=new ResizeObserver(positionAudioLayout);
 transportObserver.observe(topbar);
 transportObserver.observe(player);
 if(transportTray)transportObserver.observe(transportTray);
 if(searchBtn)transportObserver.observe(searchBtn);
}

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
    // not start playing while the other tab owns playback.
    playAfterLoad=false;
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

fetch("/api/audio-tracks",{credentials:"same-origin",cache:"no-store"})
 .then(function(r){return r.ok?r.json():null;})
 .catch(function(){return null;})
 .then(function(data){
  var list=(data&&Array.isArray(data.tracks))?data.tracks:[];
  tracks=list.filter(function(t){return t&&typeof t.id==="string"&&typeof t.url==="string"&&t.url;});
  if(!tracks.length){player.classList.add("is-unavailable");return;}
  return loadPref().then(function(p){
   pref=p;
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
   volumeEl.value=String(audio.volume);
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
