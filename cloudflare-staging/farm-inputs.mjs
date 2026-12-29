const el=(tag,value='')=>{const n=document.createElement(tag);n.textContent=value;return n};
const cats={feed:'Alimentation',supplement:'Compléments',medicine:'Médicaments',vaccine:'Vaccins',hygiene:'Hygiène',packaging:'Conditionnement',fuel:'Carburant',water:'Eau',consumable:'Consommables'};
const units={kg:'kg',l:'L',unit:'Unité',dose:'Dose',ml:'mL',g:'g'};
const qty=n=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:3}).format(n/1000);
const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100)+' HTG':'—';
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());
const scaled=(value,places)=>{const m=/^(\d+)(?:[.,](\d+))?$/.exec(String(value).trim());if(!m||(m[2]||'').length>places)throw Error('Quantité ou montant invalide.');const n=Number(m[1])*10**places+Number((m[2]||'').padEnd(places,'0'));if(!Number.isSafeInteger(n)||n>1000000000)throw Error('Valeur hors limite.');return n};
export function acquisitionCost(goods,transport=0,other=0){
 if(![goods,transport,other].every(x=>Number.isSafeInteger(x)&&x>=0)||goods<1||goods+transport+other>1000000000)throw Error('Vérifiez le prix et les frais d’acquisition.');
 return {goods_centimes:goods,transport_centimes:transport,other_centimes:other,cost_centimes:goods+transport+other};
}
const optionalMoney=v=>v?scaled(v,2):0;
export function feedAvailable(items){
 if(!Array.isArray(items))return 'Non disponible';
 const byUnit=new Map();
 for(const x of items.filter(x=>x.category==='feed')){
  if(!Number.isSafeInteger(x.on_hand_milli)||!Number.isSafeInteger(x.expired_milli)||x.expired_milli<0||x.on_hand_milli<x.expired_milli||!units[x.unit])return 'Non disponible';
  const unit=x.unit==='g'?'kg':x.unit,amount=(x.on_hand_milli-x.expired_milli)/(x.unit==='g'?1000000:1000);
  byUnit.set(unit,(byUnit.get(unit)||0)+amount);
 }
 return byUnit.size?[...byUnit].map(([u,n])=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:6}).format(n)+' '+units[u]).join(' · '):'0 kg';
}
function operationMetrics(rows){
 const grid=el('div');grid.className='zp-institution-metrics';
 for(const [label,value,note,tone] of rows){const card=el('article');card.className='zp-institution-metric';card.dataset.tone=tone||'green';card.append(el('p',label),el('strong',value),el('small',note));grid.append(card);}return grid;
}
export function feedQuantity(rows,key){
 if(!Array.isArray(rows))return 'Non disponible';
 const amounts=new Map();
 for(const x of rows){
  if(!units[x.unit]||!Number.isSafeInteger(x[key])||x[key]<0)return 'Non disponible';
  const u=x.unit==='g'?'kg':x.unit;
  const n=x[key]/(x.unit==='g'?1000000:1000);
  amounts.set(u,(amounts.get(u)||0)+n);
 }
 return amounts.size?[...amounts].map(([u,n])=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:6}).format(n)+' '+units[u]).join(' · '):'0 kg';
}
export function renderFeedSummary(root,data){
 const rows=data?.success===true?data.feedSummary:null;
 const section=el('section');section.className='zp-institution-section zp-feed-summary';
 section.append(el('h3','Gestion des aliments'),operationMetrics([
  ['Quantité achetée',feedQuantity(rows,'purchased_milli'),'Depuis le début du registre','blue'],
  ['Quantité consommée',feedQuantity(rows,'consumed_milli'),'Consommations déduites du stock','amber'],
  ['Stock disponible',feedQuantity(rows,'available_milli'),'Utilisable · hors péremption','green'],
  ['Consommation du jour',feedQuantity(rows,'today_milli'),'Sorties de consommation comptabilisées ce jour','violet']
 ]));
 if(Array.isArray(rows)&&rows.some(x=>x.lost_milli>0||x.expired_milli>0))section.append(el('p','Pertes enregistrées : '+feedQuantity(rows,'lost_milli')+' · Stock expiré : '+feedQuantity(rows,'expired_milli')));
 section.append(el('small','Les consommations non rapprochées du dépôt ne sont pas comptées dans ces sorties. Les unités incompatibles restent séparées.'));
 root.append(section);return section;
}
const breakdown=v=>acquisitionCost(scaled(v.cost,2),optionalMoney(v.transport_cost),optionalMoney(v.other_cost));
function table(title,headers,rows){const section=el('section');section.append(el('h3',title));if(!rows.length){section.append(el('p','Aucun enregistrement.'));return section}const wrap=el('div');wrap.className='table-wrap';const t=el('table'),head=el('thead'),tr=el('tr'),body=el('tbody');for(const h of headers){const th=el('th',h);th.scope='col';tr.append(th)}head.append(tr);for(const values of rows){const row=el('tr');for(const v of values)row.append(el('td',String(v??'—')));body.append(row)}t.append(head,body);wrap.append(t);section.append(wrap);return section}
export function bagQuantityMilli(count,weightKg,unit){
 const n=Number(count),grams=scaled(weightKg,3);
 if(!/^\d+$/.test(String(count).trim())||!Number.isSafeInteger(n)||n<1||grams<1||grams>1000000||!['kg','g'].includes(unit))throw Error('Nombre de sacs ou poids invalide.');
 const total=BigInt(n)*BigInt(grams)*(unit==='g'?1000n:1n);
 if(total>1000000000n)throw Error('Quantité hors limite.');
 return Number(total);
}
// Feed purchases are priced by whole bag, never by weight. Stock still uses the real weight.
export function bagPurchaseCost(count,price){const n=scaled(count,0),p=scaled(price,2),total=BigInt(n)*BigInt(p);if(n<1||p<1||total>1000000000n)throw Error('Vérifiez le nombre de sacs et le prix par sac.');return Number(total);}
// The existing accounting ledger accepts only integer centimes per stock unit.
export function bagOrderAmounts(count,weight,price,unit){
 const quantity=bagQuantityMilli(count,weight,unit),total=bagPurchaseCost(count,price);
 const numerator=BigInt(total)*1000n,denominator=BigInt(quantity);
 if(numerator%denominator!==0n)throw Error('Ce prix par sac ne peut pas être représenté exactement par unité dans le registre actuel. Utilisez la réception d’achat par sac, sans arrondir le prix.');
 const unitPrice=numerator/denominator;if(unitPrice<1n||unitPrice>1000000000n)throw Error('Prix hors limite.');
 return {quantity,price:Number(unitPrice),total};
}
export function bagBalance(lot){if(!Number.isSafeInteger(lot.grams_per_bag)||lot.grams_per_bag<=0||!['kg','g'].includes(lot.unit))return 'Conditionnement non renseigné';const grams=lot.unit==='kg'?lot.available_milli:lot.available_milli/1000;const bags=Math.floor(grams/lot.grams_per_bag);return qty(lot.grams_per_bag)+' kg/sac · '+bags+' équiv. sacs + '+new Intl.NumberFormat('fr-FR',{maximumFractionDigits:3}).format((grams-bags*lot.grams_per_bag)/1000)+' kg';}
export function renderDepotSummary(root,data,{expanded=false}={}){
 const panel=el(expanded?'section':'details');panel.className='zp-depot-summary';if(!expanded)panel.open=true;
 panel.append(el(expanded?'h3':'summary','Stocks du dépôt · aliments, médicaments et intrants'));
 if(!data?.success||!Array.isArray(data.items)||!Array.isArray(data.lots)){panel.append(el('p','Inventaire du dépôt indisponible.'));root.append(panel);return;}
 const availability=x=>Number.isSafeInteger(x.on_hand_milli)&&Number.isSafeInteger(x.expired_milli)&&x.on_hand_milli>=x.expired_milli&&x.expired_milli>=0?x.on_hand_milli-x.expired_milli:null;
 const low=x=>availability(x)!==null&&Number.isSafeInteger(x.threshold_milli)&&availability(x)<=x.threshold_milli;
 const expired=x=>Number.isSafeInteger(x.expired_milli)&&x.expired_milli>0;
 const summary=el('div');summary.className='zp-pilotage-grid zp-depot-metrics';
 for(const [label,n] of [['Articles suivis',data.items.length],['À réapprovisionner',data.items.filter(low).length],['Articles avec stock expiré',data.items.filter(expired).length]]){
  const card=el('article');card.className='zp-pilotage-metric';card.append(el('p',label),el('strong',String(n)));summary.append(card);
 }
 if(expanded)renderFeedSummary(panel,data);panel.append(summary);
 const sorted=[...data.items].sort((a,b)=>Number(expired(b))-Number(expired(a))||Number(low(b))-Number(low(a))||a.name.localeCompare(b.name,'fr'));
 if(sorted.length){
  const preview=el('div');preview.className='zp-depot-preview';
  preview.append(el('h4','Articles prioritaires'));
  for(const x of sorted.slice(0,4)){
   const row=el('article'),label=el('div'),amount=el('div');label.append(el('strong',x.name),el('small',cats[x.category]||x.category));const free=availability(x);
   amount.append(el('strong',free===null?'Non disponible':qty(free)+' '+(units[x.unit]||x.unit)));
   if(expired(x)||low(x)){const flag=el('small',expired(x)?'Péremption à contrôler':'À réapprovisionner');flag.className='zp-stock-attention';amount.append(flag);}
   row.append(label,amount);preview.append(row);
  }
  panel.append(preview);
 }
 const inventory=el('details');inventory.className='erp-report-detail';inventory.append(el('summary','Quantités disponibles · tous les articles ('+data.items.length+')'),table('Quantités disponibles',['Article','Catégorie','Stock physique','Disponible non expiré','Alerte'],data.items.map(x=>[x.name,cats[x.category]||x.category,qty(x.on_hand_milli)+' '+(units[x.unit]||x.unit),availability(x)===null?'Non disponible':qty(availability(x))+' '+(units[x.unit]||x.unit),expired(x)?'Stock expiré à contrôler':low(x)?'À réapprovisionner':availability(x)===null?'À vérifier':'OK'])));panel.append(inventory);
 const lots=el(expanded?'details':'section');if(expanded)lots.append(el('summary','Détail des lots et conditionnements'));
 lots.append(table('Conditionnement et lots disponibles',['Article / lot','Quantité physique','Poids du sac / équivalent restant','Péremption'],data.lots.filter(x=>x.available_milli>0).map(x=>[x.item_name+' · '+(x.lot||x.reference),qty(x.available_milli)+' '+(units[x.unit]||x.unit),['kg','g'].includes(x.unit)?bagBalance(x):'—',x.expiry||'—'])),el('p','Équivalents sacs calculés, non comptés.'));
 panel.append(lots);root.append(panel);
}

