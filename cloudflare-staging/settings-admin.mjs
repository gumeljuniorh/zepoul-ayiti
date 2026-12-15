import {reservationSettings} from './operations-ui.mjs';
import {renderOfficialMarks} from './official-marks-admin.mjs';
const el=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e};
const label=(text,input)=>{const l=el('label',text);l.append(input);return l};
const api='/api/admin/settings';
export async function renderSettings(root,{getWriteHeaders}={}){
 const status=el('p','Chargement…');status.setAttribute('role','status');root.classList.add('zp-admin-workspace');root.replaceChildren(el('h2','Paramètres'),el('p','Configuration de l’ERP staging. Les documents et transactions historiques ne sont jamais recalculés.'),status);
 try{
 const r=await fetch(api,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok||!d.success||!d.defaults)throw Error();
 const settings=d.defaults;status.textContent='Version '+settings.revision;
 const section=el('section');section.className='zp-admin-card';section.append(el('h3','Configuration actuelle'),el('p','Devise opérationnelle : HTG · Une caisse = 30 œufs.'),el('p','Tarif par caisse : '+(settings.quotePriceCentimes===null?'Non configuré':(settings.quotePriceCentimes/100).toFixed(2)+' HTG')+' · Vérification par défaut : '+settings.verifyMonths+' mois.'));
 const form=el('form'),months=el('select'),price=el('input'),reason=el('input'),save=el('button','Appliquer les paramètres'),message=el('p');message.setAttribute('role','alert');
 for(const v of [1,3,6,9,18]){const o=el('option',v+' mois');o.value=String(v);months.append(o)}months.value=String(settings.verifyMonths);months.name='verifyMonths';
 price.type='text';price.inputMode='decimal';price.maxLength=10;price.name='quotePrice';price.value=settings.quotePriceCentimes===null?'':(settings.quotePriceCentimes/100).toFixed(2);
 reason.required=true;reason.maxLength=128;reason.name='reason';save.type='submit';
 form.append(el('h3','Tarif commercial et durée de vérification'),label('Durée de vérification par défaut',months),label('Tarif officiel par caisse (HTG)',price),el('p','Le tarif enregistré est obligatoire pour les nouveaux devis et commandes. Il ne peut pas être modifié dans les formulaires commerciaux. Un tarif vide bloque les nouvelles créations. Les documents et commandes existants conservent leurs prix.'),label('Motif de modification',reason),save,message);
 const editor=el('details');editor.className='zp-stock-form';editor.append(el('summary','Modifier le tarif et la durée de vérification'),form);root.append(section,editor);
 // Attach the settings submit handler before asynchronous secondary panels load.
 if(typeof getWriteHeaders!=='function'){for(const x of [months,price,reason,save])x.disabled=true;return}
 let pending=null;
 form.onsubmit=async e=>{e.preventDefault();if(save.disabled)return;const match=/^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(price.value.trim()),p=price.value===''?null:match?Number(match[1])*100+Number((match[2]||'').padEnd(2,'0')):NaN;
 if(p!==null&&(!Number.isSafeInteger(p)||p<=0)||!reason.value.trim()){message.textContent='Vérifiez le prix exact et le motif.';return}
 const data={revision:settings.revision,verifyMonths:Number(months.value),quotePriceCentimes:p,reason:reason.value.trim()},signature=JSON.stringify(data);if(pending?.signature!==signature)pending={signature,id:crypto.randomUUID()};save.disabled=true;
 try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const res=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...data,requestId:pending.id})}),result=await res.json();if(!res.ok||!result.success)throw Error(res.status===409?'Version modifiée. Rouvrez les paramètres avant de réessayer.':'Enregistrement non confirmé.');await renderSettings(root,{getWriteHeaders});root.prepend(el('p','Paramètres enregistrés.'))}catch(e){message.textContent=e.message}finally{save.disabled=false}
 };
 const panel=(title)=>{const d=el('details'),content=el('div');d.className='erp-report-detail';d.append(el('summary',title),content);root.append(d);return content};
 await reservationSettings(panel('Réservations et retours'),getWriteHeaders,()=>renderSettings(root,{getWriteHeaders}));
 await renderOfficialMarks(panel('Signature et cachet institutionnels'),{getWriteHeaders});
 if(root.isConnected)await renderPriceDelegation(panel('Délégation du tarif commercial'),getWriteHeaders);
 }catch{status.textContent='Paramètres indisponibles ou accès non autorisé.'}
}

