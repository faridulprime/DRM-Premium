/* Messages page: 5A One Thread Two Sizes + 5B Inbox Pro Rail + 4A
   Glass Compose Sheet (gallery uiux-errors-10b). The thread renders
   the dock's exact markup/classes (react/reply/more, seen, grouping)
   so page and dock are one thread at two sizes. Polls every 10s. */
const $=s=>document.querySelector(s);
/* Keyboard fit: 100dvh is the layout viewport; the on-screen keyboard
   shrinks only the visual viewport and covered the composer/compose
   sheet. Pin page + compose wrap to the visual viewport while shrunk. */
function msgPageFit(){const vv=window.visualViewport,shrunk=vv&&vv.height<window.innerHeight-80;const page=document.querySelector(".messages-page");if(page)page.style.height=shrunk?vv.height+"px":"";const wrap=document.querySelector("#msgComposeWrap.msg-compose-page");if(wrap){wrap.style.height=shrunk?vv.height+"px":"";wrap.style.top=shrunk?vv.offsetTop+"px":"";}}
if(window.visualViewport){window.visualViewport.addEventListener("resize",msgPageFit);window.visualViewport.addEventListener("scroll",msgPageFit);}
async function api(path,opts={}){const r=await fetch("/api/"+path,{...opts,headers:{"Content-Type":"application/json",...(opts.headers||{})},credentials:"same-origin"});let d={};try{d=await r.json()}catch{}if(!r.ok)throw new Error(d.error||("Request failed ("+r.status+")"));return d}
function notice(m){const n=$("#msgNotice");n.textContent=m;n.classList.add("show");setTimeout(()=>n.classList.remove("show"),2600)}
let me=null,ownAvatar="/assets/icons/default-avatar.svg",currentPeer=null,peerDrafts={},currentPeerName="",currentPeerAvatar="",pollTimer=null,lastThreadKey="",sending=false;
let convCache=[],archivedCache=[],railFilter="all",railQuery="",peerMenuPeer=null,msgMenuMsg=null,msgMenuBtn=null,reactMsg=null,replyTo=null,forwardBody="";
let threadMsgs=[],threadById={},threadCursor=null,threadHasMore=false,threadLoadingOlder=false,threadLoadedOlder=false,threadLatestIds=new Set();
/* Per-peer drafts: unsent text belongs to its peer only — saved live
   on input and on switch/back, restored on open, deleted on send. */
