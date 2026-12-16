/* Notifications: bell panel, polling, approve/reject. Self-contained so any
   page can reuse it (homepage + public profile); on the homepage it still
   closes the Messenger panel and toasts through homepage.js helpers. */
const notif$=s=>document.querySelector(s);
const notifEsc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function notifToast(text){if(typeof msgToast==="function")msgToast(text);else if(window.DRMToast)DRMToast.show(text,/fail|wrong|error|something went/i.test(text)?"error":"success");}
let notifCache=[],notifFilter="all",notifPoll=null,notifQuery="";
function notifTime(t){const d=Date.now()-Number(t||0);if(window.innerWidth<=760){if(d<6e4)return"Just now";if(d<36e5){const m=Math.floor(d/6e4);return m+(m===1?" minute":" minutes")+" ago";}if(d<864e5){const h=Math.floor(d/36e5);return h+(h===1?" hour":" hours")+" ago";}const dt=new Date(Number(t||0));return dt.toLocaleDateString("en-US",{month:"short",day:"numeric"})+" at "+dt.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});}if(d<6e4)return"Just now";if(d<36e5)return Math.floor(d/6e4)+"m ago";if(d<864e5)return Math.floor(d/36e5)+"h ago";return Math.floor(d/864e5)+"d ago";}
function notifBadge(n){const b=notif$("#notificationBadge");if(!b)return;b.hidden=!n;b.textContent=n?(n>9?"9+":String(n)):"";}
async function loadNotifications(){try{const r=await fetch("/api/notifications",{credentials:"same-origin"});if(!r.ok)return false;const d=await r.json();notifCache=d.notifications||[];notifBadge(d.unread||0);renderNotifications();const b=notif$("#notificationButton");if(b&&b.hasAttribute("data-notif-auto")){b.hidden=false;if(!window.__currentUser)window.__currentUser={};}return true;}catch(e){return false;}}
function notifActions(n){if(n.type!=="pending_upload"||n.approval_status!=="pending")return"";return '<div class="notif-actions"><button type="button" class="notif-btn notif-approve" data-notif-approve="'+notifEsc(n.video_id)+'">Approve</button><button type="button" class="notif-btn notif-reject" data-notif-reject="'+notifEsc(n.video_id)+'">Reject</button></div>';}
function notifRow(n){const head=n.type==="pending_upload"?"New upload awaiting approval":n.type==="approved"?"Upload approved":n.type==="follow"?"New follower":"Upload rejected";
 return '<div class="notif-row'+(n.read_at?"":" is-unread")+'">'
 +(n.thumbnail_url?'<img class="notif-poster" loading="lazy" decoding="async" src="'+notifEsc(n.thumbnail_url)+'" alt="">':'<span class="notif-poster notif-poster-empty">'+(n.type==="follow"?"👤":"")+'</span>')
 +'<div class="notif-main"><div class="notif-text"><strong>'+notifEsc(head)+'</strong>'+(n.actor_username?' · @'+notifEsc(n.actor_username):"")+'</div>'
 +(n.type==="follow"&&n.actor_username?'<a class="notif-title" href="/'+encodeURIComponent(n.actor_username)+'">'+notifEsc(n.body||n.title)+'</a>':'<button type="button" class="notif-title" data-notif-open="'+notifEsc(n.id)+'">'+notifEsc(n.video_title||n.title)+'</button>')
 +'<div class="notif-meta">'+notifEsc([n.category,n.release_date,n.rating?"★ "+n.rating:"",n.actor_name].filter(Boolean).join(" · "))+'</div>'
 +'<div class="notif-time">'+notifTime(n.created_at)+'</div>'+notifActions(n)+'</div>'
 +(n.read_at?"":'<span class="notif-dot"></span>')
 +'<button type="button" class="notif-row-more" data-notif-more="'+notifEsc(n.id)+'" aria-label="Notification options">•••</button>'
 +'<div class="notif-row-menu" hidden>'+(n.read_at?"":'<button type="button" data-notif-read="'+notifEsc(n.id)+'">Mark as read</button>')+'<button type="button" data-notif-open="'+notifEsc(n.id)+'">Open</button></div></div>';}
