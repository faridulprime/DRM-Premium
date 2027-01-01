/* Messenger panel + dock (moved 2026-12-25 from homepage/homepage.js).
   Classic script, shared global scope: loads AFTER homepage.js and
   site-builder.js on the homepage, preserving the old order. */
/* ===== Messenger (Facebook dark-mode style, 2026-12-12) ===== */
let msgPanelTimer=null,msgDockTimer=null,msgDockPeer=null,msgDockName="",msgDockAvatar="",msgDockLastKey="",msgPanelCache=[];
let msgReplyTo=null,msgRowMenuPeer=null,msgDockMenuMsg=null,msgDockMenuBtn=null,msgReactMsg=null,msgDockById={};
/* Thread pagination: newest page loads first; scrolling to the top loads
   the next older page via the API cursor. msgDockLatestIds tracks the
   latest page so polling can merge new messages without dropping the
   older history already loaded (or resurrecting deleted ones). */
let msgDockCursor=null,msgDockHasMore=false,msgDockLoadingOlder=false,msgDockLoadedOlder=false,msgDockLatestIds=new Set();
async function msgApi(path,opts={}){const r=await fetch("/api/"+path,{...opts,headers:{"Content-Type":"application/json",...(opts.headers||{})},credentials:"same-origin"});let d={};try{d=await r.json()}catch{}if(!r.ok)throw new Error(d.error||("Request failed ("+r.status+")"));return d}
function msgFullTime(ts){return new Date(Number(ts)*1000).toLocaleString([],{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"})}
function msgDockTime(ts){const d=new Date(Number(ts)*1000),now=new Date();const sameDay=d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth()&&d.getDate()===now.getDate();return sameDay?d.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):msgFullTime(ts);}
function msgAvatar(url,cls){return '<span class="'+cls+'"><img src="'+DRMUtils.esc(url||"/assets/icons/default-avatar.svg")+'" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'"></span>';}
/* Panel anchors to the MESSENGER icon, not the header/screen top:
   on mobile the icon sits in the row above the audio player, and a
   fixed top started the panel above it (owner order 2026-12-17).
   Mobile: flush under the icon (no gap). Desktop: icon bottom + 4px.
   Fixed positioning measured from the icon rect, recomputed on
   resize/rotate/scroll so the panel follows the icon and overlays
   the player/content; clamped so it never leaves the viewport top,
   max-height cap leaves 12px at the screen bottom, list scrolls
   inside. Same pattern as notifications' notifPlacePanel. */
function msgPlacePanel(){const p=$("#messengerPanel"),b=$("#messengerButton");if(!p)return;if(!b||b.hidden){p.style.top="";p.style.maxHeight="";return;}const r=b.getBoundingClientRect();const gap=5;const top=Math.max(8,Math.round(r.bottom)+gap);p.style.top=top+"px";const vv=window.visualViewport,bottom=vv?vv.offsetTop+vv.height:window.innerHeight;p.style.maxHeight=Math.max(0,bottom-top-12)+"px";}
function msgRePlacePanel(){const p=$("#messengerPanel");if(p&&!p.hidden)msgPlacePanel();}
window.addEventListener("resize",msgRePlacePanel);
window.addEventListener("orientationchange",msgRePlacePanel);
window.addEventListener("scroll",msgRePlacePanel,{passive:true});
/* Keyboard fit: fixed bottom/top panels are laid out against the layout
   viewport, so an on-screen keyboard (visual viewport only) covered the
   dock composer. While the visual viewport is keyboard-shrunk, pin the
   mobile dock inside it; otherwise clear inline size so the CSS sheet
   (50px top/bottom) owns it again. */
function msgFitDock(){const w=$("#dockWindow");if(!w)return;const vv=window.visualViewport;if(w.hidden||!vv||window.innerWidth>760||vv.height>=window.innerHeight-80){w.style.top="";w.style.bottom="";w.style.height="";return;}w.style.top=(vv.offsetTop+8)+"px";w.style.bottom="auto";w.style.height=Math.max(0,vv.height-16)+"px";}
if(window.visualViewport){window.visualViewport.addEventListener("resize",()=>{msgFitDock();msgRePlacePanel();});window.visualViewport.addEventListener("scroll",()=>{msgFitDock();msgRePlacePanel();});}
function msgSheetLock(){const open=($("#messengerPanel")&&!$("#messengerPanel").hidden)||($("#dockWindow")&&!$("#dockWindow").hidden);document.body.classList.toggle("msg-sheet-open",!!open&&window.innerWidth<=760);}
/* Speed: Messenger/emoji/online-people assets load on first open, not homepage load. */
let msgAssetsPromise=null,msgAssetsLoaded=false,msgEmojiInit=false;
function msgInitEmoji(){if(msgEmojiInit||!window.DRMEmoji)return;msgEmojiInit=true;const dockPicker=DRMEmoji.createPicker({input:$("#dockInput"),button:$("#dockEmojiBtn")});document.querySelector(".msg-dock-fieldwrap")?.appendChild(dockPicker.el);document.querySelectorAll("#dockReactPop [data-react]").forEach(function(b){b.innerHTML=DRMEmoji.inlineImg(b.dataset.react);});DRMEmoji.onReady(function(){msgDockLastKey="";if(msgDockPeer)loadMsgDock();if(!$("#messengerPanel")?.hidden)loadMsgPanel();});}
function ensureMsgAssets(){if(msgAssetsPromise)return msgAssetsPromise;const css=["/messages/messages.css?v=messages-72-dockfix","/messages/online-people/online-people.css?v=online-people-14-vvfit","/emoji-picker/emoji-picker.css?v=emoji-19-vvfit"];css.forEach(href=>{if(!document.querySelector('link[href="'+href+'"]')){const l=document.createElement("link");l.rel="stylesheet";l.href=href;document.head.appendChild(l);}});const js=["/emoji-picker/emoji-picker.js?v=emoji-14-vvfit","/messages/online-people/online-people.js?v=online-people-10-uiux10h"];msgAssetsPromise=Promise.all(js.map(src=>new Promise(res=>{const sc=document.createElement("script");sc.src=src;sc.onload=res;sc.onerror=res;document.body.appendChild(sc);}))).then(()=>{msgAssetsLoaded=true;msgInitEmoji();});return msgAssetsPromise;}
/* Panel scroll containment: wheel inside a panel never scrolls the page behind. */
function panelWheelGuard(el){if(!el||el.dataset.wheelGuard)return;el.dataset.wheelGuard="1";el.addEventListener("wheel",e=>{let n=e.target;while(n&&n!==el){if(n.scrollHeight>n.clientHeight&&/(auto|scroll)/.test(getComputedStyle(n).overflowY)){const can=(e.deltaY<0&&n.scrollTop>0)||(e.deltaY>0&&n.scrollTop+n.clientHeight<n.scrollHeight-1);if(can)return;break;}n=n.parentElement;}e.preventDefault();},{passive:false});}
/* Layout round 9B One Panel At A Time: Chats, Notifications and
   the chat dock are all right-anchored and overlap each other
   (360/368/338px), so opening one closes the others — the dock
   minimizes to its chat head instead of losing the conversation.
   Notifications close through their owner's notifClosePanel when
   loaded, DOM fallback otherwise. */
function msgCloseNotifPanel(){if(typeof notifClosePanel==="function"){notifClosePanel();return;}const np=$("#notificationPanel");if(np)np.hidden=true;document.body.classList.remove("notif-fullscreen-open");$("#notificationButton")?.classList.remove("open");}
function msgMinimizeDock(){const w=$("#dockWindow");if(w&&!w.hidden)msgDockMinimize();}
function msgPanelOpen(open){const p=$("#messengerPanel");if(!p)return;panelWheelGuard(p);panelWheelGuard($("#msgDock"));const will=open!==undefined?open:p.hidden;if(will&&!msgAssetsLoaded){ensureMsgAssets().then(()=>msgPanelOpen(true));return;}if(will){msgCloseNotifPanel();msgMinimizeDock();msgPanelShowView("chats",false);msgPlacePanel();}p.hidden=!will;$("#messengerButton")?.classList.toggle("active",will);$("#messengerButton")?.setAttribute("aria-expanded",String(will));if(will){loadMsgPanel();if(!msgPanelTimer)msgPanelTimer=setInterval(loadMsgPanel,10000);}else{if(msgPanelTimer){clearInterval(msgPanelTimer);msgPanelTimer=null;}msgPanelShowView("chats",false);msgChatMenuClose();msgComposeClose();}msgSheetLock();}
/* Panel views (2026-12-17): chats, online (messages/online-people/),
   and the Facebook folders archived/spam/restricted/blocked — all in
   the same panel, sharing head/search/back. */
let msgPanelOnline=false,msgPanelView="chats",msgFolderCounts={};
const MSG_FOLDER_TITLES={chats:"Chats",online:"People online",archived:"Archived chats",spam:"Spam",restricted:"Restricted accounts",blocked:"Blocked accounts"};
/* 7A Role-Aware Row (gallery uiux-errors-10g): staff get the full
   "Find people online" list; a member gets "People you follow" who
   are online — never the staff-only dead-end error. The server
   enforces the split (admin/active-users vs messages/online-following). */
function msgIsStaff(){return !!(window.__currentUser&&["owner","admin","moderator"].includes(window.__currentUser.role));}
function msgOnlineTitle(){return msgIsStaff()?"Find people online":"People you follow";}
function msgPanelShowView(view,load){
 msgPanelView=view;msgPanelOnline=view==="online";
 const online=$("#onlinePeopleView"),list=$("#msgPanelList"),foot=$("#msgPanelFoot"),back=$("#msgPanelOnlineBack"),title=$("#msgPanelTitle"),search=$("#msgPanelSearch");
 if(online)online.hidden=view!=="online";
 if(list)list.hidden=view==="online";
 if(foot)foot.hidden=view!=="chats";
 if(back)back.hidden=view==="chats";
 if(title)title.textContent=view==="online"?msgOnlineTitle():(MSG_FOLDER_TITLES[view]||"Chats");
 if(search){search.placeholder=view==="online"?(msgIsStaff()?"Search people online":"Search people you follow"):view==="chats"?"Search Messenger":"Search "+(MSG_FOLDER_TITLES[view]||"chats").toLowerCase();search.setAttribute("aria-label",search.placeholder);}
 msgChatMenuClose();
 if(view==="online")window.DRMOnlinePeople?.open();else window.DRMOnlinePeople?.close();
 if(view!=="online"&&load!==false)loadMsgPanel();
}
function msgPanelShowOnline(show){msgPanelShowView(show?"online":"chats");}
function msgPanelOpenOnline(){msgPanelOpen(true);msgPanelShowOnline(true);}
async function loadMsgPanel(){
 if($("#msgRowMenu")&&!$("#msgRowMenu").hidden)return;
 const folder=msgPanelView==="online"?"chats":msgPanelView;
 try{
  const d=await msgApi("messages/conversations"+(folder!=="chats"?"?folder="+encodeURIComponent(folder):""));
  if(folder===(msgPanelView==="online"?"chats":msgPanelView)){msgPanelCache=d.conversations||[];msgFolderCounts=d.folder_counts||msgFolderCounts;renderMsgPanel();msgChatMenuSyncCounts();}
 }catch(e){const el=$("#msgPanelList");if(el&&msgPanelView!=="online")el.innerHTML='<div class="msg-panel-state">'+DRMUtils.esc(e.message)+'</div>';}
}
let msgPeople={q:"",list:[]},msgPeopleTimer=null;
function msgPeopleFetch(q){
 clearTimeout(msgPeopleTimer);
 msgPeopleTimer=setTimeout(async()=>{
  try{const d=await msgApi("messages/people-search?q="+encodeURIComponent(q));if((($("#msgPanelSearch")||{}).value||"").trim().toLowerCase().replace(/^@+/,"")===q){msgPeople={q,list:d.people||[]};renderMsgPanel();}}catch{}
 },250);
}
/* 4A Per-peer drafts (gallery uiux-errors-10): msgDrafts[peer] is
   saved live on input + on switch/close, restored on open, deleted
   on send; the list shows the gallery Draft pill. */
function renderMsgPanel(){
 const el=$("#msgPanelList");if(!el)return;
 const q=(($("#msgPanelSearch")||{}).value||"").trim().toLowerCase().replace(/^@+/,"");
 if(q&&msgPanelView==="chats"&&msgPeople.q!==q)msgPeopleFetch(q);
 if(!msgPanelCache.length&&!(q&&msgPanelView==="chats")){
  const empty={
   chats:'No messages yet. Tap <button type="button" class="msg-panel-inline-link" data-compose>New message</button> and pick a person.',
   archived:"No archived chats. Archive a chat from its … menu and it will wait for you here.",
   spam:"No spam chats. Move a chat to Spam from its … menu and it will land here, quietly.",
   restricted:"No restricted accounts. Restrict someone from a chat's … menu and their messages will land here without badges, sounds or pop-ups.",
   blocked:"No blocked accounts. Blocked people can't message or follow you."
  };
  el.innerHTML='<div class="msg-panel-state">'+(empty[msgPanelView]||empty.chats)+'</div>';return;
 }
 const list=msgPanelCache.filter(c=>!q||(c.peer_name||"").toLowerCase().includes(q)||(c.peer_username||"").toLowerCase().includes(q)||(c.last_body||"").toLowerCase().includes(q));
 const people=(q&&msgPanelView==="chats"&&msgPeople.q===q)?msgPeople.list.filter(x=>!list.some(c=>c.peer_id===x.id)):[];
 const peopleHtml=people.length?'<div class="msg-people-card">'+people.map(x=>{const name=DRMUtils.esc(x.name);return '<div class="msg-panel-row msg-panel-person" role="button" tabindex="0" data-peer="'+DRMUtils.esc(x.id)+'" data-name="'+name+'" data-avatar="'+DRMUtils.esc(x.avatar_url||"")+'" data-online="'+(x.online?1:0)+'" data-role="'+DRMUtils.esc(x.role||"")+'"><span class="msg-person-avwrap">'+msgAvatar(x.avatar_url,"msg-person-avatar")+(x.online?'<span class="msg-person-online"></span>':'')+'</span><span class="msg-panel-copy"><span class="msg-panel-name">'+name+DRMUtils.verifiedBadge(x.role)+'</span><span class="msg-person-sub'+(x.online?' is-online':'')+'">'+(x.online?'Active now':'@'+DRMUtils.esc(x.username))+'</span></span></div>';}).join("")+'</div><div class="msg-people-line" aria-hidden="true"></div>':"";
 if(!list.length&&!people.length){el.innerHTML='<div class="msg-panel-state">No chats match &ldquo;'+DRMUtils.esc(q)+'&rdquo;.</div>';return;}
 const me=window.__currentUser&&window.__currentUser.id;
 el.innerHTML=peopleHtml+list.map(c=>{
  const name=DRMUtils.esc(c.peer_name);
  const preview=c.last_body?DRMUtils.esc(c.last_sender_id===me?"You: ":"")+(/^https:\/\/[^\s]+\.gif(\?[^\s]*)?$/i.test(String(c.last_body).trim())?"GIF":(msgIsLike(c.last_body)?"👍 Like":(window.DRMEmoji?DRMEmoji.renderText(c.last_body):DRMUtils.esc(c.last_body))))+(c.last_at?' &middot; '+DRMUtils.timeAgo(c.last_at,{unit:"s"}):""):(c.blocked?"Blocked":c.restricted?"Restricted":c.spam?"In Spam":"No messages yet");
  const seen=(c.last_sender_id===me&&c.last_read_at)?'<span class="msg-panel-seen" role="img" aria-label="Seen by '+name+'" title="Seen">'+'<img src="'+DRMUtils.esc(c.peer_avatar_url||"/assets/icons/default-avatar.svg")+'" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">'+'</span>':"";
  return '<div class="msg-panel-row'+(c.unread?" unread":"")+'" role="button" tabindex="0" data-peer="'+DRMUtils.esc(c.peer_id)+'" data-name="'+name+'" data-avatar="'+DRMUtils.esc(c.peer_avatar_url||"")+'" data-online="'+(c.peer_online?1:0)+'"><span class="msg-panel-avwrap">'+msgAvatar(c.peer_avatar_url,"msg-panel-avatar")+(c.peer_online?'<span class="msg-panel-online" aria-label="Active now"></span>':"")+'</span><span class="msg-panel-copy"><span class="msg-panel-name"><span class="msg-panel-name-text">'+name+'</span>'+DRMUtils.verifiedBadge(c.peer_role)+((msgDrafts[c.peer_id]||"").trim()?'<span class="msg-draft-pill">Draft</span>':"")+'</span>'+(c.peer_username?'<span class="msg-panel-handle">@'+DRMUtils.esc(c.peer_username)+'</span>':"")+'<span class="msg-panel-preview">'+preview+'</span></span>'+seen+(c.unread?'<i class="msg-panel-dot" aria-label="Unread"></i>':"")+'<button type="button" class="msg-panel-rowmenu" aria-label="More options for '+name+'" aria-haspopup="menu"><svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M2.25 10a1.75 1.75 0 1 1 3.5 0 1.75 1.75 0 0 1-3.5 0zM10 8.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zm6 0a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5z"/></svg></button></div>';
 }).join("");
}
function msgRowMenuClose(){const m=$("#msgRowMenu");if(m)m.hidden=true;const d=$("#msgDockHeadMenu");if(d)d.hidden=true;$("#dockHeadPeer")?.setAttribute("aria-expanded","false");document.querySelectorAll(".msg-panel-rowmenu[aria-expanded=\"true\"]").forEach(b=>b.setAttribute("aria-expanded","false"));msgRowMenuPeer=null;}
/* Place a fixed menu inside the viewport: below the anchor when it
   fits, flipped above when there is more room there, otherwise
   capped to the available height so the option list scrolls inside
   the menu (overscroll contained) instead of running off-screen. */
function msgPlaceMenu(m,r,gap,alignRight){m.hidden=false;m.style.maxHeight="";m.scrollTop=0;const w=m.offsetWidth,h=m.offsetHeight;const left=alignRight?r.right-w:r.left;m.style.left=Math.max(8,Math.min(left,window.innerWidth-w-8))+"px";const below=window.innerHeight-r.bottom-gap-8,above=r.top-gap-8;if(h<=below){m.style.top=(r.bottom+gap)+"px";}else if(above>below){const cap=Math.max(120,above);m.style.maxHeight=cap+"px";m.style.top=Math.max(8,r.top-gap-Math.min(h,cap))+"px";}else{const cap=Math.max(120,below);m.style.maxHeight=cap+"px";m.style.top=(r.bottom+gap)+"px";}}
function msgRowMenuOpen(peer,btn){const m=$("#msgRowMenu");if(!m)return;if(!m.hidden&&msgRowMenuPeer===peer){msgRowMenuClose();return;}msgRowMenuPeer=peer;const c=msgPanelCache.find(x=>x.peer_id===peer)||{};const set=(act,label)=>{const b=m.querySelector('[data-rowact="'+act+'"] span');if(b)b.textContent=label;};set("unread",c.unread?"Mark as read":"Mark as unread");set("mute",c.muted?"Unmute notifications":"Mute notifications");set("block",c.blocked?"Unblock":"Block");set("archive",c.archived?"Unarchive chat":"Archive chat");set("spam",c.spam?"Move to Inbox":"Move to Spam");set("restrict",c.restricted?"Unrestrict":"Restrict");document.querySelectorAll(".msg-panel-rowmenu[aria-expanded=\"true\"]").forEach(b=>b.setAttribute("aria-expanded","false"));btn.setAttribute("aria-expanded","true");msgPlaceMenu(m,btn.getBoundingClientRect(),6,true);}
function msgConfirm(title,text,okLabel){return new Promise(res=>{const m=$("#msgConfirm");if(!m)return res(false);$("#msgConfirmTitle").textContent=title;$("#msgConfirmText").textContent=text;$("#msgConfirmOk").textContent=okLabel||"Confirm";const alt=$("#msgConfirmAlt");if(alt)alt.hidden=true;m.hidden=false;const done=v=>{m.hidden=true;$("#msgConfirmOk").onclick=null;$("#msgConfirmCancel").onclick=null;if(alt)alt.onclick=null;m.onclick=null;res(v);};$("#msgConfirmOk").onclick=()=>done(true);$("#msgConfirmCancel").onclick=()=>done(false);m.onclick=e=>{if(e.target===m)done(false);};});}
/* Delete choice: "me" | "everyone" | false. allowEveryone=false hides
   the everyone option (only the sender can delete for everyone). */
function msgDeleteChoice(title,text,allowEveryone){return new Promise(res=>{const m=$("#msgConfirm");if(!m)return res(false);$("#msgConfirmTitle").textContent=title;$("#msgConfirmText").textContent=text;const ok=$("#msgConfirmOk"),alt=$("#msgConfirmAlt");ok.textContent=allowEveryone?"Delete for everyone":"Delete for me";if(alt){alt.hidden=!allowEveryone;alt.textContent="Delete for me";}m.hidden=false;const done=v=>{m.hidden=true;ok.onclick=null;$("#msgConfirmCancel").onclick=null;if(alt)alt.onclick=null;m.onclick=null;res(v);};ok.onclick=()=>done(allowEveryone?"everyone":"me");if(alt)alt.onclick=()=>done("me");$("#msgConfirmCancel").onclick=()=>done(false);m.onclick=e=>{if(e.target===m)done(false);};});}
function msgToast(text,type){if(window.DRMToast)DRMToast.show(text,type||(/fail|wrong|error|something went/i.test(text)?"error":"success"));}
function msgDockOpen(peerId,name,avatar,peerRole,peerOnline){if(!msgAssetsLoaded){ensureMsgAssets().then(()=>msgDockOpen(peerId,name,avatar,peerRole,peerOnline));return;}const _box=$("#dockInput");if(msgDockPeer&&_box)msgDrafts[msgDockPeer]=_box.value;msgStashFailed(msgDockPeer);msgDockPeer=peerId;if(_box){_box.value=msgDrafts[peerId]||"";_box.style.height="auto";$("#dockSend")?.classList.toggle("ready",!!_box.value.trim());}msgDockName=name;msgDockAvatar=avatar||"";msgDockLastKey="";msgDockCursor=null;msgDockHasMore=false;msgDockLoadedOlder=false;msgDockLatestIds=new Set();msgDockMsgs=(msgFailedByPeer[peerId]||[]).slice();const _db=$("#dockBody");if(_db)_db.innerHTML="";msgReplyTo=null;const chip=$("#dockReplyChip");if(chip)chip.hidden=true;const _c=msgPanelCache.find(x=>x.peer_id===peerId);$("#dockName").innerHTML=DRMUtils.esc(name)+DRMUtils.verifiedBadge(_c?_c.peer_role:(peerRole||""));$("#dockAvatar").dataset.tip=name;$("#dockAvatar").innerHTML='<img src="'+DRMUtils.esc(avatar||"/assets/icons/default-avatar.svg")+'" alt="" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">'+((peerOnline||_c?.peer_online)?'<span class="msg-dock-online" aria-label="Active now"></span>':"");const head=$("#dockHead");if(head)head.hidden=true;msgHeadPreviewHide();msgHeadPreviewKey="";if(msgHeadTimer){clearInterval(msgHeadTimer);msgHeadTimer=null;}const w=$("#dockWindow");w.hidden=false;if(_box)_box.style.height=Math.min(Math.max(_box.scrollHeight,36),90)+"px";msgFitDock();msgPanelOpen(false);msgCloseNotifPanel();loadMsgDock();if(!msgDockTimer)msgDockTimer=setInterval(loadMsgDock,5000);msgSheetLock();if(matchMedia("(hover:hover) and (pointer:fine)").matches)$("#dockInput")?.focus();}
async function loadMsgDock(older){
 if(!msgDockPeer)return;
 const peer=msgDockPeer;
 try{
  if(older){
   if(!msgDockHasMore||msgDockLoadingOlder||!msgDockCursor)return;
   msgDockLoadingOlder=true;
   const bodyEl=$("#dockBody"),prevHeight=bodyEl?bodyEl.scrollHeight:0,prevTop=bodyEl?bodyEl.scrollTop:0;
   const d=await msgApi("messages/thread?with="+encodeURIComponent(peer)+"&before="+encodeURIComponent(msgDockCursor));
   if(peer!==msgDockPeer)return;
   const seen=new Set(msgDockMsgs.map(m=>m.id));
   const merged=[...(d.messages||[]).filter(m=>!seen.has(m.id)),...msgDockMsgs];
   msgDockCursor=d.next_cursor||null;msgDockHasMore=!!d.has_more;msgDockLoadedOlder=true;
   renderMsgDock(merged,{preserveHeight:prevHeight,preserveTop:prevTop});
   return;
  }
  const d=await msgApi("messages/thread?with="+encodeURIComponent(peer));
  if(peer!==msgDockPeer)return;
  const latest=d.messages||[],latestIds=new Set(latest.map(m=>m.id));
  const retained=msgDockMsgs.filter(m=>!latestIds.has(m.id)&&!msgDockLatestIds.has(m.id)&&(!String(m.id).startsWith("tmp")||m.failed||m.sending));
  if(!msgDockLoadedOlder){msgDockCursor=d.next_cursor||null;msgDockHasMore=!!d.has_more;}
  msgDockLatestIds=latestIds;
  renderMsgDock([...retained,...latest],{stick:!retained.length});
 }catch{}finally{msgDockLoadingOlder=false;}
}
function msgHctl(kind,m,mine){const tips={react:"React with an emoji",reply:"Reply to this message",more:"More actions"};const svgs={react:'<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M13.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8 8.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zm-.75 3.941a.75.75 0 1 0-1 1.118A5.614 5.614 0 0 0 10 15a5.614 5.614 0 0 0 3.75-1.441.75.75 0 0 0-1-1.118A4.113 4.113 0 0 1 10 13.5a4.113 4.113 0 0 1-2.75-1.059z"/><path d="M10 .5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM2 10a8 8 0 1 1 16 0 8 8 0 0 1-16 0z"/></svg>',reply:'<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M6.497 1.035C7.593-.088 9.5.688 9.5 2.257V4.54c1.923.215 3.49 1.246 4.593 2.672C15.328 8.808 16 10.91 16 13v.305c0 .632-.465 1.017-.893 1.127-.422.11-.99.005-1.318-.493-.59-.894-1.2-1.482-1.951-1.859-.611-.307-1.359-.496-2.338-.558v2.23c0 1.57-1.908 2.346-3.003 1.222L.893 9.223a1.75 1.75 0 0 1 .001-2.444l5.603-5.744z"/></svg>',more:'<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8.25 4a1.75 1.75 0 1 0 3.5 0 1.75 1.75 0 0 0-3.5 0zm0 6a1.75 1.75 0 1 0 3.5 0 1.75 1.75 0 0 0-3.5 0zM10 17.75a1.75 1.75 0 1 1 0-3.5 1.75 1.75 0 0 1 0 3.5z"/></svg>'};const who=mine?((window.__currentUser&&(window.__currentUser.display_name||window.__currentUser.name||window.__currentUser.username))||"you"):msgDockName;const label=kind==="more"?"More actions for message from "+who+": "+m.body:tips[kind];const extra=kind==="more"?' aria-haspopup="menu" aria-expanded="false" aria-controls="msgDockMenu"':kind==="react"?' aria-haspopup="menu" aria-expanded="false" aria-controls="dockReactPop"':"";return '<button type="button" class="msg-dock-hctl" data-hctl="'+kind+'" data-mid="'+DRMUtils.esc(m.id)+'" aria-label="'+DRMUtils.esc(label)+'"'+extra+'>'+svgs[kind]+'</button>';}
function msgGifUrl(body){const t=String(body||"").trim();return /^https:\/\/[^\s]+\.gif(\?[^\s]*)?$/i.test(t)?t:null;}
/* 6A: own profile avatar for the blue-ring reaction chip (header photo is
   the signed-in user's real avatar; default icon until it loads). */
function msgOwnAvatar(){const img=document.querySelector("#headerProfileAvatar");return (img&&img.getAttribute("src"))||window.__currentUser?.avatar_url||"/assets/icons/default-avatar.svg";}
/* 7A: GIF chip label from the host, never the raw URL. */
function msgGifLabel(url){try{const h=new URL(url).hostname.replace(/^www\./,"");if(/(^|\.)tenor\.com$/.test(h))return "GIF · Tenor";if(/(^|\.)giphy\.com$/.test(h))return "GIF · GIPHY";return "GIF · "+h;}catch{return "GIF";}}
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

let msgLinkSheetUrl="",msgLinkSheetBtn=null;
function msgLinkSheetEl(){
 let el=$("#msgLinkSheet");
 if(!el){el=document.createElement("div");el.id="msgLinkSheet";el.className="msg-link-sheet";el.setAttribute("role","menu");el.setAttribute("aria-label","Link actions");el.hidden=true;
  el.innerHTML='<button type="button" role="menuitem" data-linkact="open">↗ Open link</button><button type="button" role="menuitem" data-linkact="copy">⧉ Copy link</button><button type="button" role="menuitem" data-linkact="forward">➤ Forward…</button>';
  document.body.appendChild(el);
  el.addEventListener("click",e=>{
   const b=e.target.closest("[data-linkact]");if(!b||!msgLinkSheetUrl)return;
   const url=msgLinkSheetUrl,btn=msgLinkSheetBtn;msgLinkSheetClose();
   if(b.dataset.linkact==="open")window.open(url,"_blank","noopener");
   else if(b.dataset.linkact==="copy"){msgCopyText(url);msgToast("Link copied.");}
   else if(b.dataset.linkact==="forward")msgForwardOpen(url,btn||b);
  });}
 return el;
}
function msgLinkSheetClose(){const el=$("#msgLinkSheet");if(el)el.hidden=true;msgLinkSheetUrl="";msgLinkSheetBtn=null;}
function msgLinkSheetOpen(url,anchorEl){
 const el=msgLinkSheetEl();
 if(!el.hidden&&msgLinkSheetUrl===url){msgLinkSheetClose();return;}
 msgLinkSheetUrl=url;msgLinkSheetBtn=anchorEl;el.hidden=false;
 const r=anchorEl.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
 el.style.left=Math.max(8,Math.min(r.left+r.width/2-w/2,window.innerWidth-w-8))+"px";
 const above=r.top-h-12;
 el.style.top=(above>=8?above:Math.min(r.bottom+12,window.innerHeight-h-8))+"px";
}

function msgIsLike(body){return /^\u{1F44D}\uFE0F?$/u.test(String(body||"").trim());}function msgIsLikeSvg(){return '<span class="msg-like-sticker" role="img" aria-label="Like, thumbs up"><svg viewBox="0 0 16 16" width="48" height="48" fill="#0084ff" aria-hidden="true"><title>Thumbs up sign</title><path d="M16,9.1c0-0.8-0.3-1.1-0.6-1.3c0.2-0.3,0.3-0.7,0.3-1.2c0-1-0.8-1.7-2.1-1.7h-3.1c0.1-0.5,0.2-1.3,0.2-1.8 c0-1.1-0.3-2.4-1.2-3C9.3,0.1,9,0,8.7,0C8.1,0,7.7,0.2,7.6,0.4C7.5,0.5,7.5,0.6,7.5,0.7L7.6,3c0,0.2,0,0.4-0.1,0.5L5.7,6.6 c0,0-0.1,0.1-0.1,0.1l0,0l0,0L5.3,6.8C5.1,7,5,7.2,5,7.4v6.1c0,0.2,0.1,0.4,0.2,0.5c0.1,0.1,1,1,2,1h5.2c0.9,0,1.4-0.3,1.8-0.9 c0.3-0.5,0.2-1,0.1-1.4c0.5-0.2,0.9-0.5,1.1-1.2c0.1-0.4,0-0.8-0.2-1C15.6,10.3,16,9.9,16,9.1z"/><path d="M3.3,6H0.7C0.3,6,0,6.3,0,6.7v8.5C0,15.7,0.3,16,0.7,16h2.5C3.7,16,4,15.7,4,15.3V6.7C4,6.3,3.7,6,3.3,6z"/></svg></span>';}
let msgDockMsgs=[];function renderMsgDock(msgs,opts={}){msgDockMsgs=msgs;const key=JSON.stringify(msgs)+"|"+msgOwnAvatar();if(key===msgDockLastKey)return;msgDockLastKey=key;const body=$("#dockBody");const me=window.__currentUser&&window.__currentUser.id;msgDockById={};for(const m of msgs)msgDockById[m.id]=m;if(!msgs.length){body.innerHTML='<div class="msg-panel-state">No messages yet — say hello.</div>';return;}let html="";msgs.forEach((m,i)=>{const mine=m.sender_id===me;const prev=msgs[i-1],next=msgs[i+1];const showTime=i===0||Number(m.created_at)-Number(prev.created_at)>1800;if(showTime){html+='<div class="msg-dock-time">'+DRMUtils.esc(msgDockTime(m.created_at))+'</div>';}const prevSame=!!prev&&prev.sender_id===m.sender_id&&!showTime;const nextSame=!!next&&next.sender_id===m.sender_id&&Number(next.created_at)-Number(m.created_at)<=1800;const gpos=!prevSame&&!nextSame?"g-single":!prevSame?"g-first":!nextSame?"g-last":"g-mid";const groupFirst=!prevSame&&!showTime&&i>0;const showAv=!mine&&!nextSame;const EM=window.DRMEmoji;const quote=m.reply?'<div class="msg-dock-quote"><strong>'+DRMUtils.esc(m.reply.sender_name)+'</strong><span>'+(msgGifUrl(m.reply.body)?'GIF':(msgIsLike(m.reply.body)?'👍 Like':(EM?EM.renderText(m.reply.body):DRMUtils.esc(m.reply.body))))+'</span></div>':"";const reacts=(m.reactions||[]).length?'<div class="msg-reacts">'+m.reactions.map(r=>'<span class="msg-react-chip'+(r.mine?" mine":"")+'" data-react-chip="'+DRMUtils.esc(m.id)+'" data-emoji="'+DRMUtils.esc(r.emoji)+'"'+(r.mine?' title="You reacted" aria-label="You reacted with '+DRMUtils.esc(r.emoji)+'"':"")+'>'+(EM?EM.inlineImg(r.emoji):DRMUtils.esc(r.emoji))+' '+r.count+(r.mine?'<img class="msg-react-mine-avatar" src="'+DRMUtils.esc(msgOwnAvatar())+'" alt="" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">':"")+'</span>').join("")+'</div>':"";const eo=EM?EM.emojiOnly(m.body):{only:false,count:0};const big=eo.only&&eo.count<=3;const ctl=(m.failed||m.sending)?"":mine?msgHctl("more",m,mine)+msgHctl("reply",m,mine)+msgHctl("react",m,mine):msgHctl("react",m,mine)+msgHctl("reply",m,mine)+msgHctl("more",m,mine);html+='<div class="msg-dock-row '+(mine?"mine":"theirs")+(groupFirst?" group-first":"")+'" data-mid="'+DRMUtils.esc(m.id)+'">'+(mine?"":(showAv?msgAvatar(msgDockAvatar,"msg-dock-mini-avatar"):'<span class="msg-dock-mini-avatar" style="visibility:hidden" aria-hidden="true"></span>'))+(mine?'<span class="msg-dock-hoverctl">'+ctl+'</span>':"")+'<div class="msg-dock-bubblewrap">'+quote+'<div class="msg-dock-bubble '+gpos+(m.failed?" msg-failed":"")+(big?" msg-emoji-big":"")+(msgGifUrl(m.body)?" msg-dock-bubble-gif":"")+(msgIsLike(m.body)?" msg-dock-bubble-like":"")+'" data-fulltime="'+DRMUtils.esc(msgFullTime(m.created_at))+'">'+(msgGifUrl(m.body)?'<img class="msg-gif-img" src="'+DRMUtils.esc(msgGifUrl(m.body))+'" alt="GIF" loading="lazy">':(msgIsLike(m.body)?msgIsLikeSvg():linkifyHtml(m.body,t=>EM?EM.renderText(t):DRMUtils.esc(t))))+'</div>'+reacts+((m.failed||m.sending)?msgFailedRow(m):"")+'</div>'+(mine?"":'<span class="msg-dock-hoverctl">'+ctl+'</span>')+'</div>';});const last=msgs[msgs.length-1];if(last&&!last.failed&&!last.sending&&last.sender_id===me&&last.read_at){html+='<span class="msg-dock-seen" title="Seen">'+'<img src="'+DRMUtils.esc(msgDockAvatar||"/assets/icons/default-avatar.svg")+'" alt="" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">'+'</span>';}else if(last&&!last.failed&&!last.sending&&last.sender_id===me&&Date.now()/1000-Number(last.created_at)<86400){const t=DRMUtils.timeAgo(last.created_at,{unit:"s"});html+='<span class="msg-dock-status">'+(t==="just now"?"Sent just now":"Sent "+t+" ago")+'</span>';}const _nearBottom=body.scrollHeight-body.scrollTop-body.clientHeight<160;body.innerHTML=html;if(opts.preserveHeight!=null)body.scrollTop=body.scrollHeight-opts.preserveHeight+(opts.preserveTop||0);else if(opts.stick||_nearBottom)body.scrollTop=body.scrollHeight;}
function msgReplySet(m){msgReplyTo=m;const chip=$("#dockReplyChip"),title=$("#dockReplyTitle"),sub=$("#dockReplySub"),thumb=$("#dockReplyThumb");if(!chip||!title||!sub)return;const who=m.sender_id===(window.__currentUser&&window.__currentUser.id)?"yourself":msgDockName;const gif=msgGifUrl(m.body);title.textContent="Replying to "+who;sub.textContent=gif?msgGifLabel(gif):(msgIsLike(m.body)?"👍 Like":(m.body.length>80?m.body.slice(0,80)+"…":m.body));if(thumb){thumb.onerror=()=>{thumb.hidden=true;};thumb.hidden=!gif;if(gif)thumb.src=gif;else thumb.removeAttribute("src");}chip.hidden=false;if(matchMedia("(hover:hover) and (pointer:fine)").matches)$("#dockInput")?.focus();}
function msgReplyClear(){msgReplyTo=null;const chip=$("#dockReplyChip");if(chip)chip.hidden=true;const thumb=$("#dockReplyThumb");if(thumb){thumb.hidden=true;thumb.removeAttribute("src");}}
/* 7A Failed Bubble + Retry (gallery uiux-errors-10d): a failed send
   stays in the thread as a red-ring bubble with Retry/Delete. The
   composer is never touched by a failure, so new text typed while
   sending survives. Failed bubbles are kept per peer across polling,
   peer switches and dock close (session only). */
let msgFailedByPeer={};
function msgStashFailed(peer){
 if(!peer)return;
 const failed=msgDockMsgs.filter(m=>m.failed||m.sending);
 if(failed.length)msgFailedByPeer[peer]=failed;else delete msgFailedByPeer[peer];
}
function msgFailedRow(m){
 if(m.sending)return '<div class="msg-failed-row"><span class="msg-failed-label is-sending">Sending…</span></div>';
 return '<div class="msg-failed-row"><span class="msg-failed-label">⚠ Not sent</span>'
  +'<button type="button" class="msg-failed-btn" data-failed-retry="'+DRMUtils.esc(m.id)+'">Retry</button>'
  +'<button type="button" class="msg-failed-btn is-delete" data-failed-delete="'+DRMUtils.esc(m.id)+'">Delete</button></div>';
}
function msgFailedRender(){msgDockLastKey="";renderMsgDock(msgDockMsgs.slice(),{stick:true});msgStashFailed(msgDockPeer);}
async function msgDockDeliver(peer,msg){
 try{
  await msgApi("messages",{method:"POST",body:JSON.stringify({recipient_id:peer,body:msg.body,reply_to_id:msg.reply_to_id||null})});
  msgDockMsgs=msgDockMsgs.filter(m=>m.id!==msg.id);
  if(msgFailedByPeer[peer]){msgFailedByPeer[peer]=msgFailedByPeer[peer].filter(m=>m.id!==msg.id);if(!msgFailedByPeer[peer].length)delete msgFailedByPeer[peer];}
  if(peer===msgDockPeer){msgDockLastKey="";await loadMsgDock();}
  loadMsgPanel();refreshInboxBadge();
 }catch(e){
  msg.sending=false;msg.failed=true;
  if(peer===msgDockPeer)msgFailedRender();
  else{const list=msgFailedByPeer[peer]||[];if(!list.some(m=>m.id===msg.id))list.push(msg);msgFailedByPeer[peer]=list;}
 }
}
async function msgDockSend(){
 const box=$("#dockInput"),body=box.value.trim();
 if(!msgDockPeer||!body)return;
 const peer=msgDockPeer,replyId=msgReplyTo?msgReplyTo.id:null;
 delete msgDrafts[peer];box.value="";box.style.height="auto";
 $("#dockSend").classList.remove("ready");msgReplyClear();box.focus();
 const me=window.__currentUser&&window.__currentUser.id;
 const msg={id:"tmp"+Date.now()+Math.random().toString(36).slice(2,7),sender_id:me,body,created_at:Math.floor(Date.now()/1000),read_at:null,reply:null,reactions:[],reply_to_id:replyId,sending:true};
 renderMsgDock([...msgDockMsgs,msg],{stick:true});
 await msgDockDeliver(peer,msg);
}
async function msgFailedRetry(mid){
 const msg=msgDockMsgs.find(m=>m.id===mid);
 if(!msg||msg.sending||!msgDockPeer)return;
 msg.failed=false;msg.sending=true;msgFailedRender();
 await msgDockDeliver(msgDockPeer,msg);
}
function msgFailedDelete(mid){
 msgDockMsgs=msgDockMsgs.filter(m=>m.id!==mid);
 msgFailedRender();
}
/* Identity change (2026-12-26): A logs out and B logs in on the same
   tab without a reload — A's drafts, conversation cache and open
   thread must never surface in B's Messenger. Called by homepage
   setSignedIn whenever the signed-in identity actually changes. */
window.resetMessengerIdentity=function(){msgComposeClose(true);msgPanelOpen(false);msgDockClose();msgDrafts={};msgFailedByPeer={};msgHeadPreviewKey="";msgPanelCache=[];msgPeople={q:"",list:[]};msgFolderCounts={};msgDockMsgs=[];msgDockById={};msgReplyTo=null;const box=$("#dockInput");if(box){box.value="";box.style.height="auto";}$("#dockSend")?.classList.remove("ready");const chip=$("#dockReplyChip");if(chip)chip.hidden=true;const search=$("#msgPanelSearch");if(search)search.value="";const list=$("#msgPanelList");if(list)list.innerHTML="";const db=$("#dockBody");if(db)db.innerHTML="";};
function msgDockClose(){const _box=$("#dockInput");if(msgDockPeer&&_box)msgDrafts[msgDockPeer]=_box.value;msgStashFailed(msgDockPeer);const w=$("#dockWindow");if(w)w.hidden=true;const head=$("#dockHead");if(head)head.hidden=true;msgHeadPreviewHide();msgHeadPreviewKey="";msgDockPeer=null;msgReplyTo=null;msgDockCursor=null;msgDockHasMore=false;msgDockLoadedOlder=false;msgDockLatestIds=new Set();if(msgDockTimer){clearInterval(msgDockTimer);msgDockTimer=null;}if(msgHeadTimer){clearInterval(msgHeadTimer);msgHeadTimer=null;}msgSheetLock();}
/* 8A Per-Peer Head Badge (gallery uiux-errors-10d): the minimized
   head's badge counts ONLY this peer's unread (muted/blocked/spam/
   restricted stay silent), a preview pill shows their newest
   message, and the frosted ✕ is always visible with a touch target. */
let msgHeadTimer=null,msgHeadPreviewKey="",msgHeadPreviewTimer=null;
function msgHeadPreviewHide(){const pill=$("#dockHeadPreview");if(pill)pill.hidden=true;clearTimeout(msgHeadPreviewTimer);msgHeadPreviewTimer=null;}
async function msgHeadBadge(){
 const head=$("#dockHead");
 if(!msgDockPeer||!head||head.hidden)return;
 const peer=msgDockPeer;
 try{
  const d=await msgApi("messages/conversations");
  if(peer!==msgDockPeer||head.hidden)return;
  const c=(d.conversations||[]).find(x=>x.peer_id===peer);
  const silent=!c||c.muted||c.blocked||c.spam||c.restricted;
  const n=silent?0:Number(c.unread||0);
  const b=$("#dockHeadBadge");
  if(b){b.hidden=n<=0;b.textContent=n>99?"99+":String(n);b.setAttribute("aria-label",n+" unread from "+msgDockName);}
  const pill=$("#dockHeadPreview");
  if(n>0&&c.last_sender_id===peer&&c.last_body&&pill){
   const key=peer+":"+c.last_at+":"+n;
   if(key!==msgHeadPreviewKey){
    msgHeadPreviewKey=key;
    $("#dockHeadPreviewName").textContent=c.peer_name||msgDockName;
    $("#dockHeadPreviewText").textContent=msgGifUrl(c.last_body)?"GIF":msgIsLike(c.last_body)?"👍 Like":String(c.last_body);
    const av=$("#dockHeadPreviewAvatar");if(av)av.src=c.peer_avatar_url||msgDockAvatar||"/assets/icons/default-avatar.svg";
    pill.setAttribute("aria-label","Open chat with "+(c.peer_name||msgDockName)+": "+$("#dockHeadPreviewText").textContent);
    pill.hidden=false;
    clearTimeout(msgHeadPreviewTimer);
    msgHeadPreviewTimer=setTimeout(msgHeadPreviewHide,6000);
   }
  }else{msgHeadPreviewKey="";msgHeadPreviewHide();}
 }catch{}
}
function msgDockMinimize(){const w=$("#dockWindow");if(w)w.hidden=true;const head=$("#dockHead");if(head){head.hidden=false;$("#dockHeadOpen")?.setAttribute("aria-label","Open chat with "+msgDockName);$("#dockHeadAvatar").innerHTML='<img src="'+DRMUtils.esc(msgDockAvatar||"/assets/icons/default-avatar.svg")+'" alt="" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">';}if(msgDockTimer){clearInterval(msgDockTimer);msgDockTimer=null;}msgHeadBadge();if(!msgHeadTimer)msgHeadTimer=setInterval(msgHeadBadge,10000);msgSheetLock();}
function msgDockRestore(){msgPanelOpen(false);msgCloseNotifPanel();const head=$("#dockHead");if(head)head.hidden=true;msgHeadPreviewHide();msgHeadPreviewKey="";if(msgHeadTimer){clearInterval(msgHeadTimer);msgHeadTimer=null;}const w=$("#dockWindow");if(w)w.hidden=false;msgFitDock();msgDockLastKey="";loadMsgDock();if(!msgDockTimer)msgDockTimer=setInterval(loadMsgDock,5000);if(matchMedia("(hover:hover) and (pointer:fine)").matches)$("#dockInput")?.focus();msgSheetLock();}
function msgReactPopClose(){const p=$("#dockReactPop");if(p)p.hidden=true;msgReactMsg=null;}
function msgReactPopOpen(mid,btn){const p=$("#dockReactPop");if(!p)return;msgReactMsg=mid;p.hidden=false;const r=btn.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight;p.style.left=Math.max(8,Math.min(r.left+r.width/2-w/2,window.innerWidth-w-8))+"px";p.style.top=Math.max(8,r.top-h-8)+"px";}
async function msgReactToggle(mid,emoji){const m=msgDockById[mid];if(!m)return;const mine=(m.reactions||[]).find(r=>r.mine);try{if(mine&&mine.emoji===emoji){await msgApi("messages/"+encodeURIComponent(mid)+"/reactions",{method:"DELETE"});}else{await msgApi("messages/"+encodeURIComponent(mid)+"/reactions",{method:"POST",body:JSON.stringify({emoji})});}await loadMsgDock();}catch(e){msgToast(e.message||"Reaction failed — check your connection and tap again.","error");}}
function msgDockMenuClose(){const m=$("#msgDockMenu");if(m)m.hidden=true;if(msgDockMenuBtn)msgDockMenuBtn.setAttribute("aria-expanded","false");msgDockMenuBtn=null;msgDockMenuMsg=null;}
function msgDockMenuOpen(mid,btn){const m=$("#msgDockMenu");if(!m)return;if(msgDockMenuMsg===mid&&!m.hidden){msgDockMenuClose();return;}if(msgDockMenuBtn&&msgDockMenuBtn!==btn)msgDockMenuBtn.setAttribute("aria-expanded","false");msgDockMenuMsg=mid;msgDockMenuBtn=btn;btn.setAttribute("aria-expanded","true");const r=btn.getBoundingClientRect();m.hidden=false;const w=m.offsetWidth,h=m.offsetHeight;m.style.left=Math.max(8,Math.min(r.left+r.width/2-w/2,window.innerWidth-w-8))+"px";const above=r.top-h-15;m.style.top=(above>=8?above:Math.min(r.bottom+15,window.innerHeight-h-8))+"px";}
function msgCopyText(t){if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(()=>{});return;}const ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand("copy")}catch(e){}ta.remove();}

/* 4A Glass Compose Sheet (gallery uiux-errors-10b): New message for
   every member — search people, recent chats, online dots; tap a
   person and the dock opens. Find people online / People you
   follow (7A role-aware) stays in the three-dot menu; it is no
   longer the New message dead-end.
   People come from /api/messages/people-search, which hides banned,
   suspended, blocked and restricted accounts server-side. */
let msgComposeRecent=[],msgComposeTimer=null,msgComposeSeq=0;
function msgComposeEnsure(){
 let wrap=$("#msgComposeWrap");if(wrap)return wrap;
 const panel=$("#messengerPanel");if(!panel)return null;
 wrap=document.createElement("div");wrap.id="msgComposeWrap";wrap.className="msg-compose-wrap";wrap.hidden=true;
 wrap.innerHTML='<div class="msg-compose-sheet" role="dialog" aria-label="New message"><div class="msg-compose-grab"></div><h4>New message</h4><p>Who do you want to message?</p>'
 +'<input class="msg-compose-input" id="msgComposeInput" type="search" placeholder="Search people by name or @username" aria-label="Search people by name or username" autocomplete="off">'
 +'<p class="msg-compose-label" id="msgComposeLabel">Recent</p><div class="msg-compose-list" id="msgComposeList"></div>'
 +'<button type="button" class="msg-compose-cancel" id="msgComposeCancel">Cancel</button></div>';
 panel.appendChild(wrap);
 wrap.addEventListener("click",e=>{if(e.target===wrap)msgComposeClose();});
 $("#msgComposeCancel").addEventListener("click",()=>msgComposeClose());
 $("#msgComposeInput").addEventListener("input",e=>msgComposeQuery(e.target.value));
 $("#msgComposeList").addEventListener("click",e=>{
  const b=e.target.closest("[data-compose-peer]");if(!b)return;
  msgComposeClose();
  msgDockOpen(b.dataset.composePeer,b.dataset.name,b.dataset.avatar||"",b.dataset.role||"",b.dataset.online==="1");
 });
 return wrap;
}
function msgComposeRow(x){
 const name=DRMUtils.esc(x.name);
 return '<button type="button" class="msg-compose-person" data-compose-peer="'+DRMUtils.esc(x.id)+'" data-name="'+name+'" data-avatar="'+DRMUtils.esc(x.avatar||"")+'" data-online="'+(x.online?1:0)+'" data-role="'+DRMUtils.esc(x.role||"")+'">'
 +'<span class="msg-compose-avwrap">'+msgAvatar(x.avatar,"msg-compose-avatar")+(x.online?'<span class="msg-compose-online" aria-label="Active now"></span>':"")+'</span>'
 +'<span class="msg-compose-copy"><b>'+name+'</b>'+DRMUtils.verifiedBadge(x.role)+'<span class="msg-compose-sub'+(x.online?' is-online':'')+'">'+(x.online?'Active now':'@'+DRMUtils.esc(x.username||""))+'</span></span></button>';
}
function msgComposeRender(label,rows,emptyText){
 const lab=$("#msgComposeLabel"),list=$("#msgComposeList");if(!lab||!list)return;
 lab.textContent=label;
 list.innerHTML=rows.length?rows.map(msgComposeRow).join(""):'<p class="msg-compose-empty">'+DRMUtils.esc(emptyText)+'</p>';
}
function msgComposeQuery(raw){
 const q=String(raw||"").trim().toLowerCase().replace(/^@+/,"");
 const seq=++msgComposeSeq;clearTimeout(msgComposeTimer);
 if(!q){msgComposeRender("Recent",msgComposeRecent,"No recent chats yet — search for a person above.");return;}
 if(q.length<2){
  const rows=msgComposeRecent.filter(x=>(x.name+" "+x.username).toLowerCase().includes(q));
  msgComposeRender("Recent",rows,"Keep typing to search all people.");return;
 }
 msgComposeRender("People",[],"Searching people…");
 msgComposeTimer=setTimeout(async()=>{
  try{
   const d=await msgApi("messages/people-search?q="+encodeURIComponent(q));
   if(seq!==msgComposeSeq)return;
   const rows=(d.people||[]).map(x=>({id:x.id,name:x.name,username:x.username,avatar:x.avatar_url,online:!!x.online,role:x.role}));
   msgComposeRender("People",rows,"No people match \u201C"+q+"\u201D.");
  }catch(e){if(seq===msgComposeSeq)msgComposeRender("People",[],e.message||"Search failed. Try again.");}
 },250);
}
async function msgComposeOpen(){
 if(!msgAssetsLoaded){ensureMsgAssets().then(msgComposeOpen);return;}
 const wrap=msgComposeEnsure();if(!wrap)return;
 if($("#messengerPanel")?.hidden)msgPanelOpen(true);
 msgChatMenuClose();msgRowMenuClose();
 wrap.hidden=false;
 const input=$("#msgComposeInput");input.value="";
 msgComposeRender("Recent",msgComposeRecent,"Loading recent chats…");
 try{
  const d=await msgApi("messages/conversations");
  msgComposeRecent=(d.conversations||[]).filter(c=>!c.blocked&&!c.restricted&&!c.spam).slice(0,8)
   .map(c=>({id:c.peer_id,name:c.peer_name,username:c.peer_username,avatar:c.peer_avatar_url,online:!!c.peer_online,role:c.peer_role}));
 }catch{msgComposeRecent=[];}
 if(!wrap.hidden&&!input.value.trim())msgComposeRender("Recent",msgComposeRecent,"No recent chats yet — search for a person above.");
 if(matchMedia("(hover:hover) and (pointer:fine)").matches)input.focus();
}
function msgComposeClose(clear){
 const wrap=$("#msgComposeWrap");if(wrap)wrap.hidden=true;
 msgComposeSeq++;clearTimeout(msgComposeTimer);
 if(clear){msgComposeRecent=[];const input=$("#msgComposeInput");if(input)input.value="";}
}

/* ===== Chat settings (three-dot menu, 2026-12-17) =====
   Prefs live in DRMSettings extra (account-synced when signed in):
   chatSounds/chatPopup/chatActiveStatus/chatReadReceipts/
   chatEnterToSend default ON, chatDnd default OFF. */
const CHAT_SETTING_DEFAULTS={chatSounds:true,chatDnd:false,chatPopup:true,chatActiveStatus:true,chatReadReceipts:true,chatEnterToSend:true};
function chatSetting(key){
 const v=window.DRMSettings?window.DRMSettings.get(key):undefined;
 return v===undefined?CHAT_SETTING_DEFAULTS[key]:v;
}
function chatSettingSet(key,value){
 if(window.DRMSettings)window.DRMSettings.set(key,value);
 msgChatMenuSync();
}
function chatPlaySound(){window.DRMSound?.message();}
function msgChatMenuSync(){
 document.querySelectorAll("[data-chat-toggle]").forEach(b=>{
  b.setAttribute("aria-checked",String(chatSetting(b.dataset.chatToggle)===true));
 });
 const label=$("#msgChatActiveLabel");
 if(label)label.textContent=chatSetting("chatActiveStatus")===true?"ON":"OFF";
 const findRow=$("#msgPanelFindOnline .msg-chat-menu-copy span");
 if(findRow)findRow.textContent=msgOnlineTitle();
 msgChatMenuSyncCounts();
}
function msgChatMenuSyncCounts(){
 document.querySelectorAll("[data-folder-count]").forEach(el=>{
  const n=Number(msgFolderCounts[el.dataset.folderCount]||0);
  el.hidden=n<=0;el.textContent=String(n);
 });
}
function msgChatMenuShowSub(name){
 const main=$("#msgChatMenuMain"),delivery=$("#msgChatMenuDelivery"),help=$("#msgChatMenuHelp");
 if(main)main.hidden=!!name;
 if(delivery)delivery.hidden=name!=="delivery";
 if(help)help.hidden=name!=="help";
 const menu=$("#msgPanelOptionsMenu");if(menu)menu.scrollTop=0;
}
function msgChatMenuClose(){
 const m=$("#msgPanelOptionsMenu");
 if(m&&!m.hidden){m.hidden=true;msgChatMenuShowSub(null);}
 $("#msgPanelOptions")?.setAttribute("aria-expanded","false");
}
document.addEventListener("drm-settings-applied",()=>msgChatMenuSync());
$("#messengerButton")?.addEventListener("click",()=>{msgPanelOpen();});
if(new URLSearchParams(location.search).get("find-online")==="1"){let tries=0;const iv=setInterval(()=>{tries++;if(window.__currentUser){clearInterval(iv);history.replaceState(null,"",location.pathname+location.hash);msgPanelOpenOnline();}else if(tries>40)clearInterval(iv);},500);}
/* Emoji picker initializes inside ensureMsgAssets() on first Messenger open. */
$("#msgPanelExpand")?.addEventListener("click",()=>{location.href="/messages";});
$("#msgPanelNew")?.addEventListener("click",()=>msgComposeOpen());
$("#msgPanelFindOnline")?.addEventListener("click",()=>msgPanelShowOnline(true));
$("#msgPanelOnlineBack")?.addEventListener("click",()=>msgPanelShowOnline(false));
$("#msgPanelClose")?.addEventListener("click",()=>msgPanelOpen(false));
$("#msgPanelOptions")?.addEventListener("click",e=>{
 e.stopPropagation();
 const m=$("#msgPanelOptionsMenu");if(!m)return;
 if(m.hidden){msgChatMenuShowSub(null);msgChatMenuSync();m.hidden=false;e.currentTarget.setAttribute("aria-expanded","true");loadMsgPanel();}
 else msgChatMenuClose();
});
$("#msgPanelOptionsMenu")?.addEventListener("click",async e=>{
 const toggle=e.target.closest("[data-chat-toggle]");
 if(toggle){
  const key=toggle.dataset.chatToggle,next=chatSetting(key)!==true;
  chatSettingSet(key,next);
  if(key==="chatSounds"&&next)chatPlaySound();
  if(key==="chatActiveStatus"){
   try{await fetch("/api/presence",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(next?{}:{active:false})});}catch{}
   msgToast(next?"Active Status is on.":"Active Status is off — you won't appear online.");
  }
  if(key==="chatDnd")msgToast(next?"Do Not Disturb on — sounds and pop-ups paused.":"Do Not Disturb off.");
  return;
 }
 const sub=e.target.closest("[data-chat-submenu]");
 if(sub){msgChatMenuShowSub(sub.dataset.chatSubmenu);return;}
 if(e.target.closest("[data-chat-submenu-back]")){msgChatMenuShowSub(null);return;}
 const folderBtn=e.target.closest("[data-chat-folder]");
 if(folderBtn){msgPanelShowView(folderBtn.dataset.chatFolder);return;}
 if(e.target.closest("#msgChatMarkAllRead")){
  msgChatMenuClose();
  try{await msgApi("messages/read-all",{method:"POST",body:"{}"});suppressAutoOpen=true;await loadMsgPanel();await refreshInboxBadge();suppressAutoOpen=false;}
  catch(err){msgToast(err.message||"Something went wrong.");}
 }
});
$("#msgPanelSearch")?.addEventListener("input",e=>{if(msgPanelOnline)window.DRMOnlinePeople?.setQuery(e.target.value);else renderMsgPanel();});
$("#msgPanelSearch")?.addEventListener("focus",()=>{const b=$("#msgPanelSearchBack");if(b)b.hidden=false;});
$("#msgPanelSearch")?.addEventListener("keydown",e=>{if(e.key==="Escape"){e.target.value="";e.target.blur();const b=$("#msgPanelSearchBack");if(b)b.hidden=true;if(msgPanelOnline)window.DRMOnlinePeople?.setQuery("");else renderMsgPanel();}});
$("#msgPanelSearchBack")?.addEventListener("click",()=>{const i=$("#msgPanelSearch");if(i){i.value="";i.blur();}const b=$("#msgPanelSearchBack");if(b)b.hidden=true;if(msgPanelOnline)window.DRMOnlinePeople?.setQuery("");else renderMsgPanel();});
$("#msgPanelList")?.addEventListener("click",e=>{if(e.target.closest("[data-compose]")){msgComposeOpen();return;}const menuBtn=e.target.closest(".msg-panel-rowmenu");if(menuBtn){e.stopPropagation();const row=menuBtn.closest("[data-peer]");if(row)msgRowMenuOpen(row.dataset.peer,menuBtn);return;}const b=e.target.closest("[data-peer]");if(b)msgDockOpen(b.dataset.peer,b.dataset.name,b.dataset.avatar||"",b.dataset.role||"",b.dataset.online==="1");});
$("#msgPanelList")?.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-peer]")){e.preventDefault();const b=e.target;msgDockOpen(b.dataset.peer,b.dataset.name,b.dataset.avatar||"",b.dataset.role||"",b.dataset.online==="1");}});
["#msgRowMenu","#msgDockHeadMenu"].forEach(sel=>$(sel)?.addEventListener("click",async e=>{const b=e.target.closest("[data-rowact]");if(!b||!msgRowMenuPeer)return;const peer=msgRowMenuPeer,act=b.dataset.rowact,c=msgPanelCache.find(x=>x.peer_id===peer)||{},name=c.peer_name||(peer===msgDockPeer?msgDockName:"")||"this user";msgRowMenuClose();
if(act==="open"){location.href="/messages?with="+encodeURIComponent(peer);return;}
if(act==="profile"){let c=msgPanelCache.find(x=>x.peer_id===peer);if(!c||!c.peer_username){try{await loadMsgPanel();c=msgPanelCache.find(x=>x.peer_id===peer);}catch{}}if(c&&c.peer_username)location.href="/"+encodeURIComponent(c.peer_username);else msgPanelOpenOnline();return;}
const api=async action=>{suppressAutoOpen=true;try{const d=await msgApi("messages/conversation-action",{method:"POST",body:JSON.stringify({peer_id:peer,action})});await loadMsgPanel();await refreshInboxBadge();return d;}finally{suppressAutoOpen=false;}};
try{
if(act==="unread"){await api(c.unread?"mark-read":"mark-unread");}
else if(act==="mute"){await api(c.muted?"unmute":"mute");msgToast(c.muted?"Notifications unmuted.":"Notifications muted.");}
else if(act==="archive"){await api(c.archived?"unarchive":"archive");if(!c.archived&&msgDockPeer===peer)msgDockClose();msgToast(c.archived?"Chat unarchived.":"Chat archived.");}
else if(act==="block"){if(c.blocked){await api("unblock");msgToast(name+" unblocked.");}else if(await msgConfirm("Block "+name+"?","They won't be able to message you. You can unblock them later.","Block")){await api("block");if(msgDockPeer===peer)msgDockClose();msgToast(name+" blocked.");}}
else if(act==="spam"){await api(c.spam?"unspam":"spam");msgToast(c.spam?"Moved back to Inbox.":"Moved to Spam.");}
else if(act==="restrict"){if(c.restricted){await api("unrestrict");msgToast(name+" unrestricted.");}else if(await msgConfirm("Restrict "+name+"?","Their messages will go to Restricted — no badge, sound or pop-up. They won't be told.","Restrict")){await api("restrict");msgToast(name+" restricted.");}}
else if(act==="delete"){const choice=await msgDeleteChoice("Delete chat?","Delete for me removes the conversation with "+name+" for you only — a new message will bring the chat back. Delete for everyone removes it for both of you.",true);if(choice){await api(choice==="everyone"?"delete-chat-everyone":"delete-chat");if(msgDockPeer===peer)msgDockClose();msgToast(choice==="everyone"?"Chat deleted for everyone.":"Chat deleted.");}}
else if(act==="report"){if(await msgConfirm("Report "+name+"?","Our team will review this account. They won't be told.","Report")){const d=await api("report");msgToast(d&&d.already?"Already reported. Thank you.":"Report sent. Thank you.");}}
}catch(err){msgToast(err.message||"Something went wrong.");}}));
$("#dockClose")?.addEventListener("click",msgDockClose);
$("#dockMin")?.addEventListener("click",msgDockMinimize);
$("#dockHeadOpen")?.addEventListener("click",msgDockRestore);
$("#dockHeadPreview")?.addEventListener("click",msgDockRestore);
$("#dockHeadX")?.addEventListener("click",msgDockClose);
/* 3B Honest Composer (gallery uiux-errors-10f): the dock composer
   keeps only working tools — GIF here, emoji + send beside the field.
   The fake voice/attach/sticker buttons and their "coming soon"
   notice are deleted whole; nothing fake is left to tap. */
