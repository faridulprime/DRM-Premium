/* Languages panel: chips + audio formats. Loaded after desktop-upload-automation.js. */
"use strict";
/* languages */
function renderLangs(){
  $("langChips").innerHTML=LANGS.map(l=>'<button type="button" class="langchip'+(state.langs.includes(l)?" on":"")+'" data-lang="'+l+'">'+l+"</button>").join("");
  $("langChips").querySelectorAll(".langchip").forEach(b=>b.addEventListener("click",()=>{
    const l=b.dataset.lang;
    if(state.langs.includes(l)){state.langs=state.langs.filter(x=>x!==l);state.manualLangOff=state.manualLangOff||{};state.manualLangOff[l]=true;}
    else{state.langs.push(l);if(state.manualLangOff)delete state.manualLangOff[l];}
    if(!state.fmts[l])state.fmts[l]="ORG";
    renderLangs();render();
  }));
  $("fmtRows").innerHTML=state.langs.map(l=>'<div class="fmtrow"><span class="fl">'+l+"</span>"+FMTS.map(f=>'<button type="button" class="fmtbtn'+((state.fmts[l]||"ORG")===f?" on":"")+'" data-lang="'+l+'" data-fmt="'+f+'">'+f+"</button>").join("")+"</div>").join("");
  $("fmtRows").querySelectorAll(".fmtbtn").forEach(b=>b.addEventListener("click",()=>{state.fmts[b.dataset.lang]=b.dataset.fmt;state.manualFmt=state.manualFmt||{};state.manualFmt[b.dataset.lang]=true;renderLangs();render();}));
}
$("langBtn").addEventListener("click",()=>$("langPanel").classList.toggle("open"));
renderLangs();

