import {actorLabel,localEvent,businessStatus,eventNames,attachReport} from './statements.mjs';
import {v22Node,v22Chart,v22List,v22Symbol} from './erp-workspaces.mjs';
import {mountInlineCustomer} from './commercial-admin.mjs';
import {renderDepotSummary,renderProductionHealth,renderFeedSummary,feedQuantity} from './farm-inputs.mjs';
import {commercialCaisses} from './handover-admin.mjs';
import {previewInvoice} from './operations-ui.mjs';
import {renderInvoiceAuthentication} from './verify-admin.mjs';
// A distribution can precede the daily flock entry. Only a recorded zero is meaningful.
function reportedFeed(row){
 const grams=row?.feed_grams;
 return Number.isSafeInteger(grams)&&(grams>0||grams===0&&row.active_hens!=null)?grams:null;
}
const money=v=>Number.isSafeInteger(v)?new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG',currencyDisplay:'code'}).format(v/100):'—';
const specs={
 audit:['Journal d’audit du personnel',[['actor_id','Acteur'],['action','Action'],['target_ref','Référence'],['recorded_at','Date et heure'],['reason','Motif administratif']]],
 inventory:['Inventaire',[['eggs_on_hand','Stock physique'],['reserved_eggs','Œufs réservés'],['available_eggs','Œufs disponibles'],['available_cartons','Caisses complètes (30 œufs)'],['loose_eggs','Œufs hors caisse'],['movement_count','Mouvements enregistrés']]],
 production:['Production',[['day','Date'],['collection_count','Collectes'],['active_hens','Poules actives'],['eggs','Quantité collectée',commercialCaisses],['rejected','Rejets'],['saleable_eggs','Quantité commercialisable',commercialCaisses],['feed_grams','Aliment (kg)',(v,r)=>(r.active_hens!=null||v>0)&&Number.isSafeInteger(v)?new Intl.NumberFormat('fr-HT',{maximumFractionDigits:3}).format(v/1000)+' kg':'—'],['feed_trace_state','Traçabilité alimentation',v=>({lots:'Lots déduits',existing:'Rapprochée',exception:'Exception à contrôler',legacy:'Historique non rapproché',none:'Sans consommation'})[v]||'À vérifier'],['mortality','Mortalités signalées'],['stock_loss','Pertes sur stock'],['incident','Motif']]],
 orders:['Commandes',[['display_reference','Référence',(v,r)=>v||r.id],['customer_name','Client',v=>v||'Client indisponible'],['day','Date'],['status','Statut',v=>({draft:'Brouillon',confirmed:'Confirmée',fulfilled:'Remise',cancelled:'Annulée'})[v]||v],['eggs','Quantité commandée',commercialCaisses],['unit_price_centimes','Prix par caisse', (v,r)=>money(r.pricing_unit==='caisse'?v:v*30)],['pricing_unit','Base tarifaire',v=>v==='caisse'?'Caisse':'Œuf (historique)'],['merchandise_centimes','Montant marchandises',money],['delivery_fee_centimes','Livraison',money]]],
 invoices:['Factures',[['display_reference','Référence',(v,r)=>v||r.id],['customer_name','Client',v=>v||'Client indisponible'],['day','Date'],['status','Statut'],['total_centimes','Total',money]]],
 'document-approvals':['Approbations documentaires',[['document_kind','Type'],['record_id','Document'],['verification_ref','Référence de vérification'],['approved_at','Approbation']]]
};
export const operationalKeys=Object.freeze(Object.keys(specs));
const node=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;return e};
export async function renderOperational(root,key,{getWriteHeaders,canReadInvoice=false,invoiceAuthHeaders,isDirector=false,forecast=false,filters={},offset=0,onOrderCreated,createdOrderId,orderNotice}={}){
 if(!Object.hasOwn(specs,key))throw Error('unknown module');
 if(key==='audit')return renderAudit(root);
 if(key==='inventory')return renderInventoryHistory(root);
 const [title,columns]=specs[key],loading=node('p','Chargement…');root.replaceChildren(node('h2',title),loading);
 const paged=['orders','invoices'].includes(key);const query=paged&& (offset||Object.keys(filters).length)?'?'+new URLSearchParams({...filters,offset:String(offset)}):'';
 // These independent read requests must not wait for the first response to arrive.
 const responsePromise=fetch('/api/admin/'+key+query,{credentials:'same-origin',cache:'no-store'});
 if(key==='orders'&&createdOrderId){
  const confirmation=node('p',orderNotice||'Brouillon de commande enregistré.');
  confirmation.setAttribute('role','status');
  root.append(confirmation);
  if(typeof onOrderCreated==='function'){
   const open=node('button',orderNotice?'Ouvrir la commande':'Ouvrir le brouillon');
   open.type='button';
   open.onclick=()=>onOrderCreated(createdOrderId);
   root.append(open);
  }
 }
 const canCreateOrder=key==='orders'&&typeof getWriteHeaders==='function';
 const readTariff=async()=>{try{const r=await fetch('/api/admin/quotes?tariff=1',{credentials:'same-origin',cache:'no-store'});if(!r.ok)return {error:r.status===401||r.status===403?'Accès au tarif refusé. Vérifiez votre session.':'Tarif indisponible (HTTP '+r.status+').'};const data=await r.json();return data.success===true&&Number.isSafeInteger(data.defaultPriceCentimes)&&data.defaultPriceCentimes>0?{price:data.defaultPriceCentimes}:{error:'Tarif officiel par caisse non configuré. Contactez la Direction.'};}catch{return {error:'Tarif indisponible. Réessayez.'};}};
 const auxiliary=key==='production'?fetch('/api/admin/farm-inputs?view=production',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null):canCreateOrder?readTariff():Promise.resolve(null);
 let data=null,historyError='';
 try{const response=await responsePromise;if(!response.ok){historyError='Historique des commandes indisponible (HTTP '+response.status+').';if(response.status===401||response.status===403||!canCreateOrder)throw Error('access or service unavailable');}else{const result=await response.json();if(result.success!==true||!Array.isArray(result.records))throw Error('invalid response');data=result;}}
 catch(e){if(!canCreateOrder||historyError.includes('HTTP 401')||historyError.includes('HTTP 403'))throw e;historyError||='Historique des commandes indisponible.';}
 loading.remove();
 if(canCreateOrder){const entry=node('section','');entry.className='zp-daily-entry zp-unified-entry';entry.append(node('h3','Nouvelle commande'));root.append(entry);const message=node('p','Chargement du tarif…'),retry=node('button','Réessayer le chargement du tarif');message.setAttribute('role','status');retry.type='button';retry.hidden=true;entry.append(message,retry);
 const showTariff=price=>{if(!entry.isConnected)return;if(Number.isSafeInteger(price?.price)&&price.price>0){message.remove();retry.remove();mountOrderForm(entry,getWriteHeaders,(id,orderNotice)=>renderOperational(root,key,{getWriteHeaders,canReadInvoice,invoiceAuthHeaders,onOrderCreated,orderNotice,createdOrderId:id}),price.price);}else{message.textContent=price?.error||'Tarif indisponible.';retry.hidden=false;}};
 retry.onclick=async()=>{retry.disabled=true;message.textContent='Chargement du tarif…';try{showTariff(await readTariff());}finally{retry.disabled=false;}};
 showTariff(await auxiliary);}
 if(!data){root.append(node('p',historyError+' La création reste soumise aux contrôles du serveur.'));return;}
 if(key==='production'){
  const inputs=await auxiliary;
  const lots=inputs?.lots?.filter?.(x=>x.category==='feed'&&['kg','g'].includes(x.unit)&&x.available_milli>0)??[];
  if(!inputs?.success)root.append(node('p','Stock d’aliments indisponible. Aucune déduction automatique sans lot.'));
  const reload=()=>renderOperational(root,key,{getWriteHeaders,isDirector,forecast});
  root.classList.add('zp-production-workspace');
  const today=dateHT(),row=data.records.find(x=>x.day===today),recorded=row?.active_hens!=null,feed=reportedFeed(row);
  const overview=node('section','');overview.className='zp-production-today';
  overview.append(node('h3','Aujourd’hui · '+dateFR(today)),stockCards([['Poules vivantes',Number.isSafeInteger(data.flock?.current?.after_count)?stockNum.format(data.flock.current.after_count):'À confirmer'],['Œufs commercialisables',Number.isSafeInteger(row?.saleable_eggs)?commercialCaisses(row.saleable_eggs):'Non saisi'],['Aliments consommés',feed===null?'Non saisi':new Intl.NumberFormat('fr-HT',{maximumFractionDigits:3}).format(feed/1000)+' kg'],['Suivi de l’élevage',recorded?'Enregistré':'À enregistrer']]));
  if(recorded&&['exception','legacy'].includes(row.feed_trace_state)){const warning=node('p',row.feed_trace_state==='exception'?'Alimentation du jour : exception à contrôler. Coût complet non confirmé.':'Alimentation du jour : historique non rapproché.');warning.className='zp-visible-warning';root.append(warning);}
  const daily=node('section','');daily.className='zp-daily-entry zp-unified-entry';daily.append(node('h3','Opérations du jour'));const feeding=renderFeedSummary(overview,inputs);
  const board=node('div','');board.className='ux-board';
  const facts=overview.querySelector('.erp-kpis');
  const stock=feeding.querySelectorAll('strong')[2]?.textContent;
  if(stock){const box=node('article','');box.append(node('p','Stock alimentaire'),node('strong',stock));facts.insertBefore(box,facts.lastElementChild)}
  const houses=node('section','');houses.className='ux-houses';houses.append(node('h3','Poulaillers'));
  if(data.flock?.houses?.length){
   houses.append(stockTable(['Poulailler','Vivantes','Capacité'],data.flock.houses.map(h=>[h.name,h.living??'—',h.capacity??'—'])));
  }else houses.append(node('p','Aucun poulailler à afficher dans le registre.'));
  const stats=node('div','');stats.className='ux-stat-pair';stats.append(collectionHistory(data.records),houses);
  board.append(overview,stats);root.append(daily,board,feeding);
  if(typeof getWriteHeaders==='function'){
   const collect=node('section','');collect.className='zp-admin-card zp-production-operation';collect.append(node('h3','Enregistrer une collecte'));daily.append(collect);
   await mountCollectionForm(collect,getWriteHeaders,reload,data.records,data.flock?.houses||[]);
  }
  mountFlock(daily,data.flock,data.records,getWriteHeaders,reload,isDirector);
  if(typeof getWriteHeaders==='function'){
   const care=node('section','');care.className='zp-admin-card zp-production-operation';care.append(node('h3','Consommation alimentaire et suivi quotidien'));daily.append(care);
   mountDistributions(care,data,inputs,lots,getWriteHeaders,reload,isDirector);const sheet=node("details","");sheet.append(node("summary","Suivi quotidien et alimentation antérieure · ne pas ressaisir les distributions"));care.append(sheet);mountProductionForm(sheet,getWriteHeaders,reload,lots,data.records,inputs?.issues||[],data.flock?.current);
  }
  renderProductionHealth(daily,inputs,{getWriteHeaders,reload});
  const tools=node('nav','');tools.className='ux-operations';tools.setAttribute('aria-label','Opérations avicoles');
  const jump=(label,section)=>{
   const b=node('button',label);b.type='button';b.onclick=()=>{
    if(section.tagName==='DETAILS')section.open=true;
    section.tabIndex=-1;section.focus({preventScroll:true});section.scrollIntoView({block:'start'});
   };tools.append(b);
  };
  for(const item of daily.querySelectorAll(':scope > section')){
   const title=item.querySelector('h3')?.textContent;
   if(title)jump(title.startsWith('Enregistrer')?'Saisir une collecte':title.startsWith('Consommation')?'Alimentation':title.startsWith('Santé')?'Santé animale':title,item);
  }
  jump('Stock alimentaire',feeding);board.insertBefore(tools,stats);
  farmOverview(board,{data,inputs,row,feed,today,overview,stats,tools,feeding,daily,root,forecast});
  const depot=node('div','');renderDepotSummary(depot,inputs);for(const p of depot.querySelectorAll('details'))p.open=false;root.append(depot);
  if(Array.isArray(data.collections)&&data.collections.length){const section=node('details','');section.className='erp-report-detail';section.append(node('summary','Historique des collectes'));for(const c of data.collections)section.append(node('p',new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'medium',timeZone:'America/Port-au-Prince',hourCycle:'h23'}).format(new Date(c.recorded_at))+' · '+commercialCaisses(c.eggs-(c.rejected||0))+' · Rejets : '+(c.rejected||0)+' · '+c.day+(c.house_name?' · '+c.house_name:'')));root.append(section);}
 }
 const recordsRoot=key==='orders'&&typeof getWriteHeaders==='function'?node('details',''):root;if(recordsRoot!==root){recordsRoot.className='erp-report-detail';recordsRoot.append(node('summary','Historique des commandes'));if(createdOrderId||Object.keys(filters).length||offset)recordsRoot.open=true;root.append(recordsRoot);}
 if(paged){const form=node('form',''),inputs={};for(const [name,label,type] of [['q','Client ou référence','search'],['from','Du','date'],['to','Au','date']]){const l=node('label',label),i=node('input','');i.type=type;i.name=name;i.value=filters[name]||'';i.maxLength=200;l.append(i);form.append(l);inputs[name]=i}const search=node('button','Filtrer'),clear=node('button','Effacer les filtres');search.type='submit';clear.type='button';form.append(search,clear);recordsRoot.append(form);form.onsubmit=e=>{e.preventDefault();if(inputs.from.value&&inputs.to.value&&inputs.from.value>inputs.to.value)return;renderOperational(root,key,{getWriteHeaders,canReadInvoice,invoiceAuthHeaders,onOrderCreated,filters:Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value])),offset:0})};clear.onclick=()=>renderOperational(root,key,{getWriteHeaders,canReadInvoice,invoiceAuthHeaders,onOrderCreated});const nav=node('div',''),prev=node('button','Précédent'),next=node('button','Suivant');prev.type=next.type='button';prev.disabled=offset===0;next.disabled=data.nextOffset!==offset+100;prev.onclick=()=>renderOperational(root,key,{getWriteHeaders,canReadInvoice,invoiceAuthHeaders,onOrderCreated,filters,offset:Math.max(0,offset-100)});next.onclick=()=>renderOperational(root,key,{getWriteHeaders,canReadInvoice,invoiceAuthHeaders,onOrderCreated,filters,offset:offset+100});nav.append(prev,next);recordsRoot.append(nav,node('p',data.records.length?'Résultats '+(offset+1)+'–'+(offset+data.records.length):'Aucun résultat.'));}
 if(!data.records.length){recordsRoot.append(node('p','Aucun enregistrement.'));return}
 const table=document.createElement('table'),head=document.createElement('thead'),hr=document.createElement('tr'),body=document.createElement('tbody');
 for(const [,label] of columns){const th=node('th',label);th.scope='col';hr.append(th)}if(key==='invoices'&&canReadInvoice)hr.append(node('th','PDF'));head.append(hr);
 for(const record of data.records){const tr=document.createElement('tr');for(const [field,,format] of columns){const v=record[field];tr.append(node('td',format?format(v,record):String(v??'—')))}if(key==='invoices'&&canReadInvoice){const td=node('td','');if(record.invoice_authentication==='pending')td.append(node('p','Authentification automatique en attente · actualisez la liste.'));else if(['expired','revoked','cancelled'].includes(record.invoice_authentication))td.append(node('p','Original non valide · archive Direction.'));else if(record.status==='issued'){if(record.invoice_authentication==='valid')td.append(node('p','Authentifiée automatiquement · 12 mois'));const b=node('button','Aperçu'),a=node('a','Télécharger');b.type='button';b.onclick=()=>previewInvoice(record.id,record.display_reference);a.href='/api/admin/native-document-source?kind=invoice&record='+encodeURIComponent(record.id)+'&download=1';a.download=(record.display_reference||'facture')+'.pdf';td.append(b,document.createTextNode(' '),a);if(invoiceAuthHeaders&&!record.invoice_authentication){const auth=node('button','Authentifier'),panel=node('div','');auth.type='button';auth.onclick=async()=>{auth.disabled=true;try{await renderInvoiceAuthentication(panel,{id:record.id,reference:record.display_reference,getWriteHeaders:invoiceAuthHeaders})}catch(e){panel.textContent=e.message;auth.disabled=false}};td.append(auth,panel);}}tr.append(td)}body.append(tr)}
 table.append(head,body);const wrap=document.createElement('div');wrap.className='table-wrap';wrap.style.overflowX='auto';wrap.append(table);if(key==='production'){const history=node('details','');history.className='erp-report-detail';history.append(node('summary','Historique quotidien de production'),wrap,node('p','Au maximum 100 enregistrements récents.'));root.append(history);
  const actions=root.querySelector('.ux-operations');
  if(actions){const b=node('button','Historique');b.type='button';b.onclick=()=>{history.open=true;history.querySelector('summary').focus();history.scrollIntoView({block:'start'})};actions.append(b)}
 }else{recordsRoot.append(wrap);if(!paged)recordsRoot.append(node('p','Au maximum 100 enregistrements récents.'));}
}

