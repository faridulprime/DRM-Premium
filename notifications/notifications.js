/* Notifications: bell panel, polling, approve/reject. Self-contained so any
   page can reuse it (homepage + public profile); on the homepage it still
   closes the Messenger panel and toasts through homepage.js helpers. */
const notif$=s=>document.querySelector(s);
const notifEsc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function notifToast(text){if(typeof msgToast==="function")msgToast(text);else if(window.DRMToast)DRMToast.show(text,/fail|wrong|error|something went/i.test(text)?"error":"success");}
let notifCache=[],notifFilter="all",notifPoll=null,notifQuery="";
function notifTime(t){const d=Date.now()-Number(t||0);if(d<6e4)return"Just now";if(d<36e5)return Math.floor(d/6e4)+"m";if(d<864e5)return Math.floor(d/36e5)+"h";if(d<6048e5)return Math.floor(d/864e5)+"d";return new Date(Number(t||0)).toLocaleDateString("en-US",{month:"short",day:"numeric"});}
function notifPref(k){try{const v=window.DRMSettings?window.DRMSettings.get(k):undefined;return v===undefined?true:!!v;}catch(e){return true;}}
function notifBadge(n){const b=notif$("#notificationBadge");if(!b)return;b.hidden=!n||!notifPref("notifBadge");b.textContent=n?(n>9?"9+":String(n)):"";}
async function loadNotifications(){if(document.querySelector(".notif-row-menu:not([hidden])"))return true;try{const r=await fetch("/api/notifications",{credentials:"same-origin"});if(!r.ok)return false;const d=await r.json();notifCache=d.notifications||[];notifBadge(d.unread||0);renderNotifications();const b=notif$("#notificationButton");if(b&&b.hasAttribute("data-notif-auto")){b.hidden=false;if(!window.__currentUser)window.__currentUser={};}return true;}catch(e){return false;}}
function notifActions(n){if(n.type!=="pending_upload"||n.approval_status!=="pending")return"";return '<div class="notif-actions"><button type="button" class="notif-btn notif-approve" data-notif-approve="'+notifEsc(n.video_id)+'">Approve</button><button type="button" class="notif-btn notif-reject" data-notif-reject="'+notifEsc(n.video_id)+'">Reject</button></div>';}
function notifBadgeIcon(n){const m={follow:["#0866ff","M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5z"],pending_upload:["#f5a623","M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5h-2v6l5 3 1-1.7-4-2.3V7z"],approved:["#31a24c","M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.2 14.6-4-4 1.7-1.7 2.3 2.3 5.7-5.7 1.7 1.7-7.4 7.4z"],rejected:["#e41e3f","M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.3 12.9-1.4 1.4L12 13.4l-2.9 2.9-1.4-1.4L10.6 12 7.7 9.1l1.4-1.4L12 10.6l2.9-2.9 1.4 1.4L13.4 12l2.9 2.9z"]};const b=m[n.type]||m.pending_upload;return '<span class="notif-avatar-badge" style="background:'+b[0]+'"><svg viewBox="0 0 24 24" width="13" height="13" fill="#fff" aria-hidden="true"><path d="'+b[1]+'"/></svg></span>';}
function notifRow(n){const head=n.type==="pending_upload"?"New upload awaiting approval":n.type==="approved"?"Upload approved":n.type==="follow"?"New follower":"Upload rejected";
 return '<div class="notif-row'+(n.read_at?"":" is-unread")+'">'
 +'<span class="notif-avatar">'+(n.thumbnail_url?'<img class="notif-poster" loading="lazy" decoding="async" src="'+notifEsc(n.thumbnail_url)+'" alt="">':(n.actor_id?'<img class="notif-poster" loading="lazy" decoding="async" src="'+notifEsc(n.actor_avatar_url||"/assets/icons/default-avatar.svg")+'" alt="" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">':'<span class="notif-poster notif-poster-empty">🔔</span>'))+notifBadgeIcon(n)+'</span>'
 +'<div class="notif-main"><div class="notif-text"><strong>'+notifEsc(n.actor_username?'@'+n.actor_username:head)+'</strong> '
 +(n.type==="follow"&&n.actor_username?'<a class="notif-title" href="/'+encodeURIComponent(n.actor_username)+'">'+notifEsc(n.body||n.title||'followed you')+'</a>':'<button type="button" class="notif-title" data-notif-open="'+notifEsc(n.id)+'">'+notifEsc((n.actor_username?head.toLowerCase()+": ":"")+ (n.video_title||n.title))+'</button>')
 +'</div>'
 +(n.category||n.rating?'<div class="notif-meta">'+notifEsc([n.category,n.rating?"★ "+n.rating:""].filter(Boolean).join(" · "))+'</div>':"")
 +'<div class="notif-time">'+notifTime(n.created_at)+'</div>'+notifActions(n)+'</div>'
 +(n.read_at?"":'<span class="notif-dot"></span>')
 +'<button type="button" class="notif-row-more" data-notif-more="'+notifEsc(n.id)+'" aria-label="Notification options">•••</button>'
 +'<div class="notif-row-menu" hidden>'+(n.read_at?"":'<button type="button" data-notif-read="'+notifEsc(n.id)+'">Mark as read</button>')+'<button type="button" data-notif-open="'+notifEsc(n.id)+'">Open</button></div></div>';}
