/* Homepage Login (Soft Capsule #07) — eye toggle + filled/error states.
   Submit/login logic stays in homepage/homepage.js (submitHeaderLogin). */
(function(){
 var form=document.getElementById("headerLoginForm");if(!form)return;
 /* 8B: Tab stays inside the open window. */
 function trapTab(container,e){
  if(e.key!=="Tab")return;
  var els=Array.prototype.filter.call(
   container.querySelectorAll("button,a[href],input,[tabindex]"),
   function(el){return !el.disabled&&el.offsetParent!==null&&el.tabIndex>=0;});
  if(!els.length)return;
  var first=els[0],last=els[els.length-1];
  if(e.shiftKey&&(document.activeElement===first||!container.contains(document.activeElement))){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&(document.activeElement===last||!container.contains(document.activeElement))){e.preventDefault();first.focus();}
 }
 /* Guest flip button: neon flicker flip (900ms, name+colour swap at
    600ms) -> blade sweep (720ms) -> flip again, no gap, no
    reduced-motion gate. Pauses on hover/focus and while the login
    window is open. Click opens the login window. */
 var flip=document.getElementById("guestFlipButton"),
     backdrop=document.getElementById("hloginBackdrop");
 if(flip&&backdrop){
  var label=flip.querySelector(".hlogin-flip-label"),faceB=false,paused=false,timers=[];
  function later(fn,ms){timers.push(setTimeout(fn,ms));}
  function clearTimers(){timers.forEach(clearTimeout);timers=[];}
  function cycle(){
   if(paused)return;
   flip.classList.remove("blade");void flip.offsetWidth;
   flip.classList.add("anim");
   later(function(){
    faceB=!faceB;
    label.textContent=faceB?"Get Started":"Access";
    flip.classList.toggle("face-b",faceB);
   },600);
   later(function(){
    flip.classList.remove("anim");void flip.offsetWidth;
    flip.classList.add("blade");
   },900);
   later(cycle,1620);
  }
  function pause(){paused=true;clearTimers();flip.classList.remove("anim","blade");}
  function resume(){if(!backdrop.hidden)return;paused=false;clearTimers();cycle();}
  flip.addEventListener("mouseenter",pause);
  flip.addEventListener("mouseleave",resume);
  flip.addEventListener("focus",pause);
  flip.addEventListener("blur",resume);
  function openWindow(){
   pause();backdrop.hidden=false;document.body.style.overflow="hidden";
   /* 8B: autofocus only on desktop — mobile keyboard must not
      cover the window on open. */
   if(window.matchMedia("(min-width:761px)").matches){
    var idf=document.getElementById("headerEmail");if(idf)idf.focus();
   }else{
    var modal=document.getElementById("hloginModal");if(modal)modal.focus({preventScroll:true});
   }
  }
  function closeWindow(){
   backdrop.hidden=true;document.body.style.overflow="";resume();
   flip.focus({preventScroll:true});
  }
  backdrop.addEventListener("keydown",function(e){trapTab(document.getElementById("hloginModal"),e);});
  flip.addEventListener("click",openWindow);
  document.getElementById("hloginClose").addEventListener("click",closeWindow);
  backdrop.addEventListener("click",function(e){if(e.target===backdrop)closeWindow();});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!backdrop.hidden)closeWindow();});
  /* Signed in (form hidden by setSignedIn): close the window. */
  if(window.MutationObserver){
   new MutationObserver(function(){if(form.hidden&&!backdrop.hidden)closeWindow();})
    .observe(form,{attributes:true,attributeFilter:["hidden"]});
  }
  cycle();
 }
 var pass=document.getElementById("headerPassword"),eye=document.getElementById("headerPasswordEye");
 form.querySelectorAll("input").forEach(function(input){
  input.addEventListener("input",function(){
   var f=input.closest(".hlogin-field");if(!f)return;
   f.classList.remove("error");f.classList.toggle("filled",input.value.length>0);
  });
 });
 /* 4A Caps Pill (gallery uiux-errors-10f): warn BEFORE submit when
    Caps Lock is on, from the real modifier state on either login
    field — never from the typed text. Hides when focus leaves. */
 var capsPill=document.getElementById("headerCapsPill");
 if(capsPill&&pass){
  var setCaps=function(on){
   capsPill.classList.toggle("on",!!on);
   capsPill.setAttribute("aria-hidden",on?"false":"true");
   var f=pass.closest(".hlogin-field");if(f)f.classList.toggle("caps-on",!!on);
  };
  form.querySelectorAll("input").forEach(function(input){
   ["keydown","keyup","click"].forEach(function(ev){
    input.addEventListener(ev,function(e){
     if(e.getModifierState)setCaps(e.getModifierState("CapsLock"));
    });
   });
  });
  form.addEventListener("focusout",function(e){
   if(!form.contains(e.relatedTarget))setCaps(false);
  });
 }
 /* 9 custom: normal eye, manual show/hide only — no auto-mask timer.
    Reopening a panel always starts masked (maskPassword below). */
 function setPasswordVisible(input,btn,show){
  if(!input||!btn)return;
  input.type=show?"text":"password";
  btn.querySelectorAll(".hlogin-eye-open,.eye-open").forEach(function(p){p.hidden=show;});
  btn.querySelectorAll(".hlogin-eye-off,.eye-off").forEach(function(p){p.hidden=!show;});
  btn.setAttribute("aria-label",show?"Hide password":"Show password");
  btn.setAttribute("aria-pressed",show?"true":"false");
 }
 function bindEye(input,btn){
  if(!input||!btn)return;
  btn.addEventListener("click",function(){
   setPasswordVisible(input,btn,input.type==="password");
   input.focus();
  });
 }
 bindEye(pass,eye);
 /* Header login form hidden/shown again (logout, account switch):
    never come back with the password in plain text. */
 if(form&&pass&&eye&&window.MutationObserver){
  new MutationObserver(function(){setPasswordVisible(pass,eye,false);})
   .observe(form,{attributes:true,attributeFilter:["hidden"]});
 }
 /* Forgot password: email -> 6-digit code -> new password.
    Server response is generic whether the email exists or not. */
 var forgot=document.getElementById("headerForgotPassword"),
     bd=document.getElementById("hresetBackdrop");
 if(forgot&&bd){
  var rForm=document.getElementById("hresetForm"),rEmail=document.getElementById("hresetEmail"),
      rCode=document.getElementById("hresetCode"),rPass=document.getElementById("hresetPassword"),
      rStep2=document.getElementById("hresetStep2"),rStatus=document.getElementById("hresetStatus"),
      rSubmit=document.getElementById("hresetSubmit"),rResend=document.getElementById("hresetResend"),
      rTimerWrap=document.getElementById("hresetTimer"),
      rTimer=window.DRMUtils.otpTimer(rTimerWrap),
      rSub=document.getElementById("hresetSub"),sent=false,done=false;
  function setStatus(msg,err){rStatus.textContent=msg||"";rStatus.classList.toggle("error",!!err);}
  var rEye=document.getElementById("hresetPasswordEye");
  bindEye(rPass,rEye);
  function maskReset(){setPasswordVisible(rPass,rEye,false);}
  function openReset(){
   maskReset();done=false;rSubmit.textContent="Send code";setStatus("");
   var idf=document.getElementById("headerEmail");
   if(idf&&idf.value.includes("@"))rEmail.value=idf.value.trim();
   bd.hidden=false;document.body.style.overflow="hidden";rEmail.focus();
  }
  function closeReset(){
   maskReset();rTimer.stop();bd.hidden=true;
   document.body.style.overflow=backdrop&&!backdrop.hidden?"hidden":"";
   forgot.focus({preventScroll:true});
  }
  bd.addEventListener("keydown",function(e){trapTab(bd.querySelector(".hreset-modal"),e);});
  /* 2A caps pill on the reset password too. */
  var rCaps=document.getElementById("hresetCapsPill");
  if(rCaps&&rPass){
   var setRCaps=function(on){
    rCaps.classList.toggle("on",!!on);
    rCaps.setAttribute("aria-hidden",on?"false":"true");
    var w=rPass.closest(".hreset-passwrap");if(w)w.classList.toggle("caps-on",!!on);
   };
   ["keydown","keyup","click"].forEach(function(ev){
    rPass.addEventListener(ev,function(e){if(e.getModifierState)setRCaps(e.getModifierState("CapsLock"));});
   });
   rPass.addEventListener("blur",function(){setRCaps(false);});
  }
  [rEmail,rCode,rPass].forEach(function(input){
   if(input)input.addEventListener("input",function(){input.classList.remove("su-invalid");input.removeAttribute("aria-invalid");});
  });
  function markBad(input){if(input){input.classList.add("su-invalid");input.setAttribute("aria-invalid","true");}}
  forgot.addEventListener("click",openReset);
  document.getElementById("hresetClose").addEventListener("click",closeReset);
  bd.addEventListener("click",function(e){if(e.target===bd)closeReset();});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!bd.hidden)closeReset();});
  async function post(path,body){
   var r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(body)});
   var d=await r.json().catch(function(){return{};});
   if(!r.ok)throw new Error(d.error||"Something went wrong. Try again.");
   return d;
  }
  async function sendCode(){
   var email=rEmail.value.trim();
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){markBad(rEmail);setStatus("Enter a valid email address.",true);return false;}
   rSubmit.disabled=true;rTimer.setLocked(true);setStatus("Sending code…");
   try{
    var d=await post("/api/auth/reset-otp",{email:email});
    sent=true;rStep2.hidden=false;rTimerWrap.hidden=false;rTimer.start();rEmail.readOnly=true;
    rSubmit.textContent="Set new password";
    rSub.textContent="Enter the 6-digit code from your email and choose a new password.";
    setStatus(d.message||"Code sent. Check your email.");
    rCode.focus();return true;
   }catch(e){setStatus(e.message,true);return false;}
   finally{rSubmit.disabled=false;rTimer.setLocked(false);}
  }
  rResend.addEventListener("click",sendCode);
  rForm.addEventListener("submit",async function(e){
   e.preventDefault();
   if(done){closeReset();return;}
   if(!sent){await sendCode();return;}
   if(!/^[0-9]{6}$/.test(rCode.value.trim())){markBad(rCode);setStatus("Enter the 6-digit code from your email.",true);return;}
   if(rPass.value.length<8){markBad(rPass);setStatus("New password must be at least 8 characters.",true);return;}
   rSubmit.disabled=true;setStatus("Updating password…");
   try{
    var d=await post("/api/auth/reset-verify",{email:rEmail.value.trim(),code:rCode.value.trim(),password:rPass.value});
    setStatus(d.message||"Password updated. Sign in with your new password.");
    rForm.reset();sent=false;rTimer.stop();rStep2.hidden=true;rTimerWrap.hidden=true;rEmail.readOnly=false;
    /* 7A: no auto-close — Done button, message stays readable. */
    done=true;rSubmit.textContent="Done";rSubmit.focus({preventScroll:true});
   }catch(err){setStatus(err.message,true);}
   finally{rSubmit.disabled=false;}
  });
 }
})();
