function verifiedBadge(role){return ["admin","moderator","owner"].includes(role)?'<img class="verified-badge" src="/assets/icons/verified-blue.svg?v=2" alt="Verified" title="Verified" style="width:16px;height:16px;vertical-align:-3px;margin-left:4px">':"";}
/* Messages inbox (2026-12-12): conversations list + thread + reply. Polls every 10s. */
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(path,opts={}){const r=await fetch("/api/"+path,{...opts,headers:{"Content-Type":"application/json",...(opts.headers||{})},credentials:"same-origin"});let d={};try{d=await r.json()}catch{}if(!r.ok)throw new Error(d.error||("Request failed ("+r.status+")"));return d}
function notice(m){const n=$("#msgNotice");n.textContent=m;n.classList.add("show");setTimeout(()=>n.classList.remove("show"),2600)}
function timeAgo(ts){const s=Math.max(0,Math.floor(Date.now()/1000)-Number(ts||0));if(s<60)return "just now";if(s<3600)return Math.floor(s/60)+"m ago";if(s<86400)return Math.floor(s/3600)+"h ago";return new Date(Number(ts)*1000).toLocaleDateString()}
let me=null,currentPeer=null,pollTimer=null,lastThreadKey="";
function gifUrl(body){const t=String(body||"").trim();return /^https:\/\/[^\s]+\.gif(\?[^\s]*)?$/i.test(t)?t:null;}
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
 }catch(e){$("#msgConvList").innerHTML='<div class="msg-state error">'+esc(e.message)+'</div>';}
}
async function loadConversations(){
 const d=await api("messages/conversations");
 const list=d.conversations||[];
 $("#msgConvCount").textContent=list.length?list.length+" conversation"+(list.length>1?"s":""):"";
 if(!list.length){$("#msgConvList").innerHTML='<div class="msg-state">No messages yet. Open <a href="/?find-online=1">Find people online</a> from the Chats panel and tap Send Message.</div>';return;}
 $("#msgConvList").innerHTML=list.map(c=>{
  const name=esc(c.peer_name),initial=esc(name.charAt(0).toUpperCase()),avatar=c.peer_avatar_url?'<img src="'+esc(c.peer_avatar_url)+'" alt="" loading="lazy" onerror="this.remove()">':"";
  return '<button type="button" class="msg-conv'+(currentPeer===c.peer_id?" active":"")+'" data-peer="'+esc(c.peer_id)+'"><span class="msg-avatar">'+initial+avatar+'</span><span class="msg-conv-copy"><span class="msg-conv-name">'+name+verifiedBadge(c.peer_role)+(c.unread?'<i class="msg-unread-dot" aria-label="'+c.unread+' unread"></i>':"")+'</span><span class="msg-conv-preview">'+esc(c.last_sender_id===me.id?"You: ":"")+(gifUrl(c.last_body)?'GIF':(window.DRMEmoji?DRMEmoji.renderText(c.last_body):esc(c.last_body)))+'</span></span><span class="msg-conv-time">'+esc(timeAgo(c.last_at))+'</span></button>';
 }).join("");
}
async function openThread(peerId){
 currentPeer=peerId;lastThreadKey="";
 const d=await api("messages/thread?with="+encodeURIComponent(peerId));
 document.body.classList.add("msg-thread-open");
 $("#msgThreadHead").innerHTML='<button type="button" class="msg-back-btn" id="msgBackBtn" aria-label="Back to inbox">&larr;</button><span class="msg-avatar">'+esc(d.peer.name.charAt(0).toUpperCase())+(d.peer.avatar_url?'<img src="'+esc(d.peer.avatar_url)+'" alt="" onerror="this.remove()">':"")+'</span><span class="msg-thread-title">'+esc(d.peer.name)+verifiedBadge(d.peer.role)+'</span><span class="msg-thread-role">'+esc(d.peer.role==="user"?"Member":d.peer.role.charAt(0).toUpperCase()+d.peer.role.slice(1))+'</span>';
 $("#msgComposer").hidden=false;
 renderThread(d.messages||[]);
 loadConversations();
 $("#msgInput").focus();
}
function renderThread(msgs){
 const key=JSON.stringify(msgs);
 if(key===lastThreadKey)return;
 lastThreadKey=key;
 const body=$("#msgThreadBody");
 if(!msgs.length){body.innerHTML='<div class="msg-state">No messages yet — say hello.</div>';return;}
 body.innerHTML=msgs.map(m=>{
  const EM=window.DRMEmoji;
  const quote=m.reply?'<div class="msg-quote"><strong>'+esc(m.reply.sender_name)+'</strong><span>'+(gifUrl(m.reply.body)?'GIF':(EM?EM.renderText(m.reply.body):esc(m.reply.body)))+'</span></div>':"";
  const reacts=(m.reactions||[]).length?'<div class="msg-reacts">'+m.reactions.map(r=>'<span class="msg-react-chip'+(r.mine?" mine":"")+'">'+(EM?EM.inlineImg(r.emoji):esc(r.emoji))+' '+r.count+'</span>').join("")+'</div>':"";
  const eo=EM?EM.emojiOnly(m.body):{only:false,count:0};
  const big=eo.only&&eo.count<=3;
  return '<div class="msg-row '+(m.sender_id===me.id?"mine":"theirs")+'">'+quote+'<div class="msg-bubble'+(big?" msg-emoji-big":"")+(gifUrl(m.body)?" msg-bubble-gif":"")+'">'+(gifUrl(m.body)?'<img class="msg-gif-img" src="'+esc(gifUrl(m.body))+'" alt="GIF" loading="lazy">':(EM?EM.renderText(m.body):esc(m.body)))+'</div>'+reacts+'<span class="msg-time">'+esc(timeAgo(m.created_at))+'</span></div>';
 }).join("");
 body.scrollTop=body.scrollHeight;
}
async function sendCurrent(){
 const box=$("#msgInput"),body=box.value.trim();
 if(!currentPeer||!body)return;
 $("#msgSend").disabled=true;
 try{await api("messages",{method:"POST",body:JSON.stringify({recipient_id:currentPeer,body})});box.value="";$("#msgSend").classList.remove("ready");await refresh();}
 catch(e){notice(e.message);}
 $("#msgSend").disabled=false;box.focus();
}
async function refresh(){
 try{
  if(currentPeer){
   const d=await api("messages/thread?with="+encodeURIComponent(currentPeer));
   renderThread(d.messages||[]);
  }
  await loadConversations();
 }catch{}
}
$("#msgThreadHead").addEventListener("click",e=>{if(e.target.closest("#msgBackBtn")){document.body.classList.remove("msg-thread-open");currentPeer=null;loadConversations();}});
$("#msgConvList").addEventListener("click",e=>{const b=e.target.closest("[data-peer]");if(b)openThread(b.dataset.peer);});
$("#msgSend").addEventListener("click",sendCurrent);
$("#msgInput").addEventListener("input",e=>{$("#msgSend").classList.toggle("ready",!!e.target.value.trim());});
$("#msgInput").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendCurrent();}});
$("#msgInput")?.addEventListener("keydown",e=>{
 if(e.key!=="Enter"||e.shiftKey)return;
 const enterToSend=!window.DRMSettings||window.DRMSettings.get("chatEnterToSend")!==false;
 if(enterToSend||e.ctrlKey||e.metaKey){e.preventDefault();sendCurrent();}
});
async function sendGif(){const inp=$("#msgGifUrl"),url=(inp?.value||"").trim();if(!currentPeer)return;if(!gifUrl(url)){notice("Paste a GIF link — https and ending in .gif.");inp?.focus();return;}try{await api("messages",{method:"POST",body:JSON.stringify({recipient_id:currentPeer,body:url})});inp.value="";$("#msgGifPop").hidden=true;$("#msgGifBtn")?.setAttribute("aria-expanded","false");lastThreadKey="";await refresh();}catch(e){notice(e.message);}}
$("#msgGifBtn")?.addEventListener("click",()=>{const el=$("#msgGifPop");if(!el)return;el.hidden=!el.hidden;$("#msgGifBtn").setAttribute("aria-expanded",String(!el.hidden));if(!el.hidden)$("#msgGifUrl")?.focus();});
$("#msgGifSend")?.addEventListener("click",sendGif);
$("#msgGifUrl")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();sendGif();}});
document.querySelectorAll("[data-popclose]").forEach(b=>b.addEventListener("click",()=>{$("#msgGifPop").hidden=true;}));
document.addEventListener("click",e=>{const el=$("#msgGifPop");if(el&&!el.hidden&&!e.target.closest("#msgGifPop")&&!e.target.closest("#msgGifBtn"))el.hidden=true;});
init();
