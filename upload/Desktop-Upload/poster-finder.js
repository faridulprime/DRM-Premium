const form=document.getElementById("form"),q=document.getElementById("q"),go=document.getElementById("go"),
statusEl=document.getElementById("status"),grid=document.getElementById("grid");
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
form.addEventListener("submit",async e=>{
  e.preventDefault();
  const query=q.value.trim(); if(query.length<2){statusEl.textContent="Enter a movie name.";return}
  go.disabled=true; statusEl.textContent="Searching IMDb…"; grid.innerHTML="";
  try{
    const r=await fetch("/api/poster-search?q="+encodeURIComponent(query),{credentials:"same-origin"});
    const data=await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(data.error||"Search failed.");
    const results=data.results||[];
    statusEl.textContent=results.length?results.length+" result(s) — choose the correct movie.":"No results found. Check the name and try again.";
    grid.innerHTML=results.map(x=>`
      <article class="card">
        ${x.poster?`<img src="${esc(x.poster)}" alt="${esc(x.title)} poster" loading="lazy">`:`<div class="noimg">No poster</div>`}
        <div class="body">
          <h3>${esc(x.title)}${x.year?" ("+esc(x.year)+")":""}</h3>
          <div class="meta">${esc(x.type)}${x.cast?" · "+esc(x.cast):""}</div>
          ${x.width&&x.height?`<div class="meta dims">${x.width} × ${x.height}</div>`:""}
          ${x.poster?`<div class="actions">
            <button class="copy" type="button" data-url="${esc(x.poster)}">Copy URL</button>
            <a class="open" href="${esc(x.poster)}" target="_blank" rel="noopener">Open</a>
          </div>`:""}
        </div>
      </article>`).join("");
    grid.querySelectorAll(".copy").forEach(btn=>btn.addEventListener("click",async()=>{
      try{await navigator.clipboard.writeText(btn.dataset.url);btn.textContent="Copied ✓"}
      catch{btn.textContent="Copy failed"}
      setTimeout(()=>btn.textContent="Copy URL",1600);
    }));
  }catch(err){statusEl.textContent=err.message||"Search failed."}
  finally{go.disabled=false}
});