const tariffApi='/api/admin/pricing';
async function pricingCall(query='',body,headersForWrite){
 const headers=new Headers(body?await headersForWrite():undefined);
 if(body)headers.set('content-type','application/json');
 const r=await fetch(tariffApi+query,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers,...(body?{body:JSON.stringify(body)}:{})});
 const d=await r.json();if(!r.ok||!d.success)throw Error(r.status===409?'Les données ont changé. Actualisez avant de réessayer.':r.status===403?'Autorisation refusée.':'Opération non confirmée.');return d;
}
export async function renderPricing(root,{getWriteHeaders}={}){
 root.replaceChildren(el('h2','Tarif commercial'),el('p','Le prix par caisse s’applique aux nouvelles commandes et aux nouveaux devis. Les prix historiques ne changent pas.'));
 const message=el('p','Chargement…');message.setAttribute('role','status');root.append(message);
 try{
  const {defaults}=await pricingCall();
  const form=el('form'),price=el('input'),reason=el('input'),save=el('button','Valider le tarif de vente');
  price.name='delegatedPrice';price.inputMode='decimal';price.required=true;price.maxLength=10;price.value=defaults.quotePriceCentimes===null?'':(defaults.quotePriceCentimes/100).toFixed(2);
  reason.required=true;reason.maxLength=128;save.type='submit';save.disabled=typeof getWriteHeaders!=='function';
  form.append(label('Tarif officiel par caisse (HTG)',price),label('Motif de modification',reason),save);root.append(form);message.textContent='Version '+defaults.revision;
  let pending;
  form.onsubmit=async e=>{e.preventDefault();if(save.disabled)return;const m=/^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(price.value.trim()),p=m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):0;if(!p||!reason.value.trim()){message.textContent='Prix positif et motif obligatoires.';return}
   const payload={action:'set',revision:defaults.revision,quotePriceCentimes:p,reason:reason.value.trim()},fingerprint=JSON.stringify(payload);if(pending?.fingerprint!==fingerprint)pending={fingerprint,id:crypto.randomUUID()};
   save.disabled=true;try{await pricingCall('',{...payload,requestId:pending.id},getWriteHeaders);await renderPricing(root,{getWriteHeaders});root.prepend(el('p','Tarif enregistré.'))}catch(e){message.textContent=e.message}finally{save.disabled=false}
  };
 }catch(e){message.textContent=e.message}
}
async function renderPriceDelegation(root,getWriteHeaders){
 const section=el('section'),message=el('p','Chargement…');section.append(el('h3','Délégation du tarif commercial'),el('p','Autorisez nominativement un collaborateur à changer uniquement le tarif. Aucun autre droit administratif ne lui est accordé.'),message);root.append(section);
 try{
  const {staff}=await pricingCall('?delegates=1');message.textContent=staff.length?'':'Aucun collaborateur éligible.';
  for(const row of staff){
   const form=el('form'),reason=el('input'),save=el('button',row.enabled?'Retirer le droit':'Autoriser le tarif'),status=el('p');
   reason.required=true;reason.maxLength=128;save.type='submit';save.disabled=typeof getWriteHeaders!=='function';
   form.append(el('p',row.display_name+' · '+row.role+' · '+(row.enabled?'Autorisé':'Non autorisé')),label('Motif',reason),save,status);section.append(form);
   let pending;
   form.onsubmit=async e=>{e.preventDefault();if(save.disabled||!reason.value.trim())return;const payload={action:'delegate',targetId:row.id,revision:row.revision,enabled:!row.enabled,reason:reason.value.trim()},fingerprint=JSON.stringify(payload);if(pending?.fingerprint!==fingerprint)pending={fingerprint,id:crypto.randomUUID()};save.disabled=true;try{await pricingCall('',{...payload,requestId:pending.id},getWriteHeaders);section.remove();await renderPriceDelegation(root,getWriteHeaders)}catch(e){status.textContent=e.message}finally{save.disabled=false}};
  }
 }catch(e){message.textContent=e.message}
}
