/* Title suggestions/check + link auto-detect (languages, formats, quality, title-from-link). Loaded after desktop-upload.js. */
"use strict";
/* title suggestions */
const titleSug=$("titleSug"),titleInput=$("titleInput");
let sugItems=[],sugIdx=-1,apiTimer=null,apiSeq=0;
function thumbHTML(m){
  if(m.poster)return '<img src="'+DRMUtils.esc(m.poster)+'" alt="">';
  return '<span class="thumbph" style="background:'+hueFor(m.title)+'">'+DRMUtils.esc((m.title[0]||"?").toUpperCase())+"</span>";
}
function renderSug(items){
  sugItems=items;sugIdx=-1;
  state.postersArrived=items.some(m=>m.poster);
  if(!items.length){titleSug.classList.remove("open");titleSug.innerHTML="";return;}
  titleSug.innerHTML=items.slice(0,7).map((m,i)=>'<button type="button" data-i="'+i+'">'+thumbHTML(m)+'<span><span class="t">'+DRMUtils.esc(m.title)+" ("+m.year+')</span><span class="m" style="display:block">'+DRMUtils.esc(m.flag||"")+" "+DRMUtils.esc(m.country||"")+" · "+DRMUtils.esc(m.genre||"")+'</span></span><span class="r">★ '+(m.rating||"—")+"</span></button>").join("");
  titleSug.classList.add("open");
  titleSug.querySelectorAll("button").forEach(b=>b.addEventListener("mousedown",e=>{e.preventDefault();pickSug(+b.dataset.i);}));
}
function pickSug(i){const m=sugItems[i];if(!m)return;titleSug.classList.remove("open");applyMovie(m,m.poster||"",true);}
function localMatches(q){
  q=q.toLowerCase();
  return Object.values(MOVIES).filter(m=>m.title.toLowerCase().includes(q)).map(m=>({title:m.title,year:m.year,country:m.country,flag:m.flag,genre:m.genre,rating:m.rating,date:m.date,dateLong:m.dateLong,dur:m.dur,actor:m.actor,quality:m.quality,poster:m.poster}));
}
async function fetchApi(q,seq){
  try{
    const r=await fetch("/api/poster-search?q="+encodeURIComponent(q),{credentials:"same-origin"});
    if(!r.ok)return;const d=await r.json();if(seq!==apiSeq)return;
    const list=(d.results||d.posters||d||[]);
    if(!Array.isArray(list)||!list.length)return;
    const items=list.slice(0,7).map(x=>{const t=(x.title||x.name||"");const y=x.year||(x.releaseDate?String(x.releaseDate).slice(0,4):"");return {title:t,year:y||"",country:x.country||"",flag:"",genre:x.genre||"",rating:x.rating||"",date:"",dateLong:"",dur:x.runtime||"",actor:x.cast?String(x.cast).split(",")[0]:"",quality:"WEB-DL",poster:x.poster||x.image||x.url||""};}).filter(x=>x.title);
    if(items.length){const merged=items.map(it=>{const local=Object.values(MOVIES).find(m=>m.title.toLowerCase()===it.title.toLowerCase());return local?Object.assign({},local,{poster:it.poster||local.poster,year:it.year||local.year}):it;});renderSug(merged);}
  }catch(e){/* fallback already shown */}
}
function updateTitleWarn(){const w=$("titleWarn");if(!w)return;w.classList.toggle("show",!!baseName()&&!!yearOf()&&!state.titleBadge&&!(state.titleVerified&&state.postersArrived)&&!state.postersPending);}
let titleCheckTimer=null,titleCheckSeq=0;
function scheduleTitleCheck(){clearTimeout(titleCheckTimer);titleCheckTimer=setTimeout(checkTitleKnown,900);}
async function checkTitleKnown(){
  const name=baseName();
  if(!name||state.titleVerified||state.titleBadge){updateTitleWarn();return;}
  if(!yearOf())return;
  const seq=++titleCheckSeq;
  const norm=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  let ok=false;
  try{
    const d=await fetch("/api/movie-details?q="+encodeURIComponent(name+(yearOf()?" ("+yearOf()+")":"")),{credentials:"same-origin"}).then(r=>r.json()).catch(()=>null);
    if(seq!==titleCheckSeq)return;
    if(d&&d.found&&(norm(d.title)===norm(name)||lev(norm(d.title),norm(name))<=2))ok=true;
  }catch{}
  if(!ok){
    try{
      const ps=await fetch("/api/poster-search?q="+encodeURIComponent(name),{credentials:"same-origin"}).then(r=>r.json()).catch(()=>null);
      if(seq!==titleCheckSeq)return;
      const list=ps?(ps.results||ps.posters||[]):[];
      if(list.some(x=>norm(x.title)===norm(name)))ok=true;
    }catch{}
  }
  if(seq!==titleCheckSeq)return;
  state.titleVerified=ok;
  updateTitleWarn();
}
function onTitleInput(){
  const q=titleInput.value.trim();
  const picked=state.movie.title?state.movie.title+" ("+state.movie.year+")":"";
  if(q!==picked)state.titleVerified=false;
  if(q.length<2){titleSug.classList.remove("open");render();return;}
  scheduleTitleCheck();
  const bare=q.replace(/\s*\(\d{4}\)\s*$/,"");
  renderSug(localMatches(bare));
  clearTimeout(apiTimer);
  apiTimer=setTimeout(()=>{apiSeq++;fetchApi(bare,apiSeq);},250);
  render();
}
titleInput.addEventListener("input",onTitleInput);
titleInput.addEventListener("focus",()=>{if(titleInput.value.trim().length>=2)onTitleInput();});
titleInput.addEventListener("keydown",e=>{
  if(!titleSug.classList.contains("open"))return;
  const btns=titleSug.querySelectorAll("button");
  if(e.key==="ArrowDown"){e.preventDefault();sugIdx=Math.min(sugIdx+1,btns.length-1);}
  else if(e.key==="ArrowUp"){e.preventDefault();sugIdx=Math.max(sugIdx-1,0);}
  else if(e.key==="Enter"&&sugIdx>=0){e.preventDefault();pickSug(sugIdx);return;}
  else if(e.key==="Escape"){titleSug.classList.remove("open");return;}
  else return;
  btns.forEach((b,i)=>b.classList.toggle("active",i===sugIdx));
});
titleInput.addEventListener("blur",()=>{setTimeout(()=>titleSug.classList.remove("open"),160);checkTitleKnown();});
document.querySelectorAll("[data-try]").forEach(b=>b.addEventListener("click",()=>{titleInput.value=b.dataset.try;titleInput.focus();onTitleInput();}));


