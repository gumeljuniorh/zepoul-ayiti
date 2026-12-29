import {commercialCaisses} from './handover-admin.mjs';
import {renderEncashments} from './encashments-ui.mjs';
const supplierFields=[['legal_name','Raison sociale',160],['phone','Téléphone',40],['whatsapp','WhatsApp',40],['email','Courriel',254],['country','Pays',80],['address','Adresse',250],['nif','NIF',60],['cip','CIP',60],['category','Catégorie',100],['payment_terms','Conditions de paiement',120],['currency','Devise',3],['notes','Observations',400]];
const capabilities={'commercial.write':'Clients, fournisseurs et commandes','finance.write':'Ventes et dépenses','payment.approve':'Validation des encaissements','payment.record':'Déclarations de caisse individuelle','stock.write':'Production et pertes','handover.write':'Remises','documents.write':'Approbation de documents'};
const roles={sales:'Ventes',accountant:'Comptabilité',production:'Production',administrator:'Administration'};
import {workspaces,v22Symbol} from './erp-workspaces.mjs';
export {workspaces};
const labels={role:'Fonction',display_name:'Collaborateur',disabled:'Droits suspendus',role_disabled:'Suspensions par fonction',effective_disabled:'Suspensions effectives',reason:'Motif (obligatoire)',id:'Référence',name:'Nom',contact:'Contact',revision:'Version',archived:'Archivé',customer_id:'Client',day:'Date',status:'État',eggs:'Œufs',price:'Prix unitaire (centimes)',pricing_unit:'Base tarifaire',merchandise_centimes:'Montant marchandises',unit_price_centimes:'Prix unitaire',invoice_id:'Facture',handover_mode:'Remise',delivery_fee_centimes:'Livraison',total_centimes:'Total',approved_at:'Validation',balance:'Solde',amount_centimes:'Montant',category:'Libellé',beneficiary:'Bénéficiaire (personne ou entreprise)',source_ref:'Justificatif',account_code:'Compte',debit:'Débit',credit:'Crédit',kind:'Type',eggs_delta:'Variation',document_kind:'Type',record_id:'Source',document_sha256:'Empreinte SHA-256',cash:'Trésorerie',amount:'Montant (centimes HTG)',account:'Compte de charge',reference:'Référence unique',hash:'Document PDF'};
const translations={confirmed:'Confirmée',fulfilled:'Livrée',draft:'Brouillon',pickup:'Retrait',delivery:'Livraison',sale:'Vente',loss:'Perte',return:'Retour',adjustment:'Correction',invoice:'Facture',payment:'Paiement',production:'Production'};
const choices={cash:{101:'Caisse',102:'Banque HTG'},account:{520:'Transport',521:'Administration',522:'Sécurité',523:'Énergie et eau',524:'Entretien',525:'Télécommunications',526:'Services professionnels',527:'Frais bancaires',529:'Intérêts'},kind:{invoice:'Facture',payment:'Paiement',pickup:'Retrait',delivery:'Livraison'}};
const expenseCategories={'Emballages et cartons d’œufs':'521','Prestations de services':'526','Transport':'520','Entretien et réparations':'524','Fournitures administratives':'521','Sécurité':'522','Énergie et eau':'523','Télécommunications':'525','Frais bancaires':'527','Intérêts':'529','Autres dépenses':'521'};
const money=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'HTG'});
function element(tag,text=''){const node=document.createElement(tag);node.textContent=text;return node}
function value(key,v){
 if(key==='role')return roles[v];
 if(['disabled','role_disabled','effective_disabled'].includes(key))return Array.isArray(v)?v.map(p=>capabilities[p]||p).join(', ')||'Aucun':'Non disponible';
 if(v==null)return '—';
 if(key==='archived')return v?'Oui':'Non';
 if(key.endsWith('_centimes')||['balance','debit','credit'].includes(key))return money.format(v/100);
 return ['kind','document_kind','status','handover_mode'].includes(key)&&Object.hasOwn(translations,v)?translations[v]:String(v);
}
const url=action=>'/api/admin/operations?action='+action;
const nativeUrl=(kind,id)=>'/api/admin/native-document-source?kind='+encodeURIComponent(kind)+'&record='+encodeURIComponent(id);
const invoiceUrl=id=>nativeUrl('invoice',id);
function orderAmounts(row){
 const block=element('dl');block.className='zp-order-amounts';
 for(const [label,v] of [...(row.discount?[['Montant brut',row.discount.gross_centimes],['Rabais',-row.discount.discount_centimes]]:[]),['Montant total',row.total_centimes],['Avance enregistrée',row.advance_centimes],['Solde restant dû',row.balance_due]])block.append(element('dt',label),element('dd',Number.isSafeInteger(v)?money.format(v/100):'Non renseigné'));
 return block;
}
async function previewNative(kind,id,reference,title){const {openPdfPreview}=await import('../verification/pdf-preview.mjs');return openPdfPreview(document.body,async()=>{const r=await fetch(nativeUrl(kind,id),{credentials:'same-origin',cache:'no-store'});if(!r.ok||!r.headers.get('content-type')?.startsWith('application/pdf'))throw Error('Pièce indisponible');return new Uint8Array(await r.arrayBuffer())},(reference||kind)+'.pdf',{title,allowPrint:true});}
function nativeActions(parent,kind,id,reference,title){const b=element('button','Aperçu · '+title);b.type='button';b.onclick=()=>previewNative(kind,id,reference,title);const a=element('a','Télécharger PDF · '+title);a.href=nativeUrl(kind,id)+'&download=1';a.download=(reference||kind)+'.pdf';parent.append(b,document.createTextNode(' '),a);}
export async function previewInvoice(id,reference){const {openPdfPreview}=await import('../verification/pdf-preview.mjs');return openPdfPreview(document.body,async()=>{const r=await fetch(invoiceUrl(id),{credentials:'same-origin',cache:'no-store'});if(r.status===425)throw Error('Facture émise. Authentification automatique en attente ; actualisez le dossier.');if(r.status===410)throw Error('Facture révoquée, expirée ou remplacée. Consultez la Direction.');if(r.status===409)throw Error('Facture annulée ou source non admissible.');if(!r.ok||!r.headers.get('content-type')?.startsWith('application/pdf'))throw Error('Facture indisponible');return new Uint8Array(await r.arrayBuffer())},(reference||'facture')+'.pdf',{title:'Aperçu de la facture',allowPrint:true});}
function invoiceActions(parent,id,reference){const b=element('button','Aperçu de la facture');b.type='button';b.onclick=()=>previewInvoice(id,reference);const a=element('a','Télécharger la facture PDF');a.href=invoiceUrl(id)+'&download=1';a.download=(reference||'facture')+'.pdf';parent.append(b,document.createTextNode(' '),a);}
// Presentation only. Never infer authorization from this progress display.
export function commercialProgress(row){
 const cancelled=row.status==='cancelled'||row.next_action==='cancelled';
 const released=Number.isSafeInteger(row.eggs)&&row.eggs>0&&Number.isSafeInteger(row.delivered_eggs)&&row.delivered_eggs>=row.eggs;
 const confirmed=['confirmed','fulfilled'].includes(row.status)||released;
 const paid=confirmed&&row.balance_due===0;
 const authenticated=paid&&row.invoice_authentication==='valid';
 const states=[confirmed?'done':'current',paid?'done':confirmed?'current':'pending',authenticated?'done':paid?'current':'pending',released?'done':authenticated?'current':'pending'];
 if(cancelled)return states.map(()=> 'pending');
 return states;
}
function progressDisplay(row){
 const list=element('ol');list.className='zp-commercial-progress';list.setAttribute('aria-label','Avancement du dossier commercial');
 const states=commercialProgress(row);
 if(states[1]==='done'&&states[3]!=='done'){states[3]='current';states[2]='pending'}
 ['Commande','Paiement','Remise','Authentification de la facture'].forEach((label,index)=>{const i=[0,1,3,2][index];const li=element('li');li.dataset.state=states[i];if(states[i]==='current')li.setAttribute('aria-current','step');const mark=element('span',states[i]==='done'?'✓':String(index+1));mark.setAttribute('aria-hidden','true');li.append(mark,element('span',label+' · '+({done:'Terminée',current:'À traiter',pending:'En attente'})[states[i]]));list.append(li)});
 return list;
}
export async function renderWorkspace(root,key,permissions,getWriteHeaders,notice='',filters={q:'',state:'all',offset:0}){
 if(key==='payments'&&!filters.legacyPayments)return renderEncashments(root,{permissions,openFolder:filters.openFolder,openLegacy:permissions.has('payment.approve')&&typeof getWriteHeaders==='function'?()=>renderWorkspace(root,key,permissions,getWriteHeaders,'',{...filters,legacyPayments:true}):undefined});
 const [title,,right]=workspaces[key];
 const writable=permissions.has(right)&&typeof getWriteHeaders==='function';
 const status=element('p',notice||filters.notice||''),editor=element('div'),list=element('div');
 status.setAttribute('role','status');list.className='records';
 root.replaceChildren(element('h2',title),status,editor,list);
 if(key==='payments'&&filters.legacyPayments){const back=element('button','Retour aux encaissements');back.type='button';back.onclick=()=>renderWorkspace(root,key,permissions,getWriteHeaders,'',{...filters,legacyPayments:false});root.prepend(back);}

 const compact=['sales','expenses','ledger'].includes(key);
 const filterQuery=compact?'&'+new URLSearchParams({view:'compact',from:filters.from||'',to:filters.to||'',offset:String(filters.offset||0)}):key==='suppliers'&&(filters.q||filters.state!=='all'||filters.offset)?'&'+new URLSearchParams(filters):'';
 const focused=key==='orders'&&filters.focus;
 const res=key==='movements'?null:await fetch(focused?'/api/admin/order-cash?id='+encodeURIComponent(filters.focus):url(key)+filterQuery,{credentials:'same-origin',cache:'no-store'});
 const data=res?await res.json():{success:true,rows:[]};
 if((res&&!res.ok)||!data.success){status.textContent=data.message||'Accès refusé. Vérifiez votre session.';return}
 // Only a focused commercial dossier may prepare a durable receipt draft.
 const draftApi=focused&&permissions.has('payment.approve')&&typeof getWriteHeaders==='function'?'/api/admin/payment-draft?order='+encodeURIComponent(filters.focus):null;
 const cache=getWriteHeaders?.recovery,slot='payment:'+filters.focus;
 let unsynced=false,serial=0;
 let paymentDraft=null,paymentRevision=0,paymentOutcome='draft',paymentReady=!draftApi,paymentConflict=false,paymentQueue=Promise.resolve();
 if(draftApi){
  try{const r=await fetch(draftApi,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok||!d.success||!Number.isSafeInteger(d.revision)||!['draft','recorded','unconfirmed','conflict'].includes(d.outcome))throw Error();
   paymentDraft=d.draft;paymentRevision=d.revision;
   const saved=await cache?.read(slot).catch(cache.draftFailure);
   if(saved&&saved.revision===d.revision&&!paymentDraft?.pending&&!saved.value.pending){
    paymentDraft=saved.value;unsynced=true;
   }
   paymentOutcome=d.outcome;paymentReady=true;
  }catch{status.textContent='Brouillon de paiement indisponible. Actualisez le dossier avant tout encaissement.';}
 }
 const persistPayment=value=>{
  const version=++serial;
  if(cache&&value&&!value.pending)cache.write(slot,{revision:paymentRevision,value}).catch(cache.draftFailure);
  if(!draftApi)return Promise.resolve();
  const run=paymentQueue.then(async()=>{
   if(!paymentReady||paymentConflict)throw Error('Brouillon indisponible ou modifié ailleurs. Actualisez le dossier.');
   if(!unsynced&&JSON.stringify(paymentDraft)===JSON.stringify(value))return;
   const headers=await getWriteHeaders(),r=await fetch(draftApi,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({revision:paymentRevision,draft:value})}),d=await r.json();
   if(!r.ok||!d.success||!Number.isSafeInteger(d.revision)){if(r.status===409)paymentConflict=true;throw Error('Brouillon non enregistré. Actualisez ou vérifiez le paiement en attente.');}
   paymentRevision=d.revision;paymentDraft=value;paymentOutcome=d.outcome;
   unsynced=false;
   if(cache&&version===serial)try{cache.clear(slot);}catch{cache.draftFailure();}
  });paymentQueue=run.catch(()=>{});return run;
 };
 let activeEditor=null,primaryAction=null;const cachedEditors=new Map();
 function action(parent,title,op,fields=[],row={}){
  const cashOp=op==='receipt'||op==='refund';
  if(cashOp?!permissions.has('payment.approve')||!getWriteHeaders:!writable)return;
  if(op==='receipt'&&draftApi&&(!paymentReady||paymentOutcome==='conflict'||paymentOutcome==='recorded'))return;
  const open=element('button',title);open.type='button';if(key==='orders'&&['issue','confirm','receipt','refund'].includes(op))open.classList.add('erp-primary');parent.append(open);
  if(focused&&['issue','confirm','receipt'].includes(op)&&!primaryAction)primaryAction=open;
  open.onclick=()=>{
   if(activeEditor?.button===open){editor.hidden=false;activeEditor.form.scrollIntoView?.({block:'nearest'});return;}
   if(activeEditor?.busy||activeEditor?.uncertain||activeEditor?.completed){status.textContent='Une opération reste à confirmer. Reprenez le même formulaire avant de continuer.';editor.hidden=false;return;}
   if(activeEditor&&focused&&!editor.hidden){status.textContent='Utilisez Retour pour conserver le formulaire avant de choisir une autre opération.';return;}
   if(focused&&activeEditor){activeEditor.nodes=[...editor.childNodes];cachedEditors.set(activeEditor.button,activeEditor);}
   if(focused&&cachedEditors.has(open)){activeEditor=cachedEditors.get(open);editor.replaceChildren(...activeEditor.nodes);editor.hidden=false;open.after(editor);activeEditor.form.scrollIntoView?.({block:'nearest'});return;}
   const form=element('form'),inputs={},profileInputs={},error=element('p');
   form.className='operation';error.setAttribute('role','alert');
   form.append(element('h3',title),element('p',row.display_reference||row.id||''));
   const requestId=op==='receipt'&&paymentDraft?.pending?JSON.parse(paymentDraft.pending).requestId:crypto.randomUUID();
   const state={button:open,form,busy:false,uncertain:false,completed:false,body:null};
   activeEditor=state;
   let pos=null,registerPanel=null;
   if(op==='receipt'){
    const mode=element('select'),tender=element('input'),ref=element('input'),received=element('input'),returned=element('input'),proof=element('input'),summary=element('p');
    for(const [v,t] of [['cash','Espèces'],['bank','Virement bancaire'],['moncash','MonCash'],['natcash','NatCash']]){const o=element('option',t);o.value=v;mode.append(o)}
    mode.name='pos_mode';tender.name='pos_tender';ref.name='pos_reference';received.name='pos_received';returned.name='pos_change_returned';proof.name='pos_proof';proof.maxLength=200;
    tender.type='text';tender.inputMode='decimal';tender.required=true;tender.value=(row.balance/100).toFixed(2);ref.maxLength=123;received.type=returned.type='checkbox';received.required=true;summary.setAttribute('role','status');
    const field=(t,i)=>{const l=element('label',t);l.append(i);form.append(l);return l};
    field('Mode de paiement',mode);const tenderLabel=field('Montant remis par le client (HTG)',tender),refLabel=field('Référence réelle de transaction',ref),proofLabel=field('Référence de la preuve du crédit réel (relevé opérateur)',proof),receivedLabel=field('Je confirme avoir effectivement vérifié la réception des fonds.',received),returnedLabel=field('Je confirme avoir rendu la monnaie calculée.',returned);form.append(summary);
    const parse=()=>{const m=/^(\d+)(?:[.,](\d{1,2}))?$/.exec(tender.value.trim());return m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):NaN};
    const recalc=()=>{const t=parse(),cash=mode.value==='cash',mobile=['moncash','natcash'].includes(mode.value),electronic=!cash,valid=Number.isSafeInteger(t)&&t>0&&t<=1e12&&Number.isSafeInteger(row.balance)&&row.balance>0;const change=valid&&cash?Math.max(0,t-row.balance):0;
     refLabel.hidden=!electronic;ref.required=electronic;ref.disabled=!electronic;proofLabel.hidden=!mobile;proof.required=mobile;proof.disabled=!mobile;returnedLabel.hidden=!change;returned.required=change>0;returned.disabled=!change;receivedLabel.hidden=false;received.disabled=false;tenderLabel.hidden=false;tender.disabled=false;
     summary.textContent=!valid||electronic&&t>row.balance?'Montant invalide.': 'À encaisser : '+htg(Math.min(t,row.balance))+' · Monnaie à rendre : '+htg(change)+' · Reste à payer : '+htg(Math.max(0,row.balance-t));
    };
    for(const input of [mode,tender,ref,proof])input.addEventListener('input',()=>{received.checked=returned.checked=false;recalc()});mode.addEventListener('change',recalc);recalc();pos={mode,tender,ref,proof,received,returned,parse,recalc};
    fields=[];
   }
   for(const field of fields){
    const label=element('label',field==='eggs'&&row.pricing_unit==='caisse'?'Quantité de caisses':field==='price'&&row.pricing_unit==='caisse'?'Prix par caisse (HTG)':labels[field]),input=element(choices[field]||op==='spend'&&field==='category'?'select':'input');
    inputs[field]=input;input.name=field;input.required=true;
    if(op==='spend'&&field==='category'){
     const empty=element('option','Sélectionner…');empty.value='';input.append(empty);for(const name of Object.keys(expenseCategories)){const option=element('option',name);option.value=name;input.append(option)}
    }else if(choices[field]){
     for(const [code,text] of Object.entries(choices[field])){
      const option=element('option',text);option.value=code;input.append(option);
     }
    }else if(['eggs','price','amount'].includes(field)){
     input.type='number';input.min='1';input.step='1';input.value=(field==='price'?row.unit_price_centimes:row[field])??'';if(row.pricing_unit==='caisse'&&field==='eggs')input.value=String(row.eggs/30);if(row.pricing_unit==='caisse'&&field==='price'){input.min='0.01';input.step='0.01';input.value=(row.unit_price_centimes/100).toFixed(2)}
     if(field==='amount'&&row.balance)input.max=row.balance;
    }else if(field==='hash'){input.type='file';input.accept='application/pdf'}
    else{input.maxLength=128;input.value=row[field]??''}
    if(op==='spend'&&field==='category')label.textContent='Nature de la dépense';
    if(op==='spend'&&field==='reason')label.textContent='Motif du paiement';
    if(op==='spend'&&field==='reference')label.textContent='Référence du paiement ou du justificatif';
    if(op==='spend'&&field==='cash')label.textContent='Mode de paiement';
    if(op==='spend'&&field==='amount'){label.textContent='Montant payé (HTG)';input.type='text';input.inputMode='decimal';input.min='0.01';input.step='0.01';input.maxLength=15;}
    if(cashOp&&field==='amount'){
     label.textContent='Montant effectivement '+(op==='refund'?'remboursé':'reçu')+' (HTG)';
     input.step='0.01';input.min='0.01';input.max=(row.balance/100).toFixed(2);input.value=input.max;
    }
    if(op==='edit'&&field==='price'){input.readOnly=true;label.textContent+=' · Tarif enregistré';}
    label.append(input);form.append(label);
   }
   if(op==='spend'){
    const ack=element('input'),l=element('label','Je confirme que cette dépense a été réellement payée et n’est pas déjà enregistrée dans un autre module.');ack.type='checkbox';ack.name='confirmed';ack.required=true;l.append(ack);form.append(l);inputs.confirmed=ack;for(const [key,input] of Object.entries(inputs))if(key!=='confirmed')input.addEventListener('input',()=>{ack.checked=false;});
    const accountLabel=inputs.account.parentElement;const sync=()=>{const code=expenseCategories[inputs.category.value];inputs.account.value=code||'521';accountLabel.hidden=inputs.category.value!=='Autres dépenses';};inputs.category.onchange=sync;sync();
   }
   if(key==='suppliers'&&op==='save'){
    const details=element('details');details.append(element('summary','Informations complémentaires (facultatives)'));
    for(const [field,title,max] of supplierFields){
     const label=element('label',title),input=element(field==='currency'?'select':'input');input.name='profile_'+field;
     if(field==='currency'){for(const currency of ['','HTG','USD','DOP']){const option=element('option',currency||'Non renseignée');option.value=currency;input.append(option)}}
     else{input.maxLength=max;if(field==='email')input.type='email'}
     input.value=row.profile?.[field]||'';profileInputs[field]=input;label.append(input);details.append(label);
    }
    form.append(details);
   }
   if(['configure','configure-individual'].includes(op)){
    form.append(element('p',roles[row.role]+(op==='configure'?' · Cochez les droits autorisés pour tous les membres de cette fonction.':' · Cochez les droits non suspendus individuellement. Les restrictions de la fonction restent applicables.')));
    for(const permission of row.available){
     const label=element('label',capabilities[permission]),check=element('input');
     check.type='checkbox';check.checked=!row.disabled.includes(permission);check.value=permission;
     label.append(check);form.append(label);
    }
   }
   const save=element('button','Confirmer'),close=element('button',focused?'Retour au dossier':'Fermer');
   if(pos&&row.single_release_invoice===1&&row.handover_mode==='pickup'&&!paymentDraft?.pending){
    const immediate=element('input'),digital=element('input'),label=element('label','Le client confirme le retrait immédiat au dépôt'),consent=element('label','Le client accepte une facture exclusivement numérique');
    immediate.type=digital.type='checkbox';immediate.name='immediate';digital.name='digital';
    label.prepend(immediate);consent.prepend(digital);form.append(label,consent);
    const sync=()=>{
     consent.hidden=!immediate.checked;
     if(!immediate.checked)digital.checked=false;
     pos.pickup=immediate.checked?(digital.checked?'digital':'paper'):null;
     save.textContent=pos.pickup==='paper'?'Valider le paiement · Transmettre au dépôt':pos.pickup?'Valider le paiement · Facture numérique':'Confirmer';
     save.classList.toggle('erp-primary',!!pos.pickup);
    };
    immediate.onchange=digital.onchange=sync;sync();
   }
   close.type='button';close.onclick=()=>{
    if(state.completed){error.textContent='Opération enregistrée. Actualisez le dossier.';return;}
    if(state.busy||state.uncertain){error.textContent='Confirmation incertaine. Réessayez avec les mêmes valeurs avant de quitter.';return;}
    if(focused){editor.hidden=true;open.focus();status.textContent='Formulaire conservé sur cette page. Rouvrez la même opération pour reprendre.';}
    else{editor.replaceChildren();activeEditor=null;}
   };
   if(op==='refund'){
    const l=element('label','Je confirme que les fonds ont réellement été remboursés.'),check=element('input');
    check.type='checkbox';check.required=true;l.prepend(check);form.append(l);
    for(const [code,name] of [['103','MonCash'],['104','NatCash']]){const o=element('option',name);o.value=code;inputs.cash.append(o)}
    const proof=element('input'),proofLabel=element('label','Justificatif du débit réel sur le compte opérateur');proof.name='refund_proof';proof.maxLength=200;proofLabel.append(proof);form.append(proofLabel);inputs.proof_ref=proof;
    const refresh=()=>{const mobile=['103','104'].includes(inputs.cash.value);proofLabel.hidden=!mobile;proof.required=mobile;proof.disabled=!mobile;check.checked=false};inputs.cash.addEventListener('change',refresh);refresh();
   }
   let draftStatus=null,snapshotPayment=null;
   if(pos&&draftApi){
    draftStatus=element('p','Brouillon de paiement');draftStatus.setAttribute('role','status');form.append(draftStatus);
    if(paymentDraft){pos.mode.value=paymentDraft.mode;pos.tender.value=paymentDraft.tender;pos.ref.value=paymentDraft.reference;pos.proof.value=paymentDraft.proof;pos.recalc();}
    snapshotPayment=(pending=null)=>({mode:pos.mode.value,tender:pos.tender.value,reference:pos.ref.value,proof:pos.proof.value,pending});
    const draftSave=()=>{draftStatus.textContent='Sauvegarde…';return persistPayment(snapshotPayment()).then(()=>{draftStatus.textContent='Brouillon enregistré.'},e=>{draftStatus.textContent=e.message;throw e;});};
    if(paymentDraft?.pending){
     state.uncertain=true;state.body=paymentDraft.pending;
     for(const input of [pos.mode,pos.tender,pos.ref,pos.proof,pos.received,pos.returned])input.disabled=true;
     save.textContent='Vérifier / reprendre le paiement';
     draftStatus.textContent='Paiement déjà confirmé par l’agent, résultat non vérifié. Réessayez le même enregistrement, sans demander un nouveau paiement au client.';
    }else{
     for(const input of [pos.mode,pos.tender,pos.ref,pos.proof])input.addEventListener('input',()=>{if(!state.busy&&!state.uncertain)draftSave().catch(()=>{});});
     close.onclick=async()=>{if(state.uncertain){error.textContent='Paiement en attente. Vérifiez ou reprenez le même enregistrement.';return;}if(state.busy||state.completed)return;close.disabled=true;try{await draftSave();editor.hidden=true;open.focus();status.textContent='Brouillon conservé. Reprenez le même dossier.';}catch(e){error.textContent=e.message;}finally{close.disabled=false;}};
    }
   }
   form.append(error,save,close);editor.hidden=false;editor.replaceChildren(form);
   if(focused)open.after(editor);
   form.querySelector('input,select,button').focus();
   form.onsubmit=async event=>{
    event.preventDefault();if(save.disabled)return;
    save.disabled=close.disabled=true;state.busy=true;error.textContent='';
    const recovered=pos&&draftApi&&state.uncertain&&paymentDraft?.pending?paymentDraft.pending:null;
    const body=recovered?JSON.parse(recovered):{requestId,revision:row.revision??0,id:row.id??requestId};
    if(['configure','configure-individual'].includes(op))Object.assign(body,{role:row.role,disabled:Array.from(form.querySelectorAll('input[type=checkbox]:not(:checked)'),input=>input.value)});
    if(['archive','restore'].includes(op))Object.assign(body,{name:row.name,contact:row.contact});
    if(op==='delete-draft')body.snapshot=Object.fromEntries(['customer_id','day','eggs','unit_price_centimes','pricing_unit','handover_mode','delivery_fee_centimes'].map(k=>[k,row[k]]));
    if(op==='cancel')Object.assign(body,{status:row.status,invoice_id:row.invoice_id});
    try{
     for(const [name,input] of Object.entries(inputs)){
      if(name==='hash'){
       const file=input.files[0];
       if(file.size>20_000_000||await file.slice(0,5).text()!=='%PDF-'){error.textContent='PDF valide de 20 Mo maximum requis.';return}
       const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
       body.hash=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
      }else body[name]=input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:input.value.trim();
     }
     if(op==='spend'){const m=/^(\d{1,8})(?:[.,](\d{1,2}))?$/.exec(inputs.amount.value.trim());if(!m){error.textContent='Indiquez un montant en gourdes, avec deux décimales maximum.';return}body.amount=Number(m[1])*100+Number((m[2]||'').padEnd(2,'0'));if(!Number.isSafeInteger(body.amount)||body.amount<=0||body.amount>1e10){error.textContent='Montant invalide.';return}}
     if(key==='suppliers'&&op==='save'){const profile=Object.fromEntries(Object.entries(profileInputs).map(([k,input])=>[k,input.value.trim()]));if(row.id||Object.values(profile).some(Boolean))body.profile=profile;}
     if(op==='edit'&&row.pricing_unit==='caisse'){const m=/^(\d+)(?:\.(\d{1,2}))?$/.exec(inputs.price.value);if(!m||!Number.isSafeInteger(body.eggs)||body.eggs<=0){error.textContent='Quantité ou prix invalide.';return}body.eggs*=30;body.price=Number(m[1])*100+Number((m[2]||'').padEnd(2,'0'));body.pricing_unit='caisse'}
     if(pos&&!recovered){
      const t=pos.parse(),cash=pos.mode.value==='cash',mobile=['moncash','natcash'].includes(pos.mode.value),electronic=!cash,balance=row.balance,change=cash?Math.max(0,t-balance):0;
      if(!['cash','bank','moncash','natcash'].includes(pos.mode.value)||!Number.isSafeInteger(t)||t<=0||t>1e12||!Number.isSafeInteger(balance)||balance<=0||electronic&&t>balance||!pos.received.checked||change>0&&!pos.returned.checked||electronic&&!pos.ref.value.trim()||mobile&&!pos.proof.value.trim()){error.textContent='Vérifiez le montant, le canal et la réception réelle des fonds.';return}
      if(pos.pickup){
       if(t<balance){error.textContent='Le retrait immédiat exige le paiement intégral.';return}
       body.pickup=pos.pickup;
      }
      Object.assign(body,{order_id:row.id,action:'receipt',payment_mode:pos.mode.value,expected_balance_centimes:balance,amount_centimes:Math.min(t,balance),cash_account:({cash:'101',bank:'102',moncash:'103',natcash:'104'})[pos.mode.value],reference:cash?'POS-CASH:'+requestId:pos.mode.value.toUpperCase()+':'+(mobile?pos.ref.value.trim().toUpperCase():pos.ref.value.trim()),...(mobile?{verification_method:'agent',proof_ref:pos.proof.value.trim()}:{}),received_confirmed:true,tendered_centimes:t,change_centimes:change,change_returned:pos.returned.checked,reason:'Encaissement confirmé',day:new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date())});
     }else if(cashOp&&!recovered){
      const amount=Math.round(body.amount*100);
      if(!Number.isSafeInteger(amount)||amount<=0||amount>row.balance){error.textContent='Montant invalide.';return}
      Object.assign(body,{order_id:row.id,action:op,amount_centimes:amount,cash_account:body.cash,
       executed:op==='refund',reason:body.reason||'Encaissement confirmé',day:new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date())});
      if(op==='refund'&&['103','104'].includes(body.cash)){body.reference=(body.cash==='103'?'MONCASH:':'NATCASH:')+body.reference.toUpperCase();body.verification_method='agent';}
     }
     const serialized=recovered||JSON.stringify(body);
     if(state.uncertain&&state.body!==serialized){error.textContent='La réponse précédente est incertaine. Rétablissez exactement les mêmes valeurs et réessayez.';return;}
     if(snapshotPayment){await persistPayment(recovered?paymentDraft:snapshotPayment(serialized));draftStatus.textContent='Identifiant de paiement sauvegardé.';}
     state.body=serialized;state.uncertain=true;
     if(snapshotPayment){for(const input of [pos.mode,pos.tender,pos.ref,pos.proof,pos.received,pos.returned])input.disabled=true;save.textContent='Vérifier / reprendre le paiement';}
     const headers=await getWriteHeaders();
     const response=await fetch(cashOp?'/api/admin/order-cash':op==='confirm'?'/api/admin/orders/confirm':url(op),{method:'POST',credentials:'same-origin',headers:{...headers,'content-type':'application/json'},body:serialized});
     const result=await response.json();
     if(!response.ok||!result.success){if(!snapshotPayment&&[400,403,404,409,415,422].includes(response.status))state.uncertain=false;error.textContent=result.message||(cashOp?'Opération refusée. Vérifiez la référence, le règlement et les droits.':response.status===403?'Autorisation refusée.':'Opération refusée. Vérifiez le stock et la facture.');
      if(op==='receipt'&&body.cash_account==='101'&&['cash_register_closed','cash_register_not_open'].includes(result.error)&&permissions.has('finance.write')){
       if(!registerPanel?.isConnected){
        registerPanel=element('section');registerPanel.append(element('h3','Reprendre les encaissements'));editor.append(registerPanel);
        const panel=registerPanel,back=element('button','Retour au paiement'),content=element('div');back.type='button';back.onclick=()=>{panel.remove();save.disabled=false;};panel.append(back,content);
        try{const {renderCashRegister}=await import('./quotes-admin.mjs');await renderCashRegister(content,{getWriteHeaders,initialAction:result.error==='cash_register_closed'?'reopen':'open',onReady:()=>{panel.remove();registerPanel=null;error.textContent='Caisse ouverte. Vérifiez la réception réelle des fonds puis confirmez le paiement.';if(pos){pos.received.checked=false;pos.returned.checked=false;pos.received.focus();}save.disabled=false;}});if(panel.isConnected)panel.scrollIntoView?.({block:'nearest'});}catch{panel.append(element('p','Situation de caisse indisponible. Consultez Ventes → Caisse.'));}
       }
      }return}
     state.uncertain=false;state.completed=true;cachedEditors.clear();
     if(snapshotPayment){try{await persistPayment(null);}catch{status.textContent='Paiement enregistré. Brouillon à rapprocher lors de la prochaine ouverture.';}}
     if(key==='orders'&&filters.openFolder&&op!=='delete-draft'){
      await filters.openFolder(row.id,'Enregistré · '+(result.id||row.id));
      // PDF authentication remains server-side. Only open a document on an explicit user request.
      if(op==='refund'&&filters.onDocument)await showPaper(result.id);
      return;
     }
     await renderWorkspace(root,key,permissions,getWriteHeaders,'Enregistré · '+(result.id||body.id),filters);
    }catch{error.textContent=state.completed?'Opération enregistrée. Actualisez le dossier sans ressaisir.':'Confirmation indisponible. Réessayez sans changer les valeurs.'}
    finally{state.busy=false;save.disabled=close.disabled=state.completed}
   };
  };
 }
 let supplierControls=null;
 if(key==='suppliers'){
  action(root,'Créer une fiche fournisseur','save',['name','contact']);
  const form=element('form'),label=element('label','Rechercher un fournisseur'),search=element('input'),stateLabel=element('label','Statut'),state=element('select'),submit=element('input');
  search.type='search';search.name='supplier_search';search.maxLength=200;search.value=filters.q;label.append(search);
  for(const [v,t] of [['all','Tous'],['active','Actifs'],['archived','Archivés']]){const o=element('option',t);o.value=v;state.append(o)}state.value=filters.state;state.name='supplier_state';stateLabel.append(state);
  submit.type='submit';submit.value='Rechercher';form.className='zp-stock-filters';form.append(label,stateLabel,submit);supplierControls=element('div');supplierControls.append(form);
  form.onsubmit=e=>{e.preventDefault();renderWorkspace(root,key,permissions,getWriteHeaders,'',{q:search.value.trim(),state:state.value,offset:0})};
  const pages=element('div');for(const [title,n,enabled] of [['Précédent',Math.max(0,filters.offset-100),filters.offset>0],['Suivant',filters.offset+100,data.nextOffset===filters.offset+100]]){const b=element('input');b.type='button';b.value=title;b.disabled=!enabled;b.onclick=()=>renderWorkspace(root,key,permissions,getWriteHeaders,'',{...filters,offset:n});pages.append(b)}supplierControls.append(pages);
 }
 if(key==='expenses')action(root,'Saisir une dépense réglée','spend',['category','beneficiary','reason','amount','cash','reference','account']);
 if(key==='movements'){action(root,'Déclarer une perte','loss',['reference','eggs']);const history=element('section');list.append(history);const {renderInventoryHistory}=await import('./operational-admin.mjs');await renderInventoryHistory(history,{view:'movements'});return;}
 if(key==='documents')action(root,'Approuver une empreinte PDF','approve',['kind','id','hash']);
 root.append(editor);if(supplierControls)root.append(supplierControls);root.append(list);
 if(compact){renderCompactFinance(list,key,data,filters,next=>renderWorkspace(root,key,permissions,getWriteHeaders,'',next),(parent,row)=>action(parent,'Comptabiliser la vente','recognize',[],row));return;}
 if(key==='orders'&&filters.onDocument&&!focused){
  const r=await fetch(commercialApi,{cache:'no-store'});
  if(r.ok){
   const history=element('details');history.append(element('summary','Retours et dossiers remis ou annulés'));
   const result=await r.json();
   if(result.stale)list.before(element('p','Contrôle Direction · aucune exécution automatique confirmée depuis 15 minutes. Vérifier la planification.'));
   if(result.reports?.length){
    const digest=element('details');digest.append(element('summary','Rapports automatiques · contrôles avant clôture'));
    for(const d of result.reports){
     const card=element('section'),days=Math.round((Date.parse(d.end_day)-Date.parse(d.start_day))/86400000)+1;
     card.append(element('h4',d.period+' · '+d.start_day+' au '+d.end_day),element('p','Original immuable · généré le '+htTime(d.created)+' · '+d.days_recorded+'/'+days+' jour(s) renseigné(s) · '+(d.saleable==null?'Production non disponible':d.saleable+' œufs commercialisables')+' · Coût enregistré '+(d.cost==null?'incomplet':htg(d.cost))),element('p','Situation opérationnelle à la génération, non historique : '+d.available+' œufs disponibles · Échéances fournisseurs '+d.suppliers+' · Réservations impayées '+d.unpaid+' · Retours à traiter '+d.pending));
     card.append(element('p',d.historical_recorded===1?'Stock physique de fin de période connu lors de la génération : '+(d.physical_at_generation??'Non disponible'):'Ancien rapport : stock historique à la génération non capturé.'));
     card.append(element('p','Recalcul selon les mouvements connus aujourd’hui : '+(d.physical_today??'Non disponible')+' œufs physiques en fin de période. Réservations historiques non reconstituées.'));
     if(d.current_days!==undefined)card.append(element('p','Données connues aujourd’hui : '+d.current_days+'/'+days+' jour(s) renseigné(s) · '+(d.current_saleable==null?'Production non disponible':d.current_saleable+' œufs commercialisables')+' · Coût enregistré '+(d.current_cost==null?'Non disponible':htg(d.current_cost))+' · '+d.current_feed_exceptions+' jour(s) avec alimentation non rapprochée.'));
     if(d.changed===1)card.append(element('p','Données modifiées ou complétées depuis la génération : contrôle Direction requis. Original conservé.'));
     if(d.current_incomplete===1)card.append(element('p','Couverture incomplète : ne pas utiliser comme coût complet ni comme clôture certifiée.'));
     digest.append(card);
    }
    list.before(digest);
   }
   for(const o of result.orders)cmd(history,o.customer_name+' · '+(o.display_reference||o.id)+(o.review_return?' · À traiter':''),()=>filters.openFolder(o.id));
   list.before(history);
  }
 }
 const orderCards=[];
 if(key==='orders'&&!focused&&filters.openFolder){
  const filter=element('div'),search=element('input'),state=element('select'),message=element('p');filter.className='zp-stock-filters';search.type='search';search.placeholder='Client ou référence';search.setAttribute('aria-label','Rechercher une commande');state.setAttribute('aria-label','État de la commande');
  for(const [v,t] of [['all','Toutes les commandes'],['pickup','Payées · À retirer'],['delivery','Payées · À livrer'],['collect','À encaisser']]){const o=element('option',t);o.value=v;state.append(o);}
  const stages=element('div'),labels=element('div');
  stages.className='v22-stages';labels.className='v22-order-row v22-order-labels';
  for(const label of ['Référence','Client','Quantité','Montant','Statut','Dossier'])labels.append(element('span',label));
  for(const [code,title,icon] of [['all','Commandes','shopping-cart'],['collect','À encaisser','wallet'],['pickup','Retraits','package-check'],['delivery','Livraisons','truck']]){
   const rows=data.rows.filter(r=>code==='all'||r.next_action===code);
   const tile=element('button');tile.type='button';tile.value=code;tile.setAttribute('aria-pressed',String(code==='all'));
   tile.append(v22Symbol(icon),element('span',title),element('strong',rows.length));
   tile.onclick=()=>{state.value=code;search.value='';apply()};stages.append(tile);
  }
  stages.setAttribute('aria-label','Commandes de la liste chargée');stages.setAttribute('role','group');
  list.before(stages);list.classList.add('v22-orders');
  if(data.rows.length)list.append(labels);
  const empty=element('p','Aucun dossier ne correspond à ces critères.');empty.hidden=true;list.append(empty);
  const apply=()=>{for(const t of stages.children)t.setAttribute('aria-pressed',String(t.value===state.value));let n=0;for(const {card,row} of orderCards){const match=(state.value==='all'||row.next_action===state.value)&&[row.customer_name,row.display_reference,row.quote_reference,row.invoice_reference,row.id].some(v=>String(v??'').toLowerCase().includes(search.value.trim().toLowerCase()));card.hidden=!match;if(match)n++;}empty.hidden=n!==0||!data.rows.length;labels.hidden=n===0;message.textContent=n+' commande(s)';};search.oninput=state.onchange=apply;filter.append(search,state,message);list.before(filter);message.textContent=data.rows.length+' commande(s)';
 }
 if(!data.rows.length)list.append(element('p','Aucun enregistrement.'));
 for(const row of data.rows){
  const card=element('article'),details=element('dl');if(row.id)card.dataset.recordId=row.id;
  if(key==='orders'){card.classList.add('zp-order-card');const summary=element('div');summary.className='erp-order-summary';const ref=row.display_reference||row.quote_reference||row.id;summary.append(element('h3',row.customer_name||'Client indisponible'),element('p',ref+' · '+(row.invoice_reference||'Facture à émettre')));const state=element('p',row.status==='cancelled'?'Annulée':row.status==='fulfilled'?'Retrait / livraison effectué':row.next_action==='pickup'?'Payée — En attente de remise':row.next_action==='delivery'?'Payée · En attente de livraison':row.status==='confirmed'&&row.balance_due===0?'Vente réglée · remise à effectuer':row.invoice_id?'Facture émise · paiement à vérifier':'À facturer');state.className='erp-order-state';summary.append(state);card.append(summary);if(focused&&row.status!=='cancelled'&&row.next_action!=='cancelled')card.append(progressDisplay(row));card.append(orderAmounts(row));const panel=element('details');panel.className='erp-report-detail';panel.append(element('summary','Détails du dossier'),details);card.append(panel);if(row.status==='confirmed')card.append(element('p','Confirmée'));}else card.append(details);list.append(card);
  for(const [field,v] of Object.entries(row)){
   if(labels[field])details.append(element('dt',key==='orders'&&field==='eggs'?'Quantité commandée':field==='unit_price_centimes'&&row.pricing_unit==='caisse'?'Prix par caisse':labels[field]),element('dd',field==='customer_id'?(row.customer_name||'Client indisponible'):field==='id'&&key==='orders'?(row.display_reference||v):field==='invoice_id'?(row.invoice_reference||v||'—'):field==='pricing_unit'?(v==='caisse'?'Caisse':'Œuf (historique)'):key==='orders'&&field==='eggs'?commercialCaisses(v):value(field,v)));
  }
  if(key==='policy')action(card,'Configurer','configure',[],row);
  if(key==='individual-policy')action(card,'Configurer les droits','configure-individual',['reason'],row);
  if(key==='suppliers'){for(const [field,title] of supplierFields){if(row.profile?.[field])details.append(element('dt',title),element('dd',row.profile[field]))}}
  if(key==='suppliers'&&!row.archived){
   action(card,'Modifier','save',['name','contact'],row);
   action(card,'Archiver','archive',[],row);
  }
  if(key==='suppliers'&&row.archived)action(card,'Restaurer','restore',[],row);
  if(key==='orders'){
   if(!focused&&filters.openFolder){
    orderCards.push({card,row});
    const open=element('button','Ouvrir le dossier');open.className='erp-primary';open.type='button';open.onclick=()=>filters.openFolder(row.id);
    const compact=element('div');compact.className='v22-order-row';
    const ref=element('strong',row.display_reference||row.quote_reference||row.id);
    const badge=element('span',({collect:'À encaisser',pickup:'À remettre',delivery:'À livrer'})[row.next_action]||card.querySelector('.erp-order-state').textContent);
    badge.className='v22-tag';badge.dataset.phase=row.next_action||row.status;
    compact.append(ref,element('strong',row.customer_name||'Client indisponible'),element('span',commercialCaisses(row.eggs)),element('strong',Number.isSafeInteger(row.total_centimes)?money.format(row.total_centimes/100):'—'),badge,open);
    const breakdown=element('details');breakdown.className='v22-breakdown';
    breakdown.append(element('summary','Détail des montants'),...card.childNodes);
    card.replaceChildren(compact,breakdown);continue;
   }
   lifecycle(card,row,data,filters,getWriteHeaders);
   const timeline=focused?element('details'):null;if(timeline){timeline.className='erp-report-detail';timeline.append(element('summary','Historique des paiements et remises'));}
   if(focused){
    // The compact dossier heading above remains the single primary heading.
    card.append(element('p','Quantité remise · '+commercialCaisses(row.delivered_eggs)+' / '+commercialCaisses(row.eggs)));
    for(const r of data.receipts||[]){
     timeline.append(element('p',r.day+' · '+(r.kind==='receipt'?'Reçu':'Remboursé')+' · '+(r.display_reference||'')+' · '+(r.amount_centimes/100).toFixed(2)+' HTG · '+r.evidence_ref));
     if(r.kind==='receipt'&&!filters.onDocument&&permissions.has('payment.approve'))nativeActions(timeline,'receipt',r.id,r.display_reference,'Reçu');
    }
    for(const h of data.releases||[])timeline.append(element('p',(h.display_reference||'')+' · '+h.recorded_at+' · Remise de '+commercialCaisses(h.eggs)));
    if(row.next_action==='settled')card.append(element('p','Vente comptabilisée · solde nul'),element('p','Dossier terminé · remise enregistrée.'));
    if(row.next_action==='recognize')card.append(element('p','Validation comptable en attente'));
    if(row.next_action==='cancelled')card.append(element('p','Commande annulée · aucun remboursement en attente'));
    const docs=element('details');docs.className='erp-report-detail';docs.append(element('summary','Documents et historique d’authentification'));
    for(const doc of data.documents||[]){
     const name=({receipt:'Reçu',invoice:'Facture',delivery_note:'Bon de remise'})[doc.kind];
     const label=doc.original?(({valid:'Original authentifié',revoked:'Original révoqué',expired:'Validité expirée',superseded:'Original remplacé'})[doc.document_state]||'État à vérifier'):'Source provisoire non authentifiée';
     docs.append(element('p',name+' · '+(doc.display_reference||'')+' · '+label+(doc.original?' · '+doc.original:'')));
     if(doc.original&&doc.document_state==='valid'&&doc.kind!=='invoice'&&filters.onDocument)nativeActions(docs,doc.kind,doc.rid,doc.display_reference,name);
     else if(doc.original&&doc.document_state!=='valid'&&filters.onDocument){const a=element('a','Consulter l’archive historique · '+label);a.href=nativeUrl(doc.kind,doc.rid)+'&historical=1&reference='+encodeURIComponent(doc.original)+'&download=1';docs.append(a,element('p','Ne pas utiliser comme document authentifié valide.'));}
     else if(!doc.original&&filters.onDocument&&doc.kind!=='invoice'){nativeActions(docs,doc.kind,doc.rid,doc.display_reference,name);const b=element('button','Vérifier la pièce · '+name);b.onclick=()=>filters.onDocument({kind:doc.kind,id:doc.rid});docs.append(b);}
    }
    if(row.invoice_id&&row.status!=='cancelled'&&permissions.has('invoice.read')){
     const current=(data.documents||[]).find(d=>d.kind==='invoice'&&d.rid===row.invoice_id);
     const state=row.invoice_authentication||current?.document_state;
     if(!state||state==='valid')invoiceActions(card,row.invoice_id,row.invoice_reference);
     else card.append(element('p',state==='pending'?(row.single_release_invoice===1?'Facture provisoire : authentification au moment de l’autorisation de remise.':'Facture : authentification automatique en cours. Actualisez le dossier.'):'Facture indisponible : consultez la Direction.'));
     if(filters.invoiceAuthHeaders&&!state){const auth=element('button','Authentifier la facture'),panel=element('div');auth.type='button';auth.onclick=async()=>{auth.disabled=true;try{const {renderInvoiceAuthentication}=await import('./verify-admin.mjs');await renderInvoiceAuthentication(panel,{id:row.invoice_id,reference:row.invoice_reference,getWriteHeaders:filters.invoiceAuthHeaders})}catch(e){panel.textContent=e.message;auth.disabled=false}};docs.append(auth,panel);}
    }
    if(docs.children.length>1)card.append(docs);
   }else if(row.invoice_id&&row.status!=='cancelled'&&permissions.has('invoice.read')&&(!row.invoice_authentication||row.invoice_authentication==='valid'))invoiceActions(card,row.invoice_id,row.invoice_reference);
   if(row.status==='draft'&&!row.invoice_id){
    if(!row.quote_id)action(card,'Modifier','edit',['eggs','price'],row);
    action(card,'Émettre la facture','issue',[],row);
    if(permissions.has('staff.manage'))action(card,'Supprimer le brouillon','delete-draft',['reason'],row);
   }else if(row.status==='draft')action(card,'Confirmer la commande','confirm',[],row);
   const fmt=n=>(n/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' HTG';
   
   if(focused&&draftApi&&paymentOutcome==='recorded'&&paymentDraft?.pending){
    const reconciled=element('section');reconciled.append(element('p','Le paiement précédent est enregistré. Aucun nouvel encaissement nécessaire pour cette opération.'));
    const clear=element('button','Actualiser et terminer la reprise');clear.type='button';clear.onclick=async()=>{clear.disabled=true;try{await persistPayment(null);await filters.openFolder(row.id,'Paiement précédent rapproché.');}catch(e){status.textContent=e.message;clear.disabled=false;}};reconciled.append(clear);card.append(reconciled);
   }
   if(focused&&draftApi&&paymentOutcome==='conflict')card.append(element('p','Conflit de paiement à contrôler par la Direction. Ne pas encaisser de nouveau.'));
   if(focused&&draftApi&&paymentOutcome==='unconfirmed'&&paymentDraft?.pending&&!(row.next_action==='collect'&&row.hold_state!=='expired')){
    action(card,'Reprendre le paiement en attente','receipt',[],{...row,balance:row.balance_due});
   }
   if(row.next_action==='collect'&&row.hold_state!=='expired'){
    card.append(element('p','En attente de paiement · Paiement intégral requis avant remise (livraison comprise).'));
    action(card,'Encaisser le paiement','receipt',['reference','amount','cash'],{...row,balance:row.balance_due});
   }
   if(row.next_action==='refund'&&row.advance_centimes>row.retained){
    card.append(element('p','À rembourser · '+fmt(row.advance_centimes-row.retained)));
    action(card,'Valider le remboursement','refund',['reference','amount','cash','reason'],{...row,balance:row.advance_centimes-row.retained});
   }
   if(['pickup','delivery'].includes(row.next_action)){
    card.append(element('p',row.next_action==='pickup'?'Payée · En attente de retrait':'Payée · En attente de livraison'),element('p','Quantité restant réservée : '+commercialCaisses(row.eggs-row.delivered_eggs)),element('p',row.next_action==='pickup'?'Le client peut revenir plus tard. Ne confirmez la remise qu’au retrait physique.':'Confirmez uniquement la livraison réelle.'));
    if(focused&&typeof filters.onReturnToOrders==='function'){const later=element('button',row.next_action==='pickup'?'Retrait ultérieur · Retour aux ventes':'Livraison ultérieure · Retour aux ventes');later.type='button';later.onclick=()=>filters.onReturnToOrders();card.append(later);}
    const releasePending=
 (row.single_release_invoice===1||Boolean(row.invoice_authentication))
 &&row.invoice_authentication!=='valid';
    if(releasePending){
     if(row.invoice_authentication==='pending'&&row.invoice_id&&permissions.has('commercial.write')&&getWriteHeaders&&filters.openFolder){
      const release=element('button','Autoriser la remise et authentifier la facture'),note=element('p');release.type='button';release.className='erp-primary';note.setAttribute('role','status');
      const requestId=crypto.randomUUID();
      release.onclick=async()=>{if(release.disabled)return;release.disabled=true;note.textContent='Authentification de la facture…';try{
       const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
       const response=await fetch('/api/admin/order-cash?action=authorize-release',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({action:'authorize-release',confirmed:true,invoice_id:row.invoice_id,requestId})});
       const result=await response.json();
       if(!response.ok||!result.success)throw Error(response.status===403?'Autorisation Ventes ou session MFA requise.':result.error==='release_not_authorized'?'Vérifiez le paiement intégral et l’état de la commande.':result.error==='release_invoice_not_valid'?'Facture révoquée ou expirée : contrôle Direction requis.':'Autorisation non confirmée. Réessayez sans nouvel encaissement.');
       if(result.state!=='valid'){note.textContent='Authentification en attente. Vérifiez la signature et le cachet approuvés, puis réessayez. Aucun nouvel encaissement.';return;}
       note.textContent='Facture authentifiée. La remise physique reste à confirmer.';await filters.openFolder(row.id,'Facture authentifiée · poursuivre la remise physique.');
      }catch(e){note.textContent=e.message||'Autorisation non confirmée.';}finally{release.disabled=false;}};
      card.append(element('p','À effectuer uniquement lorsque le client est prêt à recevoir la commande. Cette action ne confirme pas la remise physique.'),release,note);
     }else card.append(element('p',row.invoice_authentication==='pending'?'Autorisation de remise requise auprès du service Ventes.':'Facture non valide : contrôle Direction requis avant remise.'));
    }else if(row.pickup_medium){
     card.append(element('p',row.pickup_medium==='digital'?'Facture numérique acceptée. Disponible après confirmation de la remise au dépôt.':'Paiement validé. Impression automatique après confirmation de la remise au dépôt.'));
    }else if(permissions.has('handover.write')&&filters.openFolder&&getWriteHeaders){
     const go=element('button',row.next_action==='pickup'?'Préparer la remise au client':'Préparer la livraison'),panel=element('section');go.type='button';go.className='erp-primary';
     go.onclick=async()=>{go.disabled=true;try{const {mountHandover}=await import('./handover-admin.mjs');mountHandover(panel,{getWriteHeaders,order:row,onDone:()=>filters.openFolder(row.id,'Remise enregistrée')});}catch{panel.textContent='Formulaire de remise indisponible. Réessayez.';go.disabled=false}};card.append(go,panel);
    }
   }
   if(['draft','confirmed'].includes(row.status)&&!row.delivered_eggs)action(card,'Annuler la commande','cancel',['reason'],row);
   if(timeline&&timeline.children.length>1)card.append(timeline);
  }
  if(key==='sales'&&!row.approved_at&&row.status==='fulfilled')action(card,'Comptabiliser la vente','recognize',[],row);
  if(key==='payments')action(card,'Encaisser','collect',['reference','amount','cash'],row);
 }
 // Open the next eligible operation inside the selected dossier; no transaction is submitted automatically.
 if(focused&&primaryAction)primaryAction.click();
}