async function renderAudit(root){
 const [title,columns]=specs.audit,form=node('form',''),status=node('p',''),body=node('div',''),controls=node('div',''),prev=node('button','Précédent'),next=node('button','Suivant'),apply=node('button','Rechercher'),reset=node('button','Effacer les filtres'),inputs={};
 status.setAttribute('role','status');prev.type=next.type=reset.type='button';apply.type='submit';
 for(const [name,label,type] of [['q','Acteur, action ou référence','search'],['from','Du','date'],['to','Au','date']]){const l=node('label',label),i=node('input','');i.type=type;i.name=name;if(name==='q')i.maxLength=128;l.append(i);form.append(l);inputs[name]=i}
 for(const [name,label,options] of [['actor','Collaborateur'],['group','Famille',[['order.','Commande et caisse'],['handover.','Dépôt'],['production.','Production'],['participation.','Investissements'],['bank.','Banque'],['input.','Intrants'],['salary.','Salaires']]],['action','Nature',Object.entries(eventNames)],['posting','Écriture associée',[['draft','Brouillon'],['posted','Comptabilisée']]],['amount','Montant comptabilisé en HTG']]){
  const l=node('label',label),i=node(options?'select':'input','');i.name=name;
  if(options){for(const [v,t] of [['','Tous'],...options]){const o=node('option',t);o.value=v;i.append(o)}}else{i.maxLength=128;if(name==='amount')i.inputMode='decimal'}
  l.append(i);form.append(l);inputs[name]=i;
 }
 const more=node('details','');more.append(node('summary','Filtres avancés'));
 for(const name of ['actor','group','action','posting','amount'])more.append(inputs[name].parentElement);
 form.append(more);
 form.append(apply,reset);controls.append(prev,next);root.replaceChildren(node('h2',title),form,status,body,controls);
 let filters={},offset=0,sequence=0;
 async function load(n){const current=++sequence;prev.disabled=next.disabled=true;status.textContent='Chargement…';body.replaceChildren();try{const params=new URLSearchParams({...filters,offset:String(n)});const r=await fetch('/api/admin/audit?'+params,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error();const data=await r.json();if(data.success!==true||!Array.isArray(data.records))throw Error();if(current!==sequence)return;
 for(const k of ['posting','amount'])inputs[k].parentElement.hidden=!data.financial;
 const labels=[['actor','Collaborateur'],['action','Opération'],['business_reference','Pièce'],['time','Heure d’Haïti'],['entry','Comptabilisation liée'],['reason','Motif']];
 const table=node('table',''),head=node('thead',''),hr=node('tr',''),tbody=node('tbody',''),rows=[];
 for(const [,label] of labels){const th=node('th',label);th.scope='col';hr.append(th)}head.append(hr);
 for(const x of data.records){
  const tr=node('tr',''),values=[actorLabel(x),eventNames[x.action]||'Événement enregistré',x.business_reference||'Événement technique',localEvent(x.recorded_at),
   x.journal_reference?money(x.amount_centimes)+' · '+x.journal_reference+' · '+businessStatus(x.posting_status)+' · ZEPOUL ERP':'—',x.reason||'—'];
  rows.push(values);
  values.forEach((v,i)=>{
   const td=node('td',v);
   if(i===2){const more=node('details','');more.append(node('summary','Détails techniques et audit'),node('p',[x.event_reference,x.action,x.id,x.target_ref,x.actor_id].join(' · ')));td.append(more)}
   tr.append(td);
  });
  tbody.append(tr);
 }
 table.append(head,tbody);body.style.overflowX='auto';body.append(table);offset=n;
 if(rows.length){
  const title='Activités par collaborateur',period=(filters.from?localEvent(filters.from):'Début du registre')+' au '+(filters.to?localEvent(filters.to):'dernier événement');
  attachReport(body,'activites',()=>({title,period,confidential:true,sections:[
   {headers:['Périmètre','Journal des événements'],right:2,widths:[125,383],rows:[['Sélection','Événements '+(n+1)+' à '+(n+rows.length)+(data.nextOffset!=null?' · suite disponible':'')+' · Les écritures liées ne sont pas des ventes supplémentaires.'],['Filtres',Object.entries(filters).filter(([key,v])=>v&&key!=='from'&&key!=='to').map(([key,v])=>{const input=inputs[key];return input.parentElement.firstChild.textContent+' • '+(input.selectedOptions?.[0]?.textContent||v)}).join(' · ')||'Tous les événements autorisés sur la période']]},
   {headers:labels.map(x=>x[1]),right:6,widths:[82,87,100,73,100,66],rows}
  ]}));
 }
 status.textContent=rows.length?'Événements '+(n+1)+'–'+(n+rows.length)+' · Les écritures liées sont indiquées sur la même ligne.':'Aucun enregistrement.';prev.disabled=n===0;next.disabled=data.nextOffset!==n+100;
 }catch{if(current===sequence){status.textContent='Journal indisponible ou accès non autorisé.';prev.disabled=n===0}}}
 form.addEventListener('submit',e=>{e.preventDefault();const from=inputs.from.value,to=inputs.to.value;if(from&&to&&from>to){status.textContent='Période invalide.';return}filters=Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value.trim()]));load(0)});
 reset.addEventListener('click',()=>{form.reset();filters={};load(0)});prev.addEventListener('click',()=>load(Math.max(0,offset-100)));next.addEventListener('click',()=>load(offset+100));await load(0);
}

