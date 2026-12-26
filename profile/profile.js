const $=s=>document.querySelector(s);
/* Dropdown component (design 02 Apple Frosted, /dropdown/). The hidden
   input keeps name="gender" in the form. */
const genderDropdown=DRMDropdown.create($("#gender"),{label:"Gender",name:"gender",options:[{value:"",label:"Prefer not to specify"},{value:"female",label:"Female"},{value:"male",label:"Male"},{value:"non_binary",label:"Non-binary"},{value:"prefer_not_to_say",label:"Prefer not to say"}],value:""});
let selectedAvatar=null,removeExistingAvatar=false;
/* ================= SECTION: Helpers (status + avatar) ================= */
function setStatus(message,error=false){const el=$("#profileStatus");el.textContent=message;el.classList.toggle("error",error)}
function showAvatar(src){const box=$("#avatarPreview");box.innerHTML=src?'<img alt="Profile picture preview">':'<img src="/assets/icons/default-avatar.svg" alt="Default profile photo">';if(src)box.querySelector("img").src=src;$("#removeAvatar").hidden=!src}
/* ================= SECTION: Load profile ================= */
/* 10A Skeleton + Locked Save (gallery uiux-errors-10d): the form
   starts locked — skeleton shimmer, real fields hidden, Save and
   avatar controls disabled (profile.html) — and only a successful
   load unlocks it with real values. A failed load keeps everything
   locked and shows Retry; there is no path that saves the blank
   initial fields over the stored profile. */
let profileLoaded=false;
function setProfileLocked(locked){
 $("#profileSkeleton").hidden=!locked;
 $("#profileFields").hidden=locked;
 $("#saveProfile").disabled=locked;
 $("#avatarInput").disabled=locked;
 if(locked)$("#removeAvatar").hidden=true;
}
async function loadProfile(){
 profileLoaded=false;
 setProfileLocked(true);
 $("#profileLoadError").hidden=true;
 setStatus("Loading profile… Save is locked.");
 const res=await fetch("/api/profile",{credentials:"same-origin"});if(res.status===401||res.status===423){location.href="/";return}const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||"Could not load the profile.");
 const p=data.profile||{};$("#fullName").value=p.full_name||"";$("#bio").value=p.bio||"";$("#dateOfBirth").value=p.date_of_birth||"";genderDropdown.value=p.gender||"";$("#location").value=p.location||"";$("#bioPublic").checked=p.bio_public!==0;$("#locationPublic").checked=p.location_public!==0;
 profileLoaded=true;
 setProfileLocked(false);
 if(p.avatar_url)showAvatar(p.avatar_url);else $("#removeAvatar").hidden=true;
 setStatus("");
}
function loadProfileOrRetry(){
 loadProfile().catch(()=>{
  /* Load failed: skeleton/fields stay locked, Retry is the only
     way forward — Save can never overwrite with blanks. */
  profileLoaded=false;
  setProfileLocked(true);
  setStatus("");
  $("#profileLoadError").hidden=false;
 });
}
$("#profileRetry").addEventListener("click",loadProfileOrRetry);
/* 6A Avatar auto-compress + crop/adjust (gallery uiux-errors-10e):
   >2 MB is no longer a dead-end. Any JPG/PNG/WebP opens the frosted
   crop sheet (drag / pinch / zoom slider, square stage, circular
   guide); canvas crops to max 512px and steps quality/size down
   until the data URL is <=2 MB, so the existing save/API limit is
   always met. EXIF orientation honoured via createImageBitmap. */
