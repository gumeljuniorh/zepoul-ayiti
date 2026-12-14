import {commercialCaisses} from './handover-admin.mjs';
import {previewInvoice} from './operations-ui.mjs';
import {renderInvoiceAuthentication} from './verify-admin.mjs';
const money=v=>Number.isSafeInteger(v)?new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG'}).format(v/100):'—';
const specs={
 audit:['Journal d’audit du personnel',[['actor_id','Acteur'],['action','Action'],['target_ref','Référence'],['recorded_at','Date et heure'],['reason','Motif administratif']]],
 inventory:['Inventaire',[['eggs_on_hand','Stock physique'],['reserved_eggs','Œufs réservés'],['available_eggs','Œufs disponibles'],['available_cartons','Caisses complètes (30 œufs)'],['loose_eggs','Œufs hors caisse'],['movement_count','Mouvements enregistrés']]],
 production:['Production',[['day','Date'],['collection_count','Collectes supplémentaires'],['active_hens','Poules actives'],['eggs','Quantité collectée',commercialCaisses],['rejected','Rejets'],['saleable_eggs','Quantité commercialisable',commercialCaisses],['feed_grams','Aliment (g)'],['feed_trace_state','Traçabilité alimentation',v=>({lots:'Lots déduits',existing:'Rapprochée',exception:'Exception à contrôler',legacy:'Historique non rapproché',none:'Sans consommation'})[v]||'À vérifier'],['mortality','Mortalités signalées'],['stock_loss','Pertes sur stock'],['incident','Motif']]],
 orders:['Commandes',[['display_reference','Référence',(v,r)=>v||r.id],['customer_name','Client',v=>v||'Client indisponible'],['day','Date'],['status','Statut'],['eggs','Quantité commandée',commercialCaisses],['unit_price_centimes','Prix par caisse', (v,r)=>money(r.pricing_unit==='caisse'?v:v*30)],['pricing_unit','Base tarifaire',v=>v==='caisse'?'Caisse':'Œuf (historique)'],['merchandise_centimes','Montant marchandises',money],['delivery_fee_centimes','Livraison',money]]],
 invoices:['Factures',[['display_reference','Référence',(v,r)=>v||r.id],['customer_name','Client',v=>v||'Client indisponible'],['day','Date'],['status','Statut'],['total_centimes','Total',money]]],
 'document-approvals':['Approbations documentaires',[['document_kind','Type'],['record_id','Document'],['verification_ref','Référence de vérification'],['approved_at','Approbation']]]
};
export const operationalKeys=Object.freeze(Object.keys(specs));
const node=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;return e};
export async function renderOperational(root,key,{getWriteHeaders,canReadInvoice=false,invoiceAuthHeaders,filters={},offset=0}={}){
 if(!Object.hasOwn(specs,key))throw Error('unknown module');
 if(key==='audit')return renderAudit(root);
 if(key==='inventory')return renderInventoryHistory(root);
 const [title,columns]=specs[key];root.replaceChildren(node('h2',title),node('p','Chargement…'));
 const paged=['orders','invoices'].includes(key);const query=paged&& (offset||Object.keys(filters).length)?'?'+new URLSearchParams({...filters,offset:String(offset)}):'';
 const response=await fetch('/api/admin/'+key+query,{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)throw Error('access or service unavailable');
 const data=await response.json();if(data.success!==true||!Array.isArray(data.records))throw Error('invalid response');
 root.replaceChildren(node('h2',title),node('p','Consultation sécurisée · Données staging'));
 if(key==='orders'&&typeof getWriteHeaders==='function'){const price=await fetch('/api/admin/quotes?tariff=1',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);if(Number.isSafeInteger(price?.defaultPriceCentimes)&&price.defaultPriceCentimes>0)mountOrderForm(root,getWriteHeaders,()=>renderOperational(root,key,{getWriteHeaders,canReadInvoice,invoiceAuthHeaders}),price.defaultPriceCentimes);else root.append(node('p','Tarif par caisse non configuré ou indisponible. Contactez la Direction.'));}
 if(key==='production'&&typeof getWriteHeaders==='function'){
  const inputs=await fetch('/api/admin/farm-inputs',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
  const lots=inputs?.lots?.filter?.(x=>x.category==='feed'&&['kg','g'].includes(x.unit)&&x.available_milli>0)??[];
  if(!inputs?.success)root.append(node('p','Stock d’aliments indisponible. Aucune déduction automatique sans lot.'));
  mountProductionForm(root,getWriteHeaders,()=>renderOperational(root,key,{getWriteHeaders}),lots,data.records,inputs?.issues||[]);
  mountCollectionForm(root,getWriteHeaders,()=>renderOperational(root,key,{getWriteHeaders}),data.records);
  if(Array.isArray(data.collections)&&data.collections.length){const section=node('section','');section.append(node('h3','Historique des collectes'));for(const c of data.collections)section.append(node('p',new Intl.DateTimeFormat('fr-HT',{dateStyle:'short',timeStyle:'short',timeZone:'America/Port-au-Prince'}).format(new Date(c.recorded_at))+' · '+commercialCaisses(c.eggs)+' · '+c.day));root.append(section);}
 }
 if(paged){const form=node('form',''),inputs={};for(const [name,label,type] of [['q','Client ou référence','search'],['from','Du','date'],['to','Au','date']]){const l=node('label',label),i=node('input','');i.type=type;i.name=name;i.value=filters[name]||'';i.maxLength=200;l.append(i);form.append(l);inputs[name]=i}const search=node('button','Filtrer'),clear=node('button','Effacer les filtres');search.type='submit';clear.type='button';form.append(search,clear);root.append(form);form.onsubmit=e=>{e.preventDefault();if(inputs.from.value&&inputs.to.value&&inputs.from.value>inputs.to.value)return;renderOperational(root,key,{getWriteHeaders,canReadInvoice,invoiceAuthHeaders,filters:Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value])),offset:0})};clear.onclick=()=>renderOperational(root,key,{getWriteHeaders,canReadInvoice,invoiceAuthHeaders});const nav=node('div',''),prev=node('button','Précédent'),next=node('button','Suivant');prev.type=next.type='button';prev.disabled=offset===0;next.disabled=data.nextOffset!==offset+100;prev.onclick=()=>renderOperational(root,key,{getWriteHeaders,canReadInvoice,invoiceAuthHeaders,filters,offset:Math.max(0,offset-100)});next.onclick=()=>renderOperational(root,key,{getWriteHeaders,canReadInvoice,invoiceAuthHeaders,filters,offset:offset+100});nav.append(prev,next);root.append(nav,node('p',data.records.length?'Résultats '+(offset+1)+'–'+(offset+data.records.length):'Aucun résultat.'));}
 if(!data.records.length){root.append(node('p','Aucun enregistrement.'));return}
 const table=document.createElement('table'),head=document.createElement('thead'),hr=document.createElement('tr'),body=document.createElement('tbody');
 for(const [,label] of columns){const th=node('th',label);th.scope='col';hr.append(th)}if(key==='invoices'&&canReadInvoice)hr.append(node('th','PDF'));head.append(hr);
 for(const record of data.records){const tr=document.createElement('tr');for(const [field,,format] of columns){const v=record[field];tr.append(node('td',format?format(v,record):String(v??'—')))}if(key==='invoices'&&canReadInvoice){const td=node('td','');if(record.invoice_authentication==='pending')td.append(node('p','Authentification automatique en attente · actualisez la liste.'));else if(['expired','revoked','cancelled'].includes(record.invoice_authentication))td.append(node('p','Original non valide · archive Direction.'));else if(record.status==='issued'){if(record.invoice_authentication==='valid')td.append(node('p','Authentifiée automatiquement · 12 mois'));const b=node('button','Aperçu'),a=node('a','Télécharger');b.type='button';b.onclick=()=>previewInvoice(record.id,record.display_reference);a.href='/api/admin/native-document-source?kind=invoice&record='+encodeURIComponent(record.id)+'&download=1';a.download=(record.display_reference||'facture')+'.pdf';td.append(b,document.createTextNode(' '),a);if(invoiceAuthHeaders&&!record.invoice_authentication){const auth=node('button','Authentifier'),panel=node('div','');auth.type='button';auth.onclick=async()=>{auth.disabled=true;try{await renderInvoiceAuthentication(panel,{id:record.id,reference:record.display_reference,getWriteHeaders:invoiceAuthHeaders})}catch(e){panel.textContent=e.message;auth.disabled=false}};td.append(auth,panel);}}tr.append(td)}body.append(tr)}
 table.append(head,body);const wrap=document.createElement('div');wrap.style.overflowX='auto';wrap.append(table);root.append(wrap);if(!paged)root.append(node('p','Au maximum 100 enregistrements récents.'));
}

