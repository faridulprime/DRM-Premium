/* Signup page (2026-12-02): Code With Patel sliding card inside a content-detail-style
   dialog, wired to the site's real auth API (same endpoints as the header register dialog). */
const $=s=>document.querySelector(s);
const dialog=$("#signupDialog"),container=$("#suContainer");
let dialogClosing=false;
const suMobile=()=>window.matchMedia("(max-width:760px)").matches; /* keyboard only on field tap: no autofocus on mobile */
function consumeSignupHandoff(){
 const key="drm.signup.handoff.v1";let raw="";
 try{raw=sessionStorage.getItem(key)||"";sessionStorage.removeItem(key);}catch{return null;}
 if(!raw)return null;
 try{
  const value=JSON.parse(raw),email=String(value.email||"").trim(),password=value.password,age=Date.now()-Number(value.createdAt);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof password!=="string"||!password||password.length>200||!Number.isFinite(age)||age<0||age>120000)return null;
  return {email,password};
 }catch{return null;}
}
const signupHandoff=consumeSignupHandoff();

/* 7A Return-To: guest Follow/Message on a public profile arrives as
   /signup?returnTo=/<username>&intent=follow|message. Only a plain
   profile path is honoured (no open redirect); after signup/login the
   user goes back to that profile, intent carried for the Message
   pulse. Anything else falls back to the homepage as before. */
const suReturn=(()=>{
 const params=new URLSearchParams(location.search);
 const returnTo=params.get("returnTo")||"",intent=params.get("intent")||"";
 if(!/^\/[A-Za-z0-9_]{3,30}$/.test(returnTo))return null;
 return returnTo+(intent==="follow"||intent==="message"?"?intent="+intent:"");
})();

/* ================= SECTION: Dialog open / close ================= */
/* 3A: inactive form/panel is inert — Tab only reaches what is
   visible. On mobile the right toggle panel (Telegram strip) is the
   one always shown, so it never goes inert there. */
function syncInert(){
 const signup=container.classList.contains("su-active"),mobile=window.matchMedia("(max-width:760px)").matches;
 const signIn=container.querySelector(".su-sign-in"),signUp=container.querySelector(".su-sign-up"),
  left=container.querySelector(".su-toggle-left"),right=container.querySelector(".su-toggle-right");
 if(signIn)signIn.inert=signup;
 if(signUp)signUp.inert=!signup;
 if(left)left.inert=mobile?true:!signup;
 if(right)right.inert=mobile?false:signup;
}
window.addEventListener("resize",syncInert);
function setMode(mode){maskAllPasswords();container.classList.toggle("su-active",mode==="signup");syncInert();}
window.DRMOpenAuthPanel=function(mode){openSignup(mode);};
function openSignup(mode){
 if(!dialog)return;
 maskAllPasswords();
 setMode(mode||"signup");syncInert();
 if(dialog.open)return;
 dialog.showModal();
 /* No autofocus on entry (2026-12-14): focusing an input opens the phone
    keyboard. Focus the dialog itself instead (no keyboard, no × focus ring);
    fields get focus only when the user taps them. */
 dialog.focus({preventScroll:true});
 if(dialog.animate){
  dialog.animate(
   [{opacity:0,transform:"translateY(22px) scale(.965)"},{opacity:1,transform:"translateY(0) scale(1)"}],
   {duration:700,easing:"cubic-bezier(.16,1,.3,1)",fill:"both"}
  );
 }
}
function openSignupWithHandoff(handoff){
 if(!handoff){openSignup("signup");return;}
 const email=$("#suRegEmail"),password=$("#suRegPassword"),repeat=$("#suRegPasswordRepeat"),username=$("#suRegUsername");
 if(!email||!password||!repeat||!username){handoff.password="";openSignup("signup");return;}
 email.value=handoff.email;password.value=handoff.password;repeat.value=handoff.password;handoff.password="";
 openSignup("signup");
}
function closeSignup(){
 maskAllPasswords();
 if(!dialog?.open||dialogClosing)return;
 dialogClosing=true;
 let finished=false;
 const finish=()=>{if(finished)return;finished=true;if(dialog.open)dialog.close();dialogClosing=false;document.dispatchEvent(new CustomEvent("drm-auth-panel:closed"));};
 if(!dialog.animate){finish();return;}
 const animation=dialog.animate(
  [{opacity:1,transform:"translateY(0) scale(1)"},{opacity:0,transform:"translateY(14px) scale(.975)"}],
  {duration:350,easing:"cubic-bezier(.4,0,1,1)",fill:"forwards"}
 );
 animation.onfinish=finish;
 animation.oncancel=finish;
 /* Safety net: if the animation never reports finish/cancel (throttled or
    interrupted on mobile), still close instead of sticking dialogClosing. */
 setTimeout(finish,500);
}
/* Popup scroll rule (same as the movie dialogs): wheel inside scrolls only the popup;
   wheel over the backdrop scrolls the page behind. */
