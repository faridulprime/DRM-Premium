/* Notifications: bell panel, polling, approve/reject. Self-contained so any
   page can reuse it (homepage + public profile); on the homepage it still
   closes the Messenger panel and toasts through homepage.js helpers. */
const notif$=s=>document.querySelector(s);
function notifToast(text){if(typeof msgToast==="function")msgToast(text);else if(window.DRMToast)DRMToast.show(text,/fail|wrong|error|something went/i.test(text)?"error":"success");}
let notifPrevUnread=null,notifPrevAction=null;
let notifCache=[],notifFilter="all",notifPoll=null,notifQuery="",notifVisible=8,notifTotal=0,notifOwnerId=undefined;
/* 8A Honest Label (gallery uiux-errors-10h): the old "See all" reset
   the list to 8 rows — the label lied. It is replaced by a toggle
   that says exactly what it does: "Show all N notifications" while
   collapsed, "Show less" once expanded (back to 8). All/Unread/
   Needs-action segments are unchanged (side-note). notifUnreadTotal
   is the server unread count, so N is honest in the Unread segment
   too; notifExpanded is the toggle state for the current view. */
let notifUnreadTotal=0,notifExpanded=false,notifShowAllBusy=false;
/* 10A Needs-Action Segment (gallery uiux-errors-10g): staff
   (Owner/Moderator — the roles pending/report notifications are
   sent to) get a third segment beside All/Unread. Needs action =
   still-actionable pending upload/edit (state, read or not) plus
   unread report-family notifications; the API applies the exact
   same predicate for ?action=1 and action_total (keep in sync). */
let notifActionTotal=0;
function notifNeedsAction(n){
 if(n.type==="pending_upload")return n.approval_status==="pending";
 if(n.type==="pending_edit")return !!n.has_pending_edit;
 return !n.read_at&&/report|apply|application|approval/.test(String(n.type||""));
}
function notifSyncActionSeg(){
 const btn=notif$("#notifFilterAction");
 const staff=["owner","moderator"].includes(window.__currentUser?.role);
 if(btn)btn.hidden=!staff;
 if(!staff&&notifFilter==="action")notifFilter="all";
 const cnt=notif$("#notifActionCount");
 if(cnt)cnt.textContent=Math.max(0,notifActionTotal-(notifPendingUndo&&notifPendingUndo.kind==="reject"?1:0));
 for(const [id,f] of [["#notifFilterAll","all"],["#notifFilterUnread","unread"],["#notifFilterAction","action"]]){
  const b=notif$(id);if(b){b.classList.toggle("is-active",notifFilter===f);b.setAttribute("aria-pressed",String(notifFilter===f));}
 }
}
/* 6A New Pill Freeze (gallery uiux-errors-10c): while the panel is
   open, polling never re-renders the list (focus/scroll untouched);
   brand-new items wait in notifHeld behind the "↑ N new" pill and
   merge only when the pill is tapped. Badge/dot still update live.
   Non-poll refreshes (open panel, mark read, verdict…) merge+render
   as before, held items included. */
let notifHeld=[];
function notifPillSync(){const pill=notif$("#notificationNewPill");if(!pill)return;pill.hidden=!notifHeld.length;pill.textContent="↑ "+notifHeld.length+" new";}
function notifMergeHeld(){if(!notifHeld.length)return 0;const seen=new Set(notifCache.map(n=>n.id));const add=notifHeld.filter(n=>!seen.has(n.id));notifCache=[...add,...notifCache];notifHeld=[];notifPillSync();return add.length;}
/* 6A Deep Search (gallery uiux-errors-10b): search runs on the
   server across ALL notifications (?q=&unread=1), never just the
   loaded 50. notifSearchRows is null outside search mode; the
   empty state only shows after the server answers. */
let notifSearchRows=null,notifSearchTotal=0,notifSearchBusy=false,notifSearchHasMore=false,notifSearchSeq=0,notifSearchTimer=null;
function notifFind(id){return (notifSearchRows||[]).find(x=>x.id===id)||notifCache.find(x=>x.id===id)||null;}
function notifHighlight(text){
 const q=notifQuery.trim();const esc=DRMUtils.esc(text);
 if(!q)return esc;
 const i=String(text).toLowerCase().indexOf(q.toLowerCase());
 if(i<0)return esc;
 return DRMUtils.esc(String(text).slice(0,i))+"<mark>"+DRMUtils.esc(String(text).slice(i,i+q.length))+"</mark>"+DRMUtils.esc(String(text).slice(i+q.length));
}
async function notifRunSearch(append){
 const q=notifQuery.trim();
 /* Remote rows serve Deep Search (q) and the Needs-Action segment
    (?action=1) alike — both must reach past the loaded 50. */
 if(!q&&notifFilter!=="action"){notifSearchRows=null;notifSearchBusy=false;renderNotifications();return;}
 const seq=++notifSearchSeq;notifSearchBusy=true;renderNotifications();
 const offset=append?(notifSearchRows||[]).length:0;
 try{
  const r=await fetch("/api/notifications?offset="+offset+(q?"&q="+encodeURIComponent(q):"")+(notifFilter==="unread"?"&unread=1":"")+(notifFilter==="action"?"&action=1":""),{credentials:"same-origin"});
  if(seq!==notifSearchSeq)return;
  if(!r.ok)throw new Error("Search failed ("+r.status+")");
  const d=await r.json();if(seq!==notifSearchSeq)return;
  const rows=(d.notifications||[]).filter(n=>!(notifPendingUndo&&notifPendingUndo.kind==="delete"&&String(n.id)===String(notifPendingUndo.id)));
  if(append){const seen=new Set((notifSearchRows||[]).map(n=>n.id));notifSearchRows=[...(notifSearchRows||[]),...rows.filter(n=>!seen.has(n.id))];}
  else notifSearchRows=rows;
  notifSearchTotal=Number(d.search_total??notifSearchRows.length);
  notifSearchHasMore=!!d.has_more;
  notifTotal=d.total??notifTotal;
  if(d.unread!==undefined)notifUnreadTotal=Number(d.unread)||0;
  if(d.action_total!==undefined)notifActionTotal=Number(d.action_total)||0;
 }catch(e){if(seq===notifSearchSeq&&!append){notifSearchRows=[];notifSearchTotal=0;notifSearchHasMore=false;}}
 if(seq===notifSearchSeq){notifSearchBusy=false;renderNotifications();}
}
function notifSearchSoon(){
 clearTimeout(notifSearchTimer);
 if(!notifQuery.trim()&&notifFilter!=="action"){notifSearchRows=null;notifSearchBusy=false;notifSearchSeq++;renderNotifications();return;}
 notifSearchBusy=true;renderNotifications();
 notifSearchTimer=setTimeout(()=>notifRunSearch(false),300);
}
function notifPref(k){try{const v=window.DRMSettings?window.DRMSettings.get(k):undefined;return v===undefined?true:!!v;}catch(e){return true;}}
function notifProfileDot(unread,action){const t=notif$("#profileMenuToggle");if(!t)return;let dot=t.querySelector(".profile-alert-dot");if(!unread){if(dot)dot.remove();return;}if(!dot){dot=document.createElement("span");dot.className="profile-alert-dot";t.appendChild(dot);}dot.classList.toggle("is-action",!!action);dot.title=action?"Action needed":"New notifications";}
function notifBadge(n){const b=notif$("#notificationBadge");if(!b)return;b.hidden=!n||!notifPref("notifBadge");b.textContent=n?(n>9?"9+":String(n)):"";}
/* Identity change (2026-12-26): A logs out and B logs in on the same
   tab without a reload — A's cached notifications must never merge
   into B's bell. The owner guard here is the backstop for every
   page; homepage setSignedIn also calls resetNotifications(). */
