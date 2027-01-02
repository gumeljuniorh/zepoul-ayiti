import {v22Node,v22Chart,v22List} from './erp-workspaces.mjs';
import {mountBankAccounts,mountBankReconciliation} from './bank-reconciliation.mjs';
import {renderFinance} from './finance-admin.mjs';
import {renderWorkspace} from './operations-ui.mjs';
import {attachReport,amount,businessStatus,actorLabel,localEvent,eventNames} from './statements.mjs';
const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG',currencyDisplay:'code'}).format(n/100):'Non disponible';
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());
const dayShift=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
const selectBox=options=>{const s=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;s.append(o)}return s};
const label=(t,n)=>{const l=el('label',t);l.append(n);return l};
const btn=(t,fn)=>{const b=el('button',t);b.type='button';b.onclick=fn;return b};
const formatKind=k=>({asset:'Actif',liability:'Passif',equity:'Capitaux propres',revenue:'Produit',expense:'Dépense'})[k]||k;
const originLabel=key=>({invoice:'Ventes',payment:'Caisse','order-cash':'Ventes — Caisse',stock:'Stock',expense:'Dépenses',salary:'Personnel','salary-pay':'Personnel','input-buy':'Approvisionnements','flock-buy':'Approvisionnements','input-pay':'Fournisseurs','flock-pay':'Fournisseurs','input-use':'Stock — Intrants',participation:'Investissements','asset-buy':'Immobilisations',dep:'Immobilisations',reversal:'Comptabilité — Correction'})[key]||'Comptabilité';
const quantityLabel=n=>((n>=30?Math.floor(n/30).toLocaleString('fr-FR')+' caisse'+(n>=60?'s':'')+(n%30?' + '+n%30+' œufs':'')+' — ':'')+n.toLocaleString('fr-FR')+' œufs');
const libelle=s=>s.startsWith('input-use:correction:')?'Correction de distribution':s.startsWith('input-use:production:feed:')?'Distribution alimentaire':({invoice:'Vente reconnue','order-cash':'Encaissement / remboursement','flock-buy':'Achat poules pondeuses','flock-pay':'Règlement achat de poules','flock-loss':'Perte du cheptel valorisée','flock-advance':'Avance commande de poules','flock-apply':'Imputation avance fournisseur','salary':'Salaire constaté','salary-advance':'Avance sur salaire','salary-offset':'Régularisation d’avance','salary-pay':'Règlement salaire','asset-buy':'Acquisition immobilisation',dep:'Amortissement',capital:'Apport en capital',opening:'Reprise historique','input-buy':'Achat intrants','input-use':'Consommation / perte','input-pay':'Règlement fournisseur','cash-bank-out':'Retrait vers banque','cash-bank-in':'Crédit bancaire','ib-out':'Débit interbancaire','ib-in':'Crédit interbancaire',stock:'Valorisation stock',expense:'Dépense',payment:'Règlement',reversal:'Contrepassation',close:'Clôture'})[s.split(':')[0]]||'Écriture comptable';
function table(head,rows,{book=false,onRow}={}){const w=el('div');w.className='table-wrap'+(book?' erp-accounting-book':'');const t=el('table'),h=t.createTHead().insertRow();for(const v of head){const th=el('th',v);th.scope='col';h.append(th)}const b=t.createTBody();rows.forEach((values,i)=>{const r=b.insertRow();values.forEach((v,j)=>{const c=r.insertCell();if(j===1&&onRow)c.append(btn(String(v??'—'),()=>onRow(i)));else c.textContent=String(v??'—');});if(book&&String(values[3]).startsWith('Transfert interne'))r.className='erp-ac-transfer';});w.append(t);return w}
const sum=(xs,fn)=>xs.reduce((n,x)=>n+fn(x),0);
function range(p){const d=today(),y=Number(d.slice(0,4)),m=Number(d.slice(5,7)),start=(year,month)=>new Date(Date.UTC(year,month-1,1)).toISOString().slice(0,10);switch(p){case'today':return[d,d];case'yesterday':return[dayShift(d,-1),dayShift(d,-1)];case'week':return[dayShift(d,-((new Date(d).getUTCDay()+6)%7)),d];case'previous':return[start(y,m-1),dayShift(start(y,m),-1)];case'quarter':return[start(y,Math.floor((m-1)/3)*3+1),d];case'half':return[start(y,m<=6?1:7),d];case'year':return[start(y,1),d];default:return[start(y,m),d]}}
function cards(pairs){const g=el('div');g.className='erp-kpis';for(const [name,v,c] of pairs){const a=el('article'),s=el('strong',money(v));if(c)s.className=c;a.append(el('p',name),s);g.append(a)}return g}
function secondary(pairs){const g=el('div');g.className='erp-ac-secondary';for(const [k,v] of pairs){const n=el('span');n.append(el('small',k),el('strong',money(v)));g.append(n)}return g}
function chart(title,rows,field){const box=el('section');box.className='erp-ac-chart';box.append(el('h3',title));const status=el('p','Sélectionnez une ligne pour afficher son montant.');status.setAttribute('role','status');box.append(status);const max=Math.max(1,...rows.map(r=>Math.abs(r[field])));for(const r of rows.slice(-31)){const b=btn('',()=>status.textContent=(r.day||r.name)+' : '+money(r[field])),bar=el('span');bar.className='erp-ac-bar';bar.style.width=Math.max(1,Math.abs(r[field])/max*65)+'%';b.append(el('span',r.day||r.name),bar,el('span',money(r[field])));box.append(b)}if(!rows.length)box.append(el('p','Aucun mouvement sur la période.'));return box}
export async function renderAccounting(root,opts={}){
 const {permissions,getWriteHeaders,staffId,select}=opts,section=el('section');section.className='erp-accounting';root.replaceChildren(section);section.append(el('h2','Comptabilité'));
 // Audit entry points reuse the actual register editors, without loading the full accounting dashboard.
 if(opts.auditFocus==='bank-matching'||opts.auditFocus==='bank-accounts'){
  const target=el('section');section.append(target);
  if(opts.auditFocus==='bank-matching')await mountBankReconciliation(target,{getWriteHeaders,unmatchedOnly:true});
  else await mountBankAccounts(target,{getWriteHeaders,auditFocus:opts.auditControl});
  return;
 }
 const tabs=el('div');tabs.className='erp-accounting-tabs';tabs.setAttribute('role','tablist');
 const names=[['overview','Vue d’ensemble'],['book','Cahier comptable'],['treasury','Trésorerie'],['debts','Créances et dettes'],['payroll','Paie et salaires'],['statements','États financiers'],['opening','Investissements initiaux'],['closing','Clôtures']];
 let tab=opts.initialTab==='supplier-payments'||names.some(([key])=>key===opts.initialTab)?opts.initialTab:'overview',mode='simple',offset=0,generation=0,data=null,timer,readController;const pref='zepoul.accounting.mode.'+(staffId||'unknown');try{if(localStorage.getItem(pref)==='professional')mode='professional'}catch{}
 const modeSelect=selectBox([['simple','Mode simplifié'],['professional','Mode comptable']]);modeSelect.value=mode;modeSelect.onchange=()=>{mode=modeSelect.value;try{localStorage.setItem(pref,mode)}catch{};draw()};
 const form=el('form');form.className='erp-accounting-filter';const period=selectBox([['today','Aujourd’hui'],['yesterday','Hier'],['week','Cette semaine'],['month','Ce mois'],['previous','Mois précédent'],['quarter','Trimestre'],['half','Semestre'],['year','Année civile'],['custom','Période personnalisée']]),from=el('input'),to=el('input');period.value='month';from.type=to.type='date';from.max=to.max=today();[from.value,to.value]=range('month');const apply=el('button','Actualiser');apply.type='submit';form.append(label('Période',period),label('Du',from),label('Au',to),label('Affichage',modeSelect),apply);
 const status=el('p');status.setAttribute('role','status');const panel=el('div');panel.setAttribute('role','tabpanel');const registers=el('details'),registerTitle=el('summary');registers.className='zp-unified-register-picker';registerTitle.textContent='Registres · '+names.find(([key])=>key===tab)[1];registers.append(registerTitle,tabs);const payrollLink=btn('Paie et salaires',()=>{go('payroll');});payrollLink.className='zp-payroll-direct';section.append(payrollLink);const supplierLink=btn('Dettes fournisseurs',()=>go('supplier-payments'));supplierLink.className='zp-payroll-direct';section.append(supplierLink);const capitalLink=btn('Apports en capital',()=>go('capital-contributions'));capitalLink.className='zp-payroll-direct';section.append(capitalLink);const investorLink=btn('Investisseurs',()=>go('investors'));investorLink.className='zp-payroll-direct';const initialLink=btn('Investissements initiaux',()=>go('opening'));initialLink.className='zp-payroll-direct';section.append(investorLink,initialLink);if(permissions?.has('finance.read')&&typeof select==='function'){const expensesLink=btn('Dépenses réglées',()=>select('manage-expenses'));expensesLink.className='zp-payroll-direct';section.append(expensesLink);}const shortcuts=el('nav');shortcuts.className='ux-ledger-links';shortcuts.setAttribute('aria-label','Raccourcis comptables');
 shortcuts.append(...section.querySelectorAll('.zp-payroll-direct'));
 section.append(shortcuts,registers,form,status,panel);
 const account=selectBox([['all','Tous les comptes']]),search=el('input'),type=selectBox([['all','Tous les mouvements'],['in','Entrées'],['out','Sorties'],['transfer','Transferts internes']]);search.type='search';search.placeholder='Référence, compte…';
 const controls=el('div');controls.className='erp-accounting-filter';controls.append(label('Compte',account),label('Rechercher',search),label('Mouvement',type));
 const query=()=>new URLSearchParams({section:'workspace',from:from.value,to:to.value,account:account.value,q:search.value.trim(),type:type.value,offset:String(offset)});
 const endpoint=()=>'/api/admin/finance?'+query();
 const legacy=async(target,focus)=>renderFinance(target,{...opts,focus});
 const more=(title,focus)=>{const d=el('details');d.className='erp-report-detail';d.append(el('summary',title));const target=el('div');d.append(target);let loaded=false;d.ontoggle=()=>{if(d.open&&!loaded){loaded=true;legacy(target,focus)}};return d};
 const internal=selectBox(names.filter(([key])=>!['overview','treasury'].includes(key)));
 internal.setAttribute('aria-label','Registre comptable');const picker=label('Registre comptable',internal);
 const mainTab=()=>['supplier-payments','capital-contributions','investors'].includes(tab)?'treasury':['overview','treasury'].includes(tab)?tab:'accounting';
 function go(key){
  clearTimeout(timer);offset=0;tab=key;updateTabs();
  if(['supplier-payments','capital-contributions','investors'].includes(key)){generation++;readController?.abort();data=null;draw();}
   else if(key==='payroll')draw();
  else if(!data||['treasury','book'].includes(key)||panel.querySelector('.zp-payroll-workspace')||data.from!==from.value||data.to!==to.value)load();
  else draw();
 }
 internal.onchange=()=>go(internal.value);
 for(const [key,title] of [['overview','Vue d’ensemble'],['treasury','Trésorerie'],['accounting','Comptabilité']]){
  const button=btn(title,()=>go(key==='accounting'?'book':key));button.setAttribute('role','tab');button.dataset.key=key;tabs.append(button);
 }
 registers.replaceWith(tabs,picker);
 const updateTabs=()=>{
  for(const b of tabs.children)b.setAttribute('aria-selected',String(b.dataset.key===mainTab()));
  picker.hidden=mainTab()!=='accounting';if(!picker.hidden)internal.value=tab;
 };
 updateTabs();
 async function direction(target,d){
  const params=new URLSearchParams({from:d.from,to:d.to,group:'month'});
  const note=el('p','Vérification du résultat…');target.append(note);
  try{
   const r=await fetch('/api/admin/dashboard?'+params,{credentials:'same-origin',cache:'no-store',signal:readController?.signal});
   const v=await r.json();if(!target.isConnected)return;
   if(!r.ok||!v.success||v.period?.from!==d.from||v.period.to!==d.to||!v.cash_activity)throw Error();
   const m=v.metrics,a=v.cash_activity,c=v.current,result=v.profitability?.period_status==='provisional'?m.recorded_result_centimes:null;
   note.textContent=Number.isSafeInteger(result)?(result<0?'Perte provisoire':result>0?'Bénéfice provisoire':'Résultat nul provisoire')+' · '+money(result):'Résultat net non calculable · consultez les contrôles comptables.';
   const grid=el('div');grid.className='erp-kpis';
   for(const [name,value,key] of [
    ['Achats au comptant',a.full_cash_centimes,'book'],['Achats à crédit',a.full_credit_centimes,'debts'],['Paiement partiel · achats',a.mixed_purchases_centimes,'debts'],
    ['Dépenses de personnel',a.payroll_centimes,'payroll'],['Autres dépenses engagées',a.other_commitments_centimes,'statements'],['Achats et dépenses engagés',a.committed_centimes,'statements'],
    ['Investissements cumulés à ce jour',c.investments_centimes,'statements'],['Reste à couvrir à ce jour',c.investment_gap_centimes,'statements'],
    ['Dettes fournisseurs actuelles',c.supplier_debt_centimes,'supplier-payments'],['Créances clients actuelles',c.outstanding_centimes,'debts']
   ]){const box=el('article'),link=btn(name,()=>go(key));box.append(link,el('strong',money(value)));grid.append(box)}
   target.append(grid,btn('Contrôles comptables',()=>go('closing')));
   attachReport(target,'dashboard',async()=>{const {directionModel}=await import('./dashboard.mjs');return directionModel(v,permissions?.has('investments.read'),opts.isDirector)});
  }catch{note.textContent='Synthèse complémentaire indisponible. Résultat net à vérifier.'}
 }
 async function detail(id){const dialog=el('dialog');dialog.className='erp-ac-detail';dialog.append(el('h3','Détail de l’opération'),btn('Fermer',()=>dialog.close()),el('p','Chargement…'));document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();try{const p=new URLSearchParams({section:'workspace',detail:id});const r=await fetch('/api/admin/finance?'+p,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok||!d.success)throw Error();dialog.lastElementChild.remove(); const h=d.head,o=d.origin||{},op=d.operation,src=h.source_ref.split(':')[0];
 const dl=el('dl'),tech=el('details'),audit=el('dl');
 const put=(label,v,target=dl)=>{if(v!==undefined&&v!==null&&v!=='')target.append(el('dt',label),el('dd',String(v)))};
 const debit=sum(d.lines,l=>l.debit),credit=sum(d.lines,l=>l.credit);
 const account=code=>{const x=d.lines.find(l=>l.account_code===code);return x?code+' · '+x.name:code+' · Libellé à vérifier'};
 const nature=eventNames[op?.action]||libelle(h.source_ref),moduleName=originLabel(src);
 put('Opération',nature);put('Référence',h.business_reference);put('Statut',businessStatus(h.status));
 put('Montant de l’écriture',money(debit));put('Date comptable',localEvent(h.day));put('Origine',moduleName);
 for(const [k,v] of Object.entries({customer_name:'Client',supplier_name:'Fournisseur',beneficiary:'Bénéficiaire',staff_name:'Salarié',item_name:'Article',period:'Mois concerné',lot:'Lot',breed:'Race',quantity:'Nombre de poules',from_bank:'Banque débitée',to_bank:'Banque destinataire',reason:'Motif',category:'Catégorie'}))put(v,o[k]);
 if(o.cash_account)put('Règlement',account(o.cash_account));
 if(o.settlement_account)put('Compte de règlement',account(o.settlement_account));
 if(o.expense_account)put('Compte de charge',account(o.expense_account));
 if(o.expiry)put('Péremption',localEvent(o.expiry));
 if(o.quantity_milli!=null)put('Quantité',(o.quantity_milli/1000).toLocaleString('fr-FR')+' '+(o.unit||''));
 if(o.grams_per_bag)put('Poids par sac',(o.grams_per_bag/1000).toLocaleString('fr-FR')+' kg');
 if(o.eggs!=null)put('Quantité',quantityLabel(o.eggs));
 if(o.unit_price_centimes!=null)put('Prix unitaire',money(o.unit_price_centimes)+(['carton','case','caisse','crate'].includes(o.pricing_unit)?' / caisse de 30 œufs':o.pricing_unit==='egg'?' / œuf':' · unité à vérifier'));
 for(const [k,label] of Object.entries({total_centimes:'Total de la commande',amount_centimes:'Montant de l’opération',cost_centimes:'Coût',payable_centimes:'Dette actuelle',current_balance_due:'Solde restant actuel'})){
  if(o[k]!=null&&(!(k==='amount_centimes'||k==='cost_centimes')||debit!==o[k]))put(label,money(o[k]));
 }
 if(h.order_reference&&h.order_reference===h.invoice_reference)put('Commande et facture',h.order_reference);else{put('Commande',h.order_reference);put('Facture',h.invoice_reference)}
 const evidence=o.evidence_ref||o.reference;
 if(evidence&&!/^[0-9a-f-]{32,}$/i.test(evidence)&&!/:.*[0-9a-f-]{32,}/i.test(evidence))put('Justificatif',evidence);
 else if(o.receipt_id)put('Justificatif','Reçu · '+h.business_reference);
 dialog.append(dl,el('h3','Responsabilité et traçabilité'));
 if(op&&!d.chain?.length)dialog.append(el('p',actorLabel(op)+' · '+localEvent(op.recorded_at)));
 if(d.chain?.length){const events=table(['Étape','Responsable','Heure d’Haïti','Pièce'],d.chain.map(e=>[eventNames[e.action]||'Opération enregistrée',actorLabel(e),localEvent(e.recorded_at),(e.reference||e.event_reference)+(e.amount_centimes?' · '+money(e.amount_centimes):e.eggs?' · '+quantityLabel(e.eggs):'')]));events.classList.add('erp-ac-events');dialog.append(events)}
 if(!op&&!d.chain?.length)dialog.append(el('p','Responsable historique non rattaché à cette écriture.'));
 const auto=['order-cash','invoice','stock','input-buy','input-use','input-pay','flock-buy','flock-pay','salary','salary-pay','asset-buy','participation','expense','dep'].includes(src);
 dialog.append(el('p','Journal général · '+h.entry_reference+' · '+(auto?'Comptabilisation automatique par ZEPOUL ERP':'Mode de saisie non établi')+(h.status==='posted'?' · '+localEvent(h.posted_at):' · En attente')));
 dialog.append(el('h3','Écritures correspondantes'),table(['Compte','Libellé','Débit','Crédit'],[...d.lines.map(l=>[l.account_code,l.name,money(l.debit),money(l.credit)]),['Total',debit===credit&&debit>0?'Équilibrée':'À vérifier',money(debit),money(credit)]]));
 tech.append(el('summary','Détails techniques et audit'),audit);
 put('Identifiant',h.id,audit);if(h.source_ref!==h.id)put('Source technique',h.source_ref,audit);
 put('Action',op?.action,audit);put('Événement UTC',op?.recorded_at,audit);put('Justificatif interne',o.evidence_ref,audit);
 put('Classification',o.classification,audit);put('Nature de sortie',o.issue_kind,audit);put('Validation enregistrée',o.approved_by,audit);
 for(const k of ['invoice_id','receipt_id','order_id','issue_id','lot_id'])put(k,o[k],audit);
 dialog.append(tech);
if(d.origin?.order_id&&permissions?.has('commercial.read')&&select)dialog.append(btn('Ouvrir le dossier commande',()=>{dialog.close();select('manage-orders',{id:d.origin.order_id})}));if(d.origin?.invoice_id&&permissions?.has('invoice.read')){dialog.append(btn('Facture PDF',()=>showDocument('invoice',o.invoice_id)))}
 if(o.receipt_id&&permissions?.has('invoice.read'))dialog.append(btn('Reçu PDF',()=>showDocument(o.receipt_kind==='refund'?'refund':'receipt',o.receipt_id)));
 async function showDocument(kind,id){
  try{
   const {openPdfPreview}=await import('../verification/pdf-preview.mjs');
   const r=await fetch('/api/admin/native-document-source?'+new URLSearchParams({kind,record:id,download:1}),{cache:'no-store',credentials:'same-origin'});
   if(!r.ok||!r.headers.get('content-type')?.startsWith('application/pdf'))throw Error();
   const bytes=new Uint8Array(await r.arrayBuffer());dialog.close();
   await openPdfPreview(document.body,()=>bytes,(kind==='invoice'?h.invoice_reference:h.business_reference)+'.pdf',{title:kind==='invoice'?'Facture':'Reçu'});
  }catch{if(dialog.isConnected)dialog.append(el('p','Document indisponible. Vérifiez le statut et les droits de lecture.'))}
 }
 if(d.reversals?.length){dialog.append(el('h3','Historique des contrepassations'),table(['Date','Motif','Validé par'],d.reversals.map(x=>[x.day,x.reason,x.approved_by])));}}catch{dialog.append(el('p','Détail indisponible.'))}}
 function draw(){updateTabs();form.hidden=status.hidden=payrollLink.hidden=['payroll','supplier-payments','capital-contributions','investors'].includes(tab);supplierLink.hidden=tab==='supplier-payments';capitalLink.hidden=tab==='capital-contributions';if(tab==='investors'){panel.replaceChildren(btn('Retour à la trésorerie',()=>go('treasury')));const target=el('section');panel.append(target);mountInvestors(target,{getWriteHeaders,onCapital:()=>go('capital-contributions')});return;}if(tab==='capital-contributions'){panel.replaceChildren(btn('Retour à la trésorerie',()=>go('treasury')));const target=el('section');panel.append(target);mountCapitalContributions(target,{getWriteHeaders});return;}if(tab==='supplier-payments'){panel.replaceChildren(btn('Retour à la trésorerie',()=>go('treasury')));const target=el('section');panel.append(target);import('./farm-inputs.mjs').then(({renderFarmInputs})=>{if(target.isConnected)return renderFarmInputs(target,{permissions,getWriteHeaders,scope:'payments'});}).catch(()=>{if(target.isConnected)target.replaceChildren(el('p','Registre des dettes indisponible. Vérifiez votre accès ou actualisez.'),btn('Réessayer',()=>go('supplier-payments')));});return;}if(tab==='payroll'){readController?.abort();panel.replaceChildren();const target=el('section');panel.append(target);mountPayroll(target,{getWriteHeaders,isDirector:opts.isDirector});return;}if(!data)return;const d=data,f=d.financial,cash=d.accounts.filter(a=>a.cash===1),total=sum(cash,a=>a.closing),result=f.revenue-f.charges,prior=d.previous.revenue-d.previous.charges;panel.replaceChildren();
 if(tab==='overview'){const summary=el('section');panel.append(cards([['Disponibilités au '+d.to,total],['Chiffre d’affaires',f.revenue,'erp-ac-in'],['Dépenses comptabilisées',f.charges,'erp-ac-out'],['Coût des ventes',f.cogs]]),el('p','Résultat provisoire : '+d.controls.unvalued_movements+' mouvement(s) de stock non valorisé(s) · '+d.controls.pending_postings+' écriture(s) en attente. Ne pas assimiler à un bénéfice net certifié.'));
 const header=panel.querySelector('.erp-kpis');
 if(header){
  header.classList.add('v22-finance');
  const tile=el('article');tile.append(el('p',d.controls.unvalued_movements||d.controls.pending_postings||d.controls.journal_difference_centimes?'Solde partiel · à rapprocher':'Résultat enregistré'),el('strong',money(result)));
  const original=header.lastElementChild;
  if(original)original.remove();
  header.append(tile);
 }
 const grid=v22Node('div','v22-grid'),ranges=Array.isArray(d.cashTrends)?d.cashTrends:[];
 const flow=ranges.map(r=>({day:r.day,delta:Number.isSafeInteger(r.delta)?r.delta/100:null}));
 const plot=v22Chart('Variation de trésorerie',flow,[{title:'Variation par jour',key:'delta',bar:true}]);
 plot.classList.add('v22-wide');
 const costs=(d.expenses||[]).filter(r=>Number.isSafeInteger(r.amount)).sort((a,b)=>b.amount-a.amount);
 const costBox=v22List('Répartition des dépenses',costs.slice(0,5).map(r=>[r.name,money(r.amount)]));
 if(!costs.length)costBox.append(el('p','Aucune ventilation fournie pour cette période.'));
 const sumCost=sum(costs,x=>x.amount);
 if(sumCost>0&&costs.every(x=>x.amount>=0)){
  const ring=v22Node('div','v22-ring'),palette=['var(--v-blue)','var(--v-gold)','var(--v-teal)','var(--v-violet)','var(--muted)'];
  let cursor=0;
  const parts=costs.slice(0,5).map((r,i)=>{
   const start=cursor;cursor+=r.amount/sumCost*100;
   const mark=el('i');mark.style.background=palette[i];costBox.children[i+1].firstChild.prepend(mark);
   return palette[i]+' '+start+'% '+cursor+'%';
  });
  parts.push('var(--rule) '+cursor+'% 100%');ring.style.background='conic-gradient('+parts.join(',')+')';
  ring.append(el('strong',money(sumCost)));costBox.children[0].after(ring);
  if(costs.length>5)costBox.append(el('small','Les cinq principaux postes sont détaillés. Le gris clair regroupe les autres postes.'));
 }
 const byDay=(d.trends||[]).map(r=>({day:r.day,revenue:Number.isSafeInteger(r.revenue)?r.revenue/100:null,charges:Number.isSafeInteger(r.charges)?r.charges/100:null}));
 const income=v22Chart('Revenus et dépenses',byDay,[{key:'revenue',title:'Revenus'},{key:'charges',title:'Dépenses'}]);income.classList.add('v22-wide');
 const receivable=d.accounts.find(a=>a.code==='110')?.closing,payable=d.accounts.find(a=>a.code==='201')?.closing;
 const watch=v22List('Soldes à suivre',[['Créances clients',money(receivable)],['Dettes fournisseurs',money(Number.isSafeInteger(payable)?-payable:null)],['Résultat précédent',money(prior)],['Coût des ventes',d.controls.unvalued_movements?'Valorisation incomplète':money(f.cogs)]]);
 watch.append(btn('Ouvrir la trésorerie',()=>go('treasury')));
 grid.append(plot,costBox,income,watch);panel.append(grid,summary);direction(summary,d);
 const balances=el('details');balances.className='erp-report-detail';balances.append(el('summary','Soldes par compte et comparaison de période'),secondary(cash.map(a=>[a.name,a.closing])),el('p','Résultat précédent (période de même durée) : '+money(prior)+' · Variation : '+money(result-prior)));panel.append(balances);
 const acc=code=>d.accounts.find(x=>x.code===code)?.closing;const details=el('details');details.className='erp-report-detail';details.append(el('summary','Indicateurs complémentaires'),secondary([['Clients comptabilisés',acc('110')],['Fournisseurs comptabilisés',Number.isSafeInteger(acc('201'))?-acc('201'):null],['Stock valorisé (œufs et intrants)',sum(d.accounts.filter(x=>['120','121','123','124'].includes(x.code)),x=>x.closing)],['Marge brute enregistrée',f.revenue-f.cogs]]),el('p',f.revenue>0?'Marge nette enregistrée : '+(100*result/f.revenue).toFixed(1)+' % · Marge brute enregistrée : '+(100*(f.revenue-f.cogs)/f.revenue).toFixed(1)+' %':'Marges indisponibles sans chiffre d’affaires.'));panel.append(details);const graphs=el('details');graphs.className='erp-report-detail';graphs.append(el('summary','Graphiques financiers et tendances'));let chartsBuilt=false;graphs.ontoggle=()=>{if(!graphs.open||chartsBuilt)return;chartsBuilt=true;const charts=el('div');charts.className='erp-ac-charts';let running=total-sum(d.cashTrends,x=>x.delta);const trends=d.cashTrends.map(x=>({...x,closing:running+=x.delta}));charts.append(chart('Revenus par jour',d.trends,'revenue'),chart('Dépenses par jour',d.trends,'charges'),chart('Répartition des dépenses',d.expenses,'amount'),chart('Résultat par jour',d.trends.map(x=>({...x,result:x.revenue-x.charges})),'result'));if(d.account==='all')charts.append(chart('Trésorerie — solde progressif',trends,'closing'));graphs.append(charts);};panel.append(graphs);const analytics=el('details');analytics.className='erp-report-detail';analytics.append(el('summary','Indicateurs analytiques avicoles'));const body=el('div');analytics.append(body);let started=false;analytics.ontoggle=async()=>{if(!analytics.open||started)return;started=true;body.replaceChildren(el('p','Chargement…'));try{const r=await fetch('/api/admin/finance?'+new URLSearchParams({section:'workspace',view:'analytics',from:d.from,to:d.to}),{credentials:'same-origin',cache:'no-store'}),v=await r.json();if(!r.ok||!v.success)throw Error();const a=v.analytics;const number=(n,unit='')=>Number.isFinite(n)?new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(n)+(unit?' '+unit:''):'Non disponible';body.replaceChildren(el('p','Couverture : '+a.husbandry_days+'/'+a.days+' jours de suivi · '+a.cost_days+' jour(s) avec coûts · '+a.feed_exceptions+' exception(s). Les coûts enregistrés ne représentent pas nécessairement le coût complet.'),cards([['Coût enregistré par œuf',a.recorded_per_egg_centimes],['Coût enregistré par caisse',a.recorded_per_carton_centimes],['Aliment consommé — coût',a.feed_cost_centimes],['Médicaments et vaccins — coût',a.medicine_cost_centimes]]),table(['Indicateur','Valeur'],[['Poules vivantes en fin de période',number(a.living)],['Mortalités enregistrées',number(a.mortalities)],['Consommation par poule et par jour',number(a.feed_grams_per_hen_day,'g')],['Coût alimentaire par poule et par jour',money(a.feed_cost_per_hen_day_centimes)],['Main-d’œuvre comptabilisée',money(a.labour_recorded_centimes)],['Œufs commercialisables',number(a.saleable_eggs)],['Œufs rejetés',number(a.rejected_eggs)],['Pertes de stock (œufs)',number(a.lost_eggs)],['Coût des pertes valorisées',money(a.valued_loss_centimes)],['Cheptel — valeur comptable du compte 150',money(d.accounts.find(x=>x.code==='150')?.closing)],['Aliments non expirés — poids',number(a.feed_stock_kg,'kg')],['Aliments non expirés — valeur enregistrée',money(a.feed_stock_value_centimes)],['Autonomie estimée au rythme de la période',number(a.feed_autonomy_days,'jours')],['Seuil de rentabilité','Non disponible : dépenses fixes et variables à valider'],['Coût de mortalité',a.mortality_cost_centimes==null?'Non disponible : '+number(a.unvalued_mortality)+' mouvement(s) à valoriser ou cheptel non confirmé':money(a.mortality_cost_centimes)],['Rentabilité par poulailler et lot','Non disponible : affectation des coûts et recettes à valider']]),el('h3','Collectes par poulailler'),el('p',a.house_attribution_complete?'Toutes les collectes de la période sont affectées.':'Les collectes anciennes, mixtes ou non identifiées restent non affectées.'),table(['Poulailler','Collectes','Œufs collectés','Rejets','Commercialisables'],(a.production_by_house||[]).map(x=>[x.house_name||'Non affecté',number(x.collection_count),number(x.eggs),number(x.rejected),number(x.saleable_eggs)])),el('h3','Aliments par lot à la fin de la période'),table(['Article / lot','Quantité','Poids par sac','Équivalent sacs','Valeur HTG'],a.feed_lots.map(l=>{const kg=l.unit==='kg'?l.quantity_milli/1000:l.unit==='g'?l.quantity_milli/1000000:null;return [l.name+' · '+(l.lot||l.reference),number(l.quantity_milli/1000,l.unit),number(l.grams_per_bag==null?null:l.grams_per_bag/1000,'kg'),number(kg==null||!l.grams_per_bag?null:kg*1000/l.grams_per_bag),money(l.value_centimes)]})),el('p','Les équivalents sacs ne sont pas un comptage de sacs fermés. Les frais non rapprochés, les allocations indirectes et les lots non valorisés restent à vérifier.'));}catch{body.replaceChildren(el('p','Indicateurs indisponibles pour cette période.'));started=false;}};panel.append(analytics,more('Analytique avicole et coûts enregistrés','cost'));return;}
 if(tab==='treasury'){panel.append(btn('Enregistrer un apport',()=>go('capital-contributions')),btn('Régler les dettes fournisseurs',()=>go('supplier-payments')),cards([['Disponibilités à la fin de période',total],['Fonds en transit',d.accounts.find(x=>x.code==='105')?.closing]]),table(['Compte','Ouverture','Débit période','Crédit période','Solde'],cash.map(x=>[x.name,money(x.opening),money(x.debit),money(x.credit),money(x.closing)])),el('p','Opérations et rapprochements : dates réelles.'));const bankAccounts=el('details'),bankTarget=el('div');bankAccounts.className='erp-report-detail';bankAccounts.append(el('summary','Comptes bancaires · transferts et ventilation'),bankTarget);let bankOpened=false;bankAccounts.ontoggle=()=>{if(bankAccounts.open&&!bankOpened){bankOpened=true;mountBankAccounts(bankTarget,{getWriteHeaders});}};panel.append(bankAccounts);panel.append(more('Opérations et rapprochements','treasury'));}
 if(tab==='book'||tab==='treasury'){const tot=el('div');tot.className='erp-accounting-totals';for(const [k,v] of [['Ouverture',d.totals.opening],['Entrées externes',d.totals.entries],['Sorties externes',d.totals.exits],['Transferts nets',d.totals.transfer_net],['Clôture calculée',d.totals.closing]]){const n=el('span');n.append(el('small',k),el('strong',money(v)));tot.append(n)}panel.append(controls,tot,el('p','Totaux de toute la période. Filtres sans effet sur le solde. Transferts internes en bleu, séparés des flux externes.'));const headers=['Date','Référence','Libellé','Compte / type','Entrée','Sortie','Solde'],values=d.rows.map(x=>[localEvent(x.day),x.reference,eventNames[x.action]||libelle(x.source_ref),x.transfer?'Transfert interne · '+money(x.transfer_volume)+' · '+x.account:x.account,x.delta>0?money(x.delta):'—',x.delta<0?money(-x.delta):'—',money(x.balance)]);panel.append(table(headers,values,{book:true,onRow:i=>detail(d.rows[i].id)}));const actions=el('div');actions.className='erp-ac-actions';const prev=btn('Précédent',()=>{offset=Math.max(0,offset-50);load()}),next=btn('Suivant',()=>{offset=d.nextOffset;load()});prev.disabled=offset===0;next.disabled=d.nextOffset==null;const csv=el('a','Exporter CSV'),xlsx=el('a','Exporter Excel');csv.href=endpoint()+'&format=csv';xlsx.href=endpoint()+'&format=xlsx';actions.append(prev,next,el('span',d.totals.matched+' mouvement(s)'),csv,xlsx);attachReport(actions,'cahier',async()=>{const r=await fetch(endpoint()+'&format=export',{credentials:'same-origin',cache:'no-store'}),exp=await r.json();if(!r.ok||!exp.success)throw Error(exp.message||'Export indisponible');const t=exp.totals;return {title:'Cahier comptable',period:exp.from+' au '+exp.to,wide:true,sections:[{headers:['Situation du compte','HTG'],widths:[350,158],right:1,rows:[['Solde ouverture',amount(t.opening)],['Entrées externes',amount(t.entries)],['Sorties externes',amount(t.exits)],['Transferts nets',amount(t.transfer_net)],['Solde clôture',amount(t.closing)]]},{headers:['Date','Référence / compte','Libellé','Entrée','Sortie','Transfert','Solde'],widths:[54,104,92,64,64,64,66],right:3,rows:exp.rows.map(x=>[x.day,x.reference+' / '+x.account,x.transfer?'Transfert interne ('+amount(x.transfer_volume)+' HTG)':libelle(x.source_ref),x.delta>0&&!x.transfer?amount(x.delta):'—',x.delta<0&&!x.transfer?amount(-x.delta):'—',x.transfer?amount(x.delta):'—',amount(x.balance)])}]}});panel.append(actions);return;}

 if(tab==='debts'){panel.append(cards([['Créances comptables à la fin de période',d.accounts.find(x=>x.code==='110')?.closing],['Dettes fournisseurs comptables',-(d.accounts.find(x=>x.code==='201')?.closing??0)]]),el('h3','Commandes avec solde dû — situation actuelle (100 maximum)'),table(['Date','Client','Montant total','Reste dû'],d.customers.map(x=>[x.day,x.customer_name,money(x.total_centimes),money(x.balance_due)])),el('h3','Dettes fournisseurs — situation actuelle (100 maximum)'),table(['Date','Fournisseur','Article','Reste dû'],d.suppliers.map(x=>[x.day,x.supplier_name,x.item_name,money(x.payable_centimes)])));panel.append(btn('Régler les dettes fournisseurs',()=>go('supplier-payments')));panel.append(btn('Paie et salaires',()=>{tab='payroll';registerTitle.textContent='Registres · Paie et salaires';draw();}));return;}
 if(tab==='statements'){
 const archive=el('details'),archiveBody=el('div');archive.className='erp-report-detail';archive.append(el('summary','Rapports authentifiés · ZEPOUL VERIFY privé'),archiveBody);let archiveOpened=false;archive.ontoggle=()=>{if(archive.open&&!archiveOpened){archiveOpened=true;mountFinancialArchive(archiveBody,{getWriteHeaders,isDirector:opts.isDirector,from:d.from,to:d.to,accounts:d.accounts});}};panel.append(archive);
 const asset=sum(d.accounts.filter(x=>x.kind==='asset'),x=>x.closing),liab=-sum(d.accounts.filter(x=>x.kind==='liability'),x=>x.closing),equity=-sum(d.accounts.filter(x=>['equity','revenue','expense'].includes(x.kind)),x=>x.closing);
 const financialReport=(title,headers,rows,widths,right=1)=>()=>({title,period:d.from+' au '+d.to,sections:[{headers,widths,right,rows}]});
 const results=el('section');results.append(el('h3','Compte de résultat — période de gestion'),secondary([['Produits',f.revenue],['Dépenses',f.charges],['Résultat enregistré',result]]));attachReport(results,'resultat',financialReport('Compte de résultat de gestion',['Rubrique','HTG'],[['Produits',amount(f.revenue)],['Dépenses',amount(f.charges)],['Résultat enregistré',amount(result)]],[350,158]));panel.append(results);
 const balance=el('section');balance.append(el('h3','Bilan provisoire au '+d.to),secondary([['Actif',asset],['Passif',liab],['Capitaux propres et résultat',equity]]),el('p','Écart actif / passif : '+money(asset-liab-equity)+' · Dates comptables d’origine.'));attachReport(balance,'bilan',financialReport('Bilan provisoire au '+d.to,['Rubrique','HTG'],[['Actif',amount(asset)],['Passif',amount(liab)],['Capitaux propres et résultat',amount(equity)],['Écart',amount(asset-liab-equity)]],[350,158]));panel.append(balance);const assets=el('details'),assetTarget=el('div');assets.className='erp-report-detail';assets.append(el('summary','Immobilisations · équipements et entretien'),assetTarget);let assetOpened=false;assets.ontoggle=()=>{if(assets.open&&!assetOpened){assetOpened=true;mountAssets(assetTarget,{getWriteHeaders,isDirector:opts.isDirector,select});}};panel.append(assets);
 const trial=el('details');trial.className='erp-report-detail';trial.open=mode==='professional';trial.append(el('summary','Balance générale et plan comptable'),el('p','Solde négatif = créditeur. Écritures de clôture incluses.'));
 const debit=sum(d.accounts,x=>x.debit),credit=sum(d.accounts,x=>x.credit),heads=['Compte','Libellé','Nature','Ouverture','Débit','Crédit','Solde'];trial.append(secondary([['Débit période',debit],['Crédit période',credit],['Écart',debit-credit]]),table(heads,d.accounts.map(x=>[x.code,x.name,formatKind(x.kind),money(x.opening),money(x.debit),money(x.credit),money(x.closing)])));attachReport(trial,'balance-generale',()=>({title:'Balance générale',period:d.from+' au '+d.to,wide:true,sections:[{headers:heads,widths:[40,110,66,73,73,73,73],right:3,rows:d.accounts.map(x=>[x.code,x.name,formatKind(x.kind),amount(x.opening),amount(x.debit),amount(x.credit),amount(x.closing)]),total:['Total','','',amount(sum(d.accounts,x=>x.opening)),amount(debit),amount(credit),amount(sum(d.accounts,x=>x.closing))]}]}));panel.append(trial);
 const register=el('section');register.append(el('h3','Registres comptables'),el('p','Les registres utilisent la date comptable originale. Les dates de gestion des ventes peuvent différer pour les anciennes écritures normalisées au fuseau haïtien.'));const filter=el('div');filter.className='erp-accounting-filter';const view=selectBox([['general-journal','Journal général'],['general-ledger','Grand livre par compte']]),acct=selectBox(d.accounts.map(x=>[x.code,x.code+' · '+x.name])),q=el('input'),acctLabel=label('Compte',acct),out=el('div'),msg=el('p');msg.setAttribute('role','status');q.type='search';q.placeholder='Référence…';filter.append(label('Registre',view),acctLabel,label('Recherche',q));register.append(filter,msg,out);panel.append(register);let pageOffset=0,seq=0,delay;
 const params=(format='json')=>new URLSearchParams({section:'workspace',view:view.value,from:d.from,to:d.to,account:view.value==='general-ledger'?acct.value:'all',q:q.value.trim(),offset:String(pageOffset),format});
 async function refreshRegister(){const n=++seq;acctLabel.hidden=view.value!=='general-ledger';msg.textContent='Chargement…';try{const response=await fetch('/api/admin/finance?'+params(),{credentials:'same-origin',cache:'no-store'}),v=await response.json();if(n!==seq||!out.isConnected)return;if(!response.ok||!v.success)throw Error();const gl=v.view==='general-ledger',t=v.totals,headers=gl?['Date','Référence','Compte','Débit','Crédit','Solde']:['Date','Référence','Statut','Débit','Crédit','Lignes'],rows=v.rows.map(x=>gl?[localEvent(x.day),x.business_reference,x.account_code+' · '+v.account.name,money(x.debit),money(x.credit),money(x.balance)]:[localEvent(x.day),x.business_reference+' · '+(eventNames[x.action]||libelle(x.source_ref))+' · '+originLabel(x.source_ref.split(':')[0])+(x.actor?' · '+actorLabel(x):''),businessStatus(x.status),money(x.debit),money(x.credit),x.lines]);out.replaceChildren(secondary([...(gl?[['Ouverture',t.opening]]:[]),['Débit validé',t.debit],['Crédit validé',t.credit],...(gl?[['Clôture',t.closing]]:[['Écart validé',t.debit-t.credit]])]),el('p',gl?'Totaux du compte pour la période entière. Le filtre de recherche ne modifie pas les soldes progressifs.':'Écritures en attente : '+t.draft_count+' · Totaux des écritures validées correspondant à la recherche.'),table(headers,rows,{book:gl,onRow:i=>detail(v.rows[i].journal_id)}));msg.textContent=t.matched+' ligne(s) correspondant aux filtres.';const actions=el('div');actions.className='erp-ac-actions';const prev=btn('Précédent',()=>{pageOffset=Math.max(0,pageOffset-50);refreshRegister()}),next=btn('Suivant',()=>{pageOffset=v.nextOffset;refreshRegister()}),csv=el('a','Exporter CSV');prev.disabled=pageOffset===0;next.disabled=v.nextOffset===null;csv.href='/api/admin/finance?'+params('csv');actions.append(prev,next,csv);attachReport(actions,v.view,async()=>{const res=await fetch('/api/admin/finance?'+params('export'),{credentials:'same-origin',cache:'no-store'}),exp=await res.json();if(!res.ok||!exp.success)throw Error(exp.message||'Export indisponible');const tt=exp.totals;return {title:gl?'Grand livre — '+exp.account.code:'Journal général',period:exp.from+' au '+exp.to,wide:true,sections:[{headers:['Synthèse','HTG'],widths:[350,158],right:1,rows:[...(gl?[['Ouverture',amount(tt.opening)]]:[]),['Débit validé',amount(tt.debit)],['Crédit validé',amount(tt.credit)],...(gl?[['Clôture',amount(tt.closing)]]:[])]},{headers,widths:[62,148,82,72,72,72],right:3,rows:exp.rows.map(x=>gl?[localEvent(x.day),x.business_reference,x.account_code+' · '+v.account.name,amount(x.debit),amount(x.credit),amount(x.balance)]:[localEvent(x.day),x.business_reference+' · '+(eventNames[x.action]||libelle(x.source_ref))+' · '+originLabel(x.source_ref.split(':')[0])+(x.actor?' · '+actorLabel(x):''),businessStatus(x.status),amount(x.debit),amount(x.credit),String(x.lines)])}]}});out.append(actions);}catch{if(n===seq){msg.textContent='Registre indisponible.';out.replaceChildren();}}}
 view.onchange=acct.onchange=()=>{pageOffset=0;refreshRegister()};q.oninput=()=>{clearTimeout(delay);delay=setTimeout(()=>{pageOffset=0;refreshRegister()},250)};refreshRegister();return;}

 if(tab==='opening'){panel.append(el('h3','Investissements initiaux'),el('p','Reprise des biens historiques déjà financés : ne pas enregistrer de nouveau paiement pour un investissement déjà comptabilisé. Les immobilisations et apports sont deux aspects d’une même opération.'));const target=el('section');panel.append(target);mountOpeningBalances(target,{getWriteHeaders,isDirector:opts.isDirector,select});return;}
 if(tab==='closing'){const audit=el('details'),auditBody=el('div');audit.className='erp-report-detail';audit.append(el('summary','Préparation de la migration · contrôles actuels'),auditBody);let auditOpened=false;audit.ontoggle=()=>{if(audit.open&&!auditOpened){auditOpened=true;mountMigrationReadiness(auditBody,{getWriteHeaders,isDirector:opts.isDirector,select,permissions,canOpen:opts.canOpen});}};panel.append(audit);panel.append(el('p','Caisse opérationnelle : Ventes. Clôtures comptables et affectations : revue Direction.'));const target=el('div');panel.append(target);legacy(target,'closing');}
 }
 async function load(){const n=++generation;readController?.abort();panel.replaceChildren();data=null;readController=new AbortController();const signal=readController.signal;status.textContent='Chargement…';try{const r=await fetch(endpoint(),{credentials:'same-origin',cache:'no-store',signal}),d=await r.json();if(n!==generation||signal.aborted)return;if(!r.ok||!d.success)throw Error();data=d;const previous=account.value;account.replaceChildren(...selectBox([['all','Tous les comptes'],...d.accounts.filter(a=>a.cash===1).map(a=>[a.code,a.name])]).children);account.value=previous||'all';status.textContent='Période du '+d.from+' au '+d.to+' · HTG · États provisoires non certifiés';draw();}catch{if(n===generation&&!signal.aborted){data=null;status.textContent='Données comptables indisponibles. Actualisez ou vérifiez votre accès.';panel.replaceChildren();}}}
 form.onsubmit=e=>{e.preventDefault();offset=0;load()};period.onchange=()=>{if(period.value!=='custom'){[from.value,to.value]=range(period.value);offset=0;load()}};from.onchange=to.onchange=()=>{period.value='custom'};account.onchange=type.onchange=()=>{offset=0;load()};search.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{offset=0;load()},250)};
 if(tab==='payroll'||tab==='supplier-payments')draw();else await load();
}



