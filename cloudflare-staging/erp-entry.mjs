import {mountKeys,securityPanel,keyRequest} from './passkeys-ui.mjs';
let expiryTimer,monitor;
import {mountERP} from './erp-admin.mjs';
const root=document.getElementById('erp');
const element=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
async function session(){
 const response=await fetch('/api/staging/session',{credentials:'same-origin',cache:'no-store'});
 if([401,403].includes(response.status))throw Object.assign(Error('session denied'),{revoked:true});
 const result=await response.json();
 if(!response.ok||result.success!==true)throw Error('session unavailable');
 return result;
}
async function start(){
 clearTimeout(expiryTimer);monitor=null;
 const state=await session();
 if(state.active){
  await mountERP(root,{getWriteHeaders:async()=>{
   const current=await session();
   if(!current.active){await start();throw Error('MFA required');}
   return {'x-erp-write':'1'};
  }});
  if(state.passkeys){
   securityPanel(root,state);
   // A timer is only a prompt to revalidate. Preserve the current DOM on renewal.
   let expires=state.expires;
   async function check(){
    if(monitor!==check)return;
    try{
     const next=await session();
     if(monitor!==check)return;
     if(!next.active){root.replaceChildren();await start();return}
     expires=next.expires;
    }catch(error){
     if(monitor!==check)return;
     if(error.revoked||Date.now()>=expires*1000){failed();return}
    }
    schedule();
   }
   function schedule(){
    expiryTimer=setTimeout(check,Math.max(1000,Math.min(expires*1000-Date.now(),60000)));
   }
   monitor=check;schedule();
  }
  return;
 }
 const section=element('section'),heading=element('h1','Vérification de sécurité'),message=element('p');
 message.textContent=state.stepUpAvailable?'Confirmez votre identité avec le code de votre application d’authentification pour accéder à la gestion.':'Terminez la double authentification avec votre clé d’accès personnelle.';
 section.append(heading,message);
 if(state.stepUpAvailable){
  const form=element('form'),label=element('label','Code à 6 chiffres'),input=element('input'),submit=element('button','Vérifier et ouvrir la gestion'),status=element('p');
  input.type='text';input.inputMode='numeric';input.autocomplete='one-time-code';input.pattern='[0-9]{6}';input.maxLength=6;input.required=true;input.name='code';
  label.append(input);submit.type='submit';status.setAttribute('role','status');form.append(label,submit,status);section.append(form);
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(submit.disabled||!/^\d{6}$/.test(input.value))return;
   submit.disabled=true;status.textContent='Vérification…';
   try{
    const response=await fetch('/api/staging/step-up',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json','x-erp-write':'1'},body:JSON.stringify({code:input.value})});
    input.value='';const result=await response.json();
    if(response.ok&&result.success===true){await start();return;}
    status.textContent=response.status===429?'Trop de tentatives. Patientez cinq minutes avant de réessayer.':response.status===503?'La vérification est momentanément indisponible.':'Code refusé ou déjà utilisé. Saisissez un nouveau code.';
   }catch{input.value='';status.textContent='Vérification non confirmée. Réessayez.';}finally{submit.disabled=false;}
  });
 }
 if(state.passkeys)mountKeys(section,state,start);
 root.replaceChildren(section);
}
document.querySelector('.top a')?.addEventListener('click',async event=>{
 event.preventDefault();root.textContent='Déconnexion…';
 try{await keyRequest('logout',{})}finally{location.assign('/cdn-cgi/access/logout')}
});
function failed(){
 clearTimeout(expiryTimer);monitor=null;
 const link=element('a','Se reconnecter à Cloudflare Access');link.href='/cdn-cgi/access/logout';
 root.replaceChildren(element('p','Session expirée ou compte non autorisé. Pour une première connexion, demandez une invitation à la direction.'),link);
}
start().catch(failed);
