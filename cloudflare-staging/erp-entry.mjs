import {mountKeys,securityPanel,keyRequest} from './passkeys-ui.mjs';
let expiryTimer,generation=0,loggingOut=false,connectionNotice;
import {mountERP} from './erp-admin.mjs';
const root=document.getElementById('erp');
const element=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
let activity=0,resume,forget;
for(const type of ['pointerdown','keydown','input','touchstart','wheel']){
 document.addEventListener?.(type,event=>{
  if(event.isTrusted&&!document.hidden)activity=Date.now();
 },{capture:true,passive:true});
}
const wake=()=>{if(!document.hidden)resume?.();else activity=0;};
document.addEventListener?.('visibilitychange',wake);
for(const name of ['focus','online','pageshow'])globalThis.addEventListener?.(name,wake);

async function session(renew=false,bootstrap=false){
 const response=await fetch('/api/staging/session',{credentials:'same-origin',cache:'no-store',signal:globalThis.AbortSignal?.timeout?.(15000),
  ...(bootstrap?{headers:{'x-erp-recovery':'1'}}:{}),
  ...(renew?{method:'POST',headers:{'content-type':'application/json','x-erp-write':'1','x-erp-activity':'1'},body:'{}'}:{})});
 if(response.redirected){const error=Error('Access');error.denied=true;throw error;}
 if(response.status===401||response.status===403){const e=Error('access denied');e.denied=true;throw e;}
 const result=await response.json();
 if(!response.ok||result.success!==true)throw Error('session unavailable');
 return result;
}
function showConnectionNotice(){if(!document.body)return;connectionNotice??=element('p','');connectionNotice.setAttribute('role','status');connectionNotice.style.cssText='position:fixed;bottom:16px;left:16px;right:16px;z-index:1000;padding:12px;background:#fff4d6;color:#583b00;border:1px solid #e4c778';connectionNotice.textContent='Connexion momentanément indisponible. Vos saisies restent ouvertes ; les opérations nécessitent une vérification de session.';if(!connectionNotice.isConnected)document.body.append(connectionNotice);}
function clearConnectionNotice(){connectionNotice?.remove();connectionNotice=null;}
function notice(text){
 if(!document.body)return;
 showConnectionNotice();connectionNotice.textContent=text;
}
const draftFailure=()=>notice('Sauvegarde locale indisponible. Gardez cet onglet ouvert et vérifiez le dossier avant de réessayer.');
async function recovery(secret){
 const raw=Uint8Array.from(secret.match(/../g),v=>parseInt(v,16));
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
 const prefix='erp:v1:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)).slice(0,12)).join('-')+':';
 const bytes=v=>new TextEncoder().encode(v);
 const versions=new Map(),memory=new Map();
 const bump=name=>{const n=(versions.get(name)||0)+1;versions.set(name,n);return n;};
 const clear=name=>{bump(name);memory.delete(name);sessionStorage.removeItem(prefix+name);};
 forget=()=>{for(const name of versions.keys())bump(name);memory.clear();
  for(const item of Object.keys(sessionStorage))if(item.startsWith('erp:v1:'))sessionStorage.removeItem(item);};
 return {
  clear,
  async read(name){
   if(memory.has(name))return memory.get(name);
   const saved=sessionStorage.getItem(prefix+name);
   if(!saved)return null;
   const [nonce,data]=JSON.parse(saved);
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(nonce),additionalData:bytes(name)},key,new Uint8Array(data));
   const {time,value}=JSON.parse(new TextDecoder().decode(plain));
   if(Date.now()-time>86400000){clear(name);return null;}
   return value;
  },
  async write(name,value){
   if(loggingOut)throw Error('Session changed');
   const n=bump(name),iv=crypto.getRandomValues(new Uint8Array(12));
   memory.set(name,value);
   const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(name)},key,bytes(JSON.stringify({time:Date.now(),value})));
   if(!loggingOut&&versions.get(name)===n)sessionStorage.setItem(prefix+name,JSON.stringify([[...iv],[...new Uint8Array(encrypted)]]));
  },draftFailure
 };
}
async function start(initial){
 if(loggingOut)return;
 const run=++generation;
 activity=0;resume=null;
 clearTimeout(expiryTimer);
 const state=initial?.success===true?initial:await session(false,true);
 if(run!==generation)return;
 clearConnectionNotice();
 if(state.active){
  let knownExpiry,failures=0,inFlight=null;
  const update=current=>{
   knownExpiry=Number(current.expires)*1000+(current.serverTime?Date.now()-current.serverTime*1000:0);
   clearConnectionNotice();
   if(knownExpiry-Date.now()<=180000)notice('Votre session expire dans moins de trois minutes. Une vérification de sécurité peut être nécessaire.');
  };
  update(state);
  const verifyCurrent=()=>{
   if(inFlight)return inFlight;
   const recent=activity&&!document.hidden&&Date.now()-activity<90000;
   const renew=!!(state.renewable&&recent&&knownExpiry-Date.now()<850000);
   const stamp=activity;
   inFlight=(async()=>{
    try{
     const current=await session(renew);
     if(run!==generation)throw Error('Session changed');
     if(!current.active){await start(current);throw Error('MFA required');}
     if(current.actor!==state.actor){failed();throw Error('Session changed');}
     if(renew&&stamp===activity)activity=0;
     failures=0;update(current);return current;
    }catch(e){
     if(run===generation){if(e.denied||Number.isFinite(knownExpiry)&&Date.now()>=knownExpiry)failed();else showConnectionNotice();}
     throw e;
    }
   })().finally(()=>{inFlight=null;});
   return inFlight;
  };
  resume=()=>verifyCurrent().catch(()=>{});
  const getWriteHeaders=async()=>{
   if(run!==generation)throw Error('Session changed');
   await verifyCurrent();
   if(run!==generation)throw Error('Session changed');
   return {'x-erp-write':'1'};
  };
  getWriteHeaders.actor=state.actor;
  if(state.recoveryKey)getWriteHeaders.recovery=await recovery(state.recoveryKey);
  if(run!==generation)return;
  await mountERP(root,{getWriteHeaders});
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
 event.preventDefault();loggingOut=true;try{forget?.()}catch{}++generation;clearTimeout(expiryTimer);clearConnectionNotice();root.textContent='Déconnexion…';
 try{await keyRequest('logout',{})}finally{location.assign('/cdn-cgi/access/logout')}
});
function failed(){
 if(loggingOut)return;
 ++generation;clearTimeout(expiryTimer);clearConnectionNotice();
 const link=element('a','Se reconnecter à Cloudflare Access');link.href=location.href;
 root.replaceChildren(element('p','Session expirée ou compte non autorisé. Pour une première connexion, demandez une invitation à la direction.'),link);
}
start().catch(failed);
