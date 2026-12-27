/* Sound effects: notification + ringtone. Owns all alert audio.
   Files in this folder are stored base64-encoded (the GitHub tooling
   here cannot push binary); functions/_middleware.js decodes them
   back to real audio/ogg at /sound-effect/<file>.ogg.
   Autoplay policy: nothing plays before the first user interaction;
   audio elements are created lazily on first play (no preload). */
(function(){
 "use strict";
 let unlocked=false,lastPlay=0;const cache={};
 const unlock=()=>{unlocked=true;};
 addEventListener("pointerdown",unlock,{once:true,passive:true});
 addEventListener("keydown",unlock,{once:true});
 function setting(k,d){try{const v=window.DRMSettings?window.DRMSettings.get(k):undefined;return v===undefined?d:v;}catch(e){return d;}}
 function play(file){
  if(!unlocked)return;
  if(setting("chatDnd",false)===true)return; /* Do Not Disturb silences alerts */
  const now=Date.now();if(now-lastPlay<3000)return; /* never spam */
  lastPlay=now;
  try{
   if(!cache[file]){cache[file]=new Audio("/sound-effect/"+file);cache[file].preload="none";}
   const a=cache[file];a.currentTime=0;a.play().catch(()=>{});
  }catch(e){}
 }
 window.DRMSound={
  notification(){play("DRM-Notification-Sound.ogg");},
  ringtone(){play("DRM-Ringtone.ogg");},
  /* New message: short sound while looking at the tab, full
     ringtone when the tab is hidden. Message-sounds setting gates it. */
  message(){
   if(setting("chatSounds",true)!==true)return;
   if(document.hidden)this.ringtone();else this.notification();
  }
 };
})();
