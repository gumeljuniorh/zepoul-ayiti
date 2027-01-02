import {workspaces,v22Chart,v22Symbol} from './erp-workspaces.mjs';
// Browser module cache handles repeated visits; no business modules are loaded on Accueil.
const renderFarmInputs=(...args)=>import('./farm-inputs.mjs').then(m=>m.renderFarmInputs(...args));
const renderSettings=(...args)=>import('./settings-admin.mjs').then(m=>m.renderSettings(...args));
const renderPricing=(...args)=>import('./settings-admin.mjs').then(m=>m.renderPricing(...args));
const renderQuotes=(...args)=>import('./quotes-admin.mjs').then(m=>m.renderQuotes(...args));
const renderPriceCalculator=(...args)=>import('./quotes-admin.mjs').then(m=>m.renderPriceCalculator(...args));
const renderInvoiceLookup=(...args)=>import('./quotes-admin.mjs').then(m=>m.renderInvoiceLookup(...args));
const renderCashRegister=(...args)=>import('./quotes-admin.mjs').then(m=>m.renderCashRegister(...args));
const renderPersonalCashiers=(...args)=>import('./quotes-admin.mjs').then(m=>m.renderPersonalCashiers(...args));
const renderWebRequests=(...args)=>import('./quotes-admin.mjs').then(m=>m.renderWebRequests(...args));
const renderVerify=(...args)=>import('./verify-admin.mjs').then(m=>m.renderVerify(...args));
const renderClientVerification=(...args)=>import('./verify-admin.mjs').then(m=>m.renderClientVerification(...args));
const renderWorkspace=(...args)=>import('./operations-ui.mjs').then(m=>m.renderWorkspace(...args));
const mountStaff=(...args)=>import('./staff-admin.mjs').then(m=>m.mountStaff(...args));
const renderAccounting=(...args)=>import('./accounting-workspace.mjs').then(m=>m.renderAccounting(...args));
const mountMigrationReadiness=(...args)=>import('./accounting-workspace.mjs').then(m=>m.mountMigrationReadiness(...args));
const mountHandover=(...args)=>import('./handover-admin.mjs').then(m=>m.mountHandover(...args));
const renderDashboard=(...args)=>import('./dashboard.mjs').then(m=>m.renderDashboard(...args));
const renderStatement=(...args)=>import('./statements.mjs').then(m=>m.renderStatement(...args));
const renderCommercial=(...args)=>import('./commercial-admin.mjs').then(m=>m.renderCommercial(...args));
const renderOperational=(...args)=>import('./operational-admin.mjs').then(m=>m.renderOperational(...args));
const operationalKeys=['audit','inventory','production','orders','invoices','document-approvals'];
const roles={director:'Direction générale',accountant:'Comptabilité',sales:'Ventes',production:'Production',administrator:'Administration',auditor:'Audit'};
const groups=[['Pilotage',[['dashboard','Tableau de bord','finance.read'],['finance','Comptabilité','finance.read']]],['Commerce et opérations',[['customers','Clients','commercial.read'],['quotes','Devis','commercial.read'],['web-requests','Demandes du site','commercial.read'],['price-calculator','Simulation tarifaire','commercial.read'],['cash-lookup','Caisse · Encaissement par facture','payment.approve'],['cash-register','Caisse · Ouverture / Fermeture','finance.read'],['my-cashier','Ma caisse','payment.record'],['history','Historique commercial','commercial.read'],['handover','Retrait / Livraison','handover.write'],['orders','Commandes','commercial.read'],['invoices','Factures','commercial.read'],['production','Production','stock.read'],['inventory','Inventaire','stock.read']]],['Comptabilité',[['balance','Bilan comptable','finance.read'],['income','Compte de résultat','finance.read'],['trial','Balance générale','finance.read']]],['Administration',[['staff','Personnel','personnel.read'],['settings','Paramètres','settings.read'],['pricing','Tarif commercial','pricing.manage'],['document-approvals','Approbations documentaires','documents.read'],['issue-documents','Émission de documents','documents.write'],['verify','Zepoul Verify','documents.read'],['internal-controls','Contrôles internes','finance.read'],['audit','Journal d’audit','audit.read']]]];
groups.push(['Approvisionnement',[['farm-inputs','Achats et fournisseurs','farm.procurement'],['farm-depot','Dépôt · articles et lots','farm.depot'],['farm-flock','Poulaillers et lots de poules','stock.read']]]);
groups.push(['Gestion',Object.entries(workspaces).map(([key,[title,permission]])=>['manage-'+key,title,permission])]);
groups[0][1].push(['publications','Publications','director'],['investments','Investissements & Participations','investments.read']);
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());
const money=v=>Number.isSafeInteger(v)?(v/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' HTG':'Indisponible';
// Local stroke icons; no remote script or font dependency.
/* Lucide 0.468.0 — selected SVG primitives
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
*/
const iconPaths={"home":[["rect",{"width":"7","height":"9","x":"3","y":"3","rx":"1"}],["rect",{"width":"7","height":"5","x":"14","y":"3","rx":"1"}],["rect",{"width":"7","height":"9","x":"14","y":"12","rx":"1"}],["rect",{"width":"7","height":"5","x":"3","y":"16","rx":"1"}]],"chart":[["line",{"x1":"18","x2":"18","y1":"20","y2":"10"}],["line",{"x1":"12","x2":"12","y1":"20","y2":"4"}],["line",{"x1":"6","x2":"6","y1":"20","y2":"14"}]],"egg":[["path",{"d":"M12 22c6.23-.05 7.87-5.57 7.5-10-.36-4.34-3.95-9.96-7.5-10-3.55.04-7.14 5.66-7.5 10-.37 4.43 1.27 9.95 7.5 10z"}]],"box":[["path",{"d":"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"}],["path",{"d":"M12 22V12"}],["path",{"d":"m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"}],["path",{"d":"m7.5 4.27 9 5.15"}]],"cart":[["circle",{"cx":"8","cy":"21","r":"1"}],["circle",{"cx":"19","cy":"21","r":"1"}],["path",{"d":"M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"}]],"coins":[["circle",{"cx":"8","cy":"8","r":"6"}],["path",{"d":"M18.09 10.37A6 6 0 1 1 10.34 18"}],["path",{"d":"M7 6h1v4"}],["path",{"d":"m16.71 13.88.7.71-2.82 2.82"}]],"users":[["path",{"d":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"}],["circle",{"cx":"9","cy":"7","r":"4"}],["path",{"d":"M22 21v-2a4 4 0 0 0-3-3.87"}],["path",{"d":"M16 3.13a4 4 0 0 1 0 7.75"}]],"file":[["path",{"d":"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"}],["path",{"d":"M14 2v4a2 2 0 0 0 2 2h4"}],["path",{"d":"M10 9H8"}],["path",{"d":"M16 13H8"}],["path",{"d":"M16 17H8"}]],"settings":[["path",{"d":"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"}],["circle",{"cx":"12","cy":"12","r":"3"}]],"menu":[["line",{"x1":"4","x2":"20","y1":"12","y2":"12"}],["line",{"x1":"4","x2":"20","y1":"6","y2":"6"}],["line",{"x1":"4","x2":"20","y1":"18","y2":"18"}]],"bell":[["path",{"d":"M10.268 21a2 2 0 0 0 3.464 0"}],["path",{"d":"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"}]],"search":[["circle",{"cx":"11","cy":"11","r":"8"}],["path",{"d":"m21 21-4.3-4.3"}]],"moon":[["path",{"d":"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"}]],"sun":[["circle",{"cx":"12","cy":"12","r":"4"}],["path",{"d":"M12 2v2"}],["path",{"d":"M12 20v2"}],["path",{"d":"m4.93 4.93 1.41 1.41"}],["path",{"d":"m17.66 17.66 1.41 1.41"}],["path",{"d":"M2 12h2"}],["path",{"d":"M20 12h2"}],["path",{"d":"m6.34 17.66-1.41 1.41"}],["path",{"d":"m19.07 4.93-1.41 1.41"}]],"exit":[["path",{"d":"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"}],["polyline",{"points":"16 17 21 12 16 7"}],["line",{"x1":"21","x2":"9","y1":"12","y2":"12"}]]};
function glyph(name){
 if(!iconPaths[name])return v22Symbol(name);
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'20',height:'20',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
 for(const [tag,attrs] of iconPaths[name]||iconPaths.menu){
  const part=document.createElementNS(ns,tag);
  for(const [key,value] of Object.entries(attrs))part.setAttribute(key,value);
  svg.append(part);
 }
 return svg;
}
function action(title,run){
 const b=node('button',title);b.type='button';b.onclick=run;return b;
}
export const sections=[
 ['sales','Ventes',['orders','quotes','manage-orders','web-requests','customers','handover','cash-register','cash-lookup','my-cashier','manage-payments','invoices','history','price-calculator'],'cart'],
 ['production','Production',['production','farm-flock'],'egg'],
 ['stocks','Stocks et approvisionnements',['inventory','farm-inputs','farm-depot','manage-movements','manage-suppliers'],'box'],
 ['accounting','Comptabilité et trésorerie',['finance','manage-sales','manage-expenses','manage-ledger','trial','income','balance'],'coins'],
 ['investments','Investissements & Participations',['investments'],'coins'],
 ['publications','Publications',['publications'],'file'],
 ['administration','Administration',['staff','manage-policy','manage-individual-policy','issue-documents','document-approvals','manage-documents','verify'],'users'],
 ['audit','Audit et contrôle',['internal-controls','audit'],'chart'],
 ['settings','Paramètres',['settings','pricing'],'settings']
];
const legacySections={procurement:'stocks',delivery:'sales',cash:'sales',personnel:'administration',documents:'administration',reports:'audit'};
export const canonicalSection=key=>key?.startsWith('section-')&&Object.hasOwn(legacySections,key.slice(8))?'section-'+legacySections[key.slice(8)]:key;
const sectionKey=(id,keys,modules)=>{const allowed=keys.filter(k=>modules.has(k));return allowed.length===1?allowed[0]:'section-'+id};
export function workspaceEntry(id,modules,permissions){
 const group=sections.find(s=>s[0]===id);
 if(!group)return null;
 const preferred=id==='sales'?(permissions.has('commercial.write')?['quotes','orders','manage-orders']:['manage-orders','history','quotes']):id==='stocks'?(permissions.has('procurement.write')?['farm-inputs','farm-depot','inventory']:['inventory','farm-inputs','farm-depot']):id==='accounting'?['finance']:id==='administration'?['staff','verify']:id==='audit'?['internal-controls','audit']:group[2];
 return [...preferred,...group[2]].find(k=>group[2].includes(k)&&modules.has(k))||null;
}
function workspaceToolbar(group,key,modules,select,options={}){
 const [id,name,keys,icon]=group,bar=node('div'),heading=node('div'),control=node('label','Registre ou opération'),picker=node('select');
 bar.className='zp-unified-toolbar';heading.className='zp-unified-heading';heading.append(glyph(icon),node('span',name));control.className='zp-unified-picker';picker.setAttribute('aria-label','Registre ou opération · '+name);
 const entries=keys.filter(k=>modules.has(k));
 for(const k of entries){const opt=node('option',modules.get(k).textContent);opt.value=k;picker.append(opt);}
 if(id==='stocks'&&modules.has('farm-inputs')){const opt=node('option','Achats de poules');opt.value='farm-inputs:flock';picker.append(opt);}
 picker.value=key==='farm-inputs'&&options.tab==='flock'?'farm-inputs:flock':key;
 picker.onchange=()=>{if(picker.value==='farm-inputs:flock')select('farm-inputs',{tab:'flock'});else select(picker.value,{openQuoteEditor:picker.value==='quotes'});};
 if(entries.length>1||id==='stocks'&&modules.has('farm-inputs')){control.append(picker);bar.append(heading,control);}else bar.append(heading);
 // The customer directory is a frequently used commercial register, not a new permission.
 if(id==='sales'&&key!=='customers'&&modules.has('customers')){const clients=action('Clients',()=>select('customers'));clients.className='zp-unified-client-link';bar.append(clients);}
 // Direct links mirror the authorized picker. Keep its complete list on smaller screens.
 const rail=node('nav');rail.className='ux-links';rail.setAttribute('aria-label','Accès directs · '+name);
 const shortcuts={
  sales:[['manage-orders','Commandes'],['quotes','Devis'],['orders','Nouvelle commande'],['cash-register','Caisse'],['cash-lookup','Encaisser'],['handover','Dépôt']],
  stocks:[['inventory','Stocks'],['farm-inputs','Achats'],['farm-depot','Lots'],['manage-suppliers','Fournisseurs']],
  production:[['production','Supervision'],['farm-flock','Poulaillers']],
  accounting:[['finance','Synthèse'],['manage-expenses','Dépenses'],['manage-ledger','Journal'],['income','Résultat'],['balance','Bilan']],
  administration:[['staff','Personnel'],['manage-policy','Droits'],['manage-documents','Documents'],['verify','Vérification']],
  audit:[['internal-controls','Contrôles'],['audit','Journal']]
 };
 for(const [dest,label] of shortcuts[id]||[]){
  if(!modules.has(dest))continue;
  const link=node('a',label);link.href='#'+dest;
  if(key===dest)link.setAttribute('aria-current','page');
  link.onclick=e=>{e.preventDefault();select(dest)};rail.append(link);
 }
 if(rail.childElementCount>1)bar.insertBefore(rail,control.parentNode===bar?control:null);
 return bar;
}
function renderHome(root,modules,select){
 root.classList.add('zp-task-home');root.append(node('h2','Accueil'),node('p','Sélectionnez votre section de travail.'));
 const grid=node('div');grid.className='erp-kpis';
 for(const [id,title,keys,icon] of sections){if(!keys.some(k=>modules.has(k)))continue;const b=action(title,()=>select(sectionKey(id,keys,modules)));b.prepend(glyph(icon));grid.append(b);}
 root.append(grid);
}
function sectionTasks(root,modules,permissions,select,director,onDispose){
 const queue=node('div'),metrics=node('dl'),status=node('p');queue.className='daily-tasks';metrics.className='daily-values';status.setAttribute('role','status');
 root.append(node('h3','À traiter dans cette section'),queue);const detail=node('details');detail.className='erp-report-detail';detail.append(node('summary','Indicateurs de la section'),metrics);root.append(detail,status,action('Actualiser',refresh));
 let generation=0,controller=null,disposed=false,detailsLoaded=false;
 async function refresh(){
  if(disposed||!root.isConnected)return;
  controller?.abort();controller=new AbortController();const signal=controller.signal;
  const current=++generation,day=today(),items=[],values=[],warnings=[],jobs=[],includeDetails=detail.open;
  status.textContent='Actualisation…';
  function read(key,path,handle){
   if(!modules.has(key))return;
   jobs.push((async()=>{
    try{
     const r=await fetch('/api/admin/'+path,{cache:'no-store',credentials:'same-origin',signal});
     if(!r.ok)throw Error();
     const d=await r.json();if(d.success!==true)throw Error();handle(d);
    }catch{if(!signal.aborted)warnings.push(modules.get(key).textContent+' indisponible')}
   })());
  }
  const task=(rank,title,key,options={})=>{if(modules.has(key))items.push({rank,title,key,options})};
  read('quotes','quotes?offset=0',d=>{
   for(const q of d.rows){
    if(!(Date.parse(q.valid_until)>Date.now()))continue;
    const next={draft:'À émettre ou convertir',approved:'Décision du client',accepted:'Conversion en attente'}[q.status];
    if(next)task(3,next+' · '+q.customer_name+' · '+(q.display_reference||q.reference),'quotes',{id:q.id,reference:q.display_reference||q.reference});
   }
   if(d.nextOffset!=null)task(5,'Voir les autres devis','quotes');
  });
  read('manage-orders','operations?action=orders',d=>{
   for(const o of d.rows){
    if(o.hold_state==='expired'||o.hold_state==='warning'||o.overdue||o.review_return){
     const t=o.review_return?'Retour à traiter':o.overdue?'Commande payée sans remise complète':o.hold_state==='expired'?'Réservation expirée':'Expiration proche';
     task(o.hold_state==='warning'||o.review_return?0:1,t+' · '+o.customer_name+' · '+(o.display_reference||o.id),'manage-orders',{id:o.id});continue;
    }
    const next=({refund:'Remboursement en attente',collect:'Paiement à encaisser',pickup:'Retrait à préparer',delivery:'Livraison à préparer'})[o.next_action]|| (o.status==='confirmed'?'Contrôler le paiement':o.invoice_id?'Vérifier la réservation':'À facturer');
    task(2,next+' · '+o.eggs+' œufs · '+(o.display_reference||o.id),'manage-orders',{id:o.id});
   }
   if(d.rows.length===500)warnings.push('Commandes limitées aux 500 premiers dossiers');
  });
  read('manage-payments','operations?action=payments',d=>{
   for(const f of d.rows)task(1,'Solde à encaisser · '+money(f.balance)+' · '+f.id,'manage-payments',{id:f.id});
  });
  if(director&&includeDetails)read('dashboard','order-policies?summary=forecast',d=>{
   if(d.asOf!==day||d.estimateOnly!==true||!Number.isSafeInteger(d.daysRecorded)||d.daysRecorded<0||d.daysRecorded>7||!(d.averageSaleableEggs===null||Number.isSafeInteger(d.averageSaleableEggs)&&d.averageSaleableEggs>=0)||!(d.feedAutonomyDays===null||Number.isFinite(d.feedAutonomyDays)&&d.feedAutonomyDays>=0))throw Error('invalid forecast');
   values.push(['Prévision quotidienne · moyenne des 7 jours précédents',d.averageSaleableEggs===null?'Indisponible · '+d.daysRecorded+'/7 jours':d.averageSaleableEggs+' œufs']);
   values.push(['Autonomie estimée · consommation sur 7 jours, hors péremptions futures',d.feedAutonomyDays===null?'Indisponible':d.feedAutonomyDays.toFixed(1)+' jours']);
  });
  if(director&&includeDetails)read('dashboard','order-policies?summary=alerts',d=>{
   if(d.asOf!==day||d.readOnly!==true||!d.counts)throw Error('invalid alerts');
   const labels=[['lowStock','Articles au seuil de réapprovisionnement'],['expiredLots','Lots expirés en stock'],['lateDeliveries','Commandes fournisseur non reçues à échéance'],['supplierPayablesDue','Commandes à échéance avec solde fournisseur'],['missingProduction','Collecte de la veille manquante'],['feedExceptions','Exceptions alimentation de la veille']];
   if(labels.some(([k])=>!Number.isSafeInteger(d.counts[k])||d.counts[k]<0))throw Error('incomplete alerts');
   for(const [k,label] of labels){values.push([label,d.counts[k]]);if(d.counts[k]>0){const dest=['missingProduction','feedExceptions'].includes(k)?'production':'farm-inputs';if(modules.has(dest))task(k==='expiredLots'||k==='lowStock'?0:2,label+' · '+d.counts[k],dest);}}
  });
  if(director&&includeDetails)read('dashboard','order-policies?summary=cost',d=>{
   const row=d.records[0];if(!row)return;
   const fmt=x=>Number.isFinite(x)?(x/100).toFixed(2)+' HTG':'Données insuffisantes';
   values.push(['Aliments consommés · '+row.day,fmt(row.feed_cost)],['Coût enregistré par œuf · '+row.day,fmt(row.recorded_cost_per_egg_centimes)],['Coût enregistré par caisse · '+row.day,fmt(row.recorded_cost_per_carton_centimes)]);
   warnings.push('Coûts partiels sur dépenses et consommations enregistrées, hors ventilation des dépenses indirectes.');
  });
  if(director)read('issue-documents','order-cash?review=documents',d=>{
   let closed=0;
   for(const row of d.rows){
    if(row.anomaly)task(0,'Écriture à rapprocher · '+row.id,'manage-ledger');
    else if(row.missing)task(3,({invoice:'Facture',receipt:'Reçu',delivery_note:'Bon de remise'})[row.kind]+' à contrôler · '+row.customer_name+' · '+row.id+' · '+row.missing+' pièce(s) restante(s)','issue-documents',{source:{kind:row.kind,id:row.record_id}});
    else closed++;
   }
   values.push(['Dossiers soldés et pièces validées'+(d.more?' (sélection)':''),closed]);
   if(d.more)warnings.push('Contrôle limité à 100 dossiers, pièces manquantes prioritaires');
  });
  let week=null,stockFeed=null;
  read('production','production',d=>{
   const days=Array.from({length:7},(_,i)=>new Date(Date.parse(day)-(i+1)*86400000).toISOString().slice(0,10));
   const past=days.map(date=>d.records.find(r=>r.day===date));
   if(past.every(r=>r&&[r.feed_grams,r.saleable_eggs,r.eggs,r.active_hens].every(n=>Number.isSafeInteger(n)&&n>=0))){
    week=past;
    if(!director)values.push(['Prévision quotidienne · moyenne des 7 jours précédents',Math.round(past.reduce((n,r)=>n+r.saleable_eggs,0)/7)+' œufs']);
   }else if(!director) values.push(['Prévision indisponible','7 jours consécutifs de collecte requis']);
   const row=d.records.find(r=>r.day===day);
   if(row?.mortality||row?.stock_loss)task(1,'Pertes signalées · vérifier la production','production');
   if(!row||row.collection_count===0)task(1,'Vérifier la collecte du jour','production');
   if(row?.active_hens==null)task(1,'Confirmer le suivi alimentaire du jour','production');
   if(week&&row?.active_hens>0&&week.every(r=>r.active_hens>0)){
    const rate=row.eggs/row.active_hens;
    if(week.every(r=>r.eggs/r.active_hens>rate))task(2,'Taux de ponte inférieur aux 7 jours précédents','production');
   }
   values.push(['Œufs commercialisables du jour',row?.saleable_eggs??'Collecte non trouvée']);
  });
  read('inventory','inventory',d=>{
   const row=d.records[0];
   for(const [title,k] of [['Stock physique','eggs_on_hand'],['Réservés','reserved_eggs'],['Disponibles','available_eggs']])values.push([title,row?.[k]??'Indisponible']);
   if(row?.available_eggs===0)task(0,'Aucun œuf disponible · consulter le stock','inventory');
  });
  read('dashboard','dashboard?from='+day+'&to='+day+'&group=day',d=>{
   if(d.scope!=='selected_period'||d.period?.from!==day||d.period?.to!==day)throw Error();
   values.push(['Ventes du jour',money(d.metrics.revenue_centimes)],['Dépenses',money(d.metrics.accounted_expense_centimes)],['Résultat provisoire',money(d.metrics.recorded_result_centimes)]);
   if(d.controls?.pending_postings||d.controls?.journal_difference_centimes||d.controls?.unvalued_movements)task(0,'Écritures ou mouvements à contrôler','dashboard');
  });
  const farmKey=modules.has('farm-depot')?'farm-depot':'farm-inputs';
  read(farmKey,'farm-inputs',d=>{
   for(const p of d.orders||[])if(p.stage==='overdue')task(1,'Échéance dépassée · '+p.supplier+' · '+money(p.payable),'farm-inputs',{purchase:true});
   const usable=d.lots.filter(l=>l.available_milli>0&&(!l.expiry||l.expiry>=day));
   values.push(['Lots disponibles',usable.length]);
   const feed=(d.items||[]).filter(i=>i.category==='feed');
   if(d.items?.length<500&&feed.length&&feed.every(i=>['kg','g'].includes(i.unit)&&Number.isSafeInteger(i.on_hand_milli)&&Number.isSafeInteger(i.expired_milli)))
    stockFeed=feed.reduce((n,i)=>n+(i.on_hand_milli-i.expired_milli)/(i.unit==='kg'?1:1000),0);
   for(const item of d.items||[]){
    const free=item.on_hand_milli-item.expired_milli;
    if(free<=item.threshold_milli)task(free===0?0:2,'Réapprovisionnement · '+item.name+' · '+(free/1000)+' '+item.unit,farmKey,{item:item.id});
   }
   for(const lot of d.lots)if(lot.available_milli>0&&lot.expiry){
    const days=(Date.parse(lot.expiry)-Date.parse(day))/86400000;
    if(days<=7)task(days<0?0:2,(days<0?'Lot périmé':'Échéance '+lot.expiry)+' · '+lot.item_name+' · '+lot.lot,farmKey);
   }
   for(const lot of d.lots)if(lot.payable_centimes>0)task(4,'Dette fournisseur · '+lot.reference+' · '+money(lot.payable_centimes),'farm-inputs',{lot:lot.id});
  });
  await Promise.all(jobs);
  if(!director&&week&&stockFeed!==null){
   const used=week.reduce((n,r)=>n+r.feed_grams,0);
   if(used>0)values.push(['Autonomie estimée · consommation sur 7 jours, hors péremptions futures',(7*stockFeed/used).toFixed(1)+' jours']);
  }
  if(disposed||signal.aborted||!root.isConnected||current!==generation)return;
  detailsLoaded=includeDetails;
  queue.replaceChildren();metrics.replaceChildren();
  items.sort((a,b)=>a.rank-b.rank||a.title.localeCompare(b.title,'fr'));
  let limit=6;
  function show(){
   queue.replaceChildren();
   for(const item of items.slice(0,limit)){const row=node('div');row.className='erp-task-row';row.dataset.priority=String(item.rank);const dot=node('span');dot.className='erp-task-dot';dot.setAttribute('aria-hidden','true');row.append(dot,node('span',item.title),action('Traiter',()=>select(item.key,item.options)));queue.append(row);}
   if(items.length>limit)queue.append(action('Voir la suite ('+(items.length-limit)+')',()=>{limit+=12;show()}));
  }
  show();
  if(!items.length)queue.append(node('p',warnings.length?'Contrôle incomplet.':'Aucune tâche détectée dans les dossiers consultés.'));
  for(const [label,v] of values)metrics.append(node('dt',label),node('dd',String(v)));
  if(!values.length)metrics.append(node('dt','Aucun indicateur accessible.'));
  status.textContent=[...warnings,'Mise à jour à '+new Date().toLocaleTimeString('fr-FR',{timeZone:'America/Port-au-Prince',hourCycle:'h23'})+' · Haïti'].join(' · ');
 }
 const dispose=()=>{disposed=true;generation++;controller?.abort();clearInterval(timer);};
 const timer=setInterval(()=>{if(!root.isConnected)dispose();else if(!document.hidden)refresh()},120000);
 timer.unref?.();
 detail.addEventListener('toggle',()=>{if(detail.open&&!detailsLoaded&&!disposed&&director&&modules.has('dashboard'))refresh();});
 onDispose?.(dispose);
 return refresh();
}

// ZEPOUL AYITI Design System 2.0 — presentation preferences only.
function preference(key,value){
 try{
  if(value!==undefined)localStorage.setItem('za.ui.'+key,value);
  return localStorage.getItem('za.ui.'+key);
 }catch{return null}
}
function installDisplay(root,nav,modules,select,profile,toggle,start,permissions,director){
 const top=document.querySelector('.top');
 if(!top||!profile)return;
 top.querySelector('.za-tools')?.remove();
 const tools=node('div'),crumb=node('span'),env=node('span');
 tools.className='za-tools';crumb.className='za-crumb';env.className='za-env';
 const host=document.defaultView?.location.hostname;
 env.textContent=host==='erp-staging.zepoulayiti.com'?'Staging':host==='erp.zepoulayiti.com'?'Production':'Local';
 const search=action('Rechercher',()=>{dialog.showModal();input.focus()});
 search.prepend(glyph('search'));search.setAttribute('aria-label','Rechercher un module');
 const dialog=node('dialog'),input=node('input'),results=node('div');
 dialog.className='za-search';dialog.setAttribute('aria-label','Accès aux modules');
 input.type='search';input.placeholder='Rechercher un module…';input.setAttribute('aria-label','Rechercher un module');
 const normalize=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 function filter(){
  results.replaceChildren();
  for(const [,title,keys] of sections){
   for(const key of keys){
    const label=modules.get(key)?.textContent;
    if(!label||!normalize(title+' '+label+' '+(key.startsWith('cash-')?'caisse':'')).includes(normalize(input.value.trim())))continue;
    const item=action(label,()=>{dialog.close();select(key)});
    item.prepend(node('small',title));results.append(item);
   }
  }
  if(!results.childElementCount)results.append(node('p','Aucun module trouvé.'));
 }
 dialog.onkeydown=e=>{if(e.key==='Enter'&&e.target===input){e.preventDefault();results.querySelector('button')?.click()}if(e.key==='Escape'){e.preventDefault();dialog.close()}};
 input.oninput=filter;dialog.onclose=()=>{input.value='';filter()};
 dialog.append(input,action('Fermer',()=>dialog.close()),results);filter();root.append(dialog);
 const theme=action('',()=>apply(document.documentElement.dataset.zaTheme!=='dark',true));
 function apply(dark,save){
  document.documentElement.dataset.zaTheme=dark?'dark':'light';
  theme.replaceChildren(glyph(dark?'sun':'moon'));
  theme.title=dark?'Activer le mode clair':'Activer le mode sombre';
  theme.setAttribute('aria-label',theme.title);
  if(save)preference('theme',dark?'dark':'light');
 }
 apply(preference('theme')==='dark');
 tools.append(crumb,env,search,theme);top.insertBefore(tools,top.querySelector('.erp-notifications'));
 const account=node('div');account.className='za-account';
 const logout=action('Déconnexion',()=>top.querySelector('a[href="/cdn-cgi/access/logout"]')?.click());
 logout.prepend(glyph('exit'));logout.hidden=true;logout.title='Déconnexion';logout.setAttribute('aria-label','Déconnexion');
 const user=action('',()=>{logout.hidden=!logout.hidden;user.setAttribute('aria-expanded',String(!logout.hidden))});
 user.setAttribute('aria-label','Menu utilisateur · '+profile.textContent);user.title=profile.textContent;
 user.setAttribute('aria-expanded','false');user.append(glyph('circle-user-round'),node('span',profile.textContent),glyph('chevrons-up-down'));
 account.append(user,logout);
 const illustration=document.createElementNS('http://www.w3.org/2000/svg','svg');
 illustration.setAttribute('viewBox','0 0 224 108');illustration.setAttribute('aria-hidden','true');illustration.setAttribute('class','v22-rural');
 const appendShapes=(parent,shapes)=>{for(const [tag,attrs,children] of shapes){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
  appendShapes(el,children);parent.append(el);
 }};
 appendShapes(illustration,[["circle",{"cx":"154","cy":"32","r":"16","fill":"#F4C430"},[]],["path",{"d":"M0 41L11 36 31 40 52 32 75 32 97 21 110 22 129 36 142 35 164 45 208 22 224 21V108H0Z","fill":"#223f61"},[]],["path",{"d":"M0 59L23 49 38 51 67 45 96 48 115 39 132 43 146 41 171 49 196 37 224 34V108H0Z","fill":"#315271"},[]],["path",{"d":"M0 52Q52 55 87 70T224 66V108H0Z","fill":"#182f4b"},[]],["path",{"d":"M224 54Q168 55 133 64T0 96V108H224Z","fill":"#122941"},[]],["g",{"stroke":"#6687a5","stroke-width":"1","opacity":".72","stroke-linejoin":"round"},[["path",{"d":"M0 93Q90 65 224 57 M49 108Q95 78 224 60 M100 108Q130 82 224 64 M139 108Q158 84 224 68 M176 108Q201 88 224 75 M0 58L70 74 M0 65L50 80 M0 72L31 84 M0 79L18 88"},[]],["path",{"d":"M60 65V51L78 43 94 51V67M55 51L78 40 128 41 144 49 93 51 78 43 60 52ZM94 52L140 51V62L94 67ZM70 65V55H82V68","fill":"#152c46"},[]],["path",{"d":"M98 54L137 53M98 57L137 56M33 58V35L39 31 45 35V61M34 39H44 M36 40V59M45 36L59 46M43 44L61 56"},[]],["path",{"d":"M11 34L22 18 20 35 M4 34L22 18 7 23M20 18L33 19 41 25M21 19L30 25 31 32M2 27L21 18 16 13 9 10 M22 18Q18 34 24 57 M199 55Q194 36 199 25 M186 32L199 25 211 28 217 35 M195 36L199 25 207 20 214 21M200 26L191 21 185 21"},[]]]]]);nav.append(illustration,account);
 const notice=top.querySelector('.erp-notifications');
 if(notice){
  const center=node('dialog');center.className='v22-pop';center.setAttribute('aria-label','Centre de notifications');root.append(center);
  notice.replaceChildren(glyph('bell'));notice.hidden=false;notice.title='Centre de notifications';
  let stop;
  center.onclose=()=>{stop?.();center.replaceChildren()};
  notice.onclick=()=>{
   const body=node('section');
   center.replaceChildren(action('Fermer',()=>center.close()),node('h2','Notifications'),body);center.showModal();
   sectionTasks(body,modules,permissions,(key,opts)=>{center.close();select(key,opts)},director,dispose=>{stop=dispose}).catch(()=>{body.textContent='Notifications indisponibles.'});
  };
 }
 root.ownerDocument.addEventListener('keydown',function shortcut(e){
  if(!root.isConnected||!tools.isConnected){root.ownerDocument.removeEventListener('keydown',shortcut);return}
  if((e.metaKey||e.ctrlKey)&&e.key?.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();search.click()}
  if(e.key==='Escape'){logout.hidden=true;user.setAttribute('aria-expanded','false')}
 });
 start.title=start.textContent;start.setAttribute('aria-label',start.title);
 const desktop=document.defaultView?.matchMedia?.('(min-width:761px)');
 function restore(){
  const fold=!!desktop?.matches&&preference('rail')==='closed';
  root.classList.toggle('erp-sidebar-collapsed',fold);
  toggle.setAttribute('aria-expanded',String(!fold));toggle.setAttribute('aria-label',fold?'Développer le menu':'Réduire le menu');
 }
 restore();desktop?.addEventListener?.('change',()=>{if(nav.isConnected)restore()});
 toggle.addEventListener('click',()=>preference('rail',root.classList.contains('erp-sidebar-collapsed')?'closed':'open'));
 return (key,parent)=>{
  crumb.textContent=parent?[...new Set([parent[1],modules.get(key)?.textContent])].join(' / '):start.title;
  crumb.title=crumb.textContent;
 };
}
export async function mountERP(root,{getWriteHeaders}={}){
 root.textContent='Vérification de votre accès…';let session;
 try{const response=await fetch('/api/admin/me',{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error();session=await response.json();if(getWriteHeaders?.actor&&getWriteHeaders.actor!==session.staff?.id+"|"+session.staff?.role)throw Error();if(session.success!==true||!Array.isArray(session.permissions)||!Object.hasOwn(roles,session.staff?.role))throw Error()}catch{root.textContent='Accès indisponible ou non autorisé.';return}
 const directToken=document.defaultView?.location.hash.match(/^#verify=([a-f0-9]{64})$/)?.[1];
 if(directToken){if(!session.permissions.includes('documents.read')){root.textContent='Document indisponible.';return}await renderClientVerification(root,{getWriteHeaders,token:directToken});return}
 const permissions=new Set(session.permissions),identity=document.createElement('p'),nav=document.createElement('nav'),panel=document.createElement('section'),buttons=[];nav.className='erp-sidebar';panel.className='erp-main-panel';identity.className='erp-session-identity';
 if(session.investmentUI===false||document.documentElement.dataset.investments==='off')permissions.delete('investments.read');
 const roleLabel=session.staff.deputy===true?'Directeur adjoint · '+roles[session.staff.role]:roles[session.staff.role];
 const profile=document.querySelector('.top .erp-profile');if(profile)profile.textContent=session.staff.display_name?session.staff.display_name+' · '+roleLabel:roleLabel;
 const notifications=document.querySelector('.top .erp-notifications');if(notifications){notifications.hidden=true;notifications.onclick=null;}
 identity.textContent=roleLabel+(typeof getWriteHeaders!=='function'?' · Consultation sécurisée':'');nav.setAttribute('aria-label','Modules ERP');panel.setAttribute('aria-label','Module sélectionné');
 let disposeSection=null;
 async function select(key,options={}){
 key=canonicalSection(key);
 if(key==='farm-inputs'&&(options.tab==='depot'||(!modules.has(key)&&modules.has('farm-depot')))&&modules.has('farm-depot'))key='farm-depot';
 const selectedSection=sections.find(([id])=>key==='section-'+id);
 if(selectedSection){const entry=workspaceEntry(selectedSection[0],modules,permissions);if(!entry)return;key=entry;options={...options,workspaceLanding:true};}
 if(key!=='home'&&!modules.has(key))return;
 disposeSection?.();disposeSection=null;
 const parentSection=sections.find(([, ,keys])=>keys.includes(key));
 display?.(key,parentSection);
 for(const item of nav.querySelectorAll('button[data-shortcut]'))item.setAttribute('aria-current',item.dataset.shortcut===key?'page':'false');
 const activeKey=key==='dashboard'?'home':parentSection?sectionKey(parentSection[0],parentSection[2],modules):key;
 const win=document.defaultView;
 if(key==='manage-orders'&&getWriteHeaders?.recovery)getWriteHeaders.recovery.write('folder',options.id||null).catch(getWriteHeaders.recovery.draftFailure);
 if(win?.location.protocol==='https:'||win?.location.protocol==='http:')win.history.replaceState(null,'','#'+key);
 for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.report===activeKey));for(const b of mobileButtons)b.setAttribute('aria-pressed',String(b.dataset.mobileReport===activeKey));root.classList.remove('erp-mobile-open');root.querySelector('.erp-mobile-nav button[aria-expanded]')?.setAttribute('aria-expanded','false');const target=document.createElement('div');target.className='zp-unified-content';target.dataset.view=key;panel.dataset.section=parentSection?.[0]||'home';panel.replaceChildren();
 if(parentSection)panel.append(workspaceToolbar(parentSection,key,modules,select,options));
 panel.append(target);
 try{if(key==='publications')await (await import('./publications-ui.mjs')).mountPublications(target,getWriteHeaders);else if(key==='investments')await (await import('./investments-ui.mjs')).mountInvestments(target,{getWriteHeaders,select,modules,tab:options.tab,cycleId:options.cycleId});else if(key==='home'){if(modules.has('dashboard'))await renderDashboard(target,'/api/admin/dashboard',{select,modules,charts:v22Chart,direction:session.directionControl===true,canReadProduction:permissions.has('stock.read'),permissions});else renderHome(target,modules,select);}else if(key==='dashboard'){await renderDashboard(target,'/api/admin/dashboard',{select,modules,charts:v22Chart,direction:session.directionControl===true,canReadProduction:permissions.has('stock.read'),permissions});}else if(['farm-inputs','farm-depot','farm-flock'].includes(key))await renderFarmInputs(target,{permissions,getWriteHeaders,scope:key==='farm-depot'?'depot':key==='farm-flock'?'production':'procurement',tab:options.tab||(key==='farm-depot'?'depot':key==='farm-flock'?'flock':'orders'),next:typeof options.purchaseItem==='string'?{action:'purchase-item',item:options.purchaseItem}:options.supplierPayment&&['payment','flock-payment'].includes(options.supplierPayment.action)&&typeof options.supplierPayment.lot==='string'?options.supplierPayment:options.lot?{action:'payment',lot:options.lot}:options.auditFocus?{action:options.auditFocus}:null});else if(key.startsWith('manage-'))await renderWorkspace(target,key.slice(7),permissions,getWriteHeaders,'',{q:'',state:'all',offset:0,focus:options.id,notice:options.notice,openFolder:(id,notice)=>select('manage-orders',{id,notice}),onReturnToOrders:()=>select('manage-orders'),onHandover:order=>select('handover',{order}),onDocument:session.staff.role==='director'?source=>select('issue-documents',{source,back:options.id}):null,invoiceAuthHeaders:session.staff.role==='director'&&permissions.has('documents.write')?getWriteHeaders:undefined});else if(key==='quotes')await renderQuotes(target,{startOpen:(options.openQuoteEditor||options.workspaceLanding||options.open==='Nouveau devis')&&permissions.has('commercial.write')&&typeof getWriteHeaders==='function',onConverted:(id,notice)=>select('manage-orders',{id,notice}),initialReference:options.reference,initialCaisses:options.caisses,getWriteHeaders,canWrite:permissions.has('commercial.write'),isDirector:session.staff.role==='director',canConvert:permissions.has('commercial.convert')});else if(key==='web-requests')await renderWebRequests(target);else if(key==='cash-register'){const general=node('div'),individual=node('details'),content=node('div');individual.append(node('summary','Caisses individuelles · suivi et validation'),content);target.append(general,individual);await renderCashRegister(general,{auditTransit:options.auditTransit===true,getWriteHeaders:permissions.has('finance.write')?getWriteHeaders:undefined});let opened=false;individual.ontoggle=()=>{if(individual.open&&!opened){opened=true;renderPersonalCashiers(content,{getWriteHeaders,onOrder:id=>select('manage-orders',{id}),onCentralChanged:()=>renderCashRegister(general,{getWriteHeaders:permissions.has('finance.write')?getWriteHeaders:undefined})});}};}else if(key==='my-cashier')await renderPersonalCashiers(target,{getWriteHeaders});else if(key==='cash-lookup')await renderInvoiceLookup(target,{openFolder:id=>select('manage-orders',{id})});else if(key==='price-calculator')await renderPriceCalculator(target,{onQuote:permissions.has('commercial.write')?caisses=>select('quotes',{caisses,open:'Nouveau devis'}):undefined,onDirectOrder:permissions.has('commercial.write')?caisses=>select('orders',{caisses}):undefined});else if(key==='verify'||key==='issue-documents')await renderVerify(target,{initialSource:options.source,getWriteHeaders,canWrite:permissions.has('documents.write'),isDirector:session.staff.role==='director',mode:key==='issue-documents'?'issue':'verify',initialToken:document.defaultView?.location.hash.match(/^#verify=([a-f0-9]{64})$/)?.[1]||''});else if(key==='settings')await renderSettings(target,{getWriteHeaders:permissions.has('settings.write')?getWriteHeaders:undefined,isDirector:session.staff.role==='director',canManagePricing:permissions.has('pricing.manage')});else if(key==='pricing')await renderPricing(target,{getWriteHeaders});else if(key==='staff')await mountStaff(target,{getWriteHeaders:permissions.has('personnel.write')?getWriteHeaders:undefined,staffId:session.staff.id,isDirector:session.staff.role==='director'});else if(key==='internal-controls'){target.append(node('h2','Contrôles internes'));const checks=node('div');target.append(checks);await mountMigrationReadiness(checks,{isDirector:session.staff.role==='director',getWriteHeaders:permissions.has('finance.write')?getWriteHeaders:undefined,permissions,select,canOpen:k=>modules.has(k)});}else if(key==='finance')await renderAccounting(target,{initialTab:options.auditTab,auditFocus:options.auditFocus,auditControl:options.auditControl,canOpen:k=>modules.has(k),isDirector:session.staff.role==='director',staffId:session.staff.id,permissions,select,getWriteHeaders:permissions.has('finance.write')?getWriteHeaders:undefined});else if(key==='handover')await mountHandover(target,{getWriteHeaders,depot:true,director:session.staff.role==='director',order:options.order,onDone:options.order?()=>select('manage-orders',{id:options.order.id,notice:'Remise enregistrée'}):null});else if(key==='customers'||key==='history')await renderCommercial(target,key,{getWriteHeaders:permissions.has('commercial.write')?getWriteHeaders:undefined,canArchive:session.staff.role==='director',canReadInvoice:permissions.has('invoice.read'),onOrder:modules.has('manage-orders')?id=>select('manage-orders',{id}):undefined});else if(operationalKeys.includes(key))await renderOperational(target,key,{forecast:session.staff.role==='director'&&modules.has('dashboard'),isDirector:session.staff.role==='director',onOrderCreated:modules.has('manage-orders')?id=>select('manage-orders',{id,notice:'Brouillon de commande enregistré.'}):undefined,canReadInvoice:permissions.has('invoice.read'),invoiceAuthHeaders:session.staff.role==='director'&&permissions.has('documents.write')?getWriteHeaders:undefined,getWriteHeaders:(permissions.has('commercial.write')&&key==='orders')||(permissions.has('production.write')&&key==='production')?getWriteHeaders:undefined});else await renderStatement(target,key)
 if(!target.isConnected)return;
 if(parentSection&&!['finance','manage-orders','quotes','orders','staff','investments','inventory','farm-inputs','farm-depot','farm-flock'].includes(key))createIndex(target);
 if(session.directionControl===true&&modules.has('dashboard')&&['home','dashboard'].includes(key)){
  const entry=node('div');entry.className='za-invest';target.after(entry);
  import('./direction-control.mjs').then(m=>m.mountDirection(entry,select)).catch(()=>entry.textContent='Contrôles indisponibles.');
 }else if(modules.has('investments')&&['home','dashboard','finance','manage-orders','manage-documents'].includes(key)){
  const entry=node('div');entry.className='za-invest';target.after(entry);
  if(['home','dashboard'].includes(key))import('./investments-ui.mjs').then(m=>m.reminderCenter(entry,select)).catch(()=>entry.textContent='Rappels indisponibles.');
  else entry.append(action(key==='finance'?'Patrimoine':key==='manage-orders'?'Vente du cheptel en fin de cycle':'Documents des investisseurs',()=>select('investments',{tab:key==='finance'?'plan':key==='manage-orders'?'sell':'docs'})));
 }
 
 // Only contextual links; each operational workspace has one owning section.
 if(key==='production'){
  const tabs=node('nav');tabs.className='zp-stock-nav';tabs.setAttribute('aria-label','Production · accès associés');
  
  if(modules.has('farm-inputs')&&permissions.has('finance.write'))tabs.append(action('Achats de poules',()=>select('farm-inputs',{tab:'flock'})));
  if(tabs.childElementCount)(panel.querySelector('.zp-unified-toolbar')||panel).append(tabs);
 }
 if(key==='orders'&&Number.isSafeInteger(options.caisses)&&options.caisses>0){const field=target.querySelector('input[name=caisses]');if(field){field.value=String(options.caisses);field.dispatchEvent(new Event('input'));}}
 if(options.returnToControls&&modules.has('internal-controls'))target.prepend(action('Retour aux contrôles · Actualiser',()=>select('internal-controls')));
 if(options.back)target.prepend(action('Retour au dossier',()=>select('manage-orders',{id:options.back})));
 if(options.id&&key.startsWith('manage-')){
  const cards=[...target.querySelectorAll('[data-record-id]')],match=cards.find(c=>c.dataset.recordId===options.id);
  if(match){for(const card of cards)card.hidden=card!==match;target.prepend(action('Tous les dossiers',()=>select(key)))}
  else target.prepend(node('p','Ce dossier a changé. Consultez la liste actualisée.'));
 }
 const revealEntry=field=>{for(let p=field;p&&p!==target;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;};
 if(options.open){
  const b=[...target.querySelectorAll('button')].find(el=>el.textContent===options.open);
  if(key==='manage-expenses')b?.click();
  else if(key==='farm-inputs'){const form=target.querySelector('form[data-action=purchase]');if(form)revealEntry(form);}
  else [...target.querySelectorAll('h3')].find(el=>el.textContent===options.open)?.scrollIntoView?.();
 }
 if(options.purchase&&key==='farm-inputs'){const form=target.querySelector('form[data-action=purchase]');if(form)revealEntry(form);}
 if(options.item&&['farm-inputs','farm-depot'].includes(key)){
  const input=target.querySelector('select[name=item_id]');
  if(input){revealEntry(input);input.value=options.item;input.dispatchEvent(new Event('change'));input.focus()}
 }
 if(parentSection&&options.workspaceLanding&&['sales','production','stocks','accounting','audit','administration'].includes(parentSection[0])){
  const queue=node('details');queue.className='zp-unified-queue erp-report-detail';queue.append(node('summary','Dossiers et contrôles à traiter'));const body=node('div');queue.append(body);panel.append(queue);
  const scoped=new Map(parentSection[2].filter(k=>modules.has(k)).map(k=>[k,modules.get(k)]));
  if(parentSection[0]==='audit'&&modules.has('dashboard'))scoped.set('dashboard',modules.get('dashboard'));
  let loaded=false;
  queue.addEventListener('toggle',()=>{if(queue.open&&!loaded&&queue.isConnected){loaded=true;sectionTasks(body,scoped,permissions,select,session.staff.role==='director',dispose=>{disposeSection=dispose;}).catch(()=>{if(body.isConnected)body.textContent='Contrôles indisponibles.';});}});
 }
 if(options.lot){
  const lot=[...target.querySelectorAll('select[name=lot_id]')].find(s=>s.closest('form')?.querySelector('[name=cash_account]')&&[...s.options].some(o=>o.value===options.lot));
  if(lot){revealEntry(lot);lot.value=options.lot;lot.dispatchEvent(new Event("change"));lot.focus()}
 }
 }catch{if(target.isConnected)target.textContent='Module indisponible.'}}
 const modules=new Map(),mobileButtons=[];
 for(const [,items] of groups)for(const [key,title,permission] of items){
  const allowed=permission==='director'?session.staff.role==='director':permission==='farm.procurement'?(permissions.has('finance.read')||permissions.has('procurement.read')):permission==='farm.depot'?(permissions.has('stock.read')||permissions.has('finance.read')||permissions.has('procurement.read')):permissions.has(permission);
  if(key==='publications'&&document.defaultView?.location.hostname!=='erp-staging.zepoulayiti.com')continue;
  if(!allowed||key==='pricing'&&session.staff.role==='director'||key==='my-cashier'&&session.staff.role==='director')continue;
  const labels={'inventory':'État des stocks','orders':'Commande directe','manage-orders':'Suivi des commandes','invoices':'Registre des factures','history':'Historique des ventes','cash-register':'Ouverture, clôture et dépôts','cash-lookup':'Encaisser une facture','manage-payments':'Créances à encaisser','manage-movements':'Mouvements et pertes d’œufs','farm-inputs':'Achats et fournisseurs','manage-suppliers':'Registre fournisseurs','manage-sales':'Ventes comptabilisées','manage-expenses':'Dépenses réglées','manage-ledger':'Journal comptable','issue-documents':'Émettre une pièce autorisée','document-approvals':'Historique des approbations','manage-documents':'Contrôles documentaires','verify':'Vérifier un original','audit':'Journal des actions','internal-controls':'Contrôles et anomalies'};const b=action(labels[key]||title,()=>select(key));b.dataset.report=key;modules.set(key,b);buttons.push(b);
 }
 root.replaceChildren(identity,nav,panel);
 styleRegisters(panel);
 if(!buttons.length){panel.textContent='Aucun module disponible pour votre fonction.';return}
 const brand=node('div');brand.className='erp-brand';const logo=node('img');logo.src='/logo-mark.jpg';logo.alt='';logo.width=56;logo.height=56;brand.append(logo,node('strong','ZEPOUL AYITI'),node('small','GL ZEPOUL PEYI'));nav.append(brand);
 const toggle=action('Réduire le menu',()=>{const collapsed=root.classList.toggle('erp-sidebar-collapsed');toggle.setAttribute('aria-expanded',String(!collapsed));toggle.setAttribute('aria-label',collapsed?'Développer le menu':'Réduire le menu');});toggle.className='erp-collapse';toggle.replaceChildren(glyph('menu'));toggle.setAttribute('aria-label','Réduire le menu');toggle.setAttribute('aria-expanded','true');nav.append(toggle);
 const category=label=>{const title=node('small',label);title.className='ux-category';nav.append(title)};
 category('Pilotage');
 const start=action(modules.has('dashboard')?'Tableau de bord':'Accueil',()=>select('home'));start.dataset.report='home';start.prepend(glyph('home'));buttons.push(start);nav.append(start);
 const domains=[['Exploitation',['production','stocks']],['Commerce',['sales']],['Finances',['accounting','investments']],['Organisation',['administration','publications','audit','settings']]];
 const shortcuts=[['cash-register','Caisse','wallet'],['handover','Dépôt','package-check'],['manage-orders','Commandes','list-ordered'],['staff','Personnel','contact']];
 for(const [label,ids] of domains){
  let first=true;
  for(const id of ids){
   const [,name,keys,icon]=sections.find(s=>s[0]===id);
   if(!keys.some(k=>modules.has(k)))continue;
   if(first){category(label);first=false}
   const key=sectionKey(id,keys,modules),button=action(({stocks:'Stocks et achats',accounting:'Comptabilité',investments:'Investissements'})[id]||name,()=>select(key,{workspaceLanding:true}));
   button.title=name;button.setAttribute('aria-label',name);button.dataset.report=key;button.prepend(glyph(id==='investments'?'trending-up':icon));buttons.push(button);nav.append(button);
   for(const [k,t,sym] of shortcuts){
    if(!keys.includes(k)||!modules.has(k)||k===key)continue;
    const entry=action(t,()=>select(k));entry.title=t;entry.setAttribute('aria-label',t);entry.dataset.shortcut=k;entry.prepend(glyph(sym));nav.append(entry);
   }
  }
 }
 const display=installDisplay(root,nav,modules,select,profile,toggle,start,permissions,session.staff.role==='director');
 const mobile=node('nav');mobile.className='erp-mobile-nav';mobile.setAttribute('aria-label','Sections mobiles');
 for(const [id,label,icon] of [['home','Accueil','home'],['production','Production','egg'],['stocks','Stocks','box'],['sales','Ventes','cart']]){const entry=sections.find(s=>s[0]===id);if(id!=='home'&&!entry?.[2].some(k=>modules.has(k)))continue;const key=id==='home'?'home':sectionKey(id,entry[2],modules);const btn=action(label,()=>select(key,{workspaceLanding:true}));btn.dataset.mobileReport=key;btn.prepend(glyph(icon));mobile.append(btn);mobileButtons.push(btn);}
 const more=action('Plus',()=>{const open=root.classList.toggle('erp-mobile-open');more.setAttribute('aria-expanded',String(open));});more.prepend(glyph('menu'));more.setAttribute('aria-expanded','false');mobile.append(more);root.append(mobile);
 const linked=canonicalSection(document.defaultView?.location.hash.slice(1));
 const id=linked==='manage-orders'&&modules.has(linked)?await getWriteHeaders?.recovery?.read('folder').catch(getWriteHeaders.recovery.draftFailure):null;
 await select(linked==='farm-inputs'&&modules.has('farm-depot')&&!modules.has('farm-inputs')?'farm-depot':modules.has(linked)||sections.some(([id,,keys])=>linked==='section-'+id&&keys.some(k=>modules.has(k)))?linked:'home',id?{id}:{});
}

// Classify explicit status labels only. Never infer payment or handover from quantities.
// Local navigation remains outside forms and follows asynchronous section changes.
function createIndex(target){
 const Observer=document.defaultView?.MutationObserver;
 if(!Observer||target.dataset.view==='production'||!document.defaultView?.requestAnimationFrame)return;
 const index=node('nav');index.className='ux-index';index.setAttribute('aria-label','Dans cette page');
 target.before(index);
 let previous=[];
 function sync(){
  const topics=[...target.querySelectorAll('h3,details>summary')].filter(h=>!h.closest('dialog,[hidden],form,table')&&!h.parentElement.closest('details:not([open]) details')&&h.getClientRects().length&&h.textContent.trim().length<64).slice(0,7);
  if(topics.length===previous.length&&topics.every((h,i)=>h===previous[i]&&h.textContent===index.children[i]?.dataset.title))return;
  previous=topics;index.replaceChildren();
  if(topics.length<2)return;
  for(const heading of topics){
   const link=node('a',String(index.childElementCount+1).padStart(2,'0')+'  ·  '+heading.textContent);link.dataset.title=heading.textContent;link.href='#'+target.dataset.view;
   link.onclick=e=>{e.preventDefault();if(heading.tagName==='SUMMARY')heading.parentNode.open=true;
    heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'})};
   index.append(link);
  }
 }
 let scheduled=false;
 const observer=new Observer(()=>{if(!scheduled&&target.isConnected){scheduled=true;document.defaultView.requestAnimationFrame?.(()=>{scheduled=false;sync()})}});
 observer.observe(target,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden']});sync();
}
function styleRegisters(panel){
 const states=new Map([
  ['validé','done'],['validée','done'],['terminé','done'],['terminée','done'],['payé','done'],['payée','done'],
  ['en attente','wait'],['en cours','wait'],['annulé','error'],['annulée','error'],['erreur','error'],['anomalie','error'],['brouillon','neutral']
 ]);
 const paint=table=>{
  const heads=table.rows?.[0];if(!heads)return;
  const columns=Array.from(heads.cells,c=>c.textContent.trim().toLowerCase());
  for(const [index,title] of columns.entries()){
   const amount=/\bhtg\b|^(montant|prix|solde|total|débit|crédit|coût)( |$)/.test(title);
   if(!amount&&!/^(statut|état)( |$)/.test(title))continue;
   for(const row of table.rows){
    const cell=row.cells[index];if(!cell||cell.colSpan!==1)continue;
    if(amount)cell.classList.add('za-money');
    else if(row!==heads){
     const state=states.get(cell.textContent.trim().toLowerCase());
     if(state)cell.dataset.zaState=state;else delete cell.dataset.zaState;
    }
   }
  }
 };
 const Observer=document.defaultView?.MutationObserver;if(!Observer)return;
 new Observer(records=>{
  const tables=new Set();
  for(const record of records){
   const parent=record.target.closest?.('table');if(parent)tables.add(parent);
   for(const child of record.addedNodes){
    if(child.tagName==='TABLE')tables.add(child);
    child.querySelectorAll?.('table').forEach(t=>tables.add(t));
   }
  }
  tables.forEach(paint);
 }).observe(panel,{childList:true,subtree:true});
}