function syncDraftPill(peerId){const row=document.querySelector('#msgConvList [data-peer="'+CSS.escape(String(peerId))+'"] .msg-draft-pill');if(row)row.hidden=!(peerDrafts[peerId]||"").trim();}
function gifUrl(body){const t=String(body||"").trim();return /^https:\/\/[^\s]+\.gif(\?[^\s]*)?$/i.test(t)?t:null;}
/* 7A: GIF chip label from the host, never the raw URL. */
function gifLabel(url){try{const h=new URL(url).hostname.replace(/^www\./,"");if(/(^|\.)tenor\.com$/.test(h))return "GIF · Tenor";if(/(^|\.)giphy\.com$/.test(h))return "GIF · GIPHY";return "GIF · "+h;}catch{return "GIF";}}
function isLike(body){return /^\u{1F44D}\uFE0F?$/u.test(String(body||"").trim());}
function isLikeSvg(){return '<span class="msg-like-sticker" role="img" aria-label="Like, thumbs up"><svg viewBox="0 0 16 16" width="48" height="48" fill="#0084ff" aria-hidden="true"><title>Thumbs up sign</title><path d="M16,9.1c0-0.8-0.3-1.1-0.6-1.3c0.2-0.3,0.3-0.7,0.3-1.2c0-1-0.8-1.7-2.1-1.7h-3.1c0.1-0.5,0.2-1.3,0.2-1.8 c0-1.1-0.3-2.4-1.2-3C9.3,0.1,9,0,8.7,0C8.1,0,7.7,0.2,7.6,0.4C7.5,0.5,7.5,0.6,7.5,0.7L7.6,3c0,0.2,0,0.4-0.1,0.5L5.7,6.6 c0,0-0.1,0.1-0.1,0.1l0,0l0,0L5.3,6.8C5.1,7,5,7.2,5,7.4v6.1c0,0.2,0.1,0.4,0.2,0.5c0.1,0.1,1,1,2,1h5.2c0.9,0,1.4-0.3,1.8-0.9 c0.3-0.5,0.2-1,0.1-1.4c0.5-0.2,0.9-0.5,1.1-1.2c0.1-0.4,0-0.8-0.2-1C15.6,10.3,16,9.9,16,9.1z"/><path d="M3.3,6H0.7C0.3,6,0,6.3,0,6.7v8.5C0,15.7,0.3,16,0.7,16h2.5C3.7,16,4,15.7,4,15.3V6.7C4,6.3,3.7,6,3.3,6z"/></svg></span>';}
function fullTime(ts){return new Date(Number(ts)*1000).toLocaleString([],{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"})}
function dockTime(ts){const d=new Date(Number(ts)*1000),now=new Date();const sameDay=d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth()&&d.getDate()===now.getDate();return sameDay?d.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):fullTime(ts);}
function avatarHtml(url,cls){return '<span class="'+cls+'"><img src="'+DRMUtils.esc(url||"/assets/icons/default-avatar.svg")+'" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'"></span>';}

/* 5B Link Action Sheet (gallery uiux-errors-10c): URLs in a message
   bubble render as tappable links; tap -> frosted sheet with
   Open link / Copy link / Forward… (existing forward flow). */
const LINK_RE=/(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|bond|xyz|site|online|info|me|tv|cc|co|app|dev|link|live|club|top)(?:\/[^\s<>"']*)?)/gi;
function linkifyHtml(body,plainHtml){
 const text=String(body||"");let out="",last=0,m;LINK_RE.lastIndex=0;
 while((m=LINK_RE.exec(text))){
  let url=m[0],trail="";
  while(/[.,!?;:'")\]}]$/.test(url)&&!/\)$/.test(url.slice(0,-1))){trail=url.slice(-1)+trail;url=url.slice(0,-1);}
  if(!url)continue;
  const href=/^https?:\/\//i.test(url)?url:"https://"+url;
  out+=plainHtml(text.slice(last,m.index))
   +'<a class="msg-link" href="'+DRMUtils.esc(href)+'" data-msg-link="'+DRMUtils.esc(href)+'" rel="noopener noreferrer">'+DRMUtils.esc(url)+'</a>'
   +plainHtml(trail);
  last=m.index+m[0].length;
 }
 return out+plainHtml(text.slice(last));
}

let linkSheetUrl="",linkSheetBtn=null;
function copyText(t){if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(()=>{});return;}const ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand("copy")}catch(e){}ta.remove();}
function linkSheetEl(){
 let el=$("#msgLinkSheet");
 if(!el){el=document.createElement("div");el.id="msgLinkSheet";el.className="msg-link-sheet";el.setAttribute("role","menu");el.setAttribute("aria-label","Link actions");el.hidden=true;
  el.innerHTML='<button type="button" role="menuitem" data-linkact="open">↗ Open link</button><button type="button" role="menuitem" data-linkact="copy">⧉ Copy link</button><button type="button" role="menuitem" data-linkact="forward">➤ Forward…</button>';
  document.body.appendChild(el);
  el.addEventListener("click",e=>{
   const b=e.target.closest("[data-linkact]");if(!b||!linkSheetUrl)return;
   const url=linkSheetUrl,btn=linkSheetBtn;linkSheetClose();
   if(b.dataset.linkact==="open")window.open(url,"_blank","noopener");
   else if(b.dataset.linkact==="copy"){copyText(url);notice("Link copied.");}
   else if(b.dataset.linkact==="forward")forwardOpen(url,btn||b);
  });}
 return el;
}
function linkSheetClose(){const el=$("#msgLinkSheet");if(el)el.hidden=true;linkSheetUrl="";linkSheetBtn=null;}
function linkSheetOpen(url,anchorEl){
 const el=linkSheetEl();
 if(!el.hidden&&linkSheetUrl===url){linkSheetClose();return;}
 linkSheetUrl=url;linkSheetBtn=anchorEl;el.hidden=false;
 const r=anchorEl.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
 el.style.left=Math.max(8,Math.min(r.left+r.width/2-w/2,window.innerWidth-w-8))+"px";
 const above=r.top-h-12;
 el.style.top=(above>=8?above:Math.min(r.bottom+12,window.innerHeight-h-8))+"px";
}
document.addEventListener("click",e=>{if(!e.target.closest("#msgLinkSheet")&&!e.target.closest("[data-msg-link]"))linkSheetClose();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")linkSheetClose();});
function bodyHtml(body){const EM=window.DRMEmoji;return gifUrl(body)?'<img class="msg-gif-img" src="'+DRMUtils.esc(gifUrl(body))+'" alt="GIF" loading="lazy">':(isLike(body)?isLikeSvg():linkifyHtml(body,t=>EM?EM.renderText(t):DRMUtils.esc(t)));}
function previewHtml(body){const EM=window.DRMEmoji;return gifUrl(body)?"GIF":(isLike(body)?"👍 Like":(EM?EM.renderText(body):DRMUtils.esc(body)));}

async function init(){
 try{
  const st=await api("auth/me");
  if(!st.authenticated){location.replace("/");return;}
  me=st.user;
  try{const pr=await api("profile");if(pr.profile?.avatar_url)ownAvatar=pr.profile.avatar_url;}catch{}
  await loadConversations();
  const withId=new URLSearchParams(location.search).get("with");
  if(withId)await openThread(withId);
  pollTimer=setInterval(refresh,10000);
  if(window.DRMEmoji){
   const picker=DRMEmoji.createPicker({input:$("#msgInput"),button:$("#msgEmojiBtn")});
   $("#msgComposer").appendChild(picker.el);
   document.querySelectorAll("#msgReactPop [data-react]").forEach(b=>{b.innerHTML=DRMEmoji.inlineImg(b.dataset.react);});
   DRMEmoji.onReady(function(){lastThreadKey="";refresh();});
  }
 }catch(e){$("#msgConvList").innerHTML='<div class="msg-state error">'+DRMUtils.esc(e.message)+'</div>';}
}

/* ---- 5B Inbox Pro Rail: search + All/Unread/Archived + peer menu ---- */
async function loadConversations(){
 if(document.activeElement&&$("#msgConvList").contains(document.activeElement))return;
 if(!$("#msgPeerMenu").hidden)return;
 const [d,a]=await Promise.all([api("messages/conversations"),api("messages/conversations?folder=archived").catch(()=>({conversations:[]}))]);
 convCache=d.conversations||[];archivedCache=a.conversations||[];
 renderRail();
}
function railRows(){
 const base=railFilter==="archived"?archivedCache:convCache;
 const q=railQuery.trim().toLowerCase().replace(/^@+/,"");
 return base.filter(c=>(railFilter!=="unread"||c.unread>0)&&(!q||(c.peer_name||"").toLowerCase().includes(q)||(c.peer_username||"").toLowerCase().includes(q)||(c.last_body||"").toLowerCase().includes(q)));
}
function renderRail(){
 const unreadConvs=convCache.filter(c=>c.unread>0).length;
 const chip=$("#msgUnreadChip");chip.hidden=!unreadConvs;chip.textContent=unreadConvs+" unread";
 document.querySelectorAll("[data-rail-filter]").forEach(b=>{const on=b.dataset.railFilter===railFilter;b.classList.toggle("on",on);b.setAttribute("aria-selected",String(on));});
 const list=railRows(),el=$("#msgConvList"),st=el.scrollTop;
 if(!list.length){
  el.innerHTML='<div class="msg-state">'+(railQuery.trim()?'No conversations match “'+DRMUtils.esc(railQuery.trim())+'”.':railFilter==="archived"?"No archived chats. Archive a chat from its ··· menu and it will wait for you here.":railFilter==="unread"?"No unread conversations. You are all caught up.":'No messages yet. Tap <button type="button" class="msg-panel-inline-link" data-compose-page>New message</button> and pick a person.')+'</div>';
  return;
 }
 el.innerHTML=list.map(c=>{
  const name=DRMUtils.esc(c.peer_name);
  const preview=c.last_body?DRMUtils.esc(c.last_sender_id===me.id?"You: ":"")+previewHtml(c.last_body):"No messages yet";
  return '<div class="msg-conv'+(currentPeer===c.peer_id?" active":"")+(c.unread?" unread":"")+'" role="button" tabindex="0" data-peer="'+DRMUtils.esc(c.peer_id)+'">'
  +'<span class="msg-conv-avwrap">'+avatarHtml(c.peer_avatar_url,"msg-avatar")+(c.peer_online?'<span class="msg-compose-online" aria-label="Active now"></span>':"")+'</span>'
  +'<span class="msg-conv-copy"><span class="msg-conv-name"><span class="msg-conv-name-text">'+name+'</span>'+DRMUtils.verifiedBadge(c.peer_role)+'<span class="msg-draft-pill"'+((peerDrafts[c.peer_id]||"").trim()?"":" hidden")+'>Draft</span></span>'
  +(c.peer_username?'<span class="msg-conv-handle">@'+DRMUtils.esc(c.peer_username)+'</span>':"")
  +'<span class="msg-conv-preview">'+preview+'</span></span>'
  +'<span class="msg-conv-side"><span class="msg-conv-time">'+(c.last_at?DRMUtils.esc(DRMUtils.timeAgo(c.last_at,{unit:"s",suffix:" ago",days:false})):"")+'</span>'
  +(c.unread?'<i class="msg-unread-dot" aria-label="'+c.unread+' unread"></i>':"")
  +'<button type="button" class="msg-conv-menu" aria-label="More options for '+name+'" aria-haspopup="menu">···</button></span></div>';
 }).join("");
 el.scrollTop=st;
}
function findConv(peerId){return convCache.find(c=>c.peer_id===peerId)||archivedCache.find(c=>c.peer_id===peerId)||null;}
function peerMenuClose(){$("#msgPeerMenu").hidden=true;peerMenuPeer=null;}
function peerMenuOpen(peerId,btn){
 const m=$("#msgPeerMenu"),c=findConv(peerId)||{};peerMenuPeer=peerId;
 const set=(act,label)=>{const b=m.querySelector('[data-peeract="'+act+'"] span');if(b)b.textContent=label;};
 set("archive",c.archived?"Unarchive chat":"Archive chat");
 set("mute",c.muted?"Unmute notifications":"Mute notifications");
 set("block",c.blocked?"Unblock":"Block");
 const r=btn.getBoundingClientRect();m.hidden=false;
 m.style.left=Math.max(8,Math.min(r.right-m.offsetWidth,window.innerWidth-m.offsetWidth-8))+"px";
 m.style.top=Math.max(8,Math.min(r.bottom+6,window.innerHeight-m.offsetHeight-8))+"px";
}
let toastTimer=null,toastUndo=null;
function actionToast(text,undoFn){
 const t=$("#msgActionToast");$("#msgActionToastText").textContent=text;
 $("#msgActionToastUndo").hidden=!undoFn;toastUndo=undoFn||null;t.hidden=false;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;toastUndo=null;},6000);
}
$("#msgActionToastUndo").addEventListener("click",async()=>{const fn=toastUndo;$("#msgActionToast").hidden=true;toastUndo=null;if(fn)await fn();});
function confirmBox(title,text,okLabel,altLabel){
 return new Promise(res=>{
  const m=$("#msgConfirm");$("#msgConfirmTitle").textContent=title;$("#msgConfirmText").textContent=text;
  const ok=$("#msgConfirmOk"),alt=$("#msgConfirmAlt");ok.textContent=okLabel||"Confirm";
  alt.hidden=!altLabel;if(altLabel)alt.textContent=altLabel;
  m.hidden=false;
  const done=v=>{m.hidden=true;ok.onclick=null;alt.onclick=null;$("#msgConfirmCancel").onclick=null;m.onclick=null;res(v);};
  ok.onclick=()=>done("ok");alt.onclick=()=>done("alt");$("#msgConfirmCancel").onclick=()=>done(false);
  m.onclick=e=>{if(e.target===m)done(false);};
 });
}
async function convAction(peerId,action){await api("messages/conversation-action",{method:"POST",body:JSON.stringify({peer_id:peerId,action})});await loadConversations();}
$("#msgPeerMenu").addEventListener("click",async e=>{
 const b=e.target.closest("[data-peeract]");if(!b||!peerMenuPeer)return;
 const peer=peerMenuPeer,act=b.dataset.peeract,c=findConv(peer)||{},name=c.peer_name||"this user";
 peerMenuClose();
 try{
  if(act==="archive"){
   const was=!!c.archived;
   await convAction(peer,was?"unarchive":"archive");
   actionToast((was?"Unarchived ":"Archived ")+name+".",async()=>{try{await convAction(peer,was?"archive":"unarchive");}catch(err){notice(err.message);}});
  }else if(act==="mute"){
   const was=!!c.muted;
   await convAction(peer,was?"unmute":"mute");
   actionToast(was?"Notifications unmuted.":"Notifications muted.",async()=>{try{await convAction(peer,was?"mute":"unmute");}catch(err){notice(err.message);}});
  }else if(act==="block"){
   if(c.blocked){await convAction(peer,"unblock");actionToast(name+" unblocked.",null);}
   else if(await confirmBox("Block "+name+"?","They won't be able to message you. You can unblock them later.","Block")){
    await convAction(peer,"block");actionToast(name+" blocked.",async()=>{try{await convAction(peer,"unblock");}catch(err){notice(err.message);}});
   }
  }
 }catch(err){notice(err.message||"Something went wrong.");}
});
$("#msgRailTabs").addEventListener("click",e=>{
 const b=e.target.closest("[data-rail-filter]");if(!b)return;
 railFilter=b.dataset.railFilter;peerMenuClose();renderRail();
});
$("#msgRailSearch").addEventListener("input",e=>{railQuery=e.target.value;renderRail();});
/* Layout 9A: tablet avatar-rail toggle (88px <-> 300px). */
$("#msgRailToggle")?.addEventListener("click",()=>{
 const layout=document.querySelector(".msg-layout"),open=layout.classList.toggle("rail-open"),btn=$("#msgRailToggle");
 btn.setAttribute("aria-expanded",String(open));
 btn.setAttribute("aria-label",open?"Collapse conversation list":"Expand conversation list");
});

/* ---- 4A Glass Compose Sheet (page) ---- */
let composeRecent=[],composeTimer=null,composeSeq=0;
function composeRow(x){
 const name=DRMUtils.esc(x.name);
 return '<button type="button" class="msg-compose-person" data-compose-peer="'+DRMUtils.esc(x.id)+'">'
 +'<span class="msg-compose-avwrap">'+avatarHtml(x.avatar,"msg-compose-avatar")+(x.online?'<span class="msg-compose-online" aria-label="Active now"></span>':"")+'</span>'
 +'<span class="msg-compose-copy"><b>'+name+'</b>'+DRMUtils.verifiedBadge(x.role)+'<span class="msg-compose-sub'+(x.online?" is-online":"")+'">'+(x.online?"Active now":"@"+DRMUtils.esc(x.username||""))+'</span></span></button>';
}
function composeRender(label,rows,emptyText){
 $("#msgComposeLabel").textContent=label;
 $("#msgComposeList").innerHTML=rows.length?rows.map(composeRow).join(""):'<p class="msg-compose-empty">'+DRMUtils.esc(emptyText)+'</p>';
}
function composeQuery(raw){
 const q=String(raw||"").trim().toLowerCase().replace(/^@+/,"");
 const seq=++composeSeq;clearTimeout(composeTimer);
 if(!q){composeRender("Recent",composeRecent,"No recent chats yet — search for a person above.");return;}
 if(q.length<2){composeRender("Recent",composeRecent.filter(x=>(x.name+" "+x.username).toLowerCase().includes(q)),"Keep typing to search all people.");return;}
 composeRender("People",[],"Searching people…");
 composeTimer=setTimeout(async()=>{
  try{
   const d=await api("messages/people-search?q="+encodeURIComponent(q));
   if(seq!==composeSeq)return;
   composeRender("People",(d.people||[]).map(x=>({id:x.id,name:x.name,username:x.username,avatar:x.avatar_url,online:!!x.online,role:x.role})),"No people match “"+q+"”.");
  }catch(err){if(seq===composeSeq)composeRender("People",[],err.message||"Search failed. Try again.");}
 },250);
}
function composeOpen(){
 const wrap=$("#msgComposeWrap");wrap.hidden=false;
 const input=$("#msgComposeInput");input.value="";
 composeRecent=[...convCache,...archivedCache].filter(c=>!c.blocked&&!c.restricted&&!c.spam).slice(0,8)
  .map(c=>({id:c.peer_id,name:c.peer_name,username:c.peer_username,avatar:c.peer_avatar_url,online:!!c.peer_online,role:c.peer_role}));
 composeRender("Recent",composeRecent,"No recent chats yet — search for a person above.");
 if(matchMedia("(hover:hover) and (pointer:fine)").matches)input.focus();
}
function composeClose(){$("#msgComposeWrap").hidden=true;composeSeq++;clearTimeout(composeTimer);}
$("#msgNewBtn").addEventListener("click",composeOpen);
$("#msgComposeCancel").addEventListener("click",composeClose);
$("#msgComposeWrap").addEventListener("click",e=>{if(e.target.id==="msgComposeWrap")composeClose();});
$("#msgComposeInput").addEventListener("input",e=>composeQuery(e.target.value));
$("#msgComposeList").addEventListener("click",e=>{
 const b=e.target.closest("[data-compose-peer]");if(!b)return;
 composeClose();openThread(b.dataset.composePeer);
});

/* ---- 5A thread: dock-identical rows, actions, seen ---- */
async function openThread(peerId){
 let d;try{d=await api("messages/thread?with="+encodeURIComponent(peerId));}catch(e){notice(e.message);return;}
 if(!d.peer){notice("Chat not found.");return;}
 const box=$("#msgInput");if(currentPeer&&currentPeer!==peerId){peerDrafts[currentPeer]=box.value;stashFailed(currentPeer);}
 currentPeer=peerId;lastThreadKey="";currentPeerName=d.peer.name||"";currentPeerAvatar=d.peer.avatar_url||"";
 replyTo=null;$("#msgReplyChip").hidden=true;
 threadMsgs=[...(d.messages||[]),...(failedByPeer[peerId]||[])];threadCursor=d.next_cursor||null;threadHasMore=!!d.has_more;threadLoadedOlder=false;threadLatestIds=new Set(threadMsgs.map(m=>m.id));
 document.body.classList.add("msg-thread-open");
 const role=!d.peer.role||d.peer.role==="user"?"Member":d.peer.role.charAt(0).toUpperCase()+d.peer.role.slice(1);
 $("#msgThreadHead").innerHTML='<button type="button" class="msg-back-btn" id="msgBackBtn" aria-label="Back to inbox">&larr;</button>'
  +avatarHtml(d.peer.avatar_url,"msg-avatar")
  +'<span class="msg-thread-title">'+DRMUtils.esc(d.peer.name)+DRMUtils.verifiedBadge(d.peer.role)+'</span>'
  +(d.peer.online?'<span class="msg-active-chip">Active now</span>':'<span class="msg-thread-role">'+DRMUtils.esc((d.peer.username?"@"+d.peer.username+" · ":"")+role)+'</span>');
 $("#msgThreadSearchWrap").hidden=false;deepReset();
 $("#msgComposer").hidden=false;
 box.value=peerDrafts[peerId]||"";$("#msgSend").classList.toggle("ready",!!box.value.trim());
 renderThread(threadMsgs,{stick:true});
 loadConversations();
 if(matchMedia("(hover:hover) and (pointer:fine)").matches)box.focus();
}
function hctl(kind,m,mine){
 const tips={react:"React with an emoji",reply:"Reply to this message",more:"More actions"};
 const svgs={react:'<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M13.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8 8.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zm-.75 3.941a.75.75 0 1 0-1 1.118A5.614 5.614 0 0 0 10 15a5.614 5.614 0 0 0 3.75-1.441.75.75 0 0 0-1-1.118A4.113 4.113 0 0 1 10 13.5a4.113 4.113 0 0 1-2.75-1.059z"/><path d="M10 .5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM2 10a8 8 0 1 1 16 0 8 8 0 0 1-16 0z"/></svg>',reply:'<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M6.497 1.035C7.593-.088 9.5.688 9.5 2.257V4.54c1.923.215 3.49 1.246 4.593 2.672C15.328 8.808 16 10.91 16 13v.305c0 .632-.465 1.017-.893 1.127-.422.11-.99.005-1.318-.493-.59-.894-1.2-1.482-1.951-1.859-.611-.307-1.359-.496-2.338-.558v2.23c0 1.57-1.908 2.346-3.003 1.222L.893 9.223a1.75 1.75 0 0 1 .001-2.444l5.603-5.744z"/></svg>',more:'<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8.25 4a1.75 1.75 0 1 0 3.5 0 1.75 1.75 0 0 0-3.5 0zm0 6a1.75 1.75 0 1 0 3.5 0 1.75 1.75 0 0 0-3.5 0zM10 17.75a1.75 1.75 0 1 1 0-3.5 1.75 1.75 0 0 1 0 3.5z"/></svg>'};
 const who=mine?((me&&(me.display_name||me.name||me.username))||"you"):currentPeerName;
 const label=kind==="more"?"More actions for message from "+who+": "+m.body:tips[kind];
 const extra=kind==="more"?' aria-haspopup="menu" aria-expanded="false" aria-controls="msgMsgMenu"':kind==="react"?' aria-haspopup="menu" aria-expanded="false" aria-controls="msgReactPop"':"";
 return '<button type="button" class="msg-dock-hctl" data-hctl="'+kind+'" data-mid="'+DRMUtils.esc(m.id)+'" aria-label="'+DRMUtils.esc(label)+'"'+extra+'>'+svgs[kind]+'</button>';
}
function renderThread(msgs,opts={}){
 threadMsgs=msgs;
 const key=JSON.stringify(msgs);
 if(key===lastThreadKey)return;
 lastThreadKey=key;
 const body=$("#msgThreadBody");
 const near=body.scrollHeight-body.scrollTop-body.clientHeight<160;
 threadById={};for(const m of msgs)threadById[m.id]=m;
 if(!msgs.length){body.innerHTML='<div class="msg-state">No messages yet — say hello.</div>';return;}
 const EM=window.DRMEmoji;let html="";
 msgs.forEach((m,i)=>{
  const mine=m.sender_id===me.id,prev=msgs[i-1],next=msgs[i+1];
  const showTime=i===0||Number(m.created_at)-Number(prev.created_at)>1800;
  if(showTime)html+='<div class="msg-dock-time">'+DRMUtils.esc(dockTime(m.created_at))+'</div>';
  const prevSame=!!prev&&prev.sender_id===m.sender_id&&!showTime;
  const nextSame=!!next&&next.sender_id===m.sender_id&&Number(next.created_at)-Number(m.created_at)<=1800;
  const gpos=!prevSame&&!nextSame?"g-single":!prevSame?"g-first":!nextSame?"g-last":"g-mid";
  const groupFirst=!prevSame&&!showTime&&i>0;
  const showAv=!mine&&!nextSame;
  const quote=m.reply?'<div class="msg-dock-quote"><strong>'+DRMUtils.esc(m.reply.sender_name)+'</strong><span>'+previewHtml(m.reply.body)+'</span></div>':"";
  const reacts=(m.reactions||[]).length?'<div class="msg-reacts">'+m.reactions.map(r=>'<span class="msg-react-chip'+(r.mine?" mine":"")+'" data-react-chip="'+DRMUtils.esc(m.id)+'" data-emoji="'+DRMUtils.esc(r.emoji)+'"'+(r.mine?' title="You reacted" aria-label="You reacted with '+DRMUtils.esc(r.emoji)+'"':"")+'>'+(EM?EM.inlineImg(r.emoji):DRMUtils.esc(r.emoji))+' '+r.count+(r.mine?'<img class="msg-react-mine-avatar" src="'+DRMUtils.esc(ownAvatar)+'" alt="" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">':"")+'</span>').join("")+'</div>':"";
  const eo=EM?EM.emojiOnly(m.body):{only:false,count:0};
  const big=eo.only&&eo.count<=3;
  const ctl=(m.failed||m.sending)?"":mine?hctl("more",m,mine)+hctl("reply",m,mine)+hctl("react",m,mine):hctl("react",m,mine)+hctl("reply",m,mine)+hctl("more",m,mine);
  html+='<div class="msg-dock-row '+(mine?"mine":"theirs")+(groupFirst?" group-first":"")+'" data-mid="'+DRMUtils.esc(m.id)+'">'
   +(mine?"":(showAv?avatarHtml(currentPeerAvatar,"msg-dock-mini-avatar"):'<span class="msg-dock-mini-avatar" style="visibility:hidden" aria-hidden="true"></span>'))
   +(mine?'<span class="msg-dock-hoverctl">'+ctl+'</span>':"")
   +'<div class="msg-dock-bubblewrap">'+quote
   +'<div class="msg-dock-bubble '+gpos+(m.failed?" msg-failed":"")+(big?" msg-emoji-big":"")+(gifUrl(m.body)?" msg-dock-bubble-gif":"")+(isLike(m.body)?" msg-dock-bubble-like":"")+'" data-fulltime="'+DRMUtils.esc(fullTime(m.created_at))+'">'+bodyHtml(m.body)+'</div>'
   +reacts+((m.failed||m.sending)?failedRow(m):"")+'</div>'
   +(mine?"":'<span class="msg-dock-hoverctl">'+ctl+'</span>')
   +'</div>';
 });
 const last=msgs[msgs.length-1];
 if(last&&!last.failed&&!last.sending&&last.sender_id===me.id&&last.read_at){
  html+='<span class="msg-dock-seen" title="Seen · '+DRMUtils.esc(dockTime(last.read_at))+'"><img src="'+DRMUtils.esc(currentPeerAvatar||"/assets/icons/default-avatar.svg")+'" alt="" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'"></span>'
   +'<span class="msg-dock-status">Seen · '+DRMUtils.esc(dockTime(last.read_at))+'</span>';
 }else if(last&&!last.failed&&!last.sending&&last.sender_id===me.id&&Date.now()/1000-Number(last.created_at)<86400){
  const t=DRMUtils.timeAgo(last.created_at,{unit:"s"});
  html+='<span class="msg-dock-status">'+(t==="just now"?"Sent just now":"Sent "+t+" ago")+'</span>';
 }
 body.innerHTML=html;
 deepHighlight(false);
 if(opts.preserveHeight!=null)body.scrollTop=body.scrollHeight-opts.preserveHeight+(opts.preserveTop||0);
 else if(near||opts.stick)body.scrollTop=body.scrollHeight;
}
/* 4A Deep Jump Search (gallery uiux-errors-10g): server-side search
   across ALL messages in the thread (the old rail only dimmed the
   loaded page and reported "0 matching" for older messages — deleted
   at the root). Results list + ↑ older / ↓ newer; clicking a result
   loads the window around that message and rings it yellow. While
   jumped into history, polling does not yank the thread back to the
   latest page; ↓ Latest (or sending) returns. */
let deep={q:"",results:[],total:0,hasMore:false,index:-1,seq:0,jumped:false,timer:null};
function deepReset(){
 deep.seq++;clearTimeout(deep.timer);
 deep={q:"",results:[],total:0,hasMore:false,index:-1,seq:deep.seq,jumped:false,timer:null};
 const input=$("#msgThreadSearch");if(input)input.value="";
 deepRender();
}
function deepNote(){
 const note=$("#msgThreadSearchNote"),meta=$("#msgDeepSearchMeta");
 const up=$("#msgDeepSearchUp"),down=$("#msgDeepSearchDown"),latest=$("#msgDeepSearchLatest");
 const has=deep.results.length>0;
 up.disabled=down.disabled=!has;
 latest.hidden=!deep.jumped;
 meta.hidden=!(deep.q||deep.jumped);
 if(deep.index>=0&&has)note.textContent="Match "+(deep.index+1)+" of "+deep.total+" · searched all messages";
 else if(deep.q&&deep.total)note.textContent=deep.total+" matching message"+(deep.total===1?"":"s")+" · searched all messages";
 else if(deep.q)note.textContent=deep.searching?"Searching all messages…":"No matches in this conversation.";
 else note.textContent=deep.jumped?"Viewing older messages.":"";
}
function deepSnippet(body,q){
 const text=String(body||"");
 const at=text.toLowerCase().indexOf(q.toLowerCase());
 if(at<0)return DRMUtils.esc(text.slice(0,140));
 const from=Math.max(0,at-50),to=Math.min(text.length,at+q.length+70);
 return (from>0?"…":"")+DRMUtils.esc(text.slice(from,at))+"<mark>"+DRMUtils.esc(text.slice(at,at+q.length))+"</mark>"+DRMUtils.esc(text.slice(at+q.length,to))+(to<text.length?"…":"");
}
function deepRender(){
 const box=$("#msgDeepSearchResults");
 if(!deep.q||!deep.results.length){box.hidden=true;box.innerHTML="";deepNote();return;}
 box.hidden=false;
 box.innerHTML=deep.results.map((r,i)=>{
  const who=r.sender_id===me.id?"You":currentPeerName;
  return '<button type="button" class="msg-deepsearch-result'+(i===deep.index?" is-current":"")+'" data-deep-index="'+i+'"><span class="msg-deepsearch-copy"><span class="msg-deepsearch-snippet">'+deepSnippet(r.body,deep.q)+'</span><span class="msg-deepsearch-when">'+DRMUtils.esc(who)+" · "+DRMUtils.esc(fullTime(r.created_at))+'</span></span></button>';
 }).join("")+(deep.hasMore?'<button type="button" class="msg-deepsearch-more" id="msgDeepSearchMore">Load more matches</button>':"");
 deepNote();
}
function deepHighlight(scroll){
 document.querySelectorAll("#msgThreadBody .msg-dock-row.is-search-hit").forEach(r=>r.classList.remove("is-search-hit"));
 const cur=deep.results[deep.index];
 if(!cur)return;
 const row=document.querySelector('#msgThreadBody .msg-dock-row[data-mid="'+CSS.escape(String(cur.id))+'"]');
 if(!row)return;
 row.classList.add("is-search-hit");
 if(scroll){
  const body=$("#msgThreadBody"),br=body.getBoundingClientRect(),rr=row.getBoundingClientRect();
  body.scrollTop+=rr.top-br.top-(body.clientHeight-rr.height)/2;
 }
}
async function deepSearch(offset){
 const q=$("#msgThreadSearch").value.trim();
 if(!currentPeer)return;
 if(!q){deep.seq++;deep.q="";deep.results=[];deep.total=0;deep.hasMore=false;deep.index=-1;deep.searching=false;deepRender();deepHighlight(false);return;}
 const peer=currentPeer,seq=++deep.seq;
 deep.q=q;deep.searching=true;
 if(!offset){deep.results=[];deep.total=0;deep.index=-1;}
 deepRender();
 try{
  const d=await api("messages/thread-search?with="+encodeURIComponent(peer)+"&q="+encodeURIComponent(q)+"&offset="+encodeURIComponent(offset||0));
  if(seq!==deep.seq||peer!==currentPeer)return;
  deep.searching=false;
  deep.results=offset?[...deep.results,...(d.results||[])]:d.results||[];
  deep.total=Number(d.total||0);deep.hasMore=!!d.has_more;
  deepRender();
 }catch(e){
  if(seq!==deep.seq||peer!==currentPeer)return;
  deep.searching=false;deep.results=[];deep.total=0;deep.hasMore=false;deepRender();
  $("#msgThreadSearchNote").textContent=e.message||"Search failed. Try again.";
  $("#msgDeepSearchMeta").hidden=false;
 }
}
async function deepJump(index){
 const r=deep.results[index];
 if(!r||!currentPeer)return;
 const peer=currentPeer,seq=++deep.seq;
 deep.index=index;deepRender();
 try{
  const d=await api("messages/thread?with="+encodeURIComponent(peer)+"&around="+encodeURIComponent(r.id));
  if(seq!==deep.seq||peer!==currentPeer)return;
  stashFailed(peer);
  deep.jumped=true;
  threadCursor=d.next_cursor||null;threadHasMore=!!d.has_more;threadLoadedOlder=true;
  threadLatestIds=new Set((d.messages||[]).map(m=>m.id));
  lastThreadKey="";
  renderThread([...(d.messages||[]),...(failedByPeer[peer]||[])]);
  deepRender();deepHighlight(true);
 }catch(e){if(seq===deep.seq&&peer===currentPeer)notice(e.message||"Could not jump to that message.");}
}
async function deepExitJump(){
 if(!currentPeer)return;
 const peer=currentPeer;
 deep.jumped=false;deep.index=-1;
 try{
  const d=await api("messages/thread?with="+encodeURIComponent(peer));
  if(peer!==currentPeer)return;
  stashFailed(peer);
  threadCursor=d.next_cursor||null;threadHasMore=!!d.has_more;threadLoadedOlder=false;
  threadLatestIds=new Set((d.messages||[]).map(m=>m.id));
  lastThreadKey="";
  renderThread([...(d.messages||[]),...(failedByPeer[peer]||[])],{stick:true});
 }catch(e){notice(e.message||"Could not load the latest messages.");}
 deepRender();deepHighlight(false);
}
/* While jumped, refresh() deliberately leaves the history window
   alone, so in-window changes reload the window (or leave it). */
async function deepAfterChange(removedId){
 if(!deep.jumped){lastThreadKey="";await refresh();return;}
 const cur=deep.results[deep.index];
 if(removedId&&cur&&String(cur.id)===String(removedId)){await deepExitJump();await deepSearch(0);return;}
 if(deep.index>=0)await deepJump(deep.index);
}
$("#msgThreadSearch").addEventListener("input",()=>{
 clearTimeout(deep.timer);
 deep.timer=setTimeout(()=>deepSearch(0),350);
});
$("#msgThreadSearch").addEventListener("keydown",e=>{
 if(e.key!=="Enter")return;
 e.preventDefault();clearTimeout(deep.timer);deepSearch(0);
});
$("#msgDeepSearchGo").addEventListener("click",()=>{clearTimeout(deep.timer);deepSearch(0);});
$("#msgDeepSearchResults").addEventListener("click",e=>{
 if(e.target.closest("#msgDeepSearchMore")){deepSearch(deep.results.length);return;}
 const b=e.target.closest("[data-deep-index]");
 if(b)deepJump(Number(b.dataset.deepIndex));
});
/* Results are newest-first: ↑ goes to the older match, ↓ the newer. */
$("#msgDeepSearchUp").addEventListener("click",()=>{
 if(!deep.results.length)return;
 deepJump(deep.index<0?0:(deep.index+1)%deep.results.length);
});
$("#msgDeepSearchDown").addEventListener("click",()=>{
 if(!deep.results.length)return;
 deepJump(deep.index<0?0:(deep.index-1+deep.results.length)%deep.results.length);
});
$("#msgDeepSearchLatest").addEventListener("click",deepExitJump);

function replySet(m){
 replyTo=m;
 const who=m.sender_id===me.id?"yourself":currentPeerName;
 const gif=gifUrl(m.body),thumb=$("#msgReplyThumb");
 $("#msgReplyTitle").textContent="Replying to "+who;
 $("#msgReplySub").textContent=gif?gifLabel(gif):(isLike(m.body)?"👍 Like":(m.body.length>80?m.body.slice(0,80)+"…":m.body));
 if(thumb){thumb.onerror=()=>{thumb.hidden=true;};thumb.hidden=!gif;if(gif)thumb.src=gif;else thumb.removeAttribute("src");}
 $("#msgReplyChip").hidden=false;
 if(matchMedia("(hover:hover) and (pointer:fine)").matches)$("#msgInput").focus();
}
function replyClear(){replyTo=null;$("#msgReplyChip").hidden=true;const thumb=$("#msgReplyThumb");if(thumb){thumb.hidden=true;thumb.removeAttribute("src");}}
$("#msgReplyCancel").addEventListener("click",()=>{replyClear();$("#msgInput").focus();});

async function reactToggle(mid,emoji){
 const m=threadById[mid];if(!m)return;
 const mine=(m.reactions||[]).find(r=>r.mine);
 try{
  if(mine&&mine.emoji===emoji)await api("messages/"+encodeURIComponent(mid)+"/reactions",{method:"DELETE"});
  else await api("messages/"+encodeURIComponent(mid)+"/reactions",{method:"POST",body:JSON.stringify({emoji})});
  await deepAfterChange();
 }catch(e){notice(e.message||"Reaction failed.");}
}
function reactPopClose(){$("#msgReactPop").hidden=true;reactMsg=null;}
function reactPopOpen(mid,btn){
 const p=$("#msgReactPop");reactMsg=mid;p.hidden=false;
 const r=btn.getBoundingClientRect();
 p.style.left=Math.max(8,Math.min(r.left+r.width/2-p.offsetWidth/2,window.innerWidth-p.offsetWidth-8))+"px";
 p.style.top=Math.max(8,r.top-p.offsetHeight-8)+"px";
}
$("#msgReactPop").addEventListener("click",async e=>{
 const b=e.target.closest("[data-react]");if(!b||!reactMsg)return;
 const mid=reactMsg;reactPopClose();await reactToggle(mid,b.dataset.react);
});
function msgMenuClose(){$("#msgMsgMenu").hidden=true;if(msgMenuBtn)msgMenuBtn.setAttribute("aria-expanded","false");msgMenuBtn=null;msgMenuMsg=null;}
function msgMenuOpen(mid,btn){
 const m=$("#msgMsgMenu");
 if(msgMenuMsg===mid&&!m.hidden){msgMenuClose();return;}
 if(msgMenuBtn&&msgMenuBtn!==btn)msgMenuBtn.setAttribute("aria-expanded","false");
 msgMenuMsg=mid;msgMenuBtn=btn;btn.setAttribute("aria-expanded","true");
 const r=btn.getBoundingClientRect();m.hidden=false;
 m.style.left=Math.max(8,Math.min(r.left+r.width/2-m.offsetWidth/2,window.innerWidth-m.offsetWidth-8))+"px";
 const above=r.top-m.offsetHeight-15;
 m.style.top=(above>=8?above:Math.min(r.bottom+15,window.innerHeight-m.offsetHeight-8))+"px";
}
/* 5A Forward sheet Recent + People (gallery uiux-errors-10e): Recent
   chats first, then People from /api/messages/people-search (2+ chars)
   so a new follower with no chat yet can still receive a forward.
   The API hides banned/suspended and block/restrict either way; the
   send endpoint re-enforces blocks server-side. */
let fwdPeople={q:"",list:[],loading:false},fwdTimer=null;
function fwdRow(id,name,username,avatar){return '<button type="button" class="msg-pop-person" data-fwd="'+DRMUtils.esc(id)+'">'+avatarHtml(avatar,"msg-pop-avatar")+'<span class="msg-fwd-meta"><b>'+DRMUtils.esc(name)+'</b><span>'+(username?"@"+DRMUtils.esc(username):"")+'</span></span><span class="msg-fwd-send">Send</span></button>';}
function forwardRender(){
 const q=($("#msgForwardSearch").value||"").trim().toLowerCase().replace(/^@+/,"");
 const seen=new Set(),recent=[];
 for(const c of [...convCache,...archivedCache]){if(!c.peer_id||seen.has(String(c.peer_id)))continue;seen.add(String(c.peer_id));if(!q||(c.peer_name||"").toLowerCase().includes(q)||(c.peer_username||"").toLowerCase().includes(q))recent.push(c);}
 const recentIds=new Set(recent.map(c=>String(c.peer_id)));
 let peopleHtml;
 if(q.length<2)peopleHtml='<div class="msg-pop-note">Search 2+ letters — new followers included, no chat needed.</div>';
 else if(fwdPeople.q!==q||fwdPeople.loading)peopleHtml='<div class="msg-pop-note">Searching people…</div>';
 else{const people=fwdPeople.list.filter(x=>!recentIds.has(String(x.id)));peopleHtml=people.length?people.map(x=>fwdRow(x.id,x.name,x.username,x.avatar_url)).join(""):'<div class="msg-pop-note">No people match “'+DRMUtils.esc(q)+'”.</div>';}
 $("#msgForwardList").innerHTML='<div class="msg-fwd-label">Recent chats</div>'+(recent.length?recent.map(c=>fwdRow(c.peer_id,c.peer_name,c.peer_username,c.peer_avatar_url)).join(""):'<div class="msg-pop-note">'+(q?"No recent chats match.":"No recent chats yet.")+'</div>')+'<div class="msg-fwd-label">People</div>'+peopleHtml;
}
function fwdPeopleFetch(q){
 clearTimeout(fwdTimer);
 if(q.length<2){fwdPeople={q:"",list:[],loading:false};forwardRender();return;}
 fwdPeople={q,list:[],loading:true};forwardRender();
 fwdTimer=setTimeout(async()=>{
  try{const d=await api("messages/people-search?q="+encodeURIComponent(q));if(fwdPeople.q===q){fwdPeople={q,list:d.people||[],loading:false};forwardRender();}}
  catch{if(fwdPeople.q===q){fwdPeople={q,list:[],loading:false};forwardRender();}}
 },250);
}
function forwardOpen(body,btn){
 forwardBody=body;const el=$("#msgForwardPop");
 const sub=$("#msgForwardSub");if(sub)sub.textContent=String(body||"").slice(0,90);
 const search=$("#msgForwardSearch");search.value="";
 fwdPeople={q:"",list:[],loading:false};
 forwardRender();el.hidden=false;
 const r=btn.getBoundingClientRect();
 el.style.left=Math.max(8,Math.min(r.left+r.width/2-el.offsetWidth/2,window.innerWidth-el.offsetWidth-8))+"px";
 el.style.top=Math.max(8,Math.min(r.top-el.offsetHeight-15,window.innerHeight-el.offsetHeight-8))+"px";
 if(matchMedia("(hover:hover) and (pointer:fine)").matches)search.focus();
}
$("#msgForwardSearch").addEventListener("input",e=>{fwdPeopleFetch(e.target.value.trim().toLowerCase().replace(/^@+/,""));forwardRender();});
$("#msgForwardList").addEventListener("click",async e=>{
 const b=e.target.closest("[data-fwd]");if(!b||!forwardBody)return;
 const body=forwardBody;b.disabled=true;
 try{await api("messages",{method:"POST",body:JSON.stringify({recipient_id:b.dataset.fwd,body})});$("#msgForwardPop").hidden=true;forwardBody="";notice("Forwarded.");loadConversations();}
 catch(err){b.disabled=false;notice(err.message||"Forward failed. Try again.");}
});
document.querySelectorAll("[data-fwdclose]").forEach(b=>b.addEventListener("click",()=>{$("#msgForwardPop").hidden=true;}));
$("#msgMsgMenu").addEventListener("click",async e=>{
 const b=e.target.closest("[data-msgact]");if(!b||!msgMenuMsg)return;
 const mid=msgMenuMsg,m=threadById[mid],btn=msgMenuBtn;msgMenuClose();if(!m)return;
 const act=b.dataset.msgact;
 if(act==="remove"){
  const mine=m.sender_id===me.id;
  const choice=await confirmBox("Delete message?",mine?"Delete for me removes it for you only. Delete for everyone removes it for both of you.":"This deletes the message for you only. The other person can still see it.",mine?"Delete for everyone":"Delete for me",mine?"Delete for me":null);
  if(!choice)return;
  try{
   if(choice==="ok"&&mine)await api("messages/"+encodeURIComponent(mid),{method:"DELETE"});
   else await api("messages/"+encodeURIComponent(mid)+"/remove",{method:"POST",body:"{}"});
   await deepAfterChange(mid);notice(choice==="ok"&&mine?"Message deleted for everyone.":"Message deleted.");
  }catch(err){notice(err.message||"Delete failed. Try again.");}
  return;
 }
 if(act==="forward"){forwardOpen(m.body,btn||b);return;}
 if(act==="report"){
  if(await confirmBox("Report message?","Our team will review this message. The other person won't be told.","Report")){
   try{const d=await api("messages/"+encodeURIComponent(mid)+"/report",{method:"POST",body:"{}"});notice(d.already?"Already reported. Thank you.":"Reported. Thank you.");}
   catch(err){notice(err.message||"Report failed. Try again.");}
  }
 }
});
$("#msgThreadBody").addEventListener("click",e=>{
 const retryBtn=e.target.closest("[data-failed-retry]");
 if(retryBtn){failedRetry(retryBtn.dataset.failedRetry);return;}
 const deleteBtn=e.target.closest("[data-failed-delete]");
 if(deleteBtn){failedDelete(deleteBtn.dataset.failedDelete);return;}
 const link=e.target.closest("[data-msg-link]");
 if(link){e.preventDefault();linkSheetOpen(link.dataset.msgLink,link);return;}
 const chip=e.target.closest("[data-react-chip]");
 if(chip){reactToggle(chip.dataset.reactChip,chip.dataset.emoji);return;}
 const ctl=e.target.closest("[data-hctl]");
 if(!ctl){
  if(matchMedia("(max-width:760px)").matches){
   const row=e.target.closest(".msg-dock-row");
   const was=row&&row.classList.contains("actions-open");
   document.querySelectorAll("#msgThreadBody .msg-dock-row.actions-open").forEach(r=>r.classList.remove("actions-open"));
   if(row&&!was&&e.target.closest(".msg-dock-bubblewrap"))row.classList.add("actions-open");
  }
  return;
 }
 const mid=ctl.dataset.mid,m=threadById[mid];if(!m||String(mid).startsWith("tmp"))return;
 if(ctl.dataset.hctl==="react")reactPopOpen(mid,ctl);
 else if(ctl.dataset.hctl==="reply")replySet(m);
 else if(ctl.dataset.hctl==="more")msgMenuOpen(mid,ctl);
});

/* 7A Failed Bubble + Retry (gallery uiux-errors-10d): same flow as
   the dock — failed send stays as a red-ring bubble with
   Retry/Delete; the composer is never overwritten by a failure. */
let failedByPeer={};
function stashFailed(peer){
 if(!peer)return;
 const failed=threadMsgs.filter(m=>m.failed||m.sending);
 if(failed.length)failedByPeer[peer]=failed;else delete failedByPeer[peer];
}
function failedRow(m){
 if(m.sending)return '<div class="msg-failed-row"><span class="msg-failed-label is-sending">Sending…</span></div>';
 return '<div class="msg-failed-row"><span class="msg-failed-label">⚠ Not sent</span>'
  +'<button type="button" class="msg-failed-btn" data-failed-retry="'+DRMUtils.esc(m.id)+'">Retry</button>'
  +'<button type="button" class="msg-failed-btn is-delete" data-failed-delete="'+DRMUtils.esc(m.id)+'">Delete</button></div>';
}
function failedRender(){lastThreadKey="";renderThread(threadMsgs.slice(),{stick:true});stashFailed(currentPeer);}
async function deliver(peer,msg){
 try{
  await api("messages",{method:"POST",body:JSON.stringify({recipient_id:peer,body:msg.body,reply_to_id:msg.reply_to_id||null})});
  threadMsgs=threadMsgs.filter(m=>m.id!==msg.id);
  if(failedByPeer[peer]){failedByPeer[peer]=failedByPeer[peer].filter(m=>m.id!==msg.id);if(!failedByPeer[peer].length)delete failedByPeer[peer];}
  lastThreadKey="";await refresh();
 }catch(e){
  msg.sending=false;msg.failed=true;
  if(peer===currentPeer)failedRender();
  else{const list=failedByPeer[peer]||[];if(!list.some(m=>m.id===msg.id))list.push(msg);failedByPeer[peer]=list;}
 }
}
async function sendCurrent(){
 const box=$("#msgInput"),body=box.value.trim();
 if(!currentPeer||!body||sending)return;sending=true;
 $("#msgSend").disabled=true;
 const peer=currentPeer,replyId=replyTo?replyTo.id:null;
 delete peerDrafts[peer];box.value="";$("#msgSend").classList.remove("ready");replyClear();syncDraftPill(peer);
 const msg={id:"tmp"+Date.now()+Math.random().toString(36).slice(2,7),sender_id:me.id,body,created_at:Math.floor(Date.now()/1000),read_at:null,reply:null,reactions:[],reply_to_id:replyId,sending:true};
 renderThread([...threadMsgs,msg],{stick:true});
 await deliver(peer,msg);
 if(deep.jumped&&peer===currentPeer)await deepExitJump();
 $("#msgSend").disabled=false;sending=false;
 if(matchMedia("(hover:hover) and (pointer:fine)").matches)box.focus();
}
async function failedRetry(mid){
 const msg=threadMsgs.find(m=>m.id===mid);
 if(!msg||msg.sending||!currentPeer||sending)return;
 sending=true;msg.failed=false;msg.sending=true;failedRender();
 await deliver(currentPeer,msg);
 sending=false;
}
function failedDelete(mid){
 threadMsgs=threadMsgs.filter(m=>m.id!==mid);
 failedRender();
}
async function refresh(){
 try{
  if(currentPeer&&!deep.jumped){
   const peer=currentPeer;
   const d=await api("messages/thread?with="+encodeURIComponent(peer));
   if(peer!==currentPeer)return;
   const latest=d.messages||[],latestIds=new Set(latest.map(m=>m.id));
   const retained=threadMsgs.filter(m=>!latestIds.has(m.id)&&!threadLatestIds.has(m.id)&&!String(m.id).startsWith("tmp"));
   if(!threadLoadedOlder){threadCursor=d.next_cursor||null;threadHasMore=!!d.has_more;}
   threadLatestIds=latestIds;
   renderThread([...retained,...latest]);
  }
  await loadConversations();
 }catch{}
}
$("#msgThreadHead").addEventListener("click",e=>{
 if(e.target.closest("#msgBackBtn")){
  if(currentPeer){peerDrafts[currentPeer]=$("#msgInput").value;stashFailed(currentPeer);}
  $("#msgInput").value="";$("#msgSend").classList.remove("ready");
  document.body.classList.remove("msg-thread-open");
  currentPeer=null;lastThreadKey="";threadMsgs=[];threadById={};threadCursor=null;threadHasMore=false;threadLoadedOlder=false;threadLatestIds=new Set();
  replyClear();$("#msgComposer").hidden=true;$("#msgThreadSearchWrap").hidden=true;deepReset();
  $("#msgThreadBody").innerHTML='<div class="msg-state">Pick a conversation.</div>';
  $("#msgThreadHead").innerHTML='<span class="msg-thread-title">Select a conversation</span>';
  loadConversations();
 }
});
$("#msgConvList").addEventListener("click",e=>{
 if(e.target.closest("[data-compose-page]")){composeOpen();return;}
 const menuBtn=e.target.closest(".msg-conv-menu");
 if(menuBtn){e.stopPropagation();const row=menuBtn.closest("[data-peer]");if(row)peerMenuOpen(row.dataset.peer,menuBtn);return;}
 const b=e.target.closest("[data-peer]");if(b)openThread(b.dataset.peer);
});
$("#msgConvList").addEventListener("keydown",e=>{
 if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-peer]")){e.preventDefault();openThread(e.target.dataset.peer);}
});
async function loadOlderThread(){
 if(!currentPeer||!threadHasMore||threadLoadingOlder||!threadCursor)return;
 threadLoadingOlder=true;
 const peer=currentPeer,body=$("#msgThreadBody"),prevHeight=body.scrollHeight,prevTop=body.scrollTop;
 try{
  const d=await api("messages/thread?with="+encodeURIComponent(peer)+"&before="+encodeURIComponent(threadCursor));
  if(peer!==currentPeer)return;
  const seen=new Set(threadMsgs.map(m=>m.id));
  threadCursor=d.next_cursor||null;threadHasMore=!!d.has_more;threadLoadedOlder=true;
  renderThread([...(d.messages||[]).filter(m=>!seen.has(m.id)),...threadMsgs],{preserveHeight:prevHeight,preserveTop:prevTop});
 }catch{}finally{threadLoadingOlder=false;}
}
$("#msgThreadBody").addEventListener("scroll",()=>{if($("#msgThreadBody").scrollTop<80)loadOlderThread();},{passive:true});
$("#msgSend").addEventListener("click",sendCurrent);
$("#msgInput").addEventListener("input",e=>{if(currentPeer){peerDrafts[currentPeer]=e.target.value;syncDraftPill(currentPeer);}$("#msgSend").classList.toggle("ready",!!e.target.value.trim());});
$("#msgInput").addEventListener("keydown",e=>{
 if(e.key!=="Enter"||e.shiftKey)return;
 const enterToSend=!window.DRMSettings||window.DRMSettings.get("chatEnterToSend")!==false;
 if(enterToSend||e.ctrlKey||e.metaKey){e.preventDefault();sendCurrent();}
});
async function sendGif(){
 const inp=$("#msgGifUrl"),url=(inp?.value||"").trim();if(!currentPeer)return;
 if(!gifUrl(url)){notice("Paste a GIF link — https and ending in .gif.");inp?.focus();return;}
 try{await api("messages",{method:"POST",body:JSON.stringify({recipient_id:currentPeer,body:url})});inp.value="";$("#msgGifPop").hidden=true;$("#msgGifBtn")?.setAttribute("aria-expanded","false");if(deep.jumped)await deepExitJump();else{lastThreadKey="";await refresh();}}
 catch(e){notice(e.message);}
}
$("#msgGifBtn")?.addEventListener("click",()=>{const el=$("#msgGifPop");if(!el)return;el.hidden=!el.hidden;$("#msgGifBtn").setAttribute("aria-expanded",String(!el.hidden));if(!el.hidden&&matchMedia("(hover:hover) and (pointer:fine)").matches)$("#msgGifUrl")?.focus();});
$("#msgGifSend")?.addEventListener("click",sendGif);
$("#msgGifUrl")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();sendGif();}});
document.querySelectorAll("[data-popclose]").forEach(b=>b.addEventListener("click",()=>{$("#msgGifPop").hidden=true;}));
document.addEventListener("click",e=>{
 const gif=$("#msgGifPop");
 if(gif&&!gif.hidden&&!e.target.closest("#msgGifPop")&&!e.target.closest("#msgGifBtn"))gif.hidden=true;
 if(!e.target.closest("#msgPeerMenu")&&!e.target.closest(".msg-conv-menu"))peerMenuClose();
 if(!e.target.closest("#msgMsgMenu")&&!e.target.closest('[data-hctl="more"]'))msgMenuClose();
 if(!e.target.closest("#msgReactPop")&&!e.target.closest('[data-hctl="react"]'))reactPopClose();
 if(!e.target.closest("#msgForwardPop")&&!e.target.closest("#msgMsgMenu")&&!e.target.closest("#msgLinkSheet"))$("#msgForwardPop").hidden=true;
});
document.addEventListener("keydown",e=>{
 if(e.key!=="Escape")return;
 if(!$("#msgComposeWrap").hidden){composeClose();return;}
 if(!$("#msgConfirm").hidden){$("#msgConfirmCancel").click();return;}
 peerMenuClose();msgMenuClose();reactPopClose();$("#msgForwardPop").hidden=true;
});
init();
