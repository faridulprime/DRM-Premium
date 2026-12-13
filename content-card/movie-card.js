/* DRM-Premium movie card. Moved from homepage/homepage.js (Cards section).
   Loaded immediately BEFORE homepage.js (see homepage/homepage.html) so
   window.DRMMovieCard exists before homepage.js init/render runs; the
   template fragment (movie-card.html, injected by middleware as
   <!--DRM-MOVIE-CARD-->) is read lazily on first render, by which time
   the DOM is parsed.
   Dependencies from homepage.js (classic scripts, shared global scope,
   resolved at call time): esc(), thumb(). Also reads
   window.DRMSiteUIPreferences and window.__currentUser.
   Interface used by homepage.js: window.DRMMovieCard with
   html(video) -> card HTML string, fit(img), fitAll(root?). */
(function(){
let templateHTML=null;
function fillTemplate(values){
 if(templateHTML===null){
  const tpl=document.getElementById("drmMovieCardTemplate");
  templateHTML=tpl?tpl.innerHTML.trim():"";
 }
 return templateHTML.replace(/\{\{(\w+)\}\}/g,(m,key)=>key in values?values[key]:m);
}
function videoCardHTML(v){
 const prefs=window.DRMSiteUIPreferences||{},info=prefs.cardInformation||"full";
 const tags=[];
 if(v.quality&&prefs.showQualityBadges!==false&&info!=="title-only")tags.push(`<span class="card-tag tag-quality">${esc(v.quality)}</span>`);
 if(v.rating&&prefs.showRatingBadge!==false&&info!=="title-only")tags.push(`<span class="card-tag tag-rating">★ ${esc(String(v.rating))}</span>`);
 const subs=[];
 if(info==="full"&&v.language)subs.push(esc(v.language));
 if(info==="full"&&v.subtitles)subs.push(esc(v.subtitles));
 if(subs.length)tags.push(`<span class="card-tag tag-lang">${subs.join(" · ")}</span>`);
 if(info==="full"&&(v.type||v.category))tags.push(`<span class="card-tag tag-type">${esc(v.type||v.category)}</span>`);
 const year=prefs.showReleaseYear!==false&&info!=="title-only"&&v.release_date?" ("+esc(String(v.release_date).slice(0,4))+")":"";
 const description=info==="full"?`<p>${esc(v.description||"ভিডিও দেখুন")}</p>`:"";
 const leadActor=v.actor_name||(v.cast?String(v.cast).split(",")[0].trim():"")||(()=>{const m=(v.description||"").match(/Cast:\s*([^|]+)/);return m?m[1].trim():"";})();
 const leadPhoto=v.actor_photo||"";
 const castRow=leadActor?`<button type="button" class="card-cast" data-cast-id="${esc(v.id)}" aria-label="View cast of ${esc(v.title)}">${leadPhoto?`<img src="${esc(leadPhoto)}" alt="">`:`<span class="card-cast-init">${esc(leadActor.split(" ").map(w=>w[0]||"").join("").slice(0,2).toUpperCase())}</span>`}<span class="card-cast-name">${esc(leadActor)}</span></button>`:"";
 const isPending=v.approval_status==="pending";
 const canApprove=isPending&&window.__currentUser&&["owner","moderator"].includes(window.__currentUser.role);
 const pendingLine=isPending?`<p class="pending-note">Pending. Contact Moderator</p>`+(canApprove?`<button type="button" class="pending-approve" data-approve-id="${esc(v.id)}">Approve</button>`:""):"";
 return fillTemplate({pendingClass:isPending?" pending-card":"",id:esc(v.id),thumb:esc(thumb(v)),tags:tags.join(""),title:esc(v.title),year,description,castRow,pendingLine});
}
/* Cards follow their poster's own aspect ratio: portrait posters make tall narrow cards, landscape posters make wide flat cards. --card-ar is set from the image's real dimensions once it loads (16/9 is the fallback before load); the CSS max-height caps the card so it never grows past the main size. */
function fitCardMedia(img){
 if(!img||!img.naturalWidth||!img.naturalHeight)return;
 const box=img.closest(".card-media,.rel-thumb");
 if(!box)return;
 const ar=img.naturalWidth/img.naturalHeight;
 if(!Number.isFinite(ar)||ar<=0)return;
 box.style.setProperty("--card-ar",ar.toFixed(3));
}
function fitAllCardMedia(root){
 (root||document).querySelectorAll(".card-media img,.rel-thumb img").forEach(img=>{if(img.complete)fitCardMedia(img);});
}
document.addEventListener("load",e=>{if(e.target&&e.target.tagName==="IMG")fitCardMedia(e.target);},true);

window.DRMMovieCard={html:videoCardHTML,fit:fitCardMedia,fitAll:fitAllCardMedia};
})();
