const money=new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG',currencyDisplay:'code'}),number=new Intl.NumberFormat('fr-HT',{maximumFractionDigits:2});
const metricLabels={revenue_centimes:'Chiffre d’affaires comptabilisé',received_centimes:'Flux clients net (encaissements moins sorties)',customer_inflows_centimes:'Entrées de fonds clients',customer_outflows_centimes:'Sorties de fonds clients',accounted_expense_centimes:'Charges comptabilisées',cogs_centimes:'Coût des ventes comptabilisé',recorded_gross_centimes:'Résultat brut enregistré',recorded_result_centimes:'Résultat net enregistré',recorded_gross_margin_pct:'Marge brute enregistrée',recorded_net_margin_pct:'Marge nette enregistrée',production_days:'Jours de production enregistrés',eggs:'Œufs produits',rejected:'Œufs rejetés',laying_rate:'Taux de ponte pondéré',feed_grams:'Aliments consommés (kg)'};
const currentLabels={physical_eggs:'Stock physique (œufs)',reserved_eggs:'Œufs réservés',available_eggs:'Œufs disponibles',available_cartons:'Caisses complètes disponibles (30 œufs)',available_loose_eggs:'Œufs disponibles hors caisse complète (équivalent théorique)',valued_stock_eggs:'Quantité valorisée',recorded_stock_value_centimes:'Valeur du stock comptabilisée',outstanding_centimes:'Créances clients ouvertes'};
const legacyLabels={revenue_centimes:'Chiffre d’affaires',received_centimes:'Flux clients net (encaissements moins sorties)',customer_inflows_centimes:'Entrées de fonds clients',customer_outflows_centimes:'Sorties de fonds clients',expense_centimes:'Charges enregistrées',eggs_available:'Stock (œufs)',outstanding_centimes:'Créances clients',eggs:'Dernière production (œufs)',laying_rate:'Taux de ponte',feed_grams:'Aliments (kg)',profit_centimes:'Résultat net'};
const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
const format=(key,v)=>typeof v!=='number'||!Number.isFinite(v)?'Non disponible':key.endsWith('_centimes')?money.format(v/100):key.endsWith('_pct')||key==='laying_rate'?number.format(v)+' %':key==='feed_grams'?number.format(v/1000):number.format(v);
function list(labels,data){const dl=el('dl');for(const [key,label] of Object.entries(labels))dl.append(el('dt',label),el('dd',format(key,data?.[key])));return dl;}
function table(columns,rows){if(!Array.isArray(rows)||!rows.length)return el('p','Aucun enregistrement sur cette période.');const table=el('table'),head=table.createTHead().insertRow();for(const [,label] of columns){const th=el('th',label);th.scope='col';head.append(th);}const body=table.createTBody();for(const row of rows){const tr=body.insertRow();for(const [key] of columns)tr.insertCell().textContent=['period','classification','category'].includes(key)?String(row[key]??'—'):format(key,row[key]);}const wrap=el('div');wrap.style.overflowX='auto';wrap.append(table);return wrap;}
function isoDate(d){return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(d);}
function cards(items,data){const grid=el('div');grid.className='erp-kpis';for(const [key,label] of items){const card=el('article');card.append(el('p',label),el('strong',format(key,data?.[key])));grid.append(card)}return grid;}
function details(title,...children){const panel=el('details');panel.className='erp-report-detail';panel.append(el('summary',title),...children);return panel;}
export async function renderDashboard(container,endpoint='/api/admin/dashboard'){
 const url=new URL(endpoint,location.origin);if(url.origin!==location.origin)throw Error('invalid origin');
 const heading=el('h2','Tableau de bord administratif'),form=el('form'),from=el('input'),to=el('input'),group=el('select'),submit=el('button','Afficher'),status=el('p','Chargement…'),content=el('section');
 from.type=to.type='date';from.required=to.required=true;const now=new Date();to.value=isoDate(now);from.value=to.value.slice(0,7)+'-01';
 for(const [key,label] of [['day','Jour'],['week','Semaine (lundi)'],['month','Mois'],['quarter','Trimestre'],['year','Année']]){const option=el('option',label);option.value=key;group.append(option);}group.value='day';submit.type='submit';
 for(const [label,input] of [['Du',from],['Au',to],['Regroupement',group]]){const l=el('label',label);l.append(input);form.append(l);}form.append(submit);status.setAttribute('role','status');container.classList.add('dashboard-report');container.replaceChildren(heading,form,status,content);
 let controller;
 async function load(){if(from.value>to.value){status.textContent='La date de début doit précéder la date de fin.';return;}controller?.abort();controller=new AbortController();const signal=controller.signal;submit.disabled=true;status.textContent='Chargement…';content.replaceChildren();
  const report=new URL(url);report.searchParams.set('from',from.value);report.searchParams.set('to',to.value);report.searchParams.set('group',group.value);report.searchParams.delete('format');
  try{const response=await fetch(report,{credentials:'same-origin',cache:'no-store',signal});if(!response.ok)throw Error('unavailable');const data=await response.json();if(data.success!==true||data.currency!=='HTG'||!data.metrics)throw Error('invalid response');if(signal.aborted)return;
   if(data.scope!=='selected_period'){status.textContent='Filtres non pris en charge par cette version du serveur. Cumul historique uniquement.';content.append(list(legacyLabels,{...data.metrics,profit_centimes:data.profit_centimes}));return;}
   status.textContent=periodName(data.period.from,data.period.to)+' · Résultats provisoires, non certifiés.';
   content.append(el('h3','En bref · période choisie'),cards([['revenue_centimes','Ventes comptabilisées'],['customer_inflows_centimes','Encaissements clients'],['accounted_expense_centimes','Charges comptabilisées'],['recorded_result_centimes','Résultat enregistré']],data.metrics),el('h3','Situation actuelle — hors filtre de dates'),cards([['available_cartons','Caisses disponibles'],['outstanding_centimes','Créances ouvertes']],data.current),details('Tous les indicateurs de la période',list(metricLabels,data.metrics)),list({available_loose_eggs:currentLabels.available_loose_eggs},{available_loose_eggs:Number.isSafeInteger(data.current?.available_eggs)&&data.current.available_eggs>=0?data.current.available_eggs%30:null}),details('Détail du stock et des créances',list(Object.fromEntries(Object.entries(currentLabels).filter(([key])=>key!=='available_loose_eggs')),data.current)));
   content.append(el('p','Valorisation au coût moyen pondéré des mouvements validés. Les mouvements non valorisés ne sont pas compris dans la valeur comptabilisée.'));
   content.append(details('Contrôles comptables',list({pending_postings:'Écritures en attente',unvalued_movements:'Mouvements non valorisés',journal_difference_centimes:'Écart comptable'},data.controls)));
   content.append(details('Dépenses enregistrées par catégorie',table([['classification','Classification'],['category','Catégorie'],['expense_centimes','Montant HTG']],data.expense_breakdown)));
   content.append(details('Évolution de l’activité',table([['period','Période'],['revenue_centimes','CA'],['accounted_expense_centimes','Charges'],['recorded_result_centimes','Résultat'],['eggs','Œufs'],['laying_rate','Taux de ponte']],data.trends)));
   const csv=el('a','Exporter les séries CSV');const download=new URL(report);download.searchParams.set('format','csv');csv.href=download.pathname+download.search;content.append(csv);
   const {attachReport}=await import('./statements.mjs');
   if(!signal.aborted)attachReport(content,'dashboard',()=>dashboardModel(data));
  }catch{if(!signal.aborted)status.textContent='Données indisponibles, période invalide ou accès non autorisé.';}finally{if(!signal.aborted)submit.disabled=false;}
 }
 form.addEventListener('submit',e=>{e.preventDefault();load();});await load();
}

