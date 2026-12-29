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
 async function load(n,quiet=false){if(pending||releasing)return;const token=++seq;selection=null;inputs.order_id.value='';inputs.caisses.value='';inputs.caisses.removeAttribute('max');button.disabled=true;prev.disabled=next.disabled=true;if(!quiet)results.replaceChildren(node('p','Chargement…'));try{const r=await fetch('/api/admin/handover?'+new URLSearchParams({q:search,offset:String(n)}),{credentials:'same-origin',cache:'no-store'});const d=await r.json();if(!r.ok||!d.success||!Array.isArray(d.rows))throw Error();if(token!==seq)return;offset=n;results.replaceChildren();form.hidden=depot;for(const row of d.rows){
  if(row.validated){
   const card=node('article'),confirm=node('button','Confirmer la remise');
   const date=new Date(row.validated).toLocaleString('fr-FR',{timeZone:'America/Port-au-Prince'});
   card.append(node('strong',row.invoice_reference+' · '+row.customer_name),node('p','Œufs · '+commercialCaisses(row.remaining_eggs)+' · Payée — En attente de remise'),node('p',date+' · Facture disponible après remise confirmée'));
   confirm.type='button';confirm.disabled=!!row.same_cashier;
   if(row.same_cashier)card.append(node('p','Un autre agent doit confirmer la remise.'));
   const id=crypto.randomUUID(),msg=node('p');
   confirm.onclick=async()=>{
    if(confirm.disabled||!window.confirm('Confirmer que '+row.customer_name+' a reçu la totalité de la marchandise ? '+(row.medium==='digital'?'La facture numérique sera disponible après confirmation.':'La facture sera ensuite transmise à l’imprimante du dépôt.')))return;
    confirm.disabled=true;releasing=true;++seq;
    try{
     const headers=new Headers(await getWriteHeaders());headers.set('Content-Type','application/json');
     const res=await fetch('/api/admin/handover',{method:'POST',headers,body:JSON.stringify({id,order_id:row.id,eggs:row.remaining_eggs,recipient:row.customer_name,proof_ref:row.invoice_reference,confirmed:true})});
     if(!res.ok||!(await res.json()).success)throw Error();
     releasing=false;await load(n);results.prepend(node('p',row.medium==='digital'?'Remise effectuée — Facture numérique disponible.':'Remise effectuée — Facture en attente d’impression.'));
    }catch{msg.textContent='Remise non confirmée. Vérifiez le dossier avant de réessayer.';confirm.disabled=false}finally{releasing=false}
   };
   card.append(confirm,msg);results.append(card);continue;
  }
  const b=node('button',(row.invoice_reference||row.display_reference)+' · '+row.customer_name+' · '+commercialCaisses(row.remaining_eggs)+' · '+(row.handover_mode==='delivery'?'Livraison':'Retrait'));b.type='button';
  b.replaceChildren(node('strong',row.invoice_reference||row.display_reference),node('span',row.customer_name),node('strong',commercialCaisses(row.remaining_eggs)),node('span',row.handover_mode==='delivery'?'Livraison':'Retrait'));
  b.onclick=()=>{if(!pending){form.hidden=false;choose(row);autosave();}};results.append(b)}if(!d.rows.length)results.append(node('p','Aucune commande éligible à la remise.'));prev.disabled=n===0;next.disabled=d.nextOffset!==n+50;}catch{if(token===seq)results.replaceChildren(node('p','Liste indisponible. Réessayez.'));}}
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
  form.hidden=true;mountPrinter(root,getWriteHeaders,director);
  const refresh=async()=>{
   if(!picker.isConnected)return;
   if(!document.hidden&&!pending&&!selection&&!releasing&&form.hidden&&!picker.contains(document.activeElement))await load(offset,true);
   setTimeout(refresh,12000);
  };
  setTimeout(refresh,12000);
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

