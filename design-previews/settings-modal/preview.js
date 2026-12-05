const designs=[
  {id:'01',name:'Obsidian Atelier',tag:'Graphite glass',note:'Primary palette সামনে, advanced token rail পাশে; restrained vermilion focus.'},
  {id:'02',name:'Halo Prism',tag:'Spectral rim',note:'Soft spectral edges ও cool luminous details—কেন্দ্রে নিরপেক্ষ controls.'},
  {id:'03',name:'Swiss Grid',tag:'Editorial grid',note:'Strict alignment, predictable label/value rhythm, minimal decoration.'},
  {id:'04',name:'Midnight Console',tag:'Instrument panel',note:'Graphite console surfaces ও monospaced precision, কিন্তু restrained.'},
  {id:'05',name:'Soft Ceramic',tag:'Warm porcelain',note:'Warm tactile fields, shallow inset shadows, calm and approachable.'},
  {id:'06',name:'Line Motion',tag:'Fine motion',note:'সংযত animated hairline ও steady two-column control rhythm.'},
  {id:'07',name:'Editorial Split',tag:'Asymmetric split',note:'Preset-first side rail; মূল color controls আলাদা workspace-এ.'},
  {id:'08',name:'Aurora Glass',tag:'Cool glass',note:'Icy blue translucent material, restrained cyan/lilac edge tint.'},
  {id:'09',name:'Precision Minimal',tag:'Fast scan',note:'Core fields ও presets সামনে; Advanced আলাদা fit-to-window view, আর লাল traffic light-ই একমাত্র close control.'},
  {id:'10',name:'Satin Graphite',tag:'Satin metal',note:'Layered graphite surfaces, precise rules, hardware-like feel.'}
];
const tokens=[['Badge background','#111114'],['Border','#D5D5D5'],['Success','#16A34A'],['Danger','#991B1B'],['Warning','#805500'],['Info','#2563EB'],['Heart start','#FF4D8D'],['Heart end','#E01135'],['Star — gold','#FFD700'],['Star — silver','#C0C0C0'],['Star — bronze','#CD7F32']];
const fields=[['Accent','#FF2626'],['Gradient end','#FF5252'],['Background','#E8E8E8'],['Text','#141414']];
const presets=[['Original','#FF2626'],['Sapphire','#3B82F6'],['Teal','#0D9488'],['Sunset','#EA580C']];
const palettes={'#FF2626':['#FF2626','#FF5252','#E8E8E8','#141414'],'#3B82F6':['#3B82F6','#60A5FA','#F3F5F8','#171717'],'#0D9488':['#0D9488','#2DD4BF','#E8F2F0','#14201E'],'#EA580C':['#EA580C','#FB923C','#F4F0EB','#211710']};
const gallery=document.querySelector('#gallery');
const fieldMarkup=fields.map(([name,value],i)=>`<label class="field"><span class="field-name">${name}</span><input class="swatch" type="color" value="${value}" aria-label="${name} swatch"><input class="hex" type="text" value="${value}" spellcheck="false" aria-label="${name} hex value" data-field="${i}"></label>`).join('');
const tokenMarkup=tokens.map(([name,value])=>`<label class="advanced-field"><span title="${name}">${name}</span><input type="color" value="${value}" aria-label="${name} picker"><input type="text" value="${value}" aria-label="${name} value"></label>`).join('');
function cardMarkup(item){
  const presetMarkup=presets.map(([name,color],i)=>`<button type="button" class="preset-chip${i===0?' active':''}" data-color="${color}"><i class="preset-dot" style="--dot:${color}"></i>${name}</button>`).join('');
  const titlebarMarkup=item.id==='09'
    ? `<header class="titlebar"><span class="lights" aria-label="macOS window controls"><button type="button" class="traffic traffic-close" aria-label="Close preview and discard unsaved changes" title="Close preview"></button><i class="traffic" aria-hidden="true"></i><i class="traffic" aria-hidden="true"></i></span><span class="window-title">Settings</span><span class="titlebar-spacer" aria-hidden="true"></span></header>`
    : `<header class="titlebar"><span class="lights" aria-hidden="true"><i class="traffic"></i><i class="traffic"></i><i class="traffic"></i></span><span class="window-title">Settings</span><button class="close-button" type="button" aria-label="Close preview"><span class="x" aria-hidden="true">×</span><span>Close</span></button></header>`;
  return `<article class="design-card" data-design="${item.id}">
    <header class="card-head"><span class="card-number">${item.id}</span><h2>${item.name}</h2><span class="card-tag">${item.tag}</span></header>
    <div class="modal-frame d${item.id}">
      <section class="modal-window" role="group" aria-label="${item.name} settings preview">
        ${titlebarMarkup}
        <div class="modal-content">
          <section class="core-block"><p class="section-caption">Core colors</p><div class="field-grid">${fieldMarkup}</div></section>
          <section class="preset-block"><p class="section-caption">Presets</p><div class="preset-list">${presetMarkup}</div></section>
          <details class="advanced"><summary><span>Advanced · 11 tokens</span><span>Open in this window</span></summary><div class="advanced-list">${tokenMarkup}</div></details>
        </div>
        <footer class="modal-footer"><span class="status" aria-live="polite">Preview only · changes stay here</span><div class="actions"><button type="button" class="action-button" data-action="reset">Reset</button><button type="button" class="action-button" data-action="cancel">Cancel</button><button type="button" class="action-button primary" data-action="save">Save</button></div></footer>
      </section>
      <div class="closed-state" hidden><strong>Preview closed</strong><button type="button" data-action="reopen">Reopen preview</button></div>
    </div>
    <p class="card-note">${item.note}</p>
  </article>`;
}
gallery.innerHTML=designs.map(cardMarkup).join('');
function setStatus(card,message){card.querySelector('.status').textContent=message;}
function setPalette(card,color){
  const values=palettes[color];if(!values)return;
  card.querySelectorAll('.field .hex').forEach((input,index)=>{input.value=values[index];input.previousElementSibling.value=values[index];});
  card.querySelector('.modal-window').style.setProperty('--accent',values[0]);
}
gallery.addEventListener('input',event=>{
  const target=event.target,card=target.closest('.design-card');if(!card)return;
  if(target.matches('.field input[type=color]')){target.nextElementSibling.value=target.value;card.querySelector('.modal-window').style.setProperty('--accent',target.value);}
  if(target.matches('.field .hex')){if(/^#[0-9a-f]{6}$/i.test(target.value)){target.previousElementSibling.value=target.value;card.querySelector('.modal-window').style.setProperty('--accent',target.value);}}
  if(target.matches('.advanced-field input'))setStatus(card,'Advanced token edited · preview only');
});
gallery.addEventListener('click',event=>{
  const target=event.target,card=target.closest('.design-card');if(!card)return;
  if(target.closest('.close-button, .traffic-close')){card.querySelector('.closed-state').hidden=false;return;}
  const preset=target.closest('.preset-chip');
  if(preset){card.querySelectorAll('.preset-chip').forEach(button=>button.classList.toggle('active',button===preset));setPalette(card,preset.dataset.color);setStatus(card,`${preset.textContent.trim()} preview applied · not saved`);return;}
  const action=target.closest('[data-action]')?.dataset.action;if(!action)return;
  if(action==='reopen'){card.querySelector('.closed-state').hidden=true;return;}
  if(action==='reset'){card.querySelectorAll('.field .hex').forEach((input,index)=>{input.value=fields[index][1];input.previousElementSibling.value=fields[index][1];});card.querySelectorAll('.preset-chip').forEach((button,index)=>button.classList.toggle('active',index===0));card.querySelector('.modal-window').style.setProperty('--accent','#FF2626');setStatus(card,'Default preview restored · not saved');return;}
  if(action==='cancel'){setStatus(card,'Preview cancelled · production unchanged');return;}
  if(action==='save'){setStatus(card,'Saved in this preview only · production unchanged');card.classList.add('is-selected');return;}
});
document.querySelector('#resetPreviews').addEventListener('click',()=>{
  gallery.querySelectorAll('.design-card').forEach(card=>{
    card.querySelectorAll('.field .hex').forEach((input,index)=>{input.value=fields[index][1];input.previousElementSibling.value=fields[index][1];});
    card.querySelectorAll('.preset-chip').forEach((button,index)=>button.classList.toggle('active',index===0));
    card.querySelector('.modal-window').style.setProperty('--accent','#FF2626');
    card.querySelector('.closed-state').hidden=true;card.classList.remove('is-selected');setStatus(card,'Preview only · changes stay here');
  });
});
