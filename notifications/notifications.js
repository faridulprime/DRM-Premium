/* Notifications: bell panel, polling, approve/reject. Uses $, esc, msgPanelOpen, msgToast from homepage.js (loaded before this file). */
let notifCache=[],notifFilter="all",notifPoll=null;
function notifTime(t){const d=Date.now()-Number(t||0);if(d<6e4)return"Just now";if(d<36e5)return Math.floor(d/6e4)+"m ago";if(d<864e5)return Math.floor(d/36e5)+"h ago";return Math.floor(d/864e5)+"d ago";}
function notifBadge(n){const b=$("#notificationBadge");if(!b)return;b.hidden=!n;b.textContent=n>9?"9+":String(n);}
async function loadNotifications(){try{const r=await fetch("/api/notifications",{credentials:"same-origin"});if(!r.ok)return;const d=await r.json();notifCache=d.notifications||[];notifBadge(d.unread||0);renderNotifications();}catch(e){}}
function notifActions(n){if(n.type!=="pending_upload"||n.approval_status!=="pending")return"";return '<div class="notif-actions"><button type="button" class="notif-btn notif-approve" data-notif-approve="'+esc(n.video_id)+'">Approve</button><button type="button" class="notif-btn notif-reject" data-notif-reject="'+esc(n.video_id)+'">Reject</button></div>';}
function notifRow(n){const head=n.type==="pending_upload"?"New upload awaiting approval":n.type==="approved"?"Upload approved":n.type==="follow"?"New follower":"Upload rejected";
 return '<div class="notif-row'+(n.read_at?"":" is-unread")+'">'
 +(n.thumbnail_url?'<img class="notif-poster" loading="lazy" decoding="async" src="'+esc(n.thumbnail_url)+'" alt="">':'<span class="notif-poster notif-poster-empty">'+(n.type==="follow"?"👤":"")+'</span>')
 +'<div class="notif-main"><div class="notif-text"><strong>'+esc(head)+'</strong>'+(n.actor_username?' · @'+esc(n.actor_username):"")+'</div>'
 +(n.type==="follow"&&n.actor_username?'<a class="notif-title" href="/'+encodeURIComponent(n.actor_username)+'">'+esc(n.body||n.title)+'</a>':'<button type="button" class="notif-title" data-notif-open="'+esc(n.id)+'">'+esc(n.video_title||n.title)+'</button>')
 +'<div class="notif-meta">'+esc([n.category,n.release_date,n.rating?"★ "+n.rating:"",n.actor_name].filter(Boolean).join(" · "))+'</div>'
 +'<div class="notif-time">'+notifTime(n.created_at)+'</div>'+notifActions(n)+'</div>'
 +(n.read_at?"":'<span class="notif-dot"></span>')+'</div>';}
function renderNotifications(){const list=$("#notificationList");if(!list)return;const rows=notifCache.filter(n=>notifFilter==="all"||!n.read_at);
 const fa=$("#notifFilterAll"),fu=$("#notifFilterUnread");if(fa)fa.classList.toggle("is-active",notifFilter==="all");if(fu)fu.classList.toggle("is-active",notifFilter==="unread");
 if(!rows.length){list.innerHTML='<div class="notif-empty"><p>You have no notifications</p></div>';return;}
 const fresh=rows.filter(n=>!n.read_at),earlier=rows.filter(n=>n.read_at);
 list.innerHTML=(fresh.length?'<div class="notif-section"><span>New</span></div>'+fresh.map(notifRow).join(""):"")
 +(earlier.length?'<div class="notif-section"><span>Earlier</span></div>'+earlier.map(notifRow).join(""):"");}
async function notifVerdict(id,act){try{const r=await fetch("/api/moderation/"+act,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Failed");msgToast(act==="approve"?"Approved — the card is now live.":"Rejected.");$("#notifDetail").hidden=true;loadNotifications();}catch(e){msgToast(e.message||"Something went wrong.");}}
function openNotifDetail(n){const d=$("#notifDetail"),b=$("#notifDetailBody");if(!d||!b)return;
 b.innerHTML='<div class="notif-detail-top">'+(n.thumbnail_url?'<img class="notif-detail-poster" loading="lazy" decoding="async" src="'+esc(n.thumbnail_url)+'" alt="">':"")
 +'<div class="notif-detail-main"><h3>'+esc(n.video_title||n.title)+'</h3>'
 +'<div class="notif-detail-meta">'+esc([n.category,n.release_date,n.rating?"★ "+n.rating:"",n.actor_name].filter(Boolean).join(" · "))+'<br>Uploaded by @'+esc(n.actor_username||"unknown")+'<br>Status: '+esc(n.approval_status||"—")+'<br>'+notifTime(n.created_at)+'</div></div>'
 +'<button type="button" id="notifDetailClose" aria-label="Close">✕</button></div>'
 +notifActions(n);
 d.hidden=false;$("#notifDetailClose").onclick=()=>{d.hidden=true;};}
document.addEventListener("click",async e=>{
 const ap=e.target.closest("[data-notif-approve]"),rj=e.target.closest("[data-notif-reject]"),op=e.target.closest("[data-notif-open]");
 if(ap){e.stopPropagation();notifVerdict(ap.dataset.notifApprove,"approve");return;}
 if(rj){e.stopPropagation();notifVerdict(rj.dataset.notifReject,"reject");return;}
 if(op){const n=notifCache.find(x=>x.id===op.dataset.notifOpen);if(n){openNotifDetail(n);if(!n.read_at){fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:n.id})}).then(loadNotifications);}}return;}
 if(e.target.id==="notifFilterAll"){notifFilter="all";renderNotifications();return;}
 if(e.target.id==="notifFilterUnread"){notifFilter="unread";renderNotifications();return;}
 if(e.target.id==="notifDetail"){$("#notifDetail").hidden=true;return;}
});
$("#notificationButton")?.addEventListener("click",e=>{e.stopPropagation();const p=$("#notificationPanel");if(p){if(p.hidden){msgPanelOpen(false);loadNotifications();}p.hidden=!p.hidden;e.currentTarget.classList.toggle("open",!p.hidden);}});document.addEventListener("click",e=>{const p=$("#notificationPanel");if(p&&!p.hidden&&!e.target.closest("#notificationPanel")&&!e.target.closest("#notifDetail"))p.hidden=true;});
setInterval(()=>{if(window.__currentUser)loadNotifications();},15000);


$("#notificationOptions")?.addEventListener("click",e=>{e.stopPropagation();const m=$("#notificationOptionsMenu");if(m)m.hidden=!m.hidden;});$("#notificationOptionsMenu")?.addEventListener("click",e=>{const b=e.target.closest("[data-nopt]");if(!b)return;$("#notificationOptionsMenu").hidden=true;if(b.dataset.nopt==="read"){fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({all:true})}).then(()=>{loadNotifications();msgToast("All notifications marked as read.");});}else msgToast(b.dataset.nopt==="settings"?"Notification settings are coming soon.":"Notifications");});

$("#notificationClose")?.addEventListener("click",e=>{e.stopPropagation();const p=$("#notificationPanel");if(p)p.hidden=true;$("#notificationButton")?.classList.remove("open");});