export function renderProductionHealth(root,data,{getWriteHeaders,reload}={}){
 const section=el('section');section.className='zp-admin-card zp-production-operation';section.append(el('h3','Santé animale · traitements et vaccinations'));root.append(section);
 if(!data?.success||!Array.isArray(data.lots)){section.append(el('p','Données de santé indisponibles.'));return;}
 const lots=data.lots.filter(x=>['medicine','vaccine'].includes(x.category)&&x.available_milli>0&&(!x.expiry||x.expiry>=day()));
 const flocks=[...(data.flockCoverage?.unattributed>0?[{id:'unassigned',lot:'Effectif non identifié',living:data.flockCoverage.unattributed}]:[]),...(data.flockLots||[]).filter(x=>x.living>0)];
 if(typeof getWriteHeaders==='function'&&data.flock&&lots.length&&flocks.length){
  const form=el('form'),status=el('p'),save=el('button','Enregistrer le traitement');status.setAttribute('role','status');save.type='submit';
  const field=(title,input)=>{const l=el('label',title);l.append(input);form.append(l);return input;};
  const select=(name,title,rows,label)=>{const input=el('select');input.name=name;input.required=true;const blank=el('option','Sélectionner…');blank.value='';input.append(blank);for(const row of rows){const o=el('option',label(row));o.value=row.id;input.append(o);}return field(title,input);};
  const flock=select('health_flock','Lot de poules traité',flocks,x=>x.lot+' · '+x.living+' poules'),product=select('health_input','Produit et lot',lots,x=>x.item_name+' · '+x.lot+' · '+qty(x.available_milli)+' '+(units[x.unit]||x.unit));
  const input=(name,title,type,required=true)=>{const i=el('input');i.name=name;i.type=type;i.required=required;return field(title,i);};
  const hens=input('health_hens','Nombre de poules traitées','number');hens.min='1';hens.step='1';
  const quantity=input('health_qty','Quantité réellement utilisée (unité du produit)','text');quantity.inputMode='decimal';
  const reason=input('health_reason','Motif / constat','text');reason.maxLength=200;
  const next=input('health_next','Prochain contrôle (facultatif)','date',false);
  const confirmation=el('input');confirmation.type='checkbox';confirmation.required=true;field('Je confirme le traitement réellement administré.',confirmation);
  form.append(save,status);section.append(form);
  let pending=null;
  form.onsubmit=async e=>{
   e.preventDefault();if(save.disabled||!form.reportValidity())return;
   try{
    const p=lots.find(x=>x.id===product.value),f=flocks.find(x=>x.id===flock.value);
    const n=scaled(hens.value,0),q=scaled(quantity.value,3);
    if(!p||!f||n<1||n>f.living||q<1||q>p.available_milli||!reason.value.trim()||(next.value&&next.value<=day()))throw Error('Vérifiez les quantités, le lot et la date du contrôle.');
    const payload={action:'health',day:day(),lot_id:p.id,purchase_id:f.id==='unassigned'?null:f.id,hens:n,quantity_milli:q,kind:p.category==='vaccine'?'vaccination':'treatment',reason:reason.value.trim(),next_day:next.value||null,confirmed:true},fingerprint=JSON.stringify(payload);
    if(pending&&pending.fingerprint!==fingerprint)throw Error('Une opération précédente reste à vérifier. Rétablissez les mêmes valeurs.');
    pending??={fingerprint,body:JSON.stringify({...payload,id:crypto.randomUUID()})};
    save.disabled=true;const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
    const r=await fetch('/api/admin/farm-inputs',{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:pending.body}),d=await r.json();
    if(!r.ok||!d.success){if([400,403,409,415,422].includes(r.status))pending=null;throw Error(d.message||'Traitement non confirmé. Vérifiez le stock et les droits.');}
    pending=null;form.reset();status.textContent='Traitement enregistré. Stock mis à jour.';save.disabled=true;
    if(typeof reload==='function')try{await reload();}catch{status.textContent='Traitement enregistré. Actualisez les données sans ressaisir cette opération.';}
    return;
   }catch(e){status.textContent=e.message||'Enregistrement non confirmé.';save.disabled=false;}
  };
 }else if(typeof getWriteHeaders==='function')section.append(el('p','Un effectif confirmé et un médicament ou vaccin non expiré sont nécessaires pour déclarer un traitement.'));
 const history=el('details');history.append(el('summary','Historique des soins'),table('Soins enregistrés',['Date','Lot de poules','Produit / lot','Poules traitées','Quantité','Prochain contrôle'],(data.health||[]).map(x=>[x.day,x.flock_lot||'Non identifié',x.item_name+' · '+x.input_lot,x.hens,qty(x.quantity_milli)+' '+(units[x.unit]||x.unit),x.next_day||'—'])));section.append(history);
}