function mountOrderForm(root,getWriteHeaders,reload,priceCentimes){
 const form=document.createElement('form'),status=node('p',''),submit=node('button','Préparer la commande (brouillon)');status.setAttribute('role','status');submit.type='submit';
 const search=node('input',''),searchLabel=node('label','Rechercher un client par nom ou téléphone'),find=node('button','Rechercher'),selection=document.createElement('select'),selectionLabel=node('label','Client / Raison sociale'),feedback=node('p','');
 search.type='search';search.name='order_customer_search';search.placeholder='Nom ou téléphone';search.maxLength=200;find.type='button';selection.name='customer_id';selection.required=true;feedback.setAttribute('role','status');
 searchLabel.append(search);selectionLabel.append(selection);form.append(searchLabel,find,selectionLabel,feedback);
 let customerSequence=0;
 async function loadCustomers(){const sequence=++customerSequence,query=search.value.trim();selection.disabled=true;selection.replaceChildren();feedback.textContent='Chargement des clients…';try{const response=await fetch('/api/admin/customers?offset=0'+(query?'&q='+encodeURIComponent(query):''),{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error();const data=await response.json();if(data.success!==true||!Array.isArray(data.rows))throw Error();if(sequence!==customerSequence)return;
 const placeholder=node('option','Sélectionner un client');placeholder.value='';placeholder.disabled=true;placeholder.selected=true;selection.append(placeholder);
 for(const row of data.rows){if(typeof row.id!=='string'||!row.id||typeof row.name!=='string')continue;const contact=row.profile?.phone||row.profile?.whatsapp||row.contact;const o=node('option',row.name+(contact?' · '+contact:''));o.value=row.id;selection.append(o)}feedback.textContent=selection.options.length===1?'Aucun client trouvé.':data.nextOffset!=null?'Affinez la recherche pour voir les autres clients.':'Sélectionnez le client souhaité.';selection.disabled=false;
 }catch{if(sequence===customerSequence)feedback.textContent='Liste indisponible. Réessayez la recherche.';}}
 find.addEventListener('click',loadCustomers);search.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();loadCustomers()}});search.addEventListener('input',()=>{++customerSequence;selection.disabled=true;selection.replaceChildren();feedback.textContent='Lancez la recherche pour sélectionner un client.'});
 const fields={customer_id:selection};for(const [key,label] of [['caisses','Quantité de caisses (30 œufs)',''],['caisse_price','Prix par caisse (HTG)'],['delivery_fee','Livraison (HTG)']]){const l=node('label',label),i=document.createElement('input');i.type='number';i.name=key;i.required=true;i.step=key==='caisses'?'1':'0.01';i.min=key==='caisses'?'1':key==='caisse_price'?'0.01':'0';if(key==='delivery_fee')i.value='0';if(key==='caisse_price'){i.value=(priceCentimes/100).toFixed(2);i.readOnly=true;}fields[key]=i;l.append(i);form.append(l)}
 const priceNote=node('p','1 caisse = 30 œufs. Prix exact.');const total=node('p','');total.setAttribute('role','status');form.append(priceNote,total);
 const cents=value=>{const m=/^(\d+)(?:\.(\d{1,2}))?$/.exec(value);if(!m)return NaN;const n=Number(m[1])*100+Number((m[2]||'').padEnd(2,'0'));return Number.isSafeInteger(n)?n:NaN};
 function orderAmounts(){const count=Number(fields.caisses.value),price=cents(fields.caisse_price.value),delivery=cents(fields.delivery_fee.value);if(!Number.isSafeInteger(count)||count<=0||!Number.isSafeInteger(count*30)||!Number.isSafeInteger(price)||price<=0||!Number.isSafeInteger(delivery)||delivery<0||!Number.isSafeInteger(count*price+delivery)||count*price+delivery>1e12)return null;return {eggs:count*30,unit_price_centimes:price,pricing_unit:'caisse',delivery_fee_centimes:delivery,total:count*price+delivery}}
 function refresh(){const a=orderAmounts();total.textContent=a?'Total prévu : '+money(a.total)+' · '+commercialCaisses(a.eggs):'Quantité ou prix à vérifier.'}for(const k of ['caisses','caisse_price','delivery_fee'])fields[k].addEventListener('input',refresh);refresh();
 const mode=document.createElement('select');for(const [value,label] of [['pickup','Retrait'],['delivery','Livraison']]){const o=node('option',label);o.value=value;mode.append(o)}const ml=node('label','Mode de réception');ml.append(mode);form.append(ml,submit,status);
 const buyer=node('fieldset',''),items=node('fieldset',''),review=node('section','');
 buyer.className='ux-party';items.className='ux-lines';review.className='ux-review';form.className='ux-order';
 buyer.append(node('legend','01   Client'),searchLabel,find,selectionLabel,feedback);
 items.append(node('legend','02   Quantité et livraison'),fields.caisses.parentElement,fields.caisse_price.parentElement,fields.delivery_fee.parentElement,ml,priceNote);
 const sendToCash=node('button','Valider et envoyer en caisse');
 sendToCash.type='submit';
 const other=node('details','');other.append(node('summary','Autres options'),submit);
 review.append(node('h3','Récapitulatif'),total,sendToCash,other,status);form.append(buyer,items,review);
 const entry=node('section','');root.append(entry,form);const inline=mountInlineCustomer(entry,{getWriteHeaders,canOpen:()=>!submit.disabled,onCreated:row=>{++customerSequence;search.value=row.name;const o=node('option',row.name+(row.contact?' · '+row.contact:''));o.value=row.id;selection.replaceChildren(o);selection.disabled=false;selection.value=row.id;feedback.textContent='Nouveau client enregistré et sélectionné : '+row.name;selection.focus();saveOrder();}});
 let pending=null;
 const cache=getWriteHeaders?.recovery;
 const storeOrder=()=>cache?.write('order',{query:search.value,customer:selection.value,qty:fields.caisses.value,fee:fields.delivery_fee.value,mode:mode.value,pending});
 function saveOrder(){if(cache&&!submit.disabled&&!pending)storeOrder().catch(cache.draftFailure);}
 if(cache){
  submit.disabled=true;
  form.addEventListener('input',saveOrder);form.addEventListener('change',saveOrder);
  cache.read('order').then(async draft=>{
   if(draft){
    search.value=draft.query;fields.caisses.value=draft.qty;fields.delivery_fee.value=draft.fee;
    mode.value=draft.mode;pending=draft.pending;refresh();
    status.textContent=pending?'Enregistrement à vérifier. Reprenez la même commande.':'Commande reprise.';
   }
   const seq=customerSequence+1;
   await loadCustomers();
   if(draft?.customer&&seq===customerSequence)selection.value=draft.customer;
   submit.disabled=false;
  }).catch(cache.draftFailure);
 }else loadCustomers();
 form.addEventListener('submit',async e=>{e.preventDefault();if(submit.disabled)return;if(inline.isOpen()){status.textContent='Terminez ou fermez la création du client.';return}if(selection.disabled||!selection.value){status.textContent='Sélectionnez un client dans la liste.';return}const amounts=orderAmounts();if(!amounts){status.textContent='Quantité, prix exact par caisse ou livraison invalide.';return}const {total:ignored,...canonical}=amounts;const d={customer_id:selection.value,...canonical,handover_mode:mode.value};if(d.handover_mode==='pickup'&&d.delivery_fee_centimes!==0){status.textContent='Le retrait ne comporte pas de frais de livraison.';return}const fingerprint=JSON.stringify(d);if(pending&&pending.fingerprint!==fingerprint){status.textContent='Une commande reste à vérifier. Reprenez les mêmes données.';return;}
 submit.disabled=sendToCash.disabled=true;status.textContent='Enregistrement…';try{const headers=new Headers(await getWriteHeaders());
 pending??={fingerprint,id:crypto.randomUUID(),...(e.submitter===sendToCash?{issueId:crypto.randomUUID()}:{})};await storeOrder();headers.set('content-type','application/json');const response=await fetch('/api/admin/orders',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...d,id:pending.id})});const result=await response.json();
 if(!response.ok&&['price_not_configured','configured_price_required','customer_archived'].includes(result.error)){pending=null;await storeOrder();}
 if(!response.ok||result.success!==true)throw Error(result.error==='price_not_configured'?'Tarif officiel non configuré.':result.error==='configured_price_required'?'Le tarif a changé. Actualisez après vérification du dossier.':result.error==='customer_archived'?'Client archivé. Vérifiez sa fiche.':response.status===401||response.status===403?'Autorisation refusée. Vérifiez votre session et les droits Ventes.':'Enregistrement non confirmé (HTTP '+response.status+').');const createdOrderId=result.id||pending.id;
 let notice;
 if(pending.issueId){
  const post=async(path,data)=>{
   const res=await fetch('/api/admin/'+path,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify(data)});
   const answer=await res.json();
   if(!res.ok||!answer.success)throw Error(answer.message||'Autorisation ou disponibilité à vérifier.');
  };
  try{
   await post('operations?action=issue',{id:createdOrderId,requestId:pending.issueId,revision:0});
   await post('orders/confirm',{id:createdOrderId});
   notice='Commande confirmée et disponible en caisse.';
  }catch(error){
   notice='Commande enregistrée. Vérifiez son état dans le dossier avant de poursuivre. '+error.message;
  }
 }
 cache?.clear('order');pending=null;
 if(root.isConnected)await reload(createdOrderId,notice);
 }catch(e){status.textContent=(e.message||'Enregistrement non confirmé.')+' Ne créez pas de doublon : vérifiez le dossier avant de réessayer.'}finally{submit.disabled=sendToCash.disabled=false}});
}