async function mountInvestors(root,{getWriteHeaders,onCapital}={}){
 const api='/api/admin/cash-register?section=investors',status=el('p'),body=el('div');status.setAttribute('role','status');
 root.replaceChildren(el('h3','Investisseurs'),el('p','Registre permanent des investisseurs. Les apports validés sont distincts des droits de propriété et des dividendes. Aucun pourcentage de participation n’est attribué automatiquement.'),btn('Apports en capital',onCapital),status,body);
 async function load(message=''){
  status.textContent=message||'Chargement…';
  try{
   const r=await fetch(api,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!root.isConnected)return;if(!r.ok||!d.success)throw Error('Registre indisponible.');
   body.replaceChildren(el('h4','Registre des investisseurs'));
   status.textContent=message;
   if(!d.investors.length)body.append(el('p','Aucun investisseur enregistré.'));
   else body.append(table(['Investisseur','Date d’inscription','Apports en numéraire liés'],d.investors.map(x=>[x.name,x.day,money(x.contributions_centimes)])));
   if(d.canWrite&&typeof getWriteHeaders==='function'){
    const f=el('form'),name=el('input'),save=el('button','Enregistrer l’investisseur'),msg=el('p');f.className='erp-accounting-filter';name.required=true;name.maxLength=120;save.type='submit';msg.setAttribute('role','status');
    f.append(label('Nom ou raison sociale',name),save,msg);body.append(f);let pending=null;
    f.onsubmit=async e=>{e.preventDefault();if(save.disabled||!f.checkValidity())return;try{const value=name.value.trim();if(!value)throw Error('Nom requis.');if(pending&&pending.name!==value)throw Error('Réessayez la même demande avant une nouvelle inscription.');pending??={name:value,requestId:crypto.randomUUID()};save.disabled=true;const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const response=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify(pending)}),v=await response.json();if(!response.ok||!v.success){if([400,403,409,415,422].includes(response.status))pending=null;throw Error(v.message||'Inscription refusée.');}pending=null;await load('Investisseur enregistré.');}catch(err){msg.textContent=err.message||'Réponse incertaine.';}finally{save.disabled=false}};
   }
   body.append(el('h4','Apports historiques non rattachés'));
   if(!d.unlinked.length)body.append(el('p','Aucun apport en numéraire non rattaché.'));
   else body.append(table(['Nom déclaré','Montant','Date','Justificatif'],d.unlinked.map(x=>[x.contributor,money(x.amount_centimes),x.day,x.evidence_ref])));
   body.append(el('p','Les apports du bilan d’ouverture restent consultables dans Investissements initiaux. Les noms historiques ne sont pas fusionnés automatiquement.'));
  }catch{status.textContent='Registre indisponible.';body.replaceChildren(btn('Actualiser',()=>load()));}
 }
 await load();
}