function resetNotifications(){notifCancelPendingUndo();notifCache=[];notifHeld=[];notifPillSync();notifTotal=0;notifUnreadTotal=0;notifExpanded=false;notifActionTotal=0;notifPrevUnread=null;notifPrevAction=null;notifVisible=8;notifFilter="all";notifQuery="";notifSearchRows=null;notifSearchTotal=0;notifSearchBusy=false;notifSearchSeq++;clearTimeout(notifSearchTimer);const inp=notif$("#notificationSearchInput");if(inp)inp.value="";document.querySelector(".notif-row-menu-portal")?.remove();notifBadge(0);notifProfileDot(0);if(typeof notifClosePanel==="function")notifClosePanel();renderNotifications();}
window.resetNotifications=resetNotifications;
async function loadNotifications(opts){const ownerId=window.__currentUser?.id||null;if(notifOwnerId!==undefined&&notifOwnerId!==ownerId)resetNotifications();notifOwnerId=ownerId;if(document.querySelector(".notif-row-menu:not([hidden])"))return true;const panel=notif$("#notificationPanel");const freeze=!!(opts&&opts.poll&&panel&&!panel.hidden);try{const r=await fetch("/api/notifications",{credentials:"same-origin"});if(!r.ok)return false;const d=await r.json();
 /* 10A: a pending delete/mark-all is not on the server yet — a poll
    must not resurrect the deleted row or the unread state. */
 const pend=notifPendingUndo;
 const fresh=(d.notifications||[]).filter(n=>!(pend&&pend.kind==="delete"&&String(n.id)===String(pend.id)));
 if(pend&&pend.kind==="markall")fresh.forEach(n=>{if(pend.prev&&!pend.prev.has(n.id))pend.prev.set(n.id,n.read_at||null);if(!n.read_at)n.read_at=pend.at;});
 notifTotal=d.total??notifTotal;
 if(d.unread!==undefined)notifUnreadTotal=Number(d.unread)||0;
 if(d.action_total!==undefined)notifActionTotal=Number(d.action_total)||0;
 notifSyncActionSeg();
 if(pend&&pend.kind==="markall"){notifBadge(0);notifProfileDot(0);}
 else{notifBadge(d.unread||0);notifProfileDot(d.unread||0,d.action_unread||0);}
 /* Alert sound on a genuinely new notification (never on first
    load, never while the panel is open in front of the user).
    Needs-action arrivals ring; ordinary ones use the short sound. */
 if(notifPrevUnread!==null&&(d.unread||0)>notifPrevUnread&&!(panel&&!panel.hidden&&!document.hidden)){
  if((d.action_unread||0)>(notifPrevAction||0))window.DRMSound?.ringtone();
  else window.DRMSound?.notification();
 }
 notifPrevUnread=d.unread||0;notifPrevAction=d.action_unread||0;
 if(freeze){
  /* Hold new items behind the pill; refresh known rows in the cache
     only — the rendered list, its scroll and focus stay untouched. */
  const known=new Map(notifCache.map(n=>[n.id,n]));const heldIds=new Set(notifHeld.map(n=>n.id));const incoming=[];
  for(const n of fresh){if(known.has(n.id))Object.assign(known.get(n.id),n);else if(!heldIds.has(n.id))incoming.push(n);}
  if(incoming.length)notifHeld=[...incoming,...notifHeld];
  notifPillSync();
 }else{
  const seen=new Set(fresh.map(n=>n.id));notifCache=[...fresh,...notifCache.filter(n=>!seen.has(n.id))];notifMergeHeld();
  renderNotifications();if((notifQuery.trim()||notifFilter==="action")&&!notifSearchBusy)notifRunSearch(false);
 }
 const b=notif$("#notificationButton");if(b&&b.hasAttribute("data-notif-auto")){b.hidden=false;if(!window.__currentUser)window.__currentUser={};}return true;}catch(e){return false;}}