document.querySelectorAll('.msg-dock-tool[data-tool="gif"]').forEach(b=>b.addEventListener("click",()=>{const el=$("#msgGifPop");if(el){msgPopClose("#msgForwardPop");const show=el.hidden;el.hidden=!show;b.setAttribute("aria-expanded",String(show));if(show){const r=b.getBoundingClientRect();el.style.left=Math.max(8,Math.min(r.left,window.innerWidth-el.offsetWidth-8))+"px";el.style.top=Math.max(8,r.top-el.offsetHeight-10)+"px";if(matchMedia("(hover:hover) and (pointer:fine)").matches)$("#msgGifUrl")?.focus();}}}));
async function msgGifSend(){const inp=$("#msgGifUrl"),url=(inp?.value||"").trim();if(!msgDockPeer)return;if(!msgGifUrl(url)){msgToast("Paste a GIF link — https and ending in .gif.");inp?.focus();return;}try{await msgApi("messages",{method:"POST",body:JSON.stringify({recipient_id:msgDockPeer,body:url})});inp.value="";msgPopClose("#msgGifPop");msgDockLastKey="";await loadMsgDock();loadMsgPanel();}catch(err){msgToast(err.message||"GIF failed to send. Try again.");}}
$("#msgGifSend")?.addEventListener("click",msgGifSend);
$("#msgGifUrl")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();msgGifSend();}});
$("#dockAvatar")?.addEventListener("click",()=>{const c=msgPanelCache.find(x=>x.peer_id===msgDockPeer);if(c&&c.peer_username)location.href="/"+encodeURIComponent(c.peer_username);else msgPanelOpenOnline();});
$("#dockHeadPeer")?.addEventListener("click",e=>{e.stopPropagation();if(!msgDockPeer)return;const m=$("#msgDockHeadMenu");if(!m)return;if(!m.hidden){m.hidden=true;e.currentTarget.setAttribute("aria-expanded","false");return;}msgRowMenuPeer=msgDockPeer;const c=msgPanelCache.find(x=>x.peer_id===msgDockPeer)||{};const set=(act,label)=>{const b=m.querySelector('[data-rowact="'+act+'"] span');if(b)b.textContent=label;};set("mute",c.muted?"Unmute notifications":"Mute notifications");set("block",c.blocked?"Unblock":"Block");set("archive",c.archived?"Unarchive chat":"Archive chat");const r=e.currentTarget.getBoundingClientRect();e.currentTarget.setAttribute("aria-expanded","true");msgPlaceMenu(m,r,12,false);const left=parseFloat(m.style.left)||8,w=m.offsetWidth;m.style.setProperty("--tail-x",Math.max(12,Math.min(r.left+r.width/2-left-12,w-37))+"px");});
$("#dockSend")?.addEventListener("click",msgDockSend);
$("#dockInput")?.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&(chatSetting("chatEnterToSend")===true||e.ctrlKey||e.metaKey)){e.preventDefault();msgDockSend();}});
$("#dockInput")?.addEventListener("input",e=>{const b=e.target;if(msgDockPeer)msgDrafts[msgDockPeer]=b.value;b.style.height="auto";b.style.height=Math.min(b.scrollHeight,90)+"px";$("#dockSend").classList.toggle("ready",!!b.value.trim());});
$("#dockReplyCancel")?.addEventListener("click",()=>{msgReplyClear();$("#dockInput")?.focus();});
$("#dockBody")?.addEventListener("scroll",()=>{const b=$("#dockBody");if(b&&b.scrollTop<80)loadMsgDock(true);},{passive:true});
$("#dockBody")?.addEventListener("click",async e=>{
 const retryBtn=e.target.closest("[data-failed-retry]");
 if(retryBtn){msgFailedRetry(retryBtn.dataset.failedRetry);return;}
 const deleteBtn=e.target.closest("[data-failed-delete]");
 if(deleteBtn){msgFailedDelete(deleteBtn.dataset.failedDelete);return;}
 const link=e.target.closest("[data-msg-link]");
 if(link){e.preventDefault();msgLinkSheetOpen(link.dataset.msgLink,link);return;}
 const chip=e.target.closest("[data-react-chip]");
 if(chip){msgReactToggle(chip.dataset.reactChip,chip.dataset.emoji);return;}
 const ctl=e.target.closest("[data-hctl]");
 if(!ctl){if(matchMedia("(max-width:760px)").matches){const row=e.target.closest(".msg-dock-row");const was=row&&row.classList.contains("actions-open");document.querySelectorAll(".msg-dock-row.actions-open").forEach(r=>r.classList.remove("actions-open"));if(row&&!was&&e.target.closest(".msg-dock-bubblewrap"))row.classList.add("actions-open");}return;}
 const mid=ctl.dataset.mid,m=msgDockById[mid];if(!m)return;
 if(ctl.dataset.hctl==="react"){msgReactPopOpen(mid,ctl);return;}
 if(ctl.dataset.hctl==="reply"){msgReplySet(m);return;}
 if(ctl.dataset.hctl==="more"){msgDockMenuOpen(mid,ctl);return;}
});
$("#dockReactPop")?.addEventListener("click",async e=>{const b=e.target.closest("[data-react]");if(!b||!msgReactMsg)return;const mid=msgReactMsg;msgReactPopClose();await msgReactToggle(mid,b.dataset.react);});
let msgForwardBody="";
function msgPopClose(id){const el=$(id);if(el)el.hidden=true;}
/* 5A Forward sheet Recent + People (gallery uiux-errors-10e): Recent
   chats first, then People from /api/messages/people-search (2+ chars)
   so a new follower with no chat yet can still receive a forward.
   The API hides banned/suspended and block/restrict either way; the
   send endpoint re-enforces blocks server-side. */