async function renderAudit(root){
 const [title,columns]=specs.audit,form=node('form',''),status=node('p',''),body=node('div',''),controls=node('div',''),prev=node('button','Précédent'),next=node('button','Suivant'),apply=node('button','Rechercher'),reset=node('button','Effacer les filtres'),inputs={};
 status.setAttribute('role','status');prev.type=next.type=reset.type='button';apply.type='submit';
 for(const [name,label,type] of [['q','Acteur, action ou référence','search'],['from','Du','date'],['to','Au','date']]){const l=node('label',label),i=node('input','');i.type=type;i.name=name;if(name==='q')i.maxLength=128;l.append(i);form.append(l);inputs[name]=i}
 form.append(apply,reset);controls.append(prev,next);root.replaceChildren(node('h2',title),form,status,body,controls);
 let filters={},offset=0,sequence=0;
 async function load(n){const current=++sequence;prev.disabled=next.disabled=true;status.textContent='Chargement…';body.replaceChildren();try{const params=new URLSearchParams({...filters,offset:String(n)});const r=await fetch('/api/admin/audit?'+params,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error();const data=await r.json();if(data.success!==true||!Array.isArray(data.records))throw Error();if(current!==sequence)return;
 const table=node('table',''),head=node('thead',''),hr=node('tr',''),tbody=node('tbody','');for(const [,label] of columns){const th=node('th',label);th.scope='col';hr.append(th)}head.append(hr);for(const row of data.records){const tr=node('tr','');for(const [key] of columns)tr.append(node('td',String(row[key]??'—')));tbody.append(tr)}table.append(head,tbody);body.style.overflowX='auto';body.append(table);offset=n;status.textContent=data.records.length?'Résultats '+(n+1)+'–'+(n+data.records.length):'Aucun enregistrement.';prev.disabled=n===0;next.disabled=data.nextOffset!==n+100;
 }catch{if(current===sequence){status.textContent='Journal indisponible ou accès non autorisé.';prev.disabled=n===0}}}
 form.addEventListener('submit',e=>{e.preventDefault();const from=inputs.from.value,to=inputs.to.value;if(from&&to&&from>to){status.textContent='Période invalide.';return}filters={q:inputs.q.value.trim(),from,to};load(0)});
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
 find.addEventListener('click',loadCustomers);search.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();loadCustomers()}});search.addEventListener('input',()=>{++customerSequence;selection.disabled=true;selection.replaceChildren();feedback.textContent='Lancez la recherche pour sélectionner un client.'});loadCustomers();
 const fields={customer_id:selection};for(const [key,label] of [['caisses','Quantité de caisses (30 œufs)',''],['caisse_price','Prix par caisse (HTG)'],['delivery_fee','Livraison (HTG)']]){const l=node('label',label),i=document.createElement('input');i.type='number';i.name=key;i.required=true;i.step=key==='caisses'?'1':'0.01';i.min=key==='caisses'?'1':key==='caisse_price'?'0.01':'0';if(key==='delivery_fee')i.value='0';if(key==='caisse_price'){i.value=(priceCentimes/100).toFixed(2);i.readOnly=true;}fields[key]=i;l.append(i);form.append(l)}
 const priceNote=node('p','Prix exact par caisse de 30 œufs. Aucun arrondi automatique.');const total=node('p','');total.setAttribute('role','status');form.append(priceNote,total);
 const cents=value=>{const m=/^(\d+)(?:\.(\d{1,2}))?$/.exec(value);if(!m)return NaN;const n=Number(m[1])*100+Number((m[2]||'').padEnd(2,'0'));return Number.isSafeInteger(n)?n:NaN};
 function orderAmounts(){const count=Number(fields.caisses.value),price=cents(fields.caisse_price.value),delivery=cents(fields.delivery_fee.value);if(!Number.isSafeInteger(count)||count<=0||!Number.isSafeInteger(count*30)||!Number.isSafeInteger(price)||price<=0||!Number.isSafeInteger(delivery)||delivery<0||!Number.isSafeInteger(count*price+delivery)||count*price+delivery>1e12)return null;return {eggs:count*30,unit_price_centimes:price,pricing_unit:'caisse',delivery_fee_centimes:delivery,total:count*price+delivery}}
 function refresh(){const a=orderAmounts();total.textContent=a?'Total prévu : '+money(a.total)+' · '+commercialCaisses(a.eggs):'Quantité ou prix à vérifier.'}for(const k of ['caisses','caisse_price','delivery_fee'])fields[k].addEventListener('input',refresh);refresh();
 const mode=document.createElement('select');for(const [value,label] of [['pickup','Retrait'],['delivery','Livraison']]){const o=node('option',label);o.value=value;mode.append(o)}const ml=node('label','Mode de réception');ml.append(mode);form.append(ml,submit,status);root.append(form);
 let pending=null;form.addEventListener('submit',async e=>{e.preventDefault();if(submit.disabled)return;if(selection.disabled||!selection.value){status.textContent='Sélectionnez un client dans la liste.';return}const amounts=orderAmounts();if(!amounts){status.textContent='Quantité, prix exact par caisse ou livraison invalide.';return}const {total:ignored,...canonical}=amounts;const d={customer_id:selection.value,...canonical,handover_mode:mode.value};if(d.handover_mode==='pickup'&&d.delivery_fee_centimes!==0){status.textContent='Le retrait ne comporte pas de frais de livraison.';return}const fingerprint=JSON.stringify(d);if(!pending||pending.fingerprint!==fingerprint)pending={fingerprint,id:crypto.randomUUID()};submit.disabled=true;status.textContent='Enregistrement…';try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const response=await fetch('/api/admin/orders',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...d,id:pending.id})});const result=await response.json();if(!response.ok||result.success!==true)throw Error();pending=null;await reload()}catch{status.textContent='Enregistrement non confirmé. Réessayez avec les mêmes valeurs.'}finally{submit.disabled=false}});
}