async function mountCapitalContributions(root,{getWriteHeaders}={}){
 const api='/api/admin/cash-register?section=capital-contributions',status=el('p'),body=el('div');status.setAttribute('role','status');
 root.replaceChildren(el('h3','Apports en capital'),el('p','Enregistrez uniquement les fonds réellement remis à l’entreprise, sans vente ni emprunt. Un apport finance les achats et dépenses mais n’est pas un chiffre d’affaires.'),status,body);
 let seq=0;
 async function load(offset=0,message=''){
  const n=++seq;status.textContent=message||'Chargement…';
  try{
   const r=await fetch(api+'&offset='+offset,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(n!==seq||!root.isConnected)return;if(!r.ok||!d.success)throw Error('Registre indisponible.');
   body.replaceChildren(cards([['Apports en numéraire cumulés',d.total_centimes],...d.accounts.map(x=>['Solde actuel · '+x.name,x.balance_centimes])]));
   status.textContent=message;
   if(d.canWrite&&typeof getWriteHeaders==='function'){
    const f=el('form');f.className='erp-accounting-filter';const contributor=el('input'),amount=el('input'),account=selectBox([['101','Caisse'],['102','Banque HTG']]),proof=el('input'),ack=el('input'),save=el('button','Enregistrer l’apport'),msg=el('p');
    account.setAttribute('aria-label','Compte crédité');contributor.required=amount.required=proof.required=ack.required=true;contributor.maxLength=120;amount.inputMode='decimal';proof.maxLength=128;proof.minLength=3;ack.type='checkbox';save.type='submit';msg.setAttribute('role','status');
    if(!d.cashOpen){account.options[0].disabled=true;account.value='102';f.append(el('p','Pour un apport en espèces, ouvrez d’abord la caisse dans Ventes.'));}
    const investor=selectBox([['','Nom libre (non rattaché)'],...(d.investors||[]).map(x=>[x.id,x.name])]);investor.setAttribute('aria-label','Investisseur enregistré');investor.onchange=()=>{const item=(d.investors||[]).find(x=>x.id===investor.value);contributor.readOnly=!!item;if(item)contributor.value=item.name;};if((d.investors||[]).length)f.append(label('Investisseur enregistré',investor));f.append(label('Investisseur',contributor),label('Montant reçu (HTG)',amount),label('Compte crédité',account),label('Référence du justificatif',proof),label('Je confirme la réception réelle des fonds en capital.',ack),save,msg);body.append(el('h4','Nouvel apport · '+d.day),f);
    let pending=null;
    f.onsubmit=async e=>{e.preventDefault();if(save.disabled||!f.checkValidity())return;try{
     const m=/^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(amount.value.trim()),value=m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):0;if(!Number.isSafeInteger(value)||value<1||value>1e12)throw Error('Montant HTG invalide.');
     const data={day:d.day,cash_account:account.value,amount_centimes:value,contributor:contributor.value.trim(),evidence_ref:proof.value.trim(),confirmed:true,...(investor.value?{investor_id:investor.value}:{})},key=JSON.stringify(data);
     if(pending&&pending.key!==key){msg.textContent='Réessayez la même opération pour vérifier la réponse précédente.';return;}
     pending??={key,id:crypto.randomUUID()};save.disabled=true;const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
     const res=await fetch(api,{method:'POST',credentials:'same-origin',cache:'no-store',headers,body:JSON.stringify({...data,requestId:pending.id})}),v=await res.json();
     if(!res.ok||!v.success){if([400,403,404,409,415,422].includes(res.status))pending=null;throw Error(v.message||'Apport refusé.');}
     pending=null;await load(0,'Apport enregistré. Trésorerie et capital mis à jour.');
    }catch(err){msg.textContent=err.message||'Réponse incertaine. Vérifiez avant de recommencer.';}finally{save.disabled=false}};
   }
   body.append(el('h4','Historique des apports'));
   if(!d.rows.length)body.append(el('p','Aucun apport en numéraire enregistré.'));
   else body.append(table(['Date','Investisseur','Compte','Montant','Justificatif'],d.rows.map(x=>[x.day,x.contributor,x.cash_account==='101'?'Caisse':'Banque HTG',money(x.amount_centimes),x.evidence_ref])));
   const prev=btn('Précédent',()=>load(Math.max(0,offset-50))),next=btn('Suivant',()=>load(d.nextOffset));prev.disabled=offset===0;next.disabled=d.nextOffset==null;body.append(prev,next);
  }catch(err){if(n===seq){status.textContent=(message?message+' ':'')+'Registre indisponible. Actualisez avant une nouvelle opération.';body.replaceChildren(btn('Actualiser',()=>load(offset)));}}
 }
 await load();
}

