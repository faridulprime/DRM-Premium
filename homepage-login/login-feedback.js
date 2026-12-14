/* Homepage Login feedback — design 10 Icon Minimal behaviour:
   checking (spinner + "…"), failure (white pill, red close icon +
   "Wrong", button first shrinks to a circle with only the icon,
   then opens to reveal the word, with a shake) and success (white
   pill, green check + "Done") all show INSIDE the Login/Join
   button, then it restores. One generic word for every failure:
   never reveals email-vs-password. */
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
 icon.innerHTML='<path class="hlogin-icon-close" d="M5 5l14 14M19 5L5 19"/><path class="hlogin-icon-check" d="M4 12.5l5 5L20 6.5" hidden/>';
 button.insertBefore(icon,label);
 var idle=button.dataset.idleLabel||"Login/Join";
 var idleAria=button.getAttribute("aria-label")||idle;
 var holdTimer=null,collapseTimer=null,shakeTimer=null;
 function clearTimers(){
  clearTimeout(holdTimer);clearTimeout(collapseTimer);clearTimeout(shakeTimer);
  holdTimer=collapseTimer=shakeTimer=null;
 }
 function show(state,text,aria,hold){
  clearTimers();
  button.classList.remove("is-checking","is-error","is-success","is-collapsed","is-shaking");
  if(state)button.classList.add("is-"+state);
  icon.querySelector(".hlogin-icon-close").hidden=state!=="error";
  icon.querySelector(".hlogin-icon-check").hidden=state!=="success";
  label.textContent=text;
  button.setAttribute("aria-label",aria);
  if(status)status.textContent=state?aria:"";
  if(hold)holdTimer=setTimeout(function(){window.DRMLoginFeedback.reset();},hold);
 }
 window.DRMLoginFeedback={
  checking:function(){button.disabled=true;show("checking","…","Checking",0);},
  error:function(){
   button.disabled=false;
   show("error","Wrong","Wrong",2900);
   /* Design 10: shrink to the icon-only circle first, then open. */
   button.classList.add("is-collapsed");
   collapseTimer=setTimeout(function(){button.classList.remove("is-collapsed");},520);
   void button.offsetWidth;button.classList.add("is-shaking");
   shakeTimer=setTimeout(function(){button.classList.remove("is-shaking");},500);
  },
  success:function(){button.disabled=true;show("success","Done","Done",3200);},
  reset:function(){button.disabled=false;show(null,idle,idleAria,0);}
 };
 form.querySelectorAll("input").forEach(function(input){
  input.addEventListener("input",function(){
   if(button.classList.contains("is-error"))window.DRMLoginFeedback.reset();
  });
 });
})();
