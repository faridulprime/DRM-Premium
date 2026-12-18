/* Actor suggestions + character photo crop + init (init must run last). Loaded last. */
"use strict";
/* actor suggestions */
const actorSug=$("actorSug"),fActor=$("fActor");
function syncActorPhoto(){if(fActor.value.trim()!==state.movie.tmdbActor)state.movie.actorPhoto="";}
fActor.addEventListener("input",()=>{
  syncActorPhoto();
  const q=fActor.value.trim().toLowerCase();
  const list=ACTORS.filter(a=>a.toLowerCase().includes(q)).slice(0,6);
  if(!list.length){actorSug.classList.remove("open");render();return;}
  actorSug.innerHTML=list.map(a=>'<button type="button" data-a="'+DRMUtils.esc(a)+'"><span class="thumbph" ><img src="/assets/icons/default-avatar.svg" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:6px"></span><span><span class="t">'+DRMUtils.esc(a)+"</span>"+(photos[a]?'<span class="saved" style="display:block">✓ Photo saved</span>':"")+"</span></button>").join("");
  actorSug.classList.add("open");
  actorSug.querySelectorAll("button").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();fActor.value=b.dataset.a;actorSug.classList.remove("open");syncActorPhoto();render();}));
  render();
});
fActor.addEventListener("blur",()=>setTimeout(()=>actorSug.classList.remove("open"),160));


/* crop modal */
const cropImg=$("cropImg");let cropPos={x:0,y:0},dragging=false,dragStart=null;
function layoutCrop(){const box=$("cropPrev").clientWidth||190;const z=parseFloat($("cropZoom").value);const s=box*z;cropImg.style.width=s+"px";cropImg.style.height=s+"px";cropImg.style.left=(box/2-s/2+cropPos.x)+"px";cropImg.style.top=(box/2-s/2+cropPos.y)+"px";}
$("avatarBtn").addEventListener("click",()=>{const a=fActor.value.trim();if(!a){toast("Type an actor name first.","warning");return;}$("cropUrl").value=photos[a]||"";cropPos={x:0,y:0};$("cropZoom").value="1.2";const cur=photos[a]||state.movie.actorPhoto;$("cropRevive").hidden=!(state.movie.actorPhoto&&photos[a]);if(cur){cropImg.src=cur;cropImg.style.display="block";$("cropPh").style.display="none";layoutCrop();}else{cropImg.style.display="none";$("cropPh").style.display="grid";}$("cropModal").classList.add("open");});
$("cropUrl").addEventListener("input",()=>{const u=$("cropUrl").value.trim();if(u){cropImg.src=u;cropImg.style.display="block";$("cropPh").style.display="none";layoutCrop();}else{cropImg.style.display="none";$("cropPh").style.display="grid";}});
$("cropZoom").addEventListener("input",layoutCrop);
const cropPrev=$("cropPrev");
cropPrev.addEventListener("pointerdown",e=>{dragging=true;dragStart={x:e.clientX-cropPos.x,y:e.clientY-cropPos.y};cropPrev.setPointerCapture(e.pointerId);});
cropPrev.addEventListener("pointermove",e=>{if(!dragging)return;cropPos.x=Math.max(-90,Math.min(90,e.clientX-dragStart.x));cropPos.y=Math.max(-90,Math.min(90,e.clientY-dragStart.y));layoutCrop();});
cropPrev.addEventListener("pointerup",()=>{dragging=false;});
cropPrev.addEventListener("pointercancel",()=>{dragging=false;});
$("cropCancel").addEventListener("click",()=>$("cropModal").classList.remove("open"));
$("cropSave").addEventListener("click",()=>{const a=fActor.value.trim();const u=$("cropUrl").value.trim();if(!a||!u){toast("Add a photo link first.","warning");return;}photos[a]=u;try{localStorage.setItem("drm-upload-actor-photos",JSON.stringify(photos));}catch(e){}$("cropModal").classList.remove("open");render();toast("Photo saved for "+a+" — it will appear on every card with this name.");});
$("cropRevive").addEventListener("click",()=>{const a=fActor.value.trim();if(!a||!state.movie.actorPhoto)return;delete photos[a];try{localStorage.setItem("drm-upload-actor-photos",JSON.stringify(photos));}catch(e){}$("cropModal").classList.remove("open");render();toast("Back to the TMDB photo for "+a+".");});

/* init: blank form — nothing prefilled */
renderAltRail();render();