let msgFwdPeople={q:"",list:[],loading:false},msgFwdTimer=null;
function msgFwdRow(id,name,username,avatar){return '<button type="button" class="msg-pop-person" data-fwd="'+DRMUtils.esc(id)+'">'+msgAvatar(avatar,"msg-pop-avatar")+'<span class="msg-fwd-meta"><b>'+DRMUtils.esc(name)+'</b><span>'+(username?"@"+DRMUtils.esc(username):"")+'</span></span><span class="msg-fwd-send">Send</span></button>';}
function msgForwardRender(){
 const list=$("#msgForwardList");if(!list)return;
 const q=(($("#msgForwardSearch")||{}).value||"").trim().toLowerCase().replace(/^@+/,"");
 const recent=msgPanelCache.filter(c=>c.peer_id&&(!q||(c.peer_name||"").toLowerCase().includes(q)||(c.peer_username||"").toLowerCase().includes(q)));
 const recentIds=new Set(recent.map(c=>String(c.peer_id)));
 let peopleHtml;
 if(q.length<2)peopleHtml='<div class="msg-pop-note">Search 2+ letters — new followers included, no chat needed.</div>';
 else if(msgFwdPeople.q!==q||msgFwdPeople.loading)peopleHtml='<div class="msg-pop-note">Searching people…</div>';
 else{const people=msgFwdPeople.list.filter(x=>!recentIds.has(String(x.id)));peopleHtml=people.length?people.map(x=>msgFwdRow(x.id,x.name,x.username,x.avatar_url)).join(""):'<div class="msg-pop-note">No people match “'+DRMUtils.esc(q)+'”.</div>';}
 list.innerHTML='<div class="msg-fwd-label">Recent chats</div>'+(recent.length?recent.map(c=>msgFwdRow(c.peer_id,c.peer_name,c.peer_username,c.peer_avatar_url)).join(""):'<div class="msg-pop-note">'+(q?"No recent chats match.":"No recent chats yet.")+'</div>')+'<div class="msg-fwd-label">People</div>'+peopleHtml;
}
function msgFwdPeopleFetch(q){
 clearTimeout(msgFwdTimer);
 if(q.length<2){msgFwdPeople={q:"",list:[],loading:false};msgForwardRender();return;}
 msgFwdPeople={q,list:[],loading:true};msgForwardRender();
 msgFwdTimer=setTimeout(async()=>{
  try{const d=await msgApi("messages/people-search?q="+encodeURIComponent(q));if(msgFwdPeople.q===q){msgFwdPeople={q,list:d.people||[],loading:false};msgForwardRender();}}
  catch{if(msgFwdPeople.q===q){msgFwdPeople={q,list:[],loading:false};msgForwardRender();}}
 },250);
}
async function msgForwardOpen(body,btn){
 msgForwardBody=body;const el=$("#msgForwardPop");if(!el)return;msgPopClose("#msgGifPop");
 /* Sheet head lives in homepage.html (out of this component's files):
    set the gallery title/subtitle/search hint from the owner JS. */
 const head=el.querySelector(".msg-pop-head strong");if(head)head.textContent="Forward link";
 let sub=el.querySelector(".msg-fwd-sub");
 if(!sub){sub=document.createElement("div");sub.className="msg-fwd-sub";el.querySelector(".msg-pop-head")?.after(sub);}
 sub.textContent=String(body||"").slice(0,90);
 const search=$("#msgForwardSearch");if(search){search.value="";search.placeholder="Search people or chats";search.setAttribute("aria-label","Search people or chats");}
 msgFwdPeople={q:"",list:[],loading:false};
 if(!msgPanelCache.length){try{await loadMsgPanel();}catch{}}
 msgForwardRender();el.hidden=false;
 const r=btn.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
 el.style.left=Math.max(8,Math.min(r.left+r.width/2-w/2,window.innerWidth-w-8))+"px";
 el.style.top=Math.max(8,Math.min(r.top-h-15,window.innerHeight-h-8))+"px";
 if(matchMedia("(hover:hover) and (pointer:fine)").matches)search?.focus();
}
$("#msgForwardSearch")?.addEventListener("input",e=>{msgFwdPeopleFetch(e.target.value.trim().toLowerCase().replace(/^@+/,""));msgForwardRender();});
$("#msgForwardList")?.addEventListener("click",async e=>{const b=e.target.closest("[data-fwd]");if(!b||!msgForwardBody)return;const body=msgForwardBody;b.disabled=true;try{await msgApi("messages",{method:"POST",body:JSON.stringify({recipient_id:b.dataset.fwd,body})});msgPopClose("#msgForwardPop");msgForwardBody="";msgToast("Forwarded.");loadMsgPanel();}catch(err){b.disabled=false;msgToast(err.message||"Forward failed. Try again.");}});
document.querySelectorAll("[data-popclose]").forEach(b=>b.addEventListener("click",()=>{msgPopClose("#msgForwardPop");msgPopClose("#msgGifPop");}));
$("#msgDockMenu")?.addEventListener("click",async e=>{const b=e.target.closest("[data-dockact]");if(!b||!msgDockMenuMsg)return;const mid=msgDockMenuMsg,m=msgDockById[mid],btn=msgDockMenuBtn;msgDockMenuClose();if(!m)return;const act=b.dataset.dockact;
 if(act==="remove"){const mine=m.sender_id===(window.__currentUser&&window.__currentUser.id);const choice=await msgDeleteChoice("Delete message?",mine?"Delete for me removes it for you only. Delete for everyone removes it for both of you.":"This deletes the message for you only. The other person can still see it.",mine);if(choice){try{if(choice==="everyone")await msgApi("messages/"+encodeURIComponent(mid),{method:"DELETE"});else await msgApi("messages/"+encodeURIComponent(mid)+"/remove",{method:"POST",body:"{}"});msgDockLastKey="";await loadMsgDock();loadMsgPanel();refreshInboxBadge();msgToast(choice==="everyone"?"Message deleted for everyone.":"Message deleted.");}catch(err){msgToast(err.message||"Delete failed. Try again.");}}return;}
 if(act==="forward"){msgForwardOpen(m.body,btn||b);return;}
 if(act==="report"){if(await msgConfirm("Report message?","Our team will review this message. The other person won't be told.","Report")){try{const d=await msgApi("messages/"+encodeURIComponent(mid)+"/report",{method:"POST",body:"{}"});msgToast(d.already?"Already reported. Thank you.":"Reported. Thank you.");}catch(err){msgToast(err.message||"Report failed. Try again.");}}return;}
});
document.addEventListener("keydown",e=>{if(e.key!=="Escape")return;const cw=$("#msgComposeWrap");if(cw&&!cw.hidden){msgComposeClose();return;}const cf=$("#msgConfirm");if(cf&&!cf.hidden){$("#msgConfirmCancel")?.click();return;}msgChatMenuClose();msgRowMenuClose();msgDockMenuClose();msgLinkSheetClose();msgPopClose("#msgForwardPop");msgPopClose("#msgGifPop");msgReactPopClose();if($("#messengerPanel")&&!$("#messengerPanel").hidden)msgPanelOpen(false);else if($("#dockWindow")&&!$("#dockWindow").hidden)msgDockClose();});
document.addEventListener("click",e=>{const m=$("#msgPanelOptionsMenu");if(m&&!m.hidden&&!e.target.closest("#msgPanelOptions")&&!e.target.closest("#msgPanelOptionsMenu"))msgChatMenuClose();if(!e.target.closest("#msgRowMenu")&&!e.target.closest("#msgDockHeadMenu")&&!e.target.closest(".msg-panel-rowmenu")&&!e.target.closest("#dockHeadPeer"))msgRowMenuClose();if(!e.target.closest("#msgDockMenu")&&!e.target.closest('[data-hctl="more"]'))msgDockMenuClose();if(!e.target.closest("#msgLinkSheet")&&!e.target.closest("[data-msg-link]"))msgLinkSheetClose();if(!e.target.closest("#msgForwardPop")&&!e.target.closest("#msgDockMenu")&&!e.target.closest("#msgLinkSheet"))msgPopClose("#msgForwardPop");if(!e.target.closest("#msgGifPop")&&!e.target.closest('[data-tool="gif"]'))msgPopClose("#msgGifPop");if(!e.target.closest("#dockReactPop")&&!e.target.closest('[data-hctl="react"]'))msgReactPopClose();if(!e.target.closest("#messengerPanel")&&!e.target.closest("#messengerButton")&&!e.target.closest("#opUserDrawer,#opRestrictionsModal,#opDrawerBackdrop,#opUserDialog,#opNotice"))msgPanelOpen(false);});
/* .side-link hover is owned by sidebar CSS; no JS hover painting. */



/* Header markup already places the role badge directly before Upload. */
