/* Homepage Login feedback — Micro Capsule behaviour: checking,
   error (close icon + shake) and success all show INSIDE the
   Login/Join button, then it restores. One generic error text for
   every failure: never reveals email-vs-password. */
(function(){
 var form=document.getElementById("headerLoginForm");if(!form)return;
 var button=document.getElementById("headerLoginButton");
 var status=document.getElementById("headerLoginStatus");
 if(!button)return;
 var label=button.querySelector(".hlogin-btn-label");
 if(!label){label=document.createElement("span");label.className="hlogin-btn-label";label.textContent=button.textContent.trim();button.textContent="";button.appendChild(label);}
 var icon=document.createElementNS("http://www.w3.org/2000/svg","svg");
 icon.setAttribute("class","hlogin-btn-icon");icon.setAttribute("viewBox","0 0 24 24");
 icon.setAttribute("aria-hidden","true");
 icon.innerHTML='<path class="hlogin-icon-close" d="M6 6l12 12M18 6L6 18"/><path class="hlogin-icon-check" d="M4.5 12.5 9.5 17.5 19.5 6.5" hidden/>';
 button.insertBefore(icon,label);
 var idle=button.dataset.idleLabel||"Login/Join",timer=null;
 function show(state,text,hold){
  clearTimeout(timer);
  button.classList.remove("is-checking","is-error","is-success");
  if(state)button.classList.add("is-"+state);
  icon.querySelector(".hlogin-icon-close").hidden=state!=="error";
  icon.querySelector(".hlogin-icon-check").hidden=state!=="success";
  label.textContent=text;
  if(status)status.textContent=state==="checking"?"":text;
  if(hold)timer=setTimeout(function(){show(null,idle,0);button.disabled=false;},hold);
 }
 window.DRMLoginFeedback={
  checking:function(){button.disabled=true;show("checking","Checking…",0);},
  error:function(text){
   button.disabled=false;show("error",text||"Wrong info",2200);
   form.classList.remove("is-shaking");void form.offsetWidth;form.classList.add("is-shaking");
   setTimeout(function(){form.classList.remove("is-shaking");},400);
  },
  success:function(){button.disabled=true;show("success","Welcome",1200);},
  reset:function(){button.disabled=false;show(null,idle,0);}
 };
 form.querySelectorAll("input").forEach(function(input){
  input.addEventListener("input",function(){
   if(button.classList.contains("is-error"))window.DRMLoginFeedback.reset();
  });
 });
})();