function renderNotifications(){const list=notif$("#notificationList");if(!list)return;const q=notifQuery.trim().toLowerCase();const rows=notifCache.filter(n=>(notifFilter==="all"||!n.read_at)&&(!q||[n.title,n.video_title,n.body,n.actor_username,n.actor_name,n.category].filter(Boolean).join(" ").toLowerCase().includes(q)));
 const fa=notif$("#notifFilterAll"),fu=notif$("#notifFilterUnread");if(fa)fa.classList.toggle("is-active",notifFilter==="all");if(fu)fu.classList.toggle("is-active",notifFilter==="unread");
 if(!rows.length){list.innerHTML='<div class="notif-empty"><p>'+(q?'No notifications match your search':'You have no notifications')+'</p></div>';return;}
 const fresh=rows.filter(n=>!n.read_at),earlier=rows.filter(n=>n.read_at);
 list.innerHTML=(fresh.length?'<div class="notif-section"><span>New</span><button type="button" class="notif-seeall" data-notif-seeall>See all</button></div>'+fresh.map(notifRow).join(""):"")
 +(earlier.length?'<div class="notif-section"><span>Earlier</span></div>'+earlier.map(notifRow).join(""):"");}
async function notifVerdict(id,act){try{const r=await fetch("/api/moderation/"+act,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Failed");notifToast(act==="approve"?"Approved — the card is now live.":"Rejected.");notif$("#notifDetail").hidden=true;loadNotifications();}catch(e){notifToast(e.message||"Something went wrong.");}}
function openNotifDetail(n){const d=notif$("#notifDetail"),b=notif$("#notifDetailBody");if(!d||!b)return;
 b.innerHTML='<div class="notif-detail-top">'+(n.thumbnail_url?'<img class="notif-detail-poster" loading="lazy" decoding="async" src="'+notifEsc(n.thumbnail_url)+'" alt="">':"")
 +'<div class="notif-detail-main"><h3>'+notifEsc(n.video_title||n.title||'Notification')+'</h3>'
 +'<div class="notif-detail-meta">'+notifEsc([n.category,n.release_date,n.rating?"★ "+n.rating:"",n.actor_name].filter(Boolean).join(" · "))+'<br>Uploaded by @'+notifEsc(n.actor_username||"unknown")+'<br>Status: '+notifEsc(n.approval_status||"—")+'<br>'+notifTime(n.created_at)+'</div></div>'
 +'<button type="button" id="notifDetailClose" aria-label="Close">✕</button></div>'
 +notifActions(n);
 d.hidden=false;notif$("#notifDetailClose").onclick=()=>{d.hidden=true;};}
document.addEventListener("click",async e=>{
 const ap=e.target.closest("[data-notif-approve]"),rj=e.target.closest("[data-notif-reject]"),op=e.target.closest("[data-notif-open]"),more=e.target.closest("[data-notif-more]"),rd=e.target.closest("[data-notif-read]");
 if(more){e.stopPropagation();const menu=more.parentElement.querySelector(".notif-row-menu");document.querySelectorAll(".notif-row-menu").forEach(m=>{if(m!==menu)m.hidden=true;});if(menu)menu.hidden=!menu.hidden;return;}
 if(rd){e.stopPropagation();fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:rd.dataset.notifRead})}).then(loadNotifications);return;}
 if(ap){e.stopPropagation();notifVerdict(ap.dataset.notifApprove,"approve");return;}
 if(rj){e.stopPropagation();notifVerdict(rj.dataset.notifReject,"reject");return;}
 if(op){const n=notifCache.find(x=>x.id===op.dataset.notifOpen);if(n){openNotifDetail(n);if(!n.read_at){fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:n.id})}).then(loadNotifications);}}return;}
 if(e.target.closest("[data-notif-seeall]")){notifFilter="all";notifQuery="";const inp=notif$("#notificationSearchInput");if(inp)inp.value="";renderNotifications();return;}
 if(e.target.id==="notifFilterAll"){notifFilter="all";renderNotifications();return;}
 if(e.target.id==="notifFilterUnread"){notifFilter="unread";renderNotifications();return;}
 if(e.target.id==="notifDetail"){notif$("#notifDetail").hidden=true;return;}
});
/* Panel anchors to the BELL icon, not the header: on mobile the header
   also holds the audio player below the icon row, and measuring the
   measuring the whole header dropped the panel under the player (owner screenshot
   2026-12-17). Mobile: flush under the icon (no top gap, owner order).
   Desktop: icon bottom + 4px breathing. Fixed positioning measured
   from the icon rect, recomputed on resize/rotate/scroll so the panel
   follows the icon; clamped so it never leaves the viewport top. */
