/* Messages inbox (2026-12-12): conversations list + thread + reply. Polls every 10s. */
const $=s=>document.querySelector(s);
async function api(path,opts={}){const r=await fetch("/api/"+path,{...opts,headers:{"Content-Type":"application/json",...(opts.headers||{})},credentials:"same-origin"});let d={};try{d=await r.json()}catch{}if(!r.ok)throw new Error(d.error||("Request failed ("+r.status+")"));return d}
function notice(m){const n=$("#msgNotice");n.textContent=m;n.classList.add("show");setTimeout(()=>n.classList.remove("show"),2600)}
let me=null,currentPeer=null,peerDrafts={},currentPeerName="",currentPeerAvatar="",pollTimer=null,lastThreadKey="",sending=false;
/* Thread pagination (same contract as the dock): newest page first,
   scroll to top loads older via cursor; polling merges the latest page
   without dropping loaded history. */
let threadMsgs=[],threadCursor=null,threadHasMore=false,threadLoadingOlder=false,threadLoadedOlder=false,threadLatestIds=new Set();
/* 4A Per-peer drafts (gallery uiux-errors-10): each peer keeps its
   own unsent text — saved live on input + on switch/back, restored
   on open, deleted on send; the list shows the gallery Draft pill. */
function syncDraftPill(peerId){const row=document.querySelector('#msgConvList [data-peer="'+CSS.escape(String(peerId))+'"] .msg-draft-pill');if(row)row.hidden=!(peerDrafts[peerId]||"").trim();}
function gifUrl(body){const t=String(body||"").trim();return /^https:\/\/[^\s]+\.gif(\?[^\s]*)?$/i.test(t)?t:null;}
function isLike(body){return /^\u{1F44D}\uFE0F?$/u.test(String(body||"").trim());}function isLikeSvg(){return '<span class="msg-like-sticker" role="img" aria-label="Like, thumbs up"><svg viewBox="0 0 16 16" width="48" height="48" fill="#0084ff" aria-hidden="true"><title>Thumbs up sign</title><path d="M16,9.1c0-0.8-0.3-1.1-0.6-1.3c0.2-0.3,0.3-0.7,0.3-1.2c0-1-0.8-1.7-2.1-1.7h-3.1c0.1-0.5,0.2-1.3,0.2-1.8 c0-1.1-0.3-2.4-1.2-3C9.3,0.1,9,0,8.7,0C8.1,0,7.7,0.2,7.6,0.4C7.5,0.5,7.5,0.6,7.5,0.7L7.6,3c0,0.2,0,0.4-0.1,0.5L5.7,6.6 c0,0-0.1,0.1-0.1,0.1l0,0l0,0L5.3,6.8C5.1,7,5,7.2,5,7.4v6.1c0,0.2,0.1,0.4,0.2,0.5c0.1,0.1,1,1,2,1h5.2c0.9,0,1.4-0.3,1.8-0.9 c0.3-0.5,0.2-1,0.1-1.4c0.5-0.2,0.9-0.5,1.1-1.2c0.1-0.4,0-0.8-0.2-1C15.6,10.3,16,9.9,16,9.1z"/><path d="M3.3,6H0.7C0.3,6,0,6.3,0,6.7v8.5C0,15.7,0.3,16,0.7,16h2.5C3.7,16,4,15.7,4,15.3V6.7C4,6.3,3.7,6,3.3,6z"/></svg></span>';}
async function init(){
 try{
  const st=await api("auth/me");
  if(!st.authenticated){location.replace("/");return;}
  me=st.user;
  await loadConversations();
  const withId=new URLSearchParams(location.search).get("with");
  if(withId)await openThread(withId);
  pollTimer=setInterval(refresh,10000);
  if(window.DRMEmoji){
   const picker=DRMEmoji.createPicker({input:$("#msgInput"),button:$("#msgEmojiBtn")});
   $("#msgComposer").appendChild(picker.el);
   DRMEmoji.onReady(function(){lastThreadKey="";refresh();});
  }
 }catch(e){$("#msgConvList").innerHTML='<div class="msg-state error">'+DRMUtils.esc(e.message)+'</div>';}
}
async function loadConversations(){
 if(document.activeElement&&$("#msgConvList").contains(document.activeElement))return;
 const _st=$("#msgConvList").scrollTop;
 const d=await api("messages/conversations");
 const list=d.conversations||[];
 $("#msgConvCount").textContent=list.length?list.length+" conversation"+(list.length>1?"s":""):"";
 if(!list.length){$("#msgConvList").innerHTML='<div class="msg-state">No messages yet. Open <a href="/?find-online=1">Find people online</a> from the Chats panel and tap Send Message.</div>';return;}
 $("#msgConvList").innerHTML=list.map(c=>{
  const name=DRMUtils.esc(c.peer_name),avatar='<img src="'+DRMUtils.esc(c.peer_avatar_url||"/assets/icons/default-avatar.svg")+'" alt="" loading="lazy" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">';
  return '<button type="button" class="msg-conv'+(currentPeer===c.peer_id?" active":"")+'" data-peer="'+DRMUtils.esc(c.peer_id)+'"><span class="msg-avatar">'+avatar+'</span><span class="msg-conv-copy"><span class="msg-conv-name"><span class="msg-conv-name-text">'+name+'</span>'+DRMUtils.verifiedBadge(c.peer_role)+(c.unread?'<i class="msg-unread-dot" aria-label="'+c.unread+' unread"></i>':"")+'<span class="msg-draft-pill"'+((peerDrafts[c.peer_id]||"").trim()?"":" hidden")+'>Draft</span></span><span class="msg-conv-preview">'+DRMUtils.esc(c.last_sender_id===me.id?"You: ":"")+(gifUrl(c.last_body)?'GIF':(isLike(c.last_body)?'👍 Like':(window.DRMEmoji?DRMEmoji.renderText(c.last_body):DRMUtils.esc(c.last_body))))+'</span></span><span class="msg-conv-time">'+DRMUtils.esc(DRMUtils.timeAgo(c.last_at,{unit:"s",suffix:" ago",days:false}))+'</span></button>';
 }).join("");
 $("#msgConvList").scrollTop=_st;
}
async function openThread(peerId){
 let d;try{d=await api("messages/thread?with="+encodeURIComponent(peerId));}catch(e){notice(e.message);return;}
 if(!d.peer){notice("Chat not found.");return;}
 const box=$("#msgInput");if(currentPeer&&currentPeer!==peerId)peerDrafts[currentPeer]=box.value;currentPeer=peerId;lastThreadKey="";currentPeerName=d.peer.name||"";currentPeerAvatar=d.peer.avatar_url||"";
 threadMsgs=d.messages||[];threadCursor=d.next_cursor||null;threadHasMore=!!d.has_more;threadLoadedOlder=false;threadLatestIds=new Set(threadMsgs.map(m=>m.id));
 document.body.classList.add("msg-thread-open");
 $("#msgThreadHead").innerHTML='<button type="button" class="msg-back-btn" id="msgBackBtn" aria-label="Back to inbox">&larr;</button><span class="msg-avatar">'+'<img src="'+DRMUtils.esc(d.peer.avatar_url||"/assets/icons/default-avatar.svg")+'" alt="" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">'+'</span><span class="msg-thread-title">'+DRMUtils.esc(d.peer.name)+DRMUtils.verifiedBadge(d.peer.role)+'</span><span class="msg-thread-role">'+DRMUtils.esc(!d.peer.role||d.peer.role==="user"?"Member":d.peer.role.charAt(0).toUpperCase()+d.peer.role.slice(1))+'</span>';
 $("#msgComposer").hidden=false;
 box.value=peerDrafts[peerId]||"";$("#msgSend").classList.toggle("ready",!!box.value.trim());
 renderThread(threadMsgs,{stick:true});
 loadConversations();
 if(matchMedia("(hover:hover) and (pointer:fine)").matches)$("#msgInput").focus();
}
function renderThread(msgs,opts={}){threadMsgs=msgs;
 const key=JSON.stringify(msgs);
 if(key===lastThreadKey)return;
 lastThreadKey=key;
 const body=$("#msgThreadBody");const _near=body.scrollHeight-body.scrollTop-body.clientHeight<160;
 if(!msgs.length){body.innerHTML='<div class="msg-state">No messages yet — say hello.</div>';return;}
 body.innerHTML=msgs.map((m,i)=>{
  const EM=window.DRMEmoji;
  const quote=m.reply?'<div class="msg-quote"><strong>'+DRMUtils.esc(m.reply.sender_name)+'</strong><span>'+(gifUrl(m.reply.body)?'GIF':(isLike(m.reply.body)?'👍 Like':(EM?EM.renderText(m.reply.body):DRMUtils.esc(m.reply.body))))+'</span></div>':"";
  const reacts=(m.reactions||[]).length?'<div class="msg-reacts">'+m.reactions.map(r=>'<span class="msg-react-chip'+(r.mine?" mine":"")+'">'+(EM?EM.inlineImg(r.emoji):DRMUtils.esc(r.emoji))+' '+r.count+'</span>').join("")+'</div>':"";
  const eo=EM?EM.emojiOnly(m.body):{only:false,count:0};
  const big=eo.only&&eo.count<=3;
  const mine=m.sender_id===me.id,next=msgs[i+1],showAv=!mine&&(!next||next.sender_id!==m.sender_id||Number(next.created_at)-Number(m.created_at)>1800);
  const av=mine?"":(showAv?'<span class="msg-thread-avatar">'+'<img src="'+DRMUtils.esc(currentPeerAvatar||"/assets/icons/default-avatar.svg")+'" alt="" onerror="this.onerror=null;this.src=\'/assets/icons/default-avatar.svg\'">'+'</span>':'<span class="msg-thread-avatar" style="visibility:hidden" aria-hidden="true"></span>');
  const main='<div class="msg-row-main">'+quote+'<div class="msg-bubble'+(big?" msg-emoji-big":"")+(gifUrl(m.body)?" msg-bubble-gif":"")+(isLike(m.body)?" msg-bubble-like":"")+'">'+(gifUrl(m.body)?'<img class="msg-gif-img" src="'+DRMUtils.esc(gifUrl(m.body))+'" alt="GIF" loading="lazy">':(isLike(m.body)?isLikeSvg():(EM?EM.renderText(m.body):DRMUtils.esc(m.body))))+'</div>'+reacts+'<span class="msg-time">'+DRMUtils.esc(DRMUtils.timeAgo(m.created_at,{unit:"s",suffix:" ago",days:false}))+'</span></div>';
  return '<div class="msg-row '+(mine?"mine":"theirs")+'">'+av+main+'</div>';
 }).join("");
 if(opts.preserveHeight!=null)body.scrollTop=body.scrollHeight-opts.preserveHeight+(opts.preserveTop||0);else if(_near||opts.stick)body.scrollTop=body.scrollHeight;
}
async function sendCurrent(){
 const box=$("#msgInput"),body=box.value.trim();
 if(!currentPeer||!body||sending)return;sending=true;
 $("#msgSend").disabled=true;
 const peer=currentPeer;
 try{await api("messages",{method:"POST",body:JSON.stringify({recipient_id:peer,body})});delete peerDrafts[peer];box.value="";$("#msgSend").classList.remove("ready");syncDraftPill(peer);await refresh();}
 catch(e){notice(e.message);}
 $("#msgSend").disabled=false;sending=false;if(matchMedia("(hover:hover) and (pointer:fine)").matches)box.focus();
}
async function refresh(){
 try{
  if(currentPeer){
   const peer=currentPeer;
   const d=await api("messages/thread?with="+encodeURIComponent(peer));
   if(peer!==currentPeer)return;
   const latest=d.messages||[],latestIds=new Set(latest.map(m=>m.id));
   const retained=threadMsgs.filter(m=>!latestIds.has(m.id)&&!threadLatestIds.has(m.id));
   if(!threadLoadedOlder){threadCursor=d.next_cursor||null;threadHasMore=!!d.has_more;}
   threadLatestIds=latestIds;
   renderThread([...retained,...latest]);
  }
  await loadConversations();
 }catch{}
}
$("#msgThreadHead").addEventListener("click",e=>{if(e.target.closest("#msgBackBtn")){if(currentPeer)peerDrafts[currentPeer]=$("#msgInput").value;$("#msgInput").value="";$("#msgSend").classList.remove("ready");document.body.classList.remove("msg-thread-open");currentPeer=null;lastThreadKey="";threadMsgs=[];threadCursor=null;threadHasMore=false;threadLoadedOlder=false;threadLatestIds=new Set();$("#msgComposer").hidden=true;$("#msgThreadBody").innerHTML='<div class="msg-state">Pick a conversation.</div>';loadConversations();}});
$("#msgConvList").addEventListener("click",e=>{const b=e.target.closest("[data-peer]");if(b)openThread(b.dataset.peer);});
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
$("#msgInput")?.addEventListener("keydown",e=>{
 if(e.key!=="Enter"||e.shiftKey)return;
 const enterToSend=!window.DRMSettings||window.DRMSettings.get("chatEnterToSend")!==false;
 if(enterToSend||e.ctrlKey||e.metaKey){e.preventDefault();sendCurrent();}
});
async function sendGif(){const inp=$("#msgGifUrl"),url=(inp?.value||"").trim();if(!currentPeer)return;if(!gifUrl(url)){notice("Paste a GIF link — https and ending in .gif.");inp?.focus();return;}try{await api("messages",{method:"POST",body:JSON.stringify({recipient_id:currentPeer,body:url})});inp.value="";$("#msgGifPop").hidden=true;$("#msgGifBtn")?.setAttribute("aria-expanded","false");lastThreadKey="";await refresh();}catch(e){notice(e.message);}}
$("#msgGifBtn")?.addEventListener("click",()=>{const el=$("#msgGifPop");if(!el)return;el.hidden=!el.hidden;$("#msgGifBtn").setAttribute("aria-expanded",String(!el.hidden));if(!el.hidden&&matchMedia("(hover:hover) and (pointer:fine)").matches)$("#msgGifUrl")?.focus();});
$("#msgGifSend")?.addEventListener("click",sendGif);
$("#msgGifUrl")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();sendGif();}});
document.querySelectorAll("[data-popclose]").forEach(b=>b.addEventListener("click",()=>{$("#msgGifPop").hidden=true;}));
document.addEventListener("click",e=>{const el=$("#msgGifPop");if(el&&!el.hidden&&!e.target.closest("#msgGifPop")&&!e.target.closest("#msgGifBtn"))el.hidden=true;});
init();
