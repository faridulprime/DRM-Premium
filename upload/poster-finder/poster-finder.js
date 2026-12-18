const form=document.getElementById("form"),q=document.getElementById("q"),go=document.getElementById("go"),
statusEl=document.getElementById("status"),grid=document.getElementById("grid");
form.addEventListener("submit",async e=>{
  e.preventDefault();
  const query=q.value.trim(); if(query.length<2){statusEl.textContent="Enter a movie name.";return}
  go.disabled=true; statusEl.textContent="Searching IMDb…"; grid.innerHTML="";
  try{
    const data=await window.DRMPosterSearch.search(query);
    const results=data.results||[];
    statusEl.textContent=results.length?results.length+" result(s) — choose the correct movie.":"No results found. Check the name and try again.";
    grid.innerHTML=results.map(x=>`
      <article class="card">
        ${x.poster?`<img src="${DRMUtils.esc(x.poster)}" alt="${DRMUtils.esc(x.title)} poster" loading="lazy">`:`<div class="noimg">No poster</div>`}
        <div class="body">
          <h3>${DRMUtils.esc(x.title)}${x.year?" ("+DRMUtils.esc(x.year)+")":""}</h3>
          <div class="meta">${DRMUtils.esc(x.type)}${x.cast?" · "+DRMUtils.esc(x.cast):""}</div>
          ${x.width&&x.height?`<div class="meta dims">${x.width} × ${x.height}</div>`:""}
          ${x.poster?`<div class="actions">
            <button class="copy" type="button" data-url="${DRMUtils.esc(x.poster)}">Copy URL</button>
            <a class="open" href="${DRMUtils.esc(x.poster)}" target="_blank" rel="noopener">Open</a>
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
