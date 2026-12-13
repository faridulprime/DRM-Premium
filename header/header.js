/* DRM-Premium header init. Loaded twice by homepage.html, exactly where the
   two inline scripts used to sit:
   1. in <head>  - restores signed-in state classes before first paint
   2. after the header markup - fills role badge / avatar / initial
   The phase is detected by whether the header markup exists yet. */
if (!document.getElementById("headerRoleBadge")) {
try{var s=JSON.parse(localStorage.getItem("drm-header-state")||"null");if(s&&s.role){var r=document.documentElement;r.classList.add("hdr-signed-in");if(["owner","admin","moderator"].includes(s.role))r.classList.add("hdr-staff");if(s.role==="owner")r.classList.add("hdr-owner");r.dataset.hdrRole=s.role;try{var snap=JSON.parse(localStorage.getItem("drm-ui-root-snapshot")||"null");if(snap){r.id="drmUIPreferenceRoot";for(var k in snap.attrs)r.setAttribute(k,snap.attrs[k]);if(snap.style)r.setAttribute("style",snap.style);}}catch(e){}r.dataset.hdrInitial=s.initial||"U";if(s.avatar)r.dataset.hdrAvatar=s.avatar;}}catch(e){}
} else {
try{var r=document.documentElement;if(r.dataset.hdrRole){var labels={owner:"Owner",moderator:"Moderator",admin:"Admin",user:"Member"};var b=document.getElementById("headerRoleBadge");if(b&&labels[r.dataset.hdrRole]){b.textContent=labels[r.dataset.hdrRole];b.className="role-badge header-role-badge role-badge--"+(r.dataset.hdrRole==="user"?"member":r.dataset.hdrRole);b.hidden=false;}var i=document.getElementById("headerProfileInitial");if(i)i.textContent=r.dataset.hdrInitial||"U";if(r.dataset.hdrAvatar){var im=document.getElementById("headerProfileAvatar");if(im){im.src=r.dataset.hdrAvatar;im.hidden=false;}if(i)i.hidden=true;}}}catch(e){}
}
