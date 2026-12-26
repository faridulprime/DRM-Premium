/* Profile menu component — logic owned by profile-menu/profile-menu.js.
   Markup: profile-menu/profile-menu.html (injected by middleware at
   <!--DRM-PROFILE-MENU-->). Styles: profile-menu/profile-menu.css.
   The header toggle button itself belongs to header/; this component
   only listens to it. Page code talks to the menu solely through
   window.DRMProfileMenu (setIdentity / setSignedIn / open / close)
   and the "drm-profile-menu:logout" event. No other folder may
   drive #profileDrawer. */
(() => {
const $ = (s) => document.querySelector(s);
if (!$("#profileDrawer")) return;

let profileDrawerCloseTimer=null,profileDrawerReturnFocus=null;
const profileDrawerBreakpoint=window.matchMedia("(max-width: 760px)");
function profileDrawerFocusable(){
 const panel=$("#profileDrawer");if(!panel)return [];
 return [...panel.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
  .filter(el=>!el.closest("[hidden],[inert]")&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=="hidden");
}
function trapProfileDrawerTab(event){
 const panel=$("#profileDrawer"),items=profileDrawerFocusable();if(!panel)return;
 if(!items.length){event.preventDefault();panel.focus({preventScroll:true});return;}
 const first=items[0],last=items[items.length-1],active=document.activeElement;
 if(event.shiftKey&&(active===first||!panel.contains(active))){event.preventDefault();last.focus({preventScroll:true});}
 else if(!event.shiftKey&&(active===last||!panel.contains(active))){event.preventDefault();first.focus({preventScroll:true});}
}
let profileDrawerSubview=null,profileDrawerSubviewTrigger=null,profileDrawerSubviewTimer=null;
function profileDrawerResetSubview(){
 clearTimeout(profileDrawerSubviewTimer);profileDrawerSubviewTimer=null;
 const views=$("#profileDrawerViews"),main=$("#profileDrawerMain");
 if(views)views.style.height="";
 main?.classList.remove("is-shifted");if(main)main.inert=false;
 document.querySelectorAll(".profile-drawer-subview").forEach(v=>{v.classList.remove("is-open");v.hidden=true;});
 [["#profileDrawerHelp"],["#profileDrawerDisplay"]].forEach(([b])=>$(b)?.setAttribute("aria-expanded","false"));
 profileDrawerSubview=null;profileDrawerSubviewTrigger=null;
}
function profileDrawerShowSubview(trigger,panelSel){
 const views=$("#profileDrawerViews"),main=$("#profileDrawerMain"),sub=$(panelSel);
 if(!views||!main||!sub)return;
 clearTimeout(profileDrawerSubviewTimer);
 profileDrawerSubview=sub;profileDrawerSubviewTrigger=trigger;
 trigger.setAttribute("aria-expanded","true");
 sub.hidden=false;
 views.style.height=main.offsetHeight+"px";
 void views.offsetWidth;
 views.style.height=sub.offsetHeight+"px";
 main.classList.add("is-shifted");sub.classList.add("is-open");
 sub.querySelector("[data-profile-back]")?.focus({preventScroll:true});
 main.inert=true;
}
function profileDrawerBack(){
 const views=$("#profileDrawerViews"),main=$("#profileDrawerMain"),sub=profileDrawerSubview,trigger=profileDrawerSubviewTrigger;
 if(!views||!main||!sub)return;
 trigger?.setAttribute("aria-expanded","false");
 main.inert=false;
 views.style.height=main.offsetHeight+"px";
 main.classList.remove("is-shifted");sub.classList.remove("is-open");
 trigger?.focus({preventScroll:true});
 profileDrawerSubview=null;profileDrawerSubviewTrigger=null;
 const wait=document.documentElement.classList.contains("drm-reduce-motion")?0:370;
 profileDrawerSubviewTimer=setTimeout(()=>{
  if(!profileDrawerSubview){sub.hidden=true;views.style.height="";}
  profileDrawerSubviewTimer=null;
 },wait);
}
function openProfileDrawer(open){
 const panel=$("#profileDrawer"),backdrop=$("#profileDrawerBackdrop"),toggle=$("#profileMenuToggle");
 if(!panel||!backdrop||!toggle)return;
 const state=Boolean(open),mobile=profileDrawerBreakpoint.matches;
 clearTimeout(profileDrawerCloseTimer);
 if(state){
  /* Always start on the main view, never a leftover subview. */
  profileDrawerResetSubview();
  if(!panel.classList.contains("is-open"))profileDrawerReturnFocus=document.activeElement;
  backdrop.hidden=false;panel.inert=false;panel.setAttribute("aria-hidden","false");
  panel.setAttribute("aria-modal",String(mobile));document.body.classList.add("profile-drawer-open");
  toggle.setAttribute("aria-expanded","true");toggle.setAttribute("aria-label","Close profile menu");
  /* Mirror openAccountMenu (sidebar): reset to the closed frame, force layout,
     then apply the open state synchronously — so the 700ms slide runs instead
     of snapping in. The old single requestAnimationFrame never let the closed
     frame commit, so the browser rendered the final state directly. */
  panel.classList.remove("is-open");
  backdrop.classList.remove("is-visible");
  void panel.offsetWidth;
  backdrop.classList.add("is-visible");panel.classList.add("is-open");
  $("#profileDrawerView")?.focus({preventScroll:true});
 }else{
  if(!panel.classList.contains("is-open")&&backdrop.hidden)return;
  panel.classList.remove("is-open");panel.setAttribute("aria-hidden","true");
  panel.setAttribute("aria-modal","false");panel.inert=true;backdrop.classList.remove("is-visible");backdrop.classList.add("is-closing");
  document.body.classList.remove("profile-drawer-open");
  toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","Open profile menu");
  const returnTarget=toggle.isConnected&&!toggle.hidden?toggle:profileDrawerReturnFocus;
  if(returnTarget?.isConnected)returnTarget.focus({preventScroll:true});
  profileDrawerReturnFocus=null;
  profileDrawerCloseTimer=setTimeout(()=>{
   if(!panel.classList.contains("is-open")){backdrop.hidden=true;backdrop.classList.remove("is-closing");}
   profileDrawerCloseTimer=null;
  },370);
 }
}
profileDrawerBreakpoint.addEventListener?.("change",()=>{
 const panel=$("#profileDrawer");
 if(panel?.classList.contains("is-open"))panel.setAttribute("aria-modal",String(profileDrawerBreakpoint.matches));
});
/* ================= SECTION: Profile drawer + account menu ================= */
function closeProfileDrawer(){openProfileDrawer(false);}

function setIdentity(user, profile) {
 const username = String(user?.username || "").trim();
 const ownProfileHref = username ? "/" + encodeURIComponent(username) : "/profile";
 ["#profileDrawerView", "#profileDrawerSeeAll"].forEach(sel => { const link = $(sel); if (link) link.href = ownProfileHref; });
 const img = $("#drawerAvatarImage");
 if (img) img.src = profile?.avatar_url || "/assets/icons/default-avatar.svg";
 const statsLink = $("#profileDrawerStats");
 if (statsLink) statsLink.hidden = user?.role !== "owner";
 const name = $("#drawerFullName");
 if (name) name.textContent = profile?.full_name || "Profile not completed";
}
function setSignedIn(user) {
 const logoutArea = $("#profileMenuLogoutArea");
 if (logoutArea) logoutArea.hidden = !user;
 if (!user) closeProfileDrawer();
}
window.DRMProfileMenu = { setIdentity, setSignedIn, open: openProfileDrawer, close: closeProfileDrawer };

 $("#profileMenuToggle")?.addEventListener("click",()=>openProfileDrawer(!$("#profileDrawer")?.classList.contains("is-open")));
 $("#profileDrawerSettings")?.addEventListener("click",()=>{closeProfileDrawer();window.DRMSettings?.openSheet();}); /* 6A Frosted Settings Sheet */
 [["#profileDrawerHelp","#profileDrawerHelpPanel"],["#profileDrawerDisplay","#profileDrawerDisplayPanel"]].forEach(([b,pn])=>{$(b)?.addEventListener("click",e=>profileDrawerShowSubview(e.currentTarget,pn));});
 document.querySelectorAll("[data-profile-back]").forEach(b=>b.addEventListener("click",profileDrawerBack));
 const applyDisplayPref=(k,v)=>{document.documentElement.classList.toggle("drm-reduce-motion",!!v);const b=document.querySelector('[data-display-pref="'+k+'"]');if(b)b.setAttribute("aria-checked",String(!!v));};
 {let v;try{v=window.DRMSettings?window.DRMSettings.get("displayReduceMotion"):undefined;if(v===undefined)v=localStorage.getItem("drm-displayReduceMotion")==="1";}catch(e){}applyDisplayPref("displayReduceMotion",!!v);}
 document.querySelectorAll("[data-display-pref]").forEach(b=>b.addEventListener("click",()=>{const k=b.dataset.displayPref,v=b.getAttribute("aria-checked")!=="true";applyDisplayPref(k,v);try{if(window.DRMSettings)window.DRMSettings.set(k,v);localStorage.setItem("drm-"+k,v?"1":"0");}catch(e){}}));
 /* 7B Text Size Slider Sheet: S/M/L/XL segmented + live preview.
    Persisted in Settings Sync extra (displayTextSize); the legacy
    Larger text toggle value migrates to L and is then deleted. */
 const TEXT_SIZES={s:"13px",m:"15px",l:"18px",xl:"21px"};
 const applyTextSize=(v)=>{
  if(!TEXT_SIZES[v])v="m";
  document.documentElement.dataset.textSize=v;
  document.querySelectorAll("[data-text-size]").forEach(b=>{const on=b.dataset.textSize===v;b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on));});
  $("#profileTextPreview")?.style.setProperty("--fs",TEXT_SIZES[v]);
  return v;
 };
 const readTextSize=()=>{
  let v;try{v=window.DRMSettings?window.DRMSettings.get("displayTextSize"):undefined;
   if(!TEXT_SIZES[v])v=localStorage.getItem("drm-displayTextSize");
   if(!TEXT_SIZES[v]){const legacy=window.DRMSettings?window.DRMSettings.get("displayLargerText"):undefined;v=(legacy||localStorage.getItem("drm-displayLargerText")==="1")?"l":"m";}
  }catch(e){v="m";}
  return v;
 };
 applyTextSize(readTextSize());
 document.querySelectorAll("[data-text-size]").forEach(b=>b.addEventListener("click",()=>{
  const v=applyTextSize(b.dataset.textSize);
  try{if(window.DRMSettings){window.DRMSettings.set("displayTextSize",v);window.DRMSettings.set("displayLargerText",undefined);}localStorage.setItem("drm-displayTextSize",v);localStorage.removeItem("drm-displayLargerText");}catch(e){}
 }));
 /* Account settings arriving after boot re-sync the segmented state. */
 window.addEventListener("drm-settings-applied",e=>{
  const extra=e.detail?.settings?.extra||{};
  applyDisplayPref("displayReduceMotion",!!extra.displayReduceMotion);
  const v=applyTextSize(TEXT_SIZES[extra.displayTextSize]?extra.displayTextSize:(extra.displayLargerText?"l":"m"));
  try{localStorage.setItem("drm-displayTextSize",v);localStorage.removeItem("drm-displayLargerText");}catch(err){}
 });
 document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&(e.key==="b"||e.key==="B")&&!$("#profileMenuToggle")?.hidden){e.preventDefault();window.open("https://t.me/DRM_Backup","_blank","noopener");}});
 $("#profileDrawerBackdrop")?.addEventListener("click",closeProfileDrawer);
 document.addEventListener("keydown",e=>{
 if(!$("#profileDrawer")?.classList.contains("is-open"))return;
 if(e.key==="Escape"){e.preventDefault();if(profileDrawerSubview)profileDrawerBack();else closeProfileDrawer();return;}
 if(e.key==="Tab"&&profileDrawerBreakpoint.matches)trapProfileDrawerTab(e);
});
 document.addEventListener("pointerdown",e=>{const panel=$("#profileDrawer"),toggle=$("#profileMenuToggle");if(panel?.classList.contains("is-open")&&!panel.contains(e.target)&&!toggle?.contains(e.target))closeProfileDrawer();},true);
 $("#profileMenuLogoutButton")?.addEventListener("click",async()=>{
  const button=$("#profileMenuLogoutButton"),status=$("#profileMenuLogoutStatus");
  if(!button||button.disabled)return;
  button.disabled=true;button.classList.add("is-loading");status.textContent="";
  const label=button.querySelector(".profile-drawer-row-label");if(label)label.textContent="Logging out…";
  try{
   const response=await fetch("/api/auth/logout",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    credentials:"same-origin",
    cache:"no-store",
    body:JSON.stringify({})
   });
   const data=await response.json().catch(()=>({}));
   if(!response.ok||data.ok!==true)throw new Error(data.error||"Could not log out. Please try again.");
   const sessionCheck=await fetch("/api/auth/me",{method:"GET",credentials:"same-origin",cache:"no-store"});
   const sessionData=await sessionCheck.json().catch(()=>({}));
   if(!sessionCheck.ok||sessionData.authenticated!==false)throw new Error("Could not verify that logout completed. Refresh the page and try again.");
   document.dispatchEvent(new CustomEvent("drm-profile-menu:logout"));
   status.textContent="Logged out successfully.";
  }catch(error){
   status.textContent=error.message||"Could not log out. Please try again.";
  }finally{
   button.disabled=false;button.classList.remove("is-loading");
   if(label)label.textContent="Log out";
  }
 });
})();
