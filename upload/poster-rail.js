/* Alternative posters rail. Loaded after languages.js. */
"use strict";
/* alt posters: the rail order is fixed per title; only the amber selector moves */
let railUrls=[],altSeq=0;
function renderAltRail(){
  const rail=$("altRail");
  if(!railUrls.length){rail.innerHTML='<p class="alt-empty">No other posters found yet.</p>';return;}
  rail.innerHTML=railUrls.map((u,i)=>'<button type="button" class="altthumb'+(u===state.poster?" sel":"")+'" data-i="'+i+'" title="'+(u===state.poster?"Current poster":"Use this poster")+'"><img src="'+esc(u)+'" alt="" loading="lazy" onerror="this.parentElement.style.display=\'none\'"></button>').join("");
  rail.querySelectorAll(".altthumb").forEach(b=>b.addEventListener("click",()=>{
    const u=railUrls[+b.dataset.i];if(!u)return;
    state.poster=u;state.posterBadge=false;state.altSel=+b.dataset.i;
    LINK_FIELDS.forEach(([label,id])=>renderLinkBadges(id,label));
renderAltRail();render();toast("Poster changed — light the blue badge on the card to confirm it.");
  }));
}
async function fetchAlts(){
  const rail=$("altRail"),name=baseName(),year=yearOf();
  if(!name){railUrls=[];state.postersArrived=false;state.postersPending=false;renderAltRail();return;}
  rail.innerHTML='<p class="alt-empty">Finding posters…</p>';
  const seq=++altSeq;
  try{
    const [d,ps]=await Promise.all([
      fetch("/api/alt-posters?q="+encodeURIComponent(name+(year?" ("+year+")":"")),{credentials:"same-origin"}).then(r=>r.json()).catch(()=>null),
      fetch("/api/poster-search?q="+encodeURIComponent(name),{credentials:"same-origin"}).then(r=>r.json()).catch(()=>null)
    ]);
    if(seq!==altSeq)return;
    if(!d)throw new Error("alt-posters failed");
    if(d.needsKey){rail.innerHTML='<p class="alt-empty">More posters need a TMDB key. Add it once in the site settings and this rail fills for every title.</p>';state.postersPending=false;updateTitleWarn();return;}
    railUrls=[];
    if(state.poster)railUrls.push(state.poster);
    (d.posters||[]).forEach(p=>{if(p.url&&!railUrls.includes(p.url))railUrls.push(p.url);});
    const norm=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    const imdb=(ps&&ps.results||[]).find(m=>m.poster&&norm(m.title)===norm(name)&&(!year||String(m.year)===String(year)));
    if(imdb&&!railUrls.includes(imdb.poster))railUrls.push(imdb.poster);
    state.postersArrived=railUrls.length>0;state.postersPending=false;
    renderAltRail();updateTitleWarn();
  }catch(e){if(seq!==altSeq)return;rail.innerHTML='<p class="alt-empty">Could not load other posters.</p>';state.postersPending=false;updateTitleWarn();}
}

