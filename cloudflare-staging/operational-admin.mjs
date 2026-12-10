const money=v=>Number.isSafeInteger(v)?new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG'}).format(v/100):'—';
const specs={
 audit:['Journal d’audit du personnel',[['actor_id','Acteur'],['action','Action'],['target_ref','Référence'],['recorded_at','Date et heure']]],
 inventory:['Inventaire',[['eggs_on_hand','Œufs disponibles'],['movement_count','Mouvements enregistrés']]],
 production:['Production',[['day','Date'],['active_hens','Poules actives'],['eggs','Œufs'],['rejected','Rejets'],['feed_grams','Aliment (g)']]],
 orders:['Commandes',[['id','Référence'],['customer_id','Client'],['day','Date'],['status','Statut'],['eggs','Œufs'],['unit_price_centimes','Prix unitaire',money]]],
 invoices:['Factures',[['id','Référence'],['customer_id','Client'],['day','Date'],['status','Statut'],['total_centimes','Total',money]]],
 'document-approvals':['Approbations documentaires',[['document_kind','Type'],['record_id','Document'],['verification_ref','Référence de vérification'],['approved_at','Approbation']]]
};
export const operationalKeys=Object.freeze(Object.keys(specs));
const node=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;return e};
export async function renderOperational(root,key,{getWriteHeaders}={}){
 if(!Object.hasOwn(specs,key))throw Error('unknown module');
 const [title,columns]=specs[key];root.replaceChildren(node('h2',title),node('p','Chargement…'));
 const response=await fetch('/api/admin/'+key,{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)throw Error('access or service unavailable');
 const data=await response.json();if(data.success!==true||!Array.isArray(data.records))throw Error('invalid response');
 root.replaceChildren(node('h2',title),node('p','Consultation sécurisée · Données staging'));
 if(key==='orders'&&typeof getWriteHeaders==='function')mountOrderForm(root,getWriteHeaders,()=>renderOperational(root,key,{getWriteHeaders}));
 if(!data.records.length){root.append(node('p','Aucun enregistrement.'));return}
 const table=document.createElement('table'),head=document.createElement('thead'),hr=document.createElement('tr'),body=document.createElement('tbody');
 for(const [,label] of columns){const th=node('th',label);th.scope='col';hr.append(th)}head.append(hr);
 for(const record of data.records){const tr=document.createElement('tr');for(const [field,,format] of columns){const v=record[field];tr.append(node('td',format?format(v):String(v??'—')))}body.append(tr)}
 table.append(head,body);const wrap=document.createElement('div');wrap.style.overflowX='auto';wrap.append(table);root.append(wrap,node('p','Au maximum 100 enregistrements récents.'));
}

function mountOrderForm(root,getWriteHeaders,reload){
 const form=document.createElement('form'),status=node('p',''),submit=node('button','Créer le brouillon');status.setAttribute('role','status');submit.type='submit';
 const fields={};for(const [key,label,type] of [['customer_id','Référence client','text'],['eggs','Quantité d’œufs','number'],['unit_price_centimes','Prix unitaire (centimes HTG)','number'],['delivery_fee_centimes','Livraison (centimes HTG)','number']]){const l=node('label',label),i=document.createElement('input');i.type=type;i.required=true;if(type==='number'){i.step='1';i.min=key==='delivery_fee_centimes'?'0':'1'}else i.maxLength=128;if(key==='delivery_fee_centimes')i.value='0';fields[key]=i;l.append(i);form.append(l)}
 const mode=document.createElement('select');for(const [value,label] of [['pickup','Retrait'],['delivery','Livraison']]){const o=node('option',label);o.value=value;mode.append(o)}const ml=node('label','Mode de réception');ml.append(mode);form.append(ml,submit,status);root.append(form);
 let pending=null;form.addEventListener('submit',async e=>{e.preventDefault();if(submit.disabled)return;const d={customer_id:fields.customer_id.value.trim(),eggs:Number(fields.eggs.value),unit_price_centimes:Number(fields.unit_price_centimes.value),delivery_fee_centimes:Number(fields.delivery_fee_centimes.value),handover_mode:mode.value};if(d.handover_mode==='pickup'&&d.delivery_fee_centimes!==0){status.textContent='Le retrait ne comporte pas de frais de livraison.';return}const fingerprint=JSON.stringify(d);if(!pending||pending.fingerprint!==fingerprint)pending={fingerprint,id:crypto.randomUUID()};submit.disabled=true;status.textContent='Enregistrement…';try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const response=await fetch('/api/admin/orders',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...d,id:pending.id})});const result=await response.json();if(!response.ok||result.success!==true)throw Error();pending=null;await reload()}catch{status.textContent='Enregistrement non confirmé. Réessayez avec les mêmes valeurs.'}finally{submit.disabled=false}});
}
