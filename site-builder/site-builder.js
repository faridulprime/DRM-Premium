/* Website Builder (moved 2026-12-25 from homepage/homepage.js).
   Classic script, shared global scope: loads AFTER homepage.js
   (uses its $/init) and calls initSiteBuilder();init(); at the end,
   exactly where those calls sat before the split. */
/* Builder document JSON remains draft-only; legacy visual style overrides are saved separately to public settings. */
let sbDoc=null,sbRevision=0,sbSelected=null,sbPageIndex=0,sbUndoStack=[],sbRedoStack=[],sbPreviewMode=false,sbDirty=false;
let sbLiveSelected=null,sbLiveHover=null,sbLiveFrame=null,sbLiveInitial=null;
let sbLiveDraftDirty=false;
const SB_TYPES=["section","container","grid","column","text","heading","image","button","link","icon","card","list","divider","spacer","video","form","input","textarea","select","checkbox","navbar","footer","hero"];
const SB_LABELS={section:"Section",container:"Container",grid:"Grid",column:"Column",text:"Text",heading:"Heading",image:"Image",button:"Button",link:"Link",icon:"Icon",card:"Card",list:"List",divider:"Divider",spacer:"Spacer",video:"Video",form:"Form",input:"Input",textarea:"Textarea",select:"Select",checkbox:"Checkbox",navbar:"Navigation",footer:"Footer",hero:"Hero"};
function sbId(){return "n-"+crypto.randomUUID().replace(/-/g,"").slice(0,12);}
function sbPage(){if(!sbDoc?.pages?.length)return null;sbPageIndex=Math.max(0,Math.min(sbPageIndex,sbDoc.pages.length-1));return sbDoc.pages[sbPageIndex];}
function sbNodeList(nodes=sbPage()?.nodes){const out=[];for(const n of nodes||[]){out.push(n);if(Array.isArray(n.children))out.push(...sbNodeList(n.children));}return out;}
function sbFind(id,nodes=sbPage()?.nodes,parent=null){for(let i=0;i<(nodes||[]).length;i++){const n=nodes[i];if(n.id===id)return {node:n,nodes,index:i,parent};const found=sbFind(id,n.children||[],n);if(found)return found;}return null;}
function sbSnapshot(){return JSON.stringify(sbDoc);}
function sbMarkChange(){sbUndoStack.push(sbSnapshot());if(sbUndoStack.length>60)sbUndoStack.shift();sbRedoStack=[];sbDirty=true;$("#sbSaveState").textContent="Unsaved draft changes";sbRender();}
function sbNewNode(type){const props={};if(["text","heading","button","link","hero","navbar","footer","card"].includes(type))props.text=type==="heading"?"New heading":type==="button"?"Button label":"New "+(SB_LABELS[type]||type);if(type==="heading")props.level=2;if(type==="section"||type==="hero")props.background="#f1f4f7";if(type==="image")props.src="";return {id:sbId(),type,props,children:["section","container","grid","column","card","hero","navbar","footer"].includes(type)?[]:undefined};}
function sbSafeText(v){return String(v??"").slice(0,2000);}
function sbSelectLiveElement(el){
 if(!el||!el.isConnected)return;
 if(sbLiveSelected&&sbLiveSelected!==el){sbCaptureLiveDraft();sbLiveSelected.style.outline=sbLiveSelected.dataset.sbOriginalOutline||"";}
 sbLiveSelected=el;if(!el.dataset.sbOriginalOutline)el.dataset.sbOriginalOutline=el.style.outline||"";
 el.style.setProperty("outline","2px solid #e11d48");el.style.setProperty("outline-offset","2px");
 const cs=el.ownerDocument.defaultView.getComputedStyle(el),host=$("#sbInspectorBody");
 host.innerHTML='<p>Selected website element: <strong>'+DRMUtils.esc(el.tagName.toLowerCase()+(el.id?"#"+el.id:""))+'</strong></p>'+(el.children.length===0?sbField("Text / label","liveText",(el.innerText||el.textContent||"").trim().slice(0,2000)):'<p class="sb-muted">Text editing is disabled for this container to preserve its child elements. Select a text element inside it.</p>')+sbField("Font size (px)","liveFontSize",parseFloat(cs.fontSize)||16,"number")+sbField("Text color","liveColor",rgbToHex(cs.color),"color")+sbField("Background","liveBackground",rgbToHex(cs.backgroundColor),"color")+'<div class="sb-inspector-actions"><button id="sbApplyLive" type="button">Apply preview</button><button id="sbSaveLive" type="button">Save website style</button></div><p class="sb-muted">Website navigation and actions are disabled in Builder mode.</p>';
 sbLiveInitial={fontSize:String(parseFloat(cs.fontSize)||16),color:rgbToHex(cs.color),background:rgbToHex(cs.backgroundColor),transparent:/rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)/.test(cs.backgroundColor)};
 $("#sbSelectedType").textContent="Website · "+el.tagName.toLowerCase();
 const applyButton=host.querySelector("#sbApplyLive"),saveButton=host.querySelector("#sbSaveLive");
 if(applyButton)applyButton.onclick=()=>sbApplyLiveChanges(false);
 if(saveButton)saveButton.onclick=()=>sbApplyLiveChanges(true);
}
function visualSelector(el){if(!el||el===document.body)return "body";if(el.id)return "#"+CSS.escape(el.id);const parts=[];let node=el;while(node&&node!==document.body&&parts.length<4){let part=node.tagName.toLowerCase();const cls=[...node.classList].filter(c=>!/^(is-|has-|open|active|visible)/.test(c)).slice(0,2);if(cls.length)part+="."+cls.map(c=>CSS.escape(c)).join(".");const parent=node.parentElement;if(parent){const sib=[...parent.children].filter(x=>x.tagName===node.tagName);if(sib.length>1)part+=":nth-of-type("+(sib.indexOf(node)+1)+")";}parts.unshift(part);node=parent;}return parts.join(" > ");}
function rgbToHex(value){const m=String(value).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);return m?"#"+[m[1],m[2],m[3]].map(v=>Number(v).toString(16).padStart(2,"0")).join(""):"#ffffff";}
function sbAttachLivePreview(frame){
 const wrap=frame.parentElement;
 if(!wrap||!wrap.classList.contains("sb-live-preview-wrap")){$("#sbMessage").textContent="Builder preview overlay could not initialize.";return;}
 let overlay=wrap.querySelector(".sb-live-edit-overlay");
 if(!overlay){overlay=document.createElement("div");overlay.className="sb-live-edit-overlay";overlay.setAttribute("aria-label","Website element selection layer");wrap.appendChild(overlay);}
 sbLiveFrame=frame;frame.style.pointerEvents="none";
 const getElement=e=>{
  let doc;try{doc=frame.contentDocument;if(!doc||!doc.body)return null;}catch{return null;}
  const r=frame.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  if(x<0||y<0||x>r.width||y>r.height)return null;
  return doc.elementFromPoint(x,y)?.closest("body *")||null;
 };
 overlay.addEventListener("click",e=>{
  e.preventDefault();e.stopPropagation();
  const el=getElement(e);if(el)sbSelectLiveElement(el);
 },true);
 overlay.addEventListener("pointermove",e=>{
  const el=getElement(e);if(!el||el===sbLiveSelected)return;
  if(sbLiveHover&&sbLiveHover!==sbLiveSelected)sbLiveHover.style.outline=sbLiveHover.dataset.sbHoverOutline||"";
  sbLiveHover=el;if(!el.dataset.sbHoverOutline)el.dataset.sbHoverOutline=el.style.outline||"";
  el.style.setProperty("outline","1px dashed #e11d48");
 },true);
 overlay.addEventListener("pointerleave",()=>{
  if(sbLiveHover&&sbLiveHover!==sbLiveSelected)sbLiveHover.style.outline=sbLiveHover.dataset.sbHoverOutline||"";
  sbLiveHover=null;
 });
 overlay.addEventListener("wheel",e=>{
  let doc;try{doc=frame.contentDocument;}catch{return;}
  if(!doc)return;e.preventDefault();
  const scroller=doc.scrollingElement||doc.documentElement;
  scroller.scrollTop+=e.deltaY;scroller.scrollLeft+=e.deltaX;
 },{passive:false});
 const initializePreview=()=>{
  try{const doc=frame.contentDocument;if(!doc?.body)throw new Error("iframe document unavailable");sbApplySavedLiveDraft(doc);$("#sbMessage").textContent="Editing mode active · click any website element to select it.";}catch(err){$("#sbMessage").textContent="Preview access error: "+(err?.message||String(err));}
 };
 frame.addEventListener("load",initializePreview);
 initializePreview();
}
function sbApplySavedLiveDraft(doc){
 const edits=sbDoc?.visualEdits;if(!edits||typeof edits!=="object")return;
 for(const [selector,item] of Object.entries(edits)){let el;try{el=doc.querySelector(selector)}catch{}if(!el||!item||typeof item!=="object")continue;
  if(typeof item.text==="string"&&item.replaceText===true&&el.children.length===0)el.textContent=item.text;
  if(Number.isFinite(item.fontSize)&&item.fontSize>=8&&item.fontSize<=96)el.style.fontSize=item.fontSize+"px";
  if(/^#[0-9a-f]{6}$/i.test(item.color||""))el.style.color=item.color;
  if(/^#[0-9a-f]{6}$/i.test(item.background||""))el.style.backgroundColor=item.background;
 }
}
function sbCaptureLiveDraft(){
 const el=sbLiveSelected,host=$("#sbInspectorBody");if(!el||!sbDoc)return false;
 const get=k=>host.querySelector('[data-sb-prop="'+k+'"]')?.value;
 const text=get("liveText"),font=Number(get("liveFontSize")),color=get("liveColor"),background=get("liveBackground");
 const selector=visualSelector(el);
 /* Only fields the owner actually changed are captured. An
    unchanged (often transparent) background must never be saved
    as the color input's black fallback. */
 const init=sbLiveInitial||{};
 const item={...((sbDoc.visualEdits||{})[selector]||{}),replaceText:text!==undefined&&el.children.length===0};
 if(String(font)!==String(init.fontSize)&&Number.isFinite(font))item.fontSize=Math.max(8,Math.min(96,font));
 if(color&&color.toLowerCase()!==String(init.color||"").toLowerCase()&&/^#[0-9a-f]{6}$/i.test(color))item.color=color;
 if(background&&background.toLowerCase()!==String(init.background||"").toLowerCase()&&/^#[0-9a-f]{6}$/i.test(background))item.background=background;
 if(item.replaceText)item.text=String(text).slice(0,2000);
 sbDoc.visualEdits=sbDoc.visualEdits||{};sbDoc.visualEdits[selector]=item;
 if(item.replaceText)el.textContent=item.text;
 if(item.fontSize)el.style.fontSize=item.fontSize+"px";if(item.color)el.style.color=item.color;if(item.background)el.style.backgroundColor=item.background;
 sbLiveDraftDirty=true;sbDirty=true;
 return true;
}
function sbApplyLiveChanges(save){
 const el=sbLiveSelected,host=$("#sbInspectorBody");
 if(!el||!el.isConnected){$("#sbMessage").textContent="First select an element from the preview.";return;}
 const get=k=>host.querySelector('[data-sb-prop="'+k+'"]')?.value;
 const text=get("liveText"),fontRaw=get("liveFontSize"),font=Number(fontRaw),color=get("liveColor"),bg=get("liveBackground");
 if(fontRaw!==undefined&&(!Number.isFinite(font)||font<8||font>96)){$("#sbMessage").textContent="Font size must be between 8 and 96 px.";return;}
 if(color!==undefined&&!/^#[0-9a-f]{6}$/i.test(color)){$("#sbMessage").textContent="Text color must be a valid HEX color.";return;}
 if(bg!==undefined&&!/^#[0-9a-f]{6}$/i.test(bg)){$("#sbMessage").textContent="Background must be a valid HEX color.";return;}
 // Apply explicitly from the current inspector values; do not depend on input events.
 if(text!==undefined&&el.children.length===0){if(el.matches("input,textarea"))el.value=text;else el.textContent=text;}
 const init=sbLiveInitial||{};
 const fontChanged=fontRaw!==undefined&&String(fontRaw)!==String(init.fontSize);
 const colorChanged=!!color&&color.toLowerCase()!==String(init.color||"").toLowerCase();
 const bgChanged=!!bg&&bg.toLowerCase()!==String(init.background||"").toLowerCase();
 if(fontChanged)el.style.setProperty("font-size",font+"px");
 if(colorChanged)el.style.setProperty("color",color);
 if(bgChanged)el.style.setProperty("background-color",bg);
 if(!save){$("#sbMessage").textContent="Preview updated · The change is applied in the preview and is not saved yet.";return;}
 if(!confirm("This website style change will be applied to the public website in the current environment. Continue?"))return;
 const selector=visualSelector(el);
 const prevStyle=(builderStyleConfig[selector]||{}).style||{};
 const style={...prevStyle,shadow:prevStyle.shadow||{color:"#000000",x:0,y:0,blur:0}};
 if(fontChanged)style.fontSize=font;if(colorChanged)style.color=color;if(bgChanged)style.background=bg;
 const item={selector,text:el.children.length===0?(el.innerText||el.textContent||"").slice(0,2000):"",replaceText:el.children.length===0,style};
 const config={...builderStyleConfig,[selector]:item},encoded=JSON.stringify(config);
 if(Object.keys(config).length>100){$("#sbMessage").textContent="At most 100 website styles can be saved.";return;}
 if(encoded.length>25000){$("#sbMessage").textContent="Style configuration exceeds the 25 KB limit.";return;}
 const applyButton=host.querySelector("#sbApplyLive"),saveButton=host.querySelector("#sbSaveLive");
 if(applyButton)applyButton.disabled=true;if(saveButton){saveButton.disabled=true;saveButton.textContent="Saving…";}
 $("#sbMessage").textContent="Saving style to Cloudflare D1…";
 fetch("/api/builder/style",{method:"PUT",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({config})})
 .then(async response=>{
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(body.error||("HTTP "+response.status));
  if(body.ok!==true||body.saved!==true)throw new Error(body.error||"No API save confirmation was received.");
  if(JSON.stringify(body.config)!==encoded)throw new Error("The configuration saved in D1 did not match.");
  builderStyleConfig=body.config;
  $("#sbMessage").textContent="Success: the style was saved and verified in Cloudflare D1; it will apply on the public website at the next page load.";
 })
 .catch(error=>{$("#sbMessage").textContent="Save failed: "+(error?.message||String(error));})
 .finally(()=>{if(applyButton)applyButton.disabled=false;if(saveButton){saveButton.disabled=false;saveButton.textContent="Save website style";}});
}
function sbLayerHTML(n,depth){return '<button class="sb-layer '+(n.id===sbSelected?'active':'')+'" data-sb-select="'+DRMUtils.esc(n.id)+'" style="--depth:'+Math.min(depth,8)+'" type="button"><span>▧</span>'+DRMUtils.esc(SB_LABELS[n.type]||n.type)+' <small>'+DRMUtils.esc(n.id.slice(-5))+'</small></button>'+(n.children||[]).map(c=>sbLayerHTML(c,depth+1)).join("");}
function sbCanvasHTML(n){const p=n.props||{},txt=DRMUtils.esc(p.text||SB_LABELS[n.type]||"");let inner="";if(n.type==="image")inner=p.src?'<img src="'+DRMUtils.esc(p.src)+'" alt="'+DRMUtils.esc(p.alt||"")+'">':'<div class="sb-image-placeholder">Image · add URL in settings</div>';else if(n.type==="divider")inner="<hr>";else if(n.type==="spacer")inner='<div style="height:'+(Number(p.height)||24)+'px"></div>';else inner=txt?'<span>'+txt+'</span>':"";const children=(n.children||[]).map(sbCanvasHTML).join("");return '<div class="sb-node sb-node-'+DRMUtils.esc(n.type)+'" data-sb-node="'+DRMUtils.esc(n.id)+'" style="'+(p.background?'background:'+DRMUtils.esc(p.background)+';':'')+(p.color?'color:'+DRMUtils.esc(p.color)+';':'')+(p.padding?'padding:'+Number(p.padding)+'px;':'')+'">'+(inner||'<span class="sb-node-kind">'+DRMUtils.esc(SB_LABELS[n.type])+'</span>')+children+'</div>';}
function sbField(label,key,value,type="text"){return '<label class="sb-field">'+label+'<input data-sb-prop="'+key+'" type="'+type+'" value="'+DRMUtils.esc(value??"")+'"></label>';}
function sbRenderInspector(){const host=$("#sbInspectorBody"),found=sbSelected?sbFind(sbSelected):null;if(!found){host.innerHTML='<p>Select an element from the canvas or layers.</p>';return;}const n=found.node,p=n.props||{};let h=sbField("Text / label","text",p.text||"");if(n.type==="image")h+=sbField("Image URL","src",p.src||"")+sbField("Alt text","alt",p.alt||"");h+=sbField("Background color","background",p.background||"#ffffff","color")+sbField("Text color","color",p.color||"#202833","color")+sbField("Padding (px)","padding",p.padding??16,"number");if(["heading","text"].includes(n.type))h+=sbField("Font size (px)","fontSize",p.fontSize??24,"number");if(n.type==="spacer")h+=sbField("Height (px)","height",p.height??24,"number");h+='<div class="sb-inspector-actions"><button id="sbAddChild" type="button">＋ Add inside</button><button id="sbMoveUp" type="button">↑ Move</button><button id="sbMoveDown" type="button">↓ Move</button><button id="sbDelete" class="danger" type="button">Delete</button></div><p class="sb-muted">Element ID: '+DRMUtils.esc(n.id)+'</p>';host.innerHTML=h;}
function sbInsert(type,parentId=null){
 const target=parentId?sbFind(parentId)?.node:null;
 const canContain=["section","container","grid","column","card","hero","navbar","footer"];
 if(parentId&&(!target||!canContain.includes(target.type))){$("#sbMessage").textContent="New elements cannot be added inside this element.";return;}
 sbMarkChange();const node=sbNewNode(type);const list=target?(target.children||(target.children=[])):sbPage().nodes;list.push(node);sbSelected=node.id;sbRender();
}
function sbAddPicker(parentId=null){const choice=prompt("Add component: "+SB_TYPES.join(", "),"text");if(!choice)return;if(!SB_TYPES.includes(choice.trim())){alert("Unsupported component type.");return;}sbInsert(choice.trim(),parentId);}
function sbBindEvents(){
 const canvas=$("#sbCanvas"),layers=$("#sbLayers");
 canvas.onclick=e=>{const n=e.target.closest("[data-sb-node]");if(n){sbSelected=n.dataset.sbNode;sbRender();}};
 layers.onclick=e=>{const b=e.target.closest("[data-sb-select]");if(b){sbSelected=b.dataset.sbSelect;sbRender();}};
 canvas.ondragstart=e=>{const n=e.target.closest("[data-sb-node]");if(n)e.dataTransfer.setData("text/plain",n.dataset.sbNode);};
 canvas.ondragover=e=>{if(e.target.closest("[data-sb-node]"))e.preventDefault();};
 canvas.ondrop=e=>{
  const target=e.target.closest("[data-sb-node]"),id=e.dataTransfer.getData("text/plain");if(!target||!id||id===target.dataset.sbNode)return;e.preventDefault();
  const from=sbFind(id),to=sbFind(target.dataset.sbNode),canContain=["section","container","grid","column","card","hero","navbar","footer"];
  if(!from||!to||!canContain.includes(to.node.type))return;
  const descendants=node=>[...(node.children||[]),...(node.children||[]).flatMap(descendants)];
  if(descendants(from.node).some(n=>n.id===to.node.id)){ $("#sbMessage").textContent="An element cannot be moved inside its own child.";return; }
  sbMarkChange();const source=sbFind(id),destination=sbFind(target.dataset.sbNode);if(!source||!destination)return;
  const [moved]=source.nodes.splice(source.index,1);(destination.node.children||(destination.node.children=[])).push(moved);sbSelected=id;sbRender();
 };
}
function sbRender(){
 if(!sbDoc)return;const page=sbPage();if(!page)return;if(sbSelected&&!sbFind(sbSelected))sbSelected=null;
 $("#sbPage").innerHTML=sbDoc.pages.map((p,i)=>'<option value="'+i+'">'+DRMUtils.esc(p.title||p.slug)+'</option>').join("");$("#sbPage").value=String(sbPageIndex);
 $("#sbLayers").innerHTML=(page.nodes||[]).map(n=>sbLayerHTML(n,0)).join("")||'<p class="sb-muted">No elements yet.</p>';
 const canvas=$("#sbCanvas");let preview=canvas.querySelector(".sb-live-preview");
 if(!preview){canvas.innerHTML='<div class="sb-live-preview-head"><strong>Current DRM PREMIUM website</strong><span>Live reference preview · read-only</span></div><div class="sb-live-preview-wrap"><iframe class="sb-live-preview" title="Preview of the current DRM PREMIUM website" src="/?builderPreview=1#home" loading="eager"></iframe></div><div class="sb-draft-area"><div class="sb-draft-area-head"><strong>Builder Draft Elements</strong><span>Create and arrange new draft elements here</span></div><div id="sbDraftNodes"></div></div>';}
 preview=canvas.querySelector(".sb-live-preview");if(preview&&!preview.dataset.sbBound){preview.dataset.sbBound="1";sbAttachLivePreview(preview);preview.dataset.sbBound="1";}if(preview){try{if(preview.contentDocument?.body)sbApplySavedLiveDraft(preview.contentDocument);}catch{}}
 $("#sbDraftNodes").innerHTML=(page.nodes||[]).map(n=>sbCanvasHTML(n)).join("")||'<div class="sb-empty">The draft is still empty. Start with ＋ Section or ＋ Element on the left.</div>';
 $("#sbSelectedType").textContent=sbSelected?(SB_LABELS[sbFind(sbSelected)?.node?.type]||"Selected"):"Nothing selected";
 canvas.querySelectorAll("[data-sb-node]").forEach(el=>{el.classList.toggle("sb-selected",el.dataset.sbNode===sbSelected);el.draggable=true;});sbRenderInspector();
}
async function openSiteBuilder(){const me=await fetch("/api/auth/me",{credentials:"same-origin"}).then(r=>r.json()).catch(()=>({}));if(!me.authenticated||me.user?.role!=="owner"){alert("Only the Owner can use the Website Builder.");return;}$("#siteBuilder").hidden=false;document.body.classList.add("sb-open");if(window.DRMAnim)window.DRMAnim.popOpen($("#siteBuilder"));$("#sbSaveState").textContent="Loading draft…";try{const r=await fetch("/api/builder/state",{credentials:"same-origin"}),d=await r.json();if(!r.ok)throw new Error(d.error||"Builder load failed");sbDoc=d.document;sbRevision=d.revision||0;sbSelected=null;sbUndoStack=[];sbRedoStack=[];sbDirty=false;$("#sbSaveState").textContent="Draft revision "+sbRevision;$("#sbMessage").textContent="Builder document edits remain unpublished drafts. “Save website style” separately updates the public styling in this environment.";sbBindEvents();sbRender();}catch(e){$("#sbMessage").textContent=e.message;}}
async function sbSaveDraft(){
 if(!sbDoc){$("#sbMessage").textContent="The draft has not loaded yet. Close the Builder and open it again.";return;}
 const b=$("#sbSave");if(b.disabled)return;
 if(sbLiveSelected)sbCaptureLiveDraft();
 b.disabled=true;b.textContent="Saving…";$("#sbSaveState").textContent="Saving…";$("#sbMessage").textContent="Saving the draft and selected website changes…";
 try{
  const r=await fetch("/api/builder/draft",{method:"PUT",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({baseRevision:sbRevision,document:sbDoc})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||("Save failed (HTTP "+r.status+")"));
  if(!Number.isInteger(d.revision))throw new Error("No revision was found in the server response.");
  sbRevision=d.revision;sbDirty=false;sbLiveDraftDirty=false;
  $("#sbSaveState").textContent="Saved · revision "+sbRevision;
  $("#sbMessage").textContent="The draft and selected website changes have been saved. They are not published on the public website yet.";
 }catch(e){
  $("#sbSaveState").textContent="Save failed";$("#sbMessage").textContent="Save failed: "+e.message;
 }finally{b.disabled=false;b.textContent="Save Draft";}
}
function initSiteBuilder(){const $id=id=>document.getElementById(id);$id("sbExit").onclick=()=>{document.body.classList.remove("sb-open");const sb=$id("siteBuilder");if(window.DRMAnim&&sb&&!sb.hidden)window.DRMAnim.popClose(sb,()=>{sb.hidden=true;});else sb.hidden=true;};$id("sbSave").onclick=sbSaveDraft;$id("sbAddSection").onclick=()=>sbInsert("section");$id("sbAddElement").onclick=()=>sbAddPicker();$id("sbAddPage").onclick=()=>{const title=prompt("Page title?","New page");if(!title)return;const baseSlug=title.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");const slug="/"+(baseSlug||("page-"+Date.now()));if(sbDoc.pages.some(p=>p.slug===slug)){alert("This URL already exists.");return;}sbMarkChange();sbDoc.pages.push({id:sbId(),slug,title:title.slice(0,120),nodes:[]});sbPageIndex=sbDoc.pages.length-1;sbSelected=null;sbRender();};$id("sbPage").onchange=e=>{sbPageIndex=Number(e.target.value)||0;sbSelected=null;sbRender();};$id("sbPreview").onclick=()=>{sbPreviewMode=!sbPreviewMode;$id("sbCanvas").classList.toggle("tablet",sbPreviewMode);$id("sbViewportLabel").textContent=sbPreviewMode?"Tablet":"Desktop";};$id("sbHistory").onclick=async()=>{const d=$id("sbHistoryDialog");$id("sbHistoryList").textContent="Loading…";d.showModal();try{const r=await fetch("/api/builder/history",{credentials:"same-origin"}),x=await r.json();$id("sbHistoryList").innerHTML=(x.revisions||[]).map(v=>'<div class="sb-history-row">Revision '+v.revision+' · '+DRMUtils.esc(v.summary||"Draft")+' · '+new Date(v.created_at*1000).toLocaleString()+'</div>').join("")||"No history yet";}catch(e){$id("sbHistoryList").textContent=e.message;}};$id("sbUndo").onclick=()=>{if(!sbUndoStack.length)return;sbRedoStack.push(sbSnapshot());sbDoc=JSON.parse(sbUndoStack.pop());sbDirty=true;sbRender();};$id("sbRedo").onclick=()=>{if(!sbRedoStack.length)return;sbUndoStack.push(sbSnapshot());sbDoc=JSON.parse(sbRedoStack.pop());sbDirty=true;sbRender();};$id("sbInspectorBody").addEventListener("click",e=>{if(e.target.id==="sbApplyLive")sbApplyLiveChanges(false);if(e.target.id==="sbSaveLive")sbApplyLiveChanges(true);});$id("sbInspectorBody").addEventListener("input",e=>{if(e.target.dataset.sbProp?.startsWith("live")){const el=sbLiveSelected;if(!el)return;const key=e.target.dataset.sbProp,v=e.target.value;if(key==="liveFontSize"&&Number(v)>=8&&Number(v)<=96)el.style.fontSize=Number(v)+"px";if(key==="liveColor"&&/^#[0-9a-f]{6}$/i.test(v))el.style.color=v;if(key==="liveBackground"&&/^#[0-9a-f]{6}$/i.test(v))el.style.backgroundColor=v;if(key==="liveText"&&el.children.length===0)el.textContent=v;return;}});$id("sbInspectorBody").addEventListener("change",e=>{if(e.target.dataset.sbProp?.startsWith("live"))return;const key=e.target.dataset.sbProp;if(!key||!sbSelected)return;const found=sbFind(sbSelected);if(!found)return;sbMarkChange();let v=e.target.type==="number"?Number(e.target.value):e.target.value;if(["padding","fontSize","height"].includes(key))v=Math.max(0,Math.min(1200,v));found.node.props=found.node.props||{};found.node.props[key]=v;sbRender();});$id("sbInspectorBody").addEventListener("click",e=>{const id=e.target.id;if(id==="sbAddChild")sbAddPicker(sbSelected);if(id==="sbDelete"&&sbSelected){const f=sbFind(sbSelected);if(f){sbMarkChange();f.nodes.splice(f.index,1);sbSelected=null;sbRender();}}if((id==="sbMoveUp"||id==="sbMoveDown")&&sbSelected){const f=sbFind(sbSelected);if(f){const next=f.index+(id==="sbMoveUp"?-1:1);if(next>=0&&next<f.nodes.length){sbMarkChange();[f.nodes[f.index],f.nodes[next]]=[f.nodes[next],f.nodes[f.index]];sbRender();}}}});$id("sbCanvas").addEventListener("dblclick",e=>{const n=e.target.closest("[data-sb-node]");if(n){sbSelected=n.dataset.sbNode;const f=sbFind(sbSelected);if(f&&f.node.props.text!==undefined){const v=prompt("Edit text",f.node.props.text);if(v!==null){sbMarkChange();f.node.props.text=sbSafeText(v);sbRender();}}}});}

initSiteBuilder();
init();