function bindDialogScroll(d){
 if(!d||d._scrollBound)return;d._scrollBound=true;
 d.addEventListener("wheel",e=>{
  const dy=e.deltaMode===1?e.deltaY*16:e.deltaMode===2?e.deltaY*d.clientHeight:e.deltaY;
  if(e.target===d){e.preventDefault();window.scrollBy(0,dy);return;}
  const atTop=d.scrollTop<=0;
  const atBottom=d.scrollTop+d.clientHeight>=d.scrollHeight-1;
  if((dy<0&&atTop)||(dy>0&&atBottom))e.preventDefault();
 },{passive:false});
}
bindDialogScroll(dialog);
$("#suClose")?.addEventListener("click",closeSignup);
$("#suClose")?.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();closeSignup();}});
dialog?.addEventListener("cancel",e=>{e.preventDefault();closeSignup();});
dialog?.addEventListener("close",maskAllPasswords);
dialog?.addEventListener("click",e=>{if(e.target===dialog)closeSignup();});

/* Footnote "here" is a plain span (2026-12-02): the <a> link's hover style never
   took effect, and the <button> version still faded to pale/white on hover even
   with ALL hover styling removed — so the fade is tied to the interactive
   elements themselves, not to any rule. A span has no native hover behaviour.
   Delegated on the footnote so the handlers survive the innerHTML rewrite below. */
const suFootnote=document.querySelector("#suRegFootnote");
if(suFootnote){
 suFootnote.addEventListener("click",e=>{
  if(e.target?.closest?.(".su-footnote-link"))window.open("https://t.me/TF_Faridul","_blank","noopener");
 });
 suFootnote.addEventListener("keydown",e=>{
  if((e.key==="Enter"||e.key===" ")&&e.target?.closest?.(".su-footnote-link")){e.preventDefault();window.open("https://t.me/TF_Faridul","_blank","noopener");}
 });
}

/* Sliding toggle */
$("#suRegisterBtn")?.addEventListener("click",()=>setMode("signup"));
$("#suLoginBtn")?.addEventListener("click",()=>setMode("signin"));
document.querySelectorAll("[data-su-switch]").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.suSwitch)));
$("#openSignupDialog")?.addEventListener("click",()=>openSignup("signup"));
$("#openSigninDialog")?.addEventListener("click",()=>openSignup("signin"));
$("#headerSigninButton")?.addEventListener("click",()=>openSignup("signin"));
$("#suContinue")?.addEventListener("click",()=>{window.location.assign(suReturn||"/");});

/* Header search -> homepage search */
$("#signupSearchForm")?.addEventListener("submit",e=>{
 e.preventDefault();
 const q=$("#signupSearch").value.trim();
 if(q)window.location.assign("/?q="+encodeURIComponent(q));
});

$("#signupSidebarBackdrop")?.addEventListener("click",()=>{
 document.body.classList.remove("sidebar-open");
 $("#signupSidebar")?.classList.remove("mobile-open");
 $("#signupSidebarBackdrop").hidden=true;
});

/* 4A: wrong field gets a red ring + aria-invalid; typing clears it. */
function markInvalid(input,on){
 if(!input)return;
 input.classList.toggle("su-invalid",!!on);
 if(on)input.setAttribute("aria-invalid","true");else input.removeAttribute("aria-invalid");
}
document.querySelectorAll("#signupDialog input,#suResetDialog input").forEach(input=>{
 input.addEventListener("input",()=>markInvalid(input,false));
});