const AVATAR_MAX_BYTES=2*1024*1024,AVATAR_MAX_DIM=512;
let cropState=null;
function fmtBytes(n){return n>=1024*1024?(n/(1024*1024)).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB"}
function dataUrlBytes(u){const b=u.slice(u.indexOf(",")+1);return Math.floor(b.length*3/4)-(b.endsWith("==")?2:b.endsWith("=")?1:0)}
function cropLayout(){
 if(!cropState)return;
 const stage=$("#avatarCropStage"),img=$("#avatarCropImg"),s=stage.clientWidth;
 const base=Math.max(s/cropState.w,s/cropState.h),scale=base*cropState.zoom;
 cropState.scale=scale;
 const w=cropState.w*scale,h=cropState.h*scale;
 cropState.x=Math.min(0,Math.max(s-w,cropState.x));
 cropState.y=Math.min(0,Math.max(s-h,cropState.y));
 img.style.width=w+"px";img.style.height=h+"px";
 img.style.left=cropState.x+"px";img.style.top=cropState.y+"px";
 $("#avatarCropZoomVal").textContent=Math.round(cropState.zoom*100)+"%";
}
function cropClose(){
 $("#avatarCropBackdrop").hidden=true;
 if(cropState?.url)URL.revokeObjectURL(cropState.url);
 cropState=null;$("#avatarInput").value="";
}
async function cropOpen(file){
 let bitmap=null;
 try{bitmap=await createImageBitmap(file,{imageOrientation:"from-image"})}catch{bitmap=null}
 const url=URL.createObjectURL(file);
 const img=$("#avatarCropImg");
 await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error("The image could not be read."));img.src=url});
 const w=bitmap?bitmap.width:img.naturalWidth,h=bitmap?bitmap.height:img.naturalHeight;
 if(!w||!h)throw new Error("The image could not be read.");
 /* Draw through the oriented bitmap so preview and canvas agree. */
 if(bitmap){const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(bitmap,0,0);bitmap.close?.();img.src=c.toDataURL("image/png");await img.decode().catch(()=>{});}
 cropState={file,url,w,h,zoom:1,x:0,y:0,scale:1};
 $("#avatarCropFile").textContent=file.name+" · "+fmtBytes(file.size)+" · "+w+"×"+h;
 $("#avatarCropChip").hidden=true;
 $("#avatarCropProgress").hidden=true;$("#avatarCropBar").style.width="0";
 $("#avatarCropZoom").value="100";$("#avatarCropSave").disabled=false;
 $("#avatarCropBackdrop").hidden=false;
 const s=$("#avatarCropStage").clientWidth,base=Math.max(s/w,s/h);
 cropState.x=(s-w*base)/2;cropState.y=(s-h*base)/2;
 cropLayout();
 $("#avatarCropSave").focus();
}
function cropCompress(){
 const s=$("#avatarCropStage").clientWidth,src=cropState.scale;
 const sx=-cropState.x/src,sy=-cropState.y/src,side=s/src;
 const img=$("#avatarCropImg");
 for(const dim of [AVATAR_MAX_DIM,384,256]){
  const c=document.createElement("canvas");c.width=dim;c.height=dim;
  const ctx=c.getContext("2d");ctx.fillStyle="#000";ctx.fillRect(0,0,dim,dim);
  ctx.drawImage(img,sx,sy,side,side,0,0,dim,dim);
  for(const q of [0.88,0.8,0.72,0.62]){
   for(const type of ["image/webp","image/jpeg"]){
    const out=c.toDataURL(type,q);
    if(out.startsWith("data:"+type)&&dataUrlBytes(out)<=AVATAR_MAX_BYTES)return out;
   }
  }
 }
 return null;
}
$("#avatarInput").addEventListener("change",async e=>{
 const file=e.target.files?.[0];if(!file)return;
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)){setStatus("Use only JPG, PNG or WebP images.",true);e.target.value="";return}
 try{await cropOpen(file)}catch(err){setStatus(err.message,true);e.target.value=""}
});
$("#avatarCropZoom").addEventListener("input",e=>{
 if(!cropState)return;
 const s=$("#avatarCropStage").clientWidth,old=cropState.scale;
 cropState.zoom=Number(e.target.value)/100;
 cropLayout();
 /* keep the stage centre anchored while zooming */
 const ratio=cropState.scale/old;
 cropState.x=s/2-(s/2-cropState.x)*ratio;
 cropState.y=s/2-(s/2-cropState.y)*ratio;
 cropLayout();
});
(function(){
 const stage=$("#avatarCropStage"),pointers=new Map();let lastPinch=0;
 stage.addEventListener("pointerdown",e=>{stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});});
 stage.addEventListener("pointermove",e=>{
  if(!cropState||!pointers.has(e.pointerId))return;
  const prev=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===1){cropState.x+=e.clientX-prev.x;cropState.y+=e.clientY-prev.y;cropLayout();}
  else if(pointers.size===2){
   const [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);
   if(lastPinch){cropState.zoom=Math.min(3,Math.max(1,cropState.zoom*d/lastPinch));$("#avatarCropZoom").value=String(Math.round(cropState.zoom*100));cropLayout();}
   lastPinch=d;
  }
 });
 const end=e=>{pointers.delete(e.pointerId);if(pointers.size<2)lastPinch=0;};
 stage.addEventListener("pointerup",end);stage.addEventListener("pointercancel",end);
 stage.addEventListener("wheel",e=>{
  if(!cropState)return;e.preventDefault();
  cropState.zoom=Math.min(3,Math.max(1,cropState.zoom*(e.deltaY<0?1.08:0.92)));
  $("#avatarCropZoom").value=String(Math.round(cropState.zoom*100));cropLayout();
 },{passive:false});
})();
$("#avatarCropCancel").addEventListener("click",cropClose);
$("#avatarCropBackdrop").addEventListener("click",e=>{if(e.target===e.currentTarget)cropClose()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&cropState)cropClose()});
window.addEventListener("resize",cropLayout);
$("#avatarCropSave").addEventListener("click",async()=>{
 if(!cropState)return;
 const btn=$("#avatarCropSave");btn.disabled=true;
 $("#avatarCropProgress").hidden=false;
 requestAnimationFrame(()=>{$("#avatarCropBar").style.width="100%"});
 await new Promise(r=>setTimeout(r,60));
 try{
  const out=cropCompress();
  if(!out)throw new Error("The image could not be compressed under 2 MB. Try another photo.");
  const bytes=dataUrlBytes(out),orig=cropState.file.size;
  selectedAvatar=out;removeExistingAvatar=false;showAvatar(out);
  const chip=$("#avatarOptChip");
  chip.textContent=(orig>bytes?"Optimized · ":"Cropped · ")+fmtBytes(bytes);
  chip.hidden=false;
  setStatus("Photo ready ("+fmtBytes(orig)+" → "+fmtBytes(bytes)+"). Press Save profile to save it.");
  cropClose();
 }catch(err){setStatus(err.message,true);btn.disabled=false;$("#avatarCropProgress").hidden=true;}
});
$("#removeAvatar").addEventListener("click",()=>{selectedAvatar=null;removeExistingAvatar=true;showAvatar("");$("#avatarInput").value="";$("#avatarOptChip").hidden=true;setStatus("The image will be removed. Press Save profile to apply the change.")});
/* ================= SECTION: Save profile ================= */
$("#profileForm").addEventListener("submit",async e=>{e.preventDefault();if(!profileLoaded){setStatus("Profile is still loading — Save stays locked until your real values arrive.",true);return}const button=$("#saveProfile");button.disabled=true;button.textContent="Saving…";setStatus("");
 try{const payload={full_name:$("#fullName").value.trim(),bio:$("#bio").value.trim(),date_of_birth:$("#dateOfBirth").value,gender:genderDropdown.value,location:$("#location").value.trim(),bio_public:$("#bioPublic").checked,location_public:$("#locationPublic").checked};if(selectedAvatar)payload.avatar_data_url=selectedAvatar;if(removeExistingAvatar)payload.remove_avatar=true;
 const res=await fetch("/api/profile",{method:"PUT",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||"Could not save the profile.");
 selectedAvatar=null;removeExistingAvatar=false;setStatus("Your profile has been saved successfully.");if(data.profile?.avatar_url)showAvatar(data.profile.avatar_url);else showAvatar("");setTimeout(()=>{if(window.opener)window.close();else location.href="/";},900);
 }catch(err){setStatus(err.message,true)}finally{button.disabled=!profileLoaded;button.textContent="Save profile"}
});
loadProfileOrRetry();

/* 7B Hold-to-Reset Ring + Undo (gallery uiux-errors-10b): press and
   hold 1.2s — a tap or early release resets nothing, so unsaved
   profile edits and unsaved settings stay untouched until the ring
   completes. Reset does not reload (unsaved profile edits survive);
   the Undo toast restores the previous settings snapshot, unsaved
   settings edits included (DRMSettings.reset returns it). */
(function(){
 const ring=document.getElementById("resetSettings"),note=document.getElementById("resetHoldNote"),
       toastEl=document.getElementById("resetToast"),undoBtn=document.getElementById("resetUndo");
 if(!ring)return;
 let raf=0,start=0,holding=false,busy=false,prevSettings=null,toastTimer=0;
 const stop=()=>{holding=false;cancelAnimationFrame(raf);ring.style.setProperty("--p",0);};
 async function complete(){
  stop();
  if(busy)return;
  if(!window.DRMSettings){note.textContent="Settings are still loading — try again in a moment.";return;}
  busy=true;
  try{
   prevSettings=await window.DRMSettings.reset();
   note.textContent="Reset done — Undo is waiting below.";
   toastEl.hidden=false;
   clearTimeout(toastTimer);
   toastTimer=setTimeout(()=>{toastEl.hidden=true;prevSettings=null;},7000);
  }catch(e){note.textContent="Reset failed — nothing was changed.";}
  busy=false;
 }
 function begin(e){
  if(busy||holding)return;
  if(e&&e.type==="pointerdown")e.preventDefault();
  holding=true;start=performance.now();
  const tick=t=>{if(!holding)return;const p=(t-start)/1200;ring.style.setProperty("--p",Math.min(1,p));if(p>=1)complete();else raf=requestAnimationFrame(tick);};
  raf=requestAnimationFrame(tick);
 }
 ring.addEventListener("pointerdown",begin);
 ["pointerup","pointerleave","pointercancel"].forEach(ev=>ring.addEventListener(ev,stop));
 ring.addEventListener("keydown",e=>{if((e.key===" "||e.key==="Enter")&&!e.repeat){e.preventDefault();begin(e);}});
 ring.addEventListener("keyup",e=>{if(e.key===" "||e.key==="Enter")stop();});
 ring.addEventListener("blur",stop);
 undoBtn.addEventListener("click",async()=>{
  clearTimeout(toastTimer);toastEl.hidden=true;
  if(prevSettings&&window.DRMSettings){
   try{await window.DRMSettings.restore(prevSettings);note.textContent="Restored. Nothing was lost.";}
   catch(e){note.textContent="Undo failed — settings stay reset.";}
  }
  prevSettings=null;
 });
})();