function mountFlock(root,flock,history,getWriteHeaders,reload,isDirector){
 const section=node('section',''),current=flock?.current,legacy=history.find(r=>Number.isSafeInteger(r.active_hens));section.className='zp-flock-workspace';section.append(node('h3','Cheptel'));const totals=node('details','');totals.className='erp-report-detail';totals.append(node('summary','Bilan du cheptel depuis l’inventaire initial'),stockCards([['Poules vivantes',current?String(current.after_count):'À confirmer'],['Mortalités depuis inventaire initial',String(flock?.totals?.deaths??0)],['Entrées depuis inventaire initial',String(flock?.totals?.entries??0)]]));
 if(!current&&legacy)section.append(node('p','Dernier effectif déclaré : '+legacy.active_hens+' le '+legacy.day+'. Confirmez le comptage physique avant de commencer le registre.'));
 if(flock?.houses?.length){const h=node('details','');h.append(node('summary','Occupation des poulaillers'),stockTable(['Poulailler','Capacité','Vivantes'],flock.houses.map(x=>[x.name,x.capacity,x.living])));section.append(h);}
 if(flock?.coverage){const details=node('details','');details.append(node('summary','Effectif par lot'),stockTable(['Lot','Type','Reçues','Mortalités','Sorties','Vivantes'],[...(flock.lots||[]).map(l=>[l.lot,l.breed,l.received,l.deaths,l.exits,l.living]),['Non identifié','Effectif antérieur / autres entrées','—','—','—',flock.coverage.unattributed]]));section.append(details);}
 if(!current&&typeof getWriteHeaders==='function'&&!isDirector)section.append(node('p','La Direction doit confirmer le comptage initial avant les entrées et mortalités.'));
 if(typeof getWriteHeaders==='function'&&(current||isDirector)){const form=node('form',''),type=node('select',''),n=node('input',''),reason=node('input',''),status=node('p',''),save=node('button','Valider le mouvement'),label=node('label','Nombre de poules'),kindLabel=node('label','Mouvement'),reasonLabel=node('label','Motif / constat');const options=current?[['mortality','Déclarer une mortalité'],['entry','Entrée hors achat (transfert / autre)'],['exit','Sortie de poules'],...(isDirector?[['adjustment','Corriger après comptage (Direction)']]:[])]:[['initial','Confirmer l’effectif initial (Direction)']];for(const [v,t] of options){const o=node('option',t);o.value=v;type.append(o)}n.type='number';n.step='1';n.min='0';n.max='1000000000';n.required=true;reason.required=true;reason.maxLength=200;kindLabel.append(type);label.append(n);reasonLabel.append(reason);save.type='submit';status.setAttribute('role','status');const lot=node('select',''),lotLabel=node('label','Lot concerné');lot.name='purchase_id';const unassigned=node('option','Effectif non identifié · '+(flock?.coverage?.unattributed??current?.after_count??0)+' poules');unassigned.value='';lot.append(unassigned);for(const l of flock?.lots||[]){if(l.living<=0)continue;const o=node('option',l.lot+' · '+l.breed+' · '+l.living+' vivantes');o.value=l.id;lot.append(o)}lotLabel.append(lot);const house=node('select',''),houseLabel=node('label','Poulailler concerné');houseLabel.append(house);const syncCap=()=>{const uses=['mortality','exit'].includes(type.value);const positions=(flock?.locations||[]).filter(x=>(x.purchase_id||'')===lot.value);const cap=uses?(positions.find(x=>(x.house_id||'unassigned')===house.value)?.living??0):1000000000;n.max=String(cap);n.min=['initial','adjustment'].includes(type.value)?'0':'1';};const syncLot=()=>{const uses=['mortality','exit'].includes(type.value);lotLabel.hidden=houseLabel.hidden=!uses;lot.disabled=house.disabled=!uses;house.required=uses;house.replaceChildren();const blank=node('option','Sélectionner le lieu réel');blank.value='';house.append(blank);for(const x of (flock?.locations||[]).filter(x=>(x.purchase_id||'')===lot.value&&x.living>0)){const o=node('option',x.house_name+' · '+x.living+' vivantes');o.value=x.house_id||'unassigned';house.append(o)}if(house.options.length===2)house.selectedIndex=1;syncCap();};type.onchange=lot.onchange=syncLot;house.onchange=syncCap;syncLot();form.append(kindLabel,lotLabel,houseLabel,label,reasonLabel,save,status);const action=node('section','');action.append(node('h4',current?'Mortalité et mouvements du cheptel':'Confirmer l’effectif initial'),form);action.className='zp-admin-card zp-production-operation';let pending=null;
 if(isDirector){
  const valueNote=node('p','En validant cette mortalité, vous confirmez la perte au prorata de la valeur comptable du lot si son historique est complet.');
  const updateNote=()=>{valueNote.hidden=type.value!=='mortality'||!lot.value;};
  form.insertBefore(valueNote,save);form.addEventListener('change',updateNote);updateNote();
 }
 section.insertBefore(action,section.querySelector('details'));form.onsubmit=async e=>{e.preventDefault();if(save.disabled)return;const quantity=Number(n.value),payload={action:'flock',kind:type.value,quantity,expected_count:current?.after_count??null,reason:reason.value.trim(),...(!lot.disabled&&lot.value?{purchase_id:lot.value}:{}),...(isDirector&&type.value==='mortality'&&lot.value?{confirm_carrying_value:true}:{}),...(!house.disabled&&house.value&&house.value!=='unassigned'?{house_id:house.value}:{})};if(!Number.isSafeInteger(quantity)||quantity<0||!payload.reason)return;const key=JSON.stringify(payload);if(pending&&pending.key!==key){status.textContent='Vérifiez le mouvement précédent avant de modifier les données.';return;}pending??={key,id:crypto.randomUUID()};save.disabled=true;try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch('/api/admin/production',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...payload,id:pending.id})});const d=await r.json();if(!r.ok||!d.success){status.textContent=d.message||'Mouvement refusé. Vérifiez les droits ou l’effectif.';if([400,403,409].includes(r.status))pending=null;return;}pending=null;await reload();}catch{status.textContent='Mouvement non confirmé. Réessayez avec les mêmes données.';}finally{save.disabled=false}};}
 if(flock?.events?.length){const details=node('details','');details.className='zp-flock-history';details.append(node('summary','Historique de l’effectif'),stockTable(['Date','Mouvement','Lot','Poulailler','Quantité','Effectif après','Motif'],flock.events.map(e=>[e.day,({initial:'Inventaire initial',entry:'Entrée',mortality:'Mortalité',exit:'Sortie',adjustment:'Comptage corrigé'})[e.kind],e.purchase_lot||'—',e.house_name||'—',e.quantity,e.after_count,e.reason])));const historyButton=node('button','Historique du cheptel');historyButton.type='button';historyButton.onclick=()=>{details.open=true;details.scrollIntoView?.({block:'nearest'});};section.append(historyButton,details);}section.append(totals);root.append(section);
}