function notifActions(n){const actionable=(n.type==="pending_upload"&&n.approval_status==="pending")||(n.type==="pending_edit"&&n.has_pending_edit);if(!actionable)return"";return '<div class="notif-actions"><button type="button" class="notif-btn notif-approve" data-notif-approve="'+DRMUtils.esc(n.video_id)+'">Approve</button><button type="button" class="notif-btn notif-reject" data-notif-reject="'+DRMUtils.esc(n.video_id)+'">Reject</button></div>';}
function notifBadgeIcon(n){const action=/pending|report|apply|application|approval/.test(String(n.type||""));return '<span class="notif-avatar-badge'+(action?" is-action":"")+'" title="'+(action?"Action needed":"")+'"></span>';}
function notifRow(n){const head=n.type==="pending_edit"?"Edited upload awaiting approval":n.type==="pending_upload"?"New upload awaiting approval":n.type==="approved"?"Upload approved":n.type==="follow"?"started following you.":n.type==="follower_upload"?"New upload":n.type==="message"?"New message":n.type==="rejected"?"Upload rejected":"Notification";
 const name=n.actor_name||head;
 const handle=n.actor_username?"@"+n.actor_username:"";
 let text=n.type==="follow"?"started following you.":(n.type==="pending_upload"||n.type==="pending_edit")?String(n.body||head).split("\n")[0]+": "+(n.video_title||n.title||""):(n.body||n.video_title||n.title||head);
 if(n.actor_username)text=String(text).replace(new RegExp("^@"+n.actor_username.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\s*"),"");
 const verified=["owner","moderator","admin"].includes(n.actor_role)?'<img class="notif-verified" src="/assets/icons/verified-blue.svg?v=2" alt="Verified">':"";
 const profileHref=n.actor_username?"/"+encodeURIComponent(n.actor_username):"";
 return '<div class="notif-row'+(n.read_at?"":" is-unread")+'" data-notif-row="'+DRMUtils.esc(n.id)+'">'
 +(profileHref?'<a class="notif-avatar" data-notif-profile href="'+DRMUtils.esc(profileHref)+'" aria-label="View profile">':'<span class="notif-avatar">')+(n.thumbnail_url&&!n.actor_id?'<img class="notif-poster" loading="lazy" decoding="async" src="'+DRMUtils.esc(n.thumbnail_url)+'" alt="">':(n.actor_id?'<img class="notif-poster" loading="lazy" decoding="async" src="'+DRMUtils.esc(n.actor_avatar_url||"/assets/icons/default-avatar.svg")+'" alt="" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">':'<span class="notif-poster notif-poster-empty">🔔</span>'))+notifBadgeIcon(n)+(profileHref?'</a>':'</span>')
 +'<div class="notif-main"><div class="notif-name">'+(profileHref?'<a class="notif-name-link" data-notif-profile href="'+DRMUtils.esc(profileHref)+'"><span class="notif-name-text">'+notifHighlight(name)+'</span>'+verified+'</a>':DRMUtils.esc(name)+verified)+'</div>'
 +(handle?'<div class="notif-handle">'+notifHighlight(handle)+'</div>':"")
 +'<button type="button" class="notif-title" data-notif-open="'+DRMUtils.esc(n.id)+'">'+notifHighlight(text)+'</button>'
 +'<div class="notif-time">'+DRMUtils.timeAgo(n.created_at,{unit:"ms",justNow:"Just now",dateFormat:"short"})+'</div>'+notifActions(n)+'</div>'
 +(n.read_at?"":'<span class="notif-dot"></span>')
 +'<button type="button" class="notif-row-more" data-notif-more="'+DRMUtils.esc(n.id)+'" aria-label="Notification options">•••</button>'
 +'<div class="notif-row-menu" hidden>'
 +'<button type="button" data-notif-open="'+DRMUtils.esc(n.id)+'"><span class="notif-menu-ic"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 3h8v8h-2.7V6.3l-6.1 6.1-1.9-1.9 6.1-6.1H13z"/><path fill="currentColor" d="M5 5h6v2.7H5.7v10.6h10.6V13H19v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg></span>Open</button>'
 +(n.read_at?'<button type="button" data-notif-unread="'+DRMUtils.esc(n.id)+'"><span class="notif-menu-ic"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2.8a9.2 9.2 0 1 0 0 18.4 9.2 9.2 0 0 0 0-18.4zm0 5.4a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6z"/></svg></span>Mark as unread</button>':'<button type="button" data-notif-read="'+DRMUtils.esc(n.id)+'"><span class="notif-menu-ic"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 2.8a9.2 9.2 0 1 0 0 18.4 9.2 9.2 0 0 0 0-18.4zm-1.3 13.6l-4.3-4.3 1.8-1.8 2.5 2.5 5.1-5.2 1.8 1.8z"/></svg></span>Mark as read</button>')
 +(n.actor_username?'<a class="notif-menu-link" href="/'+DRMUtils.esc(n.actor_username)+'"><span class="notif-menu-ic"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.8" r="4.1" fill="currentColor"/><path fill="currentColor" d="M12 13.4c4.2 0 7.4 2.4 8.4 6.1H3.6c1-3.7 4.2-6.1 8.4-6.1z"/></svg></span>View profile</a>':"")
 +((n.type==="message"||n.type==="reply")&&n.actor_id?'<a class="notif-menu-link" href="/messages?with='+DRMUtils.esc(encodeURIComponent(n.actor_id))+'"><span class="notif-menu-ic"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3C6.5 3 2.5 6.7 2.5 11.2c0 2.6 1.3 4.9 3.4 6.4L5.4 21l3.5-1.7c1 .3 2 .4 3.1.4 5.5 0 9.5-3.7 9.5-8.5S17.5 3 12 3z"/><path fill="#252728" d="M13.4 6.2L8.6 12h3l-1 4.6 4.8-5.8h-3z"/></svg></span>Reply in Messenger</a>':"")
 +'<button type="button" class="notif-menu-danger" data-notif-delete="'+DRMUtils.esc(n.id)+'"><span class="notif-menu-ic"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9.4 3h5.2a1 1 0 0 1 1 1v1.4H20v2.4H4V5.4h4.4V4a1 1 0 0 1 1-1z"/><path fill="currentColor" fill-rule="evenodd" d="M5.6 9.4h12.8l-.9 10.1a1.8 1.8 0 0 1-1.8 1.7H8.3a1.8 1.8 0 0 1-1.8-1.7zM9.2 11.6v6.8h1.9v-6.8zm3.7 0v6.8h1.9v-6.8z"/></svg></span>Delete this notification</button>'
 +'</div></div>';}
function renderNotifications(){notifSyncActionSeg();const list=notif$("#notificationList");if(!list)return;const q=notifQuery.trim();
 const searching=!!q;
 const remote=searching||notifFilter==="action";
 const source=remote?(notifSearchRows||[]):notifCache;
 const rows=source.filter(n=>!(notifPendingUndo&&notifPendingUndo.kind==="reject"&&String(n.video_id)===String(notifPendingUndo.id)&&(n.type==="pending_upload"||n.type==="pending_edit"))&&!(notifPendingUndo&&notifPendingUndo.kind==="delete"&&String(n.id)===String(notifPendingUndo.id))&&(notifFilter==="action"?notifNeedsAction(n):searching||notifFilter==="all"||!n.read_at));
 const ring=notif$("#notificationSearchRing");if(ring)ring.hidden=!(searching&&notifSearchBusy);
 const meta=notif$("#notificationSearchMeta");
 if(meta){
  meta.hidden=!searching;
  if(searching)meta.innerHTML=notifSearchBusy?"Searching all "+notifTotal.toLocaleString()+" notifications…":"<b>"+notifSearchTotal.toLocaleString()+" match"+(notifSearchTotal===1?"":"es")+"</b> across all "+notifTotal.toLocaleString()+" notifications";
 }
 if(!rows.length){
  list.innerHTML='<div class="notif-empty"><p>'+(searching?(notifSearchBusy?"Searching all notifications…":"No notifications match “"+DRMUtils.esc(q)+"” — searched all "+notifTotal.toLocaleString()+"."):notifFilter==="action"?(notifSearchBusy?"Loading action-needed notifications…":"Nothing needs action"):notifFilter==="unread"?"No unread notifications":"You have no notifications")+'</p></div>';return;
 }
 const shown=rows.slice(0,notifVisible);
 /* Date groups: within a day -> "23 hours ago", older -> "12 June 2025". */
 const groups=[];const byDay=new Map();
 for(const n of shown){const d=new Date(Number(n.created_at)||Date.now());const key=d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate();if(!byDay.has(key)){const g={date:d,rows:[]};byDay.set(key,g);groups.push(g);}byDay.get(key).rows.push(n);}
 const label=g=>{const ageMs=Date.now()-Math.max(...g.rows.map(n=>Number(n.created_at)||0));const mins=Math.floor(ageMs/60000);
  if(mins<60)return mins<=1?"Just now":mins+" minutes ago";
  if(ageMs<86400000){const h=Math.floor(mins/60);return h+" hour"+(h===1?"":"s")+" ago";}
  return g.date.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});};
 /* 8A: N = the true total of the CURRENT view (search/action match
    count, unread count, or full total), never just the loaded rows. */
 const viewTotal=remote?notifSearchTotal:notifFilter==="unread"?Math.max(notifUnreadTotal,rows.length):notifTotal;
 const showToggle=viewTotal>8;
 list.innerHTML=groups.map(g=>'<div class="notif-section"><span>'+label(g)+'</span></div>'+g.rows.map(notifRow).join("")).join("")
 +((rows.length>notifVisible||(remote?notifSearchHasMore:notifFilter==="unread"?rows.length<notifUnreadTotal:notifCache.length<notifTotal))?'<button type="button" class="notif-previous" data-notif-previous>See previous notifications</button>':"")
 +(showToggle?'<button type="button" class="notif-showall" data-notif-showall aria-expanded="'+notifExpanded+'"'+(notifShowAllBusy?" disabled":"")+'>'+(notifShowAllBusy?"Loading all "+viewTotal.toLocaleString()+" notifications\u2026":notifExpanded?"Show less":"Show all "+viewTotal.toLocaleString()+" notifications")+'</button>':"");}
