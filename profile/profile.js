const $=s=>document.querySelector(s);
/* Dropdown component (design 02 Apple Frosted, /dropdown/). The hidden
   input keeps name="gender" in the form. */
const genderDropdown=DRMDropdown.create($("#gender"),{label:"Gender",name:"gender",options:[{value:"",label:"Prefer not to specify"},{value:"female",label:"Female"},{value:"male",label:"Male"},{value:"non_binary",label:"Non-binary"},{value:"prefer_not_to_say",label:"Prefer not to say"}],value:""});
let selectedAvatar=null,removeExistingAvatar=false;
/* ================= SECTION: Helpers (status + avatar) ================= */
function setStatus(message,error=false){const el=$("#profileStatus");el.textContent=message;el.classList.toggle("error",error)}
function showAvatar(src){const box=$("#avatarPreview");box.innerHTML=src?'<img alt="Profile picture preview">':'<img src="/assets/icons/default-avatar.svg" alt="Default profile photo">';if(src)box.querySelector("img").src=src;$("#removeAvatar").hidden=!src}
function fileToDataURL(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("The image could not be read."));reader.readAsDataURL(file)})}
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
$("#avatarInput").addEventListener("change",async e=>{const file=e.target.files?.[0];if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)){setStatus("Use only JPG, PNG or WebP images.",true);e.target.value="";return}if(file.size>2*1024*1024){setStatus("Profile picture must be at most 2 MB.",true);e.target.value="";return}try{selectedAvatar=await fileToDataURL(file);removeExistingAvatar=false;showAvatar(selectedAvatar);setStatus("Image selected. Press Save profile to save it.")}catch(err){setStatus(err.message,true)}});
$("#removeAvatar").addEventListener("click",()=>{selectedAvatar=null;removeExistingAvatar=true;showAvatar("");$("#avatarInput").value="";setStatus("The image will be removed. Press Save profile to apply the change.")});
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