async function mountPayroll(root,{getWriteHeaders,isDirector=false}={}){
 root.classList.add('zp-payroll-workspace');const month=el('input');month.type='month';month.max=month.value=today().slice(0,7);const status=el('p'),body=el('div');status.setAttribute('role','status');root.replaceChildren(el('h3','Paie et salaires'),label('Mois de salaire',month),status,body);
 const api='/api/admin/finance?section=payroll';let generation=0;
 const amounts=[['512','Production'],['521','Administration'],['522','Sécurité']],accounts=[['101','Caisse'],['102','Banque HTG'],['103','MonCash'],['104','NatCash']];
 const parseMoney=v=>{const m=/^(\d{1,8})(?:[.,](\d{1,2}))?$/.exec(v.trim());const n=m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):0;if(!Number.isSafeInteger(n)||n<=0||n>1000000000)throw Error('Montant HTG invalide.');return n;};
 function action(title,fields,payload,d){
  const details=el('section'),f=el('form'),ack=el('input'),submit=el('button',title==='Payer un salaire'?'Enregistrer le paiement':title==='Avance sur salaire'?'Verser l’avance':'Enregistrer le salaire'),msg=el('p');details.className='zp-institution-section';details.append(el('h4',title),f);ack.type='checkbox';ack.required=true;submit.type='submit';msg.setAttribute('role','status');
  for(const [name,control] of fields){control.required=true;f.append(label(name,control))}
  f.append(label('Je confirme les données réelles et le justificatif.',ack),submit,msg);let pending=null;
  f.onsubmit=async e=>{e.preventDefault();if(submit.disabled||!f.checkValidity())return;try{const data={...payload(),day:d.day,confirmed:true};const key=JSON.stringify(data);if(pending&&pending.key!==key){msg.textContent='Réessayez les mêmes données pour vérifier la réponse précédente.';return;}pending??={key,id:crypto.randomUUID()};submit.disabled=true;const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...data,requestId:pending.id})});const x=await r.json();if(!r.ok||!x.success){if([400,403,404,409,415,422].includes(r.status))pending=null;throw Error(x.message||'Opération refusée.');}pending=null;status.textContent='Opération comptabilisée.';await load(true,data.action==='pay'?x.id:null);}catch(e){msg.textContent=e.message||'Réponse incertaine.';}finally{submit.disabled=false}};return details;
 }
 const inp=(type='text')=>{const x=el('input');x.type=type;x.maxLength=128;return x};const proof=()=>{const x=inp();x.minLength=3;return x};
 async function load(saved=false,receiptId=null){const n=++generation;if(!saved)status.textContent='Chargement…';body.replaceChildren();try{const r=await fetch(api+'&period='+encodeURIComponent(month.value),{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(n!==generation||!root.isConnected)return;if(!r.ok||!d.success)throw Error('Registre indisponible.');
 status.textContent=(saved?'Opération comptabilisée. · ':'')+'Dette totale actuelle : '+money(d.outstanding);
 body.append(cards([['Salaires du mois',sum(d.salaries,x=>x.amount_centimes)],['Salaires payés',sum(d.salaries,x=>x.paid_centimes)],['Salaires restant à payer',sum(d.salaries,x=>x.payable_centimes)]]),el('h4','Situation du personnel'),table(['Collaborateur','Montant dû','Payé','Solde','Statut'],[...d.salaries.map(x=>[x.staff_name,money(x.amount_centimes),money(x.paid_centimes),money(x.payable_centimes),x.payable_centimes===0?'Payé':x.paid_centimes>0?'Partiellement payé':'À payer']),...d.staff.filter(x=>x.active&&!d.salaries.some(s=>s.staff_id===x.id)).map(x=>[x.display_name,'—','—','—','Salaire non enregistré'])]),el('p','Montants approuvés pour le mois sélectionné. Les retenues légales et corrections restent à contrôler séparément.'));
 const advances=d.advances||[];
 if(advances.length)body.append(el('h4','Avances sur salaire'),table(['Collaborateur','Montant','Justificatif','Situation'],advances.map(a=>[a.staff_name,money(a.amount_centimes),a.evidence_ref,d.salaries.some(s=>s.staff_id===a.staff_id)?'Déduite du salaire':'À déduire'])));
 if(isDirector&&d.canWrite&&typeof getWriteHeaders==='function'){
 const remaining=d.staff.filter(x=>!d.salaries.some(s=>s.staff_id===x.id));
 if(remaining.length){
  const staff=selectBox([['','Sélectionner…'],...remaining.map(x=>[x.id,x.display_name+(x.active?'':' (inactif)')])]),account=selectBox(amounts),ref=proof();
  const parts={base:'Salaire de base',bonus:'Primes',allowance:'Indemnités',other:'Autres rémunérations'};
  const inputs=Object.entries(parts).map(([key,name])=>{
   const input=inp();input.inputMode='decimal';if(key!=='base')input.value='0';
   return {key,name,input};
  });
  const components=()=>Object.fromEntries(inputs.map(({key,input})=>[key,/^0([.,]0{1,2})?$/.test(input.value.trim())?0:parseMoney(input.value)]));
  const total=values=>Object.values(values).reduce((a,b)=>a+b,0);
  const form=action('Constater un salaire',[['Collaborateur',staff],...inputs.map(({name,input})=>[name+' (HTG)',input]),['Nature',account],['Justificatif',ref]],()=>{
   const values=components(),amount=total(values);
   if(!amount||amount>1000000000)throw Error('Total HTG invalide.');
   return {action:'accrue',staff_id:staff.value,period:d.period,amount_centimes:amount,components:values,expense_account:account.value,evidence_ref:ref.value.trim()};
  },d);
  const output=el('p');form.append(output);
  form.oninput=()=>{try{output.textContent='Total à comptabiliser · '+money(total(components()))}catch{output.textContent=''}};
  body.append(form);
  if(d.period===d.day.slice(0,7)&&remaining.some(x=>x.active)){
   const who=selectBox([['','Sélectionner…'],...remaining.filter(x=>x.active).map(x=>[x.id,x.display_name])]);
   const amt=inp(),cash=selectBox(accounts),evidence=proof();amt.inputMode='decimal';
   const advance=el('details');advance.append(el('summary','Avance avant constatation du salaire'),
    el('p','La somme sera déduite automatiquement du salaire du mois.'),
    action('Avance sur salaire',[['Collaborateur',who],['Avance (HTG)',amt],['Compte',cash],['Justificatif',evidence]],()=>({action:'advance',staff_id:who.value,period:d.period,amount_centimes:parseMoney(amt.value),cash_account:cash.value,evidence_ref:evidence.value.trim()}),d));
   body.append(advance);
  }
 }
 const due=d.salaries.filter(x=>x.payable_centimes>0);if(due.length){const salary=selectBox([['','Sélectionner…'],...due.map(x=>[x.id,x.staff_name+' · '+money(x.payable_centimes)])]),amt=inp(),cash=selectBox(accounts),kind=selectBox([['settlement','Règlement'],['advance','Acompte sur salaire constaté']]),ref=proof();amt.inputMode='decimal';salary.onchange=()=>{const x=due.find(x=>x.id===salary.value);amt.value=x?(x.payable_centimes/100).toFixed(2):''};body.append(action('Payer un salaire',[['Salaire à régler',salary],['Paiement',kind],['Montant payé (HTG)',amt],['Compte',cash],['Justificatif',ref]],()=>({action:'pay',payment_kind:kind.value,salary_id:salary.value,amount_centimes:parseMoney(amt.value),cash_account:cash.value,evidence_ref:ref.value.trim()}),d));}
 }
 const history=el('section');history.append(el('h4','Historique des règlements'));
 const register=table(['Date','Collaborateur','Montant','Compte','Justificatif','Fiche de paie'],d.payments.map(x=>[x.day,x.staff_name,money(x.amount_centimes),accounts.find(a=>a[0]===x.cash_account)?.[1]||x.cash_account,x.evidence_ref,'']));history.append(register);
 for(const [i,x] of d.payments.entries()){
  const cell=register.querySelectorAll('tbody tr')[i].lastElementChild,base=api+'&receipt='+encodeURIComponent(x.id)+'&format=fiche',ref='SAL-'+d.period.replace('-','')+'-'+x.id.toUpperCase(),preview=el('a','Aperçu de la fiche de paie'),download=el('a','Télécharger PDF');
  preview.href=base+'&view=pdf';preview.target='_blank';preview.rel='noopener noreferrer';download.href=base+'&view=download';download.download=ref+'-FDP.pdf';
  const controls=el('div');controls.className='zp-salary-receipt-actions';controls.append(preview,download);
  if(isDirector&&d.canWrite){
   const email=d.staff.find(s=>s.id===x.staff_id)?.email;
   const msg=el('p');msg.setAttribute('role','status');
   const send=btn('Partager la fiche de paie',async()=>{send.disabled=true;try{const r=await fetch(base+'&view=download',{credentials:'same-origin',cache:'no-store'});if(!r.ok||!r.headers.get('content-type')?.includes('application/pdf'))throw Error('Fiche de paie indisponible.');const file=new File([await r.blob()],ref+'-FDP.pdf',{type:'application/pdf'});if(navigator.canShare?.({files:[file]})){const ready=btn('Ouvrir le partage',async()=>{try{await navigator.share({files:[file],title:'Fiche de paie'});msg.textContent='Partage demandé. Vérifiez le destinataire.';}catch(e){if(e.name!=='AbortError')msg.textContent='Partage indisponible. Téléchargez le PDF.';}});send.replaceWith(ready);msg.textContent=email?'Destinataire enregistré : '+email:'Vérifiez le destinataire avant l’envoi.';}else{msg.textContent='Téléchargez le PDF et joignez-le à votre message.';}}catch(e){msg.textContent=e.message||'Fiche de paie indisponible.';}finally{send.disabled=false;}});
   controls.append(send);
   if(email&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){const mail=el('a','Envoyer par e-mail');mail.href='mailto:'+encodeURIComponent(email)+'?subject='+encodeURIComponent('GL Zepoul Peyi - Fiche de paie')+'&body='+encodeURIComponent('Bonjour,\n\nVeuillez trouver votre fiche de paie en pièce jointe.\n\nGL Zepoul Peyi');mail.onclick=()=>{msg.textContent='Joignez le PDF téléchargé avant de confirmer l’envoi.';};controls.append(mail);}
   controls.append(msg);
  }
  cell.append(controls);if(x.id===receiptId){const recent=el('section');recent.className='zp-institution-section';recent.append(el('h4','Fiche de paie disponible'),el('p',x.staff_name+' · '+money(x.amount_centimes)),controls);body.prepend(recent);const link=el('a','Consulter la fiche de paie');link.href=preview.href;link.target='_blank';link.rel='noopener noreferrer';cell.append(link);}
 }
 body.append(history);
 }catch(e){if(n===generation)status.textContent=e.message}}
 month.onchange=()=>load();await load();
}

async function mountAssets(root,{getWriteHeaders,isDirector=false,select}={}){
 const api='/api/admin/finance?section=assets',status=el('p'),body=el('div');status.setAttribute('role','status');root.replaceChildren(status,body);
 const acct=[['151','Bâtiments'],['152','Équipements et cages']],cash=[['101','Caisse'],['102','Banque HTG'],['103','MonCash'],['104','NatCash']];
 const inp=(type='text')=>{const n=el('input');n.type=type;n.maxLength=128;return n};
 const parse=(v,zero=false)=>{const m=/^(\d{1,8})(?:[.,](\d{1,2}))?$/.exec(v.trim());const n=m?Number(m[1])*100+Number((m[2]||'').padEnd(2,'0')):NaN;if(!Number.isSafeInteger(n)||n<0||(!zero&&!n)||n>1000000000)throw Error('Montant HTG invalide.');return n};
 const proof=()=>{const x=inp();x.minLength=3;return x};
 function action(title,fields,payload){
 const d=el('details'),form=el('form'),ack=inp('checkbox'),msg=el('p'),submit=el('button','Confirmer');d.append(el('summary',title),form);for(const [t,x,optional] of fields){x.required=!optional;form.append(label(t,x))}ack.required=true;submit.type='submit';msg.setAttribute('role','status');form.append(label('Je confirme l’opération réelle et son justificatif.',ack),submit,msg);let pending;
 form.onsubmit=async e=>{e.preventDefault();if(submit.disabled||!form.checkValidity())return;try{const data={...payload(),confirmed:true},key=JSON.stringify(data);if(pending&&pending.key!==key){msg.textContent='Réessayez les mêmes données avant une nouvelle opération.';return;}pending??={key,id:crypto.randomUUID()};submit.disabled=true;const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...data,requestId:pending.id})});const x=await r.json();if(!r.ok||!x.success){if([400,403,404,409,415,422].includes(r.status))pending=null;throw Error(x.message||'Opération refusée.');}pending=null;await load(true);}catch(e){msg.textContent=e.message||'Réponse incertaine.'}finally{submit.disabled=false}};return d;
 }
 let seq=0;async function load(saved=false){const n=++seq;status.textContent=saved?'Opération enregistrée. Actualisation…':'Chargement…';body.replaceChildren();try{const r=await fetch(api,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(n!==seq||!root.isConnected)return;if(!r.ok||!d.success)throw Error('Registre indisponible.');
 status.textContent=saved?'Opération enregistrée.':'Registre des immobilisations';
 body.append(el('p','Achat payé et mis en service aujourd’hui. Les actifs historiques non rapprochés restent à vérifier. Aucun amortissement futur ou inventé.'),table(['Actif','Acquisition','Amortissements','Valeur nette','Contrôle'],d.assets.map(x=>[x.label,money(x.acquisition_centimes),money(x.depreciation_centimes),money(x.book_centimes),x.acquisition_verified?'Rapproché':'À vérifier'])));
 if(isDirector&&d.canWrite&&typeof getWriteHeaders==='function'){
 const name=inp(),account=selectBox(acct),cost=inp(),residual=inp(),months=inp('number'),payment=selectBox(cash),evidence=proof();name.maxLength=120;cost.inputMode=residual.inputMode='decimal';residual.value='0';months.min='1';months.max='600';months.step='1';
 body.append(action('Enregistrer un achat payé et mis en service',[['Désignation',name],['Nature',account],['Coût HTG',cost],['Valeur résiduelle HTG',residual],['Durée approuvée (mois)',months],['Compte de paiement',payment],['Justificatif',evidence]],()=>({action:'purchase',day:d.day,label:name.value.trim(),account_code:account.value,amount_centimes:parse(cost.value),residual_centimes:parse(residual.value,true),useful_months:Number(months.value),cash_account:payment.value,evidence_ref:evidence.value.trim()})));
 const eligible=d.assets.filter(x=>x.acquisition_verified&&x.next_index<=x.useful_months&&x.next_day<d.day);
 if(eligible.length){const asset=selectBox([['','Sélectionner…'],...eligible.map(x=>[x.id,x.label+' · '+x.next_day])]),ref=proof(),hint=el('p');asset.onchange=()=>{const x=eligible.find(y=>y.id===asset.value);if(!x){hint.textContent='';return;}const base=BigInt(x.acquisition_centimes-x.residual_centimes),i=BigInt(x.next_index),m=BigInt(x.useful_months);hint.textContent='Dotation : '+money(Number(base*i/m-base*(i-1n)/m))+' · '+x.next_day};const detail=action('Valider un amortissement mensuel',[['Actif et mois',asset],['Justificatif de revue',ref]],()=>{const x=eligible.find(y=>y.id===asset.value);if(!x)throw Error('Sélectionnez un actif.');return {action:'depreciate',asset_id:x.id,month_index:x.next_index,evidence_ref:ref.value.trim()}});detail.querySelector('form').prepend(hint);body.append(detail);}
 if(d.assets.length&&d.expenses.length){const asset=selectBox([['','Sélectionner…'],...d.assets.map(x=>[x.id,x.label])]),expense=selectBox([['','Sélectionner…'],...d.expenses.map(x=>[x.id,x.day+' · '+x.category+' · '+money(x.amount_centimes)+' · '+x.source_ref])]),desc=inp(),next=inp('date');desc.maxLength=200;body.append(action('Rattacher un entretien déjà comptabilisé',[['Actif',asset],['Dépense entretien',expense],['Travaux effectués',desc],['Prochain entretien (facultatif)',next,true]],()=>({action:'maintenance',asset_id:asset.value,expense_id:expense.value,description:desc.value.trim(),next_day:next.value||null})));}
 if(select)body.append(btn('Saisir une dépense d’entretien',()=>select('manage-expenses')));
 }
 const h=el('details');h.append(el('summary','Historique des entretiens'),table(['Date','Actif','Travaux','Coût','Prochain entretien'],d.maintenance.map(x=>[x.day,x.label,x.description,money(x.amount_centimes),x.next_day||'—'])));body.append(h);
 }catch(e){if(n===seq)status.textContent=(saved?'Opération enregistrée, actualisation indisponible. ':'')+e.message}}
 await load();
}

