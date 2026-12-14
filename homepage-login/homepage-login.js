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
 if(eye&&pass)eye.addEventListener("click",function(){
  var show=pass.type==="password";
  pass.type=show?"text":"password";
  eye.querySelectorAll(".hlogin-eye-open").forEach(function(p){p.hidden=show;});
  eye.querySelectorAll(".hlogin-eye-off").forEach(function(p){p.hidden=!show;});
  eye.setAttribute("aria-label",show?"Hide password":"Show password");
  eye.setAttribute("aria-pressed",show?"true":"false");
  pass.focus();
 });
})();
