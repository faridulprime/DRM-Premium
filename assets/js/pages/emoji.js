/* Shared Facebook-style emoji system (2026-12-12).
   One module, used by the docked chat (index) and the /messages inbox.
   Data: /public/emoji/emoji.json (3,645 records) + /public/emoji/images/*.png.
   No external requests, no extra dependencies, no hardcoded emoji list.
   Messages keep storing plain Unicode text; this module only renders it
   with the local Facebook PNG artwork (Unicode fallback when not found). */
(function(){
"use strict";
var BASE="/public/emoji/";
var JSON_URL=BASE+"emoji.json";
var CATEGORY_ORDER=["Smileys & Emotion","People & Body","Animals & Nature","Food & Drink","Activities","Travel & Places","Objects","Symbols","Flags"];
var TONES=["","1F3FB","1F3FC","1F3FD","1F3FE","1F3FF"];
var TONE_KEY="drm-emoji-tone",RECENT_KEY="drm-emoji-recent",RECENT_MAX=24;
var IMG_BASE=BASE; /* record.image is "images/xxxx.png" */

function charFromUnicode(u){return u.split("-").map(function(h){return String.fromCodePoint(parseInt(h,16));}).join("");}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function nextCh(s,i){ /* one code point as a string; lone surrogates stay a single unit */
 var cp=s.codePointAt(i);
 if(cp>=0xD800&&cp<=0xDFFF)return {ch:s[i],len:1};
 var ch=String.fromCodePoint(cp);return {ch:ch,len:ch.length};
}

/* ---------- data loading + indexes ---------- */
var loadPromise=null,readyCbs=[];
var byUnicode=new Map(),byChar=new Map(),named=[],cats=new Map(),trieRoot=null,loaded=false;
function trieInsert(ch,rec){var node=trieRoot;for(var cp of ch){var nx=node.next.get(cp);if(!nx){nx={next:new Map(),rec:null};node.next.set(cp,nx);}node=nx;}node.rec=rec;}
function load(){
 if(loadPromise)return loadPromise;
 loadPromise=fetch(JSON_URL,{credentials:"same-origin"}).then(function(r){if(!r.ok)throw new Error("Emoji data failed ("+r.status+")");return r.json();}).then(function(data){
  trieRoot={next:new Map(),rec:null};
  for(var i=0;i<data.length;i++){
   var d=data[i];if(!d||!d.unicode||!d.image)continue;
   var ch=charFromUnicode(d.unicode);
   var rec={name:d.name||"",names:d.names||[],unicode:d.unicode,char:ch,img:IMG_BASE+d.image,category:d.category||"",skin:d.skin_variations||[]};
   byUnicode.set(d.unicode,rec);
   byChar.set(ch,rec);
   trieInsert(ch,rec);
   if(d.unicode.indexOf("FE0F")!==-1){ /* match the same emoji typed without FE0F */
    var stripped=d.unicode.split("-").filter(function(p){return p!=="FE0F";}).join("-");
    var ch2=charFromUnicode(stripped);
    if(!byChar.has(ch2)){byChar.set(ch2,rec);trieInsert(ch2,rec);}
   }
   if(rec.name&&rec.category&&rec.category!=="Component")named.push(rec);
  }
  for(var c=0;c<CATEGORY_ORDER.length;c++)cats.set(CATEGORY_ORDER[c],[]);
  for(var n=0;n<named.length;n++){var arr=cats.get(named[n].category);if(arr)arr.push(named[n]);}
  loaded=true;
  var cbs=readyCbs;readyCbs=[];for(var k=0;k<cbs.length;k++){try{cbs[k]();}catch(e){}}
  return true;
 }).catch(function(){trieRoot=null;return false;});
 return loadPromise;
}
function onReady(cb){if(loaded){try{cb();}catch(e){}}else readyCbs.push(cb);}
load(); /* background preload so the data is ready by first use */

/* ---------- tone + recent ---------- */
function getTone(){try{var t=localStorage.getItem(TONE_KEY)||"";return TONES.indexOf(t)===-1?"":t;}catch(e){return "";}}
function setTone(t){if(TONES.indexOf(t)===-1)t="";try{localStorage.setItem(TONE_KEY,t);}catch(e){}}
function getRecent(){try{return JSON.parse(localStorage.getItem(RECENT_KEY)||"[]").filter(function(u){return typeof u==="string";});}catch(e){return [];}}
function addRecent(unicode){try{var list=getRecent().filter(function(u){return u!==unicode;});list.unshift(unicode);try{localStorage.setItem(RECENT_KEY,JSON.stringify(list.slice(0,RECENT_MAX)));}catch(e){}}catch(e){}}
function variantFor(rec,tone){
 if(!tone||!rec.skin||rec.skin.indexOf(tone)===-1)return rec;
 var parts=rec.unicode.split("-");
 parts.splice(1,0,tone); /* tone goes right after the first codepoint */
 var v=byUnicode.get(parts.join("-"));
 return v||rec;
}

/* ---------- message rendering ---------- */
var renderCache=new Map();
function imgTag(rec,cls){return '<img class="'+(cls||"msg-emoji")+'" src="'+escapeHtml(rec.img)+'" alt="'+escapeHtml(rec.char)+'" title="'+escapeHtml(rec.name||rec.char)+'" loading="lazy" draggable="false">';}
function renderText(text){
 if(text==null||text==="")return "";
 var cached=renderCache.get(text);if(cached!==undefined)return cached;
 var esc=escapeHtml(text),out;
 if(!trieRoot){out=esc;}
 else{
  out="";var i=0;
  while(i<esc.length){
   var node=trieRoot,j=i,last=null,lastEnd=i;
   while(j<esc.length){
    var step=nextCh(esc,j),nx=node.next.get(step.ch);
    if(!nx)break;
    node=nx;j+=step.len;
    if(node.rec){last=node.rec;lastEnd=j;}
   }
   if(last){out+=imgTag(last);i=lastEnd;}
   else{var one=nextCh(esc,i);out+=one.ch;i+=one.len;}
  }
 }
 if(renderCache.size>500)renderCache.delete(renderCache.keys().next().value);
 renderCache.set(text,out);
 return out;
}
function emojiOnly(text){
 if(!trieRoot||!text)return {only:false,count:0};
 var s=String(text).trim();if(!s)return {only:false,count:0};
 var i=0,count=0;
 while(i<s.length){
  var node=trieRoot,j=i,last=null,lastEnd=i;
  while(j<s.length){
   var step=nextCh(s,j),nx=node.next.get(step.ch);
   if(!nx)break;
   node=nx;j+=step.len;
   if(node.rec){last=node.rec;lastEnd=j;}
  }
  if(last){count++;i=lastEnd;}
  else{var one=nextCh(s,i);if(one.ch.trim()!=="")return {only:false,count:0};i+=one.len;}
 }
 return {only:count>0,count:count};
}
function inlineImg(emojiChar){ /* one emoji char -> <img> or the escaped char */
 if(!emojiChar)return "";
 var rec=byChar.get(emojiChar);
 return rec?imgTag(rec):escapeHtml(emojiChar);
}
function insertAtCursor(input,charStr){
 if(!input)return;
 var s=input.selectionStart!=null?input.selectionStart:input.value.length;
 var e=input.selectionEnd!=null?input.selectionEnd:s;
 try{input.setRangeText(charStr,s,e,"end");}catch(err){input.value=input.value.slice(0,s)+charStr+input.value.slice(e);input.selectionStart=input.selectionEnd=s+charStr.length;}
 input.dispatchEvent(new Event("input",{bubbles:true}));
 input.focus();
}

/* ---------- picker ---------- */
var CAT_ICONS={
 "Recent":'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
 "Smileys & Emotion":'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9.5h.01M15 9.5h.01"/></svg>',
 "People & Body":'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
 "Animals & Nature":'<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="7" cy="8.5" r="1.7"/><circle cx="12" cy="7" r="1.7"/><circle cx="17" cy="8.5" r="1.7"/><path d="M12 12c-2.8 0-5 2-5 4.2 0 1.7 1.3 2.8 2.9 2.8 1 0 1.5-.5 2.1-.5s1.1.5 2.1.5c1.6 0 2.9-1.1 2.9-2.8C17 14 14.8 12 12 12z"/></svg>',
 "Food & Drink":'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 3.5 19a2 2 0 0 0 1.8 3h13.4a2 2 0 0 0 1.8-3L12 3z"/><circle cx="12" cy="13" r="1.3"/><circle cx="15" cy="16.5" r="1.3"/><circle cx="9" cy="17" r="1.3"/></svg>',
 "Activities":'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M5 10c4 2 10 2 14 0M7 17c3-2 7-2 10 0"/></svg>',
 "Travel & Places":'<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M21.4 11.6 12.4 2.6a1 1 0 0 0-1.4 0l-9 9a1 1 0 0 0 0 1.4l9 9a1 1 0 0 0 1.4 0l9-9a1 1 0 0 0 0-1.4zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>',
 "Objects":'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.8.6 1.5 1.3 1.5 2.1h4c0-.8.7-1.5 1.5-2.1A6 6 0 0 0 12 3z"/></svg>',
 "Symbols":'<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
 "Flags":'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4h13l-2.5 4L18 12H5"/></svg>'
};
function createPicker(opts){
 var input=opts.input,button=opts.button;
 var el=document.createElement("div");
 el.className="emoji-picker";el.hidden=true;el.setAttribute("role","dialog");el.setAttribute("aria-label","Emoji picker");
 el.innerHTML='<div class="emoji-picker-search"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input type="search" placeholder="Search emoji" aria-label="Search emoji" autocomplete="off"></div>'
  +'<div class="emoji-picker-cats" role="tablist" aria-label="Emoji categories"></div>'
  +'<div class="emoji-picker-grid" role="grid" aria-label="Emoji"></div>'
  +'<div class="emoji-picker-foot"><span>Skin tone</span><div class="emoji-tones" role="group" aria-label="Skin tone"></div></div>';
 var searchInput=el.querySelector(".emoji-picker-search input");
 var catsEl=el.querySelector(".emoji-picker-cats");
 var gridEl=el.querySelector(".emoji-picker-grid");
 var tonesEl=el.querySelector(".emoji-tones");
 var activeCat="Smileys & Emotion",searchQ="",tone=getTone(),openState=false,caret=null;
 function catList(){var list=[];if(getRecent().length)list.push("Recent");return list.concat(CATEGORY_ORDER);}
 function renderCats(){
  catsEl.innerHTML=catList().map(function(c){
   return '<button type="button" role="tab" aria-selected="'+(c===activeCat)+'" class="emoji-cat'+(c===activeCat?" active":"")+'" data-cat="'+escapeHtml(c)+'" title="'+escapeHtml(c)+'" aria-label="'+escapeHtml(c)+'">'+(CAT_ICONS[c]||"")+'</button>';
  }).join("");
 }
 function cellHtml(rec){
  var shown=variantFor(rec,tone);
  var label=(rec.name||shown.unicode).replace(/_/g," ");
  return '<button type="button" role="gridcell" class="emoji-cell" data-unicode="'+escapeHtml(shown.unicode)+'" title="'+escapeHtml(label)+'" aria-label="'+escapeHtml(label)+'"><img src="'+escapeHtml(shown.img)+'" alt="'+escapeHtml(shown.char)+'" loading="lazy" draggable="false"></button>';
 }
 function renderGrid(){
  if(!loaded){gridEl.innerHTML='<div class="emoji-picker-state">Loading emojis…</div>';return;}
  var html="";
  if(searchQ){
   var q=searchQ.toLowerCase();
   var scored=[];
   for(var i=0;i<named.length;i++){
    var r=named[i],hay=(r.name+" "+(r.names||[]).join(" ")).toLowerCase().replace(/_/g," ");
    if(hay.indexOf(q)===-1)continue;
    var score=hay.indexOf(q)===0?0:(hay.indexOf(" "+q)!==-1?1:2); /* name/word-start first, mid-word last (so "cat" ranks "cat face" above "identification card") */
    scored.push({r:r,score:score});
   }
   scored.sort(function(a,b){return a.score-b.score;});
   var hits=scored.slice(0,200).map(function(x){return x.r;});
   html=hits.length?hits.map(cellHtml).join(""):'<div class="emoji-picker-state">No emoji found for &ldquo;'+escapeHtml(searchQ)+'&rdquo;.</div>';
  }else if(activeCat==="Recent"){
   var recs=getRecent().map(function(u){return byUnicode.get(u);}).filter(Boolean);
   html=recs.length?recs.map(cellHtml).join(""):'<div class="emoji-picker-state">Emojis you use will show up here.</div>';
  }else{
   var list=cats.get(activeCat)||[];
   html=list.map(cellHtml).join("");
  }
  gridEl.innerHTML=html;
  gridEl.scrollTop=0;
 }
 function renderTones(){
  var thumbs=byUnicode.get("1F44D");
  tonesEl.innerHTML=TONES.map(function(t){
   var rec=thumbs?(t?variantFor(thumbs,t):thumbs):null;
   var img=rec?rec.img:"",ch=rec?rec.char:"👍";
   var label=t?"Skin tone "+t:"Default skin tone";
   return '<button type="button" class="emoji-tone'+(t===tone?" active":"")+'" data-tone="'+t+'" title="'+label+'" aria-label="'+label+'" aria-pressed="'+(t===tone)+'">'+(img?'<img src="'+escapeHtml(img)+'" alt="'+escapeHtml(ch)+'" draggable="false">':escapeHtml(ch))+'</button>';
  }).join("");
 }
 function renderAll(){renderCats();renderGrid();renderTones();}
 function open(){
  if(openState)return;openState=true;
  caret=(input.selectionStart!=null)?{s:input.selectionStart,e:input.selectionEnd}:null;
  el.hidden=false;
  load().then(function(){renderAll();});
  renderAll();
  searchInput.value="";searchQ="";
 }
 function close(){if(!openState)return;openState=false;el.hidden=true;}
 function toggle(){if(openState)close();else open();}
 button.addEventListener("click",function(e){e.stopPropagation();toggle();});
 searchInput.addEventListener("input",function(){
  searchQ=searchInput.value.trim();
  clearTimeout(searchInput._t);
  searchInput._t=setTimeout(renderGrid,80);
 });
 catsEl.addEventListener("click",function(e){
  var b=e.target.closest("[data-cat]");if(!b)return;
  activeCat=b.dataset.cat;searchQ="";searchInput.value="";renderAll();
 });
 tonesEl.addEventListener("click",function(e){
  var b=e.target.closest("[data-tone]");if(!b)return;
  tone=b.dataset.tone;setTone(tone);renderAll();
 });
 gridEl.addEventListener("click",function(e){
  var b=e.target.closest("[data-unicode]");if(!b)return;
  var rec=byUnicode.get(b.dataset.unicode);if(!rec)return;
  if(caret&&input){try{input.setRangeText(rec.char,caret.s,caret.e,"end");}catch(err){input.value=input.value.slice(0,caret.s)+rec.char+input.value.slice(caret.e);}caret={s:caret.s+rec.char.length,e:caret.s+rec.char.length};input.dispatchEvent(new Event("input",{bubbles:true}));}
  else insertAtCursor(input,rec.char);
  addRecent(rec.unicode);
  if(activeCat==="Recent")renderGrid();
 });
 gridEl.addEventListener("keydown",function(e){
  if(!/Arrow(Left|Right|Up|Down)/.test(e.key))return;
  var cell=e.target.closest(".emoji-cell");if(!cell)return;
  var cells=Array.prototype.slice.call(gridEl.querySelectorAll(".emoji-cell"));
  var idx=cells.indexOf(cell);if(idx<0)return;
  var cols=Math.max(1,Math.floor(gridEl.clientWidth/40))||1,ni=idx;
  if(e.key==="ArrowRight")ni=idx+1;
  else if(e.key==="ArrowLeft")ni=idx-1;
  else if(e.key==="ArrowDown")ni=idx+cols;
  else if(e.key==="ArrowUp")ni=idx-cols;
  if(ni>=0&&ni<cells.length){e.preventDefault();cells[ni].focus();}
 });
 document.addEventListener("click",function(e){
  if(!openState)return;
  if(!el.contains(e.target)&&e.target!==button&&!button.contains(e.target))close();
 },true);
 document.addEventListener("keydown",function(e){
  if(e.key==="Escape"&&openState){close();if(input)input.focus();}
 });
 load().then(renderAll);
 return {el:el,open:open,close:close,toggle:toggle};
}

window.DRMEmoji={load:load,onReady:onReady,renderText:renderText,emojiOnly:emojiOnly,inlineImg:inlineImg,insertAtCursor:insertAtCursor,createPicker:createPicker,getTone:getTone,setTone:setTone};
})();