/* ---- Sign Up: two steps in one window (2026-12-02, design 3) ----
   Step 1: the single button reads "SIGN UP" and sends the verification code.
   Step 2: the same button reads "VERIFY" and verifies the code, then goes home. */
let suRegStep="signup"; // "signup" | "verify"
const suOtpInputs=Array.from(document.querySelectorAll(".su-otp-digit")),suOtpStage=$("#suOtpStage"),suOtpOrbit=$("#suOtpOrbit");
const suOtpReduceMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const SU_OTP_ORBIT_DURATION=suOtpReduceMotion?420:1750,SU_OTP_MIN_LOADING_MS=suOtpReduceMotion?160:420,SU_OTP_SUCCESS_DURATION=suOtpReduceMotion?420:1350;
let suOtpVerifying=false,suOtpErrorTimer=0,suOtpProgressFrame=0;
/* 9A OTP Frosted Timer Pill drivers (shared/utils.js otpTimer). */
const suRegTimer=window.DRMUtils.otpTimer($("#suRegTimer"));
function setOtpState(state){if(suOtpStage)suOtpStage.dataset.state=state;}
function stopOtpProgress(){if(suOtpProgressFrame){cancelAnimationFrame(suOtpProgressFrame);suOtpProgressFrame=0;}}
function resetOtpEffects(){
 clearTimeout(suOtpErrorTimer);suOtpErrorTimer=0;stopOtpProgress();
 suOtpStage?.classList.remove("is-shaking");container.classList.remove("su-otp-success-tint");
 $("#suOtpConfetti")?.replaceChildren();const percent=$("#suOtpPercent");if(percent)percent.textContent="0";
 suOtpOrbit?.querySelectorAll(".su-otp-orbit-node").forEach(node=>{node.classList.remove("is-flying");node.textContent="";node.style.removeProperty("--dx");node.style.removeProperty("--dy");});
}
function clearOtpError(){
 if(suOtpStage?.dataset.state!=="error")return;
 resetOtpEffects();setOtpState("idle");suOtpInputs.forEach(field=>field.classList.remove("is-error"));
 const status=$("#suRegStatus");status?.classList.remove("su-error");if(status)status.textContent="";
}
function syncOtpCode(){
 const code=$("#suRegCode");
 if(code)code.value=suOtpInputs.map(input=>input.value).join("");
 suOtpInputs.forEach(input=>input.classList.toggle("is-filled",!!input.value));
 return code?.value||"";
}
function populateOtp(start,raw){
 clearOtpError();
 const digits=String(raw||"").replace(/\D/g,"").slice(0,suOtpInputs.length-start);
 for(let i=start;i<suOtpInputs.length;i++)suOtpInputs[i].value="";
 for(let i=0;i<digits.length;i++)suOtpInputs[start+i].value=digits[i];
 const next=Math.min(start+digits.length,suOtpInputs.length-1);
 syncOtpCode();
 if(digits.length)suOtpInputs[next]?.focus();
 if(suRegStep==="verify"&&syncOtpCode().length===6&&!suOtpVerifying)verifyRegCode();
}
suOtpInputs.forEach((input,index)=>{
 input.addEventListener("input",()=>{
  if(suOtpVerifying)return;
  const raw=input.value.replace(/\D/g,"");
  if(raw.length>1){input.value="";populateOtp(index,raw);return;}
  input.value=raw.slice(0,1);
  clearOtpError();
  const code=syncOtpCode();
  if(input.value&&index<suOtpInputs.length-1)suOtpInputs[index+1].focus();
  if(suRegStep==="verify"&&code.length===6&&!suOtpVerifying)verifyRegCode();
 });
 input.addEventListener("keydown",event=>{
  if(event.key==="ArrowLeft"&&index>0){event.preventDefault();suOtpInputs[index-1].focus();}
  if(event.key==="ArrowRight"&&index<suOtpInputs.length-1){event.preventDefault();suOtpInputs[index+1].focus();}
  if(event.key==="Backspace"&&!input.value&&index>0){event.preventDefault();suOtpInputs[index-1].focus();}
 });
 input.addEventListener("paste",event=>{
  const pasted=event.clipboardData?.getData("text")||"";
  if(!/\d/.test(pasted))return;
  event.preventDefault();populateOtp(index,pasted);
 });
});
if(suOtpOrbit){
 suOtpOrbit.replaceChildren(...Array.from({length:6},()=>{
  const node=document.createElement("span");node.className="su-otp-orbit-node";return node;
 }));
}
function startOtpOrbit(code){
 resetOtpEffects();
 const nodes=Array.from(suOtpOrbit?.querySelectorAll(".su-otp-orbit-node")||[]),radius=Math.min(54,Math.max(38,(suOtpStage?.clientHeight||72)/2+2));
 nodes.forEach((node,index)=>{
  const angle=(index/nodes.length)*Math.PI*2-Math.PI/2;
  node.textContent=code[index]||"";node.style.setProperty("--dx",`${Math.cos(angle)*radius}px`);node.style.setProperty("--dy",`${Math.sin(angle)*radius}px`);node.style.animationDelay=`${index*30}ms`;
 });
 if(suOtpReduceMotion){setOtpState("loading");return;}
 setOtpState("orbit");void suOtpOrbit.offsetWidth;nodes.forEach(node=>node.classList.add("is-flying"));
}
function startOtpProgress(){
 const output=$("#suOtpPercent"),started=performance.now();
 const update=now=>{
  const progress=Math.min(1,(now-started)/2200),eased=1-Math.pow(1-progress,2.2);
  if(output)output.textContent=String(Math.min(95,Math.round(eased*100)));
  if(progress<1)suOtpProgressFrame=requestAnimationFrame(update);else suOtpProgressFrame=0;
 };
 suOtpProgressFrame=requestAnimationFrame(update);
}
function spawnOtpConfetti(){
 if(suOtpReduceMotion)return;
 const layer=$("#suOtpConfetti");if(!layer)return;layer.replaceChildren();
 const colors=["#e50914","#fff","#d1d5db","#9ca3af","#7f1d1d"],count=20;
 for(let i=0;i<count;i++){
  const angle=(i/count)*Math.PI*2+(Math.random()-.5)*.22,distance=54+Math.random()*38,cx=Math.cos(angle)*distance,cy=Math.sin(angle)*distance;
  const piece=document.createElement("span");piece.className="su-otp-confetti-piece";piece.style.background=colors[i%colors.length];piece.style.setProperty("--cx",`${cx}px`);piece.style.setProperty("--cy",`${cy}px`);piece.style.setProperty("--cx20",`${cx*.3}px`);piece.style.setProperty("--cy20",`${cy*.3}px`);piece.style.animationDelay=`${.08+Math.random()*.12}s`;
  const size=5+Math.random()*6;piece.style.width=`${size}px`;piece.style.height=`${size}px`;if(i%4===0)piece.style.borderRadius="2px";else if(i%4===1)piece.style.borderRadius="50% 0 50% 0";
  layer.appendChild(piece);
 }
}
async function requestRegCode(){
 const button=$("#suRegSendCode"),status=$("#suRegStatus"),
  email=$("#suRegEmail").value.trim(),username=$("#suRegUsername").value.trim(),password=$("#suRegPassword").value,repeatPassword=$("#suRegPasswordRepeat").value;
 resetOtpEffects();setOtpState("idle");suOtpInputs.forEach(input=>input.classList.remove("is-error"));
 status.classList.remove("su-error");status.textContent="";$("#suRegDeliveryHint").hidden=true;
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){markInvalid($("#suRegEmail"),true);status.textContent="Enter a valid email address.";status.classList.add("su-error");return;}
 if(!/^[A-Za-z0-9_]{3,30}$/.test(username)){markInvalid($("#suRegUsername"),true);status.textContent="Username must be 3–30 characters; use only English letters, numbers and underscores.";status.classList.add("su-error");return;}
 if(password.length<8||password.length>200){markInvalid($("#suRegPassword"),true);status.textContent="Password must be at least 8 and at most 200 characters.";status.classList.add("su-error");return;}
 if(password!==repeatPassword){markInvalid($("#suRegPassword"),true);markInvalid($("#suRegPasswordRepeat"),true);status.textContent="Passwords do not match.";status.classList.add("su-error");return;}
 button.disabled=true;button.textContent="Sending…";suRegTimer.setLocked(true);
 try{
  let data,ownerSetup=false;
  const authState=await fetch("/api/auth/status",{credentials:"same-origin",cache:"no-store"}).then(r=>r.json()).catch(()=>null);
  if(authState?.configured===false){
   const ownerRes=await fetch("/api/auth/owner-otp",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({email})});
   const ownerData=await ownerRes.json().catch(()=>({}));
   if(ownerRes.ok){ownerSetup=true;data=ownerData;}
  }
  if(!ownerSetup){
   const res=await fetch("/api/auth/register-otp",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({email,username,password})});
   data=await res.json().catch(()=>({}));
   if(!res.ok)throw new Error(data.error||"Could not send the verification code.");
  }
  $("#suRegisterForm").dataset.ownerSetup=ownerSetup?"true":"false";
  $("#suRegFootnote").innerHTML=ownerSetup?"After verification, the Owner account will be created as the first account in this environment.":"for <span class=\"su-footnote-link\" role=\"link\" tabindex=\"0\"><b>Admin Role</b></span> please contact our developer.";
  document.querySelectorAll(".su-sign-up .su-field").forEach(f=>f.inert=true);$("#suRegOtpGroup").hidden=false;$("#suOtpIntro").hidden=false;$("#suOtpEmail").textContent=email;container.classList.add("su-otp-mode");
  suOtpInputs.forEach(input=>{input.value="";input.classList.remove("is-filled","is-error");});
  syncOtpCode();setOtpState("idle");
  suRegStep="verify";suRegTimer.start();
  status.textContent=data.message||(ownerSetup?"The Owner verification code has been sent by email.":"A verification code has been sent by email.");
  $("#suRegDeliveryHint").hidden=false;if(!suMobile())suOtpInputs[0]?.focus();
 }catch(error){
  $("#suRegDeliveryHint").hidden=true;status.textContent=error.message;status.classList.add("su-error");
 }finally{button.disabled=false;suRegTimer.setLocked(false);button.textContent=suRegStep==="verify"?"VERIFY":"SIGN UP";}
}
async function verifyRegCode(){
 const button=$("#suRegSendCode"),status=$("#suRegStatus"),
  email=$("#suRegEmail").value.trim(),username=$("#suRegUsername").value.trim(),password=$("#suRegPassword").value,repeatPassword=$("#suRegPasswordRepeat").value,code=$("#suRegCode").value.trim();
 if(suOtpVerifying)return;
 status.classList.remove("su-error");status.textContent="";
 if(!/^\d{6}$/.test(code)){status.textContent="Enter the 6-digit code from your email.";status.classList.add("su-error");return;}
 if(password!==repeatPassword){status.textContent="Passwords do not match.";status.classList.add("su-error");return;}
 suOtpVerifying=true;suRegTimer.setLocked(true);button.disabled=true;button.textContent="Verifying…";
 const ownerSetup=$("#suRegisterForm").dataset.ownerSetup==="true",endpoint=ownerSetup?"/api/auth/setup":"/api/auth/register-verify";
 startOtpOrbit(code);
 const verificationPromise=(async()=>{
  const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({email,username,password,code})}),data=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(data.error||"Could not create the account.");
  const me=await fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json());
  if(!me.authenticated)throw new Error("Account created, but the login session did not start. Please log in.");
  return data;
 })().then(data=>({data}),error=>({error}));
 try{
  await new Promise(resolve=>setTimeout(resolve,SU_OTP_ORBIT_DURATION));
  setOtpState("loading");const loadingStartedAt=performance.now();startOtpProgress();
  const result=await verificationPromise,loadingRemaining=Math.max(0,SU_OTP_MIN_LOADING_MS-(performance.now()-loadingStartedAt));
  if(loadingRemaining)await new Promise(resolve=>setTimeout(resolve,loadingRemaining));
  stopOtpProgress();if(result.error)throw result.error;
  const percent=$("#suOtpPercent");if(percent)percent.textContent="100";
  setOtpState("success");container.classList.add("su-otp-success-tint");spawnOtpConfetti();status.textContent=suReturn?"Email verified. Taking you back…":"Email verified. Taking you to the homepage…";
  await new Promise(resolve=>setTimeout(resolve,SU_OTP_SUCCESS_DURATION));
  /* A verified code takes the user straight to the homepage (2026-12-02),
     or back to the profile they came from (7A return-to). */
  window.location.assign(suReturn||"/");
 }catch(error){
  stopOtpProgress();setOtpState("error");suOtpStage?.classList.add("is-shaking");suOtpInputs.forEach(input=>input.classList.add("is-error"));status.textContent=error.message;status.classList.add("su-error");
  /* 6A: digits stay — red shake + message only; editing a digit
     clears the error state (clearOtpError on input). */
 }finally{suOtpVerifying=false;suRegTimer.setLocked(false);button.disabled=false;button.textContent="VERIFY";}
}

