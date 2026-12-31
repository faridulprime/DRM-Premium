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
/* Guest flip button (design 05 Neon Terminal): neon-flicker flip
   Access (red/white) <-> Get Started (black/green), blade sweep,
   repeat, no reduced-motion gate. Click opens the signup special
   panel (signup/auth-panel.html) in Sign In mode on every header
   page. Pauses on hover/focus and while the panel is open. */
(function(){
 var flip=document.getElementById("guestFlipButton");if(!flip||flip._flipBound)return;flip._flipBound=true;
 var label=flip.querySelector(".guest-flip-label"),faceB=false,paused=false,timers=[];
 function later(fn,ms){timers.push(setTimeout(fn,ms));}
 function clearTimers(){timers.forEach(clearTimeout);timers=[];}
 function panelOpen(){var d=document.getElementById("signupDialog");return !!(d&&d.open);}
 function cycle(){
  if(paused||panelOpen())return;
  flip.classList.remove("blade");void flip.offsetWidth;
  flip.classList.add("anim");
  later(function(){faceB=!faceB;label.textContent=faceB?"Get Started":"Access";flip.classList.toggle("face-b",faceB);},600);
  later(function(){flip.classList.remove("anim");void flip.offsetWidth;flip.classList.add("blade");},900);
  later(cycle,1620);
 }
 function pause(){paused=true;clearTimers();flip.classList.remove("anim","blade");}
 function resume(){if(panelOpen())return;paused=false;clearTimers();cycle();}
 flip.addEventListener("mouseenter",pause);
 flip.addEventListener("mouseleave",resume);
 flip.addEventListener("focus",pause);
 flip.addEventListener("blur",resume);
 flip.addEventListener("click",function(){
  pause();
  if(window.DRMOpenAuthPanel){window.DRMOpenAuthPanel("signin");}
  else{location.href="/signup";}
 });
 document.addEventListener("drm-auth-panel:closed",function(){resume();flip.focus({preventScroll:true});});
 cycle();
})();