function notifPlacePanel(){const p=notif$("#notificationPanel"),b=notif$("#notificationButton");if(!p)return;if(!b||b.hidden){p.style.top="";p.style.maxHeight="";return;}const r=b.getBoundingClientRect();const gap=window.innerWidth<=760?0:4;const top=Math.max(8,Math.round(r.bottom)+gap);p.style.top=top+"px";p.style.maxHeight="calc(100dvh - "+(top+12)+"px)";}
function notifRePlace(){const p=notif$("#notificationPanel");if(p&&!p.hidden)notifPlacePanel();}
window.addEventListener("resize",notifRePlace);
window.addEventListener("orientationchange",notifRePlace);
window.addEventListener("scroll",notifRePlace,{passive:true});
function notifClosePanel(){const p=notif$("#notificationPanel");if(p)p.hidden=true;if(typeof notifCloseMenus==="function")notifCloseMenus();notif$("#notificationButton")?.classList.remove("open");document.body.classList.remove("notif-fullscreen-open");}
notif$("#notificationButton")?.addEventListener("click",e=>{e.stopPropagation();const p=notif$("#notificationPanel");if(p){if(p.hidden){if(typeof msgPanelOpen==="function")msgPanelOpen(false);loadNotifications();p.hidden=false;notifPlacePanel();e.currentTarget.classList.add("open");document.body.classList.add("notif-fullscreen-open");}else notifClosePanel();}});document.addEventListener("click",e=>{const p=notif$("#notificationPanel");if(p&&!p.hidden&&!e.target.closest("#notificationPanel")&&!e.target.closest("#notifDetail"))notifClosePanel();if(!e.target.closest(".notif-row"))document.querySelectorAll(".notif-row-menu").forEach(m=>m.hidden=true);});
document.addEventListener("keydown",e=>{if(e.key==="Escape")notifClosePanel();});
setInterval(()=>{if(window.__currentUser&&notifPref("notifAutoRefresh"))loadNotifications();},15000);


function notifMarkAll(){fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({all:true})}).then(()=>{loadNotifications();notifToast("All notifications marked as read.");});}
function notifSyncSettings(){document.querySelectorAll("[data-nset]").forEach(b=>b.setAttribute("aria-checked",String(notifPref(b.dataset.nset))));}
function notifCloseMenus(){const m=notif$("#notificationOptionsMenu"),st=notif$("#notificationSettings");if(m)m.hidden=true;if(st)st.hidden=true;notif$("#notificationOptions")?.setAttribute("aria-expanded","false");}
notif$("#notificationOptions")?.addEventListener("click",e=>{e.stopPropagation();const m=notif$("#notificationOptionsMenu");if(!m)return;const open=m.hidden;notifCloseMenus();m.hidden=!open;e.currentTarget.setAttribute("aria-expanded",String(open));});
notif$("#notificationOptionsMenu")?.addEventListener("click",e=>{const b=e.target.closest("[data-nopt]");if(!b)return;notifCloseMenus();
 if(b.dataset.nopt==="read")notifMarkAll();
 else if(b.dataset.nopt==="settings"){notifSyncSettings();const st=notif$("#notificationSettings");if(st)st.hidden=false;}
 else{notifFilter="all";notifQuery="";const inp=notif$("#notificationSearchInput");if(inp)inp.value="";const bar=notif$("#notificationSearch");if(bar)bar.hidden=true;loadNotifications();const list=notif$("#notificationList");if(list)list.scrollTop=0;}});
notif$("#notificationSettings")?.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest("[data-nset]");if(!b)return;const v=!notifPref(b.dataset.nset);if(window.DRMSettings)window.DRMSettings.set(b.dataset.nset,v);b.setAttribute("aria-checked",String(v));if(b.dataset.nset==="notifBadge")loadNotifications();});
notif$("#notificationSettingsBack")?.addEventListener("click",e=>{e.stopPropagation();notifCloseMenus();});
document.addEventListener("click",e=>{if(!e.target.closest("#notificationOptionsMenu")&&!e.target.closest("#notificationSettings")&&!e.target.closest("#notificationOptions"))notifCloseMenus();});
notif$("#notificationMarkAll")?.addEventListener("click",e=>{e.stopPropagation();notifMarkAll();});
notif$("#notificationBack")?.addEventListener("click",e=>{e.stopPropagation();notifClosePanel();});
notif$("#notificationSearchToggle")?.addEventListener("click",e=>{e.stopPropagation();const bar=notif$("#notificationSearch");if(!bar)return;bar.hidden=!bar.hidden;e.currentTarget.setAttribute("aria-expanded",String(!bar.hidden));if(!bar.hidden)notif$("#notificationSearchInput")?.focus();else if(notifQuery){notifQuery="";const inp=notif$("#notificationSearchInput");if(inp)inp.value="";renderNotifications();}});
notif$("#notificationSearchInput")?.addEventListener("input",e=>{notifQuery=e.target.value;renderNotifications();});

notif$("#notificationClose")?.addEventListener("click",e=>{e.stopPropagation();notifClosePanel();});

/* Pages without homepage.js auth wiring opt in with data-notif-auto:
   the bell stays hidden for guests (API 401) and appears when signed in. */
if(notif$("#notificationButton[data-notif-auto]"))loadNotifications();