// Exact kilogram entry; persisted quantities and API contract remain integer grams.
export function feedGrams(value){
 const m=/^(\d+)(?:[.,](\d{1,3}))?$/.exec(String(value).trim());
 if(!m)return NaN;
 const n=Number(m[1])*1000+Number((m[2]||'').padEnd(3,'0'));
 return Number.isSafeInteger(n)&&n>=0&&n<=1000000000?n:NaN;
}
function mountProductionForm(root,getWriteHeaders,reload,lots=[],history=[],issues=[],flock=null){
 const form=document.createElement('form'),status=node('p',''),submit=node('button','Valider le suivi de l’élevage');status.setAttribute('role','status');submit.type='submit';
 const fields={};for(const [key,label,type] of [['day','Date du suivi','date'],['active_hens','Poules actives','number'],['feed_kg','Aliments consommés (kg)','number']]){
  const l=node('label',label),i=document.createElement('input');i.type=type;i.required=true;if(type==='number'){i.step=key==='feed_kg'?'0.001':'1';i.min='0';i.max=key==='feed_kg'?'1000000':'1000000000';if(key==='feed_kg')i.inputMode='decimal';}else{i.max=new Date().toISOString().slice(0,10);i.value=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());}fields[key]=i;l.append(i);form.append(l);
 }
 const equivalent=node('p','');equivalent.setAttribute('role','status');fields.feed_kg.name='feed_kg';fields.feed_kg.parentNode.after(equivalent);
 const showKg=()=>{const n=feedGrams(fields.feed_kg.value),hens=Number(fields.active_hens.value);equivalent.textContent=Number.isSafeInteger(n)&&Number.isSafeInteger(hens)&&hens>0?'Par poule : '+new Intl.NumberFormat('fr-HT',{maximumFractionDigits:1}).format(n/hens)+' g':fields.feed_kg.value!==''&&!Number.isSafeInteger(n)?'Quantité invalide (3 décimales maximum).':'';};fields.feed_kg.addEventListener('input',showKg);fields.active_hens.addEventListener('input',showKg);showKg();
 const feedPanel=node('section',''),feedMode=node('select',''),feedReason=node('input',''),feedRows=node('div',''),existingRows=node('div',''),addLot=node('button','Sélectionner un lot d’aliments');
 feedMode.name='feed_mode';for(const [v,label] of [['lots','Déduire du stock'],['existing','Consommation déjà enregistrée'],['exception','Hors stock / preuve indisponible']]){const o=node('option',label);o.value=v;feedMode.append(o)}
 feedMode.value=lots.length?'lots':'exception';
 const feedModeLabel=node('label','Origine des aliments'),reasonLabel=node('label','Motif et justificatif');feedModeLabel.append(feedMode);feedReason.name='feed_exception';feedReason.maxLength=200;reasonLabel.append(feedReason);
 addLot.type='button';const selections=[];
 function addFeedLot(){if(selections.length>=12)return;const row=node('div',''),lot=node('select',''),grams=node('input',''),remove=node('button','Retirer ce lot'),l=node('label','Lot réellement consommé'),g=node('label','Quantité de ce lot (kg)');lot.name='feed_lot_id';grams.name='feed_lot_kg';grams.type='number';grams.min='0.001';grams.max='1000000';grams.step='0.001';grams.inputMode='decimal';const blank=node('option','Choisir le lot');blank.value='';lot.append(blank);for(const x of lots){const o=node('option',x.item_name+' · '+x.lot+' · '+(x.available_milli/1000)+' '+x.unit+(x.expiry?' · Exp. '+x.expiry:''));o.value=x.id;lot.append(o)}l.append(lot);g.append(grams);remove.type='button';const record={lot,grams,row};selections.push(record);row.append(l,g,remove);feedRows.append(row);remove.onclick=()=>{if(selections.length>1){selections.splice(selections.indexOf(record),1);row.remove();syncFeed()}};syncFeed()}
 const checked=[];
 for(const issue of issues.filter(x=>x.category==='feed'&&x.kind==='consumption'&&!x.production_linked&&['kg','g'].includes(x.unit)&&Number.isSafeInteger(x.quantity_milli))){const l=node('label',issue.day+' · '+issue.item_name+' · '+issue.quantity_milli/1000+' '+issue.unit+' · '+issue.reason),input=node('input','');input.type='checkbox';l.prepend(input);existingRows.append(l);checked.push({input,issue,label:l})}
 function syncFeed(){const active=feedGrams(fields.feed_kg.value)>0;feedPanel.hidden=!active;feedMode.disabled=!active;const mode=feedMode.value;feedRows.hidden=addLot.hidden=mode!=='lots';existingRows.hidden=mode!=='existing';reasonLabel.hidden=mode!=='exception';feedReason.disabled=!active||mode!=='exception';feedReason.required=active&&mode==='exception';for(const s of selections){s.lot.disabled=s.grams.disabled=!active||mode!=='lots';s.lot.required=active&&mode==='lots';s.grams.required=active&&mode==='lots'&&selections.length>1;if(selections.length===1)s.grams.value=fields.feed_kg.value;s.grams.readOnly=selections.length===1}for(const r of checked){r.label.hidden=r.issue.day!==fields.day.value;r.input.disabled=!active||mode!=='existing'||r.label.hidden;if(r.input.disabled)r.input.checked=false}}
 feedPanel.append(feedModeLabel,feedRows,addLot,existingRows,reasonLabel,node('p','Pas de double déduction. Toute exception reste à contrôler (coût incomplet).'));form.append(feedPanel);addLot.onclick=addFeedLot;if(lots.length)addFeedLot();feedMode.onchange=syncFeed;form.addEventListener('input',syncFeed);syncFeed();
 const incidents=node('section','');incidents.append(node('h4','Pertes d’œufs en stock (si applicable)'));
 for(const [k,t] of [['stock_loss','Pertes en stock (hors rejets)'],['incident','Motif des pertes']]){
  const l=node('label',t),i=document.createElement('input');i.name=k;
  if(k!=='incident'){i.type='number';i.min='0';i.step='1'}else i.maxLength=160;
  fields[k]=i;l.append(i);incidents.append(l);
 }
 form.append(incidents);
 const yieldInfo=node('p','');form.append(yieldInfo);
 const previous=history.filter(r=>r.day<fields.day.value).sort((a,b)=>b.day.localeCompare(a.day))[0];
 if(previous&&Number.isSafeInteger(previous.active_hens))fields.active_hens.value=previous.active_hens-(previous.mortality||0);
 const refreshCare=()=>{if(flock&&fields.day.value>=flock.day){fields.active_hens.value=String(flock.after_count);fields.active_hens.readOnly=true;}else fields.active_hens.readOnly=false;const row=history.find(r=>r.day===fields.day.value);submit.disabled=!!row&&row.active_hens!=null;yieldInfo.textContent=submit.disabled?'Suivi déjà saisi. Collectes toujours possibles.':'Quantités collectées : '+commercialCaisses(row?.eggs??0);};fields.day.addEventListener('change',()=>{refreshCare();showKg();syncFeed();});refreshCare();showKg();
 form.append(submit,status);root.append(form);
 let pending=null;form.addEventListener('submit',async e=>{
  e.preventDefault();if(submit.disabled)return;
  const d={action:'husbandry',day:fields.day.value,eggs:0,rejected:0,active_hens:Number(fields.active_hens.value),feed_grams:feedGrams(fields.feed_kg.value)};if(!Number.isSafeInteger(d.feed_grams)){status.textContent='Indiquez la consommation réelle en kg (3 décimales maximum).';return;}
  if(Number(fields.stock_loss.value)){
   d.mortality=0;d.stock_loss=Number(fields.stock_loss.value);d.incident=fields.incident.value.trim();
   if(!d.incident||d.mortality>d.active_hens){status.textContent='Indiquez le motif des pertes d’œufs.';return}
  }
  if(d.feed_grams){if(feedMode.value==='lots'){d.feed_lots=selections.map(s=>({lot_id:s.lot.value,grams:feedGrams(s.grams.value)}));if(!d.feed_lots.length||d.feed_lots.some(s=>!s.lot_id||!Number.isSafeInteger(s.grams)||s.grams<=0)||new Set(d.feed_lots.map(s=>s.lot_id)).size!==d.feed_lots.length||d.feed_lots.reduce((n,s)=>n+s.grams,0)!==d.feed_grams){status.textContent='Les quantités des lots doivent correspondre exactement à la consommation totale, sans doublon.';return}}else if(feedMode.value==='existing'){const selected=checked.filter(r=>r.input.checked&&!r.input.disabled);if(!selected.length||selected.reduce((n,r)=>n+(r.issue.unit==='kg'?r.issue.quantity_milli:r.issue.quantity_milli/1000),0)!==d.feed_grams){status.textContent='Sélectionnez les consommations du jour correspondant exactement au total.';return}d.feed_existing=selected.map(r=>r.issue.id)}else{d.feed_exception=feedReason.value.trim();if(!d.feed_exception){status.textContent='Indiquez le motif et la preuve disponible.';return}}}
  const fingerprint=JSON.stringify(d);if(!pending||pending.fingerprint!==fingerprint)pending={fingerprint,id:crypto.randomUUID()};
  submit.disabled=true;status.textContent='Enregistrement…';
  try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const response=await fetch('/api/admin/production',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...d,id:pending.id})});const result=await response.json();
   if(!response.ok||result.success!==true){status.textContent=response.status===409?'Vérifiez la date, la période et la disponibilité du lot choisi. Aucun nouvel enregistrement confirmé.':response.status===403?'Autorisation d’écriture requise.':'Enregistrement non confirmé. Réessayez avec les mêmes valeurs.';return;}
   pending=null;await reload();
  }catch{status.textContent='Enregistrement non confirmé. Réessayez avec les mêmes valeurs.';}finally{submit.disabled=false;}
 });
}

