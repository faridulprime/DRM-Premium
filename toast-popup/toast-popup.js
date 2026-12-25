/* Toast Popup — Design 08 Top Banner. The site's ONE toast.
   DRMToast.show({type,title,sub,action:{label,doneLabel,onClick},duration})
   DRMToast.show("text") / DRMToast.show("text","error"|"warning") */
(function(){
"use strict";
var ICONS={
 success:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path class="drm-toast-check" d="M4 12.5l5 5L20 6.5"/></svg>',
 error:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 warning:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v9"/><circle cx="12" cy="18.5" r="0.5" fill="currentColor"/></svg>'};
var CLOSE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
var live=null;
function dismiss(immediate){
 if(!live)return;var el=live.el;clearTimeout(live.timer);live=null;
 if(immediate){el.remove();return;}
 el.classList.add("out");setTimeout(function(){el.remove();},380);
}
function arm(ms){
 if(!live)return;clearTimeout(live.timer);live.remaining=ms;live.startedAt=Date.now();
 live.timer=setTimeout(function(){dismiss(false);},ms);
}
function show(opts,type){
 if(typeof opts==="string")opts={title:opts,type:type};
 opts=opts||{};
 var t=["success","error","warning"].indexOf(opts.type)>=0?opts.type:"success";
 dismiss(true);
 var el=document.createElement("div");
 el.className="drm-toast";el.setAttribute("data-type",t);
 el.setAttribute("role","status");el.setAttribute("aria-live","polite");
 var icon=document.createElement("span");icon.className="drm-toast-icon";icon.innerHTML=ICONS[t];
 var body=document.createElement("div");body.className="drm-toast-body";
 var title=document.createElement("div");title.className="drm-toast-title";title.textContent=opts.title||"";
 body.appendChild(title);
 if(opts.sub){var sub=document.createElement("div");sub.className="drm-toast-sub";sub.textContent=opts.sub;body.appendChild(sub);}
 el.appendChild(icon);el.appendChild(body);
 if(opts.action){
  var ab=document.createElement("button");ab.type="button";ab.className="drm-toast-action";
  ab.textContent=opts.action.label||"View";
  ab.addEventListener("click",function(){
   if(ab.classList.contains("done"))return;
   ab.classList.add("done");ab.textContent=opts.action.doneLabel||"Opened ✓";
   if(opts.action.onClick)opts.action.onClick();
   arm(1800);
  });
  el.appendChild(ab);
 }
 var cb=document.createElement("button");cb.type="button";cb.className="drm-toast-close";
 cb.setAttribute("aria-label","Close");cb.innerHTML=CLOSE;
 cb.addEventListener("click",function(){dismiss(false);});
 el.appendChild(cb);
 (document.getElementById("drmToastPopupMount")||document.body).appendChild(el);
 live={el:el,timer:null,remaining:opts.duration||4500,startedAt:Date.now()};
 arm(opts.duration||4500);
 el.addEventListener("mouseenter",function(){
  if(!live||live.el!==el)return;clearTimeout(live.timer);
  live.remaining=Math.max(600,live.remaining-(Date.now()-live.startedAt));
 });
 el.addEventListener("mouseleave",function(){
  if(!live||live.el!==el)return;arm(live.remaining);
 });
 return el;
}

/* Set-your-name toast, design 01: shown on every site entry until the
   user saves a name. onSave(name) must return a Promise. */
function showNamePrompt(serial,onSave){
 if(document.querySelector(".drm-name-toast"))return;
 var el=document.createElement("div");el.className="drm-name-toast";el.setAttribute("role","status");
 el.innerHTML='<span class="ticon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 20c1.2-3.6 4.2-5.4 8-5.4s6.8 1.8 8 5.4z" fill="currentColor"/></svg></span>'
  +'<div class="tbody"><div class="ttitle">Set your name</div>'
  +'<div class="tsub">Others see you as <b>DRM User '+(Number(serial)||1)+'</b>. Add your real name so people recognise you.</div>'
  +'<div class="trow"><button class="setbtn" type="button">Set name</button><button class="laterbtn" type="button">Later</button></div></div>'
  +'<button class="tclose" type="button" aria-label="Dismiss"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3z" transform="scale(.92) translate(1,1)"/></svg></button>';
 document.body.appendChild(el);
 function close(){el.remove();}
 el.querySelector(".tclose").addEventListener("click",close);
 el.querySelector(".laterbtn").addEventListener("click",close);
 el.querySelector(".setbtn").addEventListener("click",function(){
  var body=el.querySelector(".tbody");
  body.innerHTML='<div class="ttitle">Your name</div><div class="tsub">This name shows as the main title everywhere.</div>'
   +'<div class="trow"><input class="tinput" type="text" maxlength="100" placeholder="e.g. Faridul Prime" aria-label="Your name"><button class="setbtn savebtn" type="button">Save</button></div>';
  var input=body.querySelector(".tinput");input.focus();
  function save(){
   var val=input.value.trim();if(!val){input.focus();return;}
   var btn=body.querySelector(".savebtn");btn.disabled=true;btn.textContent="Saving…";
   Promise.resolve(onSave(val)).then(function(){
    body.innerHTML='<div class="savedmsg"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#00e676"/><path fill="#0b0c0d" d="m10.6 15.6-2.7-2.7 1.3-1.3 1.4 1.4 4.2-4.2 1.3 1.3z"/></svg>Name saved — hi, '+val.replace(/</g,"&lt;")+'!</div><div class="tsub">Settings saved. Your name is now the main title.</div>';
    setTimeout(close,2600);
   }).catch(function(){btn.disabled=false;btn.textContent="Save";});
  }
  body.querySelector(".savebtn").addEventListener("click",save);
  input.addEventListener("keydown",function(e){if(e.key==="Enter")save();});
 });
}
window.DRMToast={show:show,dismiss:function(){dismiss(false);},showNamePrompt:showNamePrompt};

})();
