(() => {
  const root = document.getElementById('drmSettings');
  if (!root) return;
  const $ = (id) => document.getElementById(id);
  const css = root.style;
  const pageScroll = $('pageScroll');
  const studioShortcut = $('studioShortcut');
  const history = [];
  const storageKey = 'drm-premium-settings-studio-v2.0';
  const defaults = {scale:100,width:92,height:89,rail:62,sidebar:238,spacing:30,text:100,heading:100,x:0,y:0};
  let moving = false;
  let drag = null;

  const original = {
    workspace: root.querySelector('.workspace-copy strong')?.textContent || 'DRM Premium',
    saveButton: $('saveButton')?.textContent || 'Save changes',
    resetButton: $('resetButton')?.textContent || 'Reset',
    cancelButton: $('cancelButton')?.textContent || 'Cancel',
    footer: $('footerMessage')?.textContent || 'Changes preview live · Save to keep them'
  };

  function toast(message) {
    const el = $('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove('show'), 2200);
  }
  function snapshot() {
    history.push({
      vars: ['--ui-scale','--window-width','--window-height','--rail-width','--sidebar-width','--content-spacing','--text-scale','--heading-scale','--window-x','--window-y'].reduce((o,k)=>{o[k]=getComputedStyle(root).getPropertyValue(k).trim();return o;},{}),
      labels: {workspace:root.querySelector('.workspace-copy strong')?.textContent,save:$('saveButton').textContent,reset:$('resetButton').textContent,cancel:$('cancelButton').textContent,footer:$('footerMessage').textContent},
      title: root.querySelector('[data-page="'+(document.querySelector('.settings-page.active')?.dataset.page || 'appearance')+'"] h1')?.textContent
    });
    if(history.length>30) history.shift();
  }
  function changed(message='Preview updated · Save to keep them') {
    const footer=$('footerMessage'); if(footer) footer.textContent=message;
    try { localStorage.setItem(storageKey, JSON.stringify(readConfig())); } catch(e) {}
  }
  function readConfig() {
    const val = id => $(id)?.value;
    return {scale:+val('windowScale')||defaults.scale,width:+val('windowWidth')||defaults.width,height:+val('windowHeight')||defaults.height,rail:+val('railWidth')||defaults.rail,sidebar:+val('sidebarWidth')||defaults.sidebar,spacing:+val('contentSpacing')||defaults.spacing,text:+val('textScale')||defaults.text,heading:+val('headingScale')||defaults.heading,x:parseFloat(getComputedStyle(root).getPropertyValue('--window-x'))||0,y:parseFloat(getComputedStyle(root).getPropertyValue('--window-y'))||0};
  }
  function applyConfig(c, quiet=false) {
    const set=(id,v)=>{if($(id))$(id).value=v;};
    set('windowScale',c.scale??defaults.scale);set('windowWidth',c.width??defaults.width);set('windowHeight',c.height??defaults.height);
    set('railWidth',c.rail??defaults.rail);set('sidebarWidth',c.sidebar??defaults.sidebar);set('contentSpacing',c.spacing??defaults.spacing);
    set('textScale',c.text??defaults.text);set('headingScale',c.heading??defaults.heading);
    css.setProperty('--ui-scale',((c.scale??defaults.scale)/100));css.setProperty('--window-width',(c.width??defaults.width)+'vw');css.setProperty('--window-height',(c.height??defaults.height)+'vh');
    css.setProperty('--rail-width',(c.rail??defaults.rail)+'px');css.setProperty('--sidebar-width',(c.sidebar??defaults.sidebar)+'px');css.setProperty('--content-spacing',(c.spacing??defaults.spacing)+'px');
    css.setProperty('--text-scale',((c.text??defaults.text)/100));css.setProperty('--heading-scale',((c.heading??defaults.heading)/100));
    css.setProperty('--window-x',(c.x??0)+'px');css.setProperty('--window-y',(c.y??0)+'px');
    const output=(id,v)=>{if($(id))$(id).textContent=v;};
    output('scaleOutput',(c.scale??defaults.scale)+'%');output('widthOutput',(c.width??defaults.width)+'vw');output('heightOutput',(c.height??defaults.height)+'vh');
    output('railOutput',(c.rail??defaults.rail)+'px');output('sidebarOutput',(c.sidebar??defaults.sidebar)+'px');output('spacingOutput',(c.spacing??defaults.spacing)+'px');
    output('textScaleOutput',(c.text??defaults.text)+'%');output('headingScaleOutput',(c.heading??defaults.heading)+'%');
    if(!quiet) changed();
  }
  function setDock(value) {
    const w=root.getBoundingClientRect().width,h=root.getBoundingClientRect().height;
    const margin=28;let x=0,y=0;
    if(value==='left') x=-(window.innerWidth-w)/2+margin;
    if(value==='right') x=(window.innerWidth-w)/2-margin;
    if(value==='top') y=-(window.innerHeight-h)/2+margin;
    if(value==='bottom') y=(window.innerHeight-h)/2-margin;
    css.setProperty('--window-x',x+'px');css.setProperty('--window-y',y+'px');changed('Window position updated · Preview only');
  }
  function setMoveMode(on) {
    moving=on;root.classList.toggle('move-enabled',on);
    $('moveMode').classList.toggle('studio-primary',on);
    $('moveMode').textContent=on?'✓ Move mode on':'↔ Move window';
    toast(on?'Move mode enabled — drag the top bar':'Move mode disabled');
  }
  function applyRange(id,key,unit,outputId) {
    const el=$(id);if(!el)return;
    el.addEventListener('input',()=>{
      const v=+el.value;css.setProperty(key,unit==='scale'?(v/100):v+unit);
      if(outputId)$(outputId).textContent=v+(unit==='scale'?'%':unit);
      if(id==='textScale')$('typeSampleBody').style.fontSize=`${10*v/100}px`;
      if(id==='headingScale')$('typeSampleHeading').style.fontSize=`${14*v/100}px`;
      changed();
    });
    el.addEventListener('change',snapshot);
  }
  applyRange('windowScale','--ui-scale','scale','scaleOutput');
  applyRange('windowWidth','--window-width','vw','widthOutput');
  applyRange('windowHeight','--window-height','vh','heightOutput');
  applyRange('railWidth','--rail-width','px','railOutput');
  applyRange('sidebarWidth','--sidebar-width','px','sidebarOutput');
  applyRange('contentSpacing','--content-spacing','px','spacingOutput');
  applyRange('textScale','--text-scale','scale','textScaleOutput');
  applyRange('headingScale','--heading-scale','scale','headingScaleOutput');

  ['windowScale','windowWidth','windowHeight','railWidth','sidebarWidth','contentSpacing','textScale','headingScale'].forEach(id=>$(id)?.addEventListener('pointerdown',snapshot,{once:true}));
  $('moveMode').addEventListener('click',()=>setMoveMode(!moving));
  $('centerWindow').addEventListener('click',()=>{snapshot();css.setProperty('--window-x','0px');css.setProperty('--window-y','0px');$('windowDock').value='center';changed('Window centered · Preview only');});
  $('windowDock').addEventListener('change',e=>{snapshot();setDock(e.target.value);});
  $('layoutPresetCompact').addEventListener('click',()=>{snapshot();applyConfig({...readConfig(),rail:54,sidebar:205,spacing:20});toast('Compact layout applied');});
  $('layoutPresetBalanced').addEventListener('click',()=>{snapshot();applyConfig({...readConfig(),rail:64,sidebar:236,spacing:30});toast('Balanced layout applied');});
  $('layoutPresetWide').addEventListener('click',()=>{snapshot();applyConfig({...readConfig(),rail:76,sidebar:285,spacing:40});toast('Wide layout applied');});

  // Drag the window from its top bar only while Move mode is active.
  const header=root.querySelector('.main-header');
  header.addEventListener('pointerdown',e=>{
    if(!moving || e.target.closest('button')) return;
    e.preventDefault();const rect=root.getBoundingClientRect();
    drag={x:e.clientX,y:e.clientY,baseX:parseFloat(getComputedStyle(root).getPropertyValue('--window-x'))||0,baseY:parseFloat(getComputedStyle(root).getPropertyValue('--window-y'))||0};
    header.setPointerCapture?.(e.pointerId);
  });
  header.addEventListener('pointermove',e=>{if(!drag)return;css.setProperty('--window-x',(drag.baseX+e.clientX-drag.x)+'px');css.setProperty('--window-y',(drag.baseY+e.clientY-drag.y)+'px');});
  const stopDrag=()=>{if(drag){drag=null;changed('Window moved · Preview only');}};
  header.addEventListener('pointerup',stopDrag);header.addEventListener('pointercancel',stopDrag);

  function getTextTarget(target) {
    if(target==='workspace')return root.querySelector('.workspace-copy strong');
    if(target==='pageTitle')return root.querySelector('.settings-page.active h1');
    if(target==='breadcrumb')return $('breadcrumbCurrent');
    if(target==='footer')return $('footerMessage');
    return $(target);
  }
  $('textTarget').addEventListener('change',e=>{const el=getTextTarget(e.target.value);$('textValue').value=el?.textContent.trim()||'';});
  $('applyText').addEventListener('click',()=>{
    const target=$('textTarget').value, value=$('textValue').value.trim();if(!value){toast('Enter some text first');return;}
    const el=getTextTarget(target);if(!el){toast('Choose a text item that is currently available');return;}
    snapshot();el.textContent=value;changed('Text updated in preview');toast('Text updated');
  });
  function addCustomItem(canvasId,text,kind){
    const canvas=$(canvasId);canvas.querySelector('.canvas-empty')?.remove();
    const item=document.createElement(kind==='text'?'span':'button');
    item.className=kind==='text'?'custom-text-item':'custom-component-button';item.textContent=text;
    const remove=document.createElement('button');remove.className='custom-item-remove';remove.type='button';remove.textContent='×';remove.title='Remove this preview item';remove.addEventListener('click',()=>{item.remove();remove.remove();if(!canvas.children.length){const empty=document.createElement('span');empty.className='canvas-empty';empty.textContent=kind==='text'?'New text blocks will appear here.':'New buttons will appear here.';canvas.append(empty);}changed('Custom preview item removed');});
    const wrap=document.createElement('span');wrap.className='custom-item-wrap';wrap.append(item,remove);canvas.append(wrap);changed(kind==='text'?'New text block created':'New button created');
  }
  $('createText').addEventListener('click',()=>{const value=$('textValue').value.trim();if(!value){toast('Type the text you want to create');return;}snapshot();addCustomItem('customTextCanvas',value,'text');toast('New text block added to preview');});
  $('buttonTarget').addEventListener('change',e=>{$('buttonValue').value=$(e.target.value).textContent.trim();});
  $('applyButtonText').addEventListener('click',()=>{const value=$('buttonValue').value.trim();if(!value){toast('Enter a button label first');return;}snapshot();$( $('buttonTarget').value ).textContent=value;changed('Button label updated in preview');toast('Button renamed');});
  $('createButton').addEventListener('click',()=>{const value=$('buttonValue').value.trim();if(!value){toast('Enter a button label first');return;}snapshot();addCustomItem('customButtonCanvas',value,'button');toast('New button added to preview');});

  $('undoStudio').addEventListener('click',()=>{
    const last=history.pop();if(!last){toast('Nothing to undo yet');return;}
    Object.entries(last.vars).forEach(([k,v])=>css.setProperty(k,v));
    const labels=last.labels||{};if(labels.workspace)root.querySelector('.workspace-copy strong').textContent=labels.workspace;
    if(labels.save)$('saveButton').textContent=labels.save;if(labels.reset)$('resetButton').textContent=labels.reset;if(labels.cancel)$('cancelButton').textContent=labels.cancel;if(labels.footer)$('footerMessage').textContent=labels.footer;
    changed('Last recorded edit undone');toast('Undo applied');
  });
  $('resetStudio').addEventListener('click',()=>{snapshot();applyConfig(defaults);setMoveMode(false);$('windowDock').value='center';toast('Design controls restored to defaults');});
  $('exportStudio').addEventListener('click',()=>{
    const config={version:'1.2',design:readConfig(),labels:{workspace:root.querySelector('.workspace-copy strong').textContent,save:$('saveButton').textContent,reset:$('resetButton').textContent,cancel:$('cancelButton').textContent}};
    const blob=new Blob([JSON.stringify(config,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='drm-premium-ui-config-v1.2.json';a.click();URL.revokeObjectURL(url);toast('UI configuration exported');
  });
  $('importStudio').addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());snapshot();applyConfig(data.design||data);if(data.labels){if(data.labels.workspace)root.querySelector('.workspace-copy strong').textContent=data.labels.workspace;if(data.labels.save)$('saveButton').textContent=data.labels.save;if(data.labels.reset)$('resetButton').textContent=data.labels.reset;if(data.labels.cancel)$('cancelButton').textContent=data.labels.cancel;}toast('UI configuration imported');}catch(err){toast('Could not read that configuration file');}e.target.value='';
  });

  studioShortcut?.addEventListener('click',()=>{
    const link=root.querySelector('.setting-link[data-section="studio"]');link?.click();
  });
  // Persist and restore this browser's demo configuration only.
  try {const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved)applyConfig(saved,true);else applyConfig(defaults,true);}catch(e){applyConfig(defaults,true);}
  $('textTarget').dispatchEvent(new Event('change'));
  $('buttonTarget').dispatchEvent(new Event('change'));
})();