/* 10A Frosted Undo Toast (gallery uiux-errors-10e; generalizes the
   earlier 2B reject-only undo): Delete, Mark-all-read and Reject all
   look instant, but the server call is delayed 6 seconds behind the
   frosted toast. Undo inside the window cancels it — nothing was
   ever sent, so the restore is exact. One pending action at a time:
   starting another commits the previous one first. Leaving the page
   inside the window still sends it (sendBeacon). */
let notifPendingUndo=null,notifVerdictBusy=new Set();
function notifUndoToast(){
 let t=document.querySelector(".notif-undo-toast");
 if(!t){t=document.createElement("div");t.className="notif-undo-toast";t.setAttribute("role","status");
  t.innerHTML='<div class="notif-undo-row"><span class="msg"></span><button type="button">Undo</button></div><div class="tbar"><i></i></div>';
  document.body.appendChild(t);
  t.querySelector("button").addEventListener("click",e=>{e.stopPropagation();
   if(!notifPendingUndo)return;
   const p=notifPendingUndo;notifPendingUndo=null;clearTimeout(p.timer);
   t.classList.remove("show");p.undo();
  });}
 return t;
}
function notifQueueUndo(p){
 notifCommitPendingUndo(); /* previous undo window ends now */
 notifPendingUndo={...p,timer:setTimeout(notifCommitPendingUndo,6000)};
 const t=notifUndoToast();
 t.querySelector(".msg").textContent=p.msg;
 t.classList.add("show");
 const bar=t.querySelector(".tbar i");bar.style.transition="none";bar.style.transform="scaleX(1)";
 requestAnimationFrame(()=>requestAnimationFrame(()=>{bar.style.transition="transform 6000ms linear";bar.style.transform="scaleX(0)";}));
}
function notifCommitPendingUndo(){
 if(!notifPendingUndo)return;
 const p=notifPendingUndo;notifPendingUndo=null;clearTimeout(p.timer);
 document.querySelector(".notif-undo-toast")?.classList.remove("show");
 p.commit();
}
function notifCancelPendingUndo(){
 if(!notifPendingUndo)return;
 clearTimeout(notifPendingUndo.timer);notifPendingUndo=null;
 document.querySelector(".notif-undo-toast")?.classList.remove("show");
}
/* Leaving the page inside the undo window still sends the action. */
window.addEventListener("pagehide",()=>{
 if(!notifPendingUndo||!notifPendingUndo.beacon)return;
 const {url,body}=notifPendingUndo.beacon;notifPendingUndo=null;
 try{navigator.sendBeacon(url,new Blob([JSON.stringify(body)],{type:"application/json"}));}catch(e){}
});
async function notifSendVerdict(id,act,hooks){
 if(notifVerdictBusy.has(id))return;notifVerdictBusy.add(id);
 try{const r=await fetch("/api/moderation/"+act,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Failed");
  if(act==="approve")notifToast("Approved — now live.");
  const det=notif$("#notifDetail");if(det)det.hidden=true;loadNotifications();
  hooks?.onSettled?.(true);
 }catch(e){notifToast(e.message||"Something went wrong.");renderNotifications();hooks?.onSettled?.(false);}
 finally{notifVerdictBusy.delete(id);}
}
/* hooks (2A pending-queue Reject, homepage.js): onQueued fires only
   when the delayed reject actually queues, onUndo/onSettled let the
   queue card leave and return exactly. Notification-row verdicts
   pass no hooks and behave as before. */
function notifVerdict(id,act,btn,hooks){
 if(notifVerdictBusy.has(id)||(notifPendingUndo&&notifPendingUndo.kind==="reject"&&notifPendingUndo.id===id))return;
 const row=btn?.closest(".notif-row,#notifDetail");
 row?.querySelectorAll(".notif-btn").forEach(b=>b.disabled=true);
 if(act==="approve"){notifCommitPendingUndo();notifSendVerdict(id,"approve",hooks);return;}
 const det=notif$("#notifDetail");if(det)det.hidden=true;
 notifQueueUndo({kind:"reject",id,msg:"Upload rejected",
  beacon:{url:"/api/moderation/reject",body:{id}},
  commit:()=>notifSendVerdict(id,"reject",hooks),
  undo:()=>{renderNotifications();hooks?.onUndo?.();notifToast("Reject undone — still pending.");}});
 renderNotifications(); /* row leaves at once, as in the gallery */
 hooks?.onQueued?.();
}
function openNotifDetail(n){const d=notif$("#notifDetail"),b=notif$("#notifDetailBody");if(!d||!b)return;
 b.innerHTML='<div class="notif-detail-top">'+(n.thumbnail_url?'<img class="notif-detail-poster" loading="lazy" decoding="async" src="'+DRMUtils.esc(n.thumbnail_url)+'" alt="">':"")
 +'<div class="notif-detail-main"><h3>'+DRMUtils.esc(n.video_title||n.title||'Notification')+'</h3>'
 +'<div class="notif-detail-meta">'+DRMUtils.esc([n.category,n.release_date,n.rating?"★ "+n.rating:"",n.actor_name].filter(Boolean).join(" · "))+'<br>'+(n.type==="pending_edit"?"Edited by @":"Uploaded by @")+DRMUtils.esc(n.actor_username||"unknown")+'<br>Status: '+DRMUtils.esc(n.type==="pending_edit"?(n.has_pending_edit?"Update awaiting approval — live card unchanged":"Update already decided"):(n.approval_status||"—"))+'<br>'+DRMUtils.timeAgo(n.created_at,{unit:"ms",justNow:"Just now",dateFormat:"short"})+'</div></div>'
 +'<button type="button" id="notifDetailClose" aria-label="Close">✕</button></div>'
 +(n.type==="pending_edit"&&n.body?'<div class="notif-detail-changes"><b>What changed</b>'+String(n.body).split("\n").slice(1).map(l=>'<div>'+DRMUtils.esc(l)+'</div>').join("")+'</div>':"")
 +notifActions(n);
 d.hidden=false;notif$("#notifDetailClose").onclick=()=>{d.hidden=true;};}
/* 5A Whole-row routing (gallery uiux-errors-10): the entire row is
   the button and the type decides the destination — follow ->
   profile, pending upload/edit (and rejected) -> the moderation
   detail with Approve/Reject, approved/other card notifications ->
   card detail, message/reply -> that peer's thread. Avatar/name are
   profile links (handled before the row, stopPropagation). Approve/
   Reject/row-menu buttons return before the row handler below, so
   they never trigger routing. */
function notifMarkRead(n){if(!n||n.read_at)return;if(notifNeedsAction(n)&&n.type!=="pending_upload"&&n.type!=="pending_edit")notifActionTotal=Math.max(0,notifActionTotal-1);n.read_at=Date.now();fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({id:n.id})}).then(loadNotifications).catch(()=>{});}
function notifRoute(n){
 document.querySelector(".notif-row-menu-portal")?.remove();
 notifMarkRead(n);
 const type=String(n.type||"");
 if(type==="follow"&&n.actor_username){location.href="/"+encodeURIComponent(n.actor_username);return;}
 if((type==="message"||type==="reply")&&n.actor_id){
  if(typeof msgDockOpen==="function"){notifClosePanel();msgDockOpen(n.actor_id,n.actor_name||"DRM User",n.actor_avatar_url||"",n.actor_role||"");return;}
  location.href="/messages?with="+encodeURIComponent(n.actor_id);return;
 }
 if(n.video_id&&(type==="pending_upload"||type==="pending_edit"||type==="rejected")){openNotifDetail(n);return;}
 if(n.video_id){
  if(window.DRMContentDetail&&typeof window.DRMContentDetail.open==="function"){notifClosePanel();window.DRMContentDetail.open({id:n.video_id,title:n.video_title||n.title||"",thumbnail_url:n.thumbnail_url||"",category:n.category||"",release_date:n.release_date||"",rating:n.rating||"",actor_name:n.actor_name||""});return;}
  location.href="/?v="+encodeURIComponent(n.video_id);return;
 }
 if(n.actor_username){location.href="/"+encodeURIComponent(n.actor_username);return;}
 openNotifDetail(n);
}
document.addEventListener("click",async e=>{
 const ap=e.target.closest("[data-notif-approve]"),rj=e.target.closest("[data-notif-reject]"),op=e.target.closest("[data-notif-open]"),more=e.target.closest("[data-notif-more]"),rd=e.target.closest("[data-notif-read]"),ur=e.target.closest("[data-notif-unread]"),del=e.target.closest("[data-notif-delete]");
 if(more){e.stopPropagation();e.stopImmediatePropagation();const row=more.closest(".notif-row");let menu=row?row.querySelector(".notif-row-menu"):null;const existing=document.querySelector(".notif-row-menu-portal");if(existing){const wasFor=existing.dataset.forId;existing.remove();if(menu&&wasFor===more.dataset.notifMore)return;}
  if(!menu)return;menu=menu.cloneNode(true);menu.hidden=false;menu.classList.add("notif-row-menu-portal");menu.dataset.forId=more.dataset.notifMore;document.body.appendChild(menu);
  const r=more.getBoundingClientRect(),mw=220;menu.style.left=Math.max(8,Math.min(r.right-mw,window.innerWidth-mw-8))+"px";
  const mh=menu.offsetHeight;menu.style.top=(r.bottom+6+mh<=window.innerHeight-8?r.bottom+6:Math.max(8,r.top-mh-6))+"px";return;}
 if(rd){e.stopPropagation();e.stopImmediatePropagation();document.querySelector(".notif-row-menu-portal")?.remove();const n=notifFind(rd.dataset.notifRead);if(n&&!n.read_at&&notifNeedsAction(n)&&n.type!=="pending_upload"&&n.type!=="pending_edit")notifActionTotal=Math.max(0,notifActionTotal-1);if(n)n.read_at=Date.now();renderNotifications();notifBadge(notifCache.filter(x=>!x.read_at).length);fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:rd.dataset.notifRead})}).then(loadNotifications).catch(()=>loadNotifications());return;}
 if(ur){e.stopPropagation();e.stopImmediatePropagation();document.querySelector(".notif-row-menu-portal")?.remove();const n=notifFind(ur.dataset.notifUnread);if(n)n.read_at=null;if(n&&notifNeedsAction(n)&&n.type!=="pending_upload"&&n.type!=="pending_edit")notifActionTotal++;renderNotifications();notifBadge(notifCache.filter(x=>!x.read_at).length);fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:ur.dataset.notifUnread,unread:true})}).then(loadNotifications).catch(()=>loadNotifications());return;}
 if(del){e.stopPropagation();e.stopImmediatePropagation();document.querySelector(".notif-row-menu-portal")?.remove();notifDeleteWithUndo(del.dataset.notifDelete);return;}
 if(ap){e.stopPropagation();notifVerdict(ap.dataset.notifApprove,"approve",ap);return;}
 if(rj){e.stopPropagation();notifVerdict(rj.dataset.notifReject,"reject",rj);return;}
 if(op){const n=notifFind(op.dataset.notifOpen);if(n)notifRoute(n);return;}
 const profileLink=e.target.closest("[data-notif-profile]");
 if(profileLink){e.stopPropagation();const row=profileLink.closest("[data-notif-row]");const n=row?notifFind(row.dataset.notifRow):null;if(n)notifMarkRead(n);return;}
 const rowEl=e.target.closest("[data-notif-row]");
 if(rowEl&&!e.target.closest("button,a")){const n=notifFind(rowEl.dataset.notifRow);if(n)notifRoute(n);return;}
 if(e.target.closest("[data-notif-previous]")){notifVisible+=10;renderNotifications();if(notifQuery.trim()||notifFilter==="action"){if(notifSearchHasMore&&notifVisible>=(notifSearchRows||[]).length)notifRunSearch(true);return;}if(notifCache.length<notifTotal&&notifVisible>=notifCache.length){try{const r=await fetch("/api/notifications?offset="+notifCache.length,{credentials:"same-origin"});if(r.ok){const d=await r.json();const seen=new Set(notifCache.map(n=>n.id));notifCache=[...notifCache,...(d.notifications||[]).filter(n=>!seen.has(n.id))];notifTotal=d.total??notifTotal;renderNotifications();}}catch(err){}}return;}
 if(e.target.closest("[data-notif-newpill]")){const added=notifMergeHeld();if(added)notifVisible=Math.max(notifVisible,added+8);renderNotifications();const list=notif$("#notificationList");if(list)list.scrollTop=0;list?.querySelector(".notif-title")?.focus({preventScroll:true});if(notifQuery.trim()||notifFilter==="action")notifRunSearch(false);return;}
 if(e.target.closest("[data-notif-showall]")){await notifToggleShowAll();return;}
 const segBtn=e.target.closest("#notifFilterAll,#notifFilterUnread,#notifFilterAction");
 if(segBtn){notifFilter=segBtn.id==="notifFilterAction"?"action":segBtn.id==="notifFilterUnread"?"unread":"all";notifVisible=8;notifExpanded=false;if(notifQuery.trim()||notifFilter==="action")notifRunSearch(false);else renderNotifications();return;}
 if(e.target.id==="notifDetail"){notif$("#notifDetail").hidden=true;return;}
});
/* Panel anchors to the BELL icon, not the header: on mobile the header
   also holds the audio player below the icon row, and measuring the
   measuring the whole header dropped the panel under the player (owner screenshot
   2026-12-17). Mobile: flush under the icon (no top gap, owner order).
   Desktop: icon bottom + 4px breathing. Fixed positioning measured
   from the icon rect, recomputed on resize/rotate/scroll so the panel
   follows the icon; clamped so it never leaves the viewport top. */