export async function renderFarmInputs(root,{permissions,getWriteHeaders,tab='depot',notice='',next=null,scope='all',lastSaved=null}){
 const productionWrite=permissions.has('production.write')&&typeof getWriteHeaders==='function';
 const financial=permissions.has('finance.read')||permissions.has('procurement.read'),procurementWrite=permissions.has('procurement.write')&&typeof getWriteHeaders==='function',stockWrite=permissions.has('stock.write')&&typeof getWriteHeaders==='function',financeWrite=permissions.has('finance.write')&&typeof getWriteHeaders==='function';
 const status=el('p');status.setAttribute('role','status');root.classList.add('zp-stock-workspace','zp-stock-depot');const heading=el('h2',({depot:'Dépôt · articles et lots',procurement:'Stocks et approvisionnements',production:'Poulaillers et lots de poules',payments:'Dettes fournisseurs'})[scope]||'Stocks et approvisionnements');if(!root.childElementCount){root.append(heading,status);status.textContent='Chargement…';}
 const api='/api/admin/farm-inputs',draftApi='/api/admin/purchase-draft';
 const loadStock=async()=>{const r=await fetch(api+(scope==='payments'?'?view=payments':''),{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error('Stock indisponible');const d=await r.json();if(!d.success)throw Error('Stock indisponible');return d;};
 const loadDraft=async()=>{try{const r=await fetch(draftApi,{credentials:'same-origin',cache:'no-store'}),v=await r.json();if(!r.ok||!v.success||!Number.isSafeInteger(v.revision)||!['draft','unconfirmed','recorded','conflict'].includes(v.outcome))throw Error();return v;}catch{return null;}};
 const needsDraft=procurementWrite&&(scope==='all'||scope==='procurement');
 // Independent, fresh GET requests. No financial data or permission decision is cached.
 const [d,savedDraft]=await Promise.all([loadStock(),needsDraft?loadDraft():null]);status.textContent=notice;
 let purchaseDraft=null,purchaseRevision=0,purchaseOutcome='draft',purchaseReady=false,purchaseConflict=false,purchaseQueue=Promise.resolve();
 if(needsDraft){if(savedDraft){purchaseDraft=savedDraft.draft;purchaseRevision=savedDraft.revision;purchaseOutcome=savedDraft.outcome;purchaseReady=true;}else status.textContent='Brouillon d’achat indisponible. Actualisez avant toute nouvelle réception.';}
 const persistPurchase=value=>{
  const run=purchaseQueue.then(async()=>{
   if(!purchaseReady||purchaseConflict)throw Error('Brouillon indisponible ou modifié ailleurs. Actualisez.');
   if(JSON.stringify(purchaseDraft)===JSON.stringify(value))return;
   const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
   const r=await fetch(draftApi,{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:JSON.stringify({revision:purchaseRevision,draft:value})}),v=await r.json();
   if(!r.ok||!v.success||!Number.isSafeInteger(v.revision)){if(r.status===409)purchaseConflict=true;throw Error('Brouillon non enregistré. Vérifiez le dossier avant de poursuivre.');}
   purchaseRevision=v.revision;purchaseDraft=value;purchaseOutcome=v.outcome;
  });purchaseQueue=run.catch(()=>{});return run;
 };
 // Finish a confirmed prior write automatically, without posting it again.
 if(purchaseReady&&purchaseOutcome==='recorded'&&purchaseDraft?.pending){const recorded=JSON.parse(purchaseDraft.pending);try{await persistPurchase(null);lastSaved=recorded;status.textContent='Réception enregistrée. Stock et comptabilité mis à jour.';tab='orders';}catch{/* Keep the explicit recovery control if clearing the draft fails. */}}
 // Keep current form visible while fresh data loads.
 root.replaceChildren(heading,status);
 if(lastSaved?.action==='purchase'){
  const lot=d.lots.find(x=>x.id===lastSaved.id),article=d.items.find(x=>x.id===lastSaved.item_id),supplier=d.suppliers.find(x=>x.id===lastSaved.supplier_id);
  const saved=el('section');saved.className='zp-admin-card';saved.dataset.savedPurchase=lastSaved.id;
  saved.append(el('h3','Achat enregistré'),el('p',(lot?.item_name||article?.name||'Article')+' · '+(lot?.supplier_name||supplier?.name||'Fournisseur')+' · '+(lot?.reference||lastSaved.reference)));
  const weight=lot?.grams_per_bag??lastSaved.grams_per_bag,unit=lot?.unit||article?.unit,quantity=lot?.quantity_milli??lastSaved.quantity_milli;
  let amount=qty(quantity)+' '+(units[unit]||unit||'');if(weight>0&&['kg','g'].includes(unit)){const grams=unit==='kg'?quantity:quantity/1000;amount+=' · '+(grams/weight)+' sacs de '+qty(weight)+' kg';}
  saved.append(el('p',amount),el('p','Transport : '+money(lastSaved.transport_centimes)+' · Total : '+money(lastSaved.cost_centimes)),el('p',lastSaved.initial_payment?'Versé · '+money(lastSaved.initial_payment.amount_centimes)+' · Reste dû · '+money(lastSaved.cost_centimes-lastSaved.initial_payment.amount_centimes):lastSaved.settlement_account==='201'?'À crédit · dette fournisseur enregistrée.':'Paiement enregistré · '+(lastSaved.settlement_account==='101'?'Caisse':'Banque HTG')));
  root.append(saved);
 }
 if(lastSaved&&['payment','flock-payment'].includes(lastSaved.action)){
  const isHen=lastSaved.action==='flock-payment',lot=(isHen?d.flockPurchases:d.lots)?.find(x=>x.id===(isHen?lastSaved.purchase_id:lastSaved.lot_id));
  const saved=el('section');saved.className='zp-admin-card';saved.dataset.savedPayment=lastSaved.id;
  saved.append(el('h3','Règlement fournisseur enregistré'),el('p',(lot?.supplier_name||'Fournisseur')+' · '+(lot?.reference||lastSaved.reference)),el('p','Montant réglé : '+money(lastSaved.amount_centimes)+' · '+(lastSaved.cash_account==='101'?'Caisse':'Banque HTG')));
  if(Number.isSafeInteger(lot?.payable_centimes))saved.append(el('p',lot.payable_centimes===0?'Dette entièrement réglée.':'Reste à régler : '+money(lot.payable_centimes)));else if(scope==='payments'&&!lot)saved.append(el('p','Dette entièrement réglée.'));
  root.append(saved);
 }
 const funds=Object.fromEntries((d.funding||[]).map(r=>[r.code,r.balance_centimes]));
 const balances=permissions.has('finance.read')?el('details'):null;if(balances){balances.className='erp-report-detail';balances.append(el('summary','Soldes comptabilisés'),el('p','Caisse : '+money(funds['101'])+' · Banque HTG : '+money(funds['102'])),el('p','Vérifier le solde réel et le rapprochement avant toute dépense.'));}
 const workspace=el('div'),tabs=el('div');workspace.className='zp-stock-tabs-content';tabs.className='erp-accounting-tabs';tabs.setAttribute('role','tablist');const registerPicker=el('details'),registerTitle=el('summary');registerPicker.className='zp-unified-register-picker';registerPicker.append(registerTitle,tabs);root.append(registerPicker,workspace);if(balances&&(scope==='all'||scope==='procurement'))root.append(balances);
 const groups={};const labels={depot:'Dépôt',flock:'Cheptel',orders:'Approvisionnement',history:'Historique'};
 const visible=scope==='depot'?['depot','history']:scope==='production'?['flock']:scope==='procurement'?(financial?['orders','flock','history']:[]):financial?Object.keys(labels):['depot','flock','history'];
 const selected=tab;let active=visible.includes(selected)?selected:visible[0];
 const activate=key=>{if(!visible.includes(key))return;active=key;registerTitle.textContent='Registres · '+labels[key];registerPicker.open=false;for(const [k,g] of Object.entries(groups)){g.panel.hidden=k!==key;g.button.setAttribute('aria-selected',String(k===key));}};
 for(const [key,label] of Object.entries(labels)){const button=el('button',label),panel=el('section');button.type='button';button.setAttribute('role','tab');panel.setAttribute('role','tabpanel');button.onclick=()=>activate(key);button.hidden=!visible.includes(key);tabs.append(button);workspace.append(panel);groups[key]={button,panel};}
 registerPicker.hidden=visible.length<=1;activate(active);
 if(visible.length>1){
  const links=el('nav');links.className='ux-links';links.setAttribute('aria-label','Vues du registre');
  const syncView=()=>{for(const a of links.children){if(a.dataset.key===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}};
  for(const key of visible){const link=el('a',labels[key]);link.dataset.key=key;link.href='#'+root.dataset.view;
   link.onclick=e=>{e.preventDefault();groups[key].button.click()};links.append(link);groups[key].button.addEventListener('click',syncView)}
  syncView();registerPicker.before(links);
 }
 const depot=groups.depot.panel,flock=groups.flock.panel,procurement=groups.orders.panel,history=groups.history.panel;
 const forms=el('div'),purchaseForms=el('div');forms.className=purchaseForms.className='zp-stock-actions';depot.append(el('h3','Opérations du dépôt'),forms);procurement.append(el('h3','Achats et règlements fournisseurs'),purchaseForms);if(scope==='procurement'&&procurementWrite)purchaseForms.prepend(el('p','Un seul enregistrement : les marchandises sont déjà en votre possession. Stock, comptabilité et trésorerie ou dette fournisseur sont mis à jour automatiquement.'));
 const reveal=node=>{for(let p=node;p&&p!==root;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;};

 const opts=(rows,fn)=>Object.fromEntries(rows.map(x=>[x.id,fn(x)]));
 // Visible name entry with suggestions. Existing IDs remain the canonical purchase fields.
 const supplierKey=value=>String(value??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('fr');
 const cleanName=value=>String(value??'').normalize('NFKC').trim().replace(/\s+/g,' ');
 const provisionalItems=new Map(),itemFor=id=>d.items.find(x=>x.id===id)||provisionalItems.get(id);
 const pickerRefresh=[];
 async function writeReference(url,payload){
  const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
  const r=await fetch(url,{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:JSON.stringify(payload)}),v=await r.json();
  if(!r.ok||v.success!==true||v.id!==payload.id)throw Error(r.status===409?'Fiche déjà présente ou modifiée. Vérifiez le nom et réessayez.':'Enregistrement non confirmé. Réessayez sans changer le nom.');
 }
 function namePicker(select,label,kind){
  const supplier=kind==='supplier',rows=()=>supplier?d.suppliers:d.items;
  const name=el('input'),list=el('datalist'),feedback=el('small'),metadata=el('div');
  const labelText=label.firstChild.textContent;name.type='text';name.required=true;name.maxLength=supplier?128:120;name.autocomplete='off';name.placeholder=supplier?'Saisir le nom du fournisseur':'Saisir le nom de l’article';
  name.setAttribute('aria-label',labelText);list.id='lookup-'+crypto.randomUUID();name.setAttribute('list',list.id);feedback.setAttribute('role','status');
  select.required=false;select.hidden=true;select.style.display='none';select.tabIndex=-1;label.append(name,list,feedback);let category,unit,provisional=null,pending=null;
  if(!supplier){
   const choices=(title,options)=>{const l=el('label',title),s=el('select'),blank=el('option','Sélectionner…');s.setAttribute('aria-label',title);blank.value='';s.append(blank);for(const [value,caption] of Object.entries(options)){const o=el('option',caption);o.value=value;s.append(o);}l.append(s);metadata.append(l);return s;};
   category=choices('Catégorie du nouvel article',cats);unit=choices('Unité de gestion',units);metadata.hidden=true;metadata.style.display='none';label.after(metadata);
  }
  const refresh=()=>{list.replaceChildren(...rows().map(row=>{const o=el('option');o.value=row.name;return o;}));};
  pickerRefresh.push(refresh);refresh();
  const setId=id=>{if(![...select.options].some(o=>o.value===id)){const o=el('option',name.value);o.value=id;select.append(o);}const changed=select.value!==id;select.value=id;if(changed)select.dispatchEvent(new Event('change',{bubbles:true}));};
  const match=()=>rows().filter(x=>supplierKey(x.name)===supplierKey(name.value));
  const sync=()=>{
   name.setCustomValidity('');const matches=match();const value=cleanName(name.value);
   if(matches.length>1){name.setCustomValidity('Plusieurs fiches correspondent à ce nom.');feedback.textContent='Vérifiez le nom exact.';setId('');return;}
   if(matches.length===1){if(metadata){metadata.hidden=true;metadata.style.display='none';if(category){category.required=unit.required=false;unit.setCustomValidity('');}}setId(matches[0].id);feedback.textContent='Fiche existante';return;}
   if(!value){if(!supplier){metadata.hidden=true;metadata.style.display='none';category.required=unit.required=false;unit.setCustomValidity('');}setId('');feedback.textContent='';return;}
   if(supplier){setId('');feedback.textContent='Nouveau fournisseur · ajouté automatiquement à l’enregistrement.';return;}
   metadata.hidden=false;metadata.style.display='';category.required=unit.required=true;unit.setCustomValidity(category.value==='feed'&&unit.value&&!['kg','g'].includes(unit.value)?'Utilisez kg ou g pour les aliments.':'');
   if(!category.value||!unit.value){setId('');feedback.textContent='Choisissez la catégorie et l’unité pour ce nouvel article.';return;}
   if(!provisional||provisional.name!==value||provisional.category!==category.value||provisional.unit!==unit.value){if(provisional)provisionalItems.delete(provisional.id);provisional={id:crypto.randomUUID(),name:value,category:category.value,unit:unit.value,threshold_milli:0};provisionalItems.set(provisional.id,provisional);}
   setId(provisional.id);feedback.textContent='Nouvel article · ajouté automatiquement à l’enregistrement.';
  };
  name.addEventListener('input',sync);name.addEventListener('change',sync);
  if(!supplier){category.addEventListener('change',sync);unit.addEventListener('change',()=>{if(category.value==='feed'&&!['kg','g'].includes(unit.value)){unit.setCustomValidity('Utilisez kg ou g pour les aliments.');}else unit.setCustomValidity('');sync();});category.addEventListener('change',()=>unit.setCustomValidity(category.value==='feed'&&unit.value&&!['kg','g'].includes(unit.value)?'Utilisez kg ou g pour les aliments.':''));}
  select.addEventListener('change',()=>{const row=rows().find(x=>x.id===select.value);if(row&&supplierKey(name.value)!==supplierKey(row.name)){name.value=row.name;if(!supplier){metadata.hidden=true;metadata.style.display='none';category.required=unit.required=false;unit.setCustomValidity('');}feedback.textContent='Fiche existante';}});
  function accept(row){if(!rows().some(x=>x.id===row.id))rows().push(row);for(const refresh of pickerRefresh)refresh();name.value=row.name;setId(row.id);if(!supplier){metadata.hidden=true;metadata.style.display='none';category.required=unit.required=false;unit.setCustomValidity('');}pending=null;feedback.textContent='Fiche enregistrée : '+row.name;return row.id;}
  return {
   draftValue:()=>{const row=rows().find(x=>x.id===select.value);if(row)return row.id;if(supplier)return name.value?'name:'+cleanName(name.value):'';return name.value?'new:'+JSON.stringify([cleanName(name.value),category.value,unit.value]):'';},
   restore:value=>{if(supplier&&value.startsWith('name:'))name.value=value.slice(5);else if(!supplier&&value.startsWith('new:')){try{const [n,c,u]=JSON.parse(value.slice(4));name.value=n;category.value=c;unit.value=u;}catch{}}else{name.value=rows().find(x=>x.id===value)?.name||'';select.value=value;}sync();},
   async resolve(){
    const value=cleanName(name.value);if(!value)throw Error('Saisissez '+(supplier?'le fournisseur.':'l’article.'));
    const local=match();if(local.length===1)return accept(local[0]);if(local.length>1)throw Error('Plusieurs fiches correspondent. Vérifiez le nom.');
    if(pending&&pending.name!==value)throw Error('Reprenez la création précédente avec le même nom.');
    const url=supplier?'/api/admin/operations?action=suppliers&state=all&q='+encodeURIComponent(value):api+'?view=item-name&name='+encodeURIComponent(value);
    const r=await fetch(url,{credentials:'same-origin',cache:'no-store'}),v=await r.json();
    if(!r.ok||v.success!==true||!Array.isArray(v.rows))throw Error('Recherche de la fiche indisponible.');
    const matches=v.rows.filter(x=>supplierKey(x.name)===supplierKey(value));
    if(matches.length===1&&!matches[0].archived){
     if(!supplier&&(matches[0].category!==category.value||matches[0].unit!==unit.value))throw Error('Cet article existe avec une autre catégorie ou unité. Sélectionnez sa fiche.');
     return accept(matches[0]);
    }
    if(matches.length||v.nextOffset!=null)throw Error('Fiche archivée, ambiguë ou recherche incomplète. Vérifiez le nom.');
    if(!pending){if(supplier){const id=crypto.randomUUID();pending={id,requestId:id,revision:0,name:value,contact:'',inline:true};}else{if(!provisional||!category.value||!unit.value)throw Error('Catégorie et unité requises.');pending={action:'purchase-item',...provisional};}}
    await writeReference(supplier?'/api/admin/operations?action=save':api,pending);
    return accept(supplier?{id:pending.id,name:pending.name}:{id:pending.id,name:pending.name,category:pending.category,unit:pending.unit,threshold_milli:0,on_hand_milli:0,value_centimes:0});
   },
   name,metadata,sync
  };
 }
 const itemOptions=opts(d.items,x=>x.name+' · '+units[x.unit]);
 const lotOptions=opts(d.lots.filter(x=>x.available_milli>0),x=>x.item_name+' · '+(x.lot||x.reference)+' · '+qty(x.available_milli)+' '+units[x.unit]+(x.expiry?' · expire '+x.expiry:''));
 const debts=opts(d.lots.filter(x=>x.payable_centimes>0),x=>x.supplier_name+' · '+x.reference+' · '+x.item_name+' · '+money(x.payable_centimes));
 function form(title,action,fields,convert,receiveUnit){
  const direct=['purchase','payment','po','receive','advance','house'].includes(action)||action==='flock-purchase',section=el(direct?'section':'details'),f=el('form'),inputs={};section.className=direct?'zp-admin-card zp-stock-form':'zp-stock-form zp-focus-operation';section.append(el(direct?'h4':'summary',title),f);const pickers={};
  if(action==='purchase'||fields.some(([name])=>name==='hen_unit_price')){
   fields.push(['down','Montant versé aujourd’hui (HTG, facultatif)','text','decimal',true],['down_account','Compte débité','select',{'101':'Caisse','102':'Banque HTG'},true]);
  }
  for(const [name,label,type,options,optional=false,initial=''] of fields){const l=el('label',label),input=el(type==='select'?'select':'input');input.name=name;input.required=!optional;
   if(type==='select'){const blank=el('option','Sélectionner…');blank.value='';input.append(blank);for(const [value,caption] of Object.entries(options||{})){const o=el('option',caption);o.value=value;input.append(o)}}else{input.type=type;input.maxLength=200;if(type==='text'&&options==='decimal')input.inputMode='decimal'}
   input.value=initial;l.append(input);f.append(l);inputs[name]=input;
   if(procurementWrite&&['supplier_id','hen_supplier','fpo_supplier','po_supplier'].includes(name))pickers[name]=namePicker(input,l,'supplier');
   if(procurementWrite&&['item_id','po_item'].includes(name))pickers[name]=namePicker(input,l,'item');
  }
  const showPayment=()=>{
   if(!inputs.down)return;
   const credit=(inputs.settlement_account||inputs.hen_settlement).value==='201';
   const paying=credit&&!!inputs.down.value.trim();
   inputs.down.parentNode.style.display=credit?'':'none';
   inputs.down_account.parentNode.style.display=paying?'':'none';
   inputs.down_account.required=paying;
  };
  if(inputs.down){f.addEventListener('input',showPayment);f.addEventListener('change',showPayment);showPayment();}
  function withPayment(payload){
   if(payload.settlement_account!=='201'||!inputs.down?.value.trim())return payload;
   const amount=scaled(inputs.down.value,2);
   if(!amount||amount>=payload.cost_centimes)throw Error('Saisissez un montant positif inférieur au total ou choisissez un paiement intégral.');
   if(payload.day!==day())throw Error('Pour un achat antérieur, enregistrez le règlement séparément à sa date réelle.');
   return {...payload,initial_payment:{amount_centimes:amount,cash_account:inputs.down_account.value,confirmed:true}};
  }
  if(['purchase','receive'].includes(action)){
   const quantity=inputs.quantity||inputs.delivered,weight=inputs.bag_kg||inputs.delivery_bag_kg,bagLabel=el('label','Nombre de sacs (facultatif)'),count=el('input'),hint=el('p');
   count.name='bag_count';count.type='number';count.min='1';count.step='1';bagLabel.append(count);f.insertBefore(bagLabel,quantity.parentNode);f.insertBefore(hint,quantity.parentNode);
   const unit=()=>action==='receive'?receiveUnit:itemFor(inputs.item_id.value)?.unit;
   const calculate=()=>{const available=['kg','g'].includes(unit());bagLabel.hidden=weight.parentNode.hidden=!available;bagLabel.style.display=weight.parentNode.style.display=available?'':'none';count.disabled=weight.disabled=!available;if(!available){count.value=weight.value='';}count.setCustomValidity('');quantity.readOnly=available&&count.value!=='';
    if(action==='receive'){quantity.parentNode.hidden=quantity.readOnly;quantity.parentNode.style.display=quantity.readOnly?'none':'';}
    if(!quantity.readOnly){hint.textContent='';return;}
    try{const total=bagQuantityMilli(count.value,weight.value,unit());quantity.value=String(total/1000);hint.textContent='Quantité calculée : '+qty(total)+' '+units[unit()];quantity.dispatchEvent(new Event('input'));}catch(e){quantity.value='';hint.textContent=e.message;count.setCustomValidity(e.message);}
   };count.addEventListener('input',calculate);weight.addEventListener('input',calculate);inputs.item_id?.addEventListener('change',calculate);calculate();
  }
  const isFeedPurchase=()=>action==='purchase'&&itemFor(inputs.item_id.value)?.category==='feed';
  if(action==='purchase'){
   const price=el('input'),l=el('label','Prix unitaire (HTG, facultatif)');
   price.name='unit_cost';price.inputMode='decimal';price.required=true;l.append(price);
   f.insertBefore(l,inputs.bag_kg.parentNode);
   const count=f.elements.bag_count,weight=inputs.bag_kg;
   let previousItem=inputs.item_id.value;
   const total=()=>{
    const feed=isFeedPurchase();
    const item=itemFor(inputs.item_id.value);
    l.firstChild.textContent=feed?'Prix par sac (HTG)':item?'Prix par '+(units[item.unit]||item.unit)+' (HTG)':'Prix unitaire (HTG)';
    count.parentNode.firstChild.textContent=feed?'Nombre de sacs':'Nombre de sacs (facultatif)';
    weight.parentNode.firstChild.textContent=feed?'Poids réel d’un sac (kg)':'Poids réel d’un sac (kg, facultatif)';
    price.required=true;count.required=feed;weight.required=feed;
    inputs.quantity.parentNode.hidden=feed;inputs.quantity.parentNode.style.display=feed?'none':'';
    inputs.cost.readOnly=true;inputs.cost.parentNode.hidden=true;inputs.cost.parentNode.style.display='none';price.setCustomValidity('');
    try{
     let n;
     if(feed){
      const item=itemFor(inputs.item_id.value);
      const expected=bagQuantityMilli(count.value,weight.value,item.unit);
      if(scaled(inputs.quantity.value,3)!==expected)throw Error();
      n=BigInt(bagPurchaseCost(count.value,price.value));
     }else n=(BigInt(scaled(inputs.quantity.value,3))*BigInt(scaled(price.value,2))+500n)/1000n;
     if(n<=0n||n>1000000000n)throw Error();
     inputs.cost.value=(Number(n)/100).toFixed(2);
    }catch{inputs.cost.value='';if(price.value.trim())price.setCustomValidity(feed?'Vérifiez le nombre de sacs, leur poids réel et le prix par sac.':'Vérifiez la quantité et le prix unitaire.')}
   };
   price.oninput=inputs.quantity.oninput=total;
   count.addEventListener('input',total);weight.addEventListener('input',total);
   inputs.item_id.addEventListener('change',()=>{if(previousItem!==inputs.item_id.value){const before=itemFor(previousItem),after=itemFor(inputs.item_id.value);if(!before||!after||supplierKey(before.name)!==supplierKey(after.name)||before.category!==after.category||before.unit!==after.unit){price.value='';inputs.cost.value='';}previousItem=inputs.item_id.value;}total();});
   total();
  }
  if(action==='purchase'||action==='flock-purchase'&&inputs.hen_unit_price){
   const hint=el('p');hint.setAttribute('role','status');
   f.append(hint);
   const refresh=()=>{try{const goods=action==='purchase'?scaled(inputs.cost.value,2):Number(BigInt(scaled(inputs.hen_count.value,0))*BigInt(scaled(inputs.hen_unit_price.value,2)));const c=acquisitionCost(goods,optionalMoney(inputs.transport_cost.value),optionalMoney(inputs.other_cost.value));hint.textContent='Total achat : '+money(c.cost_centimes)+(c.other_centimes?' · Autres frais inclus : '+money(c.other_centimes):'');}catch{hint.textContent='Renseignez le prix et la quantité pour calculer le coût total.'}};
   f.addEventListener('input',refresh);f.addEventListener('change',refresh);refresh();
  }
  if(action==='flock-value'){
   const hint=el('p');hint.setAttribute('role','status');f.append(hint);
   inputs.value_event.addEventListener('change',()=>{
    const e=(d.flockValuePending||[]).find(x=>x.id===inputs.value_event.value);
    inputs.value_amount.value='';inputs.value_basis.value='';inputs.value_evidence.value='';
    if(e&&Number.isSafeInteger(e.suggested_cost_centimes)&&e.suggested_cost_centimes>=0){
     inputs.value_amount.value=(e.suggested_cost_centimes/100).toFixed(2);
     inputs.value_basis.value=e.suggested_basis;
     hint.textContent='Valeur calculée sur le solde comptable du lot : '+money(e.suggested_cost_centimes)+'. Vérifiez la proposition et le justificatif.';
    }else{hint.textContent='Valorisation à justifier : lot, période ou preuve insuffisante.';}
   });
  }
  if(['payment','flock-payment'].includes(action)){
   const isHen=action==='flock-payment',field=isHen?inputs.hen_purchase:inputs.lot_id,amount=isHen?inputs.hen_payment:inputs.amount,rows=isHen?(d.flockPurchases||[]):d.lots;
   const preview=el('p');preview.setAttribute('role','status');f.append(preview);
   const selected=()=>rows.find(x=>x.id===field.value);
   const update=()=>{const lot=selected();amount.setCustomValidity('');if(!lot){preview.textContent='Sélectionnez l’achat à régler.';return;}
    try{const n=scaled(amount.value,2);if(n<=0||n>lot.payable_centimes){amount.setCustomValidity('Le règlement doit être positif et ne peut dépasser la dette.');throw Error();}
     preview.textContent='Dette actuelle : '+money(lot.payable_centimes)+' · Reste après règlement : '+money(lot.payable_centimes-n);
    }catch{preview.textContent='Dette actuelle : '+money(lot.payable_centimes)+' · Vérifiez le montant à régler.';}
   };
   field.addEventListener('change',()=>{const lot=selected();amount.value=lot?(lot.payable_centimes/100).toFixed(2):'';update();});amount.addEventListener('input',update);update();
  }
  if(['flock-purchase','flock-payment','health','house-move','house-expand','flock-value'].includes(action)&&!(action==='flock-purchase'&&inputs.hen_unit_price)){const l=el('label',action==='flock-value'?'Je confirme la valeur comptable justifiée. Pour une sortie, je confirme qu’aucun produit de vente n’a été reçu.':action==='house-expand'?'Je confirme que les nouvelles places sont disponibles.':action==='house-move'?'Je confirme le déplacement physique de ces poules.':action==='health'?'Je confirme le traitement réellement administré et la quantité réellement utilisée.':action==='flock-purchase'?'Je confirme que ces poules sont déjà en ma possession et que le solde indiqué reste dû.':'Je confirme le paiement réel au fournisseur.'),check=el('input');check.type='checkbox';check.required=true;l.prepend(check);f.append(l);}
  if(action==='house-move'){const src=inputs.house_source,dst=inputs.house_dest,hint=el('p');const update=()=>{const x=(d.locations||[])[Number(src.value)];const h=(d.houses||[]).find(v=>v.id===dst.value);const cap=x?Math.min(x.living,h?h.capacity-h.living:x.living):0;hint.textContent=x?'Disponible pour ce mouvement : '+Math.max(0,cap)+' poules.':'Sélectionnez l’origine réelle.';};src.onchange=dst.onchange=update;f.append(hint);update();}
  if(action==='health'){const hint=el('p');hint.setAttribute('role','status');const update=()=>{const item=d.lots.find(x=>x.id===inputs.health_input.value);const cap=inputs.health_flock.value==='unassigned'?d.flockCoverage?.unattributed:(d.flockLots||[]).find(x=>x.id===inputs.health_flock.value)?.living;hint.textContent=(item?'Unité réelle : '+units[item.unit]+' · disponible '+qty(item.available_milli)+' '+units[item.unit]:'Sélectionnez le lot du produit')+(Number.isSafeInteger(cap)?' · '+cap+' poules vivantes dans le lot':'');};inputs.health_input.onchange=inputs.health_flock.onchange=update;f.append(hint);update();}
  if(action==='flock-purchase'&&inputs.hen_unit_price){const hint=el('p'),calc=()=>{try{const n=scaled(inputs.hen_count.value,0),p=scaled(inputs.hen_unit_price.value,2),cost=BigInt(n)*BigInt(p);if(n<1||cost<1n||cost>1000000000n)throw Error();const total=acquisitionCost(Number(cost),optionalMoney(inputs.transport_cost.value),optionalMoney(inputs.other_cost.value)).cost_centimes;hint.textContent='Total achat : '+money(total)+' · '+(inputs.hen_settlement.value==='201'?'Dette fournisseur : '+money(total-optionalMoney(inputs.down.value)):inputs.hen_settlement.value?'Paiement : '+money(total):'Choisissez le mode de règlement')+' · Effectif après achat : '+((d.flock?.after_count??scaled(inputs.initial_hens.value,0))+n)+' poules.';}catch{hint.textContent='Indiquez le nombre de poules et le prix unitaire.'}};f.addEventListener('input',calc);f.addEventListener('change',calc);f.append(hint);calc();}
  if(['advance','receive','flock-advance'].includes(action)){
   const evidence=el('label',['advance','flock-advance'].includes(action)?'Je confirme le versement réel de cette avance.':'Je confirme la réception physique des quantités indiquées.'),check=el('input');
   check.type='checkbox';check.required=true;evidence.prepend(check);f.append(evidence);
  }
  if(action==='flock-po'){const total=el('p');const calc=()=>{try{const n=BigInt(scaled(inputs.fpo_qty.value,0))*BigInt(scaled(inputs.fpo_price.value,2));if(n<=0n||n>1000000000n)throw Error();total.textContent='Montant commandé : '+money(Number(n));}catch{total.textContent='Indiquez quantité et prix unitaire.'}};inputs.fpo_qty.oninput=inputs.fpo_price.oninput=calc;f.append(total);calc();}
  if(action==='flock-purchase'&&inputs.fpo_receive){const hint=el('p');const calc=()=>{const order=(d.flockOrders||[]).find(x=>x.id===inputs.fpo_receive.value);if(!order){hint.textContent='Sélectionnez la commande.';return;}try{const n=scaled(inputs.hen_count.value,0);if(!n||n>order.remaining)throw Error();const cost=n*order.unit_centimes;hint.textContent='Réception : '+money(cost)+' · Avance imputée : '+money(Math.min(cost,order.unapplied))+' · Reste dû : '+money(cost-Math.min(cost,order.unapplied));}catch{hint.textContent='Quantité restante : '+order.remaining+' poules.'}};inputs.fpo_receive.onchange=inputs.hen_count.oninput=calc;f.append(hint);calc();}
  if(action==='po'){
   const total=el('p'),weightLabel=el('label','Poids réel d’un sac (kg)'),weight=el('input');weight.name='po_bag_kg';weight.inputMode='decimal';weightLabel.append(weight);f.insertBefore(weightLabel,inputs.po_price.parentNode);inputs.po_bag_kg=weight;f.append(total);
   const item=()=>itemFor(inputs.po_item.value);
   let previousItem=inputs.po_item.value;
   const calc=()=>{const article=item(),feed=article?.category==='feed',unit=article?(units[article.unit]||article.unit):'unité';
    weightLabel.hidden=weight.disabled=!feed;weightLabel.style.display=feed?'':'none';weight.required=feed;
    inputs.po_quantity.parentNode.firstChild.textContent=feed?'Nombre de sacs commandés':'Quantité commandée ('+unit+')';
    inputs.po_price.parentNode.firstChild.textContent=feed?'Prix convenu par sac (HTG)':'Prix convenu par '+unit+' (HTG)';
    inputs.po_price.setCustomValidity('');
    try{let n;if(feed){const amounts=bagOrderAmounts(inputs.po_quantity.value,weight.value,inputs.po_price.value,article.unit);n=amounts.total;total.textContent='Montant commandé · '+money(n)+' · '+qty(amounts.quantity)+' '+unit;}else{const q=scaled(inputs.po_quantity.value,3),p=scaled(inputs.po_price.value,2),value=(BigInt(q)*BigInt(p)+500n)/1000n;if(q<1||p<1||value<1n||value>1000000000n)throw Error('Quantité, prix ou montant hors limite.');n=Number(value);total.textContent='Montant commandé · '+money(n);}
    }catch(e){total.textContent=inputs.po_price.value?e.message:feed?'Indiquez nombre de sacs, poids réel et prix par sac.':'Indiquez la quantité et le prix par '+unit+'.';if(inputs.po_price.value&&inputs.po_quantity.value)inputs.po_price.setCustomValidity(e.message);}
   };
   inputs.po_quantity.oninput=inputs.po_price.oninput=weight.oninput=calc;
   inputs.po_item.addEventListener('change',()=>{if(previousItem!==inputs.po_item.value){inputs.po_price.value='';inputs.po_quantity.value='';weight.value='';previousItem=inputs.po_item.value;}calc();});calc();
  }
  if(['purchase','payment','advance'].includes(action)){const hint=el('p');hint.setAttribute('role','status');f.append(hint);const account=inputs.settlement_account||inputs.cash_account||inputs.advance_cash,amount=inputs.cost||inputs.amount||inputs.advance_amount;const update=()=>{if(account.value==='201'){try{hint.textContent='Dette fournisseur restante · '+money(breakdown(Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value]))).cost_centimes-optionalMoney(inputs.down.value))}catch{hint.textContent='Indiquez le montant versé uniquement en cas de paiement partiel.'};return}const balance=funds[account.value];if(!Number.isSafeInteger(balance)){hint.textContent='Solde comptabilisé indisponible.';return}try{const n=action==='purchase'?acquisitionCost(scaled(amount.value,2),optionalMoney(inputs.transport_cost.value),optionalMoney(inputs.other_cost.value)).cost_centimes:scaled(amount.value,2);hint.textContent='Solde comptabilisé : '+money(balance)+(n>balance?' · Attention : montant supérieur au solde. Vérifiez le financement.':' · Après paiement : '+money(balance-n));}catch{hint.textContent='Solde comptabilisé : '+money(balance)}};f.addEventListener('input',update);f.addEventListener('change',update);update()}
  // Keep only editable business inputs in the main form; preserve existing required evidence and validation.
  if(action==='purchase'||action==='flock-purchase'&&inputs.hen_unit_price||action==='po'||action==='receive'||action==='flock-po'){
   const extra=el('details'),summary=el('summary','Informations complémentaires');extra.append(summary);extra.style.gridColumn='1 / -1';
   const secondary=action==='purchase'?['day','lot','other_cost']:action==='flock-purchase'?['hen_reference','hen_lot','hen_breed','transport_cost','other_cost']:action==='po'?['po_day']:action==='receive'?['delivery_day','delivery_lot']:[];
   // Required identity fields stay visible; optional fields and today's date remain editable on demand.
   for(const name of secondary){const input=inputs[name];if(input&&(!input.required||input.type==='date'))extra.append(input.parentNode);}
   if(extra.children.length>1)f.append(extra);
   f.addEventListener('invalid',e=>{for(let parent=e.target.parentElement;parent&&parent!==f;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;},true);
   if(inputs.transport_cost)inputs.transport_cost.parentNode.firstChild.textContent='Transport (HTG)';
   if(action==='purchase'){
    inputs.reference.required=false;inputs.reference.parentNode.firstChild.textContent='Référence fournisseur (facultative)';extra.append(inputs.reference.parentNode);
    if(d.suppliers.length===1){inputs.supplier_id.value=d.suppliers[0].id;pickers.supplier_id?.restore(d.suppliers[0].id);}
    const expiry=inputs.expiry,updateExpiry=()=>{const category=itemFor(inputs.item_id.value)?.category,required=['medicine','vaccine'].includes(category);expiry.required=required;expiry.parentNode.firstChild.textContent=required?'Date d’expiration (obligatoire)':'Date d’expiration';if(!required&&extra.children.length>1)extra.append(expiry.parentNode);else if(required)f.insertBefore(expiry.parentNode,inputs.settlement_account.parentNode);};
    inputs.item_id.addEventListener('change',updateExpiry);updateExpiry();

   }
  }
  const submit=el('button',action==='purchase'?'Enregistrer l’achat reçu':action==='flock-purchase'?'Enregistrer l’achat de poules':'Enregistrer'),result=el('p');submit.type='submit';result.setAttribute('role','status');f.dataset.action=action;f.append(submit,result);if(['purchase','payment'].includes(action))purchaseForms.append(section);else if(['item','packaging','issue'].includes(action))forms.append(section);let pending=null,completed=false,restoring=false;
  const durable=action==='purchase';
  const fieldNames=['item_id','supplier_id','day','reference','lot','expiry','quantity','bag_kg','bag_count','unit_cost','cost','transport_cost','other_cost','settlement_account','down','down_account'];
  // Preserve the price basis in the existing string draft field; old unmarked prices were per stock unit.
  const snapshot=(body=null)=>({fields:Object.fromEntries(fieldNames.map(k=>[k,pickers[k]?pickers[k].draftValue():k==='unit_cost'&&isFeedPurchase()?'sac:'+f.elements[k].value:f.elements[k].value])),pending:body});
  const lockPurchase=()=>{for(const n of f.querySelectorAll('input,select'))n.disabled=true;f.noValidate=true;submit.textContent='Vérifier / reprendre la réception';};
  let draftStatus;
  if(durable){
   draftStatus=el('p','');draftStatus.setAttribute('role','status');f.append(draftStatus);
   if(!purchaseReady||purchaseOutcome==='conflict'){submit.disabled=true;draftStatus.textContent='Brouillon indisponible ou conflit. Actualisez ou contactez la Direction.';}
   else if(purchaseOutcome==='recorded'&&purchaseDraft?.pending){
    lockPurchase();submit.disabled=true;draftStatus.textContent='Achat précédent enregistré. Ne saisissez pas une seconde réception.';
    const recover=el('button','Terminer la reprise');recover.type='button';recover.onclick=async()=>{recover.disabled=true;try{const p=JSON.parse(purchaseDraft.pending);await persistPurchase(null);await renderFarmInputs(root,{permissions,getWriteHeaders,scope,tab:'orders',notice:'Achat précédent rapproché.',lastSaved:p,next:p.settlement_account==='201'?{action:'payment',lot:p.id}:null});}catch(e){draftStatus.textContent=e.message;recover.disabled=false;}};f.append(recover);
   }else{
    if(purchaseDraft){
     restoring=true;
     for(const k of fieldNames)if(k!=='unit_cost'){if(pickers[k])pickers[k].restore(purchaseDraft.fields[k]??'');else f.elements[k].value=purchaseDraft.fields[k]??'';}
     f.elements.item_id.dispatchEvent(new Event('change',{bubbles:true}));
     const savedPrice=purchaseDraft.fields.unit_cost??'',feed=isFeedPurchase();
     f.elements.unit_cost.value=feed?(savedPrice.startsWith('sac:')?savedPrice.slice(4):''):savedPrice.startsWith('sac:')?'':savedPrice;
     f.elements.unit_cost.dispatchEvent(new Event('input',{bubbles:true}));
     if(purchaseDraft.pending)f.elements.cost.value=purchaseDraft.fields.cost??'';
     if(!purchaseDraft.pending&&((feed&&!savedPrice.startsWith('sac:'))||(!feed&&!savedPrice&&purchaseDraft.fields.cost))){const oldAmount=purchaseDraft.fields.cost;f.append(el('p','Ancien brouillon : vérifiez et ressaisissez le prix'+(oldAmount?' (ancien montant marchandises : '+oldAmount+' HTG).':'.')));}
     showPayment();restoring=false;
    }
    if(purchaseDraft?.pending){
     pending={body:purchaseDraft.pending};lockPurchase();
     draftStatus.textContent='Réception confirmée par l’agent, résultat à vérifier. Reprenez le même enregistrement sans réception supplémentaire.';
    }else{
     const saveDraft=()=>{if(restoring||pending||completed||submit.disabled)return;draftStatus.textContent='';persistPurchase(snapshot()).catch(e=>{draftStatus.textContent=e.message;});};
     for(const k of fieldNames){f.elements[k].addEventListener('input',saveDraft);f.elements[k].addEventListener('change',saveDraft);}for(const picker of Object.values(pickers)){picker.name.addEventListener('input',saveDraft);picker.metadata.addEventListener('change',saveDraft);}
     draftStatus.textContent=purchaseDraft?'Saisie récupérée. Enregistrez l’achat reçu pour le comptabiliser.':'';
    }
   }
  }
  f.addEventListener('submit',async e=>{e.preventDefault();if(submit.disabled||completed)return;try{
   const recovered=durable&&pending?.body;
   if(!recovered&&!f.checkValidity()){f.reportValidity();return;}
   if(!recovered&&!pending){submit.disabled=true;result.textContent='Vérification des fiches…';for(const picker of Object.values(pickers))await picker.resolve();}
   const values=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value.trim()]));const payload=recovered?JSON.parse(recovered):withPayment({action,...convert(values)}),fingerprint=JSON.stringify(payload);
   if(pending&&!recovered&&pending.fingerprint!==fingerprint){result.textContent='La réponse précédente est incertaine. Rétablissez les mêmes valeurs et réessayez avant toute nouvelle opération.';return;}
   if(!pending)pending={fingerprint,body:JSON.stringify({...payload,id:crypto.randomUUID()})};submit.disabled=true;result.textContent='Enregistrement…';
   if(durable){await persistPurchase(recovered&&purchaseDraft?.pending?purchaseDraft:snapshot(pending.body));lockPurchase();draftStatus.textContent='Enregistrement de l’achat…';}
   const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const response=await fetch(api,{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:pending.body});
   const saved=await response.json();if(!response.ok||!saved.success){if(!durable&&[400,403,404,409,415,422].includes(response.status))pending=null;throw Error(saved.message||(response.status===403?'Accès refusé.':'Opération refusée : vérifiez les données, les doublons, le stock ou la période.'));}
   const id=saved.id||JSON.parse(pending.body).id;const confirmed={...payload,id};completed=true;pending=null;result.textContent='Opération enregistrée.';if(durable){try{await persistPurchase(null);}catch{result.textContent='Achat enregistré. Brouillon à rapprocher à la prochaine ouverture.';}}
   const follow=action==='flock-po'||action==='flock-advance'?{action:'flock-order',id:action==='flock-po'?id:payload.po}:action==='purchase'&&payload.settlement_account==='201'?{action:'payment',lot:id}:action==='flock-purchase'&&payload.settlement_account==='201'?{action:'flock-payment',lot:id}:['po','advance','receive'].includes(action)?{action:'order',id:action==='po'?id:payload.po}:null;
   const message=action==='purchase'||action==='flock-purchase'?'Réception enregistrée. Stock et comptabilité mis à jour.':action==='payment'||action==='flock-payment'?'Règlement enregistré. Dette et trésorerie mises à jour.':'Opération enregistrée.';
   try{await renderFarmInputs(root,{permissions,getWriteHeaders,scope,tab:active,notice:message,next:follow,lastSaved:confirmed});}catch{const warning=el('p',message+' Actualisation indisponible. Ne ressaisissez pas cette opération.');warning.setAttribute('role','status');const retry=el('button','Actualiser les données');retry.type='button';retry.onclick=()=>renderFarmInputs(root,{permissions,getWriteHeaders,scope,tab:active,notice:message,next:follow,lastSaved:confirmed}).catch(()=>{retry.textContent='Réessayer l’actualisation'});root.prepend(warning,retry);}
  }catch(error){result.textContent=error.message||'Enregistrement indisponible.'}finally{submit.disabled=completed||durable&&(!purchaseReady||purchaseConflict)}});
  return section;
 }
 const makeInputPayment=()=>form('Régler une dette fournisseur','payment',[['lot_id','Achat à régler','select',debts],['day','Date du paiement','date',null,false,day()],['amount','Montant payé (HTG)','text','decimal'],['cash_account','Compte de paiement','select',{'101':'Caisse','102':'Banque HTG'}],['reference','Référence paiement','text']],v=>({lot_id:v.lot_id,day:v.day,amount_centimes:scaled(v.amount,2),cash_account:v.cash_account,reference:v.reference}));
 const makeFlockPayment=()=>form('Régler une dette sur achat de poules','flock-payment',[['hen_purchase','Achat à régler','select',opts((d.flockPurchases||[]).filter(x=>x.payable_centimes>0),x=>x.reference+' · '+x.lot+' · '+money(x.payable_centimes))],['hen_payment','Montant payé (HTG)','text','decimal'],['hen_cash','Compte','select',{'101':'Caisse','102':'Banque HTG'}],['hen_proof','Référence du paiement','text']],v=>({day:day(),purchase_id:v.hen_purchase,amount_centimes:scaled(v.hen_payment,2),cash_account:v.hen_cash,reference:v.hen_proof,confirmed:true}));
 if(scope==='payments'){
  registerPicker.remove();workspace.remove();balances?.remove();
  const inputs=d.lots.filter(x=>x.payable_centimes>0),hens=(d.flockPurchases||[]).filter(x=>x.payable_centimes>0),all=[...inputs,...hens];
  root.append(el('p','Achats à crédit et paiements partiels · situation actuelle'),el('p','Total restant à régler : '+money(all.reduce((n,x)=>n+x.payable_centimes,0))));
  if(!all.length)root.append(el('p','Aucune dette fournisseur en cours.'));
  else root.append(table('Dettes fournisseurs',['Fournisseur','Référence','Article / lot','Montant initial','Déjà réglé ou imputé','Reste dû'],all.map(x=>[x.supplier_name,x.reference,x.item_name||('Poules · '+x.lot),money(x.cost_centimes),money(x.cost_centimes-x.payable_centimes),money(x.payable_centimes)])));
  if(inputs.length){if(procurementWrite)root.append(makeInputPayment());else root.append(el('p','Règlement des achats d’intrants : permission Approvisionnement requise.'));}
  if(hens.length){if(d.flockWrite&&financeWrite){const editor=makeFlockPayment();editor.open=true;root.append(editor);}else root.append(el('p','Règlement des achats de poules : permissions existantes requises.'));}
  const hist=el('details');hist.append(el('summary','Historique des règlements fournisseurs'),table('Achats et intrants',['Fournisseur','Article','Date','Montant','Référence'],(d.payments||[]).map(x=>[x.supplier_name,x.item_name,x.day,money(x.amount_centimes),x.reference])),table('Achats de poules',['Fournisseur','Lot','Date','Montant','Référence'],(d.flockPayments||[]).map(x=>[x.supplier_name,x.lot,x.day,money(x.amount_centimes),x.reference])));root.append(hist,el('p','Historique : 100 derniers règlements par catégorie.'));
  return;
 }
 const flockSection=el('section');flockSection.className='zp-daily-entry';flockSection.append(el('h3',scope==='production'?'Effectif et occupation':'Achats de poules'));if(!d.flock&&!(scope!=='production'&&d.flockWrite&&financeWrite&&productionWrite))flockSection.append(el('p','Effectif initial à confirmer par la Direction.'));
 const initialFields=d.flock?[]:[['initial_hens','Poules déjà présentes AVANT cet achat (0 si aucune)','text','decimal']];
 const initialPayload=v=>d.flock?{}:{initial_hens:scaled(v.initial_hens,0),initial_confirmed:true};
 const existingOrders=(d.flockOrders||[]).filter(x=>x.remaining>0);
 if(scope!=='production'&&d.flockWrite&&financeWrite&&(d.flock||productionWrite)){
  for(const o of existingOrders){
   const panel=el('section');panel.className='zp-admin-card';panel.append(el('h4','Achat précédent à régulariser'),el('p',o.supplier_name+' · '+o.reference+' · '+o.remaining+' poules'),el('strong','Montant : '+money(o.remaining*o.unit_centimes)),el('p','Avance déjà enregistrée : '+money(Math.min(o.remaining*o.unit_centimes,o.unapplied))+' · Dette à constater : '+money(Math.max(0,o.remaining*o.unit_centimes-o.unapplied))));
   const entry=form('Enregistrer l’achat existant','flock-purchase',[...initialFields],v=>({po:o.id,day:day(),supplier_id:o.supplier_id,reference:o.reference,lot:'Commande '+o.id+' · '+o.received,breed:o.breed,quantity:o.remaining,cost_centimes:o.remaining*o.unit_centimes,settlement_account:'201',received:true,...initialPayload(v)}));
   panel.append(entry);flockSection.append(panel);
  }
  const reference='ACH-P-'+crypto.randomUUID();
  const purchase=form('Nouvel achat de poules','flock-purchase',[['hen_supplier','Fournisseur','select',opts(d.suppliers,x=>x.name)],['hen_count','Nombre de poules achetées','text','decimal'],['hen_unit_price','Prix par poule (HTG)','text','decimal'],['hen_settlement','Mode de règlement','select',{'101':'Payé · Caisse','102':'Payé · Banque HTG','201':'À crédit ou paiement partiel'}],...initialFields,['hen_reference','Référence fournisseur (facultative)','text',null,true],['hen_lot','Lot (facultatif)','text',null,true],['hen_breed','Race / type (facultatif)','text',null,true],['transport_cost','Transport (HTG)','text','decimal',true,'0'],['other_cost','Autres frais directs (HTG)','text','decimal',true,'0']],v=>{const quantity=scaled(v.hen_count,0),cost=BigInt(quantity)*BigInt(scaled(v.hen_unit_price,2));if(!quantity||cost<1n||cost>1000000000n)throw Error('Vérifiez quantité et prix.');if(existingOrders.some(o=>o.supplier_id===v.hen_supplier&&o.reference===v.hen_reference))throw Error('Cet achat existe déjà. Utilisez la régularisation ci-dessus.');return {day:day(),supplier_id:v.hen_supplier,reference:v.hen_reference||reference,lot:v.hen_lot||reference,breed:v.hen_breed||'Non renseignée',quantity,...acquisitionCost(Number(cost),optionalMoney(v.transport_cost),optionalMoney(v.other_cost)),settlement_account:v.hen_settlement,received:true,...initialPayload(v)};});flockSection.append(purchase);
 }
 if(scope!=='depot'){
 const count=d.flock?.after_count,capacity=(d.houses||[]).reduce((n,h)=>n+h.capacity,0),unassigned=(d.locations||[]).filter(x=>!x.house_id).reduce((n,x)=>n+x.living,0);
 const info=operationMetrics([['Effectif vivant',Number.isSafeInteger(count)?new Intl.NumberFormat('fr-FR').format(count)+' poules':'Non confirmé','Registre du cheptel','green'],['Aliments disponibles',feedAvailable(d.items),'Stock utilisable du dépôt','amber'],['Capacité des poulaillers',new Intl.NumberFormat('fr-FR').format(capacity)+' places','Capacité enregistrée','blue'],['Poules non affectées',Number.isSafeInteger(count)?new Intl.NumberFormat('fr-FR').format(unassigned):'Non confirmé','À répartir si nécessaire','violet']]);
 flockSection.insertBefore(info,flockSection.children[1]||null);
}
 if((scope==='all'||scope==='production')&&d.testFeed?.length&&financeWrite&&d.flockWrite){
  const review=el('details');
  review.append(el('summary','Préouverture · anciennes données de test'),el('p','Ce classement documente une simulation. Il ne déduit aucun aliment, ne modifie aucun coût et ne valide pas la consommation pour la migration.'));
  for(const row of d.testFeed){
   const card=el('article');
   card.append(el('p',row.day+' · Quantité déclarée dans le test : '+qty(row.feed_grams)+' kg · Aucune sortie associée.'));
   if(row.reviewed_at)card.append(el('strong','Simulation documentée le '+row.reviewed_at+' UTC'));
   else{
    const form=el('form'),label=el('label','Je confirme que cette ligne est un test avant ouverture, sans consommation réelle.'),check=el('input'),submit=el('button','Classer comme test'),msg=el('p');
    check.type='checkbox';check.required=true;label.prepend(check);submit.type='submit';msg.setAttribute('role','status');form.append(label,submit,msg);card.append(form);
    const data={id:crypto.randomUUID(),action:'test-feed',production_id:row.id,day:row.day,feed_grams:row.feed_grams,reason:'preopening-test',confirmed:true};
    form.onsubmit=async e=>{
     e.preventDefault();if(!check.checked||submit.disabled)return;submit.disabled=true;
     try{
      const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
      const res=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify(data)});
      if(!res.ok||!(await res.json()).success)throw Error();
      form.replaceChildren(el('strong','Simulation documentée. Aucun mouvement de stock ajouté.'));
     }catch{msg.textContent='Classement non confirmé. Actualisez le cheptel.';submit.disabled=false}
    };
   }
   review.append(card);
  }
  flockSection.append(review);
 }
 flock.append(flockSection);if(d.flockCoverage){const detail=el('details');detail.append(el('summary','Effectif par lot'),table('Lots suivis',['Lot','Type','Reçues','Mortalités','Sorties','Vivantes'],[...(d.flockLots||[]).map(l=>[l.lot,l.breed,l.received,l.deaths,l.exits,l.living]),['Non identifié','Effectif antérieur / autres entrées','—','—','—',d.flockCoverage.unattributed]]),el('p','Les anciens effectifs restent non attribués tant qu’un inventaire par lot n’a pas été confirmé.'));flockSection.append(detail);}

 const orderPanel=el('details');orderPanel.hidden=scope==='production';const fpo=d.flockOrders||[];orderPanel.append(el('summary','Historique des anciennes commandes'));flockSection.append(orderPanel);
 if(financial){orderPanel.append(table('Commandes de poules',['Référence','Fournisseur','Commandées','Reçues','Restantes','Avance non imputée','Dette','État'],fpo.map(x=>[x.reference,x.supplier_name,x.quantity,x.received,x.remaining,money(x.unapplied),money(x.payable),({receive:'À régulariser',payment:'À régler',closed:'Clôturée'})[x.stage]])));const hist=el('details');hist.append(el('summary','Historique des avances'),table('Avances',['Date','Commande','Montant','Preuve'],(d.flockAdvances||[]).map(x=>[x.day,fpo.find(p=>p.id===x.po)?.reference||x.po,money(x.amount),x.proof])));orderPanel.append(hist);}
 orderPanel.append(el('p','Anciennes commandes conservées pour la traçabilité. Les achats courants sont enregistrés directement.'));
 if(financial&&scope!=='production'){const valuation=el('details');valuation.dataset.auditTarget='flock-valuation';valuation.append(el('summary','Valorisation du cheptel et pertes'));flockSection.append(valuation);
 valuation.append(el('p','Valeurs d’acquisition diminuées des pertes validées. Ces montants ne constituent pas une expertise de juste valeur ou un amortissement certifié.'),table('Valeurs par lot',['Lot','Vivantes','Coût d’acquisition','Valeur retirée','Solde enregistré'],(d.flockValueLots||[]).map(x=>[x.lot,x.living,money(x.acquisition_centimes),money(x.removed_centimes),money(x.recorded_remaining_centimes)])));
 const pending=d.flockValuePending||[];valuation.append(el('p',pending.length+' mouvement(s) à valoriser ou à justifier (500 maximum).'));
 if(d.flockWrite&&financeWrite&&pending.length){valuation.append(form('Valider la valeur d’une mortalité ou sortie sans produit','flock-value',[['value_event','Mouvement réel','select',opts(pending,x=>x.day+' · '+(x.kind==='mortality'?'Mortalité':'Sortie')+' · '+x.quantity+' poules · '+(x.lot||'Non identifié'))],['value_amount','Valeur comptable totale HTG (0 si justifiée)','text','decimal'],['value_basis','Base de valorisation / motif','text'],['value_evidence','Justificatif de la revue','text']],v=>{const e=pending.find(x=>x.id===v.value_event);if(!e)throw Error('Mouvement indisponible.');return {event_id:e.id,kind:e.kind==='mortality'?'mortality':'disposal',amount_centimes:scaled(v.value_amount,2),basis:v.value_basis,evidence_ref:v.value_evidence,confirmed:true,...(e.kind==='exit'?{without_proceeds:true}:{})}}));}
 valuation.append(el('p','Une vente de poules exige son propre traitement commercial ; ne pas la déclarer comme sortie sans produit. Les périodes déjà verrouillées nécessitent une correction comptable distincte.'),table('Historique des valorisations',['Date','Lot','Quantité','Valeur','Justificatif'],(d.flockValueReviews||[]).map(x=>[x.day,x.lot||'Non identifié',x.quantity,money(x.amount_centimes),x.evidence_ref])));}
 const housing=el('section');housing.className='zp-institution-section';housing.dataset.auditTarget='flock-housing';housing.hidden=scope==='procurement';housing.append(el('h3','Poulaillers · capacité et occupation'));flockSection.append(housing);
 const houses=d.houses||[],locations=d.locations||[];

 housing.append(table('Occupation des poulaillers',['Poulailler','Capacité','Poules vivantes','Places libres'],[...houses.map(x=>[x.name,x.capacity,x.living,x.capacity-x.living]),['Non affecté','—',locations.filter(x=>!x.house_id).reduce((n,x)=>n+x.living,0),'—']]));
 if(d.flockWrite&&stockWrite)housing.append(form('Ajouter un poulailler','house',[['house_name','Nom du poulailler','text'],['house_capacity','Capacité réelle (poules)','text','decimal']],v=>({name:v.house_name,capacity:scaled(v.house_capacity,0)})));
 if(d.flockWrite&&stockWrite&&houses.length){
  housing.append(el('p','Capacité totale après travaux. Entrées de poules séparées.'));
  housing.append(form('Agrandir un poulailler','house-expand',[
   ['expanded_house','Poulailler · capacité actuelle','select',opts(houses,h=>h.name+' · '+h.capacity+' places')],
   ['new_capacity','Nouvelle capacité totale','text','decimal'],['expansion_reason','Motif ou référence des travaux','text']
  ],v=>{
   const h=houses.find(x=>x.id===v.expanded_house),capacity=scaled(v.new_capacity,0);
   if(!h||capacity<=h.capacity)throw Error('La capacité totale doit dépasser la capacité actuelle.');
   return {house_id:h.id,prior_capacity:h.capacity,capacity,day:day(),reason:v.expansion_reason.trim(),confirmed:true};
  }));
 }
 if(d.expansions?.length)housing.append(table('Historique des agrandissements',['Date','Poulailler','Avant','Après','Responsable','Motif'],d.expansions.map(x=>[x.day,x.name,x.prior_capacity,x.capacity,x.actor,x.reason])));
 if(productionWrite&&houses.length&&locations.length){housing.append(form('Déplacer des poules','house-move',[['house_source','Origine · lot','select',Object.fromEntries(locations.map((x,i)=>[String(i),x.house_name+' · '+x.lot+' · '+x.living+' poules']))],['house_dest','Destination','select',Object.fromEntries([['unassigned','Non affecté'],...houses.map(x=>[x.id,x.name+' · '+(x.capacity-x.living)+' places libres'])])],['house_qty','Nombre de poules déplacées','text','decimal'],['house_reason','Motif du déplacement','text']],v=>{const x=locations[Number(v.house_source)];if(!x)throw Error('Origine indisponible.');const dest=v.house_dest==='unassigned'?null:v.house_dest;if(dest===x.house_id)throw Error('Choisissez une autre destination.');return {day:day(),purchase_id:x.purchase_id??null,from_house:x.house_id??null,to_house:dest,quantity:scaled(v.house_qty,0),reason:v.house_reason,confirmed:true}}));}
 const houseHistory=el('details');houseHistory.append(el('summary','Répartition par lot et historique des déplacements'),table('Répartition réelle',['Poulailler','Lot','Vivantes'],locations.map(x=>[x.house_name,x.lot,x.living])),table('Déplacements',['Date','Lot','Origine','Destination','Quantité','Motif'],(d.houseMoves||[]).map(x=>[x.day,x.lot||'Non identifié',x.from_name||'Non affecté',x.to_name||'Non affecté',x.quantity,x.reason])));housing.append(houseHistory);housing.append(el('p','Déplacement sans effet comptable ni changement d’effectif. Emplacement inconnu : non affecté.'));
 const healthPanel=el('details');healthPanel.hidden=scope!=='all';healthPanel.append(el('summary','Santé animale · vaccinations et traitements'));flockSection.append(healthPanel);
 const healthLots=d.lots.filter(x=>['medicine','vaccine'].includes(x.category)&&x.available_milli>0&&(!x.expiry||x.expiry>=day()));
 const flockOptions=Object.fromEntries([...(d.flockCoverage?.unattributed>0?[['unassigned','Effectif non identifié · '+d.flockCoverage.unattributed+' poules']]:[]),...(d.flockLots||[]).filter(x=>x.living>0).map(x=>[x.id,x.lot+' · '+x.living+' poules'])]);
 if(productionWrite&&d.flock&&healthLots.length&&Object.keys(flockOptions).length){healthPanel.append(form('Enregistrer un traitement réel','health',[['health_flock','Lot de poules traité','select',flockOptions],['health_input','Médicament / vaccin et lot','select',opts(healthLots,x=>x.item_name+' · '+x.lot+' · '+qty(x.available_milli)+' '+units[x.unit])],['health_hens','Nombre de poules traitées','text','decimal'],['health_qty','Quantité utilisée (unité du produit)','text','decimal'],['health_reason','Motif / constat / référence du traitement','text'],['health_next','Prochain contrôle prévu (facultatif)','date',null,true]],v=>{const item=healthLots.find(x=>x.id===v.health_input);if(!item)throw Error('Produit indisponible.');return {day:day(),lot_id:item.id,purchase_id:v.health_flock==='unassigned'?null:v.health_flock,hens:scaled(v.health_hens,0),quantity_milli:scaled(v.health_qty,3),kind:item.category==='vaccine'?'vaccination':'treatment',reason:v.health_reason,next_day:v.health_next||null,confirmed:true}}));}
 else if(productionWrite)healthPanel.append(el('p','Pour enregistrer un traitement, confirmez le cheptel et disposez d’un lot de médicament ou vaccin non expiré.'));
 healthPanel.append(el('p','Produit et coût enregistrés une seule fois. Date de contrôle à saisir, sans recommandation médicale.'),table('Historique des soins',['Date','Lot de poules','Produit / lot','Poules traitées','Quantité utilisée','Prochain contrôle',...(financial?['Coût']:[])],(d.health||[]).map(x=>[x.day,x.flock_lot||'Non identifié',x.item_name+' · '+x.input_lot,x.hens,qty(x.quantity_milli)+' '+units[x.unit],x.next_day||'—',...(financial?[money(x.cost_centimes)]:[])])));
 const fp=d.flockPurchases||[];const flockHistory=el('details');flockHistory.hidden=scope==='production';flockHistory.append(el('summary','Historique des achats · '+fp.length));flockSection.append(flockHistory);flockHistory.append(table('Achats de poules reçus',['Date','Fournisseur','Référence','Lot / type','Nombre reçu',...(financial?['Marchandises','Transport','Autres frais','Coût total','Reste dû']:[])],fp.map(x=>[x.day,x.supplier_name,x.reference,x.lot+' · '+x.breed,x.quantity,...(financial?[money(x.goods_centimes),money(x.transport_centimes),money(x.other_centimes),money(x.cost_centimes),money(x.payable_centimes)]:[])])));
 if(scope!=='production'&&d.flockWrite&&financeWrite&&fp.some(x=>x.payable_centimes>0)){flockSection.append(makeFlockPayment());flockHistory.append(table('Historique des règlements des poules',['Date','Fournisseur','Lot','Référence','Montant'],(d.flockPayments||[]).map(x=>[x.day,x.supplier_name,x.lot,x.reference,money(x.amount_centimes)])));}
 if(stockWrite)form('Nouvel article','item',[['name','Nom de l’article','text'],['category','Catégorie','select',cats],['unit','Unité de gestion','select',units],['threshold','Seuil d’alerte','text','decimal',false,'0']],v=>({name:v.name,category:v.category,unit:v.unit,threshold_milli:scaled(v.threshold,3)}));
 if(procurementWrite)form('Saisir un achat fournisseur','purchase',[['item_id','Article','select',itemOptions],['supplier_id','Fournisseur','select',opts(d.suppliers,x=>x.name)],['day','Date d’achat','date',null,false,day()],['reference','Référence facture / reçu','text'],['lot','Numéro de lot','text',null,true],['expiry','Date d’expiration (obligatoire pour médicaments et vaccins)','date',null,true],['quantity','Quantité (unité de l’article)','text','decimal'],['bag_kg','Poids réel d’un sac (kg, facultatif)','text','decimal',true],['cost','Montant des marchandises hors frais (HTG)','text','decimal'],['transport_cost','Transport facturé avec l’achat (HTG)','text','decimal',true,'0'],['other_cost','Autres frais directs facturés (HTG)','text','decimal',true,'0'],['settlement_account','Paiement effectué / à crédit','select',{'101':'Payé · Caisse','102':'Payé · Banque HTG','201':'À crédit ou paiement partiel'}]],v=>({item_id:v.item_id,supplier_id:v.supplier_id,day:v.day,reference:v.reference||('ACH-'+crypto.randomUUID()),lot:v.lot,expiry:v.expiry||null,quantity_milli:scaled(v.quantity,3),...(v.bag_kg?{grams_per_bag:scaled(v.bag_kg,3)}:{}),...breakdown(v),settlement_account:v.settlement_account,received:true}));
 if(stockWrite&&d.lots.some(x=>['kg','g'].includes(x.unit)&&!x.grams_per_bag))form('Renseigner le poids des sacs existants','packaging',[['lot_id','Lot','select',opts(d.lots.filter(x=>['kg','g'].includes(x.unit)&&!x.grams_per_bag),x=>x.item_name+' · '+x.reference)],['bag_kg','Kg par sac','text','decimal']],v=>({lot_id:v.lot_id,grams_per_bag:scaled(v.bag_kg,3)}));
 if(stockWrite)form(scope==='depot'?'Sortie de matériel ou perte':'Consommation ou perte','issue',[['lot_id','Lot disponible','select',lotOptions],['day','Date de sortie','date',null,false,day()],['quantity','Quantité','text','decimal'],['kind','Motif de mouvement','select',{consumption:'Consommation de matériel',loss:'Perte / destruction'}],['reason','Justification / destination','text']],v=>{const lot=d.lots.find(x=>x.id===v.lot_id);if(scope==='depot'&&v.kind==='consumption'&&['feed','medicine','vaccine'].includes(lot?.category))throw Error('Enregistrez les aliments et les soins réels dans Production. Le stock sera déduit automatiquement.');return {lot_id:v.lot_id,day:v.day,quantity_milli:scaled(v.quantity,3),kind:v.kind,reason:v.reason}});
 if(procurementWrite&&Object.keys(debts).length)makeInputPayment();
 if(!financial){groups.orders.button.hidden=true;if(active==='orders')activate('depot');}
 if(financial){
  const orders=d.orders||[],panel=el('details');panel.append(el('summary','Commandes exceptionnelles · livraison différée'),el('h3','Bons de commande et réceptions · '+orders.filter(p=>p.stage!=='closed').length+' en cours'),el('p','Uniquement si les articles ne sont pas encore reçus. Un achat direct ne nécessite aucune commande ni réception supplémentaire.'));
  procurement.append(panel);
  if(procurementWrite){
   panel.append(form('Nouveau bon de commande','po',[
    ['po_supplier','Fournisseur','select',opts(d.suppliers,x=>x.name)],['po_item','Article','select',itemOptions],
    ['po_day','Commande du','date',null,false,day()],['po_due','Échéance fournisseur','date'],['po_quantity','Quantité commandée','text','decimal'],['po_price','Prix unitaire convenu (HTG)','text','decimal']
   ],v=>{const item=itemFor(v.po_item);const base={supplier_id:v.po_supplier,item_id:v.po_item,day:v.po_day,due:v.po_due};if(item?.category==='feed'){const amounts=bagOrderAmounts(v.po_quantity,v.po_bag_kg,v.po_price,item.unit);return {...base,quantity:amounts.quantity,price:amounts.price};}return {...base,quantity:scaled(v.po_quantity,3),price:scaled(v.po_price,2)};}));
  }
  const proposals=el('details');proposals.append(el('summary','Propositions de réapprovisionnement'));
  let proposalsLoaded=false,proposalsLoading=false;
  const proposalBody=el('div');proposals.append(proposalBody);
  proposals.ontoggle=async()=>{
   if(!proposals.open||proposalsLoaded||proposalsLoading||!proposals.isConnected)return;
   proposalsLoading=true;proposalBody.replaceChildren(el('p','Chargement…'));
   try{
   const response=await fetch(api+'?view=replenishment',{credentials:'same-origin',cache:'no-store'}),plan=await response.json();
   if(!response.ok||plan.success!==true||plan.readOnly!==true||plan.asOf!==day()||!Array.isArray(plan.rows))throw Error();
   if(!proposals.isConnected)return;
   proposalBody.replaceChildren();
   proposalBody.append(el('p','Lots expirés exclus. Réceptions attendues non garanties. Vérifier les retards. Aucun achat automatique.'));
   if(plan.more)proposalBody.append(el('p','Affichage limité aux 100 premiers articles concernés.'));
   if(!plan.rows.length)proposalBody.append(el('p','Aucun article au seuil configuré.'));
   for(const x of plan.rows){
    const card=el('article');card.append(el('h4',x.name+' · '+units[x.unit]),el('p','Disponible '+qty(x.usable_milli)+' · Seuil '+qty(x.threshold_milli)+' · Attendu '+qty(x.expected_milli)+' · En retard '+qty(x.overdue_milli)),el('p','Complément indicatif à examiner : '+qty(x.suggested_milli)+' '+units[x.unit]));
    const orderForm=purchaseForms.querySelector('form[data-action="purchase"]');
    if(procurementWrite&&orderForm&&Object.hasOwn(itemOptions,x.id)&&Number.isSafeInteger(x.suggested_milli)&&x.suggested_milli>0&&x.suggested_milli<=1000000000){const b=el('button','Préparer un achat direct');b.type='button';b.onclick=()=>{reveal(orderForm);orderForm.elements.item_id.value=x.id;orderForm.elements.item_id.dispatchEvent(new Event('change',{bubbles:true}));if(itemFor(x.id)?.category!=='feed'){orderForm.elements.quantity.value=String(x.suggested_milli/1000);orderForm.elements.quantity.dispatchEvent(new Event('input',{bubbles:true}));}orderForm.querySelector('[aria-label="Fournisseur"]')?.focus()};card.append(b)}
    proposalBody.append(card);
   }
   proposalsLoaded=true;
   }catch{if(proposals.isConnected)proposalBody.replaceChildren(el('p','Propositions indisponibles. Fermez puis rouvrez cette section pour réessayer.'))}
   finally{proposalsLoading=false;}
  };
  for(const p of orders){
   const item=el('details');item.open=p.stage!=='closed';item.dataset.orderId=p.id;panel.append(item);
   item.append(el('summary',p.supplier+' · '+(p.display_reference||p.reference)+' · '+({closed:'Clôturé',receive:'À recevoir',payment:'À régler',overdue:'En retard'})[p.stage]),
    el('p',p.item+' · '+qty(p.received)+' / '+qty(p.quantity)+' '+units[p.unit]+' reçus · Montant commandé '+money(p.total)),
    el('p','Avances '+money(p.advanced)+' · Imputées '+money(p.applied)+' · À payer '+money(p.payable)+' · Échéance '+p.due));
   for(const a of d.advances||[])if(a.po===p.id)item.append(el('p',a.day+' · Avance '+money(a.amount)+' · '+a.proof));
   for(const lot of d.lots)if(lot.purchase_order===p.id){
    item.append(el('p',lot.day+' · '+lot.reference+' · '+qty(lot.quantity_milli)+' '+units[p.unit]+' · '+money(lot.cost_centimes)));
    if(lot.payable_centimes&&procurementWrite){
     const settle=el('button','Régler '+lot.reference);settle.type='button';item.append(settle);
     settle.onclick=()=>{const payment=Array.from(purchaseForms.querySelectorAll('form')).find(x=>x.elements.cash_account);
      if(payment){activate('orders');reveal(payment);const lotField=payment.elements.lot_id;lotField.value=lot.id;lotField.dispatchEvent(new Event('change'));payment.elements.amount.focus()}};
    }
   }
   if(procurementWrite&&p.remaining>0){
    if(p.total>p.charged+p.unapplied)item.append(form('Avance versée','advance',[['advance_day','Date de paiement','date',null,false,day()],['advance_amount','Montant versé (HTG)','text','decimal'],['advance_cash','Compte','select',{'101':'Caisse','102':'Banque HTG'}],['advance_proof','Justificatif','text']],v=>({po:p.id,day:v.advance_day,amount:scaled(v.advance_amount,2),cash:v.advance_cash,proof:v.advance_proof,executed:true})));
    item.append(form('Réception sur commande','receive',[['delivery_day','Date de réception','date',null,false,day()],['delivered','Quantité reçue ('+units[p.unit]+')','text','decimal',false,String(p.remaining/1000)],['delivery_bag_kg','Poids réel d’un sac (kg, facultatif)','text','decimal',true],['delivery_ref','Justificatif de réception','text'],['delivery_lot','Lot','text',null,true],['delivery_expiry','Péremption','date',null,true]],v=>({po:p.id,day:v.delivery_day,quantity:scaled(v.delivered,3),...(v.delivery_bag_kg?{grams_per_bag:scaled(v.delivery_bag_kg,3)}:{}),reference:v.delivery_ref,lot:v.delivery_lot,expiry:v.delivery_expiry||null,received:true}),p.unit));
   }
  }
  procurement.append(proposals);
 }
 const overview=el('section');overview.className='zp-stock-current';const indicators=el('div');indicators.className='erp-kpis';
 const low=x=>x.on_hand_milli-x.expired_milli<=x.threshold_milli;
 const stats=[['Articles suivis',d.items.length],['Au seuil de réapprovisionnement',d.items.filter(low).length],['Lots expirés avec stock',(d.lots||[]).filter(x=>x.available_milli>0&&x.expiry&&x.expiry<day()).length]];
 for(const [label,value] of stats){const card=el('article');card.append(el('p',label),el('strong',String(value)));indicators.append(card);}
 overview.append(el('h3','Situation du dépôt'),indicators);
 const supply=el('section');supply.className='v22-supply';
 renderFeedSummary(supply,d);
 const urgent=el('div');urgent.className='v22-box v22-list';urgent.append(el('h3','Seuils de réapprovisionnement'));
 const shortages=d.items.filter(low);
 if(!shortages.length)urgent.append(el('p','Aucun article au seuil dans les données reçues.'));
 for(const item of shortages.slice(0,5)){
  const row=el('div');row.className='v22-line';row.append(el('span',item.name),el('strong',qty(item.on_hand_milli-item.expired_milli)+' / '+qty(item.threshold_milli)+' '+units[item.unit]));urgent.append(row);
 }
 supply.append(urgent);overview.append(supply);
 if(scope==='procurement'&&financial){
  const recent=el('section');recent.className='v22-procurement';
  const rows=[...(d.lots||[])].sort((a,b)=>String(b.day).localeCompare(String(a.day))).slice(0,5);
  if(rows.length){
   recent.append(table('Derniers lots enregistrés',['Date','Référence','Quantité','Coût HTG'],rows.map(r=>[r.day,r.reference,Number.isSafeInteger(r.quantity_milli)?qty(r.quantity_milli)+' '+(units[r.unit]||r.unit):'—',Number.isSafeInteger(r.cost_centimes)?money(r.cost_centimes):'—'])));
   procurement.insertBefore(recent,purchaseForms);
  }
 }
 const filters=el('div');filters.className='zp-stock-filters';const search=el('input'),category=el('select'),alerts=el('select');
 search.type='search';search.placeholder='Nom de l’article';search.setAttribute('aria-label','Rechercher un article');
 for(const [v,t] of [['','Toutes les catégories'],...Object.entries(cats)]){const o=el('option',t);o.value=v;category.append(o);}
 for(const [v,t] of [['','Tous les articles'],['low','Au seuil de réapprovisionnement'],['expired','Avec stock expiré']]){const o=el('option',t);o.value=v;alerts.append(o);}
 for(const [label,input] of [['Recherche',search],['Catégorie',category],['État du stock',alerts]]){const l=el('label',label);l.append(input);filters.append(l);}
 const result=el('div'),count=el('p');count.setAttribute('role','status');
 const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const show=()=>{const rows=d.items.filter(x=>(!category.value||x.category===category.value)&&(!alerts.value||alerts.value==='low'&&low(x)||alerts.value==='expired'&&x.expired_milli>0)&&normalize(x.name).includes(normalize(search.value.trim())));
  result.replaceChildren(table('Inventaire des intrants',['Article','Disponible non expiré','Unité','Alerte','Stock physique','Expiré','Catégorie',...(financial?['Valeur HTG']:[])],rows.map(x=>[x.name,qty(x.on_hand_milli-x.expired_milli),units[x.unit],low(x)?'Stock faible':'OK',qty(x.on_hand_milli),qty(x.expired_milli),cats[x.category],...(financial?[money(x.value_centimes)]:[])])));
  count.textContent=rows.length+' article(s) affiché(s) sur '+d.items.length+'.';};
 search.addEventListener('input',show);category.addEventListener('change',show);alerts.addEventListener('change',show);overview.append(filters,count,result);show();if(scope==='procurement'){const inline=el('section');inline.append(overview);procurement.insertBefore(inline,purchaseForms.nextSibling);const recent=d.lots.slice(0,5);if(recent.length)inline.append(table('Derniers achats enregistrés',['Article','Quantité reçue','Montant','Reste dû'],recent.map(x=>[x.item_name,qty(x.quantity_milli)+' '+units[x.unit],money(x.cost_centimes),money(x.payable_centimes)])));if(stockWrite){const adjustments=el('details');adjustments.append(el('summary','Gestion du catalogue et mouvements du dépôt'),forms);inline.append(adjustments);}}else depot.append(overview);
 history.append(table('Achats et lots',['Article','Fournisseur','Date','Référence','Lot','Expiration','Quantité achetée','Solde physique','Poids par sac / équivalent',...(financial?['Marchandises','Transport','Autres frais','Montant achat','Valeur restante','Dette']:[])],d.lots.map(x=>[x.item_name,x.supplier_name,x.day,x.reference,x.lot||'—',x.expiry||'—',qty(x.quantity_milli)+' '+units[x.unit],qty(x.available_milli),['kg','g'].includes(x.unit)?bagBalance(x):'—',...(financial?[money(x.goods_centimes),money(x.transport_centimes),money(x.other_centimes),money(x.cost_centimes),money(x.value_centimes),money(x.payable_centimes)]:[])])));
 history.append(table('Historique des sorties',['Article','Date','Quantité','Mouvement','Justification',...(financial?['Coût']:[])],d.issues.map(x=>[x.item_name,x.day,qty(x.quantity_milli)+' '+units[x.unit],x.kind==='loss'?'Perte':'Consommation',x.reason,...(financial?[money(x.cost_centimes)]:[])])));
 if(financial&&scope!=='depot')history.append(table('Paiements fournisseurs',['Fournisseur','Article','Date','Montant','Référence'],d.payments.map(x=>[x.supplier_name,x.item_name,x.day,money(x.amount_centimes),x.reference])));
 if(['flock-valuation','flock-housing'].includes(next?.action)&&visible.includes('flock')){const target=root.querySelector('[data-audit-target="'+next.action+'"]');if(target&&!target.hidden){activate('flock');reveal(target);const editor=target.querySelector('form[data-action="flock-value"]');if(editor)reveal(editor);target.scrollIntoView?.({block:'start'});}}
 // Only suggest the next step. Do not create a payment or receipt until the user confirms.
 if(next?.action==='flock-order'){activate('flock');reveal(orderPanel);for(const name of ['fpo_advance','fpo_receive']){const field=orderPanel.querySelector('[name='+name+']');if(field&&[...field.options].some(x=>x.value===next.id)){field.value=next.id;field.dispatchEvent(new Event('change'));}}}
 if(next?.action==='order'){activate('orders');const order=[...procurement.querySelectorAll('[data-order-id]')].find(x=>x.dataset.orderId===next.id);if(order){reveal(order);order.open=true;order.scrollIntoView?.({block:'nearest'});}}
 if(next?.action==='purchase-item'&&procurementWrite&&visible.includes('orders')){
  activate('orders');const purchase=purchaseForms.querySelector('form[data-action="purchase"]'),field=purchase?.elements.item_id;
  if(purchase&&field){
   const hasDraft=!!purchaseDraft||purchase.querySelector('button[type=submit]')?.disabled;
   if(hasDraft){const warning=el('p','Un achat est déjà en cours. Terminez ou reprenez cette saisie avant de préparer un autre article.');warning.setAttribute('role','status');purchase.prepend(warning);}
   else if(d.items.some(x=>x.id===next.item)){field.value=next.item;field.dispatchEvent(new Event('change',{bubbles:true}));purchase.querySelector('input[aria-label="Fournisseur"]')?.focus();}
   reveal(purchase);purchase.scrollIntoView?.({block:'start'});
  }
 }
 if(next?.action==='payment'||next?.action==='flock-payment'){
  const isHen=next.action==='flock-payment',target=[...root.querySelectorAll('form[data-action]')].find(x=>x.dataset.action===next.action),field=target?.elements[isHen?'hen_purchase':'lot_id'];
  if(field&&[...field.options].some(x=>x.value===next.lot)){activate(isHen?'flock':'orders');reveal(target);field.value=next.lot;field.dispatchEvent(new Event('change'));if(!notice||isHen){target.closest('section,details')?.scrollIntoView?.({block:'start'});target.elements[isHen?'hen_payment':'amount'].focus();}}
 }
}
