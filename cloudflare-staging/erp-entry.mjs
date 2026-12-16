import {mountKeys,securityPanel,keyRequest} from './passkeys-ui.mjs';
let expiryTimer,generation=0,loggingOut=false,connectionNotice;
import {mountERP} from './erp-admin.mjs';
const root=document.getElementById('erp');
const element=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
async function session(){
 const response=await fetch('/api/staging/session',{credentials:'same-origin',cache:'no-store'});
 if(response.status===401||response.status===403){const e=Error('access denied');e.denied=true;throw e;}
 const result=await response.json();
 if(!response.ok||result.success!==true)throw Error('session unavailable');
 return result;
}
function showConnectionNotice(){if(!document.body)return;connectionNotice??=element('p','');connectionNotice.setAttribute('role','status');connectionNotice.style.cssText='position:fixed;bottom:16px;left:16px;right:16px;z-index:1000;padding:12px;background:#fff4d6;color:#583b00;border:1px solid #e4c778';connectionNotice.textContent='Connexion momentanément indisponible. Vos saisies restent ouvertes ; les opérations nécessitent une vérification de session.';if(!connectionNotice.isConnected)document.body.append(connectionNotice);}
function clearConnectionNotice(){connectionNotice?.remove();connectionNotice=null;}
async function start(){
 if(loggingOut)return;
 const run=++generation;
 clearTimeout(expiryTimer);
 const state=await session();
 if(run!==generation)return;
 if(state.active){
  let knownExpiry=Number(state.expires)*1000,failures=0,inFlight=null;
  const verifyCurrent=()=>{if(inFlight)return inFlight;inFlight=(async()=>{try{const current=await session();if(run!==generation)throw Error('Session changed');if(!current.active){await start();throw Error('MFA required');}knownExpiry=Number(current.expires)*1000;failures=0;clearConnectionNotice();return current;}catch(e){if(run===generation){if(e.denied||Number.isFinite(knownExpiry)&&Date.now()>=knownExpiry)failed();else showConnectionNotice();}throw e;}})().finally(()=>{inFlight=null;});return inFlight;};
  await mountERP(root,{getWriteHeaders:async()=>{
   if(run!==generation)throw Error('Session changed');
   await verifyCurrent();
   if(run!==generation)throw Error('Session changed');
   return {'x-erp-write':'1'};
  }});
  if(run!==generation)return;
  if(state.passkeys){
   if(!/^#verify=[a-f0-9]{64}$/.test(location.hash))securityPanel(root,state);
   const scheduleExpiryCheck=current=>{
    if(run!==generation)return;
    const remaining=knownExpiry-Date.now();
    expiryTimer=setTimeout(async()=>{
     if(run!==generation)return;
     try{
      const next=await verifyCurrent();
      if(run!==generation)return;
      scheduleExpiryCheck(next);
     }catch{if(run===generation){failures++;scheduleExpiryCheck(current);}}
    },Math.max(1000,Math.min(Number.isFinite(remaining)&&remaining>0?remaining:60000,failures?Math.min(30000,2000*2**Math.min(failures,4)):60000)));
   };
   scheduleExpiryCheck(state);
  }
  return;
 }
 clearConnectionNotice();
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
 event.preventDefault();loggingOut=true;++generation;clearTimeout(expiryTimer);clearConnectionNotice();root.textContent='Déconnexion…';
 try{await keyRequest('logout',{})}finally{location.assign('/cdn-cgi/access/logout')}
});
function failed(){
 if(loggingOut)return;
 ++generation;clearTimeout(expiryTimer);clearConnectionNotice();
 const link=element('a','Se reconnecter à Cloudflare Access');link.href='/cdn-cgi/access/logout';
 root.replaceChildren(element('p','Session expirée ou compte non autorisé. Pour une première connexion, demandez une invitation à la direction.'),link);
}
start().catch(failed);
