/* Online People inside the Chats panel — 7A Role-Aware Row
   (gallery uiux-errors-10g): staff see the full "Find people online"
   list with account sheet / Block List (moved 2026-12-17 from the
   deleted /live-users page); a member sees "People you follow" who
   are online now, with a Message button — never the staff-only
   dead-end error. The split is enforced server-side
   (admin/active-users vs messages/online-following).
   Homepage wiring: window.DRMOnlinePeople.open()/close()/setQuery().
   Presence heartbeat is NOT here — homepage.js already beats /api/presence. */
(function(){
"use strict";
const $=s=>document.querySelector(s);
let opOpen=false,opReady=false,opQuery="";
let opViewer=null,refreshTimer=null,latestUsers=[],accountUsers=[],selectedUser=null,drawerCloseTimer=null,restrictionCloseTimer=null,restrictionView="ban",drawerReturnFocus=null,restrictionsReturnFocus=null;
let isOwner=false,isStaff=false;
const overlayState={drawer:false,restrictions:false,drawerClosing:false,restrictionsClosing:false,dialog:false,restrictionHandoff:false};
const drawerBackdrop=$("#opDrawerBackdrop");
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
 const drawer=$("#opUserDrawer");drawer.inert=true;
 overlayState.drawerClosing=false;syncOverlayLifecycle();
 if(!overlayState.dialog&&!overlayState.restrictionHandoff){focusIfAvailable(drawerReturnFocus);drawerReturnFocus=null}
}
function finishRestrictionsClose(){
 const modal=$("#opRestrictionsModal"),restore=!overlayState.restrictionHandoff;
 modal.classList.remove("is-closing");modal.hidden=true;modal.inert=true;
 overlayState.restrictionsClosing=false;overlayState.restrictionHandoff=false;syncOverlayLifecycle();
 if(restore&&!overlayState.dialog&&!overlayState.drawer){focusIfAvailable(restrictionsReturnFocus);restrictionsReturnFocus=null}
}
function syncRestrictionTabs(){
 document.querySelectorAll(".op-restriction-tab").forEach(tab=>{
  const active=tab.dataset.restrictionView===restrictionView;
  tab.classList.toggle("is-active",active);tab.setAttribute("aria-selected",String(active));tab.tabIndex=active?0:-1;
 });
 $("#opRestrictionsList").setAttribute("aria-labelledby",restrictionView==="ban"?"opBannedTab":"opSuspendedTab");
}
/* ================= SECTION: API helper ================= */
async function api(path,opts={}){const r=await fetch("/api/"+path,{...opts,headers:{"Content-Type":"application/json",...(opts.headers||{})},credentials:"same-origin"});let d={};try{d=await r.json()}catch{}if(!r.ok)throw new Error(d.error||("Request failed ("+r.status+")"));return d}
function notice(message){const n=$("#opNotice");n.textContent=message;n.hidden=false;n.classList.add("show");setTimeout(()=>{n.classList.remove("show");n.hidden=true},2600)}
function roleInfo(role){if(role==="owner")return ["Owner","crown"];if(role==="moderator")return ["Moderator","mod"];if(role==="admin")return ["Admin","shield"];if(role==="guest")return ["Guest","guest"];return ["Member","user"]}
function roleIcon(kind){if(kind==="mod")return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m8 1 2 3.6 4 .5-2.9 2.7.8 3.9L8 9.8l-3.9 1.9.8-3.9L2 5.1l4-.5L8 1Z"/></svg>';if(kind==="crown")return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m2 5 3 2 3-4 3 4 3-2-1 7H3L2 5Z"/><path d="M4 14h8"/></svg>';if(kind==="shield")return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 13 3.4v4.1c0 3.1-2 5.4-5 7-3-1.6-5-3.9-5-7V3.4L8 1.5Z"/><path d="m5.5 7.5 1.6 1.6 3.4-3.4"/></svg>';return '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="5" r="2.5"/><path d="M2.5 14c.5-3 2.3-4.5 5.5-4.5s5 1.5 5.5 4.5"/></svg>'}
function flatten(data){return [...(data.admins||[]),...(data.members||[]),...(data.guests||[])].map(u=>({...u,role:u.role||"guest"})).sort((a,b)=>({owner:0,moderator:1,admin:2,user:3,guest:4}[a.role]??5)-({owner:0,moderator:1,admin:2,user:3,guest:4}[b.role]??5)||Number(b.last_seen||0)-Number(a.last_seen||0))}
function isRestricted(u){return !!u?.restriction_type&&(u.restriction_expires_at==null||Number(u.restriction_expires_at)>Math.floor(Date.now()/1000))}
/* ================= SECTION: Render ================= */
function render(){
 const q=opQuery.trim().toLocaleLowerCase();
 const rows=latestUsers.filter(u=>String(u.name||"").toLocaleLowerCase().includes(q)||String(u.username||"").toLocaleLowerCase().includes(q)||String(u.email||"").toLocaleLowerCase().includes(q));
 $("#opCount").textContent=latestUsers.length.toLocaleString();
 $("#opUpdated").textContent="UPDATED "+new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
 if(!rows.length){
  $("#opList").innerHTML='<div class="op-state">'+(isStaff?(q?"No matching online users.":"No users are currently online."):(q?"No matching people you follow are online.":"No one you follow is online right now."))+'</div>';
  return;
 }
 const avatarOf=u=>'<img src="'+DRMUtils.esc(u.avatar_url||"/assets/icons/default-avatar.svg")+'" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">';
 if(!isStaff){
  /* 7A member row (gallery exact): avatar + green dot, name,
     "@username · Active now", blue Message pill. No account sheet. */
  $("#opList").innerHTML=rows.map(u=>{
   const name=String(u.name||u.username||"User").trim()||"User";
   return '<div class="op-row" data-user-id="'+DRMUtils.esc(u.id||"")+'"><button type="button" class="op-row-main" data-message-user-id="'+DRMUtils.esc(u.id||"")+'" aria-label="Message '+DRMUtils.esc(name)+'"><span class="op-avatar">'+avatarOf(u)+'<i class="op-presence-dot"></i></span><span class="op-row-copy"><span class="op-name">'+DRMUtils.esc(name)+DRMUtils.verifiedBadge(u.role)+'</span><span class="op-sub">'+(u.username?"@"+DRMUtils.esc(u.username)+" · ":"")+'Active now</span></span></button><button type="button" class="op-message-btn" data-message-user-id="'+DRMUtils.esc(u.id||"")+'" aria-label="Message '+DRMUtils.esc(name)+'">Message</button></div>';
  }).join("");
  return;
 }
 const groups=[["owner","Owner"],["moderator","Moderator"],["admin","Admin"],["user","Member"],["guest","Guest"]];
 $("#opList").innerHTML=groups.map(([role,title])=>{
  const list=rows.filter(u=>u.role===role);
  if(!list.length)return "";
  return '<section class="op-group"><div class="op-group-heading">'+title+'</div>'+list.map(u=>{
   const name=String(u.name||u.email||"Guest").trim()||"Guest",r=roleInfo(role),canOpen=!!u.id;
   return '<div class="op-row" data-user-id="'+DRMUtils.esc(u.id||"")+'"><button type="button" class="op-row-main" data-message-user-id="'+DRMUtils.esc(u.id||"")+'" aria-label="Message '+DRMUtils.esc(name)+'" '+(canOpen?'':'disabled aria-disabled="true"')+'><span class="op-avatar">'+avatarOf(u)+'<i class="op-presence-dot"></i></span><span class="op-row-copy"><span class="op-name">'+DRMUtils.esc(name)+DRMUtils.verifiedBadge(role)+'</span><span class="op-role '+(role==="guest"?"op-role--guest":"role-badge ")+(role==="owner"?"role-badge--owner":role==="moderator"?"role-badge--moderator":role==="admin"?"role-badge--admin":role==="user"?"role-badge--member":"")+'">'+roleIcon(r[1])+DRMUtils.esc(r[0])+'</span></span></button>'+(canOpen?'<button type="button" class="op-row-more" data-account-user-id="'+DRMUtils.esc(u.id)+'" aria-label="Account options for '+DRMUtils.esc(name)+'" title="Account options"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg></button>':"")+'</div>';
  }).join("")+'</section>';
 }).join("");
 syncSourceHighlight();
}
/* ================= SECTION: Load users + heartbeat ================= */
async function loadUsers(){if(!isStaff){const d=await api("messages/online-following");latestUsers=(d.people||[]).map(u=>({...u,role:u.role||"user"}));accountUsers=[];render();return;}if(isOwner){const [active,all]=await Promise.all([api("admin/active-users"),api("admin/users")]);latestUsers=flatten(active);accountUsers=Array.isArray(all)?all:[];}else{const active=await api("admin/active-users");latestUsers=flatten(active);accountUsers=[];}render();if($("#opRestrictionsModal")?.classList.contains("is-open"))renderRestrictions()}
function syncSourceHighlight(){document.querySelectorAll(".op-row.is-source-highlight").forEach(row=>row.classList.remove("is-source-highlight"));if(!selectedUser||!$("#opUserDrawer")?.classList.contains("is-open"))return;const row=[...document.querySelectorAll(".op-row")].find(item=>String(item.dataset.userId)===String(selectedUser.id));row?.classList.add("is-source-highlight")}
/* ================= SECTION: User drawer ================= */
function openDrawer(id){
 if(!isStaff)return;
 const u=isOwner?accountUsers.find(x=>String(x.id)===String(id)):latestUsers.find(x=>String(x.id)===String(id));
 if(!u){notice("Account record for this user was not found.");return}
 if(!drawerReturnFocus){const active=document.activeElement;drawerReturnFocus=restrictionsReturnFocus&&overlayState.restrictionHandoff?restrictionsReturnFocus:$("#opList").contains(active)?active:[...document.querySelectorAll(".op-row")].find(row=>String(row.dataset.userId)===String(id))||null;}
 selectedUser=u;
 const restricted=isOwner&&isRestricted(u),role=u.role==="owner"?"Owner":u.role==="moderator"?"Moderator":u.role==="admin"?"Admin":"Member",created=new Date(Number(u.created_at)<1e12?Number(u.created_at)*1000:Number(u.created_at)),date=Number.isNaN(created.getTime())?"Unavailable":created.toLocaleDateString(),displayName=String(u.name||u.username||u.email||"User account").trim(),avatar='<img src="'+DRMUtils.esc(u.avatar_url||"/assets/icons/default-avatar.svg")+'" alt="" decoding="async" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">';
 $("#opDrawerTitle").textContent=displayName;
 const host=$("#opDrawerBody");
 const action=(key,symbol,label,cls="")=>'<button type="button" class="op-action '+cls+'" data-action="'+key+'"><span class="action-symbol" aria-hidden="true">'+symbol+'</span>'+label+'</button>';
 const messageSection='<section class="op-section"><h3>MESSAGE</h3>'+action("message","✉","Send Message")+'</section>';
 let meta,sections;
 if(isOwner){
  const roleActions=u.role==="owner"?"":(u.role==="user"?action("promote","♛","Promote to Admin")+action("promote-mod","★","Promote to Moderator"):u.role==="moderator"?action("demote-mod","♙","Demote to Admin")+action("remove-mod","✕","Remove Moderator Access"):action("promote-mod","★","Promote to Moderator")+action("demote","♙","Remove Admin Access"));
  const securityActions=u.role==="owner"?'<div class="op-protected">Owner account is protected. Role and security controls are unavailable.</div>':restricted?action("restore","↻","Restore Account Access"):action("revoke","↗","Revoke All Sessions")+action("suspend","Ⅱ","Suspend for 24 Hours","warning")+action("ban","⊘","Permanently Ban","danger");
  meta='<span class="op-chip role-badge '+(u.role==="owner"?"role-badge--owner":u.role==="moderator"?"role-badge--moderator":u.role==="admin"?"role-badge--admin":u.role==="user"?"role-badge--member":"")+'">'+role.toUpperCase()+'</span><span class="op-chip">'+(u.email_verified?"EMAIL VERIFIED":"EMAIL UNVERIFIED")+'</span><span class="op-chip '+(restricted?"restricted":"")+'">'+(restricted?(u.restriction_type==="ban"?"BANNED":"SUSPENDED"):"ACTIVE")+'</span><span class="op-chip">SINCE '+DRMUtils.esc(date)+'</span>';
  sections=messageSection+'<section class="op-section"><h3>ROLE & ACCESS</h3>'+roleActions+'</section><section class="op-section"><h3>ACCOUNT</h3>'+action("details","▤","Account Details")+action("activity","◷","Most Active Hours")+action("copy","▢","Copy Email Address")+'</section><section class="op-section"><h3>SECURITY & CONTROL</h3>'+securityActions+'</section>';
 }else{
  meta='<span class="op-chip role-badge '+(u.role==="owner"?"role-badge--owner":u.role==="moderator"?"role-badge--moderator":u.role==="admin"?"role-badge--admin":u.role==="user"?"role-badge--member":"")+'">'+role.toUpperCase()+'</span><span class="op-chip">ONLINE NOW</span>';
  sections=messageSection;
 }
 host.innerHTML='<div class="op-drawer-profile"><span class="op-drawer-avatar">'+avatar+'</span><div><strong>'+DRMUtils.esc(displayName)+'</strong><small>'+DRMUtils.esc(isOwner?(u.email||u.username||""):"Online now")+'</small></div></div><div class="op-drawer-meta">'+meta+'</div>'+sections;
 const drawer=$("#opUserDrawer");clearTimeout(drawerCloseTimer);drawer._closing=false;if(drawer.getAnimations)drawer.getAnimations().forEach(a=>a.cancel());drawer.hidden=false;drawer.inert=false;drawer.classList.remove("is-closing");drawer.classList.add("is-open");drawer.setAttribute("aria-hidden","false");overlayState.drawerClosing=false;overlayState.drawer=true;overlayState.restrictionHandoff=false;syncOverlayLifecycle();syncSourceHighlight();$("#opDrawerClose").focus({preventScroll:true});
 /* Signup dialog animation (Patel, 700ms open): copied exactly. */
 if(drawer.animate){drawer.animate([{opacity:0,transform:"translate(-50%,-50%) translateY(22px) scale(.965)"},{opacity:1,transform:"translate(-50%,-50%) translateY(0) scale(1)"}],{duration:700,easing:"cubic-bezier(.16,1,.3,1)",fill:"both"});}
}
function closeDrawer(){const drawer=$("#opUserDrawer");if(!drawer.classList.contains("is-open")||drawer._closing)return;drawer._closing=true;drawer.setAttribute("aria-hidden","true");drawer.inert=true;overlayState.drawer=false;overlayState.drawerClosing=true;syncOverlayLifecycle();selectedUser=null;document.querySelectorAll(".op-row.is-source-highlight").forEach(row=>row.classList.remove("is-source-highlight"));
 /* Signup dialog animation (Patel, 350ms close): copied exactly. */
 const finish=()=>{drawer.classList.remove("is-open");drawer.hidden=true;drawer._closing=false;finishDrawerClose();};
 if(!drawer.animate){finish();return;}
 const animation=drawer.animate([{opacity:1,transform:"translate(-50%,-50%) translateY(0) scale(1)"},{opacity:0,transform:"translate(-50%,-50%) translateY(14px) scale(.975)"}],{duration:350,easing:"cubic-bezier(.4,0,1,1)",fill:"forwards"});
 animation.onfinish=finish;}

function restrictedAccounts(type){return accountUsers.filter(u=>u.restriction_type===type&&isRestricted(u)).sort((a,b)=>Number(b.created_at||0)-Number(a.created_at||0))}
/* ================= SECTION: Restrictions (Block List) ================= */
function renderRestrictions(){
 const banned=restrictedAccounts("ban"),suspended=restrictedAccounts("suspend");
 $("#opBannedCount").textContent=banned.length.toLocaleString();
 $("#opSuspendedCount").textContent=suspended.length.toLocaleString();
 const rows=restrictionView==="ban"?banned:suspended,kind=restrictionView==="ban"?"BANNED":"SUSPENDED";
 $("#opRestrictionsList").setAttribute("aria-labelledby",restrictionView==="ban"?"opBannedTab":"opSuspendedTab");
 $("#opRestrictionsList").innerHTML=rows.length?rows.map(u=>{
  const name=String(u.name||u.username||u.email||"User account").trim();
  const detail=restrictionView==="suspend"&&u.restriction_expires_at?"Access restores "+new Date(Number(u.restriction_expires_at)*1000).toLocaleString():String(u.restriction_reason||"Permanent restriction");
  return '<button type="button" class="op-restricted-row" data-restricted-user-id="'+DRMUtils.esc(u.id)+'"><span class="op-restricted-avatar"><img src="'+DRMUtils.esc(u.avatar_url||"/assets/icons/default-avatar.svg")+'" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'"></span><span class="op-restricted-copy"><strong>'+DRMUtils.esc(name)+'</strong><small>'+DRMUtils.esc(u.email||u.username||"")+'</small><small class="op-restricted-detail">'+DRMUtils.esc(detail)+'</small></span><span class="op-restricted-status '+restrictionView+'">'+kind+'</span><span class="op-row-arrow" aria-hidden="true">›</span></button>';
 }).join(""):'<div class="op-state">No '+(restrictionView==="ban"?"Banned":"Suspended")+' accounts found.</div>';
}
function openRestrictionsModal(){
 const modal=$("#opRestrictionsModal");if(!modal)return;
 clearTimeout(restrictionCloseTimer);restrictionsReturnFocus=$("#opRestrictionsOpen");overlayState.restrictionsClosing=false;overlayState.restrictionHandoff=false;overlayState.restrictions=true;restrictionView="ban";
 syncRestrictionTabs();renderRestrictions();modal.hidden=false;modal.inert=false;modal.classList.remove("is-closing","is-opening");modal.classList.add("is-open","is-opening");
 setTimeout(()=>modal.classList.remove("is-opening"),450);modal.setAttribute("aria-hidden","false");syncOverlayLifecycle();$("#opRestrictionsClose").focus({preventScroll:true});
}
function closeRestrictionsModal(keepBackdrop=false){
 const modal=$("#opRestrictionsModal");if(!modal?.classList.contains("is-open"))return;
 modal.classList.remove("is-open","is-opening");modal.classList.add("is-closing");modal.setAttribute("aria-hidden","true");modal.inert=true;if(keepBackdrop)drawerReturnFocus=restrictionsReturnFocus;
 overlayState.restrictions=false;overlayState.restrictionsClosing=true;overlayState.restrictionHandoff=Boolean(keepBackdrop);syncOverlayLifecycle();clearTimeout(restrictionCloseTimer);restrictionCloseTimer=setTimeout(finishRestrictionsClose,390);
}
/* ---- Details + activity ---- */
function detailRows(u){const d=new Date(Number(u.created_at)<1e12?Number(u.created_at)*1000:Number(u.created_at)),restriction=isRestricted(u)?(u.restriction_type==="ban"?"Permanently banned":u.restriction_expires_at?new Date(Number(u.restriction_expires_at)*1000).toLocaleString():"Suspended"):"None";return [["Email",u.email||"—"],["Username",u.username||"—"],["Role",String(u.role||"").toUpperCase()],["Account created",Number.isNaN(d.getTime())?"Unavailable":d.toLocaleString()],["Email status",u.email_verified?"Verified":"Unverified"],["Account restriction",restriction],["Restriction reason",u.restriction_reason||"—"]]}
function showDetails(u){$("#opDialogTitle").textContent="Account Details";$("#opDialogBody").innerHTML=detailRows(u).map(([k,v])=>'<div class="op-detail-row"><span>'+DRMUtils.esc(k)+'</span><strong>'+DRMUtils.esc(v)+'</strong></div>').join("");$("#opUserDialog").showModal();overlayState.dialog=true;syncOverlayLifecycle()}
async function showActivity(u){$("#opDialogTitle").textContent="Most Active Hours";$("#opDialogBody").innerHTML='<p class="op-state">Loading activity history…</p>';$("#opUserDialog").showModal();overlayState.dialog=true;syncOverlayLifecycle();try{const data=await api("admin/users/"+encodeURIComponent(u.id)+"/activity"),counts=Array(24).fill(0);for(const item of data.hours||[]){const hour=new Date(Number(item.hour_start)*1000).getHours();counts[hour]++}const max=Math.max(0,...counts),peak=counts.indexOf(max),label=h=>{const d=new Date();d.setHours(h,0,0,0);return d.toLocaleTimeString([],{hour:"numeric",hour12:true})};if(!max){$("#opDialogBody").innerHTML='<p class="op-state">This account has no hourly activity history yet.</p>';return}$("#opDialogBody").innerHTML='<div class="op-activity-summary"><span>Most observed hour</span><strong>'+label(peak)+'</strong><small>'+max+' active-hour records in the last 90 days</small></div><div class="op-activity-bars">'+counts.map((n,h)=>'<div class="op-activity-row"><span>'+label(h)+'</span><div class="op-activity-track"><i style="width:'+(max?Math.round(n/max*100):0)+'%"></i></div><b>'+n+'</b></div>').join("")+'</div><p class="op-activity-note">Each record means activity was detected at least once in that hour; This is not screen time or continuous usage time.</p>'}catch(e){$("#opDialogBody").innerHTML='<p class="op-state error">'+DRMUtils.esc(e.message)+'</p>'}}
/* ================= SECTION: Account actions ================= */
/* In-page confirm (2026-12-12): the native confirm()/prompt() dialogs never reach the user in this
   browser — they are dismissed silently, so every role/security action died with no feedback.
   This uses the page's own #opUserDialog instead and resolves {ok, reason}. */
let confirmResolve=null;
function identityHtml(u){
  if(!u)return "";
  const name=String(u.name||u.username||u.email||"User account").trim()||"User account";
  const created=new Date(Number(u.created_at)<1e12?Number(u.created_at)*1000:Number(u.created_at));
  const since=Number.isNaN(created.getTime())?"":" · Member since "+created.getFullYear();
  const sub=u.username?"@"+u.username+since:(u.email||"");
  return '<div class="op-confirm-identity"><span class="op-confirm-avatar"><img src="'+DRMUtils.esc(u.avatar_url||"/assets/icons/default-avatar.svg")+'" alt="" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'"></span><div><b>'+DRMUtils.esc(name)+'</b>'+(sub?'<small>'+DRMUtils.esc(sub)+'</small>':"")+'</div></div>';
}
function handleOf(u){return u&&u.username?"@"+u.username:String((u&&(u.name||u.email))||"this user");}
function confirmAction({title,text,confirmLabel="Confirm",danger=false,reason=false,identity=null}){
  return new Promise(res=>{
    confirmResolve=res;
    $("#opDialogTitle").textContent=title;
    $("#opDialogBody").innerHTML=identityHtml(identity)+'<p class="op-confirm-text">'+DRMUtils.esc(text)+'</p>'+(reason?'<label class="op-confirm-reason">Reason (optional)<input id="opConfirmReason" type="text" maxlength="500" placeholder="Optional reason"></label>':"")+'<div class="op-confirm-btns"><button type="button" class="op-confirm-cancel" data-confirm="0">Cancel</button><button type="button" class="op-confirm-ok'+(danger?" danger":"")+'" data-confirm="1">'+DRMUtils.esc(confirmLabel)+'</button></div>';
    const d=$("#opUserDialog");
    if(!d.open)d.showModal();
    overlayState.dialog=true;syncOverlayLifecycle();
  });
}
async function changeRole(u,role){const h=handleOf(u),demote=u.role==="moderator"&&role==="admin";const labels={admin:(demote?"Move ":"Make ")+h+(demote?" from Moderator to Admin?":" an Admin?"),moderator:"Make "+h+" a Moderator? A Moderator can approve pending cards.",user:"Remove "+h+"'s Admin/Moderator permission?"};const c=await confirmAction({identity:u,title:role==="admin"?(demote?"Demote to Admin":"Promote to Admin"):role==="moderator"?"Promote to Moderator":"Remove access",text:labels[role]||"Change the role?",confirmLabel:role==="user"?"Remove "+h+" access":(demote?"Demote ":"Promote ")+h+" to "+(role==="admin"?"Admin":"Moderator")});if(!c.ok)return;await api("admin/users/"+encodeURIComponent(u.id),{method:"PATCH",body:JSON.stringify({role})});notice(role==="moderator"?"Moderator permission granted.":role==="admin"?"Admin permission granted.":"Admin/Moderator permission removed.");await loadUsers()}
async function revokeSessions(u){const h=handleOf(u);const c=await confirmAction({identity:u,title:"Revoke sessions",text:"Revoke all active login sessions for "+h+"? They will have to log in again next time.",confirmLabel:"Revoke "+h+" sessions",danger:true});if(!c.ok)return;const r=await api("admin/users/"+encodeURIComponent(u.id),{method:"PATCH",body:JSON.stringify({action:"revoke_sessions"})});notice("Active sessions revoked ("+Number(r.revokedSessions||0)+")।")}
async function restrictUser(u,action){const h=handleOf(u);const labels={suspend:h+" will be suspended for 24 hours and all active sessions will be revoked.",ban:h+" will be permanently banned. They will no longer be able to log in; their content/data will not be deleted.",restore:"The suspension/ban on "+h+" will be lifted."};const first=await confirmAction({identity:u,title:action==="suspend"?"Suspend account":action==="ban"?"Ban account":"Restore access",text:labels[action]||"Continue?",confirmLabel:action==="restore"?"Restore "+h:action==="suspend"?"Suspend "+h+" 24 hours":"Ban "+h,danger:action!=="restore",reason:action==="suspend"||action==="ban"});if(!first.ok)return;if(action==="ban"){const second=await confirmAction({identity:u,title:"Ban account",text:"This is a permanent ban. Are you sure you want to ban "+h+"?",confirmLabel:"Ban "+h,danger:true});if(!second.ok)return;}const reason=first.reason||"";const payload={action:action==="suspend"?"suspend_24h":action==="ban"?"ban_permanent":"restore_access",reason};const result=await api("admin/users/"+encodeURIComponent(u.id),{method:"PATCH",body:JSON.stringify(payload)});await loadUsers();if(action==="suspend"&&result.emailNotification==="failed")notice("The account was suspended, but the email could not be sent. Check the mailer configuration.");else notice(action==="suspend"?"Account suspended for 24 hours.":action==="ban"?"Account permanently banned.":"Account access restored.")}
function openMessageComposer(u){
 const name=String(u.name||u.username||"User").trim();
 $("#opDialogTitle").textContent="Message "+name;
 $("#opDialogBody").innerHTML='<p class="op-confirm-text">Send a private message to '+DRMUtils.esc(name)+'.</p><label class="op-confirm-reason">Message<textarea id="opMessageBody" rows="4" maxlength="2000" placeholder="Write your message\u2026"></textarea></label><div class="op-confirm-btns"><button type="button" class="op-confirm-cancel" data-msg-cancel="1">Cancel</button><button type="button" class="op-confirm-ok" id="opMessageSend">Send</button></div>';
 const d=$("#opUserDialog");if(!d.open)d.showModal();overlayState.dialog=true;syncOverlayLifecycle();
 const box=$("#opMessageBody");box.focus();
 $("#opMessageSend").onclick=async()=>{
  const body=box.value.trim();
  if(!body){box.focus();return;}
  $("#opMessageSend").disabled=true;
  try{await api("messages",{method:"POST",body:JSON.stringify({recipient_id:u.id,body})});d.close();notice("Message sent to "+name+".");}
  catch(e){notice(e.message);$("#opMessageSend").disabled=false;}
 };
}
async function handleDrawerAction(action){const u=selectedUser;if(!u)return;closeDrawer();setTimeout(async()=>{try{if(action==="details")showDetails(u);else if(action==="activity")await showActivity(u);else if(action==="copy"){await navigator.clipboard.writeText(u.email||"");notice("Email address copied.")}else if(action==="message"){if(typeof window.msgDockOpen==="function"&&!(opViewer&&String(opViewer.id)===String(u.id)))window.msgDockOpen(u.id,String(u.name||u.username||u.email||"User").trim()||"User",u.avatar_url||"",u.role||"");else if(opViewer&&String(opViewer.id)===String(u.id))notice("This is you.");else openMessageComposer(u);}else if(action==="promote")await changeRole(u,"admin");else if(action==="promote-mod")await changeRole(u,"moderator");else if(action==="demote")await changeRole(u,"user");else if(action==="demote-mod")await changeRole(u,"admin");else if(action==="remove-mod")await changeRole(u,"user");else if(action==="revoke")await revokeSessions(u);else if(["suspend","ban","restore"].includes(action))await restrictUser(u,action)}catch(e){notice(e.message);try{await loadUsers()}catch{}}},390)}
/* ================= SECTION: Init + event listeners ================= */
async function ensureInit(){
 try{
  const status=await api("auth/status");
  if(!status.configured)throw new Error("Admin system is not configured.");
  const me=await api("auth/me");
  if(!me.authenticated)throw new Error("Please sign in first.");
  if(opReady&&opViewer&&String(opViewer.id)===String(me.user.id)&&opViewer.role===me.user.role)return true;
  /* Identity or role changed without reload: drop the previous
     viewer's list before showing this viewer's. */
  latestUsers=[];accountUsers=[];selectedUser=null;
  opViewer=me.user;
  isStaff=["owner","admin","moderator"].includes(me.user.role);
  isOwner=me.user.role==="owner";
  $("#opRestrictionsOpen").hidden=!isOwner;
  const k=$("#opDrawerKicker");if(k)k.textContent=isOwner?"ACCOUNT CONTROL / OWNER":"ACCOUNT";
  const foot=$("#opFootnote");
  if(foot)foot.textContent=isStaff?"Presence refreshes automatically · Online window 30 seconds":"People you follow who are active now · refreshes automatically";
  opReady=true;
  await loadUsers();
  return true;
 }catch(e){
  opReady=false;
  $("#opList").innerHTML='<div class="op-state error">'+DRMUtils.esc(e.message)+'</div>';
  $("#opCount").textContent="—";$("#opUpdated").textContent="";
  return false;
 }
}
$("#opList").addEventListener("click",e=>{
 const more=e.target.closest("[data-account-user-id]");
 if(more){e.stopPropagation();const id=more.dataset.accountUserId,drawer=$("#opUserDrawer"),sameUser=drawer?.classList.contains("is-open")&&String(selectedUser?.id)===String(id);drawerReturnFocus=more;if(sameUser)closeDrawer();else openDrawer(id);return;}
 const main=e.target.closest("[data-message-user-id]");if(!main?.dataset.messageUserId)return;
 const id=main.dataset.messageUserId,u=latestUsers.find(x=>String(x.id)===String(id));
 if(!u){notice("This user could not be found.");return}
 if(opViewer&&String(opViewer.id)===String(id)){notice("This is you.");return}
 if(typeof window.msgDockOpen!=="function"){notice("Messages are not ready yet.");return}
 const name=String(u.name||u.username||u.email||"User").trim()||"User";
 window.msgDockOpen(id,name,u.avatar_url||"",u.role||"");
});
$("#opDrawerBody").addEventListener("click",e=>{const b=e.target.closest("[data-action]");if(b)handleDrawerAction(b.dataset.action)});

$("#opDrawerClose").addEventListener("click",closeDrawer);
$("#opRestrictionsOpen").addEventListener("click",openRestrictionsModal);
$("#opRestrictionsClose").addEventListener("click",()=>closeRestrictionsModal());
$("#opRestrictionsModal").addEventListener("click",e=>{
 const tab=e.target.closest("[data-restriction-view]");
 if(tab){restrictionView=tab.dataset.restrictionView;syncRestrictionTabs();renderRestrictions();return}
 const row=e.target.closest("[data-restricted-user-id]");
 if(row){const id=row.dataset.restrictedUserId;closeRestrictionsModal(true);setTimeout(()=>openDrawer(id),390)}
});
$("#opDrawerBackdrop").addEventListener("click",()=>{if($("#opRestrictionsModal").classList.contains("is-open"))closeRestrictionsModal();else closeDrawer()});
$("#opRestrictionsModal").addEventListener("keydown",e=>{
 const current=e.target.closest(".op-restriction-tab");if(!current)return;
 const tabs=[...document.querySelectorAll(".op-restriction-tab")],index=tabs.indexOf(current);
 let next=null;
 if(e.key==="ArrowRight"||e.key==="ArrowDown")next=tabs[(index+1)%tabs.length];
 else if(e.key==="ArrowLeft"||e.key==="ArrowUp")next=tabs[(index-1+tabs.length)%tabs.length];
 else if(e.key==="Home")next=tabs[0];else if(e.key==="End")next=tabs[tabs.length-1];
 if(next){e.preventDefault();next.focus();next.click()}
});
document.addEventListener("keydown",e=>{
 if(!opOpen)return;
 if(e.key==="Tab"){
  if(overlayState.restrictions){trapOverlayTab(e,$("#opRestrictionsModal"));return}
  if(overlayState.drawer){trapOverlayTab(e,$("#opUserDrawer"));return}
 }
 if(e.key==="Escape"){
  if($("#opRestrictionsModal").classList.contains("is-open"))closeRestrictionsModal();
  else if($("#opUserDrawer").classList.contains("is-open"))closeDrawer();
 }
});

$("#opDialogClose").addEventListener("click",()=>$("#opUserDialog").close());
$("#opDialogBody").addEventListener("click",e=>{if(e.target.closest("[data-msg-cancel]")){$("#opUserDialog").close();return;}const b=e.target.closest("[data-confirm]");if(!b||!confirmResolve)return;const ok=b.dataset.confirm==="1";const reason=$("#opConfirmReason")?.value.trim().slice(0,500)||"";const res=confirmResolve;confirmResolve=null;res({ok,reason});$("#opUserDialog").close();});
$("#opUserDialog").addEventListener("close",()=>{if(confirmResolve){const res=confirmResolve;confirmResolve=null;res({ok:false,reason:""});}});$("#opUserDialog").addEventListener("close",()=>{overlayState.dialog=false;syncOverlayLifecycle();if(!overlayState.drawer&&!overlayState.drawerClosing&&!overlayState.restrictions&&!overlayState.restrictionsClosing){focusIfAvailable(drawerReturnFocus);drawerReturnFocus=null}});$("#opUserDialog").addEventListener("click",e=>{if(e.target===$("#opUserDialog"))$("#opUserDialog").close()});

/* ================= SECTION: Panel open/close (homepage wiring) ================= */
async function open(){opOpen=true;const ok=await ensureInit();if(!ok||!opOpen)return;try{await loadUsers()}catch(e){notice(e.message)}clearInterval(refreshTimer);refreshTimer=setInterval(()=>{if(opOpen)loadUsers().catch(e=>{$("#opUpdated").textContent="UPDATE FAILED";notice(e.message)})},10000);}
function close(){opOpen=false;clearInterval(refreshTimer);refreshTimer=null;if($("#opRestrictionsModal")?.classList.contains("is-open"))closeRestrictionsModal();if($("#opUserDrawer")?.classList.contains("is-open"))closeDrawer();const d=$("#opUserDialog");if(d?.open)d.close();}
function setQuery(q){opQuery=String(q||"");if(opReady)render();}
window.DRMOnlinePeople={open,close,setQuery,isOpen:()=>opOpen};
})();
