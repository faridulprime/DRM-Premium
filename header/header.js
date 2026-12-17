/* DRM-Premium header init. Loaded twice by homepage.html, exactly where the
   two inline scripts used to sit:
   1. in <head>  - restores signed-in state classes before first paint
   2. after the header markup - fills role badge / avatar
   The phase is detected by whether the header markup exists yet. */
if (!document.getElementById("headerRoleBadge")) {
try{var s=JSON.parse(localStorage.getItem("drm-header-state")||"null");if(s&&s.role){var r=document.documentElement;r.classList.add("hdr-signed-in");if(["owner","admin","moderator"].includes(s.role))r.classList.add("hdr-staff");if(s.role==="owner")r.classList.add("hdr-owner");r.dataset.hdrRole=s.role;if(s.avatar)r.dataset.hdrAvatar=s.avatar;}}catch(e){}
} else {
try{var r=document.documentElement;if(r.dataset.hdrRole){var labels={owner:"Owner",moderator:"Moderator",admin:"Admin",user:"Member"};var b=document.getElementById("headerRoleBadge");if(b&&labels[r.dataset.hdrRole]){b.textContent=labels[r.dataset.hdrRole];b.className="role-badge header-role-badge role-badge--"+(r.dataset.hdrRole==="user"?"member":r.dataset.hdrRole);b.hidden=false;}if(r.dataset.hdrAvatar){var im=document.getElementById("headerProfileAvatar");if(im)im.src=r.dataset.hdrAvatar;}
/* Unhide the signed-in buttons here (JS owns the hidden state) so CSS
   needs no force flag against [hidden]. Upload CSS still hides the
   ones its page design does not show, by body.upload-page scope. */
["messengerButton","notificationButton","profileMenuToggle"].forEach(function(id){var el=document.getElementById(id);if(el)el.hidden=false;});
var up=document.getElementById("uploadButton");if(up)up.hidden=!r.classList.contains("hdr-staff");}}catch(e){}
}