function notifPlacePanel(){const p=notif$("#notificationPanel"),b=notif$("#notificationButton");if(!p)return;if(!b||b.hidden){p.style.top="";p.style.maxHeight="";return;}const r=b.getBoundingClientRect();const gap=5;const top=Math.max(8,Math.round(r.bottom)+gap);p.style.top=top+"px";const vv=window.visualViewport,bottom=vv?vv.offsetTop+vv.height:window.innerHeight;p.style.maxHeight=Math.max(0,bottom-top-12)+"px";}
function notifRePlace(){const p=notif$("#notificationPanel");if(p&&!p.hidden)notifPlacePanel();}
window.addEventListener("resize",notifRePlace);
window.addEventListener("orientationchange",notifRePlace);
window.addEventListener("scroll",notifRePlace,{passive:true});
if(window.visualViewport){window.visualViewport.addEventListener("resize",notifRePlace);window.visualViewport.addEventListener("scroll",notifRePlace);}
function notifClosePanel(){const p=notif$("#notificationPanel");if(p)p.hidden=true;if(typeof notifCloseMenus==="function")notifCloseMenus();notif$("#notificationButton")?.classList.remove("open");document.body.classList.remove("notif-fullscreen-open");}
notif$("#notificationButton")?.addEventListener("click",e=>{e.stopPropagation();const p=notif$("#notificationPanel");if(p){if(p.hidden){if(typeof msgPanelOpen==="function")msgPanelOpen(false);if(typeof msgMinimizeDock==="function")msgMinimizeDock();notifVisible=8;notifExpanded=false;notifSyncActionSeg();loadNotifications();if(typeof panelWheelGuard==="function")panelWheelGuard(p);p.hidden=false;notifPlacePanel();e.currentTarget.classList.add("open");document.body.classList.add("notif-fullscreen-open");}else notifClosePanel();}});document.addEventListener("click",e=>{const p=notif$("#notificationPanel");if(p&&!p.hidden&&e.target.isConnected&&!e.target.closest("#notificationPanel")&&!e.target.closest("#notifDetail")&&!e.target.closest(".notif-row-menu-portal"))notifClosePanel();if(!e.target.closest(".notif-row"))document.querySelectorAll(".notif-row-menu").forEach(m=>m.hidden=true);});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){document.querySelector(".notif-row-menu-portal")?.remove();notifClosePanel();}});
document.addEventListener("click",e=>{const pm=document.querySelector(".notif-row-menu-portal");if(pm&&!e.target.closest(".notif-row-menu-portal")&&!e.target.closest("[data-notif-more]"))pm.remove();});
window.addEventListener("resize",()=>document.querySelector(".notif-row-menu-portal")?.remove());
document.addEventListener("scroll",e=>{if(!e.target.closest||!e.target.closest(".notif-row-menu-portal"))document.querySelector(".notif-row-menu-portal")?.remove();},true);
setInterval(()=>{if(window.__currentUser&&notifPref("notifAutoRefresh"))loadNotifications({poll:true});},15000);


