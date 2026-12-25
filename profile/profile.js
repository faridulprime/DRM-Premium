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
async function loadProfile(){
 const res=await fetch("/api/profile",{credentials:"same-origin"});if(res.status===401||res.status===423){location.href="/";return}const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||"Could not load the profile.");
 const p=data.profile||{};$("#fullName").value=p.full_name||"";$("#bio").value=p.bio||"";$("#dateOfBirth").value=p.date_of_birth||"";genderDropdown.value=p.gender||"";$("#location").value=p.location||"";$("#bioPublic").checked=p.bio_public!==0;$("#locationPublic").checked=p.location_public!==0;if(p.avatar_url)showAvatar(p.avatar_url);else $("#removeAvatar").hidden=true;
}
$("#avatarInput").addEventListener("change",async e=>{const file=e.target.files?.[0];if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)){setStatus("Use only JPG, PNG or WebP images.",true);e.target.value="";return}if(file.size>2*1024*1024){setStatus("Profile picture must be at most 2 MB.",true);e.target.value="";return}try{selectedAvatar=await fileToDataURL(file);removeExistingAvatar=false;showAvatar(selectedAvatar);setStatus("Image selected. Press Save profile to save it.")}catch(err){setStatus(err.message,true)}});
$("#removeAvatar").addEventListener("click",()=>{selectedAvatar=null;removeExistingAvatar=true;showAvatar("");$("#avatarInput").value="";setStatus("The image will be removed. Press Save profile to apply the change.")});
/* ================= SECTION: Save profile ================= */
$("#profileForm").addEventListener("submit",async e=>{e.preventDefault();const button=$("#saveProfile");button.disabled=true;button.textContent="Saving…";setStatus("");
 try{const payload={full_name:$("#fullName").value.trim(),bio:$("#bio").value.trim(),date_of_birth:$("#dateOfBirth").value,gender:genderDropdown.value,location:$("#location").value.trim(),bio_public:$("#bioPublic").checked,location_public:$("#locationPublic").checked};if(selectedAvatar)payload.avatar_data_url=selectedAvatar;if(removeExistingAvatar)payload.remove_avatar=true;
 const res=await fetch("/api/profile",{method:"PUT",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||"Could not save the profile.");
 selectedAvatar=null;removeExistingAvatar=false;setStatus("Your profile has been saved successfully.");if(data.profile?.avatar_url)showAvatar(data.profile.avatar_url);else showAvatar("");setTimeout(()=>{if(window.opener)window.close();else location.href="/";},900);
 }catch(err){setStatus(err.message,true)}finally{button.disabled=false;button.textContent="Save profile"}
});
loadProfile().catch(e=>setStatus(e.message,true));

document.getElementById("resetSettings")?.addEventListener("click",()=>{if(window.DRMSettings)window.DRMSettings.reset();});