function suRegAction(){ if(suRegStep==="verify")verifyRegCode(); else requestRegCode(); }
function editRegistrationDetails(){
 if(suOtpVerifying||$("#suRegSendCode")?.disabled)return;
 resetOtpEffects();setOtpState("idle");suOtpInputs.forEach(input=>input.classList.remove("is-error"));
 suRegStep="signup";suRegTimer.stop();container.classList.remove("su-otp-mode");document.querySelectorAll(".su-sign-up .su-field").forEach(f=>f.inert=false);$("#suOtpIntro").hidden=true;$("#suRegOtpGroup").hidden=true;
 $("#suRegDeliveryHint").hidden=true;$("#suRegStatus").classList.remove("su-error");$("#suRegStatus").textContent="";
 $("#suRegFootnote").innerHTML="for <span class=\"su-footnote-link\" role=\"link\" tabindex=\"0\"><b>Admin Role</b></span> please contact our developer.";
 delete $("#suRegisterForm").dataset.ownerSetup;
 suOtpInputs.forEach(input=>{input.value="";input.classList.remove("is-filled","is-error");});syncOtpCode();setOtpState("idle");
 $("#suRegSendCode").textContent="SIGN UP";if(!suMobile())$("#suRegEmail").focus();
}
/* ---- Sign In (6A: Email/Username identifier, same as header login) ---- */
async function submitLogin(e){
 e.preventDefault();
 const form=e.currentTarget,button=$("#suLoginButton"),status=$("#suLoginStatus"),
  identifier=$("#suLoginIdentifier").value.trim(),password=$("#suLoginPassword").value;
 status.classList.remove("su-error");status.textContent="";
 if(!identifier||!password){markInvalid($("#suLoginIdentifier"),!identifier);markInvalid($("#suLoginPassword"),!password);status.textContent="Enter your email/username and password.";status.classList.add("su-error");return;}
 button.disabled=true;button.textContent="...";
 try{
  const res=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({identifier,password})});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(data.error||"Could not log in.");
  const me=await fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json());
  if(!me.authenticated)throw new Error("Login session was not created. Please try again.");
  form.reset();
  /* Successful login goes straight to the homepage (2026-12-02), or
     back to the profile they came from (7A return-to). */
  window.location.assign(suReturn||"/");
 }catch(err){status.textContent=err.message;status.classList.add("su-error");}
 finally{button.disabled=false;button.textContent="Sign In";}
}