function mountProductionForm(root,getWriteHeaders,reload,lots=[],history=[],issues=[]){
 const form=document.createElement('form'),status=node('p',''),submit=node('button','Déclarer la production');status.setAttribute('role','status');submit.type='submit';
 const fields={};for(const [key,label,type] of [['day','Date de collecte','date'],['active_hens','Poules actives','number'],['eggs','Œufs collectés','number'],['rejected','Œufs rejetés','number'],['feed_grams','Aliments consommés (g)','number']]){
  const l=node('label',label),i=document.createElement('input');i.type=type;i.required=true;if(type==='number'){i.step='1';i.min='0';i.max='1000000000';}else{i.max=new Date().toISOString().slice(0,10);i.value=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());}fields[key]=i;l.append(i);form.append(l);
 }
 const mode=document.createElement('select'),modeLabel=node('label','Unité de saisie'),boxLabel=node('label','Caisses complètes de 30 œufs'),looseLabel=node('label','Œufs supplémentaires'),boxes=document.createElement('input'),loose=document.createElement('input'),preview=node('p','');
 mode.name='production_unit';for(const [value,label] of [['eggs','Œufs'],['caisses','Caisses + œufs supplémentaires']]){const o=node('option',label);o.value=value;mode.append(o)}
 boxes.name='caisses';loose.name='loose_eggs';for(const i of [boxes,loose]){i.type='number';i.min='0';i.step='1';i.value='0'}boxes.max='33333333';loose.max='29';
 fields.eggs.name='eggs';const eggLabel=fields.eggs.parentElement;modeLabel.append(mode);boxLabel.append(boxes);looseLabel.append(loose);preview.setAttribute('role','status');
 form.insertBefore(modeLabel,eggLabel);form.insertBefore(boxLabel,eggLabel);form.insertBefore(looseLabel,eggLabel);
 const quantity=()=>{if(mode.value==='eggs')return fields.eggs.value===''?NaN:Number(fields.eggs.value);if(boxes.value==='')return NaN;const c=Number(boxes.value),r=loose.value===''?0:Number(loose.value);return Number.isSafeInteger(c)&&c>=0&&c<=33333333&&Number.isSafeInteger(r)&&r>=0&&r<30?c*30+r:NaN};
 const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000000;
 function refresh(){const n=quantity();preview.textContent=valid(n)?n+' œufs = '+Math.floor(n/30)+' caisse(s) + '+n%30+' œuf(s)':'Quantité à vérifier.'}
 let previousMode='eggs';
 function applyMode(){const byBox=mode.value==='caisses';if(byBox!== (previousMode==='caisses')){const oldMode=mode.value;mode.value=previousMode;const n=quantity();mode.value=oldMode;if(!valid(n)){mode.value=previousMode;preview.textContent='Corrigez la quantité avant de changer d’unité.';return}if(byBox){boxes.value=String(Math.floor(n/30));loose.value=String(n%30)}else fields.eggs.value=String(n);previousMode=oldMode}eggLabel.hidden=byBox;fields.eggs.disabled=byBox;fields.eggs.required=!byBox;boxLabel.hidden=looseLabel.hidden=!byBox;boxes.disabled=loose.disabled=!byBox;boxes.required=byBox;loose.required=false;refresh()}
 mode.addEventListener('change',applyMode);for(const i of [fields.eggs,boxes,loose])i.addEventListener('input',refresh);
 fields.eggs.value='0';applyMode();
 const feedPanel=node('section',''),feedMode=node('select',''),feedReason=node('input',''),feedRows=node('div',''),existingRows=node('div',''),addLot=node('button','Sélectionner un lot d’aliments');
 feedMode.name='feed_mode';for(const [v,label] of [['lots','Prélever les lots réellement consommés'],['existing','Rapprocher des consommations déjà enregistrées'],['exception','Aliment hors stock suivi ou preuve indisponible']]){const o=node('option',label);o.value=v;feedMode.append(o)}
 feedMode.value=lots.length?'lots':'exception';
 const feedModeLabel=node('label','Origine des aliments'),reasonLabel=node('label','Motif et justificatif de l’exception alimentation');feedModeLabel.append(feedMode);feedReason.name='feed_exception';feedReason.maxLength=200;reasonLabel.append(feedReason);
 addLot.type='button';const selections=[];
 function addFeedLot(){if(selections.length>=12)return;const row=node('div',''),lot=node('select',''),grams=node('input',''),remove=node('button','Retirer ce lot'),l=node('label','Lot réellement consommé'),g=node('label','Quantité de ce lot (g)');lot.name='feed_lot_id';grams.name='feed_lot_grams';grams.type='number';grams.min='1';grams.step='1';const blank=node('option','Choisir le lot');blank.value='';lot.append(blank);for(const x of lots){const o=node('option',x.item_name+' · '+x.lot+' · '+(x.available_milli/1000)+' '+x.unit+(x.expiry?' · Exp. '+x.expiry:''));o.value=x.id;lot.append(o)}l.append(lot);g.append(grams);remove.type='button';const record={lot,grams,row};selections.push(record);row.append(l,g,remove);feedRows.append(row);remove.onclick=()=>{if(selections.length>1){selections.splice(selections.indexOf(record),1);row.remove();syncFeed()}};syncFeed()}
 const checked=[];
 for(const issue of issues.filter(x=>x.category==='feed'&&x.kind==='consumption'&&!x.production_linked&&['kg','g'].includes(x.unit)&&Number.isSafeInteger(x.quantity_milli))){const l=node('label',issue.day+' · '+issue.item_name+' · '+issue.quantity_milli/1000+' '+issue.unit+' · '+issue.reason),input=node('input','');input.type='checkbox';l.prepend(input);existingRows.append(l);checked.push({input,issue,label:l})}
 function syncFeed(){const active=Number(fields.feed_grams.value)>0;feedPanel.hidden=!active;feedMode.disabled=!active;const mode=feedMode.value;feedRows.hidden=addLot.hidden=mode!=='lots';existingRows.hidden=mode!=='existing';reasonLabel.hidden=mode!=='exception';feedReason.disabled=!active||mode!=='exception';feedReason.required=active&&mode==='exception';for(const s of selections){s.lot.disabled=s.grams.disabled=!active||mode!=='lots';s.lot.required=active&&mode==='lots';s.grams.required=active&&mode==='lots'&&selections.length>1;if(selections.length===1)s.grams.value=fields.feed_grams.value;s.grams.readOnly=selections.length===1}for(const r of checked){r.label.hidden=r.issue.day!==fields.day.value;r.input.disabled=!active||mode!=='existing'||r.label.hidden;if(r.input.disabled)r.input.checked=false}}
 feedPanel.append(feedModeLabel,feedRows,addLot,existingRows,reasonLabel,node('p','Une consommation rapprochée ne déclenche pas un second mouvement. Une exception reste à contrôler et ne constitue pas un coût complet.'));form.append(feedPanel);addLot.onclick=addFeedLot;if(lots.length)addFeedLot();feedMode.onchange=syncFeed;form.addEventListener('input',syncFeed);syncFeed();
 const incidents=node('details','');incidents.append(node('summary','Pertes et mortalité'));
 for(const [k,t] of [['mortality','Poules mortes sur l’effectif saisi'],['stock_loss','Œufs perdus en stock, hors rejets déjà saisis'],['incident','Motif des pertes']]){
  const l=node('label',t),i=document.createElement('input');i.name=k;
  if(k!=='incident'){i.type='number';i.min='0';i.step='1'}else i.maxLength=160;
  fields[k]=i;l.append(i);incidents.append(l);
 }
 form.append(incidents);
 const yieldInfo=node('p','');form.append(yieldInfo);
 const previous=history.filter(r=>r.day<fields.day.value).sort((a,b)=>b.day.localeCompare(a.day))[0];
 if(previous&&Number.isSafeInteger(previous.active_hens))fields.active_hens.value=previous.active_hens-(previous.mortality||0);
 const forecast=()=>{
  const hens=Number(fields.active_hens.value),n=quantity(),sell=n-Number(fields.rejected.value);
  syncFeed();
  yieldInfo.textContent=Number.isSafeInteger(n)&&sell>=0?'Commercialisables · '+sell+' œufs'+(hens>0?' · Taux de ponte '+(100*n/hens).toFixed(1)+' %':''):'';
 };
 form.addEventListener('input',forecast);forecast();
 form.prepend(node('h3','Déclaration journalière'),node('p','Effectif, alimentation et incidents : une déclaration par jour. Saisissez uniquement les quantités non encore enregistrées en collecte.'));form.append(preview,submit,status);root.append(form);
 let pending=null;form.addEventListener('submit',async e=>{
  e.preventDefault();if(submit.disabled)return;
  const d={day:fields.day.value,eggs:quantity()};for(const k of ['active_hens','rejected','feed_grams'])d[k]=Number(fields[k].value);
  if(Number(fields.mortality.value)||Number(fields.stock_loss.value)){
   d.mortality=Number(fields.mortality.value);d.stock_loss=Number(fields.stock_loss.value);d.incident=fields.incident.value.trim();
   if(!d.incident||d.mortality>d.active_hens){status.textContent='Contrôlez la mortalité et indiquez le motif des pertes.';return}
  }
  if(d.feed_grams){if(feedMode.value==='lots'){d.feed_lots=selections.map(s=>({lot_id:s.lot.value,grams:Number(s.grams.value)}));if(!d.feed_lots.length||d.feed_lots.some(s=>!s.lot_id||!Number.isSafeInteger(s.grams)||s.grams<=0)||new Set(d.feed_lots.map(s=>s.lot_id)).size!==d.feed_lots.length||d.feed_lots.reduce((n,s)=>n+s.grams,0)!==d.feed_grams){status.textContent='Les quantités des lots doivent correspondre exactement à la consommation totale, sans doublon.';return}}else if(feedMode.value==='existing'){const selected=checked.filter(r=>r.input.checked&&!r.input.disabled);if(!selected.length||selected.reduce((n,r)=>n+(r.issue.unit==='kg'?r.issue.quantity_milli:r.issue.quantity_milli/1000),0)!==d.feed_grams){status.textContent='Sélectionnez les consommations du jour correspondant exactement au total.';return}d.feed_existing=selected.map(r=>r.issue.id)}else{d.feed_exception=feedReason.value.trim();if(!d.feed_exception){status.textContent='Indiquez le motif et la preuve disponible.';return}}}
  if(!valid(d.eggs)){status.textContent='Quantité de production invalide.';return;}
  if(d.rejected>d.eggs){status.textContent='Les rejets ne peuvent pas dépasser la collecte.';return;}
  const fingerprint=JSON.stringify(d);if(!pending||pending.fingerprint!==fingerprint)pending={fingerprint,id:crypto.randomUUID()};
  submit.disabled=true;status.textContent='Enregistrement…';
  try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const response=await fetch('/api/admin/production',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...d,id:pending.id})});const result=await response.json();
   if(!response.ok||result.success!==true){status.textContent=response.status===409?'Vérifiez la date, la période et la disponibilité du lot choisi. Aucun nouvel enregistrement confirmé.':response.status===403?'Autorisation d’écriture requise.':'Enregistrement non confirmé. Réessayez avec les mêmes valeurs.';return;}
   pending=null;await reload();
  }catch{status.textContent='Enregistrement non confirmé. Réessayez avec les mêmes valeurs.';}finally{submit.disabled=false;}
 });
}

