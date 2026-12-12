function verifiedBadge(role){return ["admin","moderator","owner"].includes(role)?'<img class="verified-badge" src="/public/icons/verified-blue.svg?v=2" alt="Verified" title="Verified" style="width:16px;height:16px;vertical-align:-3px;margin-left:4px">':"";}
const $=s=>document.querySelector(s);
const liveMenuToggle=$("#liveMenuToggle"),liveSidebar=$("#liveSidebar"),liveSidebarBackdrop=$("#liveSidebarBackdrop");
let liveMenuCloseTimer=null;
/* ================= SECTION: Sidebar menu ================= */
function setLiveMenu(open){
 if(!liveMenuToggle||!liveSidebar)return;
 const isOpen=Boolean(open),mobile=window.matchMedia("(max-width:760px)").matches;
 clearTimeout(liveMenuCloseTimer);
 if(mobile&&window.DRMMotion){window.DRMMotion.drawer({sidebar:liveSidebar,backdrop:liveSidebarBackdrop,toggle:liveMenuToggle,open:isOpen});return;}
 liveSidebar.classList.remove("mobile-open");
 void liveSidebar.offsetWidth;
 document.body.classList.remove("sidebar-open","drawer-open");
 if(liveSidebarBackdrop){liveSidebarBackdrop.classList.remove("is-closing");if(isOpen&&mobile)liveSidebarBackdrop.hidden=false;}
 if(isOpen){
  if(mobile){liveSidebar.classList.add("mobile-open");document.body.classList.add("drawer-open");}
  else document.body.classList.add("sidebar-open");
 }else if(liveSidebarBackdrop&&!liveSidebarBackdrop.hidden){
  liveSidebarBackdrop.classList.add("is-closing");
  liveMenuCloseTimer=setTimeout(()=>{liveSidebarBackdrop.hidden=true;liveSidebarBackdrop.classList.remove("is-closing");},370);
 }
 liveMenuToggle.setAttribute("aria-expanded",String(isOpen));
 liveMenuToggle.setAttribute("aria-label",isOpen?"মেনু বন্ধ করুন":"মেনু খুলুন");
}
liveMenuToggle?.addEventListener("click",()=>setLiveMenu(liveSidebar.classList.contains("mobile-open")||document.body.classList.contains("sidebar-open")?false:true));
liveSidebarBackdrop?.addEventListener("click",()=>setLiveMenu(false));
document.addEventListener("keydown",e=>{if(e.key==="Escape")setLiveMenu(false)});
liveSidebar?.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>setLiveMenu(false)));
window.matchMedia("(max-width:760px)").addEventListener?.("change",()=>setLiveMenu(false));
let liveUser=null,refreshTimer=null,presenceTimer=null,latestUsers=[],accountUsers=[],selectedUser=null,drawerCloseTimer=null,restrictionCloseTimer=null,restrictionView="ban",drawerReturnFocus=null,restrictionsReturnFocus=null;
let isOwner=false;
const overlayState={drawer:false,restrictions:false,drawerClosing:false,restrictionsClosing:false,dialog:false,restrictionHandoff:false};
const drawerBackdrop=$("#liveDrawerBackdrop");
/* ================= SECTION: Overlay lifecycle ================= */
function syncOverlayLifecycle(){const active=overlayState.drawer||overlayState.restrictions||overlayState.drawerClosing||overlayState.restrictionsClosing||overlayState.dialog||overlayState.restrictionHandoff;if(drawerBackdrop)drawerBackdrop.hidden=!active;document.body.style.overflow=active?"hidden":""}
function focusIfAvailable(target){
 if(!target?.isConnected||target.closest("[hidden],[inert]")||target.getClientRects().length===0)return false;
 target.focus({preventScroll:true});
 return document.activeElement===target;
}
function trapOverlayTab(event,container){
 const selector='a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
 const items=[...container.querySelectorAll(selector)].filter(el=>!el.closest("[hidden],[inert]")&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=="hidden");
 if(!items.length){event.preventDefault();container.focus({preventScroll:true});return}
 const first=items[0],last=items[items.length-1],active=document.activeElement;
 if(event.shiftKey&&(active===first||!container.contains(active))){event.preventDefault();last.focus({preventScroll:true})}
 else if(!event.shiftKey&&(active===last||!container.contains(active))){event.preventDefault();first.focus({preventScroll:true})}
}
function finishDrawerClose(){
 const drawer=$("#liveUserDrawer");drawer.inert=true;
 overlayState.drawerClosing=false;syncOverlayLifecycle();
 if(!overlayState.dialog&&!overlayState.restrictionHandoff){focusIfAvailable(drawerReturnFocus);drawerReturnFocus=null}
}
function finishRestrictionsClose(){
 const modal=$("#liveRestrictionsModal"),restore=!overlayState.restrictionHandoff;
 modal.classList.remove("is-closing");modal.inert=true;
 overlayState.restrictionsClosing=false;overlayState.restrictionHandoff=false;syncOverlayLifecycle();
 if(restore&&!overlayState.dialog&&!overlayState.drawer){focusIfAvailable(restrictionsReturnFocus);restrictionsReturnFocus=null}
}
function syncRestrictionTabs(){
 document.querySelectorAll(".live-restriction-tab").forEach(tab=>{
  const active=tab.dataset.restrictionView===restrictionView;
  tab.classList.toggle("is-active",active);tab.setAttribute("aria-selected",String(active));tab.tabIndex=active?0:-1;
 });
 $("#liveRestrictionsList").setAttribute("aria-labelledby",restrictionView==="ban"?"liveBannedTab":"liveSuspendedTab");
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
/* ================= SECTION: API helper ================= */
async function api(path,opts={}){const r=await fetch("/api/"+path,{...opts,headers:{"Content-Type":"application/json",...(opts.headers||{})},credentials:"same-origin"});let d={};try{d=await r.json()}catch{}if(!r.ok)throw new Error(d.error||("Request failed ("+r.status+")"));return d}
function notice(message){const n=$("#liveNotice");n.textContent=message;n.classList.add("show");setTimeout(()=>n.classList.remove("show"),2600)}
function roleInfo(role){if(role==="owner")return ["Owner","crown"];if(role==="moderator")return ["Moderator","mod"];if(role==="admin")return ["Admin","shield"];if(role==="guest")return ["Guest","guest"];return ["Member","user"]}
function roleIcon(kind){if(kind==="mod")return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m8 1 2 3.6 4 .5-2.9 2.7.8 3.9L8 9.8l-3.9 1.9.8-3.9L2 5.1l4-.5L8 1Z"/></svg>';if(kind==="crown")return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m2 5 3 2 3-4 3 4 3-2-1 7H3L2 5Z"/><path d="M4 14h8"/></svg>';if(kind==="shield")return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 13 3.4v4.1c0 3.1-2 5.4-5 7-3-1.6-5-3.9-5-7V3.4L8 1.5Z"/><path d="m5.5 7.5 1.6 1.6 3.4-3.4"/></svg>';return '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="5" r="2.5"/><path d="M2.5 14c.5-3 2.3-4.5 5.5-4.5s5 1.5 5.5 4.5"/></svg>'}
function flatten(data){return [...(data.admins||[]),...(data.members||[]),...(data.guests||[])].map(u=>({...u,role:u.role||"guest"})).sort((a,b)=>({owner:0,moderator:1,admin:2,user:3,guest:4}[a.role]??5)-({owner:0,moderator:1,admin:2,user:3,guest:4}[b.role]??5)||Number(b.last_seen||0)-Number(a.last_seen||0))}
function isRestricted(u){return !!u?.restriction_type&&(u.restriction_expires_at==null||Number(u.restriction_expires_at)>Math.floor(Date.now()/1000))}
/* ================= SECTION: Render ================= */
function render(){const q=$("#liveSearch").value.trim().toLocaleLowerCase();const rows=latestUsers.filter(u=>String(u.name||"").toLocaleLowerCase().includes(q)||String(u.username||"").toLocaleLowerCase().includes(q)||String(u.email||"").toLocaleLowerCase().includes(q));$("#liveCount").textContent=latestUsers.length.toLocaleString();$("#liveUpdated").textContent="UPDATED "+new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});$("#liveSearchClear").hidden=!q;
if(!rows.length){$("#liveList").innerHTML='<div class="live-state">'+(q?"No matching online users.":"No users are currently online.")+'</div>';return}
const groups=[["owner","Owner"],["moderator","Moderator"],["admin","Admin"],["user","Member"],["guest","Guest"]];$("#liveList").innerHTML=groups.map(([role,title])=>{const list=rows.filter(u=>u.role===role);if(!list.length)return "";return '<section class="live-group"><div class="live-group-heading">'+title+'</div>'+list.map(u=>{const name=String(u.name||u.email||"Guest").trim()||"Guest",initial=esc(name.charAt(0).toLocaleUpperCase()),r=roleInfo(role),canOpen=!!u.id,avatar=u.avatar_url?'<img src="'+esc(u.avatar_url)+'" alt="" loading="lazy" decoding="async" onerror="this.remove()">':"";return '<button type="button" class="live-user-row" data-user-id="'+esc(u.id||"")+'" '+(canOpen?'':'disabled aria-disabled="true"')+'><span class="live-avatar">'+initial+avatar+'<i class="live-presence-dot"></i></span><span class="live-user-copy"><span class="live-username">'+esc(name)+verifiedBadge(role)+'</span><span class="live-role role-badge '+(role==="owner"?"role-badge--owner":role==="moderator"?"role-badge--moderator":role==="admin"?"role-badge--admin":role==="user"?"role-badge--member":"")+'">'+roleIcon(r[1])+esc(r[0])+'</span></span><span class="live-row-arrow" aria-hidden="true">›</span></button>'}).join("")+'</section>'}).join("");syncSourceHighlight()}
/* ================= SECTION: Load users + heartbeat ================= */
async function loadUsers(){if(isOwner){const [active,all]=await Promise.all([api("admin/active-users"),api("admin/users")]);latestUsers=flatten(active);accountUsers=Array.isArray(all)?all:[];}else{const active=await api("admin/active-users");latestUsers=flatten(active);accountUsers=[];}render();if($("#liveRestrictionsModal")?.classList.contains("is-open"))renderRestrictions()}
async function heartbeat(){try{await api("presence",{method:"POST",body:"{}"});await api("admin/presence",{method:"POST",body:"{}"});}catch{}}
function syncSourceHighlight(){document.querySelectorAll(".live-user-row.is-source-highlight").forEach(row=>row.classList.remove("is-source-highlight"));if(!selectedUser||!$("#liveUserDrawer")?.classList.contains("is-open"))return;const row=[...document.querySelectorAll(".live-user-row")].find(item=>String(item.dataset.userId)===String(selectedUser.id));row?.classList.add("is-source-highlight")}
/* ================= SECTION: User drawer ================= */
function openDrawer(id){
 const u=isOwner?accountUsers.find(x=>String(x.id)===String(id)):latestUsers.find(x=>String(x.id)===String(id));
 if(!u){notice("এই ব্যবহারকারীর Account record পাওয়া যায়নি।");return}
 if(!drawerReturnFocus){const active=document.activeElement;drawerReturnFocus=restrictionsReturnFocus&&overlayState.restrictionHandoff?restrictionsReturnFocus:$("#liveList").contains(active)?active:[...document.querySelectorAll(".live-user-row")].find(row=>String(row.dataset.userId)===String(id))||null;}
 selectedUser=u;
 const restricted=isOwner&&isRestricted(u),role=u.role==="owner"?"Owner":u.role==="moderator"?"Moderator":u.role==="admin"?"Admin":"Member",created=new Date(Number(u.created_at)<1e12?Number(u.created_at)*1000:Number(u.created_at)),date=Number.isNaN(created.getTime())?"Unavailable":created.toLocaleDateString(),displayName=String(u.name||u.username||u.email||"User account").trim(),initial=displayName.charAt(0).toUpperCase(),avatar=u.avatar_url?'<img src="'+esc(u.avatar_url)+'" alt="" decoding="async" onerror="this.remove()">':"";
 $("#drawerTitle").textContent=displayName;
 const host=$("#liveDrawerBody");
 const action=(key,symbol,label,cls="")=>'<button type="button" class="live-drawer-action '+cls+'" data-action="'+key+'"><span class="action-symbol" aria-hidden="true">'+symbol+'</span>'+label+'</button>';
 const messageSection='<section class="live-drawer-section"><h3>MESSAGE</h3>'+action("message","✉","Send Message")+'</section>';
 let meta,sections;
 if(isOwner){
  const roleActions=u.role==="owner"?"":(u.role==="user"?action("promote","♛","Promote to Admin")+action("promote-mod","★","Promote to Moderator"):u.role==="moderator"?action("demote-mod","♙","Demote to Admin")+action("remove-mod","✕","Remove Moderator Access"):action("promote-mod","★","Promote to Moderator")+action("demote","♙","Remove Admin Access"));
  const securityActions=u.role==="owner"?'<div class="live-drawer-protected">Owner account is protected. Role and security controls are unavailable.</div>':restricted?action("restore","↻","Restore Account Access"):action("revoke","↗","Revoke All Sessions")+action("suspend","Ⅱ","Suspend for 24 Hours","warning")+action("ban","⊘","Permanently Ban","danger");
  meta='<span class="live-drawer-chip role-badge '+(u.role==="owner"?"role-badge--owner":u.role==="moderator"?"role-badge--moderator":u.role==="admin"?"role-badge--admin":u.role==="user"?"role-badge--member":"")+'">'+role.toUpperCase()+'</span><span class="live-drawer-chip">'+(u.email_verified?"EMAIL VERIFIED":"EMAIL UNVERIFIED")+'</span><span class="live-drawer-chip '+(restricted?"restricted":"")+'">'+(restricted?(u.restriction_type==="ban"?"BANNED":"SUSPENDED"):"ACTIVE")+'</span><span class="live-drawer-chip">SINCE '+esc(date)+'</span>';
  sections=messageSection+'<section class="live-drawer-section"><h3>ROLE & ACCESS</h3>'+roleActions+'</section><section class="live-drawer-section"><h3>ACCOUNT</h3>'+action("details","▤","Account Details")+action("activity","◷","Most Active Hours")+action("copy","▢","Copy Email Address")+'</section><section class="live-drawer-section"><h3>SECURITY & CONTROL</h3>'+securityActions+'</section>';
 }else{
  meta='<span class="live-drawer-chip role-badge '+(u.role==="owner"?"role-badge--owner":u.role==="moderator"?"role-badge--moderator":u.role==="admin"?"role-badge--admin":u.role==="user"?"role-badge--member":"")+'">'+role.toUpperCase()+'</span><span class="live-drawer-chip">ONLINE NOW</span>';
  sections=messageSection;
 }
 host.innerHTML='<div class="live-drawer-profile"><span class="live-drawer-avatar">'+esc(initial)+avatar+'</span><div><strong>'+esc(displayName)+'</strong><small>'+esc(isOwner?(u.email||u.username||""):"Online now")+'</small></div></div><div class="live-drawer-meta">'+meta+'</div>'+sections;
 const drawer=$("#liveUserDrawer");clearTimeout(drawerCloseTimer);drawer._closing=false;if(drawer.getAnimations)drawer.getAnimations().forEach(a=>a.cancel());drawer.inert=false;drawer.classList.remove("is-closing");drawer.classList.add("is-open");drawer.setAttribute("aria-hidden","false");overlayState.drawerClosing=false;overlayState.drawer=true;overlayState.restrictionHandoff=false;syncOverlayLifecycle();syncSourceHighlight();$("#liveDrawerClose").focus({preventScroll:true});
 /* Signup dialog animation (Patel, 700ms open): copied exactly. */
 if(drawer.animate){drawer.animate([{opacity:0,transform:"translate(-50%,-50%) translateY(22px) scale(.965)"},{opacity:1,transform:"translate(-50%,-50%) translateY(0) scale(1)"}],{duration:700,easing:"cubic-bezier(.16,1,.3,1)",fill:"both"});}
}
function closeDrawer(){const drawer=$("#liveUserDrawer");if(!drawer.classList.contains("is-open")||drawer._closing)return;drawer._closing=true;drawer.setAttribute("aria-hidden","true");drawer.inert=true;overlayState.drawer=false;overlayState.drawerClosing=true;syncOverlayLifecycle();selectedUser=null;document.querySelectorAll(".live-user-row.is-source-highlight").forEach(row=>row.classList.remove("is-source-highlight"));
 /* Signup dialog animation (Patel, 350ms close): copied exactly. */
 const finish=()=>{drawer.classList.remove("is-open");drawer._closing=false;finishDrawerClose();};
 if(!drawer.animate){finish();return;}
 const animation=drawer.animate([{opacity:1,transform:"translate(-50%,-50%) translateY(0) scale(1)"},{opacity:0,transform:"translate(-50%,-50%) translateY(14px) scale(.975)"}],{duration:350,easing:"cubic-bezier(.4,0,1,1)",fill:"forwards"});
 animation.onfinish=finish;}