const commercialApi='/api/admin/order-policies';
const htTime=s=>new Intl.DateTimeFormat('fr-FR',{timeZone:'America/Port-au-Prince',dateStyle:'short',timeStyle:'short',hour12:true}).format(s*1000)+' (Haïti)';
const htg=n=>(n/100).toFixed(2)+' HTG';
async function showPaper(id,reference){
 const {openPdfPreview}=await import('../verification/pdf-preview.mjs');
 await openPdfPreview(document.body,async()=>{
  const r=await fetch(commercialApi+'?pdf='+encodeURIComponent(id),{cache:'no-store'});
  if(!r.ok)throw Error('Pièce indisponible');
  return new Uint8Array(await r.arrayBuffer());
 },(reference||'piece-commerciale')+'.pdf');
}
function cmd(parent,title,handler){
 const b=element('button',title);b.type='button';parent.append(b);
 b.onclick=async()=>{b.disabled=true;try{await handler()}catch{parent.append(element('p','Opération indisponible. Vérifiez le dossier avant de réessayer.'))}finally{b.disabled=false}};
}
function decision(parent,title,action,base,fields,attest,headers,done){
 const panel=element('details'),form=element('form'),inputs={};
 panel.append(element('summary',title),form);parent.append(panel);
 for(const [name,label,type,initial] of [...fields,['reason','Motif','text'],['confirmed',attest,'checkbox']]){
  const l=element('label',label),i=element(typeof type==='object'?'select':'input');
  if(typeof type==='object'){
   const blank=element('option','Choisir…');blank.value='';i.append(blank);
   for(const [v,t] of Object.entries(type)){const option=element('option',t);option.value=v;i.append(option)}
  }else{i.type=type;if(type==='number'){i.min=name==='fee'?'0':'1';i.step='1'}else if(type==='text')i.maxLength=128}
  i.name="decision_"+name;i.required=true;if(initial!=null)i.value=initial;inputs[name]=i;l.append(i);form.append(l);
 }
 if(action==='payout'){
  const proof=element('input'),l=element('label','Justificatif du débit réel sur le compte opérateur');proof.name='decision_proof_ref';proof.maxLength=200;inputs.proof_ref=proof;l.append(proof);form.append(l);
  const refresh=()=>{const mobile=['103','104'].includes(inputs.cash.value);l.hidden=!mobile;proof.required=mobile;proof.disabled=!mobile;inputs.confirmed.checked=false};inputs.cash.addEventListener('change',refresh);refresh();
 }
 if(action==='quality'){
  const l=element('label','Je confirme l’autorisation sanitaire et commerciale de réintégration.'),safe=element('input');
  safe.type='checkbox';inputs.safe=safe;l.append(safe);l.hidden=true;form.append(l);
  inputs.outcome.onchange=()=>{safe.checked=false;safe.required=inputs.outcome.value==='restock';l.hidden=!safe.required};
 }
 if(action==='credit'){
  inputs.fee.readOnly=true;
  const update=()=>{
   inputs.incurred.readOnly=inputs.cause.value!=='client';
   if(inputs.incurred.readOnly)inputs.incurred.value='0.00';
   const eligible=base.delivery-Math.round(Number(inputs.incurred.value.replace(',','.'))*100);
   const total=base.method==='ratio'?Math.round(eligible*base.quantity/base.ordered):eligible;
   inputs.fee.value=(Math.max(0,total-base.fees)/100).toFixed(2);
  };
  inputs.incurred.oninput=update;update();
  inputs.cause.onchange=update;
  form.append(element('p','Erreur de GL ZEPOUL PEYI : frais applicables remboursés. Décision du client : frais déjà engagés normalement conservés. Justifier toute exception et respecter les droits du client.'));
 }
 const error=element('p'),save=element('button','Valider la décision');error.setAttribute('role','status');form.append(save,error);
 let pending;
 form.onsubmit=async e=>{
  e.preventDefault();if(save.disabled)return;save.disabled=true;
  let committed=false;
  try{
   const d={...base,action};
   for(const [k,i] of Object.entries(inputs)){
    const v=i.value.trim();
    if(['amount','fee','incurred'].includes(k)){
     if(!/^\d+([.,]\d{1,2})?$/.test(v))throw Error();
     d[k]=Math.round(Number(v.replace(',','.'))*100);
    }else d[k]=i.type==='checkbox'?i.checked:i.type==='number'?Number(v):v;
   }
   if(action==='credit'){d.justified=d.confirmed;d.exception=d.fee!==d.fee_max&&d.cause==='company'&&d.confirmed}
   if(action==='retain')d.justified=d.confirmed;
   if(action==='payout'){d.executed=d.confirmed;if(['103','104'].includes(d.cash)){d.proof=(d.cash==='103'?'MONCASH:':'NATCASH:')+d.proof.toUpperCase();d.verification_method='agent'}}
   const key=JSON.stringify(d);
   if(!pending||pending.key!==key)pending={key,id:crypto.randomUUID()};
   const h=new Headers(await headers());h.set('content-type','application/json');
   const r=await fetch(commercialApi,{method:'POST',headers:h,body:JSON.stringify({...d,requestId:pending.id})});
   if(!r.ok)throw Error();committed=true;error.textContent='Enregistré.';
   await done();
   if(['credit','receive','retain','quality','payout'].includes(action))await showPaper(pending.id);
  }catch{
   const p=error.isConnected?error:document.querySelector('[role=status]');
   if(p)p.textContent=committed?'Enregistré. Retrouvez la pièce dans le dossier.':'Non confirmé. Vérifiez le stock, le solde, le justificatif et la période. Actualisez avant de modifier la saisie.';
  }finally{save.disabled=committed}
 };
}
export async function reservationSettings(root,headers,reload){
 const r=await fetch(commercialApi,{cache:'no-store'});if(!r.ok)return;
 const {policy}=await r.json(),section=element('section');
 section.append(element('h3','Réservations et retours'),element('p','Réservation sans paiement : '+policy.hours+' h à partir de la réservation effective. Alerte dans le dernier quart de la durée, au plus une heure avant expiration. Un versement protège la commande. Remise après règlement intégral.'),
 element('p','Avant remise, seul un coût réel, justifié et légalement imputable selon les conditions acceptées peut être retenu. Après remise, les frais engagés restent normalement acquis en cas de décision du client. En cas de faute de notre part, rembourser les produits concernés et les frais applicables. Les retours physiques restent en quarantaine jusqu’au contrôle qualité.'));
 root.append(section);
 decision(section,'Modifier la durée','hours',{revision:policy.revision},[['hours','Durée en heures','number',policy.hours],['method','Frais remboursables en cas de retour partiel',{full:'Total dès le premier retour',ratio:'Prorata des quantités cumulées, arrondi au centime'},policy.method]],'Appliquer aux nouvelles réservations et réactivations.',headers,reload);
}
function lifecycle(card,row,data,filters,headers){
 if(row.hold_state){
  const label=({expired:'Réservation expirée · stock libéré',protected:'Paiement reçu · réservation protégée',warning:'Expiration proche',active:'Réservation active'})[row.hold_state];
  card.append(element('p',label+(row.hold_state==='protected'?'':' · '+htTime(row.until_s))));
 }
 if(!filters.onDocument||!filters.focus)return;
 const order_id=row.id,base={order_id},proof=['proof','Référence du justificatif','text'];
 const add=(title,a,extra,fields,ack)=>decision(card,title,a,{...base,...extra},fields,ack,headers,()=>filters.openFolder(order_id,'Décision enregistrée'));
 if(row.hold_state==='expired')add('Réactiver selon le stock','reactivate',{previous:row.hold_id},[],'Vérifier et réserver à nouveau.');
 if(['active','warning'].includes(row.hold_state))add('Prolonger la réservation','extend',{previous:row.hold_id},[['hours','Heures supplémentaires','number']],'Je valide la nouvelle échéance.');
 if(row.status==='cancelled'&&row.advance_centimes>0&&!row.retained&&row.delivery_fee_centimes>0&&!data.receipts.some(r=>r.kind==='refund')){
  add('Justifier des frais déjà engagés','retain',{},[['amount','Frais imputables (HTG)','text'],proof],'Je certifie que ces frais réels sont justifiés, légalement imputables et prévus dans les conditions acceptées.');
 }
 for(const h of data.releases||[])if(h.remaining>0)add('Réceptionner un retour · '+h.recorded_at+' · '+h.remaining+' œufs maximum','receive',{handover:h.id,revision:h.revision},[['eggs','Quantité réellement retournée','number'],proof],'Les œufs sont reçus et isolés du stock vendable.');
 for(const t of data.returns||[]){
  card.append(element('h3','Retour · '+t.evidence_ref+' · '+t.eggs+' œufs'),element('p',t.reason));
  if(!t.outcome)add('En quarantaine · contrôle qualité','quality',{intake:t.intake},[['outcome','Décision',{loss:'Perte',destroy:'Destruction',downgrade:'Déclassement',restock:'Réintégration autorisée'}],proof],'Je confirme le contrôle qualité et la décision enregistrée.');
  else card.append(element('p',({loss:'Perte',destroy:'Destruction',downgrade:'Déclassement',restock:'Réintégration autorisée'})[t.outcome]));
  if(!t.credit_id&&row.next_action==='settled')add('Établir un avoir · marchandises '+htg(t.goods_due),'credit',{intake:t.intake,goods:t.goods_due,fee_max:t.fee_max,method:t.method,delivery:t.delivery_fee_centimes,quantity:t.prior+t.eggs,ordered:t.ordered,fees:t.fees},[['cause','Responsabilité',{client:'Décision du client',company:'Erreur ou non-conformité de GL ZEPOUL PEYI'}],['incurred','Livraison engagée et imputable au client sur la commande (HTG)','text','0.00'],['fee','Livraison à rembourser (HTG) · maximum '+htg(t.fee_max),'text'],proof],'J’approuve cet avoir et confirme que les frais et exceptions sont justifiés selon les conditions acceptées et les droits du client.');
  else if(!t.credit_id)card.append(element('p','Avoir en attente de la comptabilisation de la vente. Vérification Direction requise.'));
  else if(t.due>0)add('Remboursement restant · '+htg(t.due),'payout',{credit:t.credit_id},[['amount','Montant réellement remboursé (HTG)','text',(t.due/100).toFixed(2)],['cash','Compte',{101:'Caisse',102:'Banque HTG',103:'MonCash',104:'NatCash'}],proof],'Je confirme que le remboursement a effectivement été exécuté.');
  else card.append(element('p','Avoir remboursé.'));
 }
 for(const p of data.papers||[]){
  const title=({ 'commercial.credit':'Avoir','commercial.payout':'Remboursement','order.refund':'Remboursement','return.receive':'Retour','commercial.quality':'Contrôle qualité','commercial.retain':'Justificatif de frais'})[p.action]+' · '+(p.display_reference||'Pièce commerciale');
  const kind=({'commercial.credit':'credit_note','commercial.payout':'refund_receipt','order.refund':'refund_receipt','return.receive':'return_note','commercial.quality':'quality_decision','commercial.retain':'retained_fee_certificate'})[p.action];
  if(!p.original){card.append(element('p',title+' · Source provisoire non authentifiée'));cmd(card,title,()=>showPaper(p.id,p.display_reference));const a=element('a','Télécharger PDF · '+title);a.href=commercialApi+'?pdf='+encodeURIComponent(p.id);a.download=(p.display_reference||'piece-commerciale')+'.pdf';card.append(a);if(p.eligible&&filters.onDocument)cmd(card,'Authentifier · '+title,()=>filters.onDocument({kind,id:p.id}));}
  else if(p.document_state==='valid'){card.append(element('p',title+' · Original authentifié · '+p.original));nativeActions(card,kind,p.id,p.display_reference,title);}
  else {card.append(element('p',title+' · '+(p.document_state==='expired'?'Validité expirée':'Original révoqué ou remplacé')));const a=element('a','Consulter l’archive historique');a.href=nativeUrl(kind,p.id)+'&historical=1&reference='+encodeURIComponent(p.original)+'&download=1';card.append(a);if(p.eligible&&filters.onDocument)cmd(card,'Préparer une nouvelle authentification · '+title,()=>filters.onDocument({kind,id:p.id}));}
 }
}

