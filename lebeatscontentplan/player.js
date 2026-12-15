'use strict';
(()=>{
const q=s=>document.querySelector(s);
const gate=q('#gate'),note=q('#note');
const getKey=async code=>crypto.subtle.importKey('raw',Uint8Array.from(atob(code.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0)),'AES-GCM',false,['decrypt']);
async function read(id,key){
 const r=await fetch('./'+id+'.bin');
 if(!r.ok)throw Error('unavailable');
 const b=await r.arrayBuffer();
 return crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12),additionalData:new TextEncoder().encode(id)},key,b.slice(12));
}
async function unlock(code){
 if(!code){gate.hidden=false;note.textContent='This plan is private. Open the complete link you received.';return}
 try{
   const key=await getKey(code);
   const plan=await read('plan',key);
   const template=document.createElement('template');
   template.innerHTML=new TextDecoder().decode(plan);
   q('#lock').replaceWith(template.content);
   document.title='Behind LEB EATS | A documentary series with Dan';
   run(key);
 }catch(e){
   gate.hidden=false;note.textContent=e.message==='unavailable'||e instanceof TypeError?'Couldn’t load the plan. Check your connection and try again.':'This key didn’t open the plan. Check the full link and try again.';
 }
}
gate.onsubmit=e=>{e.preventDefault();const code=q('#key').value.trim().split('#').pop();q('#key').value='';history.replaceState(null,'','#'+encodeURIComponent(code));unlock(code)};
window.addEventListener('hashchange',()=>location.reload());
unlock(location.hash.slice(1));
function run(key){
 const dialog=q('dialog'),v=q('video'),status=q('#playerStatus'),retry=q('#retry'),title=q('#playerTitle');
 const cache=new Map();
 function resource(id,type){
   if(!cache.has(id))cache.set(id,read(id,key).then(data=>URL.createObjectURL(new Blob([data],{type}))).catch(e=>{cache.delete(id);throw e}));
   return cache.get(id);
 }
 let ticket=0, current;
 const error=()=>{status.textContent='Couldn’t load this film.';retry.hidden=false;v.hidden=true};
 async function play(button){
   const id=button.dataset.film,now=++ticket;current=button;
   title.textContent=button.dataset.title;
   v.hidden=true;retry.hidden=true;status.textContent='Loading film…';
   if(!dialog.open)dialog.showModal();
   document.body.classList.add('watching');
   v.muted=id==='04';v.poster=button.querySelector('img').src;
   try{
     const src=await resource(id,'video/mp4');
     if(now!==ticket)return;
     v.onerror=error;v.src=src;v.hidden=false;
     status.textContent=id==='04'?'Silent studio edit':'';
     try{await v.play()}catch(e){if(now===ticket&&e.name!=='AbortError'){if(e.name==='NotAllowedError')status.textContent='Tap play to start.';else error()}}
   }catch(e){if(now===ticket)error()}
 }
 q('#close').onclick=()=>dialog.close();
 retry.onclick=()=>play(current);
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 dialog.addEventListener('close',()=>{
   ++ticket;v.onerror=null;v.pause();v.removeAttribute('src');v.load();document.body.classList.remove('watching');
 });
 document.querySelectorAll('[data-film]').forEach(b=>b.onclick=()=>play(b));
 document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{const t=q('#'+b.dataset.jump);t.focus({preventScroll:true});t.scrollIntoView({block:'start'})});
 const save=q('#pdf');
 save.onclick=async()=>{
  save.disabled=true;save.textContent='Loading…';
  try{const a=document.createElement('a');a.href=await resource('document','application/pdf');a.download='LEB EATS Social Plan.pdf';document.body.append(a);a.click();a.remove();save.textContent='PDF'}catch{save.textContent='Retry PDF'}finally{save.disabled=false}
 };
}
})();