async function mountCollectionForm(root,getWriteHeaders,reload,history,houses=[]){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());
 const form=node('form',''),date=node('input',''),qty=node('input',''),loose=node('input',''),rejected=node('input',''),label=node('label','Caisses collectées'),looseLabel=node('label','Œufs hors caisse'),rejectLabel=node('label','Œufs rejetés'),dayLabel=node('label','Date de la collecte'),status=node('p',''),save=node('button','Enregistrer la collecte'),total=node('p','');
 date.type='date';date.name='collection_day';date.value=today;date.max=today;date.required=true;dayLabel.append(date);
 qty.type='number';qty.name='collection_caisses';qty.min='0';qty.max='33333333';qty.step='1';qty.required=true;qty.value='0';label.append(qty);for(const [i,name,max,l] of [[loose,'collection_loose',29,looseLabel],[rejected,'collection_rejected',1000000000,rejectLabel]]){i.type='number';i.name=name;i.min='0';i.max=String(max);i.step='1';i.value='0';i.required=true;l.append(i);}
 const house=node('select',''),houseLabel=node('label','Poulailler (si identifié)');house.name='collection_house';for(const [id,title] of [['','Non affecté / collecte mixte'],...houses.map(x=>[x.id,x.name])]){const o=node('option',title);o.value=id;house.append(o)}houseLabel.append(house);houseLabel.hidden=!houses.length;
 const refresh=()=>{const row=history.find(r=>r.day===date.value);total.textContent='Total commercialisable pour cette date : '+commercialCaisses(row?.saleable_eggs??0);};date.onchange=refresh;refresh();
 status.setAttribute('role','status');save.type='submit';form.className='zp-collection-form';form.append(dayLabel,houseLabel,label,looseLabel,rejectLabel,total,save,status);
 root.append(form);
 const draftStatus=node('p','Chargement du brouillon…');draftStatus.setAttribute('role','status');form.append(draftStatus);
 const fields=[date,qty,loose,rejected,house],lock=v=>{for(const field of fields)field.disabled=v;};
 let revision=0,pendingId=null,ready=false,conflicted=false,queue=Promise.resolve(),draftSaved=null;
 const snapshot=()=>({day:date.value,caisses:qty.value,loose_eggs:loose.value,rejected_eggs:rejected.value,house_id:house.value,pending_id:pendingId});
 const requestDraft=async draft=>{
  if(conflicted)throw Error('Brouillon modifié ailleurs. Rechargez la page avant de continuer.');
  const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
  const r=await fetch('/api/admin/collection-draft',{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:JSON.stringify({revision,draft})}),d=await r.json();
  if(!r.ok||!d.success||!Number.isSafeInteger(d.revision)){if(r.status===409)conflicted=true;throw Error(conflicted?'Brouillon modifié ailleurs. Rechargez la page.':'Brouillon non enregistré. Réessayez.');}
  revision=d.revision;draftSaved=JSON.stringify(draft);draftStatus.textContent=draft===null?'Aucun brouillon.':'Brouillon enregistré.';
 };
 const persist=draft=>{const run=queue.then(()=>draftSaved===JSON.stringify(draft)?undefined:requestDraft(draft));queue=run.catch(e=>{draftStatus.textContent=e.message||'Brouillon non enregistré.';});return run;};
 save.disabled=true;lock(true);
 try{
  const r=await fetch('/api/admin/collection-draft',{credentials:'same-origin',cache:'no-store'}),d=await r.json();
  if(!r.ok||!d.success||!Number.isSafeInteger(d.revision))throw Error();
  revision=d.revision;draftSaved=JSON.stringify(d.draft??null);
  if(d.draft){date.value=d.draft.day;qty.value=d.draft.caisses;loose.value=d.draft.loose_eggs;rejected.value=d.draft.rejected_eggs;
   if(d.draft.house_id&&![...house.options].some(o=>o.value===d.draft.house_id))throw Error('Le poulailler du brouillon est indisponible.');house.value=d.draft.house_id;pendingId=d.draft.pending_id;refresh();}
  ready=true;lock(!!pendingId);save.disabled=false;
  draftStatus.textContent=pendingId?'Collecte précédente à vérifier : réessayez avec les mêmes données.':d.draft?'Brouillon repris.':'Aucun brouillon.';
 }catch(e){draftStatus.textContent='Brouillon indisponible. Actualisez avant de saisir une collecte.';return;}
 form.addEventListener('input',()=>{if(!ready||pendingId||save.disabled)return;draftStatus.textContent='Sauvegarde…';persist(snapshot()).catch(()=>{});});
 form.onsubmit=async e=>{
  e.preventDefault();if(!ready||save.disabled)return;
  const caisses=Number(qty.value),loose_eggs=Number(loose.value),rejected_eggs=Number(rejected.value);
  if(!date.value||[qty,loose,rejected].some(i=>i.value==='')||![caisses,loose_eggs,rejected_eggs].every(n=>Number.isSafeInteger(n)&&n>=0)||caisses>33333333||loose_eggs>29||caisses*30+loose_eggs+rejected_eggs<1||caisses*30+loose_eggs+rejected_eggs>1000000000){status.textContent='Vérifiez les quantités.';return;}
  const d={action:'collection',day:date.value,caisses,loose_eggs,rejected_eggs,...(house.value?{house_id:house.value}:{})};
  pendingId??=crypto.randomUUID();save.disabled=true;lock(true);
  try{
   await persist(snapshot()); // Durable request identity before any stock effect.
   const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
   const response=await fetch('/api/admin/production',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...d,id:pendingId})}),result=await response.json();
   if(!response.ok||!result.success){status.textContent=result.message||'Collecte non confirmée. Réessayez avec les mêmes données.';
    if(response.status===400||response.status===403||response.status===409&&result.error==='period_locked'){const id=pendingId;pendingId=null;try{await persist(snapshot());}catch(e){pendingId=id;throw e;}}return;}
   // If clear fails, the persisted request identity remains safe to retry.
   status.textContent='Collecte ajoutée au stock.';await persist(null);pendingId=null;qty.value=loose.value=rejected.value='0';status.textContent='Collecte enregistrée.';
   try{await reload();}catch{status.textContent='Collecte enregistrée. Actualisez les données sans ressaisir.';}
  }catch{status.textContent='Sauvegarde ou collecte non confirmée. Réessayez avec les mêmes données.';}
  finally{save.disabled=false;lock(!!pendingId);}
 };

}
const stockNum=new Intl.NumberFormat('fr-HT');
const stockQty=n=>Number.isSafeInteger(n)?stockNum.format(n)+' œufs ('+stockNum.format(Math.floor(Math.abs(n)/30))+' caisse(s) + '+Math.abs(n)%30+')':'Non renseigné';
const dateHT=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());
const dateFR=s=>s.split('-').reverse().join('/');
function stockCards(entries){const grid=node('div','');grid.className='erp-kpis';for(const [label,v] of entries){const card=node('article','');card.append(node('p',label),node('strong',v));grid.append(card)}return grid}
function stockTable(headers,rows){const wrap=node('div','');wrap.className='table-wrap';const table=node('table',''),tr=table.createTHead().insertRow();for(const h of headers){const th=node('th',h);th.scope='col';tr.append(th)}const body=table.createTBody();for(const row of rows){const r=body.insertRow();for(const value of row)r.insertCell().textContent=value??'—'}wrap.append(table);return wrap}
function inventoryChart(records){
 const section=node('section','');section.append(node('h3','Entrées et sorties par jour'));
 const values=records.slice().reverse().slice(-14),scale=Math.max(1,...values.flatMap(r=>[r.entries,r.exits]));
 const chart=node('div','');chart.className='erp-stock-chart';chart.setAttribute('role','img');chart.setAttribute('aria-label','Entrées et sorties des 14 derniers jours de la période, valeurs détaillées dans le tableau.');
 for(const r of values){const col=node('div',''),bars=node('div','');bars.className='erp-stock-bars';for(const [key,c] of [['entries','in'],['exits','out']]){const bar=node('span','');bar.className='erp-stock-'+c;bar.style.height=(r[key]/scale*100)+'%';bar.title=dateFR(r.day)+' : '+stockNum.format(r[key]);bars.append(bar)}col.append(bars,node('small',r.day.slice(8)+'/'+r.day.slice(5,7)));chart.append(col)}
 section.append(chart,node('p','Vert : entrées · Bleu : sorties · Derniers 14 jours maximum'));return section
}
export async function renderInventoryHistory(root,{view='daily'}={}){
 const daily=view==='daily',status=node('p',''),content=node('section',''),current=node('section',''),form=node('form',''),from=node('input',''),to=node('input',''),kind=node('select',''),search=node('input',''),apply=node('button','Afficher'),prev=node('button','Précédent'),next=node('button','Suivant');
 const today=dateHT();from.type=to.type='date';from.value=today.slice(0,7)+'-01';to.value=today;from.required=to.required=true;from.max=to.max=today;apply.type='submit';prev.type=next.type='button';status.setAttribute('role','status');
 for(const [label,input] of [['Du',from],['Au',to]]){const l=node('label',label);l.append(input);form.append(l)}
 if(!daily){for(const [value,label] of Object.entries({all:'Tous les mouvements',production:'Production',sale:'Retrait / livraison',loss:'Pertes',return:'Retours',adjustment:'Ajustements'})){const option=node('option',label);option.value=value;kind.append(option)}search.type='search';search.maxLength=128;for(const [label,input] of [['Type',kind],['Référence',search]]){const l=node('label',label);l.append(input);form.append(l)}}
 form.append(apply);const presets=node('div','');presets.className='daily-actions';for(const [label,days] of [['Aujourd’hui',0],['7 jours',6],['Ce mois',null]]){const b=node('button',label);b.type='button';b.onclick=()=>{to.value=dateHT();const d=new Date(to.value+'T12:00:00Z');if(days!==null)d.setUTCDate(d.getUTCDate()-days);from.value=days===null?to.value.slice(0,7)+'-01':d.toISOString().slice(0,10);load(0)};presets.append(b)}
 const title=node('h2',daily?'Inventaire général':'Historique des mouvements d’œufs'),intro=node('p',daily?'Consultez les œufs et tous les articles du dépôt au même endroit.':'Retrouvez chaque mouvement enregistré : production, remise, perte, retour ou ajustement.');root.classList.add('zp-stock-workspace');current.className='zp-stock-current';const period=node('section','');period.className='zp-stock-period';period.append(node('h3',daily?'Historique des œufs · période de consultation':'Période de consultation'),presets,form,status,content);form.classList.add('zp-stock-filters');const depot=node('section','');const strip=node('header','');strip.className='ux-stock-title';strip.append(title,intro);
 depot.className='ux-inventory-detail';root.replaceChildren(strip,...(daily?[current,depot]:[]),period);const depotReady=daily?(async()=>{depot.append(node('p','Chargement du dépôt…'));const d=await fetch('/api/admin/farm-inputs?view=depot',{credentials:'same-origin',cache:'no-store'}).then(async r=>r.ok?r.json():null).catch(()=>null);depot.replaceChildren();renderDepotSummary(depot,d,{expanded:true});})():Promise.resolve();if(!daily){const pagination=node('div','');pagination.className='zp-stock-pagination';pagination.append(prev,next);root.append(pagination);}
 let generation=0,offset=0;
 async function load(n=0){
  const run=++generation;prev.disabled=next.disabled=true;status.textContent='Chargement…';content.replaceChildren();if(daily)current.replaceChildren(node('p','Actualisation de la situation actuelle…'));
  try{const params=new URLSearchParams({view,from:from.value,to:to.value,...(!daily?{kind:kind.value,q:search.value.trim(),offset:String(n)}:{})});
   const res=await fetch('/api/admin/inventory?'+params,{credentials:'same-origin',cache:'no-store'}),d=await res.json();if(run!==generation)return;if(!res.ok||!d.success||!Array.isArray(d.records))throw Error();offset=n;
   status.textContent='Période du '+dateFR(d.from)+' au '+dateFR(d.to)+' · Dates enregistrées dans le registre.';
   if(daily){const latest=d.records[0],first=d.records.at(-1),sum=k=>d.records.reduce((n,r)=>n+r[k],0);
    const stock=d.current||{},summary=node('div','');summary.className='zp-pilotage-grid zp-inventory-summary';
    for(const [key,label] of [['available_eggs','Disponible à la vente'],['reserved_eggs','Réservé aux commandes'],['physical_eggs','Stock physique enregistré']]){
     const n=stock[key],valid=Number.isSafeInteger(n)&&n>=0,card=node('article','');
     card.className='zp-pilotage-metric'+(key==='available_eggs'?' zp-pilotage-primary':'');
     card.append(node('p',label),node('strong',valid?stockNum.format(Math.floor(n/30))+' caisses'+(n%30?' + '+stockNum.format(n%30)+' œufs':''):'Non disponible'));
     if(valid)card.append(node('small',stockNum.format(n)+' œufs au total'));
     summary.append(card);
    }
    current.replaceChildren(node('h3','Stock d’œufs actuel — hors filtre'),summary,node('p','Stock enregistré, déduction faite des réservations actives pour le disponible.'));
    content.append(node('h3','Bilan de la période'),stockCards([['Stock initial',stockQty(first?.opening)],['Entrées de la période',stockQty(sum('entries'))],['Sorties de la période',stockQty(sum('exits'))],['Stock final',stockQty(latest?.closing)]]));
    if(d.records.length){const series=d.records.slice(0,14).reverse();
    content.append(v22Chart('Mouvements récents',series,[{key:'entries',title:'Entrées',bar:true},{key:'exits',title:'Sorties',bar:true}],'œufs'));
    const graph=node('details','');graph.className='zp-stock-chart-details';graph.append(node('summary','Afficher le graphique des entrées et sorties'),inventoryChart(d.records));content.append(graph);}
    content.append(node('h3','Clôture quotidienne calculée'),stockTable(['Date','Ouverture','Collectés','Rejets','Entrées','Sorties','Stock final'],d.records.map(r=>[dateFR(r.day),stockNum.format(r.opening),r.collected===null?'Non saisi':stockNum.format(r.collected),r.rejected===null?'—':stockNum.format(r.rejected),stockNum.format(r.entries),stockNum.format(r.exits),stockQty(r.closing)])),node('p','Stock calculé, non compté physiquement. Réservations historiques non reconstituées. Aujourd’hui : provisoire.'));
   }else{const labels={production:'Production',sale:'Remise client',loss:'Perte',return:'Retour au stock',adjustment:'Ajustement'};content.append(stockTable(['Date','Opération','Entrée','Sortie','Référence'],d.records.map(r=>[dateFR(r.day),r.kind==='sale'&&r.handover_mode?(r.handover_mode==='pickup'?'Retrait client':'Livraison client'):labels[r.kind]||r.kind,r.eggs_delta>0?stockQty(r.eggs_delta):'—',r.eggs_delta<0?stockQty(-r.eggs_delta):'—',r.order_reference||r.source_ref])),node('p','Heures historiques non fiables. Solde quotidien dans Inventaire.'));
    if(!d.records.length)content.append(node('p','Aucun mouvement enregistré.'));prev.disabled=n===0;next.disabled=d.nextOffset==null;}
  }catch{if(run===generation){status.textContent='Historique indisponible ou période invalide (366 jours maximum).';if(daily)current.replaceChildren(node('p','Situation actuelle indisponible.'));}}
 }
 form.onsubmit=e=>{e.preventDefault();load(0)};prev.onclick=()=>load(Math.max(0,offset-50));next.onclick=()=>load(offset+50);await Promise.all([load(),depotReady]);
}