function renderCompactFinance(root,key,data,filters,reload,recognize){
 const form=element('form'),from=element('input'),to=element('input'),apply=element('button','Afficher'),previous=element('button','Précédent'),next=element('button','Suivant');
 from.type=to.type='date';from.value=data.from;to.value=data.to;from.required=to.required=true;apply.type='submit';previous.type=next.type='button';
 for(const [label,input] of [['Du',from],['Au',to]]){const l=element('label',label);l.append(input);form.append(l)}form.append(apply);root.append(form);
 const page=filters.offset||0;previous.disabled=page===0;next.disabled=data.nextOffset==null;
 const update=offset=>reload({...filters,from:from.value,to:to.value,offset});form.onsubmit=e=>{e.preventDefault();update(0)};previous.onclick=()=>update(Math.max(0,page-50));next.onclick=()=>update(page+50);
 const fmt=n=>Number.isSafeInteger(n)?money.format(n/100):'—';
 const date=s=>typeof s==='string'?s.slice(0,10).split('-').reverse().join('/'):'—';
 const table=(headers,records)=>{const t=element('table'),h=t.createTHead().insertRow(),b=t.createTBody();for(const title of headers){const th=element('th',title);th.scope='col';h.append(th)}for(const values of records){const row=b.insertRow();for(const v of values){const td=row.insertCell();if(v instanceof Node)td.append(v);else td.textContent=String(v??'—')}}const wrap=element('div');wrap.className='table-wrap';wrap.append(t);return wrap};
 if(key==='sales'||key==='expenses'){
  const sales=key==='sales',first=data.rows[0],count=first?.period_count??data.rows.length;
  root.classList.add('zp-books');form.className='zp-period';

  to.onchange=()=>{from.max=to.value};from.onchange=()=>{to.min=from.value};
  const report=element('section'),summary=element('div'),header=element('div');
  report.className='zp-report';summary.className='zp-totals';header.className='zp-head';
  const total=first?.period_total??0,posted=first?.period_posted??0;
  for(const [label,value] of [[sales?'Factures émises':'Dépenses enregistrées',String(count)],[sales?'Total facturé':'Montant total',fmt(total)],['Comptabilisé',fmt(posted)]]){
   const box=element('div');box.append(element('span',label),element('strong',value));summary.append(box);
  }
  if(first||page===0)root.append(summary);
  root.append(element('p',sales?'Le total facturé inclut les frais de livraison. Les encaissements sont suivis en caisse.':'Le justificatif figure sous le libellé. Ouvrez une dépense pour voir les comptes utilisés.'));
  for(const title of ['Date',sales?'Client et facture':'Dépense et justificatif',sales?'Commande':'Règlement','État','Montant (HTG)',''])header.append(element('span',title));
  if(first)report.append(header);
  for(const row of data.rows){
   const panel=element('details'),line=element('summary'),main=element('span'),detail=element('div'),posted=row.posting_status==='posted';
   const ref=row.display_reference&&!/^(CMD|DEV)-/i.test(row.display_reference.trim())?row.display_reference:'Référence à vérifier';
   const state=posted?'Comptabilisée':!sales?'À vérifier':row.approved_at?'En attente d’écriture':row.automatic_posting===1?'Traitement automatique':row.status==='fulfilled'?'À comptabiliser':'Remise en attente';
   main.append(element('strong',sales?row.customer_name:row.category),element('small',sales?ref:row.source_ref||'Justificatif non renseigné'));if(!sales&&row.beneficiary)main.append(element('small',row.beneficiary));
   const badge=element('span',state);badge.className=posted?'zp-ok':'zp-check';
   line.append(element('time',date(row.posted_day||row.day)),main,element('span',sales?row.order_reference||'—':row.cash_name||'Non renseigné'),badge,element('strong',fmt(sales?row.total_centimes:row.amount_centimes)));
   const dl=element('dl');
   const entries=sales?[['Facture',ref],['Date de facture',date(row.day)],['Comptabilisation',posted?date(row.posted_day):'En attente'],['Commande',row.order_reference],['Devis',row.quote_reference],['Œufs',row.eggs],['Marchandises',fmt(row.merchandise_centimes)],['Livraison',fmt(row.delivery_fee_centimes)]]:[['Bénéficiaire',row.beneficiary||'Non renseigné'],['Motif du paiement',row.reason||'Non renseigné'],['Compte débité',row.charge_name||'Non renseigné'],['Code du compte de paiement',row.cash_account||'Non renseigné']];
   for(const [label,value] of entries)dl.append(element('dt',label),element('dd',value??'—'));
   detail.append(dl);
   if(sales&&!posted&&!row.approved_at&&row.status==='fulfilled'){if(row.automatic_posting===1)detail.append(element('p','Comptabilisation automatique programmée après vérification du règlement et de la remise. Aucune validation supplémentaire nécessaire.'));else recognize(detail,row);}
   panel.append(line,detail);report.append(panel);
  }
  root.append(report);
  if(page||data.nextOffset!=null){const nav=element('div');nav.className='zp-pages';nav.append(previous,element('span',first?(page+1)+'–'+(page+data.rows.length)+' sur '+count:'Page vide'),next);root.append(nav)}
  if(!first)root.append(element('p',page?'Revenez à la page précédente.':'Aucune opération sur cette période.'));
  return;
 }else{
  root.append(element('p','Ouvrez une écriture pour voir le débit et le crédit.'));
  for(const row of data.rows){const panel=element('details');panel.className='erp-report-detail';const prefix=String(row.source_ref).split(':')[0],names={'invoice':'Vente comptabilisée','order-cash':'Encaissement / remboursement','payment':'Paiement client','expense':'Dépense réglée','input-buy':'Achat de fournitures','input-pay':'Paiement fournisseur','input-use':'Consommation de stock','vendor-advance':'Avance fournisseur','vendor-apply':'Imputation d’avance','after-sale':'Après-vente','cash-bank-out':'Retrait vers banque','cash-bank-in':'Dépôt bancaire confirmé','fin':'Financement','dep':'Amortissement','stock':'Mouvement de stock','reversal':'Contrepassation'};const title=element('summary',date(row.day)+' · '+(names[prefix]||'Écriture comptable')+' · '+fmt(row.debit)+' · '+(row.status==='posted'?'Validée':'Brouillon'));panel.append(title,element('p','Référence : '+row.source_ref),element('p','Total débit : '+fmt(row.debit)+' · Total crédit : '+fmt(row.credit)+(row.debit!==row.credit?' · Écart à corriger':'')),table(['Compte','Code','Débit','Crédit'],row.lines.map(l=>[l.account_name,l.account_code,fmt(l.debit),fmt(l.credit)])));root.append(panel)}
 }
 if(!data.rows.length)root.append(element('p','Aucune opération sur cette période.'));
 root.append(previous,next);
}