/* auto-detect languages + audio type + quality from a pasted link's own text */
const LINK_LANGS=[["Hindi",/\bhindi\b|\bhin\b/],["Telugu",/\btelugu\b|\btel\b/],["Tamil",/\btamil\b|\btam\b/],["Malayalam",/\bmalayalam\b|\bmal\b/],["Kannada",/\bkannada\b|\bkan\b/],["Bengali",/\bbengali\b|\bben\b|\bbangla\b/],["English",/\benglish\b|\beng\b/],["Urdu",/\burdu\b/],["Punjabi",/\bpunjabi\b|\bpun\b/],["Marathi",/\bmarathi\b|\bmar\b/],["Korean",/\bkorean\b|\bkor\b/]];
const LINK_FMTS=[["DD5.1",/\bddp? ?5 1\b|\bdolby digital plus 5 1\b/],["DD2.0",/\bddp? ?2 0\b/],["DS4K",/\bds4k\b/],["AAC 2.0",/\baac ?2 0\b|\baac\b/],["ORG",/\borg\b/]];
const LINK_QUALITY=[["4K WEB-DL",/4k web dl/],["WEB-DL",/\bweb dl\b/],["WEBRip",/\bwebrip\b|\bweb rip\b/],["HDRip",/\bhdrip\b|\bhd rip\b/],["BluRay",/\bbluray\b|\bblu ray\b/],["HDTC",/\bhdtc\b/],["HDCAM",/\bhdcam\b/],["Hall Print",/\bhall print\b/],["IMAX",/\bimax\b/],["HDTV",/\bhdtv\b/],["DVDRip",/\bdvdrip\b|\bdvd rip\b/],["CAMRip",/\bcamrip\b|\bcam rip\b/]];
let manualQuality=false;
/* meaningful text of a link: the real filename (response-content-disposition) + path.
   Presigned file URLs carry the title inside the disposition filename while the
   path is just stream.mp4 and the query is signing metadata — never parse those. */
