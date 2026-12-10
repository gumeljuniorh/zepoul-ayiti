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
export async function renderOperational(root,key){
 if(!Object.hasOwn(specs,key))throw Error('unknown module');
 const [title,columns]=specs[key];root.replaceChildren(node('h2',title),node('p','Chargement…'));
 const response=await fetch('/api/admin/'+key,{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)throw Error('access or service unavailable');
 const data=await response.json();if(data.success!==true||!Array.isArray(data.records))throw Error('invalid response');
 root.replaceChildren(node('h2',title),node('p','Consultation sécurisée · Données staging'));
 if(!data.records.length){root.append(node('p','Aucun enregistrement.'));return}
 const table=document.createElement('table'),head=document.createElement('thead'),hr=document.createElement('tr'),body=document.createElement('tbody');
 for(const [,label] of columns){const th=node('th',label);th.scope='col';hr.append(th)}head.append(hr);
 for(const record of data.records){const tr=document.createElement('tr');for(const [field,,format] of columns){const v=record[field];tr.append(node('td',format?format(v):String(v??'—')))}body.append(tr)}
 table.append(head,body);const wrap=document.createElement('div');wrap.style.overflowX='auto';wrap.append(table);root.append(wrap,node('p','Au maximum 100 enregistrements récents.'));
}