/* ---- Forgot password (6A): reset modal, prefilled with the sign-in
   identifier when it is an email. Same endpoints/flow as the header
   reset modal email -> 6-digit code -> new password.
   Server response is generic whether the email exists or not. ---- */
const suResetDialog=$("#suResetDialog");
const suResetTimer=window.DRMUtils.otpTimer($("#suResetTimer"));
let suResetSent=false,suResetDone=false;
function suResetStatus(message,error){
 const status=$("#suResetStatus");
 if(status){status.textContent=message||"";status.classList.toggle("su-error",!!error);}
}
function openSuReset(){
 if(!suResetDialog)return;
 maskAllPasswords();
 const identifier=$("#suLoginIdentifier")?.value.trim()||"",email=$("#suResetEmail");
 suResetSent=false;suResetDone=false;suResetTimer.stop();
 $("#suResetStep2").hidden=true;$("#suResetTimer").hidden=true;
 email.readOnly=false;
 email.value=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)?identifier:"";
 $("#suResetCode").value="";$("#suResetPassword").value="";
 $("#suResetSub").textContent="A 6-digit code will be sent to this address:";
 $("#suResetSubmit").textContent="Send code";
 suResetStatus("");
 if(!suResetDialog.open)suResetDialog.showModal();
 if(!suMobile())(email.value?$("#suResetSubmit"):email).focus({preventScroll:true});
}
function closeSuReset(){maskAllPasswords();suResetTimer.stop();if(suResetDialog?.open)suResetDialog.close();$("#suForgotPassword")?.focus({preventScroll:true});}
async function suResetPost(path,body){
 const res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(body)});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw new Error(data.error||"Something went wrong. Try again.");
 return data;
}
async function suResetSendCode(){
 const email=$("#suResetEmail").value.trim(),submit=$("#suResetSubmit");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){markInvalid($("#suResetEmail"),true);suResetStatus("Enter a valid email address.",true);return false;}
 submit.disabled=true;suResetTimer.setLocked(true);suResetStatus("Sending code…");
 try{
  const data=await suResetPost("/api/auth/reset-otp",{email});
  suResetSent=true;$("#suResetStep2").hidden=false;$("#suResetTimer").hidden=false;suResetTimer.start();
  $("#suResetEmail").readOnly=true;submit.textContent="Set new password";
  $("#suResetSub").textContent="Enter the 6-digit code from your email and choose a new password.";
  suResetStatus(data.message||"Code sent. Check your email.");
  if(!suMobile())$("#suResetCode").focus();return true;
 }catch(err){suResetStatus(err.message,true);return false;}
 finally{submit.disabled=false;suResetTimer.setLocked(false);}
}
$("#suForgotPassword")?.addEventListener("click",openSuReset);
$("#suResetClose")?.addEventListener("click",closeSuReset);
suResetDialog?.addEventListener("click",e=>{if(e.target===suResetDialog)closeSuReset();});
$("#suResetResend")?.addEventListener("click",suResetSendCode);
$("#suResetForm")?.addEventListener("submit",async e=>{
 e.preventDefault();
 if(suResetDone){closeSuReset();return;}
 if(!suResetSent){await suResetSendCode();return;}
 const email=$("#suResetEmail").value.trim(),code=$("#suResetCode").value.trim(),password=$("#suResetPassword").value,submit=$("#suResetSubmit");
 if(!/^\d{6}$/.test(code)){markInvalid($("#suResetCode"),true);suResetStatus("Enter the 6-digit code from your email.",true);return;}
 if(password.length<8||password.length>200){markInvalid($("#suResetPassword"),true);suResetStatus("New password must be at least 8 characters.",true);return;}
 submit.disabled=true;suResetStatus("Updating password…");
 try{
  const data=await suResetPost("/api/auth/reset-verify",{email,code,password});
  suResetStatus(data.message||"Password updated. Sign in with your new password.");
  const identifier=$("#suLoginIdentifier");
  if(identifier)identifier.value=email;
  $("#suLoginPassword").value="";
  /* 7A: no auto-close — Done button, message stays readable. */
  suResetDone=true;submit.textContent="Done";if(!suMobile())submit.focus({preventScroll:true});
 }catch(err){suResetStatus(err.message,true);}
 finally{submit.disabled=false;}
});
function showSuccess(title,text){
 $("#suSuccessTitle").textContent=title;
 $("#suSuccessText").textContent=text;
 $("#suSuccess").hidden=false;
}
$("#suRegSendCode")?.addEventListener("click",suRegAction);
$("#suRegResend")?.addEventListener("click",()=>{ if(!suOtpVerifying)requestRegCode(); });
$("#suOtpEdit")?.addEventListener("click",editRegistrationDetails);
$("#suRegisterForm")?.addEventListener("submit",e=>{e.preventDefault();suRegAction();});
$("#suLoginForm")?.addEventListener("submit",submitLogin);