/* 8A Honest Label toggle: collapsed -> fetch every remaining page of
   the current view (50/page, same endpoints as See previous / Deep
   Search) and show all N; expanded -> back to the first 8. The
   filter/search/segment never changes here — that was the old
   "See all" lie. A failed page stops the loop and keeps what loaded;
   the label then still offers Show all N, never a false Show less. */
async function notifToggleShowAll(){
 if(notifShowAllBusy)return;
 if(notifExpanded){
  notifExpanded=false;notifVisible=8;renderNotifications();
  const list=notif$("#notificationList");if(list)list.scrollTop=0;
  return;
 }
 notifShowAllBusy=true;renderNotifications();
 try{
  const q=notifQuery.trim(),remote=!!q||notifFilter==="action";
  if(remote){
   let guard=0;
   while(notifSearchHasMore&&guard++<200){
    const before=(notifSearchRows||[]).length;
    await notifRunSearch(true);
    if((notifSearchRows||[]).length<=before)break; /* no progress: stop, stay honest */
   }
   notifExpanded=!notifSearchHasMore;
  }else if(notifFilter==="unread"){
   let offset=0,guard=0;
   while(guard++<200){
    const r=await fetch("/api/notifications?offset="+offset+"&unread=1",{credentials:"same-origin"});
    if(!r.ok)break;
    const d=await r.json();
    if(d.unread!==undefined)notifUnreadTotal=Number(d.unread)||0;
    const page=d.notifications||[],seen=new Set(notifCache.map(n=>n.id));
    notifCache=[...notifCache,...page.filter(n=>!seen.has(n.id))];
    offset+=page.length;
    if(!d.has_more||!page.length)break;
   }
   notifExpanded=notifCache.filter(n=>!n.read_at).length>=notifUnreadTotal;
  }else{
   let guard=0;
   while(notifCache.length<notifTotal&&guard++<200){
    const before=notifCache.length;
    const r=await fetch("/api/notifications?offset="+notifCache.length,{credentials:"same-origin"});
    if(!r.ok)break;
    const d=await r.json();
    const seen=new Set(notifCache.map(n=>n.id));
    notifCache=[...notifCache,...(d.notifications||[]).filter(n=>!seen.has(n.id))];
    notifTotal=d.total??notifTotal;
    if(notifCache.length<=before)break;
   }
   notifExpanded=notifCache.length>=notifTotal;
  }
 }catch(e){/* keep partial load; label stays Show all N */}
 notifShowAllBusy=false;
 if(notifExpanded)notifVisible=Number.MAX_SAFE_INTEGER;
 renderNotifications();
}