const monthName=new Intl.DateTimeFormat('fr-FR',{month:'long',timeZone:'UTC'});
function frenchDay(iso){
 const d=new Date(iso+'T12:00:00Z');
 return (d.getUTCDate()===1?'1er':d.getUTCDate())+' '+monthName.format(d)+' '+d.getUTCFullYear();
}
function periodName(from,to){
 if(from===to)return 'Le '+frenchDay(from);
 const a=frenchDay(from).split(' ');
 return 'Du '+(from.slice(0,7)===to.slice(0,7)?a[0]:from.slice(0,4)===to.slice(0,4)?a.slice(0,2).join(' '):a.join(' '))+' au '+frenchDay(to);
}
function dashboardModel(data){
 const {from,to}=data.period;
 const section=(name,labels,values)=>({
  headers:[name,'Valeur'],widths:[348,160],right:1,
  rows:Object.entries(labels).map(([k,label])=>[label,format(k,values?.[k])])
 });
 const current=data.current;
 if(!Object.values(data.metrics).some(Number.isFinite))throw Error('Indicateurs indisponibles');
 const select=keys=>Object.fromEntries(keys.map(k=>[k,metricLabels[k]]));
 const sections=[
  section('Situation financière',select(['accounted_expense_centimes','recorded_result_centimes','recorded_net_margin_pct']),data.metrics),
  section('Performance commerciale',select(['revenue_centimes','customer_inflows_centimes','customer_outflows_centimes','received_centimes','cogs_centimes','recorded_gross_centimes','recorded_gross_margin_pct']),data.metrics),
  section('Production',select(['production_days','eggs','rejected','laying_rate','feed_grams']),data.metrics),
  section('Stock et valorisation au coût moyen pondéré · situation actuelle',currentLabels,{...current,
   available_loose_eggs:Number.isSafeInteger(current?.available_eggs)&&current.available_eggs>=0?current.available_eggs%30:null}),
  section('Contrôles · mouvements non valorisés exclus de la valeur',{pending_postings:'Écritures en attente',unvalued_movements:'Mouvements non valorisés',journal_difference_centimes:'Écart comptable'},data.controls)
 ];
 if(data.expense_breakdown?.length)sections.push({headers:['Classification','Catégorie','Montant HTG'],widths:[174,184,150],right:2,
  rows:data.expense_breakdown.map(r=>[r.classification??'Non disponible',r.category??'Non disponible',format('expense_centimes',r.expense_centimes)])});
 if(data.trends?.length)sections.push({headers:['Évolution','CA','Charges','Résultat','Œufs','Ponte'],widths:[72,95,95,95,70,81],right:1,
  rows:data.trends.map(r=>[/^\d{4}-\d{2}-\d{2}$/.test(r.period)?r.period.split('-').reverse().join('/'):r.period,...['revenue_centimes','accounted_expense_centimes','recorded_result_centimes','eggs','laying_rate'].map(k=>format(k,r[k]))])});
 if(!data.expense_breakdown?.length)sections.push({headers:['Dépenses par catégorie','État'],widths:[348,160],right:1,rows:[['Ventilation',Array.isArray(data.expense_breakdown)?'Aucun enregistrement':'Non disponible']]});
 if(!data.trends?.length)sections.push({headers:['Évolution de la période','État'],widths:[348,160],right:1,rows:[['Séries',Array.isArray(data.trends)?'Aucun enregistrement':'Non disponible']]});
 for(const section of sections)for(const row of section.rows)for(let i=section.right;i<row.length;i++){
   row[i]=row[i].replace(/\s*(HTG|G)$/,'').replace(/\s+/g,' ');
  }
 return {title:'Rapport de direction',period:periodName(from,to),sections};
}