async function mountFinancialArchive(root,{getWriteHeaders,isDirector=false,from,to,accounts=[]}={}){
 const api='/api/admin/finance?section=report-archive',status=el('p'),issue=el('div'),body=el('div');status.setAttribute('role','status');root.replaceChildren(el('p','Archives confidentielles · QR et SHA-256 · Écritures réelles, non certifiées.'),status,issue,body);
 const kinds=[['balance','Bilan provisoire'],['income','Compte de résultat'],['trial','Balance générale'],['cashbook','Cahier comptable'],['general-ledger','Grand livre'],['general-journal','Journal général']];const title=k=>kinds.find(x=>x[0]===k)?.[1]||k;let offset=0,seq=0;
 const post=async data=>{const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const r=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify(data)});let d;try{d=await r.json()}catch{throw Error('Réponse incertaine : réessayez les mêmes données.')}if(!r.ok||!d.success){const err=Error(r.status===413?'Rapport trop volumineux : réduisez la période.':r.status===409?'Opération en conflit ou déjà traitée.':r.status===403?'Accès refusé.':'Rapport indisponible. Vérifiez la période.');err.definitive=[400,403,404,409,413,415,422].includes(r.status);throw err}return d};
 function href(url,t){const a=el('a',t);if(typeof url==='string'&&url.startsWith(api+'&id=')){a.href=url;a.target='_blank';a.rel='noopener noreferrer';}return a;}
 async function load(at=0){const n=++seq;status.textContent='Chargement des archives…';try{const r=await fetch(api+'&offset='+at,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(n!==seq||!root.isConnected)return;if(!r.ok||!d.success)throw Error();offset=at;status.textContent='Archives privées · États provisoires non certifiés';if(d.canIssue&&isDirector&&typeof getWriteHeaders==='function'&&!issue.children.length){
 const f=el('form'),kind=selectBox(kinds),acct=selectBox([]),acctLabel=label('Compte',acct),check=el('input'),button=el('button','Émettre et archiver le PDF'),msg=el('p');check.type='checkbox';check.required=true;button.type='submit';msg.setAttribute('role','status');
 const update=()=>{const gl=kind.value==='general-ledger',book=kind.value==='cashbook';acctLabel.hidden=!(gl||book);acct.disabled=!(gl||book);acct.replaceChildren(...selectBox([...(gl?[]:[['all','Tous les comptes']]),...accounts.filter(x=>gl||book&&x.cash===1).map(x=>[x.code,x.code+' · '+x.name])]).children)};kind.onchange=update;update();
 f.append(el('p','Période : '+from+' au '+to+' · Les archives portent sur la période entière, sans recherche textuelle.'),label('Rapport',kind),acctLabel,label('Je confirme l’émission de ce rapport confidentiel non certifié.',check),button,msg);issue.append(f);let pending;
 f.onsubmit=async e=>{e.preventDefault();if(button.disabled||!f.checkValidity())return;const payload={action:'issue',kind:kind.value,from,to,account:acct.disabled?'all':acct.value,confirmed:true},key=JSON.stringify(payload);if(pending&&pending.key!==key){msg.textContent='Réessayez la demande précédente avant une nouvelle émission.';return;}pending??={key,id:crypto.randomUUID()};button.disabled=true;try{const x=await post({...payload,requestId:pending.id});pending=null;check.checked=false;msg.replaceChildren(el('span','Rapport archivé. '),href(x.pdfUrl,'Ouvrir le PDF original'));await load(0)}catch(err){if(err.definitive)pending=null;msg.textContent=err.message}finally{button.disabled=false}};
 }
 body.replaceChildren(el('h3','Archives émises'));if(!d.records.length)body.append(el('p','Aucun rapport archivé.'));
 for(const x of d.records){const box=el('details');box.append(el('summary',title(x.kind)+' · '+x.from+' au '+x.to+' · '+(x.status==='revoked'?'Révoqué':'Archivé')),el('p',x.reference),el('p','SHA-256 : '+x.sha256),href(x.verifyUrl,'Vérifier l’intégrité'));if(x.status!=='revoked'){box.append(el('span',' · '),href(x.pdfUrl,'Ouvrir le PDF original'));if(d.canIssue&&isDirector&&typeof getWriteHeaders==='function'){const detail=el('details'),f=el('form'),reason=el('input'),ack=el('input'),submit=el('button','Révoquer'),msg=el('p');detail.append(el('summary','Révoquer ce rapport'),f);reason.required=true;reason.minLength=3;reason.maxLength=200;ack.type='checkbox';ack.required=true;submit.type='submit';f.append(label('Motif',reason),label('Je confirme la révocation sans suppression de l’archive.',ack),submit,msg);let pending;f.onsubmit=async e=>{e.preventDefault();if(submit.disabled||!f.checkValidity())return;const payload={action:'revoke',report_id:x.id,reason:reason.value.trim(),confirmed:true},key=JSON.stringify(payload);if(pending&&pending.key!==key){msg.textContent='Réessayez avec le même motif.';return;}pending??={key,id:crypto.randomUUID()};submit.disabled=true;try{await post({...payload,requestId:pending.id});pending=null;await load(offset)}catch(err){if(err.definitive)pending=null;msg.textContent=err.message}finally{submit.disabled=false}};box.append(detail);}}body.append(box);}
 const prev=btn('Précédent',()=>load(Math.max(0,offset-50))),next=btn('Suivant',()=>load(d.nextOffset));prev.disabled=offset===0;next.disabled=d.nextOffset==null;body.append(prev,next);
 }catch{if(n===seq)status.textContent='Archives indisponibles. Vérifiez votre accès ou actualisez.'}}
 await load();
}

