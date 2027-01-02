// Commercial quantities use 30-egg crates; the API retains exact integer eggs.
export function commercialCaisses(eggs){
 if(!Number.isSafeInteger(eggs)||eggs<0)return '—';
 const whole=Math.floor(eggs/30),rest=eggs%30;
 return (rest?whole+' + '+rest+'/30':String(whole))+' caisse'+(eggs===30?'':'s');
}
export function handoverEggs(value,remaining){
 if(typeof value!=='string'||!value.trim()||!Number.isSafeInteger(remaining)||remaining<=0)return null;
 const count=Number(value),exact=count*30,eggs=Math.round(exact);
 if(!Number.isFinite(count)||!Number.isSafeInteger(eggs)||eggs<=0||eggs>remaining||Math.abs(exact-eggs)>1e-7)return null;
 if(remaining%30===0&&!Number.isSafeInteger(count))return null;
 return eggs;
}
export function mountHandover(root,{getWriteHeaders,order,onDone,depot=false,director=false}={}){
 const form=document.createElement("form"),status=document.createElement("p");status.setAttribute("role","status");
 const inputs={};
 const fields={order_id:"Référence de commande",caisses:"Quantité remise (caisses)",recipient:"Réceptionnaire",proof_ref:"Référence de la facture signée / preuve de remise"};
 for(const [name,label] of Object.entries(fields)){
 const wrapper=document.createElement("label"),input=document.createElement("input");wrapper.textContent=label;input.name=name;input.required=true;
 if(name==="caisses"){input.type="number";input.min="1";input.step="1";}else input.maxLength=name==="recipient"?200:name==="proof_ref"?256:128;
 if(name==='order_id'){input.type='hidden';wrapper.hidden=!order;if(order){input.value=order.id;wrapper.textContent='Commande : '+(order.display_reference||'Commande sélectionnée');wrapper.style.display='block';input.readOnly=true}}
 inputs[name]=input;
 if(order&&name==='caisses'){const remaining=order.eggs-order.delivered_eggs;input.max=String(remaining/30);input.value=input.max;input.step=remaining%30?'any':'1';input.min=remaining%30?String(1/30):'1'}
 wrapper.append(input);form.append(wrapper);
 }
 const signed=document.createElement("input"),signedLabel=document.createElement("label");signed.type="checkbox";signed.name="signed_invoice_confirmed";signed.required=true;signedLabel.append(signed,document.createTextNode(" Je confirme la remise réelle et la signature sur la facture ou le justificatif de livraison."));form.append(signedLabel);
 const button=document.createElement("button");button.textContent="Valider la remise au client";button.type="submit";form.append(button,status);
 let pending=null;
 let releasing=false,selection=null,search='',offset=0,seq=0;
 const node=(t,s)=>{const n=document.createElement(t);if(s!==undefined)n.textContent=s;return n};
 const picker=node('section'),searchForm=node('form'),label=node('label','Client, numéro de facture ou commande'),query=node('input'),find=node('button','Rechercher'),results=node('div'),prev=node('button','Précédent'),next=node('button','Suivant');query.type='search';query.maxLength=128;label.append(query);find.type='submit';prev.type=next.type='button';searchForm.append(label,find);
 const pages=node('div');pages.className='ux-pagination';pages.append(prev,next);
 results.className='v22-dispatch';picker.className='ux-dispatch';picker.append(node('h2','Commandes intégralement réglées'),searchForm,results,pages);
 if(order){inputs.recipient.value=order.customer_name||'';inputs.proof_ref.value=order.invoice_reference||'';}
 const cache=getWriteHeaders?.recovery;
 const save=()=>cache?.write('handover',{id:inputs.order_id.value,qty:inputs.caisses.value,recipient:inputs.recipient.value,proof:inputs.proof_ref.value,
  reference:order?.display_reference||selection?.display_reference,remaining:order?order.eggs-order.delivered_eggs:selection?.remaining_eggs,pending});
 const autosave=()=>{if(cache&&!pending&&inputs.order_id.value)save().catch(cache.draftFailure);};
 form.addEventListener('input',autosave);
 const choose=row=>{selection=row;signed.checked=false;inputs.recipient.value=row.customer_name||'';inputs.proof_ref.value=row.invoice_reference||'';inputs.order_id.value=row.id;inputs.caisses.max=String(row.remaining_eggs/30);inputs.caisses.value=inputs.caisses.max;inputs.caisses.step=row.remaining_eggs%30?'any':'1';inputs.caisses.min=row.remaining_eggs%30?String(1/30):'1';status.textContent=row.display_reference+' · '+row.customer_name+' · '+commercialCaisses(row.remaining_eggs)+' à remettre';button.disabled=false;};
 const preview=node('section'),stats=node('section'),history=node('button','Historique des remises'),feedback=node('p');
 let past=false;
 feedback.setAttribute('role','status');stats.className='erp-kpis';
 history.type='button';
 if(depot){
  picker.prepend(stats);searchForm.append(history);picker.insertBefore(feedback,results);
  history.onclick=()=>{
   if(releasing||pending)return;
   past=!past;history.textContent=past?'Commandes à remettre':'Historique des remises';
   picker.querySelector('h2').textContent=past?'Historique des remises':'Commandes intégralement réglées';
   feedback.textContent='';resetPreview();load(0);
  };
 }
 function units(eggs){
  return Number.isSafeInteger(eggs)&&eggs>0&&eggs%30?
   (eggs>=30?commercialCaisses(eggs-eggs%30)+' + ':'')+(eggs%30)+' œuf'+(eggs%30===1?'':'s'):commercialCaisses(eggs);
 }
 function metrics(s){
  if(!s||!depot)return;
  stats.replaceChildren();
  for(const [key,value] of [['Commandes à remettre',s.waiting],['Commandes remises',s.delivered],['Stock disponible',units(s.available)],['Quantité réservée',units(s.reserved)]]){
   const card=node('article');card.append(node('p',key),node('strong',value));stats.append(card);
  }
 }
 async function delivered(row,action){
  const headers=new Headers(await getWriteHeaders());headers.set('Content-Type','application/json');
  const r=await fetch('/api/admin/depot?action=original',{method:'POST',headers,credentials:'same-origin',cache:'no-store',redirect:'error',
   body:JSON.stringify({invoice:row.invoice_id,requestId:crypto.randomUUID(),action})});
  if(!r.ok||r.headers.get('content-type')!=='application/pdf')throw Error();
  const bytes=new Uint8Array(await r.arrayBuffer());
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==r.headers.get('x-sha256'))throw Error();
  const {openPdfPreview}=await import('../verification/pdf-preview.mjs');
  await openPdfPreview(document.body,()=>bytes,row.invoice_reference+'.pdf',{title:'Facture acquittée · '+row.invoice_reference});
 }
 const recover='Remise enregistrée. Ouvrez l’historique pour réimprimer la facture sans refaire la remise.';

 let current='',version=0;
 function resetPreview(){
  current='';version++;preview.replaceChildren();
 }
 async function original(row){
  const r=await fetch('/api/admin/depot?'+new URLSearchParams({invoice:row.invoice_id}),{cache:'no-store',credentials:'same-origin',redirect:'error'});
  if(!r.ok||r.headers.get('content-type')!=='application/pdf'||r.headers.get('x-sha256')!==row.sha256)throw Error();
  const bytes=new Uint8Array(await r.arrayBuffer());
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==row.sha256)throw Error();
  return bytes;
 }
 async function display(row){
  if(!row){resetPreview();return}
  if(current===row.sha256)return;
  current=row.sha256;
  const stamp=++version,body=node('div'),title=node('strong',row.depot_reference+' · '+row.customer_name);
  preview.replaceChildren(title,node('p','Chargement de la facture…'));
  try{
   const {renderPdfPreview}=await import('../verification/pdf-preview.mjs');
   if(stamp!==version)return;
   await renderPdfPreview(await original(row),body);
   if(stamp===version)preview.replaceChildren(title,body);
  }catch{if(stamp===version){current='';preview.replaceChildren(node('p','Aperçu indisponible. Nouvelle tentative au prochain relevé.'))}}
 }
 async function load(n,quiet=false){if(pending||releasing)return;const token=++seq;selection=null;inputs.order_id.value='';inputs.caisses.value='';inputs.caisses.removeAttribute('max');button.disabled=true;prev.disabled=next.disabled=true;if(!quiet)results.replaceChildren(node('p','Chargement…'));try{const r=await fetch('/api/admin/handover?'+new URLSearchParams({q:search,offset:String(n),...(past?{history:'1'}:{})}),{credentials:'same-origin',cache:'no-store'});const d=await r.json();if(!r.ok||!d.success||!Array.isArray(d.rows))throw Error();if(token!==seq)return;offset=n;metrics(d.summary);results.replaceChildren();form.hidden=depot;if(depot)void display(d.rows.find(r=>r.validated));for(const row of d.rows){
  if(past){
   const card=node('article'),again=node('button','Réimprimer'),msg=node('p');
   again.className='erp-primary';again.type='button';again.onclick=async()=>{
    if(again.disabled)return;
    again.disabled=true;msg.textContent='';
    try{await delivered(row,'reprint')}catch{msg.textContent='Original indisponible. Réessayez ou contactez la Direction si le problème persiste.'}
    finally{again.disabled=false}
   };
   const date=new Date(row.handed_at.replace(' ','T')+'Z').toLocaleString('fr-FR',{timeZone:'America/Port-au-Prince'});
   card.append(node('strong',row.invoice_reference+' · '+row.customer_name),node('p',commercialCaisses(row.eggs)+' · Payée et remise'),node('p',date+' · Haïti'),again,msg);
   results.append(card);continue;
  }
  if(row.validated){
   const card=node('article'),confirm=node('button','Valider et imprimer');
   const date=new Date(row.validated).toLocaleString('fr-FR',{timeZone:'America/Port-au-Prince'});
   const view=node('button','Consulter');
   view.type=confirm.type='button';confirm.className='erp-primary';
   card.append(node('strong',row.invoice_reference+' · '+row.customer_name),
    node('p',commercialCaisses(row.remaining_eggs)+' · '+(row.handover_mode==='delivery'?'Livraison':'Retrait')+' · Payée — En attente de remise'),
    node('p',date+' · Caisse · '+row.cashier_name),view);
   view.onclick=()=>display(row);
   const id=crypto.randomUUID(),msg=node('p');
   confirm.onclick=async()=>{
    if(releasing||confirm.disabled||!window.confirm('Confirmez la remise physique de '+commercialCaisses(row.remaining_eggs)+' à '+row.customer_name+' ('+row.invoice_reference+').'))return;
    confirm.disabled=true;releasing=true;++seq;
    try{
     const headers=new Headers(await getWriteHeaders());headers.set('Content-Type','application/json');
     const res=await fetch('/api/admin/handover',{method:'POST',headers,body:JSON.stringify({id,order_id:row.id,eggs:row.remaining_eggs,recipient:row.customer_name,proof_ref:row.invoice_reference,confirmed:true})});
     if(!res.ok||!(await res.json()).success)throw Error();
     releasing=false;resetPreview();feedback.textContent='Remise physique enregistrée.';
     await load(0);
     try{await delivered(row,'print')}catch{feedback.textContent=recover}
    }catch{msg.textContent='Réponse non confirmée. Vérifiez l’historique avant de réessayer.';confirm.disabled=false}finally{releasing=false}
   };
   if(row.splittable&&row.remaining_eggs>30){
    const part=node('button','Remise partielle');part.type='button';
    part.onclick=()=>{if(!pending){form.hidden=false;choose(row);autosave()}};
    card.append(part);
   }
   card.append(confirm,msg);results.append(card);continue;
  }
  const b=node('button',(row.invoice_reference||row.display_reference)+' · '+row.customer_name+' · '+commercialCaisses(row.remaining_eggs)+' · '+(row.handover_mode==='delivery'?'Livraison':'Retrait'));b.type='button';
  b.replaceChildren(node('strong',row.invoice_reference||row.display_reference),node('span',row.customer_name),node('strong',commercialCaisses(row.remaining_eggs)),node('span',row.handover_mode==='delivery'?'Livraison':'Retrait'));
  b.onclick=()=>{if(!pending){form.hidden=false;choose(row);autosave();}};results.append(b)}if(!d.rows.length)results.append(node('p',past?'Aucune remise trouvée.':'Aucune commande éligible à la remise.'));prev.disabled=n===0;next.disabled=d.nextOffset!==n+50;}catch{if(token===seq){resetPreview();results.replaceChildren(node('p','Liste indisponible. Réessayez.'));}}}
 searchForm.onsubmit=e=>{e.preventDefault();search=query.value.trim();load(0)};prev.onclick=()=>load(Math.max(0,offset-50));next.onclick=()=>load(offset+50);
 form.addEventListener("submit",async e=>{
 e.preventDefault();if(button.disabled)return;
 if(typeof getWriteHeaders!=="function"){status.textContent="Session sécurisée non configurée.";return;}
 const payload=Object.fromEntries(new FormData(form));const remaining=order?order.eggs-order.delivered_eggs:selection?.remaining_eggs;payload.eggs=handoverEggs(payload.caisses,remaining);delete payload.caisses;
 if(!signed.checked||!payload.order_id||!Number.isSafeInteger(payload.eggs)||payload.eggs<=0 ){status.textContent="Vérifiez la quantité en caisses à remettre.";return;}
 const key=JSON.stringify(payload);
 if(pending&&pending.key!==key){status.textContent="Une remise précédente reste à vérifier. Réessayez avec les mêmes données.";return;}
 pending??={key,id:crypto.randomUUID()};button.disabled=true;
 try{
 const headers=new Headers(await getWriteHeaders());await save();headers.set("Content-Type","application/json");
 const response=await fetch("/api/admin/handover",{method:"POST",credentials:"same-origin",headers,body:JSON.stringify({...payload,id:pending.id})});
 const result=await response.json();if(!response.ok||result.success!==true){
 const messages={signed_valid_invoice_required:"La facture de remise doit être authentifiée et valide. Revenez au dossier de la commande pour autoriser la remise.",handover_not_confirmed:"Remise non enregistrée : contrôle de paiement, de stock ou de facture. Vérifiez le dossier avant de réessayer.",handover_unavailable:"Service de remise indisponible. Réessayez sans modifier les données."};
 status.textContent=messages[result.error]||(response.status===403?"Session MFA ou droit de remise requis.":"Remise non confirmée. Vérifiez la commande ou réessayez sans modifier les données.");return;
 }
 status.textContent="Remise enregistrée : "+(result.handover.display_reference||'confirmée');cache?.clear('handover');pending=null;form.reset();if(onDone)await onDone();else if(!order)await load(offset);
 }catch{status.textContent="Remise non confirmée. Vérifiez la commande ou réessayez sans modifier les données.";}finally{button.disabled=!order&&!selection;}
 });root.replaceChildren(...(order?[form]:[picker,form]));if(depot&&!order){
  form.hidden=true;root.append(preview);
  const refresh=async()=>{
   if(!picker.isConnected)return;
   if(document.hidden)resetPreview();
   if(!document.hidden&&!pending&&!selection&&!releasing&&form.hidden&&!picker.contains(document.activeElement)&&!document.querySelector('dialog[open]'))await load(offset,true);
   setTimeout(refresh,5000);
  };
  setTimeout(refresh,5000);
 }
 if(!cache){if(!order)load(0);return;}
 button.disabled=true;
 cache.read('handover').then(draft=>{
  if(!draft||order&&draft.id!==order.id){
   if(order)button.disabled=false;else load(0);
   return;
  }
  if(!order)choose({id:draft.id,display_reference:draft.reference||draft.id,customer_name:draft.recipient,remaining_eggs:draft.remaining});
  inputs.caisses.value=draft.qty;inputs.recipient.value=draft.recipient;inputs.proof_ref.value=draft.proof;
  signed.checked=false;pending=draft.pending;button.disabled=false;
  status.textContent=(draft.reference||draft.id)+' · '+(pending?'Remise à vérifier. Réessayez avec les mêmes données.':'Remise reprise. Vérifiez la commande et la signature.');
 }).catch(cache.draftFailure);
}