function linkTextForParsing(raw){
  let text=String(raw||"");
  try{
    const u=new URL(text);
    let disp="";
    u.searchParams.forEach((v,k)=>{const lk=k.toLowerCase();if(!disp&&(lk==="response-content-disposition"||lk==="filename"))disp=v;});
    let fn="";
    if(disp){
      const m=disp.match(/filename\*\s*=\s*[^']*''([^;]+)|filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;]+)/i);
      if(m)fn=(m[1]||m[2]||m[3]||"").trim();
      try{fn=decodeURIComponent(fn);}catch{}
    }
    return (fn?fn+" ":"")+u.pathname;
  }catch{return text;}
}
/* title from a pasted link: slug -> candidate -> TMDB canonical spelling */
const TITLE_JUNK=new Set(["download","watch","free","online","full","movie","movies","film","torrent","torrents","hd","hdrip","webdl","webrip","bluray","hdtc","hdcam","hallprint","imax","hdtv","dvdrip","camrip","hevc","x264","x265","aac","org","ddp","dolby","dual","multi","audio","esub","esubs","sub","subs","dubbed","dub","prime","video","amazon","netflix","hotstar","uncut","proper","repack","extended","hindi","telugu","tamil","malayalam","kannada","bengali","english","urdu","punjabi","marathi","korean","hin","tel","tam","mal","kan","ben","eng","pun","mar","kor","480p","720p","1080p","2160p","2k","4k","10bit","8bit"]);
const TITLE_LEAD_JUNK=new Set(["download","watch","free","online","full","movie","movies","torrent","torrents","com","www"]);
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m)return n;if(!n)return m;let prev=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){let cur=[i];for(let j=1;j<=n;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));}prev=cur;}return prev[n];}
function deriveTitleFromLink(raw){
  let text=linkTextForParsing(raw);
  try{text=decodeURIComponent(text);}catch{}
  const words=text.toLowerCase().replace(/[^a-z0-9]+/g," ").trim().split(/\s+/).filter(Boolean);
  if(!words.length)return null;
  let yearIdx=-1;
  words.forEach((w,i)=>{if(/^(19|20)\d{2}$/.test(w))yearIdx=i;});
  let titleWords;
  if(yearIdx>0)titleWords=words.slice(0,yearIdx);
  else{const cut=words.findIndex(w=>TITLE_JUNK.has(w));titleWords=cut>0?words.slice(0,cut):(cut===0?[]:words.slice(0,4));if(!titleWords.length)return null;}
  while(titleWords.length&&TITLE_LEAD_JUNK.has(titleWords[0]))titleWords.shift();
  while(titleWords.length&&/^\d+$/.test(titleWords[0]))titleWords.shift();
  while(titleWords.length&&TITLE_JUNK.has(titleWords[titleWords.length-1]))titleWords.pop();
  if(!titleWords.length)return null;
  return {title:titleWords.map(w=>w[0].toUpperCase()+w.slice(1)).join(" "),year:yearIdx>=0?words[yearIdx]:""};
}
let derivingTitle=false;
async function maybeFillTitleFromLink(raw,srcLabel){
  if(derivingTitle||titleInput.value.trim())return;
  const cand=deriveTitleFromLink(raw);
  if(!cand)return;
  derivingTitle=true;
  try{
    const norm=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    const ws=cand.title.split(" ");
    const tries=[cand.title];
    if(ws.length>2)tries.push(ws.slice(-2).join(" "));
    if(ws.length>1)tries.push(ws.slice(-1).join(" "));
    let canon=null;
    for(const q of tries){
      const d=await fetch("/api/movie-details?q="+encodeURIComponent(q+(cand.year?" ("+cand.year+")":"")),{credentials:"same-origin"}).then(r=>r.json()).catch(()=>null);
      if(d&&d.found){const nt=norm(d.title),nq=norm(q);if(nt===nq||lev(nt,nq)<=2||nt.includes(nq)||nq.includes(nt)){canon={title:d.title,year:d.year||cand.year,poster:d.poster||""};break;}}
    }
    const finalTitle=canon?canon.title:cand.title;
    const finalYear=canon?canon.year:cand.year;
    let poster=canon?canon.poster:"",posterMatched=false;
    if(!poster){
      try{
        const ps=await fetch("/api/poster-search?q="+encodeURIComponent(finalTitle),{credentials:"same-origin"}).then(r=>r.json()).catch(()=>null);
        const list=ps?(ps.results||ps.posters||[]):[];
        const m=list.find(x=>norm(x.title)===norm(finalTitle))||(list.length===1?list[0]:null);
        if(m){poster=m.poster||m.image||m.url||"";posterMatched=true;}
      }catch{}
    }
    applyMovie({title:finalTitle,year:finalYear||"",country:"",flag:"",genre:"",rating:"",date:"",dateLong:"",dur:"",actor:"",quality:"WEB-DL",poster},poster,!!canon||posterMatched);
    const fixed=norm(finalTitle)!==norm(cand.title);
    toast((fixed?"Title fixed from your ":"Title from your ")+(srcLabel?srcLabel+" link: ": "link: ")+finalTitle+(finalYear?" ("+finalYear+")":""));
  }finally{derivingTitle=false;}
}
function detectLinkInfo(raw){
  let text=linkTextForParsing(raw);
  try{text=decodeURIComponent(text);}catch{}
  const t=" "+text.toLowerCase().replace(/[^a-z0-9]+/g," ")+" ";
  const hits=[];
  LINK_LANGS.forEach(([name,re])=>{const g=new RegExp(re.source,"g");let m;while((m=g.exec(t)))hits.push({i:m.index,k:"lang",v:name});});
  LINK_FMTS.forEach(([name,re])=>{const g=new RegExp(re.source,"g");let m;while((m=g.exec(t)))hits.push({i:m.index,k:"fmt",v:name});});
  hits.sort((a,b)=>a.i-b.i);
  const langs=[],fmts={},explicitFmts=[];let since=[],pending=null;
  hits.forEach(h=>{
    if(h.k==="lang"){if(!langs.includes(h.v))langs.push(h.v);if(!since.includes(h.v))since.push(h.v);if(pending)fmts[h.v]=pending;}
    else{if(!explicitFmts.includes(h.v))explicitFmts.push(h.v);if(since.length){since.forEach(l=>{fmts[l]=h.v;});since=[];pending=null;}else pending=h.v;}
  });
  langs.forEach(l=>{if(!fmts[l])fmts[l]="ORG";});
  let quality="";
  for(const [q,re] of LINK_QUALITY){if(re.test(t)){quality=q;break;}}
  return {langs,fmts,explicitFmts,quality};
}
function parseLinkText(raw,srcLabel){
  const info=detectLinkInfo(raw);
  const off=state.manualLangOff||{};
  const langLocked=!!(state.langSource&&state.langSource!==srcLabel);
  const qLocked=!!(state.qualitySource&&state.qualitySource!==srcLabel);
  const langs=info.langs.filter(l=>!off[l]);
  const addedLangs=[],fmtNotes=[];
  const setFmt=(l,f)=>{if((state.manualFmt||{})[l])return;if(state.fmts[l]!==f){state.fmts[l]=f;const note=l+" "+f;if(!fmtNotes.includes(note))fmtNotes.push(note);}};
  let changed=false;
  if(!langLocked){
    langs.forEach(l=>{if(!state.langs.includes(l)){state.langs.push(l);addedLangs.push(l);changed=true;}if(!state.fmts[l])state.fmts[l]="ORG";});
    langs.forEach(l=>setFmt(l,info.fmts[l]));
    if(langs.length)state.langSource=srcLabel;
  }else{
    const extra=langs.filter(l=>!state.langs.includes(l));
    if(extra.length)toast("Languages already set from "+state.langSource+" link — "+(srcLabel||"this")+" link's "+extra.join(", ")+" ignored. Clear the "+state.langSource+" link to re-detect from another.","warning");
  }
  let qNote="";
  if(!manualQuality&&!qLocked&&info.quality){if(qualityDropdown.value!==info.quality){qualityDropdown.value=info.quality;qNote=info.quality;}state.qualitySource=srcLabel;}
  if(changed||langs.length||qNote){renderLangs();$("langPanel").classList.add("open");}
  const parts=[];
  if(addedLangs.length)parts.push(addedLangs.join(", "));
  if(fmtNotes.length)parts.push(fmtNotes.join(", "));
  if(qNote)parts.push(qNote);
  if(parts.length)toast("Detected from "+(srcLabel?srcLabel+" link":"your link")+": "+parts.join(" · ")+". Tap a chip to remove any.");
}
function renderLinkBadges(id,label){
  const box=$("badges-"+id);if(!box)return;
  const info=detectLinkInfo($(id).value);
  const locked=!!(state.langSource&&state.langSource!==label);
  const ignored=locked&&info.langs.some(l=>!state.langs.includes(l));
  box.innerHTML=info.langs.map(l=>'<span class="lbadge lang">'+DRMUtils.esc(l)+'</span>').join("")+info.explicitFmts.map(f=>'<span class="lbadge fmt">'+DRMUtils.esc(f)+'</span>').join("")+(info.quality?'<span class="lbadge qual">'+DRMUtils.esc(info.quality)+'</span>':"")+(ignored?'<span class="lbadge dim">ignored</span>':"");
  box.classList.toggle("show",!!(info.langs.length||info.explicitFmts.length||info.quality||ignored));
}
