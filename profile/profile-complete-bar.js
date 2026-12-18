/* Profile complete bar logic (moved 2026-12-18 from homepage/homepage.js).
   Homepage calls window.DRMProfileCompleteBar.show() after registration;
   the close button is wired here. */
(function(){
"use strict";
function show(){const bar=document.getElementById("profileCompleteBar"),backdrop=document.getElementById("profileBarBackdrop");if(!bar)return;if(backdrop)backdrop.hidden=false;bar.hidden=false;bar.classList.remove("is-hiding");requestAnimationFrame(()=>{backdrop?.classList.add("is-visible");bar.classList.add("is-visible");});}
function hide(){const bar=document.getElementById("profileCompleteBar"),backdrop=document.getElementById("profileBarBackdrop");if(!bar||bar.hidden)return;bar.classList.remove("is-visible");bar.classList.add("is-hiding");backdrop?.classList.remove("is-visible");setTimeout(()=>{bar.hidden=true;bar.classList.remove("is-hiding");if(backdrop)backdrop.hidden=true;},260);}
document.getElementById("profileBarClose")?.addEventListener("click",hide);
window.DRMProfileCompleteBar={show:show,hide:hide};
})();