function mountCollectionForm(root,getWriteHeaders,reload,history){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());
 const form=node('form',''),date=node('input',''),qty=node('input',''),label=node('label','Caisses collectées'),dayLabel=node('label','Date de la collecte'),status=node('p',''),save=node('button','Ajouter la collecte au stock'),total=node('p','');
 date.type='date';date.name='collection_day';date.value=today;date.max=today;date.required=true;dayLabel.append(date);
 qty.type='number';qty.name='collection_caisses';qty.min='1';qty.max='33333333';qty.step='1';qty.required=true;label.append(qty);
 const refresh=()=>{const row=history.find(r=>r.day===date.value);total.textContent='Total déjà collecté pour cette date : '+commercialCaisses(row?.eggs??0);};date.onchange=refresh;refresh();
 status.setAttribute('role','status');save.type='submit';form.append(node('h3','Collecte de caisses'),node('p','Ajoutez uniquement les nouvelles caisses réellement collectées. Plusieurs collectes par jour sont autorisées.'),dayLabel,label,total,save,status);
 root.append(form);let pending=null;form.onsubmit=async e=>{e.preventDefault();if(save.disabled)return;const caisses=Number(qty.value);if(!Number.isSafeInteger(caisses)||caisses<1||caisses>33333333)return;
 const d={action:'collection',day:date.value,caisses},fingerprint=JSON.stringify(d);if(pending&&pending.fingerprint!==fingerprint){status.textContent='Une collecte précédente reste à vérifier. Réessayez avec les mêmes données.';return;}pending??={fingerprint,id:crypto.randomUUID()};save.disabled=true;date.disabled=qty.disabled=true;
 try{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const response=await fetch('/api/admin/production',{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...d,id:pending.id})});const result=await response.json();if(!response.ok||!result.success){status.textContent=result.message||'Collecte non confirmée. Réessayez avec les mêmes données.';if(response.status===400||response.status===403||response.status===409&&result.error==='period_locked')pending=null;return;}pending=null;qty.value='';status.textContent='Collecte ajoutée au stock.';await reload();}catch{status.textContent='Collecte non confirmée. Réessayez avec les mêmes données.';}finally{save.disabled=date.disabled=qty.disabled=false;}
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
 const daily=view==='daily',status=node('p',''),content=node('section',''),form=node('form',''),from=node('input',''),to=node('input',''),kind=node('select',''),search=node('input',''),apply=node('button','Afficher'),prev=node('button','Précédent'),next=node('button','Suivant');
 const today=dateHT();from.type=to.type='date';from.value=today.slice(0,7)+'-01';to.value=today;from.required=to.required=true;from.max=to.max=today;apply.type='submit';prev.type=next.type='button';status.setAttribute('role','status');
 for(const [label,input] of [['Du',from],['Au',to]]){const l=node('label',label);l.append(input);form.append(l)}
 if(!daily){for(const [value,label] of Object.entries({all:'Tous les mouvements',production:'Production',sale:'Retrait / livraison',loss:'Pertes',return:'Retours',adjustment:'Ajustements'})){const option=node('option',label);option.value=value;kind.append(option)}search.type='search';search.maxLength=128;for(const [label,input] of [['Type',kind],['Référence',search]]){const l=node('label',label);l.append(input);form.append(l)}}
 form.append(apply);const presets=node('div','');presets.className='daily-actions';for(const [label,days] of [['Aujourd’hui',0],['7 jours',6],['Ce mois',null]]){const b=node('button',label);b.type='button';b.onclick=()=>{to.value=dateHT();const d=new Date(to.value+'T12:00:00Z');if(days!==null)d.setUTCDate(d.getUTCDate()-days);from.value=days===null?to.value.slice(0,7)+'-01':d.toISOString().slice(0,10);load(0)};presets.append(b)}
 root.replaceChildren(node('h2',daily?'Inventaire quotidien':'Historique des mouvements'),presets,form,status,content);if(!daily)root.append(prev,next);
 let generation=0,offset=0;
 async function load(n=0){
  const run=++generation;prev.disabled=next.disabled=true;status.textContent='Chargement…';content.replaceChildren();
  try{const params=new URLSearchParams({view,from:from.value,to:to.value,...(!daily?{kind:kind.value,q:search.value.trim(),offset:String(n)}:{})});
   const res=await fetch('/api/admin/inventory?'+params,{credentials:'same-origin',cache:'no-store'}),d=await res.json();if(run!==generation)return;if(!res.ok||!d.success||!Array.isArray(d.records))throw Error();offset=n;
   status.textContent='Période du '+dateFR(d.from)+' au '+dateFR(d.to)+' · Dates enregistrées dans le registre.';
   if(daily){const latest=d.records[0],first=d.records.at(-1),sum=k=>d.records.reduce((n,r)=>n+r[k],0);
    content.append(stockCards([['Stock à l’ouverture de la période',stockQty(first?.opening)],['Entrées de la période',stockQty(sum('entries'))],['Sorties de la période',stockQty(sum('exits'))],['Stock final de la période',stockQty(latest?.closing)]]));
    content.append(node('h3','Situation actuelle — hors filtre'),stockCards([['Stock physique',stockQty(d.current.physical_eggs)],['Réservé',stockQty(d.current.reserved_eggs)],['Disponible',stockQty(d.current.available_eggs)]]));
    if(d.records.length)content.append(inventoryChart(d.records));
    content.append(node('h3','Clôture quotidienne calculée'),stockTable(['Date','Ouverture','Collectés','Rejets','Entrées','Sorties','Stock final'],d.records.map(r=>[dateFR(r.day),stockNum.format(r.opening),r.collected===null?'Non saisi':stockNum.format(r.collected),r.rejected===null?'—':stockNum.format(r.rejected),stockNum.format(r.entries),stockNum.format(r.exits),stockQty(r.closing)])),node('p','Quantités issues des écritures de stock, et non d’un comptage physique de clôture. Réservations historiques non reconstituées. Aujourd’hui : situation provisoire.'));
   }else{const labels={production:'Production',sale:'Remise client',loss:'Perte',return:'Retour au stock',adjustment:'Ajustement'};content.append(stockTable(['Date','Opération','Entrée','Sortie','Référence'],d.records.map(r=>[dateFR(r.day),r.kind==='sale'&&r.handover_mode?(r.handover_mode==='pickup'?'Retrait client':'Livraison client'):labels[r.kind]||r.kind,r.eggs_delta>0?stockQty(r.eggs_delta):'—',r.eggs_delta<0?stockQty(-r.eggs_delta):'—',r.order_reference||r.source_ref])),node('p','Les anciennes écritures n’ont pas d’heure fiable : pas de solde intra-journée inventé. Voir Inventaire pour le solde quotidien.'));
    if(!d.records.length)content.append(node('p','Aucun mouvement enregistré.'));prev.disabled=n===0;next.disabled=d.nextOffset==null;}
  }catch{if(run===generation)status.textContent='Historique indisponible ou période invalide (366 jours maximum).'}
 }
 form.onsubmit=e=>{e.preventDefault();load(0)};prev.onclick=()=>load(Math.max(0,offset-50));next.onclick=()=>load(offset+50);await load();
}
