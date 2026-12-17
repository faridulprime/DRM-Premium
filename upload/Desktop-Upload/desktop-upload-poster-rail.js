/* Alternative posters rail. Loaded after desktop-upload-languages.js. */
"use strict";
/* alt posters: the rail order is fixed per title; only the amber selector moves */
let railUrls=[],altSeq=0;
function renderAltRail(){
  const rail=$("altRail");
  if(!railUrls.length){rail.innerHTML='<p class="alt-empty">No other posters found yet.</p>';return;}
  rail.innerHTML=railUrls.map((u,i)=>'<button type="button" class="altthumb'+(u===state.poster?" sel":"")+'" data-i="'+i+'" aria-pressed="'+(u===state.poster)+'" aria-label="'+(u===state.poster?"Current poster ":"Use poster ")+(i+1)+'" title="'+(u===state.poster?"Current poster":"Use this poster")+'"><img src="'+esc(u)+'" alt="" loading="lazy" onerror="this.parentElement.style.display=\'none\'"><span class="altlbl" data-view="mobile">Poster '+(i+1)+"</span></button>").join("");
  rail.querySelectorAll(".altthumb").forEach(b=>b.addEventListener("click",()=>{
    const u=railUrls[+b.dataset.i];if(!u)return;
    state.poster=u;state.posterBadge=false;state.altSel=+b.dataset.i;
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


/* Mobile Poster Finder panel (design 02): same /api/poster-search as
   /drmfinder, copy/open wired. Desktop keeps the standalone page. */
(function(){
  var form=document.getElementById("finderForm");if(!form)return;
  var q=document.getElementById("finderQ"),go=document.getElementById("finderGo"),
      st=document.getElementById("finderStatus"),grid=document.getElementById("finderGrid");
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  form.addEventListener("submit",async function(e){
    e.preventDefault();
    var query=q.value.trim();if(query.length<2){st.textContent="Enter a movie name.";return}
    go.disabled=true;st.textContent="Searching IMDb…";grid.innerHTML="";
    try{
      var r=await fetch("/api/poster-search?q="+encodeURIComponent(query),{credentials:"same-origin"});
      var data=await r.json().catch(function(){return{}});
      if(!r.ok)throw new Error(data.error||"Search failed.");
      var results=data.results||[];
      st.textContent=results.length?results.length+" result(s) — choose the correct movie.":"No results found. Check the name and try again.";
      grid.innerHTML=results.map(function(x){
        return '<article class="finder-card">'+
        (x.poster?'<img src="'+esc(x.poster)+'" alt="'+esc(x.title)+' poster" loading="lazy">':'<div class="noimg">No poster</div>')+
        '<div class="fbody"><h4>'+esc(x.title)+(x.year?" ("+esc(x.year)+")":"")+'</h4>'+
        '<div class="fmeta">'+esc(x.type)+(x.cast?" · "+esc(x.cast):"")+'</div>'+
        (x.width&&x.height?'<div class="fmeta">'+x.width+" × "+x.height+"</div>":"")+
        (x.poster?'<div class="factions"><button type="button" class="finder-copy" data-url="'+esc(x.poster)+'">Copy poster</button><a href="'+esc(x.poster)+'" target="_blank" rel="noopener">Open</a></div>':"")+
        "</div></article>"}).join("");
      grid.querySelectorAll(".finder-copy").forEach(function(btn){btn.addEventListener("click",async function(){
        try{await navigator.clipboard.writeText(btn.dataset.url);btn.textContent="Copied ✓"}
        catch(err){btn.textContent="Copy failed"}
        setTimeout(function(){btn.textContent="Copy poster"},1600);
      })});
    }catch(err){st.textContent=err.message||"Search failed."}
    finally{go.disabled=false}
  });
})();
