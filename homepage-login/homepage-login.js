/* Homepage Login (Soft Capsule #07) — eye toggle + filled/error states.
   Submit/login logic stays in homepage/homepage.js (submitHeaderLogin). */
(function(){
 var form=document.getElementById("headerLoginForm");if(!form)return;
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
      rSub=document.getElementById("hresetSub"),sent=false;
  function setStatus(msg,err){rStatus.textContent=msg||"";rStatus.classList.toggle("error",!!err);}
  var rEye=document.getElementById("hresetPasswordEye");
  bindEye(rPass,rEye);
  function maskReset(){setPasswordVisible(rPass,rEye,false);}
  function openReset(){
   maskReset();
   var idf=document.getElementById("headerEmail");
   if(idf&&idf.value.includes("@"))rEmail.value=idf.value.trim();
   bd.hidden=false;document.body.style.overflow="hidden";rEmail.focus();
  }
  function closeReset(){maskReset();rTimer.stop();bd.hidden=true;document.body.style.overflow="";}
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
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setStatus("Enter a valid email address.",true);return false;}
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
   if(!sent){await sendCode();return;}
   if(!/^[0-9]{6}$/.test(rCode.value.trim())){setStatus("Enter the 6-digit code from your email.",true);return;}
   if(rPass.value.length<8){setStatus("New password must be at least 8 characters.",true);return;}
   rSubmit.disabled=true;setStatus("Updating password…");
   try{
    var d=await post("/api/auth/reset-verify",{email:rEmail.value.trim(),code:rCode.value.trim(),password:rPass.value});
    setStatus(d.message||"Password updated. Sign in with your new password.");
    rForm.reset();sent=false;rTimer.stop();rStep2.hidden=true;rTimerWrap.hidden=true;rEmail.readOnly=false;
    rSubmit.textContent="Send code";
    setTimeout(closeReset,1600);
   }catch(err){setStatus(err.message,true);}
   finally{rSubmit.disabled=false;}
  });
 }
})();