/* ---- Session restore: only the /signup page auto-opens the panel
   and shows the signed-in note. On other header pages the panel
   stays closed until the guest flip button opens it. ---- */
if(document.body.classList.contains("signup-page"))(async()=>{
 try{
  const access=await fetch("/api/auth/access-state",{credentials:"same-origin",cache:"no-store"}).then(r=>r.json()).catch(()=>null);
  if(access?.restricted){if(signupHandoff)signupHandoff.password="";location.replace("/");return;}
  const me=await fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json()).catch(()=>({authenticated:false}));
  if(me.authenticated){
   /* 7A: already signed in with a return-to — go straight back. */
   if(suReturn){if(signupHandoff)signupHandoff.password="";location.replace(suReturn);return;}
   const _sn=$("#suSignedInName");if(_sn)_sn.textContent=me.user?.username?"@"+me.user.username:me.user?.email||"";
   if($("#suSignedIn"))$("#suSignedIn").hidden=false;if($("#suIntro"))$("#suIntro").hidden=true;if($("#headerSigninButton"))$("#headerSigninButton").hidden=true;
   if(signupHandoff)signupHandoff.password="";
   return;
  }
  openSignupWithHandoff(signupHandoff);
 }catch{openSignupWithHandoff(signupHandoff);}
})();