function notifUnreadSync(){
 const unread=notifCache.filter(x=>!x.read_at);
 notifBadge(unread.length);
 notifProfileDot(unread.length,unread.some(n=>/pending|report|apply|application|approval/.test(String(n.type||""))));
}
/* 10A delete: row leaves at once, server delete waits 6s. Undo puts
   the exact item back at its exact index (cache + search rows). */
function notifDeleteWithUndo(id){
 if(notifPendingUndo&&notifPendingUndo.kind==="delete"&&String(notifPendingUndo.id)===String(id))return;
 const item=notifFind(id);
 const cacheIdx=notifCache.findIndex(x=>String(x.id)===String(id));
 const searchIdx=notifSearchRows?notifSearchRows.findIndex(x=>String(x.id)===String(id)):-1;
 notifCache=notifCache.filter(x=>String(x.id)!==String(id));
 if(notifSearchRows)notifSearchRows=notifSearchRows.filter(x=>String(x.id)!==String(id));
 notifHeld=notifHeld.filter(x=>String(x.id)!==String(id));
 const wasAction=!!(item&&notifNeedsAction(item));
 if(wasAction)notifActionTotal=Math.max(0,notifActionTotal-1);
 renderNotifications();notifUnreadSync();
 notifQueueUndo({kind:"delete",id,msg:"Notification deleted",
  beacon:{url:"/api/notifications/delete",body:{id}},
  commit:()=>{fetch("/api/notifications/delete",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})}).then(loadNotifications).catch(()=>loadNotifications());},
  undo:()=>{
   if(wasAction)notifActionTotal++;
   if(item){
    if(cacheIdx>=0&&!notifCache.some(x=>String(x.id)===String(id)))notifCache.splice(Math.min(cacheIdx,notifCache.length),0,item);
    if(searchIdx>=0&&notifSearchRows&&!notifSearchRows.some(x=>String(x.id)===String(id)))notifSearchRows.splice(Math.min(searchIdx,notifSearchRows.length),0,item);
   }
   renderNotifications();notifUnreadSync();notifToast("Undo — notification restored.");
  }});
}
/* 10A mark-all-read: unread state clears at once, the server call
   waits 6s. Undo restores every row's exact previous read_at. */