function mountDistributions(root,data,inputs,lots,headers,reload,director){
 const today=dateHT(),houses=data.flock?.houses||[],count=data.feeding?.n;
 const form=node('form',''),house=node('select',''),lot=node('select',''),qty=node('input','');
 const submit=node('button','Enregistrer la distribution'),msg=node('p','');
 msg.setAttribute('role','status');submit.type='submit';
 function add(field,name,title){
  const label=node('label',title);field.name=name;field.required=true;label.append(field);form.append(label);
 }
 function option(field,id,text){const o=node('option',text);o.value=id;field.append(o)}
 for(const x of houses)option(house,x.id,x.name);
 const available=lots.filter(x=>x.day<=today&&(!x.expiry||x.expiry>=today));
 for(const x of available)option(lot,x.id,x.item_name+' · '+x.lot+' · '+(x.available_milli/(x.unit==='kg'?1000:1000000))+' kg');
 qty.inputMode='decimal';qty.autocomplete='off';
 add(house,'distribution_house','Poulailler');add(lot,'distribution_lot','Type d’aliment et lot');add(qty,'distribution_kg','Quantité distribuée (kg)');
 form.append(submit);root.append(form,msg);
 if(!available.length||!houses.length){submit.disabled=true;msg.textContent=!houses.length?'Aucun poulailler enregistré.':'Aucun lot utilisable disponible.'}
 const hens=data.flock?.current?.after_count,grams=reportedFeed(data.records.find(x=>x.day===today));
 const week=data.feedWeek,stock=inputs?.feedSummary;
 const kg=stock?.length&&stock.every(x=>['g','kg'].includes(x.unit))?stock.reduce((s,x)=>s+x.available_milli/(x.unit==='g'?1000000:1000),0):null;
 const rate=week?.days===7&&week.grams>0&&kg!=null?Math.floor(kg*7000/week.grams*10)/10:null;
 const stats=[['Distributions du jour',count??'—'],['Moyenne du jour par poule',hens>0&&grams!=null?stockNum.format(grams/hens)+' g':'—'],['Autonomie · 7 jours complets',rate==null?'Historique insuffisant':stockNum.format(rate)+' j']];
 if(Number.isSafeInteger(data.feeding?.cost_centimes))stats.push(['Coût des distributions du jour',money(data.feeding.cost_centimes)]);
 root.append(stockCards(stats));
 const history=node('details','');history.append(node('summary','Dernières distributions'));
 const stamp=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',hourCycle:'h23',timeZone:'America/Port-au-Prince'});
 const buttons=[submit];let busy=false,pending;
 async function save(body){
  if(busy)return;
  const key=JSON.stringify(body);
  if(pending&&pending.key!==key){msg.textContent='Vérifiez la distribution en attente avant de modifier la saisie.';return}
  pending??={key,id:crypto.randomUUID()};
  busy=true;buttons.forEach(b=>b.disabled=true);msg.textContent='Enregistrement…';
  try{
   const h=new Headers(await headers());h.set('content-type','application/json');
   const r=await fetch('/api/admin/production',{method:'POST',credentials:'same-origin',headers:h,body:JSON.stringify({...body,id:pending.id})});
   const v=await r.json();
   if(!r.ok||!v.success||v.id!==pending.id){
    if([400,403,409].includes(r.status))pending=null;
    msg.textContent=v.message||'Enregistrement non confirmé. Vérifiez vos droits et le stock.';
   }else{
    msg.textContent='Opération enregistrée.';
    const host=root.closest('.zp-production-workspace');
    const draft=[...(host?.querySelectorAll('input[name],textarea[name],select[name]')||[])].filter(x=>!form.contains(x)&&!x.readOnly&&!x.disabled&&x.type!=='hidden'&&x.type!=='password'&&x.value&&x.value!==x.defaultValue&&x.tagName!=='SELECT').map(x=>[x.name,x.value]);
    return reload().then(()=>{
     for(const [name,value] of draft){
      const matches=[...host.querySelectorAll('input[name],textarea[name]')].filter(x=>x.name===name&&!x.readOnly&&!x.disabled);
      if(matches.length===1&&!matches[0].value){matches[0].value=value;matches[0].dispatchEvent(new Event('input',{bubbles:true}))}
     }
    });
   }
  }catch{msg.textContent='Réponse indisponible. Réessayez avec les mêmes données.'}
  busy=false;buttons.forEach(b=>b.disabled=false);submit.disabled=!available.length||!houses.length;
 }
 form.onsubmit=e=>{e.preventDefault();const grams=feedGrams(qty.value);
  if(!grams||!lot.value||!house.value){msg.textContent='Indiquez un poids positif avec trois décimales au maximum.';return}
  save({day:today,action:'feed',grams,lot_id:lot.value,house_id:house.value});
 };
 for(const x of data.distributions||[]){
  const p=node('p',dateFR(x.day)+' · '+stamp.format(new Date(x.recorded_at.replace(' ','T')+'Z'))+' · '+x.house+' · '+x.item+' · '+x.grams/1000+' kg'+(x.reason?' · Annulée — '+x.reason:''));history.append(p);
  if(director&&x.day===today&&!x.reason){
   const undo=node('button','Annuler et rétablir le stock');undo.type='button';buttons.push(undo);p.append(undo);
   undo.onclick=()=>{const reason=prompt('Motif de la correction (4 à 200 caractères). Saisissez ensuite la bonne distribution.');if(reason?.trim().length>=4&&reason.length<=200)save({day:today,action:'feed-correct',event_id:x.id,reason})};
  }
 }
 root.append(history);
}