export async function mountMigrationReadiness(root,{getWriteHeaders,isDirector,select,permissions,canOpen=()=>false}={}){
 const status=el('p'),body=el('div'),refresh=btn('Actualiser les contrôles',()=>load());status.setAttribute('role','status');root.replaceChildren(status,refresh,body);let seq=0;
 async function load(){const n=++seq;refresh.disabled=true;status.textContent='Contrôles en cours…';try{const r=await fetch('/api/admin/finance?section=migration-readiness',{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(n!==seq||!root.isConnected)return;if(!r.ok||!d.success)throw Error();
 status.textContent=d.blockers+' contrôle(s) bloquant(s) · '+d.reviewCount+' contrôle(s) à revoir · '+d.day;
 body.replaceChildren(el('p','Contrôles automatiques des registres actuels. Les résultats ne certifient pas les comptages physiques ni la mise en production.'));
 const work=el('section');work.dataset.auditWork='true';let workLoaded=false;
 async function openWork(){if(!workLoaded){workLoaded=true;await mountReconciliationWork(work,{getWriteHeaders,isDirector,select,onSaved:()=>load()});}work.scrollIntoView?.({block:'start'});}
 const routes={draft:['finance',{auditTab:'statements'},'Examiner le journal'],unbalanced:['finance',{auditTab:'statements'},'Examiner le journal'],future:['finance',{auditTab:'statements'},'Examiner le journal'],egg_negative:['inventory',{},'Examiner le stock'],cash_pending:['cash-register',{},'Examiner les caisses'],cash_open:['cash-register',{},'Examiner les caisses'],central_open:['cash-register',{},'Examiner la caisse'],cash_diff:['cash-register',{},'Examiner le comptage'],cash_missing:['cash-register',{},'Examiner les clôtures'],cash_historical_unverified:['cash-register',{},'Examiner les clôtures'],personal_diff:['cash-register',{},'Examiner les caisses'],bank_entries:['finance',{auditFocus:'bank-matching'},'Vérifier les mouvements non rapprochés'],bank_lines:['finance',{auditFocus:'bank-matching'},'Rapprocher les écritures bancaires'],bank_unallocated:['finance',{auditFocus:'bank-accounts',auditControl:'bank_unallocated'},'Vérifier la ventilation bancaire'],bank_transit:['finance',{auditFocus:'bank-accounts',auditControl:'bank_transit'},'Vérifier les transferts en transit'],cash_transit:['cash-register',{auditTransit:true},'Vérifier les dépôts en transit'],mobile_entries:['finance',{auditTab:'treasury'},'Rapprochement électronique'],mobile_lines:['finance',{auditTab:'treasury'},'Rapprochement électronique'],flock_missing:['production',{},'Examiner le cheptel'],flock_pending:['farm-inputs',{tab:'flock',auditFocus:'flock-valuation'},'Valoriser les mortalités et sorties'],flock_unassigned:['farm-flock',{auditFocus:'flock-housing'},'Vérifier les emplacements'],feed_exceptions:['production',{},'Examiner les consommations'],assets:['finance',{auditTab:'opening'},'Examiner le bilan d’ouverture']};
 const anomalies=el('section');anomalies.append(el('h3','Anomalies à traiter'));
 const format=x=>x.value==null?'Non vérifié':x.unit==='HTG'?money(x.value):String(x.value)+(x.unit==='eggs'?' œufs':x.unit==='hens'?' poules':'');
 function anomaly(title,detail,state,route,local=false){const a=el('article');a.className='erp-report-detail';a.dataset.auditPriority=state==='Bloquant'?'0':state==='Non vérifié'?'1':'2';a.append(el('h4',title),el('p',state+' · '+detail));if(local)a.append(btn('Vérifier les opérations concernées',openWork));else if(route&&typeof select==='function'&&canOpen(route[0]))a.append(btn(route[2],()=>select(route[0],{...route[1],returnToControls:true})));else a.append(el('p','Revue par un collaborateur autorisé nécessaire.'));anomalies.append(a);}
 for(const x of d.rows.filter(x=>x.status!=='clear'))anomaly(x.label,format(x),x.status==='unknown'?'Non vérifié':x.level==='blocker'?'Bloquant':'À revoir',routes[x.id],['posting','egg_unvalued','egg_qty'].includes(x.id));
 const balanceRoutes={'120':['inventory',{},'Examiner le stock'],'121':['farm-inputs',{tab:'depot'},'Examiner les intrants'],'123':['farm-inputs',{tab:'depot'},'Examiner les intrants'],'124':['farm-inputs',{tab:'depot'},'Examiner les intrants'],'130':['farm-inputs',{tab:'orders'},'Examiner les avances fournisseurs'],'201':['finance',{auditTab:'debts'},'Examiner les dettes'],'202':['finance',{auditTab:'payroll'},'Examiner les salaires']};
 for(const x of d.balances.filter(x=>x.difference!==0))anomaly(x.label,'Comptabilité : '+money(x.book)+' · Registre : '+money(x.register)+' · Écart : '+money(x.difference),'Bloquant',balanceRoutes[x.code]);
 for(const card of [...anomalies.querySelectorAll('article[data-audit-priority]')].sort((a,b)=>Number(a.dataset.auditPriority)-Number(b.dataset.auditPriority)))anomalies.append(card);
 if(!d.rows.some(x=>x.status!=='clear')&&!d.balances.some(x=>x.difference!==0))anomalies.append(el('p','Aucune anomalie automatique détectée. Les validations réelles restent nécessaires.'));
 body.append(anomalies,work);
 const clear=el('details');clear.className='erp-report-detail';clear.append(el('summary','Contrôles conformes ('+(d.rows.filter(x=>x.status==='clear').length+d.balances.filter(x=>x.difference===0).length)+')'),table(['Contrôle','Résultat'],d.rows.filter(x=>x.status==='clear').map(x=>[x.label,format(x)])),table(['Compte','Libellé','Écart'],d.balances.filter(x=>x.difference===0).map(x=>[x.code,x.label,money(x.difference)])));body.append(clear);
 const manual=el('details');manual.className='erp-report-detail';manual.append(el('summary','Validations réelles requises'));body.append(manual);
 const list=el('ul');for(const item of d.manualGates)list.append(el('li',item));manual.append(list);
 }catch{if(n===seq)status.textContent='Contrôles indisponibles. Ne pas considérer la migration comme validée.'}finally{if(n===seq)refresh.disabled=false}}
 await load();
}

async function mountReconciliationWork(root,{getWriteHeaders,isDirector,select,onSaved}={}){
 const api='/api/admin/finance?section=reconciliation-work',status=el('p'),body=el('div');status.setAttribute('role','status');root.replaceChildren(el('h3','Traiter les opérations en attente'),status,body);let offset=0,seq=0;
 const kinds={invoice:'Facture',invoice_void:'Annulation de facture',payment:'Règlement',expense:'Dépense'},steps={await_handover:'Attendre la remise réelle (pas de chiffre d’affaires anticipé)',review_void:'Revue annulation nécessaire',automatic_sale:'Comptabilisation automatique programmée',review_sale:'Exception : vérifier les pièces manquantes',review_expense:'Vérifier nature et règlement de la dépense',review_payment:'Vérifier encaissement et compte',review_other:'Revue comptable nécessaire'},movements={production:'Collecte / production',sale:'Sortie vente',loss:'Perte',return:'Retour',adjustment:'Ajustement'};
 async function load(at=0){const n=++seq;status.textContent='Chargement…';try{const r=await fetch(api+'&offset='+at,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(n!==seq||!root.isConnected)return;if(!r.ok||!d.success)throw Error('Dossiers indisponibles.');offset=at;status.textContent=d.postingCount+' écritures en attente · '+d.movementCount+' mouvements non valorisés';
 body.replaceChildren(el('p','Les écritures éligibles sont traitées automatiquement. Seules les exceptions nécessitent une intervention.'),el('h4','Écritures en attente et exceptions'),table(['Date','Référence','Type','Montant','Action nécessaire'],d.postings.map(x=>[x.day,x.source_ref,kinds[x.kind]||x.kind,money(x.amount_centimes),steps[x.next_step]||steps.review_other])));
 const dispositions=Object.fromEntries((d.lifecycle||[]).map(x=>[x.disposition,x.n]));if(d.deferred){const deferred=el('details');deferred.append(el('summary','Factures sans écriture à ce stade · '+(dispositions.await_handover||0)+' en attente de remise · '+(dispositions.void_without_financial_activity||0)+' événements annulés sans activité financière · '+(dispositions.void_fully_refunded||0)+' événements entièrement remboursés'),el('p','Les factures non livrées restent dans le suivi commercial. Les annulations sans encaissement ni reconnaissance et les remboursements intégraux vérifiés restent dans l’historique, sans écriture de vente fictive. Une facture avec activité financière non résolue reste à examiner.'),table(['Date','Référence','Montant','Situation'],d.deferred.map(x=>[x.day,x.source_ref,money(x.amount_centimes),x.disposition==='await_handover'?'Remise à effectuer':x.disposition==='void_fully_refunded'?'Annulation · remboursement intégral vérifié':'Annulation sans activité financière'])));body.append(deferred);}
 const prev=btn('Précédent',()=>load(Math.max(0,offset-100))),next=btn('Suivant',()=>load(d.nextOffset));prev.disabled=offset===0;next.disabled=d.nextOffset==null;body.append(prev,next);
 if(select){const nav=el('div');for(const [key,title] of [['manage-sales','Ventes et factures'],['manage-expenses','Dépenses'],['cash-register','Caisse et dépôts'],['inventory','Inventaire']])nav.append(btn(title,()=>select(key)));body.append(nav);}
 body.append(el('h4','Valorisation séquentielle du stock'),el('p','Quantité valorisée : '+d.valued.quantity+' œufs · Valeur : '+(d.movementCount&&d.valued.quantity===0?'Stock non valorisé':money(d.valued.value_centimes))),table(['Référence','Date','Mouvement','Œufs','Responsable','Contrôle nécessaire'],d.movements.map((x,i)=>[x.reference,localEvent(x.day),movements[x.kind]||x.kind,x.eggs_delta,actorLabel(x),x.period_locked?'Période verrouillée':x.kind==='production'&&!x.has_feed?'Vérifier les consommations alimentaires du jour':x.kind==='production'&&!x.has_cost?'Rapprocher les coûts du compte 122':i?'Après '+d.movements[0].reference:'Examiner les justificatifs ci-dessous'])));
 if(!d.next)return;const m=d.next;body.append(el('p','Premier mouvement : '+m.day+' · '+(movements[m.kind]||m.kind)+' · '+m.eggs_delta+' œufs.'));
 if(m.locked){body.append(el('p','Période verrouillée : correction comptable distincte requise.'));return;}
 const acquisition=m.kind==='production'&&m.eggs_delta>0,withdrawal=['sale','loss'].includes(m.kind)&&m.eggs_delta<0&&m.weighted_cost_centimes!=null;
 if(!acquisition&&!withdrawal){body.append(el('p','Ce mouvement nécessite une politique de valorisation spécifique ou la correction préalable du stock.'));return;}
 body.append(el('p',acquisition?'Coût de production comptabilisé disponible à la date du mouvement : '+money(m.available_centimes):'Coût moyen pondéré calculé : '+money(m.weighted_cost_centimes)));
 if(m.automatic===true){body.append(el('p','Valorisation automatique programmée. Aucune validation manuelle nécessaire.'));return;}
 const proposal=m.production_proposal;
 if(acquisition&&proposal){const reasons={day_in_progress:'La journée de production est encore en cours.',missing_production_evidence:'Déclaration journalière ou consommation tracée manquante.',cost_reconciliation_required:'Les coûts comptabilisés doivent être rapprochés.',missing_posted_cost:'Coût direct comptabilisé indisponible ou incomplet.',prior_allocation_differs:'La répartition précédente nécessite une revue.'};
 const card=el('section');card.className='zp-admin-card';card.append(el('h4','Coût calculé automatiquement'));
 if(proposal.status==='ready')card.append(el('p',money(proposal.cost_centimes)+' pour '+m.eggs_delta+' œufs · '+money(proposal.direct_centimes)+' de coûts directs pour '+proposal.eggs+' œufs du jour.'),el('p','Vérifiez que tous les coûts et toutes les collectes de la journée sont enregistrés avant validation.'));
 else card.append(el('p',reasons[proposal.reason]||'Coût justifié indisponible.'),el('p','Aucun montant ne sera inventé.'));body.append(card);}
 if(!d.canValue||!isDirector||typeof getWriteHeaders!=='function')return;
 const form=el('form'),cost=el('input'),evidence=el('input'),basis=el('input'),ack=el('input'),save=el('button','Valider puis passer au mouvement suivant'),msg=el('p');cost.required=evidence.required=basis.required=ack.required=true;cost.inputMode='decimal';evidence.minLength=basis.minLength=3;evidence.maxLength=basis.maxLength=200;ack.type='checkbox';save.type='submit';msg.setAttribute('role','status');if(withdrawal){cost.value=(m.weighted_cost_centimes/100).toFixed(2);cost.readOnly=true;}else if(proposal?.status==='ready'){cost.value=(proposal.cost_centimes/100).toFixed(2);evidence.value=proposal.evidence_ref;basis.value=proposal.basis;}
 const opening=el('input');opening.type='checkbox';
 if(acquisition&&m.opening_eligible){const explanation=el('p','Stock initial apporté avant le démarrage : débiter le stock d’œufs et créditer le capital, sans vente ni encaissement. Saisir la valeur d’apport justifiée.');form.append(label('Ce mouvement correspond à des œufs déjà disponibles à l’ouverture, et non à la production courante.',opening),explanation);opening.onchange=()=>{if(opening.checked){cost.value='';basis.value='Apport en nature · stock initial d’œufs';save.textContent='Enregistrer l’apport d’ouverture';}else{basis.value='';save.textContent='Valider puis passer au mouvement suivant';}};}
 form.append(label('Valeur totale du mouvement (HTG)',cost),label('Justificatif',evidence),label('Base de valorisation (motiver également un coût nul)',basis),label('Je confirme la valeur réelle et le justificatif de ce mouvement.',ack),save,msg);body.append(form);let pending;
 form.onsubmit=async e=>{e.preventDefault();if(save.disabled||!form.checkValidity())return;try{const match=/^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(cost.value.trim()),amount=match?Number(match[1])*100+Number((match[2]||'').padEnd(2,'0')):NaN;if(!Number.isSafeInteger(amount)||amount<0||acquisition&&!opening.checked&&amount>m.available_centimes||opening.checked&&amount<=0||withdrawal&&amount!==m.weighted_cost_centimes)throw Error('Coût incompatible avec le registre.');const payload={movement_id:m.id,cost_centimes:amount,evidence_ref:evidence.value.trim(),basis:basis.value.trim(),confirmed:true,...(opening.checked?{opening:true,initial_stock_confirmed:true}:{})},key=JSON.stringify(payload);if(pending&&pending.key!==key){msg.textContent='Réessayez la demande précédente avec les mêmes données.';return;}pending??={key,id:crypto.randomUUID()};save.disabled=true;const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');const response=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...payload,requestId:pending.id})}),x=await response.json();if(!response.ok||!x.success){if([400,403,409,413,415].includes(response.status))pending=null;throw Error(x.message||'Valorisation refusée.');}pending=null;msg.textContent='Valorisation enregistrée.';if(onSaved)await onSaved();else await load(offset);}catch(e){msg.textContent=e.message||'Réponse incertaine.'}finally{save.disabled=false}};
 }catch(e){if(n===seq)status.textContent=e.message||'Dossiers indisponibles.'}}
 await load();
}

async function mountOpeningBalances(root,{getWriteHeaders,isDirector=false,select}={}){
 const api='/api/admin/finance?section=opening',status=el('p'),body=el('div');
 status.setAttribute('role','status');root.replaceChildren(el('h3','Bilan d’ouverture'),el('p','Reprise des immobilisations historiques financées par apports en capitaux propres. Aucun encaissement ni décaissement fictif. Les montants historiques, justificatifs et durées doivent être vérifiés avant validation.'),status,body);
 let pending=null,busy=false;
 const displayDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value.slice(8,10)+'/'+value.slice(5,7)+'/'+value.slice(0,4):value||'';
 const readDate=n=>{const value=n.value.trim();if(!value)return '';const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);const iso=m?m[3]+'-'+m[2]+'-'+m[1]:'';if(!iso||!Number.isFinite(Date.parse(iso))||new Date(iso).toISOString().slice(0,10)!==iso||n.max&&iso>n.max)throw Error('Date invalide : utilisez JJ/MM/AAAA, sans dépasser la date du jour.');return iso;};
 const input=(type,value='',max=128)=>{const n=el('input');if(type==='date'){n.type='text';n.value=displayDate(value);n.placeholder='JJ/MM/AAAA';n.pattern='[0-9]{2}/[0-9]{2}/[0-9]{4}';n.maxLength=10;n.dataset.openingDate='true';n.autocomplete='off';n.title='Jour / mois / année (JJ/MM/AAAA)';}else{n.type=type;n.value=value??'';n.maxLength=max;}return n};
 const set=(options,value)=>{const n=selectBox(options);if(value!=null)n.value=value;return n};
 const clean=v=>v.trim().replace(',','.');
 const post=async payload=>{
  const key=JSON.stringify(payload);if(pending&&pending.key!==key)throw Error('Réessayez les mêmes données ou actualisez le dossier pour vérifier la réponse précédente.');
  pending??={key,id:crypto.randomUUID()};const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
  const r=await fetch(api,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify({...payload,requestId:pending.id})}),d=await r.json();
  if(!r.ok||!d.success){if([400,403,409,413,415,422].includes(r.status))pending=null;throw Error(d.message||'Opération refusée. Actualisez le dossier.');}
  pending=null;
 };
 async function load(message=''){
  status.textContent='Chargement…';body.replaceChildren();
  try{const r=await fetch(api,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok||!d.success)throw Error('Dossier indisponible.');if(!root.isConnected)return;
   const draft=d.draft,editable=!d.posted&&d.canWrite&&isDirector&&typeof getWriteHeaders==='function';
   status.textContent=message||(d.posted?'Reprise historique comptabilisée et verrouillée.':draft?'Brouillon enregistré · Lecture seule — aucune écriture comptable créée.':'Aucun dossier historique enregistré.');
   if(draft){
    body.append(cards([['Immobilisations brutes',draft.gross],['Apports identifiés',draft.funding],['Amortissements antérieurs',draft.prior],['Écart brut',draft.gross-draft.funding]]));
    if(draft.issues.length){const list=el('ul');draft.issues.forEach(x=>list.append(el('li',x)));body.append(el('h4','Contrôles à résoudre'),list);}
   }
   const savedView=el('div');
   if(draft){
    const fx=x=>x.currency==='USD'?[x.rate?'Taux : '+x.rate:'HTG payé/reçu : '+(x.actual_htg||'—'),x.fx_source].filter(Boolean).join(' · '):'Sans conversion';
    savedView.append(el('p','Date de reprise : '+(displayDate(draft.day)||'—')),el('h4','Immobilisations historiques'),table(['Désignation','Nature','Montant d’origine','HTG','Mise en service','Durée (mois)','Valeur résiduelle HTG','Amortissements antérieurs','Conversion / source','Justificatif'],draft.assets.map(x=>[x.label,x.account_code==='151'?'Bâtiment':'Équipements',x.original+' '+x.currency,money(x.htg_centimes),displayDate(x.service_day),x.useful_months_input,x.residual,money(x.prior_centimes),fx(x),x.evidence_ref])),el('h4','Apports historiques'),table(['Investisseur','Montant d’origine','HTG','Date','Qualification','Conversion / source','Justificatif'],draft.contributions.map(x=>[x.name,x.original+' '+x.currency,money(x.htg_centimes),displayDate(x.day),x.classification==='capital'?'Capitaux propres confirmés':'À confirmer',fx(x),x.evidence_ref])));
   }
   if(!editable){if(draft)body.append(savedView);if(d.posted)body.append(el('p','Référence : opening:'+d.posted.id));return;}
   let editing=!draft;
   const editor=el('div'),f=el('form'),day=input('date',draft?.day||''),groups={},msg=el('p');day.max=d.day;msg.setAttribute('role','status');
   f.append(label('Date réelle de reprise comptable (JJ/MM/AAAA)',day),el('p','Le coût est exprimé en HTG. Pour une devise USD, renseignez soit le taux historique justifié, soit le montant HTG effectivement payé, et sa source. N’utilisez pas un taux estimatif non vérifié pour valider.'));
   const save=el('button','Enregistrer le brouillon');save.type='submit';const ack=input('checkbox'),approve=btn('Valider et comptabiliser',async()=>{
    if(busy||editing||dirty||!ack.checked||!draft?.ready)return;
    busy=true;approve.disabled=save.disabled=true;
    try{await post({action:'post',revision:d.revision,confirmed:true});await load('Reprise historique comptabilisée. Consultez États financiers et le journal général.');}
    catch(e){msg.textContent=e.message;approve.disabled=editing||dirty||!ack.checked||!draft?.ready;save.disabled=false;}finally{busy=false}
   });let dirty=false;
   const changed=()=>{dirty=true;approve.disabled=true;ack.checked=false;};
   function row(kind,data={}){
    const wrapper=el('fieldset'),title=el('legend',kind==='assets'?'Immobilisation':'Apport investisseur'),controls={},id=data.id||crypto.randomUUID();wrapper.append(title);
    const field=(key,labelText,control)=>{controls[key]=control;wrapper.append(label(labelText,control));return control;};
    if(kind==='assets'){
     field('label','Désignation',input('text',data.label,120));
     field('account_code','Nature',set([['151','Bâtiment / coût de construction attribuable'],['152','Équipements']],data.account_code||'151'));
     const service=field('service_day','Date de mise en service réelle (JJ/MM/AAAA)',input('date',data.service_day));service.max=d.day;
     const months=field('useful_months','Durée d’amortissement approuvée (mois)',input('number',data.useful_months_input??''));months.min='1';months.max='600';months.step='1';
     field('residual','Valeur résiduelle approuvée (HTG)',input('text',data.residual,18)).inputMode='decimal';
    }else{
     field('name','Investisseur / fondateur',input('text',data.name,120));
     const originalDay=field('day','Date réelle de l’apport (JJ/MM/AAAA)',input('date',data.day));originalDay.max=d.day;
     field('classification','Qualification comptable',set([['unconfirmed','À confirmer'],['capital','Capitaux propres confirmés (pas un prêt)']],data.classification||'unconfirmed'));
    }
    const currency=field('currency','Devise originale',set([['HTG','HTG'],['USD','USD']],data.currency||'USD'));
    field('original','Montant original',input('text',data.original,18)).inputMode='decimal';
    const rate=field('rate','Taux historique : HTG pour 1 USD',input('text',data.rate,18));rate.inputMode='decimal';
    const actual=field('actual_htg','OU montant HTG réellement payé / reçu',input('text',data.actual_htg,18));actual.inputMode='decimal';
    const source=field('fx_source','Source du taux ou du montant HTG',input('text',data.fx_source));
    field('evidence_ref','Référence unique du justificatif',input('text',data.evidence_ref));
    const conversion=()=>{const usd=currency.value==='USD';for(const n of [rate,actual,source]){n.parentElement.hidden=!usd;n.disabled=!usd;}if(!usd){rate.value='';actual.value='';source.value='';}};currency.onchange=conversion;conversion();
    if(data.htg_centimes!=null)wrapper.append(el('p','Dernier montant calculé : '+money(data.htg_centimes)));
    wrapper.append(btn('Retirer cette ligne',()=>{groups[kind]=groups[kind].filter(x=>x.id!==id);wrapper.remove();changed();}));
    groups[kind].push({id,read:()=>({id,...Object.fromEntries(Object.entries(controls).map(([k,n])=>[k,n.dataset.openingDate?readDate(n):['original','rate','actual_htg','residual'].includes(k)?clean(n.value):n.value.trim()]))})});
    return wrapper;
   }
   const addActions=el('div');addActions.className='erp-accounting-filter';addActions.setAttribute('role','group');addActions.setAttribute('aria-label','Ajouter une ligne au bilan d’ouverture');f.append(addActions);
   for(const [kind,title,add] of [['assets','Immobilisations historiques','Ajouter une immobilisation'],['contributions','Apports historiques','Ajouter un apport']]){
    groups[kind]=[];const section=el('section'),rows=el('div');section.append(el('h4',title),rows);
    addActions.append(btn(add,()=>{
     if(busy)return;
     if(groups[kind].length>=20){status.textContent='Maximum de 20 lignes pour '+title.toLowerCase()+'.';return;}
     const entry=row(kind);rows.append(entry);changed();
     entry.scrollIntoView({block:'start'});entry.querySelector('input')?.focus({preventScroll:true});
    }));
    for(const x of draft?.[kind]||[])rows.append(row(kind,x));f.append(section);
   }
   f.append(save);if(draft)f.append(btn('Annuler les modifications',()=>{if(busy)return;if(pending){msg.textContent='Réessayez la sauvegarde ou actualisez la page pour vérifier son résultat.';return;}if(!dirty||confirm('Abandonner les modifications non enregistrées ?'))void load();}));f.addEventListener('input',changed);f.addEventListener('change',changed);
   f.onsubmit=async e=>{e.preventDefault();if(busy||!editing)return;busy=true;save.disabled=approve.disabled=true;
    try{await post({action:'save',revision:d.revision,day:readDate(day),assets:groups.assets.map(x=>x.read()),contributions:groups.contributions.map(x=>x.read())});await load('Brouillon enregistré · Lecture seule — contrôles actualisés.');}
    catch(e){msg.textContent=e.message;save.disabled=false;approve.disabled=editing||dirty||!ack.checked||!draft?.ready;}finally{busy=false}
   };
   const approval=el('section');approval.append(el('h4','Validation Direction'),label('Je confirme les justificatifs, la qualification en capitaux propres, la date de reprise et les amortissements antérieurs. Cette validation verrouille le dossier.',ack),approve);
   const showEditor=()=>{editing=true;ack.checked=false;ack.disabled=true;approve.disabled=true;approval.remove();editor.replaceChildren(f);day.focus();status.textContent='Mode modification — enregistrez le brouillon avant de le valider.';msg.textContent='';};
   if(draft){savedView.prepend(btn('Modifier le brouillon',()=>{if(!busy)showEditor();}));editor.append(savedView);}else editor.append(f);
   body.append(editor,msg);ack.disabled=editing||!draft?.ready;approve.disabled=true;ack.onchange=()=>approve.disabled=editing||dirty||!ack.checked||!draft?.ready||busy;if(draft)body.append(approval);
   body.append(el('p','Stocks, créances, dettes et disponibilités initiales : registres dédiés, hors de ce formulaire.'));
  }catch(e){status.textContent=e.message||'Dossier indisponible.';}
 }
 await load();
}