function restrictedAccounts(type){return accountUsers.filter(u=>u.restriction_type===type&&isRestricted(u)).sort((a,b)=>Number(b.created_at||0)-Number(a.created_at||0))}
/* ================= SECTION: Restrictions (Block List) ================= */
function renderRestrictions(){
 const banned=restrictedAccounts("ban"),suspended=restrictedAccounts("suspend");
 $("#liveBannedCount").textContent=banned.length.toLocaleString();
 $("#liveSuspendedCount").textContent=suspended.length.toLocaleString();
 const rows=restrictionView==="ban"?banned:suspended,kind=restrictionView==="ban"?"BANNED":"SUSPENDED";
 $("#liveRestrictionsList").setAttribute("aria-labelledby",restrictionView==="ban"?"liveBannedTab":"liveSuspendedTab");
 $("#liveRestrictionsList").innerHTML=rows.length?rows.map(u=>{
  const name=String(u.name||u.username||u.email||"User account").trim(),initial=esc(name.charAt(0).toUpperCase());
  const detail=restrictionView==="suspend"&&u.restriction_expires_at?"Access restores "+new Date(Number(u.restriction_expires_at)*1000).toLocaleString():String(u.restriction_reason||"Permanent restriction");
  return '<button type="button" class="live-restricted-user-row" data-restricted-user-id="'+esc(u.id)+'"><span class="live-restricted-avatar">'+initial+'</span><span class="live-restricted-copy"><strong>'+esc(name)+'</strong><small>'+esc(u.email||u.username||"")+'</small><small class="live-restricted-detail">'+esc(detail)+'</small></span><span class="live-restricted-status '+restrictionView+'">'+kind+'</span><span class="live-row-arrow" aria-hidden="true">›</span></button>';
 }).join(""):'<div class="live-state">কোনো '+(restrictionView==="ban"?"Banned":"Suspended")+' account পাওয়া যায়নি।</div>';
}
function openRestrictionsModal(){
 const modal=$("#liveRestrictionsModal"),backdrop=$("#liveDrawerBackdrop"),panel=document.querySelector(".live-panel");if(!modal)return;
 clearTimeout(restrictionCloseTimer);restrictionsReturnFocus=$("#liveRestrictionsOpen");overlayState.restrictionsClosing=false;overlayState.restrictionHandoff=false;overlayState.restrictions=true;restrictionView="ban";
 /* Anchor the Block List window to the Live Users panel instead of viewport center. */
 if(panel){const rect=panel.getBoundingClientRect();modal.style.left=(rect.left+rect.width/2)+"px";modal.style.top=(rect.top+rect.height/2)+"px";}
 syncRestrictionTabs();
 syncRestrictionTabs();renderRestrictions();modal.inert=false;modal.classList.remove("is-closing","is-opening");modal.classList.add("is-open","is-opening");
 setTimeout(()=>modal.classList.remove("is-opening"),450);modal.setAttribute("aria-hidden","false");syncOverlayLifecycle();$("#liveRestrictionsClose").focus({preventScroll:true});
}
function closeRestrictionsModal(keepBackdrop=false){
 const modal=$("#liveRestrictionsModal");if(!modal?.classList.contains("is-open"))return;
 modal.classList.remove("is-open","is-opening");modal.classList.add("is-closing");modal.setAttribute("aria-hidden","true");modal.inert=true;if(keepBackdrop)drawerReturnFocus=restrictionsReturnFocus;
 overlayState.restrictions=false;overlayState.restrictionsClosing=true;overlayState.restrictionHandoff=Boolean(keepBackdrop);syncOverlayLifecycle();clearTimeout(restrictionCloseTimer);restrictionCloseTimer=setTimeout(finishRestrictionsClose,390);
}
/* ---- Details + activity ---- */
function detailRows(u){const d=new Date(Number(u.created_at)<1e12?Number(u.created_at)*1000:Number(u.created_at)),restriction=isRestricted(u)?(u.restriction_type==="ban"?"Permanently banned":u.restriction_expires_at?new Date(Number(u.restriction_expires_at)*1000).toLocaleString():"Suspended"):"None";return [["Email",u.email||"—"],["Username",u.username||"—"],["Role",String(u.role||"").toUpperCase()],["Account created",Number.isNaN(d.getTime())?"Unavailable":d.toLocaleString()],["Email status",u.email_verified?"Verified":"Unverified"],["Account restriction",restriction],["Restriction reason",u.restriction_reason||"—"]]}
function showDetails(u){$("#liveDialogTitle").textContent="Account Details";$("#liveDialogBody").innerHTML=detailRows(u).map(([k,v])=>'<div class="live-detail-row"><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join("");$("#liveUserDialog").showModal();overlayState.dialog=true;syncOverlayLifecycle()}
async function showActivity(u){$("#liveDialogTitle").textContent="Most Active Hours";$("#liveDialogBody").innerHTML='<p class="live-state">Loading activity history…</p>';$("#liveUserDialog").showModal();overlayState.dialog=true;syncOverlayLifecycle();try{const data=await api("admin/users/"+encodeURIComponent(u.id)+"/activity"),counts=Array(24).fill(0);for(const item of data.hours||[]){const hour=new Date(Number(item.hour_start)*1000).getHours();counts[hour]++}const max=Math.max(0,...counts),peak=counts.indexOf(max),label=h=>{const d=new Date();d.setHours(h,0,0,0);return d.toLocaleTimeString([],{hour:"numeric",hour12:true})};if(!max){$("#liveDialogBody").innerHTML='<p class="live-state">এই অ্যাকাউন্টের ঘণ্টাভিত্তিক Activity History এখনো নেই।</p>';return}$("#liveDialogBody").innerHTML='<div class="live-activity-summary"><span>Most observed hour</span><strong>'+label(peak)+'</strong><small>গত ৯০ দিনের '+max+'টি সক্রিয় ঘণ্টার রেকর্ড</small></div><div class="live-activity-bars">'+counts.map((n,h)=>'<div class="live-activity-row"><span>'+label(h)+'</span><div class="live-activity-track"><i style="width:'+(max?Math.round(n/max*100):0)+'%"></i></div><b>'+n+'</b></div>').join("")+'</div><p class="live-activity-note">প্রতিটি রেকর্ড মানে ওই ঘণ্টায় অন্তত একবার Activity শনাক্ত হয়েছে; এটি স্ক্রিন-টাইম বা ধারাবাহিক ব্যবহারের সময় নয়।</p>'}catch(e){$("#liveDialogBody").innerHTML='<p class="live-state error">'+esc(e.message)+'</p>'}}
/* ================= SECTION: Account actions ================= */
/* In-page confirm (2026-12-12): the native confirm()/prompt() dialogs never reach the user in this
   browser — they are dismissed silently, so every role/security action died with no feedback.
   This uses the page's own #liveUserDialog instead and resolves {ok, reason}. */
let confirmResolve=null;
function confirmAction({title,text,confirmLabel="Confirm",danger=false,reason=false}){
  return new Promise(res=>{
    confirmResolve=res;
    $("#liveDialogTitle").textContent=title;
    $("#liveDialogBody").innerHTML='<p class="live-confirm-text">'+esc(text)+'</p>'+(reason?'<label class="live-confirm-reason">Reason (optional)<input id="liveConfirmReason" type="text" maxlength="500" placeholder="Optional reason"></label>':"")+'<div class="live-confirm-btns"><button type="button" class="live-confirm-cancel" data-confirm="0">Cancel</button><button type="button" class="live-confirm-ok'+(danger?" danger":"")+'" data-confirm="1">'+esc(confirmLabel)+'</button></div>';
    const d=$("#liveUserDialog");
    if(!d.open)d.showModal();
    overlayState.dialog=true;syncOverlayLifecycle();
  });
}
async function changeRole(u,role){const labels={admin:"এই ব্যবহারকারীকে Admin করবেন?",moderator:"এই ব্যবহারকারীকে Moderator করবেন? Moderator pending কার্ড approve করতে পারবে।",user:"এই ব্যক্তির Admin/Moderator permission বাতিল করবেন?"};const name=String(u.name||u.username||u.email||"এই ব্যবহারকারী");const c=await confirmAction({title:role==="admin"?"Promote to Admin":role==="moderator"?"Promote to Moderator":"Remove access",text:labels[role]||"Role পরিবর্তন করবেন?",confirmLabel:role==="user"?"Remove access":"Confirm"});if(!c.ok)return;await api("admin/users/"+encodeURIComponent(u.id),{method:"PATCH",body:JSON.stringify({role})});notice(role==="moderator"?"Moderator permission দেওয়া হয়েছে।":role==="admin"?"Admin permission দেওয়া হয়েছে।":"Admin/Moderator permission বাতিল হয়েছে।");await loadUsers()}
async function revokeSessions(u){const c=await confirmAction({title:"Revoke sessions",text:"এই ব্যবহারকারীর সব সক্রিয় Login session বাতিল করবেন? পরবর্তীবার তাকে আবার Login করতে হবে।",confirmLabel:"Revoke all sessions",danger:true});if(!c.ok)return;const r=await api("admin/users/"+encodeURIComponent(u.id),{method:"PATCH",body:JSON.stringify({action:"revoke_sessions"})});notice("সক্রিয় Session বাতিল হয়েছে ("+Number(r.revokedSessions||0)+")।")}
async function restrictUser(u,action){const labels={suspend:"এই অ্যাকাউন্ট ২৪ ঘণ্টার জন্য স্থগিত হবে এবং সব সক্রিয় Session বাতিল হবে।",ban:"এই অ্যাকাউন্ট স্থায়ীভাবে নিষিদ্ধ হবে। ব্যবহারকারী আর Login করতে পারবেন না; তার কনটেন্ট/ডেটা মুছে ফেলা হবে না।",restore:"এই অ্যাকাউন্টের স্থগিতাদেশ/নিষেধাজ্ঞা তুলে নেওয়া হবে।"};const first=await confirmAction({title:action==="suspend"?"Suspend account":action==="ban"?"Ban account":"Restore access",text:labels[action]||"চালিয়ে যাবেন?",confirmLabel:action==="restore"?"Restore":action==="suspend"?"Suspend 24 hours":"Ban permanently",danger:action!=="restore",reason:action==="suspend"||action==="ban"});if(!first.ok)return;if(action==="ban"){const second=await confirmAction({title:"Ban account",text:"এটি স্থায়ী নিষেধাজ্ঞা। নিশ্চিতভাবে এই অ্যাকাউন্ট Ban করবেন?",confirmLabel:"Ban permanently",danger:true});if(!second.ok)return;}const reason=first.reason||"";const payload={action:action==="suspend"?"suspend_24h":action==="ban"?"ban_permanent":"restore_access",reason};const result=await api("admin/users/"+encodeURIComponent(u.id),{method:"PATCH",body:JSON.stringify(payload)});await loadUsers();if(action==="suspend"&&result.emailNotification==="failed")notice("অ্যাকাউন্ট Suspend হয়েছে, কিন্তু ইমেইল পাঠানো যায়নি। Mailer configuration পরীক্ষা করুন।");else notice(action==="suspend"?"অ্যাকাউন্ট ২৪ ঘণ্টার জন্য স্থগিত হয়েছে।":action==="ban"?"অ্যাকাউন্ট স্থায়ীভাবে নিষিদ্ধ হয়েছে।":"অ্যাকাউন্টের Access পুনরুদ্ধার হয়েছে।")}
function openMessageComposer(u){
 const name=String(u.name||u.username||"User").trim();
 $("#liveDialogTitle").textContent="Message "+name;
 $("#liveDialogBody").innerHTML='<p class="live-confirm-text">Send a private message to '+esc(name)+'.</p><label class="live-confirm-reason">Message<textarea id="liveMessageBody" rows="4" maxlength="2000" placeholder="Write your message\u2026"></textarea></label><div class="live-confirm-btns"><button type="button" class="live-confirm-cancel" data-msg-cancel="1">Cancel</button><button type="button" class="live-confirm-ok" id="liveMessageSend">Send</button></div>';
 const d=$("#liveUserDialog");if(!d.open)d.showModal();overlayState.dialog=true;syncOverlayLifecycle();
 const box=$("#liveMessageBody");box.focus();
 $("#liveMessageSend").onclick=async()=>{
  const body=box.value.trim();
  if(!body){box.focus();return;}
  $("#liveMessageSend").disabled=true;
  try{await api("messages",{method:"POST",body:JSON.stringify({recipient_id:u.id,body})});d.close();notice("Message sent to "+name+".");}
  catch(e){notice(e.message);$("#liveMessageSend").disabled=false;}
 };
}
async function handleDrawerAction(action){const u=selectedUser;if(!u)return;closeDrawer();setTimeout(async()=>{try{if(action==="details")showDetails(u);else if(action==="activity")await showActivity(u);else if(action==="copy"){await navigator.clipboard.writeText(u.email||"");notice("Email address কপি হয়েছে।")}else if(action==="message")openMessageComposer(u);else if(action==="promote")await changeRole(u,"admin");else if(action==="promote-mod")await changeRole(u,"moderator");else if(action==="demote")await changeRole(u,"user");else if(action==="demote-mod")await changeRole(u,"admin");else if(action==="remove-mod")await changeRole(u,"user");else if(action==="revoke")await revokeSessions(u);else if(["suspend","ban","restore"].includes(action))await restrictUser(u,action)}catch(e){notice(e.message);try{await loadUsers()}catch{}}},390)}
/* ================= SECTION: Init + event listeners ================= */
async function init(){try{const status=await api("auth/status");if(!status.configured)throw new Error("Admin system is not configured.");const me=await api("auth/me");if(!me.authenticated)throw new Error("Please sign in to the Admin Dashboard first.");if(!["owner","admin","moderator"].includes(me.user.role))throw new Error("Only the Owner and Admins can view Live Users.");liveUser=me.user;isOwner=me.user.role==="owner";if(!isOwner){$("#liveRestrictionsOpen").hidden=true;const k=document.querySelector("#liveUserDrawer .live-drawer-kicker");if(k)k.textContent="ACCOUNT";}await heartbeat();await loadUsers();presenceTimer=setInterval(heartbeat,30000);refreshTimer=setInterval(()=>loadUsers().catch(e=>{$("#liveUpdated").textContent="UPDATE FAILED";notice(e.message)}),15000)}catch(e){$("#liveList").innerHTML='<div class="live-state error">'+esc(e.message)+'<br><br><a class="live-error-link" href="/admin" style="color:#bbb">Open Admin Dashboard</a></div>';$("#liveCount").textContent="—"}}
$("#liveSearch").addEventListener("input",render);$("#liveSearchClear").addEventListener("click",()=>{$("#liveSearch").value="";render();$("#liveSearch").focus()});
$("#liveList").addEventListener("click",e=>{const row=e.target.closest("[data-user-id]");if(!row?.dataset.userId)return;const drawer=$("#liveUserDrawer"),sameUser=drawer?.classList.contains("is-open")&&String(selectedUser?.id)===String(row.dataset.userId);if(sameUser)closeDrawer();else openDrawer(row.dataset.userId)});
$("#liveDrawerBody").addEventListener("click",e=>{const b=e.target.closest("[data-action]");if(b)handleDrawerAction(b.dataset.action)});

$("#liveDrawerClose").addEventListener("click",closeDrawer);
$("#liveRestrictionsOpen").addEventListener("click",openRestrictionsModal);
$("#liveRestrictionsClose").addEventListener("click",()=>closeRestrictionsModal());
$("#liveRestrictionsModal").addEventListener("click",e=>{
 const tab=e.target.closest("[data-restriction-view]");
 if(tab){restrictionView=tab.dataset.restrictionView;syncRestrictionTabs();renderRestrictions();return}
 const row=e.target.closest("[data-restricted-user-id]");
 if(row){const id=row.dataset.restrictedUserId;closeRestrictionsModal(true);setTimeout(()=>openDrawer(id),390)}
});
$("#liveDrawerBackdrop").addEventListener("click",()=>{if($("#liveRestrictionsModal").classList.contains("is-open"))closeRestrictionsModal();else closeDrawer()});
$("#liveRestrictionsModal").addEventListener("keydown",e=>{
 const current=e.target.closest(".live-restriction-tab");if(!current)return;
 const tabs=[...document.querySelectorAll(".live-restriction-tab")],index=tabs.indexOf(current);
 let next=null;
 if(e.key==="ArrowRight"||e.key==="ArrowDown")next=tabs[(index+1)%tabs.length];
 else if(e.key==="ArrowLeft"||e.key==="ArrowUp")next=tabs[(index-1+tabs.length)%tabs.length];
 else if(e.key==="Home")next=tabs[0];else if(e.key==="End")next=tabs[tabs.length-1];
 if(next){e.preventDefault();next.focus();next.click()}
});
document.addEventListener("keydown",e=>{
 if(e.key==="Tab"){
  if(overlayState.restrictions){trapOverlayTab(e,$("#liveRestrictionsModal"));return}
  if(overlayState.drawer){trapOverlayTab(e,$("#liveUserDrawer"));return}
 }
 if(e.key==="Escape"){
  if($("#liveRestrictionsModal").classList.contains("is-open"))closeRestrictionsModal();
  else if($("#liveUserDrawer").classList.contains("is-open"))closeDrawer();
 }
});

$("#liveDialogClose").addEventListener("click",()=>$("#liveUserDialog").close());
$("#liveDialogBody").addEventListener("click",e=>{if(e.target.closest("[data-msg-cancel]")){$("#liveUserDialog").close();return;}const b=e.target.closest("[data-confirm]");if(!b||!confirmResolve)return;const ok=b.dataset.confirm==="1";const reason=$("#liveConfirmReason")?.value.trim().slice(0,500)||"";const res=confirmResolve;confirmResolve=null;res({ok,reason});$("#liveUserDialog").close();});
$("#liveUserDialog").addEventListener("close",()=>{if(confirmResolve){const res=confirmResolve;confirmResolve=null;res({ok:false,reason:""});}});$("#liveUserDialog").addEventListener("close",()=>{overlayState.dialog=false;syncOverlayLifecycle();if(!overlayState.drawer&&!overlayState.drawerClosing&&!overlayState.restrictions&&!overlayState.restrictionsClosing){focusIfAvailable(drawerReturnFocus);drawerReturnFocus=null}});$("#liveUserDialog").addEventListener("click",e=>{if(e.target===$("#liveUserDialog"))$("#liveUserDialog").close()});
window.addEventListener("pagehide",()=>{clearInterval(refreshTimer);clearInterval(presenceTimer);clearTimeout(drawerCloseTimer);clearTimeout(restrictionCloseTimer);overlayState.drawer=false;overlayState.restrictions=false;overlayState.drawerClosing=false;overlayState.restrictionsClosing=false;overlayState.dialog=false;overlayState.restrictionHandoff=false;document.body.style.overflow=""});
init();