function printLabel(state){
 return ({queued:'En attente d’impression',digital:'Facture numérique',claimed:'Transmission en cours',submitted:'Transmise à l’imprimante',failed:'Échec d’impression',unknown:'Impression à vérifier'})[state]||'À vérifier';
}
function mountPrinter(root,getWriteHeaders,director){
 const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
 const panel=el('details',''),notice=el('p',''),list=el('div',''),printer=el('input','');
 panel.append(el('summary','Imprimante du dépôt'),notice);root.append(panel);
 let directory,config,busy=false,active=false;
 const button=(target,label,fn)=>{
  const b=el('button',label);b.type='button';target.append(b);
  b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch{notice.textContent='Action non confirmée. Vérifiez la connexion et le journal.'}finally{b.disabled=false}};
 };
 const call=async body=>{
  const headers=new Headers(body?await getWriteHeaders():{});headers.set('Content-Type','application/json');
  const r=await fetch('/api/admin/depot',{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store'});
  if(!r.ok)throw Error();return r;
 };
 const write=async(name,data)=>{const file=await directory.getFileHandle(name,{create:true}),stream=await file.createWritable();await stream.write(data);await stream.close()};
 const read=async name=>JSON.parse(await (await (await directory.getFileHandle(name)).getFile()).text());
 async function send(row){
  const heartbeat=await read('depot.json');
  if(heartbeat.printer!==config.printer||Math.abs(Date.now()-heartbeat.time)>15000||!Number.isFinite(heartbeat.time))throw Error();
  if(!active||!panel.isConnected)return;
  const data={invoice_id:row.invoice_id,revision:row.revision};
  const r=await call({...data,action:'claim',printer:config.printer}),job=r.headers.get('x-job'),sha=r.headers.get('x-sha256');
  if(!/^[a-f0-9-]{36}$/.test(job))throw Error();
  let action='failed';
  try{
   const pdf=await r.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pdf)),v=>v.toString(16).padStart(2,'0')).join('');
   if(hash!==sha)throw Error();
   await write(job+'.pdf',pdf);action='unknown';
   await write(job+'.ready',JSON.stringify({printer:config.printer,sha}));
   for(let i=0;i<40;i++){
    await new Promise(resolve=>setTimeout(resolve,750));
    try{const result=await read(job+'.result');if(['submitted','failed','unknown'].includes(result.state)){action=result.state;break}}catch{}
   }
  }finally{await call({...data,revision:row.revision+1,job,action})}
 }
 async function refresh(){
  if(busy)return;busy=true;
  try{
   config=await (await call()).json();list.replaceChildren();
   notice.textContent=(config.printer||'Imprimante non configurée')+(active?' · Surveillance active':' · Surveillance arrêtée sur ce poste');
   for(const row of config.jobs){
    const line=el('p',row.reference+' · '+printLabel(row.print_state)+' ');
    const act=(label,action,outcome)=>button(line,label,async()=>{
     const reason=window.prompt('Justification obligatoire (5 à 200 caractères)');if(!reason)return;
     await call({invoice_id:row.invoice_id,revision:row.revision,action,outcome,reason});await refresh();
    });
    if(row.print_state==='failed')act('Relancer','retry');
    if(director&&['unknown','claimed'].includes(row.print_state)){act('Envoi confirmé après contrôle','resolve','submitted');act('Absence d’envoi vérifiée','resolve','failed')}
    list.append(line);
   }
   if(director){
    const audit=el('details','');audit.append(el('summary','Journal des impressions'));
    for(const x of config.log)audit.append(el('p',[x.recorded_at,x.actor,x.action,x.resource,x.payload].join(' · ')));
    list.append(audit);
   }
   const row=config.jobs.find(x=>x.print_state==='queued');if(active&&row)await send(row);
  }finally{busy=false}
 }
 if(director){
  printer.placeholder='Nom de la file CUPS';panel.append(printer);
  button(panel,'Configurer',async()=>{await call({action:'configure',printer:printer.value,revision:config.revision});await refresh()});
  button(panel,'Duplicata justifié',async()=>{
   const reference=window.prompt('Référence documentaire de la facture');if(!reference)return;
   const reason=window.prompt('Justification obligatoire (5 à 200 caractères)');if(!reason)return;
   const row=await (await call({action:'lookup',reference,revision:0})).json();
   await call({...row,action:'duplicate',reason});await refresh();
  });
 }
 button(panel,'Actualiser',refresh);
 button(panel,'Activer sur ce poste',async()=>{directory=await window.showDirectoryPicker({mode:'readwrite'});active=true;await refresh()});
 button(panel,'Arrêter',async()=>{active=false;await refresh()});panel.append(list);
 const tick=async()=>{if(!panel.isConnected)return;try{if(active||!config)await refresh()}catch{notice.textContent='Connexion au dépôt indisponible. Vérifiez la session, la file et le dossier local.'}setTimeout(tick,5000)};
 setTimeout(tick,0);
}