/* 9 custom: normal eye on every password field, manual show/hide only —
   no auto-mask. Reopening any panel starts masked: maskAllPasswords()
   runs on dialog open/close and on sign-in/sign-up mode switch. */
function setSuPasswordVisible(btn,show){
 const input=document.querySelector("#"+btn.dataset.target);
 if(!input)return;
 input.type=show?"text":"password";
 btn.querySelectorAll(".su-eye-open").forEach(p=>p.hidden=!show);
 btn.querySelectorAll(".su-eye-off").forEach(p=>p.hidden=show);
 btn.setAttribute("aria-label",show?"Hide password":"Show password");
 btn.setAttribute("aria-pressed",show?"true":"false");
}
function maskAllPasswords(){
 document.querySelectorAll(".su-password-toggle").forEach(function(btn){setSuPasswordVisible(btn,false);});
}
document.querySelectorAll(".su-password-toggle").forEach(function(btn){
 btn.addEventListener("click",function(){
  const input=document.querySelector("#"+btn.dataset.target);
  if(input)setSuPasswordVisible(btn,input.type==="password");
 });
});

/* 2A Caps pill on every password field (signup, sign-in, reset):
   real modifier state, pill inside the field before the eye. */
document.querySelectorAll(".su-password-wrap,.su-reset-passwrap").forEach(wrap=>{
 const input=wrap.querySelector("input"),pill=wrap.querySelector(".su-caps-pill");
 if(!input||!pill)return;
 const setCaps=on=>{pill.classList.toggle("on",!!on);pill.setAttribute("aria-hidden",on?"false":"true");wrap.classList.toggle("caps-on",!!on);};
 ["keydown","keyup","click"].forEach(ev=>input.addEventListener(ev,e=>{if(e.getModifierState)setCaps(e.getModifierState("CapsLock"));}));
 input.addEventListener("blur",()=>setCaps(false));
});
/* 5A: mobile keyboard open -> Telegram strip moves away (CSS
   .su-kb-open), form takes the full height. Only when the viewport
   REALLY shrinks (keyboard up): a plain field tap must not hide the
   strip or move the switch line. Baseline = tallest viewport seen
   with no input focused; keyboard = focused + height < 85% of it
   (covers both visualViewport-only and layout-resize keyboards). */
if(dialog&&container){
 const setKb=on=>container.classList.toggle("su-kb-open",!!on&&window.matchMedia("(max-width:760px)").matches);
 const viewH=()=>window.visualViewport?visualViewport.height:window.innerHeight;
 let baseH=viewH();
 const checkKb=()=>{
  const a=document.activeElement;
  if(!dialog.contains(a)||!a.matches||!a.matches("input")){baseH=Math.max(baseH,viewH());setKb(false);return;}
  setKb(viewH()<baseH*0.85);
 };
 dialog.addEventListener("focusin",checkKb);
 dialog.addEventListener("focusout",()=>setTimeout(checkKb,0));
 if(window.visualViewport)visualViewport.addEventListener("resize",checkKb);
 window.addEventListener("resize",checkKb);
}
syncInert();