function notifMarkAll(){
 if(notifPendingUndo&&notifPendingUndo.kind==="markall")return;
 const at=Date.now(),prev=new Map();let actionDelta=0;
 for(const n of [...notifCache,...(notifSearchRows||[]),...notifHeld]){
  if(!prev.has(n.id)){prev.set(n.id,n.read_at||null);if(!n.read_at&&notifNeedsAction(n)&&n.type!=="pending_upload"&&n.type!=="pending_edit")actionDelta++;}
  if(!n.read_at)n.read_at=at;
 }
 notifActionTotal=Math.max(0,notifActionTotal-actionDelta);
 renderNotifications();notifBadge(0);notifProfileDot(0);
 notifQueueUndo({kind:"markall",at,prev,msg:"All notifications marked read",
  beacon:{url:"/api/notifications/read",body:{all:true}},
  commit:()=>{fetch("/api/notifications/read",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({all:true})}).then(()=>{loadNotifications();}).catch(()=>loadNotifications());},
  undo:()=>{
   notifActionTotal+=actionDelta;
   for(const n of [...notifCache,...(notifSearchRows||[]),...notifHeld])if(prev.has(n.id))n.read_at=prev.get(n.id);
   renderNotifications();notifUnreadSync();notifToast("Undo — unread restored.");
  }});
}
function notifSyncSettings(){document.querySelectorAll("[data-nset]").forEach(b=>b.setAttribute("aria-checked",String(notifPref(b.dataset.nset))));}
/* 6A settings sheet: reflect toggle changes without a reload. */
document.addEventListener("drm-settings-applied",()=>{notifSyncSettings();if(window.__currentUser)loadNotifications({poll:true});});
function notifCloseMenus(){const m=notif$("#notificationOptionsMenu"),st=notif$("#notificationSettings");if(m)m.hidden=true;if(st)st.hidden=true;notif$("#notificationOptions")?.setAttribute("aria-expanded","false");}
notif$("#notificationOptions")?.addEventListener("click",e=>{e.stopPropagation();const m=notif$("#notificationOptionsMenu");if(!m)return;const open=m.hidden;notifCloseMenus();m.hidden=!open;e.currentTarget.setAttribute("aria-expanded",String(open));});
notif$("#notificationOptionsMenu")?.addEventListener("click",e=>{const b=e.target.closest("[data-nopt]");if(!b)return;notifCloseMenus();
 if(b.dataset.nopt==="read")notifMarkAll();
 else if(b.dataset.nopt==="settings"){notifSyncSettings();const st=notif$("#notificationSettings");if(st)st.hidden=false;}
 else{notifFilter="all";notifQuery="";notifSearchRows=null;const inp=notif$("#notificationSearchInput");if(inp)inp.value="";const bar=notif$("#notificationSearch");if(bar)bar.hidden=true;loadNotifications();const list=notif$("#notificationList");if(list)list.scrollTop=0;}});
notif$("#notificationSettings")?.addEventListener("click",e=>{e.stopPropagation();const b=e.target.closest("[data-nset]");if(!b)return;const v=!notifPref(b.dataset.nset);if(window.DRMSettings)window.DRMSettings.set(b.dataset.nset,v);b.setAttribute("aria-checked",String(v));if(b.dataset.nset==="notifBadge")loadNotifications();});
notif$("#notificationSettingsBack")?.addEventListener("click",e=>{e.stopPropagation();notifCloseMenus();});
document.addEventListener("click",e=>{if(!e.target.closest("#notificationOptionsMenu")&&!e.target.closest("#notificationSettings")&&!e.target.closest("#notificationOptions"))notifCloseMenus();});
notif$("#notificationMarkAll")?.addEventListener("click",e=>{e.stopPropagation();notifMarkAll();});
notif$("#notificationBack")?.addEventListener("click",e=>{e.stopPropagation();notifClosePanel();});
notif$("#notificationSearchToggle")?.addEventListener("click",e=>{e.stopPropagation();const bar=notif$("#notificationSearch");if(!bar)return;bar.hidden=!bar.hidden;e.currentTarget.setAttribute("aria-expanded",String(!bar.hidden));if(!bar.hidden)notif$("#notificationSearchInput")?.focus();else if(notifQuery){notifQuery="";notifSearchRows=null;notifVisible=8;notifExpanded=false;const inp=notif$("#notificationSearchInput");if(inp)inp.value="";renderNotifications();}});
notif$("#notificationSearchInput")?.addEventListener("input",e=>{notifQuery=e.target.value;notifVisible=8;notifExpanded=false;notifSearchSoon();});

notif$("#notificationClose")?.addEventListener("click",e=>{e.stopPropagation();notifClosePanel();});

/* Pages without homepage.js auth wiring opt in with data-notif-auto:
   the bell stays hidden for guests (API 401) and appears when signed in. */
if(notif$("#notificationButton[data-notif-auto]"))loadNotifications();
