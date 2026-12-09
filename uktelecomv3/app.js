'use strict';
const state={brand:null,model:null,selected:new Set(),diagnosis:false,screenOption:null,models:[]};
const picker=document.querySelector('#picker');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const definitions={screen:['Screen replacement','0% 0%'],'inner-screen':['Inner screen','0% 0%'],'outer-screen':['Outer screen','0% 0%'],back:['Back glass','50% 0%'],battery:['Battery replacement','100% 0%'],'battery-base':['Main battery','100% 0%'],'battery-flip':['Secondary battery','100% 0%'],charging:['Charging port','0% 100%'],camera:['Rear camera','50% 100%'],'camera-lens':['Camera lens','50% 100%'],'front-camera':['Front camera','50% 100%'],liquid:['Liquid damage','100% 100%'],housing:['Full housing replacement','50% 50%'],reset:['Device reset','50% 50%'],diagnostic:['Diagnosis','50% 50%']};
const whatsapp=text=>'https://wa.me/447727209985?text='+encodeURIComponent(text);
function announce(s){document.querySelector('#announcer').textContent=s}
function stage(){return state.model?'repair':state.brand?'model':'brand'}
function updateSteps(){document.querySelectorAll('[data-step]').forEach(b=>{const v=b.dataset.step;b.disabled=v==='model'&&!state.brand||v==='repair'&&!state.model;if(v===stage())b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')})}
function render(){updateSteps();picker.setAttribute('aria-busy','false');if(state.model)renderRepairs();else if(state.brand)renderModels();else renderBrands()}
function setBrand(brand){state.brand=brand;state.model=null;state.selected.clear();state.diagnosis=false;render();announce(brand+' selected. Choose your phone.');}
function setModel(id){const m=state.models.find(m=>m.id===id);if(!m)return;state.brand=m.brand;state.model=m;state.screenOption=null;state.selected.clear();state.diagnosis=false;render();announce(m.name+' selected. Choose your repairs.');document.querySelector('.steps').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
function renderBrands(){picker.innerHTML='<div class="brand-grid">'+['Apple','Samsung','Google'].map((b,i)=>{const ms=state.models.filter(m=>m.brand===b);const m=ms.find(m=>m.image)||ms[0];return `<button class="brand-card" data-brand="${b}"><span class="brand-name">${b}</span><span class="brand-count">${b==='Apple'?'iPhone':b==='Samsung'?'Galaxy':'Pixel'} repairs</span>${m?.image?`<span class="brand-art"><img src="${esc(m.image)}" alt="${esc(m.name)}" width="240" height="230"></span>`:`<span class="brand-placeholder">${b==='Samsung'?'Galaxy':'Pixel'}</span>`}<span class="choose">Choose your phone <span class="arrow-icon" aria-hidden="true"></span></span></button>`}).join('')+'</div><p class="help-line">Not sure which phone you have? <a target="_blank" rel="noopener" href="'+whatsapp('Hi UK Telecom, can you help me identify my phone for a repair?')+'">Ask us on WhatsApp</a></p>';picker.querySelectorAll('[data-brand]').forEach(b=>b.onclick=()=>setBrand(b.dataset.brand))}
function renderModels(){picker.innerHTML=`<div class="picker-heading"><h3>Choose your ${state.brand==='Apple'?'iPhone':state.brand==='Samsung'?'Samsung':'Google Pixel'}</h3><label class="sr-only" for="model-search">Search your phone model</label><input class="model-search" id="model-search" type="search" placeholder="Search your model" autocomplete="off"></div><div class="model-grid" id="model-grid"></div><p class="help-line">Can’t find your phone? <a href="${whatsapp('Hi UK Telecom, my phone is not listed. Can you help with a repair?')}" target="_blank" rel="noopener">Message us</a></p>`;fillModels('');picker.querySelector('input').oninput=e=>fillModels(e.target.value)}
function fillModels(query){const items=state.models.filter(m=>m.brand===state.brand&&m.name.toLowerCase().replace(/\s/g,'').includes(query.toLowerCase().replace(/\s/g,'')));document.querySelector('#model-grid').innerHTML=items.length?items.map(m=>`<button class="model-card ${m.image?'':'no-photo'}" data-model="${esc(m.id)}">${m.image?`<img src="${esc(m.image)}" alt="" width="140" height="120" loading="lazy">`:`<span class="model-family">${m.brand}</span>`}<span>${esc(m.name)}</span></button>`).join(''):'<p class="empty">No matching model. Try the model number, or message us below.</p>';picker.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>setModel(b.dataset.model))}
function renderRepairs(){const m=state.model;const sorted=[...m.repairs].sort((a,b)=>Object.keys(definitions).indexOf(a.id)-Object.keys(definitions).indexOf(b.id));picker.innerHTML=`<div class="repair-layout"><div class="device-preview"><p>YOUR PHONE</p>${m.image?`<img class="device-image" src="${esc(m.image)}" alt="${esc(m.name)}">`:`<div class="no-device-photo">${esc(m.brand)}</div>`}<h3>${esc(m.name)}</h3><p class="warranty">1 month repair warranty</p><button class="back-button" id="change-phone">Change phone</button></div><div class="repair-panel"><h3>What needs fixing?</h3><p class="subtext">Select any repairs you need, then enquire on WhatsApp.</p><div class="repair-grid">${sorted.map((r,i)=>repairCard(r)+(i===Math.min(2,sorted.length-1)?screenChoices(m):'')).join('')}</div>${sorted.length?'':'<p class="empty">Tell us what needs fixing and we’ll confirm your repair price on WhatsApp.</p>'}<label class="diagnosis"><input type="checkbox" id="diagnosis" ${state.diagnosis?'checked':''}>Need another repair?</label><div class="summary" id="summary"></div></div></div>`;picker.querySelector('#change-phone').onclick=()=>{state.model=null;state.selected.clear();render()};picker.querySelectorAll('.repair-option input').forEach(el=>el.onchange=()=>{if(el.checked)state.selected.add(el.value);else state.selected.delete(el.value);if(el.value==='screen'){setScreenExpansion(el.checked)}updateSummary()});picker.querySelector('#diagnosis').onchange=e=>{state.diagnosis=e.target.checked;updateSummary()};bindScreenDropdown();updateSummary()}
function repairCard(r){
 const screen=r.id==='screen'&&r.options?.length;
 return `<div class="repair-card"><label class="repair-option"><input type="checkbox" value="${r.id}" ${state.selected.has(r.id)?'checked':''} aria-label="${definitions[r.id][0]}"><span class="repair-photo" data-repair-photo="${r.id}" style="background-position:${definitions[r.id][1]}"><span class="repair-check" aria-hidden="true">✓</span></span><span class="repair-name">${definitions[r.id][0]}</span></label>${screen?`<button type="button" class="screen-expand-button" aria-expanded="false" aria-controls="screen-options" aria-label="Choose screen type"><span class="screen-type-label">Screen type</span><span class="arrow-icon arrow-down" aria-hidden="true"></span></button>`:''}</div>`;
}
function screenChoices(model){
 const screen=model.repairs.find(r=>r.id==='screen');if(!screen?.options)return '';
 const images={'hard-oled':'hard','soft-oled':'soft',genuine:'genuine'};
 return `<div class="screen-expansion" id="screen-options" hidden><fieldset class="screen-options-inner"><legend>Choose your screen</legend><div class="screen-options-grid">${screen.options.map(o=>`<label class="screen-choice"><input type="radio" name="screen-type" value="${o.id}" ${state.screenOption===o.id?'checked':''} aria-label="${o.name} screen"><span class="screen-choice-photo"><img src="assets/screen-${images[o.id]}.jpg" alt="${o.name} replacement display assembly" width="700" height="700"><span class="screen-choice-check" aria-hidden="true">✓</span></span><span class="screen-choice-name">${o.name}</span></label>`).join('')}</div></fieldset></div>`;
}
let screenExpansionAnimation;
function setScreenExpansion(open){
 const panel=picker.querySelector('#screen-options');const button=picker.querySelector('.screen-expand-button');if(!panel||!button)return;
 const startHeight=panel.hidden?0:panel.getBoundingClientRect().height;
 screenExpansionAnimation?.cancel();button.setAttribute('aria-expanded',String(open));panel.hidden=false;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){panel.hidden=!open;return}
 const animation=panel.animate([{height:startHeight+'px',opacity:open?0:1},{height:(open?panel.scrollHeight:0)+'px',opacity:open?1:0}],{duration:280,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'});
 screenExpansionAnimation=animation;
 animation.finished.then(()=>{if(screenExpansionAnimation===animation){panel.hidden=!open;animation.cancel();screenExpansionAnimation=null}},()=>{});
}
function bindScreenDropdown(){
 const panel=picker.querySelector('#screen-options');const button=picker.querySelector('.screen-expand-button');if(!panel)return;
 const screen=state.model.repairs.find(r=>r.id==='screen');
 button.onclick=()=>setScreenExpansion(button.getAttribute('aria-expanded')!=='true');
 panel.querySelectorAll('input').forEach(input=>input.onchange=()=>{
  state.screenOption=input.value;state.selected.add('screen');
  picker.querySelector('.repair-option input[value="screen"]').checked=true;
  const option=screen.options.find(o=>o.id===input.value);
  button.querySelector('.screen-type-label').textContent=option.name;
  button.setAttribute('aria-label',`${option.name} screen. Change screen type`);
  updateSummary();
 });
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){setScreenExpansion(false);button.focus()}});
}
function updateSummary() {
 const model = state.model;
 const repairs = model.repairs.filter(repair => state.selected.has(repair.id)).map(repair => {
  const option = repair.options?.find(item => item.id === state.screenOption);
  return definitions[repair.id][0] + (option ? ' (' + option.name + ')' : '');
 });
 if (state.diagnosis) repairs.push('Other repair');
 const subject = repairs.length ? repairs.join(', ') : 'a repair';
 const message = `Hi UK Telecom, could I have a price for ${subject} on my ${model.name}?`;
 const summary = picker.querySelector('#summary');
 const note = state.selected.has('reset')
  ? '<p class="service-note">A device reset can erase your data. Back up your phone first. We’ll confirm the reset with you before starting.</p>' : '';
 summary.innerHTML = note + `<a class="button orange book-button" href="${whatsapp(message)}" target="_blank" rel="noopener">Enquire for a price</a>`;
 announce(repairs.length ? repairs.join(', ') + ' selected.' : 'Enquire on WhatsApp for a repair price.');
}
document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{if(b.dataset.step==='brand'){state.brand=null;state.model=null;state.selected.clear()}else if(b.dataset.step==='model'){state.model=null;state.selected.clear()}render()});
fetch('repair-options.json?v=enquiry-1').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{state.models=d.models;render()}).catch(()=>{picker.innerHTML=`<p class="empty">The repair list couldn’t load. <button onclick="location.reload()">Try again</button>, or <a href="${whatsapp('Hi UK Telecom, I would like to enquire about a phone repair.')}" target="_blank" rel="noopener">message us on WhatsApp</a>.</p>`;picker.setAttribute('aria-busy','false')});
const modelContext=document.modelContext;
if(modelContext?.registerTool){
 const register=tool=>{try{Promise.resolve(modelContext.registerTool(tool)).catch(()=>{})}catch{}};
 register({name:'get_repair_catalogue',description:'Read available phone models and repairs in the UK Telecom picker.',inputSchema:{type:'object',properties:{brand:{type:'string',enum:['Apple','Samsung','Google']}},additionalProperties:false},annotations:{readOnlyHint:true},execute:input=>{if(input?.brand&&!['Apple','Samsung','Google'].includes(input.brand))throw Error('Unknown brand');return state.models.filter(m=>!input?.brand||m.brand===input.brand).map(m=>({id:m.id,brand:m.brand,name:m.name,repairs:m.repairs.map(r=>({id:r.id,name:definitions[r.id]?.[0],screenOptions:r.options?.map(({id,name})=>({id,name}))}))}))}});
 register({name:'stage_repair_enquiry',description:'Select a phone and repairs in the visible picker. Does not open WhatsApp or send a message.',inputSchema:{type:'object',properties:{modelId:{type:'string'},repairIds:{type:'array',items:{type:'string'}},diagnosis:{type:'boolean'}},required:['modelId','repairIds'],additionalProperties:false},execute:input=>{const m=state.models.find(m=>m.id===input?.modelId);if(!m||!Array.isArray(input.repairIds)||input.repairIds.some(id=>!m.repairs.some(r=>r.id===id)))throw Error('Choose a listed model and valid repair IDs');state.model=m;state.brand=m.brand;state.screenOption=null;state.selected=new Set(input.repairIds);state.diagnosis=!!input.diagnosis;render();return{model:m.name,repairs:[...state.selected],whatsappLink:document.querySelector('.book-button').getAttribute('href')}}});
}
// Offer a free diagnosis once per browser-tab session, five seconds after arrival.
const diagnosisDialog=document.querySelector('#diagnosis-dialog');
const diagnosisForm=document.querySelector('#diagnosis-form');
function diagnosisEnquiry(name,phone,email){return `Hi UK Telecom, I'd like a diagnosis for my phone.\n\nName: ${name.trim()}\nPhone: ${phone.trim()}\nEmail: ${email.trim()}\n\nPlease let me know when I can bring it in.`}
let diagnosisPreviouslyShown=false;
try{diagnosisPreviouslyShown=sessionStorage.getItem('uktelecom-diagnosis-shown')==='1'}catch{}
if(!diagnosisPreviouslyShown)setTimeout(function showDiagnosis(){
 if(document.documentElement.classList.contains('intro-scroll-locked')||document.querySelector('.hero')?.dataset.scrollState==='playing'){setTimeout(showDiagnosis,750);return}
 diagnosisDialog.showModal();
 try{sessionStorage.setItem('uktelecom-diagnosis-shown','1')}catch{}
},5000);
diagnosisDialog.querySelector('.diagnosis-close').onclick=()=>diagnosisDialog.close();
diagnosisDialog.addEventListener('click',e=>{if(e.target===diagnosisDialog){const r=diagnosisDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)diagnosisDialog.close()}});
diagnosisForm.addEventListener('submit',()=>{
 document.querySelector('#diagnosis-message').value=diagnosisEnquiry(document.querySelector('#diagnosis-name').value,document.querySelector('#diagnosis-phone').value,document.querySelector('#diagnosis-email').value);
 diagnosisDialog.close();
});
