/* Shared drawer and dropdown animation controller
 * First migration: shared mobile universal-drawer controller.
 * Desktop drawer layout remains owned by each page's existing CSS.
 */
(function(){
 "use strict";
 const rootStyle=getComputedStyle(document.documentElement);
 const readMs=(name,fallback)=>{const value=rootStyle.getPropertyValue(name).trim();const parsed=parseFloat(value);return Number.isFinite(parsed)?(value.endsWith("s")&&!value.endsWith("ms")?parsed*1000:parsed):fallback;};
 const DURATION=readMs("--drm-motion-drawer-duration",700);
 const OPACITY_DURATION=readMs("--drm-motion-drawer-opacity-duration",520);
 const EASING=rootStyle.getPropertyValue("--drm-motion-drawer-easing").trim()||"cubic-bezier(.16,1,.3,1)";
 const REDUCED=window.matchMedia("(prefers-reduced-motion: reduce)");
 const jobs=new WeakMap();
 const dropdownJobs=new WeakMap();
 const instances=new Map();
 const DROPDOWN_DURATION=readMs("--drm-motion-dropdown-duration",DURATION);
 const DROPDOWN_EASING=rootStyle.getPropertyValue("--drm-motion-dropdown-easing").trim()||EASING;
 const DROPDOWN_CLOSE_EASING=DROPDOWN_EASING;
 function dropdown(options){
  const {panel,open,onFinish}=options||{};
  if(!panel)return Promise.resolve({cancelled:false,skipped:true});
  const isOpen=Boolean(open);
  const animatedProperties=["height","opacity","paddingTop","paddingBottom","marginTop","marginBottom","borderTopWidth","borderBottomWidth"];
  const clearTemporaryStyles=()=>{
   animatedProperties.forEach(property=>panel.style.removeProperty(property.replace(/[A-Z]/g,m=>"-"+m.toLowerCase())));
   panel.style.removeProperty("overflow");
   panel.style.removeProperty("will-change");
  };
  const readFrame=()=>{
   const computed=getComputedStyle(panel);
   return {
    height:panel.getBoundingClientRect().height,
    opacity:Number(computed.opacity),
    paddingTop:computed.paddingTop,
    paddingBottom:computed.paddingBottom,
    marginTop:computed.marginTop,
    marginBottom:computed.marginBottom,
    borderTopWidth:computed.borderTopWidth,
    borderBottomWidth:computed.borderBottomWidth
   };
  };
  const applyFrame=frame=>{
   panel.style.height=Math.max(0,frame.height)+"px";
   panel.style.opacity=String(Math.max(0,Math.min(1,frame.opacity)));
   panel.style.paddingTop=frame.paddingTop;
   panel.style.paddingBottom=frame.paddingBottom;
   panel.style.marginTop=frame.marginTop;
   panel.style.marginBottom=frame.marginBottom;
   panel.style.borderTopWidth=frame.borderTopWidth;
   panel.style.borderBottomWidth=frame.borderBottomWidth;
  };
  const keyframe=frame=>({
   height:Math.max(0,frame.height)+"px",
   opacity:Math.max(0,Math.min(1,frame.opacity)),
   paddingTop:frame.paddingTop,
   paddingBottom:frame.paddingBottom,
   marginTop:frame.marginTop,
   marginBottom:frame.marginBottom,
   borderTopWidth:frame.borderTopWidth,
   borderBottomWidth:frame.borderBottomWidth
  });
  const zeroFrame={height:0,opacity:0,paddingTop:"0px",paddingBottom:"0px",marginTop:"0px",marginBottom:"0px",borderTopWidth:"0px",borderBottomWidth:"0px"};
  const previous=dropdownJobs.get(panel);
  let currentFrame=null;
  if(previous){
   currentFrame=readFrame();
   dropdownJobs.delete(panel);
   previous.animation.cancel();
  }
  if(isOpen){panel.hidden=false;panel.inert=false;panel.setAttribute("aria-hidden","false")}
  else{panel.inert=true;panel.setAttribute("aria-hidden","true")}
  clearTemporaryStyles();
  if(isOpen)panel.style.height="auto";
  const naturalFrame=readFrame();
  const fromFrame=currentFrame||(isOpen?zeroFrame:naturalFrame);
  const toFrame=isOpen?naturalFrame:zeroFrame;
  const requestedDuration=Number(options.duration);
  const hasExplicitDuration=options.duration!==undefined&&options.duration!==null&&Number.isFinite(requestedDuration);
  const duration=REDUCED.matches?0:(hasExplicitDuration?Math.max(0,requestedDuration):DROPDOWN_DURATION);
  if(duration<=0||typeof panel.animate!=="function"){
   clearTemporaryStyles();
   if(!isOpen)panel.hidden=true;
   if(typeof onFinish==="function")onFinish();
   return Promise.resolve({cancelled:false,reducedMotion:REDUCED.matches});
  }
  applyFrame(fromFrame);
  panel.style.overflow="hidden";
  panel.style.willChange="height, opacity, padding, margin, border-width";
  const animation=panel.animate([keyframe(fromFrame),keyframe(toFrame)],{duration,easing:isOpen?DROPDOWN_EASING:DROPDOWN_CLOSE_EASING,fill:"both"});
  const job={animation,open:isOpen};dropdownJobs.set(panel,job);
  const finish=()=>{
   if(dropdownJobs.get(panel)!==job)return;
   dropdownJobs.delete(panel);
   clearTemporaryStyles();
   animation.cancel();
   if(!isOpen)panel.hidden=true;
   if(typeof onFinish==="function")onFinish();
  };
  animation.addEventListener("finish",finish,{once:true});
  animation.addEventListener("cancel",()=>{
   if(dropdownJobs.get(panel)===job){
    dropdownJobs.delete(panel);
    clearTemporaryStyles();
   }
  },{once:true});
  return animation.finished.then(()=>({cancelled:false})).catch(()=>({cancelled:true}));
 }
 function mobile(){return window.matchMedia("(max-width:760px)").matches;}
 function clearJob(el){const job=jobs.get(el);if(job){clearTimeout(job.timer);jobs.delete(el);}}
 /* Plain inline styles: sidebar CSS carries no force flags, so inline wins normally. */
 function setInline(el,p,v){el.style.setProperty(p,v);}
 function clearInline(el){["transition","animation","transform","opacity","visibility","pointer-events","will-change"].forEach(p=>el.style.removeProperty(p));}
 function backdropState(backdrop,open){
  if(!backdrop)return;
  backdrop.classList.add("drm-mobile-backdrop");
  if(open){
   backdrop.hidden=false;backdrop.classList.remove("is-closing");
   setInline(backdrop,"opacity","0");void backdrop.offsetWidth;
   requestAnimationFrame(()=>{if(!backdrop.hidden)setInline(backdrop,"opacity","1");});
  }else if(!backdrop.hidden){backdrop.classList.add("is-closing");setInline(backdrop,"opacity","0");}
 }
 function setAria(toggle,open){if(toggle){toggle.setAttribute("aria-expanded",String(open));toggle.setAttribute("aria-label",open?"Close menu":"Open menu");}}
 function drawer(options){
  const {sidebar,backdrop,toggle,open}=options||{};
  if(!sidebar)return;
  const state=Boolean(open),isMobile=mobile();
  /* variant:"signup" copies the signup dialog window animation exactly
     (signup/signup.js): open opacity 0 + translateY(22px) scale(.965) ->
     opacity 1 + translateY(0) scale(1), 700ms cubic-bezier(.16,1,.3,1);
     close -> opacity 0 + translateY(14px) scale(.975), 350ms
     cubic-bezier(.4,0,1,1). The variant is remembered per sidebar so
     close calls that do not pass it (close button, Settings Sync) reuse it.
     Inline values are plain (no force flag): sidebar CSS carries no
     important-flagged transform/opacity/transition/animation. */
  const variant=options.variant||instances.get(sidebar)?.variant||"slide";
  const signup=variant==="signup";
  if(isMobile)instances.set(sidebar,{sidebar,backdrop,toggle,variant});
  else instances.delete(sidebar);
  /* Already heading the same way (e.g. backdrop click right after the
     outside-pointerdown close): do not restart the animation. */
  const existing=jobs.get(sidebar);
  if(isMobile&&existing&&existing.open===state)return;
  clearJob(sidebar);setAria(toggle,state);
  if(!isMobile){
   sidebar.classList.remove("mobile-open","drm-mobile-drawer");clearInline(sidebar);
   document.body.classList.remove("drawer-open");document.body.classList.toggle("sidebar-open",state);
   if(backdrop){backdrop.classList.remove("drm-mobile-backdrop","is-closing");backdrop.hidden=!state;clearInline(backdrop);}
   return;
  }
  document.body.classList.remove("sidebar-open");document.body.classList.toggle("drawer-open",state);
  sidebar.classList.add("drm-mobile-drawer");
  /* Signup dialog animation ignores prefers-reduced-motion; copy that too. */
  const duration=signup?(state?700:350):(REDUCED.matches?0:DURATION);
  const easing=signup?(state?"cubic-bezier(.16,1,.3,1)":"cubic-bezier(.4,0,1,1)"):EASING;
  setInline(sidebar,"transition","transform "+duration+"ms "+easing+", opacity "+(signup?duration:Math.min(duration,OPACITY_DURATION))+"ms "+(signup?easing:"ease"));
  /* Disable legacy page keyframes; The animation controller owns the transition on this element. */
  setInline(sidebar,"animation","none");
  setInline(sidebar,"visibility","visible");setInline(sidebar,"pointer-events",state?"auto":"none");setInline(sidebar,"will-change","transform,opacity");
  if(state){
   sidebar.classList.add("mobile-open");backdropState(backdrop,true);
   setInline(sidebar,"transform",signup?"translateY(22px) scale(.965)":"translate3d(-110%,0,0)");setInline(sidebar,"opacity","0");
   void sidebar.offsetWidth;
   requestAnimationFrame(()=>{if(sidebar.classList.contains("mobile-open")){setInline(sidebar,"transform",signup?"translateY(0) scale(1)":"translate3d(0,0,0)");setInline(sidebar,"opacity","1");}});
   const timer=setTimeout(()=>{jobs.delete(sidebar);},duration+40);
   jobs.set(sidebar,{timer,open:true});
  }else{
   const computed=getComputedStyle(sidebar);
   if(computed.transform!=="none")setInline(sidebar,"transform",computed.transform);
   /* Keep the current opacity (mid-open close must not snap back to 1). */
   setInline(sidebar,"opacity",computed.opacity);void sidebar.offsetWidth;
   requestAnimationFrame(()=>{setInline(sidebar,"transform",signup?"translateY(14px) scale(.975)":"translate3d(-110%,0,0)");setInline(sidebar,"opacity","0");});
   backdropState(backdrop,false);
   const timer=setTimeout(()=>{
    sidebar.classList.remove("mobile-open");clearInline(sidebar);sidebar.classList.remove("drm-mobile-drawer");
    if(backdrop){backdrop.hidden=true;backdrop.classList.remove("is-closing","drm-mobile-backdrop");clearInline(backdrop);}
    document.body.classList.remove("drawer-open");jobs.delete(sidebar);instances.delete(sidebar);
   },duration+40);
   jobs.set(sidebar,{timer,open:false});
  }
 }
 window.DRMAnimations=Object.freeze({drawer,dropdown,config:Object.freeze({drawerDuration:DURATION,drawerOpacityDuration:OPACITY_DURATION,drawerEasing:EASING,dropdownDuration:DROPDOWN_DURATION,dropdownEasing:DROPDOWN_EASING,dropdownCloseEasing:DROPDOWN_CLOSE_EASING,dropdownAxis:"height",get reducedMotion(){return REDUCED.matches;}})});
 window.addEventListener("resize",()=>{
  if(mobile())return;
  for(const [sidebar,options] of instances){
   if(!sidebar.isConnected){instances.delete(sidebar);continue;}
   if(sidebar.classList.contains("drm-mobile-drawer"))drawer({...options,open:false});
   else instances.delete(sidebar);
  }
 });
})();