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
window.DRMToast={show:show,dismiss:function(){dismiss(false);}};
})();