// Keep observations separate. Missing measurements are never interpreted as zero.
function collectionHistory(records){
 const chart=node('section',''),header=node('header',''),body=node('div',''),metric=node('select','');
 chart.className='ux-farm-plot';metric.setAttribute('aria-label','Indicateur historique');
 for(const [key,label] of [['eggs','Œufs collectés'],['saleable_eggs','Commercialisables'],['rejected','Rejets'],['active_hens','Poules actives']]){
  const option=node('option',label);option.value=key;metric.append(option);
 }
 header.append(node('h3','Évolution'),metric);chart.append(header,body);
 const draw=()=>{
  const key=metric.value;
  const rows=records.filter(r=>typeof r.day==='string'&&Number.isSafeInteger(r[key])&&r[key]>=0)
   .sort((a,b)=>a.day.localeCompare(b.day)).slice(-14);
  body.replaceChildren();
  if(!rows.length){
   const empty=node('div','');empty.className='ux-empty';
   empty.append(node('strong','Historique indisponible'),node('p','Aucune mesure enregistrée pour cet indicateur.'));body.append(empty);return;
  }
  const max=Math.max(1,...rows.map(r=>r[key]));
  const plot=node('div','');plot.className='ux-bars';
  for(const row of rows){
   const col=node('div',''),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   const rect=document.createElementNS(svg.namespaceURI,'rect');
   const height=100*row[key]/max;
   for(const [k,v] of Object.entries({width:'100%',height:height+'%',y:(100-height)+'%',rx:3}))rect.setAttribute(k,v);
   svg.setAttribute('aria-hidden','true');svg.append(rect);
   col.title=dateFR(row.day)+' · '+stockNum.format(row[key]);col.append(node('strong',stockNum.format(row[key])),svg,node('small',dateFR(row.day).slice(0,5)));plot.append(col);
  }
  body.append(plot,node('small','Dernières journées renseignées · '+dateFR(rows[0].day)+' au '+dateFR(rows.at(-1).day)));
 };
 metric.onchange=draw;draw();return chart;
}

// The operation editors stay mounted. Navigating the cockpit never clears a draft.
function farmOverview(board,{data,inputs,row,feed,today,overview,stats,tools,feeding,daily,root,forecast}){
 const el=v22Node,grid=el('div','v22-grid'),kpis=el('div','v22-kpis'),heading=el('header','v22-head');
 const nf=n=>Number.isSafeInteger(n)?stockNum.format(n):'—';
 const percent=r=>r&&Number.isSafeInteger(r.eggs)&&Number.isSafeInteger(r.active_hens)&&r.eggs>=0&&r.active_hens>0&&r.eggs<=r.active_hens?r.eggs*100/r.active_hens:null;
 const pct=n=>Number.isFinite(n)?n.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})+' %':'—';
 const alive=data.flock?.current?.after_count;
 const houses=data.flock?.houses||[];
 const rate=percent(row);
 const title=el('div');title.append(el('h2','','Production avicole'),el('small','','Situation du '+dateFR(today)));heading.append(title);
 const go=(label,target)=>{
  const b=el('button','',label);b.type='button';b.onclick=()=>{target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'start'})};return b;
 };
 const quick=el('nav','v22-quick');quick.setAttribute('aria-label','Accès aux opérations');
 for(const button of [...tools.children])quick.append(button);
 heading.append(quick);
 const previous=data.records.find(d=>d.day===new Date(Date.parse(today)-86400000).toISOString().slice(0,10));
 const change=(v,p,points=false)=>{
  if(!Number.isFinite(v)||!Number.isFinite(p)||(!p&&!points))return 'Comparaison indisponible';
  const delta=points?v-p:100*(v-p)/p;
  return (delta>0?'+':'')+delta.toLocaleString('fr-FR',{maximumFractionDigits:1})+(points?' pt':' %')+' depuis hier';
 };
 for(const [label,value,note,icon] of [
  ['Poules actives',nf(alive),houses.length?houses.length+' poulailler'+(houses.length>1?'s':''):'Effectif du registre','bird'],
  ['Œufs collectés',nf(row?.eggs),change(row?.eggs,previous?.eggs),'egg'],
  ['Taux de ponte',pct(rate),change(rate,percent(previous),true),'activity'],
  ['Commercialisables',nf(row?.saleable_eggs),change(row?.saleable_eggs,previous?.saleable_eggs),'package-check']
 ]){
  const tile=el('article','v22-box');tile.append(v22Symbol(icon),el('span','',label),el('strong','',value),el('small','',value==='—'?'Donnée indisponible':note));kpis.append(tile);
 }
 const history=data.records.filter(d=>typeof d.day==='string'&&d.day<=today).sort((a,b)=>a.day.localeCompare(b.day));
 const area=el('div','v22-wide'),periods=el('div','v22-switch');
 function update(days){
  const start=new Date(Date.parse(today)-(days-1)*86400000).toISOString().slice(0,10);
  const list=history.filter(r=>r.day>=start).map(r=>({...r,rate:percent(r)}));
  const chart=v22Chart('Évolution de la collecte',list,[{title:'Œufs collectés',key:'eggs',bar:true,color:1},{title:'Taux de ponte',key:'rate',percent:true,color:0}],'œufs');
  chart.firstElementChild.lastElementChild.replaceWith(periods);
  for(const button of periods.children)button.setAttribute('aria-pressed',String(button.value===String(days)));
  if(list.length<days)chart.append(el('small','v22-note',list.length+' jour(s) renseigné(s) sur '+days+' · Les jours absents ne sont pas comptés comme nuls.'));
  area.replaceChildren(chart);
 }
 for(const n of [7,14,30]){const b=el('button','',n+' j');b.type='button';b.value=String(n);b.onclick=()=>update(n);periods.append(b)}
 update(14);
 const nutrition=v22List('Alimentation',[
  ['Stock disponible',feedQuantity(inputs?.success?inputs.feedSummary:null,'available_milli')],
  ['Consommation du jour',feedQuantity(inputs?.success?inputs.feedSummary:null,'today_milli')],
  ['Autonomie estimée',Number.isFinite(inputs?.feedAutonomyDays)?inputs.feedAutonomyDays.toLocaleString('fr-FR')+' jours':'Non fournie']
 ]);
 nutrition.classList.add('v22-feed');
 if(forecast&&!Number.isFinite(inputs?.feedAutonomyDays)){
  const target=nutrition.lastElementChild.lastElementChild,load=el('button','','Voir sur 7 jours');
  load.type='button';target.replaceChildren(load);
  load.onclick=async()=>{
   load.disabled=true;load.textContent='Chargement…';
   try{
    const response=await fetch('/api/admin/order-policies?summary=forecast',{credentials:'same-origin',cache:'no-store'});
    if(!response.ok)throw Error();
    const d=await response.json();
    if(d.success!==true||d.asOf!==today||d.estimateOnly!==true||!Number.isSafeInteger(d.daysRecorded)||d.daysRecorded<0||d.daysRecorded>7)throw Error();
    target.textContent=Number.isFinite(d.feedAutonomyDays)&&d.feedAutonomyDays>=0?d.feedAutonomyDays.toLocaleString('fr-FR',{maximumFractionDigits:1})+' jours':'Non disponible';
    nutrition.append(el('small','v22-note','Consommation sur 7 jours, hors péremptions futures.'));
   }catch{load.disabled=false;load.textContent='Indisponible · Réessayer'}
  };
 }
 const feedLots=inputs?.items?.filter(x=>x.category==='feed'&&Number.isSafeInteger(x.threshold_milli)&&Number.isSafeInteger(x.on_hand_milli)&&Number.isSafeInteger(x.expired_milli)&&x.on_hand_milli-x.expired_milli<=x.threshold_milli);
 if(feedLots?.length)nutrition.append(el('p','v22-warning',feedLots.length+' article(s) au seuil de réapprovisionnement'));
 nutrition.append(go('Consulter les stocks',feeding));
 const compare=el('section','v22-box v22-wide v22-compare');compare.append(el('h3','','Performance par poulailler'));
 const records=(data.collections||[]).filter(c=>c.day===today);
 const assigned=h=>records.filter(c=>c.house_id!=null&&h.id!=null?c.house_id===h.id:!!c.house_name&&c.house_name===h.name&&houses.filter(k=>k.name===h.name).length===1);
 const total=(xs,key)=>xs.every(c=>Number.isSafeInteger(c[key]))?xs.reduce((v,c)=>v+c[key],0):null;
 const complete=!!row&&records.length>0&&Number.isSafeInteger(row.eggs)&&total(records,'eggs')===row.eggs&&(!Number.isSafeInteger(row.collection_count)||row.collection_count===records.length)&&houses.reduce((n,h)=>n+assigned(h).length,0)===records.length;
 if(houses.length){
  const table=stockTable(['Poulailler','Effectif','Œufs','Rejets','Ponte'],houses.map(h=>{
   const xs=assigned(h),eggs=complete&&xs.length?total(xs,'eggs'):null;
   return [h.name,nf(h.living),nf(eggs),nf(eggs===null?null:total(xs,'rejected')),pct(percent({eggs,active_hens:h.living}))];
  }));
  compare.append(table);
  if(complete)compare.append(el('small','v22-note','Ponte indicative calculée sur les effectifs vivants du registre. Les tirets signalent une donnée absente.'));
  else compare.append(el('small','v22-note','Comparaison indisponible. Les collectes détaillées du jour ne sont pas intégralement attribuées ou rapprochées.'));
 }else compare.append(el('p','v22-empty','Aucun poulailler enregistré. La comparaison nécessite des collectes attribuées.'));
 const losses=v22List('Suivi du jour',[['Collectes',nf(row?.collection_count)],['Casse et rejets',nf(row?.rejected)],['Mortalité signalée',nf(row?.mortality)],['Pertes sur stock',nf(row?.stock_loss)]]);
 if(row?.incident)losses.append(el('p','v22-warning',row.incident));
 grid.append(area,nutrition,compare,losses);
 const detail=el('details','erp-report-detail');detail.append(el('summary','','Détail des quantités, capacités et autres indicateurs'),overview,stats);
 board.replaceChildren(heading,kpis,grid,tools,detail);
 tools.classList.add('v22-history');
 if(daily.querySelector('form'))tools.prepend(go('Accéder aux saisies',daily));
 tools.append(go('Alimentation',feeding));
}
