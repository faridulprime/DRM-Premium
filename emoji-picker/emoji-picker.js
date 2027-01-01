/* Shared Facebook-style emoji system (2026-12-12).
   One module, used by the docked chat (index) and the /messages inbox.
   Data: /assets/emoji/emoji.json (3,645 records) + /assets/emoji/images/*.png.
   No external requests, no extra dependencies, no hardcoded emoji list.
   Messages keep storing plain Unicode text; this module only renders it
   with the local Facebook PNG artwork (Unicode fallback when not found). */
(function(){
"use strict";
var BASE="/assets/emoji/";
var JSON_URL=BASE+"emoji.json";var ORDER_URL=BASE+"order.json?v=3";
var CATEGORY_ORDER=["Smileys & Emotion","People & Body","Animals & Nature","Food & Drink","Activities","Travel & Places","Objects","Symbols","Flags"];
var TONES=["","1F3FB","1F3FC","1F3FD","1F3FE","1F3FF"];
var TONE_KEY="drm-emoji-tone",RECENT_KEY="drm-emoji-recent",RECENT_MAX=24;
var IMG_BASE=BASE; /* record.image is "images/xxxx.png" */

function charFromUnicode(u){return u.split("-").map(function(h){return String.fromCodePoint(parseInt(h,16));}).join("");}
function nextCh(s,i){ /* one code point as a string; lone surrogates stay a single unit */
 var cp=s.codePointAt(i);
 if(cp>=0xD800&&cp<=0xDFFF)return {ch:s[i],len:1};
 var ch=String.fromCodePoint(cp);return {ch:ch,len:ch.length};
}

/* ---------- data loading + indexes ---------- */
var loadPromise=null,readyCbs=[],loadFailed=false;
var byUnicode=new Map(),byChar=new Map(),named=[],allRecs=[],cats=new Map(),trieRoot=null,loaded=false;
function trieInsert(ch,rec){var node=trieRoot;for(var cp of ch){var nx=node.next.get(cp);if(!nx){nx={next:new Map(),rec:null};node.next.set(cp,nx);}node=nx;}node.rec=rec;}
function load(){
 if(loadPromise)return loadPromise;
 loadPromise=Promise.all([fetch(JSON_URL,{credentials:"same-origin"}).then(function(r){if(!r.ok)throw new Error("Emoji data failed ("+r.status+")");return r.json();}),fetch(ORDER_URL,{credentials:"same-origin"}).then(function(r){return r.ok?r.json():{};}).catch(function(){return {};})]).then(function(res){var data=res[0],orderIdx=res[1]||{};
  trieRoot={next:new Map(),rec:null};
  for(var i=0;i<data.length;i++){
   var d=data[i];if(!d||!d.unicode||!d.image)continue;
   var ch=charFromUnicode(d.unicode);
   var rec={name:d.name||"",names:d.names||[],unicode:d.unicode,char:ch,img:IMG_BASE+d.image,category:d.category||"",sub:d.subcategory||"",skin:d.skin_variations||[]};
   byUnicode.set(d.unicode,rec);
   byChar.set(ch,rec);
   trieInsert(ch,rec);
   if(d.unicode.indexOf("FE0F")!==-1){ /* match the same emoji typed without FE0F */
    var stripped=d.unicode.split("-").filter(function(p){return p!=="FE0F";}).join("-");
    var ch2=charFromUnicode(stripped);
    if(!byChar.has(ch2)){byChar.set(ch2,rec);trieInsert(ch2,rec);}
   }
   if(rec.name)named.push(rec);
   if(rec.category&&rec.name)allRecs.push(rec); /* grid: yellow/base only, skin variants deleted like Facebook */
  }
  allRecs.sort(function(x,y){var xi=orderIdx[x.unicode],yi=orderIdx[y.unicode];return (xi===undefined?1e9:xi)-(yi===undefined?1e9:yi);});
  for(var c=0;c<CATEGORY_ORDER.length;c++)cats.set(CATEGORY_ORDER[c],[]);
  cats.set("Component",[]);
  for(var n=0;n<allRecs.length;n++){var arr=cats.get(allRecs[n].category);if(arr)arr.push(allRecs[n]);}
  loaded=true;
  var cbs=readyCbs;readyCbs=[];for(var k=0;k<cbs.length;k++){try{cbs[k]();}catch(e){}}
  return true;
 }).catch(function(){trieRoot=null;loadFailed=true;loadPromise=null;return false;});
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
function imgTag(rec,cls){return '<img class="'+(cls||"msg-emoji")+'" src="'+DRMUtils.esc(rec.img)+'" alt="'+DRMUtils.esc(rec.char)+'" title="'+DRMUtils.esc(rec.name||rec.char)+'" loading="lazy" draggable="false">';}
function renderText(text){
 if(text==null||text==="")return "";
 var cached=renderCache.get(text);if(cached!==undefined)return cached;
 var esc=DRMUtils.esc(text),out;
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
 return rec?imgTag(rec):DRMUtils.esc(emojiChar);
}
function insertAtCursor(input,charStr){
 if(!input)return;
 var s=input.selectionStart!=null?input.selectionStart:input.value.length;
 var e=input.selectionEnd!=null?input.selectionEnd:s;
 try{input.setRangeText(charStr,s,e,"end");}catch(err){input.value=input.value.slice(0,s)+charStr+input.value.slice(e);input.selectionStart=input.selectionEnd=s+charStr.length;}
 input.dispatchEvent(new Event("input",{bubbles:true}));
 input.focus();
}

/* ---------- picker (Facebook exact measurements) ----------
   340x313 popover (301 card + 12 tail), search row 340x36, grid area
   340x265, one continuous scroll with section headings, bottom category
   bar (click smooth-scrolls, scroll-spy highlights), Recently Used from
   localStorage (section only when non-empty), search filters by name. */
var SECTIONS=[
 {id:"smileys",label:"Smileys & People",cats:["Smileys & Emotion","People & Body","Component"],icon:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9.5h.01M15 9.5h.01"/></svg>'},
 {id:"animals",label:"Animals & Nature",cats:["Animals & Nature"],icon:'<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="6.5" cy="9" r="1.8"/><circle cx="12" cy="7" r="1.8"/><circle cx="17.5" cy="9" r="1.8"/><path d="M12 12.5c-2.9 0-5.2 2-5.2 4.3 0 1.7 1.4 2.9 3 2.9 1 0 1.6-.5 2.2-.5s1.2.5 2.2.5c1.6 0 3-1.2 3-2.9 0-2.3-2.3-4.3-5.2-4.3z"/></svg>'},
 {id:"food",label:"Food & Drink",cats:["Food & Drink"],icon:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7c.6-1.8 2-3 4-3.2-.2 2-1.4 3.4-3.2 3.8"/><path d="M12 8c-1.2-1-3-1.4-4.6-.6C5.2 8.5 4.5 11.4 5.3 14.6c.8 3.4 2.7 6.4 4.2 6.4 1 0 1.5-.5 2.5-.5s1.5.5 2.5.5c1.5 0 3.4-3 4.2-6.4.8-3.2.1-6.1-2.1-7.2C15 6.6 13.2 7 12 8z"/></svg>'},
 {id:"activities",label:"Activities",cats:["Activities"],icon:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7l3 2.2-1.1 3.6h-3.8L9 9.2z"/><path d="M12 3v4M21 9.5l-6 .7M18 20l-3.1-7.2M6 20l3.1-7.2M3 9.5l6 .7"/></svg>'},
 {id:"travel",label:"Travel & Places",cats:["Travel & Places"],icon:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9z"/><path d="M12 3v9M12 12v6a2 2 0 0 0 4 0"/></svg>'},
 {id:"objects",label:"Objects",cats:["Objects"],icon:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.8.6 1.5 1.3 1.5 2.1h4c0-.8.7-1.5 1.5-2.1A6 6 0 0 0 12 3z"/></svg>'},
 {id:"symbols",label:"Symbols",cats:["Symbols"],icon:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7"/></svg>'},
 {id:"flags",label:"Flags",cats:["Flags"],icon:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4h13l-2.5 4L18 12H5"/></svg>'}
];
function createPicker(opts){
 var input=opts.input,button=opts.button;
 var el=document.createElement("div");
 el.className="emoji-picker";el.hidden=true;el.setAttribute("role","dialog");el.setAttribute("aria-label","Choose an emoji");
 el.innerHTML='<div class="emoji-picker-card"><div class="emoji-picker-search"><div class="emoji-picker-search-inner"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input type="search" placeholder="Search emoji" aria-label="Search emoji" autocomplete="off"></div></div>'
  +'<div class="emoji-picker-grid" role="grid" aria-label="Emoji"></div></div>'
  +'<div class="emoji-picker-cats" aria-label="Emoji categories"></div>'
  +'<svg class="emoji-picker-tail" viewBox="0 0 21 12" width="21" height="12" aria-hidden="true"><path d="M21 0c-2.229.424-4.593 2.034-6.496 3.523L5.4 10.94c-2.026 2.291-5.434.62-5.4-2.648V0h21Z" fill="#252728"/></svg>';
 var searchInput=el.querySelector(".emoji-picker-search input");
 var catsEl=el.querySelector(".emoji-picker-cats");
 var gridEl=el.querySelector(".emoji-picker-grid");
 var searchQ="",openState=false,caret=null,activeSection="smileys",builtFor="";
 function cellHtml(rec){
  var label=(rec.name||rec.unicode).replace(/_/g," ");
  return '<button type="button" role="gridcell" class="emoji-cell" data-unicode="'+DRMUtils.esc(rec.unicode)+'" aria-label="'+DRMUtils.esc(label)+'"><img src="'+DRMUtils.esc(rec.img)+'" alt="'+DRMUtils.esc(rec.char)+'" loading="lazy" draggable="false"></button>';
 }
 function sectionHtml(id,label,recs){
  return '<div class="emoji-section" data-section="'+id+'"><div class="emoji-section-head">'+DRMUtils.esc(label)+'</div><div class="emoji-section-grid">'+recs.map(cellHtml).join("")+'</div></div>';
 }
 function renderCats(){
  catsEl.innerHTML=SECTIONS.map(function(s){
   return '<button type="button" aria-pressed="'+(s.id===activeSection)+'" class="emoji-cat'+(s.id===activeSection?" active":"")+'" data-section="'+s.id+'" data-label="'+DRMUtils.esc(s.label)+'" aria-label="'+DRMUtils.esc(s.label)+'">'+s.icon+'</button>';
  }).join("");
 }
 function renderGrid(){
  if(!loaded){gridEl.innerHTML='<div class="emoji-picker-state">'+(loadFailed?'Emojis could not load. Close and reopen to retry.':'Loading emojis…')+'</div>';builtFor="";if(loadFailed){loadFailed=false;load();}return;}
  if(searchQ){
   var q=searchQ.toLowerCase(),scored=[];
   for(var i=0;i<named.length;i++){
    var r=named[i],hay=(r.name+" "+(r.names||[]).join(" ")).toLowerCase().replace(/_/g," ");
    if(hay.indexOf(q)===-1)continue;
    scored.push({r:r,score:hay.indexOf(q)===0?0:(hay.indexOf(" "+q)!==-1?1:2)});
   }
   scored.sort(function(a,b){return a.score-b.score;});
   var hits=scored.slice(0,300).map(function(x){return x.r;});
   gridEl.innerHTML=hits.length?'<div class="emoji-section-grid">'+hits.map(cellHtml).join("")+'</div>':'<div class="emoji-picker-state">No emoji found for &ldquo;'+DRMUtils.esc(searchQ)+'&rdquo;.</div>';
   gridEl.scrollTop=0;builtFor="search:"+searchQ;return;
  }
  var recent=getRecent();
  var key="all:"+recent.join(",");
  if(builtFor===key)return; /* keep scroll position + DOM between opens */
  var html="";
  if(recent.length){
   var recs=recent.map(function(u){return byUnicode.get(u);}).filter(Boolean);
   if(recs.length)html+=sectionHtml("recent","Recently Used",recs);
  }
  for(var s=0;s<SECTIONS.length;s++){
   var list=[];
   for(var c=0;c<SECTIONS[s].cats.length;c++)list=list.concat(cats.get(SECTIONS[s].cats[c])||[]);
   if(SECTIONS[s].id==="smileys")list=list.filter(function(r){return r.sub!=="heart";});
   if(SECTIONS[s].id==="symbols"){var hearts=(cats.get("Smileys & Emotion")||[]).filter(function(r){return r.sub==="heart";});list=hearts.concat(list);}
   html+=sectionHtml(SECTIONS[s].id,SECTIONS[s].label,list);
  }
  gridEl.innerHTML=html;
  builtFor=key;
 }
 function renderAll(){renderCats();renderGrid();}
 function setActive(id){
  if(activeSection===id)return;activeSection=id;
  catsEl.querySelectorAll(".emoji-cat").forEach(function(b){
   var on=b.dataset.section===id;b.classList.toggle("active",on);b.setAttribute("aria-pressed",on);
  });
 }
 gridEl.addEventListener("scroll",function(){
  if(searchQ)return;
  var top=gridEl.scrollTop+8,current=activeSection;
  gridEl.querySelectorAll(".emoji-section[data-section]").forEach(function(sec){
   if(sec.offsetTop<=top&&sec.dataset.section!=="recent")current=sec.dataset.section;
  });
  setActive(current);
 });
 catsEl.addEventListener("click",function(e){
  var b=e.target.closest("[data-section]");if(!b)return;
  if(searchQ){searchQ="";searchInput.value="";renderGrid();}
  var sec=gridEl.querySelector('.emoji-section[data-section="'+b.dataset.section+'"]');
  if(sec)gridEl.scrollTo({top:sec.offsetTop,behavior:"smooth"});
  setActive(b.dataset.section);
 });
 function fit(){var vv=window.visualViewport;if(!openState||!vv||window.innerWidth>760||vv.height>=window.innerHeight-80){el.style.bottom="";el.style.height="";return;}el.style.bottom=Math.max(8,window.innerHeight-(vv.offsetTop+vv.height)+8)+"px";el.style.height="min(313px,"+Math.max(0,vv.height-16)+"px)";}
 if(window.visualViewport){window.visualViewport.addEventListener("resize",fit);window.visualViewport.addEventListener("scroll",fit);}
 function open(){
  if(openState)return;openState=true;fit();
  caret=(input.selectionStart!=null)?{s:input.selectionStart,e:input.selectionEnd}:null;
  el.hidden=false;
  load().then(renderAll);
  renderAll();
  searchInput.value="";searchQ="";renderGrid();
 }
 function close(){if(!openState)return;openState=false;el.hidden=true;fit();}
 function toggle(){if(openState)close();else open();}
 button.addEventListener("click",function(e){e.stopPropagation();toggle();});
 searchInput.addEventListener("input",function(){
  searchQ=searchInput.value.trim();
  clearTimeout(searchInput._t);
  searchInput._t=setTimeout(renderGrid,80);
 });
 gridEl.addEventListener("click",function(e){
  var b=e.target.closest("[data-unicode]");if(!b)return;
  var rec=byUnicode.get(b.dataset.unicode);if(!rec)return;
  if(caret&&input){try{input.setRangeText(rec.char,caret.s,caret.e,"end");}catch(err){input.value=input.value.slice(0,caret.s)+rec.char+input.value.slice(caret.e);}caret={s:caret.s+rec.char.length,e:caret.s+rec.char.length};input.dispatchEvent(new Event("input",{bubbles:true}));}
  else insertAtCursor(input,rec.char);
  addRecent(rec.unicode);
  builtFor=""; /* Recently Used refreshes next open */
 });
 gridEl.addEventListener("keydown",function(e){
  if(!/Arrow(Left|Right|Up|Down)/.test(e.key))return;
  var cell=e.target.closest(".emoji-cell");if(!cell)return;
  var cells=Array.prototype.slice.call(gridEl.querySelectorAll(".emoji-cell"));
  var idx=cells.indexOf(cell);if(idx<0)return;
  var ni=idx;
  if(e.key==="ArrowRight")ni=idx+1;
  else if(e.key==="ArrowLeft")ni=idx-1;
  else if(e.key==="ArrowDown")ni=idx+8;
  else if(e.key==="ArrowUp")ni=idx-8;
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