function renderNotifications(){const list=notif$("#notificationList");if(!list)return;const q=notifQuery.trim().toLowerCase();const rows=notifCache.filter(n=>(notifFilter==="all"||!n.read_at)&&(!q||[n.title,n.video_title,n.body,n.actor_username,n.actor_name,n.category].filter(Boolean).join(" ").toLowerCase().includes(q)));
 const fa=notif$("#notifFilterAll"),fu=notif$("#notifFilterUnread");if(fa)fa.classList.toggle("is-active",notifFilter==="all");if(fu)fu.classList.toggle("is-active",notifFilter==="unread");
 if(!rows.length){list.innerHTML='<div class="notif-empty"><p>'+(q?'No notifications match your search':'You have no notifications')+'</p></div>';return;}
 const fresh=rows.filter(n=>!n.read_at),earlier=rows.filter(n=>n.read_at);
 list.innerHTML=(fresh.length?'<div class="notif-section"><span>New</span></div>'+fresh.map(notifRow).join(""):"")
 +(earlier.length?'<div class="notif-section"><span>Earlier</span></div>'+earlier.map(notifRow).join(""):"");}
async function notifVerdict(id,act){try{const r=await fetch("/api/moderation/"+act,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Failed");notifToast(act==="approve"?"Approved — the card is now live.":"Rejected.");notif$("#notifDetail").hidden=true;loadNotifications();}catch(e){notifToast(e.message||"Something went wrong.");}}
function openNotifDetail(n){const d=notif$("#notifDetail"),b=notif$("#notifDetailBody");if(!d||!b)return;
 b.innerHTML='<div class="notif-detail-top">'+(n.thumbnail_url?'<img class="notif-detail-poster" loading="lazy" decoding="async" src="'+notifEsc(n.thumbnail_url)+'" alt="">':"")
 +'<div class="notif-detail-main"><h3>'+notifEsc(n.video_title||n.title)+'</h3>'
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
 if(e.target.id==="notifFilterAll"){notifFilter="all";renderNotifications();return;}
 if(e.target.id==="notifFilterUnread"){notifFilter="unread";renderNotifications();return;}
 if(e.target.id==="notifDetail"){notif$("#notifDetail").hidden=true;return;}
});
function notifClosePanel(){const p=notif$("#notificationPanel");if(p)p.hidden=true;notif$("#notificationButton")?.classList.remove("open");document.body.classList.remove("notif-fullscreen-open");}
notif$("#notificationButton")?.addEventListener("click",e=>{e.stopPropagation();const p=notif$("#notificationPanel");if(p){if(p.hidden){if(typeof msgPanelOpen==="function")msgPanelOpen(false);loadNotifications();p.hidden=false;e.currentTarget.classList.add("open");document.body.classList.add("notif-fullscreen-open");}else notifClosePanel();}});document.addEventListener("click",e=>{const p=notif$("#notificationPanel");if(p&&!p.hidden&&!e.target.closest("#notificationPanel")&&!e.target.closest("#notifDetail"))notifClosePanel();if(!e.target.closest(".notif-row"))document.querySelectorAll(".notif-row-menu").forEach(m=>m.hidden=true);});
document.addEventListener("keydown",e=>{if(e.key==="Escape")notifClosePanel();});
setInterval(()=>{if(window.__currentUser)loadNotifications();},15000);


function notifMarkAll(){fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({all:true})}).then(()=>{loadNotifications();notifToast("All notifications marked as read.");});}
notif$("#notificationOptions")?.addEventListener("click",e=>{e.stopPropagation();const m=notif$("#notificationOptionsMenu");if(m)m.hidden=!m.hidden;});notif$("#notificationOptionsMenu")?.addEventListener("click",e=>{const b=e.target.closest("[data-nopt]");if(!b)return;notif$("#notificationOptionsMenu").hidden=true;if(b.dataset.nopt==="read")notifMarkAll();else notifToast(b.dataset.nopt==="settings"?"Notification settings are coming soon.":"Notifications");});
notif$("#notificationMarkAll")?.addEventListener("click",e=>{e.stopPropagation();notifMarkAll();});
notif$("#notificationBack")?.addEventListener("click",e=>{e.stopPropagation();notifClosePanel();});
notif$("#notificationSearchToggle")?.addEventListener("click",e=>{e.stopPropagation();const bar=notif$("#notificationSearch");if(!bar)return;bar.hidden=!bar.hidden;e.currentTarget.setAttribute("aria-expanded",String(!bar.hidden));if(!bar.hidden)notif$("#notificationSearchInput")?.focus();else if(notifQuery){notifQuery="";const inp=notif$("#notificationSearchInput");if(inp)inp.value="";renderNotifications();}});
notif$("#notificationSearchInput")?.addEventListener("input",e=>{notifQuery=e.target.value;renderNotifications();});

notif$("#notificationClose")?.addEventListener("click",e=>{e.stopPropagation();notifClosePanel();});

/* Pages without homepage.js auth wiring opt in with data-notif-auto:
   the bell stays hidden for guests (API 401) and appears when signed in. */
if(notif$("#notificationButton[data-notif-auto]"))loadNotifications();
