// Read-only Direction workspace. No command, payment, draft, or storage side effects.
const dayMs=86400000;
const shift=(s,n)=>new Date(Date.parse(s)+n*dayMs).toISOString().slice(0,10);
function month(s,n){
 const [y,m,d]=s.split('-').map(Number);
 return new Date(Date.UTC(y,m-1+n,Math.min(d,new Date(Date.UTC(y,m+n,0)).getUTCDate()))).toISOString().slice(0,10);
}
const money=n=>Number.isSafeInteger(n)?(n/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}).replace(/\s/g,' ')+' HTG':'Non disponible';
const scale=(n,u,v)=>Number((BigInt(n)*BigInt(u)+BigInt(v)/2n)/BigInt(v));
const number=n=>n==null?'Non disponible':n.toLocaleString('fr-FR',{maximumFractionDigits:3});
const sum=(a,fn=x=>x)=>a.reduce((n,x)=>n+fn(x),0);
const iso=d=>d?d.split('-').reverse().join('/'):'Sans date';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
function table(root,title,headers,rows){
 const wrap=el('div');wrap.className='za-scroll';wrap.tabIndex=0;
 const t=el('table');t.append(el('caption',title));
 const head=t.createTHead().insertRow();for(const s of headers){const h=el('th',s);h.scope='col';head.append(h)}
 const b=t.createTBody();
 for(const values of rows){const row=b.insertRow();for(const x of values)row.insertCell().append(x??'—')}
 if(!rows.length){const c=b.insertRow().insertCell();c.colSpan=headers.length;c.textContent='Aucun élément enregistré.'}
 wrap.append(t);root.append(wrap);
}
function link(label,click){const x=el('button',label);x.type='button';x.onclick=click;return x}
export function supply(item,day,window=7,lead=7,safety=7,variation=25){
 if(![window,lead,safety,variation].every(Number.isSafeInteger)||window<1||window>44||lead<0||lead>365||safety<0||safety>365||variation<1)throw Error('Paramètres invalides');
 const used=Array.from({length:2*window},(_,k)=>item.history[shift(day,-k-1)]??0);
 const quantity=sum(used.slice(0,window)),prior=sum(used.slice(window)),average=quantity/window;
 const days=average>0?item.available/average:null;
 const need=Math.max(0,Math.ceil(quantity*(lead+safety)/window)-item.available-item.ordered);
 const cost=!average?null:!need?0:item.bought>0?scale(item.paid,need,item.bought):null;
 const change=prior?100*(quantity-prior)/prior:null;
 return {...item,average,days,empty:days===null||days>36500?null:shift(day,Math.floor(days)),need:average?need:null,cost,change,
   unusual:change!==null&&Math.abs(change)>=variation,low:item.available<=item.threshold&&(item.threshold>0||average>0)||days!==null&&days<=lead+safety};
}
export function commitments(d,until){
 const due=x=>!x.due||x.due<=until;
 const supplier=sum(d.debts.filter(x=>x.kind!=='Salaires'&&due(x)),x=>x.amount);
 const payroll=sum(d.debts.filter(x=>x.kind==='Salaires'&&due(x)),x=>x.amount);
 const orders=sum(d.orders.filter(due),x=>x.amount);
 const cycles=d.investments?.cycles||[];
 const investors=sum(cycles,c=>c.profit+c.capital);
 const reserve=sum(cycles,c=>c.reserve);
 const residual=Math.max(0,d.supplier-sum(d.debts.filter(x=>x.kind!=='Salaires'),x=>x.amount))+Math.max(0,d.salary-payroll);
 const other=Math.max(0,d.tax)+Math.max(0,d.otherDebt)+residual;
 return {supplier,payroll,orders,investors,reserve,other,total:supplier+payroll+orders+investors+other};
}
export const defaultScenarios=[['Prudent',-10,10],['Normal',0,0],['Favorable',10,-5]];
export function project(d,p,scenarios=defaultScenarios){
 const keys=['cases','price','feed','payroll','medicine','transport','upkeep','other','variable','depreciation','hens','works','buffer'];
 if(!keys.every(k=>Number.isSafeInteger(p[k])&&p[k]>=0)||p.price<=0||!scenarios.every(([,a,b])=>[a,b].every(x=>Number.isInteger(x)&&x>=-100&&x<=500)))throw Error('Renseignez les hypothèses. Indiquez zéro uniquement si le poste est sans objet.');
 const recurring=p.feed+p.payroll+p.medicine+p.transport+p.upkeep+p.other;
 return [30,90,180,12,18].flatMap(n=>{
  const months=n<30,until=months?month(d.today,n):shift(d.today,n),u=months?n*30:n;
  const fixed=commitments(d,until);
  return scenarios.map(([scenario,volume,cost])=>{
   const cases=Math.floor(p.cases*u*(100+volume)/3000);
   const sales=cases*p.price,unit=scale(p.variable,100+cost,100);
   const running=scale(recurring,u*(100+cost),3000),depreciation=scale(p.depreciation,u,30);
   const expenses=running+unit*cases+depreciation;
   const accounting=sales-expenses;
   const outflows=running+unit*cases+p.hens+p.works+fixed.total;
   const closing=d.cash+sales-outflows,need=Math.max(0,p.buffer+fixed.reserve-closing);
   const margin=p.price-unit;
   const threshold=base=>base<=0?0:margin<=0?null:Math.ceil(base/margin);
   const breakEven=threshold(running+depreciation);
   const cashCases=threshold(running+p.hens+p.works+fixed.total+fixed.reserve+p.buffer-d.cash);
   const row={scenario,until,label:months?n+' mois':n+' jours',fixed,cases,sales,expenses,accounting,outflows,closing,need,margin,breakEven,
    eggs:breakEven===null?null:breakEven*30,minimum:breakEven===null?null:breakEven*p.price,cashCases};
   if(!Object.values(row).filter(x=>typeof x==='number').every(Number.isSafeInteger))throw Error('Montant hors précision.');
   return row;
  });
 });
}
const reasons={await_day_end:'Coût calculable. La journée reste ouverte pour les autres collectes et distributions.',eligible_completed_day:'Coûts justifiés. Traitement automatique en attente.',date_lock_or_order:'Vérifier la chronologie et les périodes verrouillées.',feed_trace_or_cost_approval:'Vérifier le lot consommé, le coût et les pièces de production.',physical_mismatch:'Quantités collectées et entrées différentes.',clearing_review:'Solde antérieur ou écriture à justifier au compte 122.',cost_or_rounding_review:'Contrôler le coût engagé et les mouvements antérieurs.',no_pending_production:'Examiner les sorties et les ventes correspondantes.'};
export function alerts(d,settings={}){
 const out=[],seen=new Set(),rows=new Map(d.controls.map(x=>[x.id,x]));
 const add=(id,level,origin,impact,task,target='finance',opts={auditTab:'closing'})=>{
  if(!seen.has(id)){seen.add(id);out.push({id,level,origin,impact,task,target,opts})}
 };
 const has=(...ids)=>ids.some(k=>rows.has(k));
 if(has('egg_unvalued','egg_qty')||!d.egg.explained||d.egg.sales_without_proof){
  const bridge=d.egg.explained?'La file explique l’écart de quantité.':'Écart de quantité inexpliqué.';
  add('eggs',d.costReason==='await_day_end'&&d.egg.explained&&!d.egg.sales_without_proof&&!d.egg.previous_days?'En cours':'Bloquant','Œufs · '+d.egg.movements+' mouvement(s) en attente',bridge+' '+(reasons[d.costReason]||'Coût à vérifier.')+(d.egg.sales_without_proof?' Sorties non rapprochées des ventes : '+d.egg.sales_without_proof+'.':''),'Vérifier les coûts','finance',{auditTab:'closing',auditControl:'egg_unvalued'});
 }
 if(has('cash_diff','central_open','cash_missing','cash_historical_unverified')){
  const gap=rows.get('cash_diff')?.value;
  add('cash','Bloquant','Caisse générale · '+(d.cashState.prior_open+d.cashState.today_open)+' ouverte(s)',(rows.has('cash_missing')?'Aucune clôture comptée. ':'')+(rows.has('cash_diff')?(gap==null?'Écart indéterminé.':'Écart constaté de '+money(gap)+'.'):'Vérifier le comptage avant clôture.'),'Compter et clôturer','cash-register',{});
 }
 if(has('bank_lines','bank_entries','bank_unallocated')){
  const n=rows.get('bank_lines')?.value||0,u=rows.get('bank_unallocated')?.value||0,overlap=sum(d.bankOrigin,x=>x.also_unallocated);
  add('bank','Bloquant','Banque · '+n+' ligne(s) à rapprocher',u+' à ventiler, dont '+overlap+' également à rapprocher. Vérifier le relevé et le compte de chaque opération.','Rapprocher le relevé','finance',{auditFocus:'bank-matching'});
 }
 if(has('cash_transit'))add('deposit','Bloquant','Dépôts en transit · '+d.transfers.length,'Fonds hors disponibilités bancaires jusqu’à confirmation sur justificatif.','Vérifier le dépôt','cash-register',{auditTransit:true});
 for(const x of d.controls){
  if(['cash_diff','central_open','cash_missing','cash_historical_unverified','bank_lines','bank_entries','bank_unallocated','cash_transit','egg_unvalued','egg_qty'].includes(x.id))continue;
  const route=({flock_unassigned:['farm-flock',{}],flock_missing:['production',{}],flock_pending:['farm-inputs',{tab:'flock',auditFocus:'flock-valuation'}],cash_pending:['cash-register',{}],cash_open:['cash-register',{}],personal_diff:['cash-register',{}],bank_transit:['finance',{auditFocus:'bank-accounts',auditControl:'bank_transit'}],egg_negative:['inventory',{}],feed_exceptions:['production',{}],assets:['finance',{auditTab:'opening'}],mobile_lines:['finance',{auditTab:'treasury'}],mobile_entries:['finance',{auditTab:'treasury'}]})[x.id]||['finance',{auditTab:'closing',auditControl:x.id}];
  add(x.id,x.level==='blocker'?'Bloquant':'À vérifier',x.label+' · '+(x.value??'Indéterminé'),x.id==='flock_unassigned'?'Répartition du cheptel par bâtiment incomplète.':x.id==='posting'?'Comptabilisation en attente de justification ou d’autorisation.':x.id==='reopened'?'Nouvelle validation de la période requise.':'Solde ou justificatif à contrôler avant la clôture.','Ouvrir le registre',...route);
 }
 for(const b of d.imbalances)add('balance'+b.code,'Bloquant','Compte '+b.code+' · '+b.label,'Écart registre et journal de '+money(b.difference),'Vérifier les soldes');
 if(d.cycleMismatch)add('cycle','Bloquant','Participations','Les écritures de banque ne concordent pas avec les opérations validées.','Vérifier le cycle','investments',{tab:'assign'});
 const horizon=shift(d.today,30);
 const debt=d.debts.filter(x=>x.kind!=='Salaires'&&(!x.due||x.due<=horizon));
 if(debt.length)add('supplier',debt.some(x=>x.due&&x.due<d.today)?'En retard':'À prévoir','Fournisseurs',money(sum(debt,x=>x.amount))+' exigibles sous 30 jours ou sans échéance renseignée.','Consulter les dettes','finance',{auditTab:'supplier-payments'});
 if(d.salary>0)add('salary','À régler','Salaires',money(d.salary)+' restant à régler.','Ouvrir la paie','finance',{auditTab:'payroll'});
 for(const r of d.receivables){
  const days=Math.round((Date.parse(d.today)-Date.parse(r.day))/dayMs);
  if(days>=(settings.delay??30))add('receivable'+r.id,'À relancer','Créance du '+iso(r.day),money(r.amount)+' depuis '+days+' jours. Délai de suivi indicatif.','Ouvrir la vente',r.order_id?'manage-orders':'finance',r.order_id?{id:r.order_id}:{auditTab:'debts'});
 }
 for(const c of d.investments?.cycles||[]){
  const soon=c.due&&c.due<=shift(c.now,30);
  if(c.overpaid||soon||c.gap&&c.status==='funding'||c.capital+c.profit>0||c.status==='settling')add('cycle'+c.id,c.overpaid?'Bloquant':'À suivre',c.name,c.overpaid?'Droits individuels à rapprocher.':c.status==='funding'?'Financement manquant de '+money(c.gap):'Arrêté '+(c.due?iso(c.due):'final')+' · solde autorisé sous contrôle de trésorerie '+money(c.capital+c.profit),'Consulter le cycle','investments',{tab:c.status==='funding'?'cycle':'assign',cycleId:c.id});
 }
 if(d.investments?.docs||d.investments?.contracts)add('docs','À traiter','Correspondance privée',d.investments.docs+' pièce(s) à transmettre et '+d.investments.contracts+' signature(s) à vérifier.','Voir les rappels','investments',{tab:'docs'});
 for(const item of d.stock){
  const s=supply(item,d.today,settings.window,settings.lead,settings.safety,settings.variation);
  if(s.low||s.unusual)add('supply'+s.id,s.low?'À prévoir':'À vérifier',s.name,(s.low?'Seuil de stock atteint. ':'')+(s.unusual?'Variation de consommation de '+number(s.change)+' %.':''),'Examiner le dépôt','farm-depot',{tab:'depot'});
 }
 const prod=d.production.filter(x=>x.hens>0),last=prod.at(-1),hist=prod.slice(-8,-1);
 if(last?.day===shift(d.today,-1)&&hist.length===7&&hist[0].day===shift(d.today,-8)){
  const ratio=sum(hist,x=>x.eggs)/sum(hist,x=>x.hens);
  if(ratio&&last.eggs/last.hens<ratio*(1-(settings.drop??15)/100))add('lay','À vérifier','Ponte du '+iso(last.day),'Baisse du rendement par poule par rapport aux sept jours précédents.','Voir les collectes','production',{});
 }
 const reference=sum(hist,x=>x.deaths);
 if(d.deaths>0&&(hist.length<7||7*d.deaths>reference*(1+(settings.variation??25)/100)))add('mortality','À vérifier','Mortalité du jour',d.deaths+' décès. '+(hist.length<7?'Historique insuffisant pour établir une tendance.':'Hausse sur la moyenne observée.'),'Voir le cheptel','farm-flock',{});
 return out.sort((a,b)=>Number(b.level==='Bloquant')-Number(a.level==='Bloquant'));
}

async function read(){
 const r=await fetch('/api/admin/finance?section=direction-control',{credentials:'same-origin',cache:'no-store'});
 if(!r.ok)throw Error('Service indisponible');
 const d=await r.json();if(!d.success)throw Error('Contrôles indisponibles');return d;
}
function ratios(d){
 const c=d.costs,g=c.cases;
 return [['Coût moyen de production par œuf',money(c.caseCost==null?null:Math.round(c.valued/c.produced))],
  ['Coût moyen de production par caisse de 30',money(c.caseCost)],['Marge brute par caisse vendue',money(c.margin)],
  ['Seuil indicatif de couverture des autres charges',g==null?'Non disponible':number(g)+' caisses · '+number(30*g)+' œufs'],
  ['Chiffre d’affaires correspondant',money(g==null?null:Math.round(g*30*c.sales/c.sold))]];
}
export async function directionReport(){
 const d=await read(),f=commitments(d,shift(d.today,30));
 return [['Historique de production · 30 jours achevés du '+iso(d.from)+' au '+iso(d.until),ratios(d)],
  ...((d.costBatches||[]).length?[['Lots de production et sorties à valoriser · à ce jour',d.costBatches.map(x=>[iso(x.day)+' · '+({production:'Production',sale:'Vente',loss:'Perte',return:'Retour',adjustment:'Ajustement'})[x.kind]+' · '+x.movements+' mouvement(s)',number(x.eggs)+' œufs · '+(x.locked?'Période verrouillée':x.kind==='production'?!x.has_feed?'Alimentation à justifier':!x.has_cost?'Coûts à rapprocher':'Contrôler le coût':x.matched===x.movements?'Vente rapprochée, coût en attente':'Preuve à contrôler')])]]:[]),
  ...(d.controls.length||d.imbalances.length?[['Anomalies à examiner au '+iso(d.today),[...d.controls.map(x=>[x.label,x.status==='unknown'?'Non vérifié':x.level==='blocker'?'Bloquant':'À examiner']),...d.imbalances.map(x=>[x.label||'Écart de solde',money(x.difference)])]]]:[]),
  ['Engagements au '+iso(d.today)+' · à rapprocher',[
   ['Fournisseurs et salaires sous 30 jours ou sans date',money(f.supplier+f.payroll)],
   ['Commandes non livrées sous 30 jours, avances déduites',money(f.orders)],
   ['Droits externes calculés, sous réserve de validation',d.investments?money(f.investors):'Module inactif'],
   ['Dépôts en attente de confirmation',String(d.transfers.length)],
   ['Contrôles restant à examiner',String(d.controls.length+d.imbalances.length)]]]];
}
function parameters(root,settings,apply){
 const f=el('form');f.className='za-grid';
 const values={};
 for(const [key,label,initial,min,max] of [['window','Historique en jours',7,1,44],['lead','Livraison en jours',7,0,365],['safety','Sécurité en jours',7,0,365],['variation','Variation à signaler (%)',25,1,500],['drop','Baisse de ponte (%)',15,1,100],['delay','Relance client en jours',30,1,365]]){
  const l=el('label',label),i=el('input');i.type='number';i.min=min;i.max=max;i.required=true;i.value=settings[key]??initial;l.append(i);f.append(l);values[key]=i;
 }
 const b=el('button','Appliquer les seuils');b.type='submit';f.append(b);root.append(f);
 f.onsubmit=e=>{e.preventDefault();for(const [k,i] of Object.entries(values))settings[k]=i.valueAsNumber;apply()};
}
function budget(root,d,draft){
 root.append(el('h3','Budget prévisionnel en HTG'),el('p','Hypothèses mensuelles sur 30 jours. Les valeurs proposées reprennent les 30 jours terminés et le tarif ERP. Vérifiez les postes sans historique. Les scénarios restent sur cet écran, sans écriture ni ordre de paiement.'));
 const f=el('form'),out=el('div'),errors=el('p');f.className='za-grid';errors.setAttribute('role','status');
 const title=t=>{const h=el('strong',t);h.className='za-wide';f.append(h)};
 const inputs={};
 function field(k,label,value,integer=false,min=0,max=1000000000){
  const l=el('label',label),i=el('input');i.name=k;i.type='number';i.required=true;i.min=min;i.max=max;i.step=integer?1:0.01;
  i.value=draft[k]??(value==null?'':integer?value:value/100);
  i.oninput=()=>{draft[k]=i.value;out.replaceChildren();errors.textContent='Hypothèses modifiées. Relancez le calcul.'};
  inputs[k]=i;l.append(i);f.append(l);
 }
 field('cases','Caisses vendues sur 30 jours',d.costs.sold>0&&d.costs.sold%30===0?d.costs.sold/30:null,true,0,1000000);
 field('price','Prix par caisse',d.price,false,0.01);
 for(const [k,l] of [['feed','Alimentation'],['payroll','Salaires'],['medicine','Médicaments et vaccins'],['transport','Transport'],['upkeep','Entretien'],['other','Autres dépenses courantes'],['depreciation','Amortissements sans décaissement'],['variable','Coût supplémentaire par caisse']])field(k,l,d.costs[k]);
 title('Montants ponctuels dès le premier mois, hors commandes et dettes déjà enregistrées');
 field('hens','Achats de poules');field('works','Équipements et travaux');field('buffer','Trésorerie minimale à conserver');
 for(const [name,v,c] of defaultScenarios){
  title(name+' · variation par rapport au budget');
  field('v'+name,'Volume vendu (%)',v,true,-100,500);field('c'+name,'Dépenses courantes (%)',c,true,-100,500);
 }
 const b=el('button','Calculer les prévisions');b.type='submit';f.append(b);root.append(f,errors,out);
 f.onsubmit=e=>{
  e.preventDefault();out.replaceChildren();errors.textContent='';
  try{
   const p=Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.step==='1'?i.valueAsNumber:Math.round(i.valueAsNumber*100)]));
   const rows=project(d,p,defaultScenarios.map(([name])=>[name,p['v'+name],p['c'+name]]));
   out.append(el('p','Simulation de gestion avant impôts. Ventes encaissées à la livraison et dépenses courantes payées sur la période. Les achats durables affectent la trésorerie. Seuls leurs amortissements entrent dans les charges. Ne reprenez aucun poste deux fois.'));
   table(out,'Activité et financement · soldes cumulés',['Horizon','Scénario','Recettes','Charges','Résultat','Sorties','Trésorerie finale','Besoin final'],rows.map(x=>[x.label,x.scenario,...[x.sales,x.expenses,x.accounting,x.outflows,x.closing,x.need].map(money)]));
   table(out,'Seuils en caisses de 30 œufs',['Horizon','Scénario','Marge sur coût variable','Caisses au seuil comptable','Œufs','Recettes minimales','Caisses pour la trésorerie'],rows.map(x=>[x.label,x.scenario,money(x.margin),number(x.breakEven),number(x.eggs),money(x.minimum),number(x.cashCases)]));
   table(out,'Engagements pris en compte une seule fois par horizon',['Au','Fournisseurs','Salaires dus','Commandes nettes','Droits externes','Autres dettes','Réserve conservée'],rows.filter(x=>x.scenario==='Normal').map(({until,fixed:x})=>[iso(until),...[x.supplier,x.payroll,x.orders,x.investors,x.other,x.reserve].map(money)]));
   out.append(el('p','Base de départ comptable à rapprocher de '+money(d.cash)+'. Les dettes sans date et les droits déjà calculés sont intégrés dès le premier mois. Les créances, les apports futurs et les distributions non arrêtées sont exclus. Les avances clients restent à honorer. Le besoin en fin de période ne mesure pas le pic de trésorerie en cours de période.'));
   out.append(el('p','Seuil comptable = charges mensuelles cumulées et amortissements divisés par la marge sur coût variable. Le seuil de trésorerie couvre les sorties, les réserves et le minimum souhaité après déduction du solde initial. Une marge insuffisante peut rendre le seuil inaccessible. Les fonds affectés aux cycles restent réservés à leur destination.'));
   errors.textContent='Trois scénarios calculés pour cinq horizons.';out.scrollIntoView?.({block:'start'});
  }catch(e){errors.textContent=e.message}
 };
}
export async function mountDirection(root,select){
 const box=el('details'),head=el('summary','Centre de contrôle de la Direction'),nav=el('div'),panel=el('div');
 box.className='za-control';nav.className='za-tabs';box.append(head,nav,panel);root.replaceChildren(box);
 const settings={},draft={};let d,page='alerts';
 async function load(){
  nav.replaceChildren();panel.replaceChildren(el('p','Vérification des soldes…'));
  try{d=await read();if(root.isConnected)draw()}
  catch{head.textContent='Centre de contrôle de la Direction · indisponible';panel.replaceChildren(link('Réessayer',load))}
 }
 function draw(){
  const a=alerts(d,settings);
  head.textContent='Centre de contrôle de la Direction · '+a.length+' point(s) à examiner';
  nav.replaceChildren();panel.replaceChildren();
  for(const [key,label] of [['alerts','Suivi'],['ratios','Coûts et engagements'],['supply','Approvisionnements'],['budget','Budget']]){
   const b=link(label,()=>{page=key;draw()});b.setAttribute('aria-pressed',String(page===key));nav.append(b);
  }
  nav.append(link('Actualiser les données',load));
  if(page==='budget')return budget(panel,d,draft);
  if(page==='alerts'){
   table(panel,'Situation au '+iso(d.today),['Priorité','Origine','Incidence','Action'],a.map(x=>[x.level,x.origin,x.impact,link(x.task,()=>select(x.target,x.opts))]));
   if(d.bank.length){
    table(panel,'Écritures bancaires à vérifier · 50 premières lignes',['Date','Origine','Montant','Compte','Relevé'],d.bank.map(x=>[iso(x.day),x.reference,money(x.amount),x.unassigned?link('Affecter',()=>select('finance',{auditFocus:'bank-accounts'})):'Affecté',x.unmatched?link('Rapprocher',()=>select('finance',{auditFocus:'bank-matching'})):'Rapproché']));
   }
   if(d.transfers.length)table(panel,'Dépôts non confirmés',['Jour','Justificatif','Montant'],d.transfers.map(x=>[iso(x.day),x.reference,money(x.amount)]));
   if(d.pending.length)table(panel,'Comptabilisation en attente',['Origine','Nombre','Depuis'],d.pending.map(x=>[x.kind,x.n,iso(x.oldest)]));
   panel.append(el('p','Les seuils de suivi peuvent être ajustés dans Approvisionnements.'));
  }
  if(page==='ratios'){
   const x=commitments(d,shift(d.today,30));
   table(panel,'Soldes comptables au '+iso(d.today)+' · sous réserve des contrôles',['Rubrique','Solde'],[['Capital social enregistré',d.capital],['Actif net des dettes',d.net],['Trésorerie comptabilisée',d.cash],['Clients à encaisser',d.receivable],['Passif exigible et engagements comptabilisés',d.liabilities],['Dont avances clients',d.advances],['Dont participations externes au compte 211',d.external],['Sorties à prévoir sur 30 jours, hors charges futures',x.total]].map(([k,v])=>[k,money(v)]));
   table(panel,'Du '+iso(d.from)+' au '+iso(d.until),['Indicateur','Valeur'],ratios(d));
   panel.append(el('p','Le coût moyen repose sur les entrées de production valorisées. La marge correspond aux ventes d’œufs diminuées du coût des sorties. Le seuil suppose une marge constante et les autres charges inchangées. Les séries incomplètes restent sans estimation.'));
   table(panel,'Engagements et commandes non livrées',['Objet','Référence','Échéance','Solde'],[...d.debts,...d.orders.map(x=>({...x,kind:'Commande · '+x.kind}))].map(x=>[x.kind,x.reference,iso(x.due),money(x.amount)]));
   if(d.investments){
    table(panel,'Résultats affectés aux cycles',['Cycle','Arrêté prévu','Capital mobilisé','Résultat','Rentabilité','Prévision à date','Écart','Capital dû','Bénéfices dus'],d.investments.cycles.map(c=>[link(c.name,()=>select('investments',{tab:'assign',cycleId:c.id})),iso(c.due),money(c.raised),money(c.result)+(c.result!=null&&!c.reviewed?' (provisoire)':''),c.raised&&c.result!=null?number(100*c.result/c.raised)+' %':'—',money(c.planned),money(c.discrepancy),money(c.capital),money(c.profit)]));
    panel.append(el('p','Rentabilité sur le capital mobilisé. Prévision centrale d’exploitation au prorata du temps, hors achat initial du cheptel et revente finale. Seuls les droits arrêtés sont repris, sous réserve de la trésorerie vérifiée.'));
   }
  }
  if(page==='supply'){
   parameters(panel,settings,draw);
   const data=d.stock.map(x=>supply(x,d.today,settings.window,settings.lead,settings.safety,settings.variation));
   const units=(x,v)=>v==null?'—':number(v/1000)+' '+x.unit;
   table(panel,'Préparation des achats',['Article','Disponible','Par jour','Autonomie (j)','Rupture estimée','En commande','À commander','Coût estimé','Variation'],data.map(x=>[x.name,units(x,x.available),units(x,x.average||null),number(x.days),x.empty?iso(x.empty):'—',units(x,x.ordered),units(x,x.need),money(x.cost),x.change==null?'—':number(x.change)+' %']));
   panel.append(el('p','Moyenne des sorties enregistrées sur les jours terminés, jours sans sortie inclus. Comparaison avec la période précédente. La rupture suppose le stock utilisable actuel, sans nouvelle livraison. La proposition déduit les commandes ouvertes et utilise le prix moyen pondéré des achats. Vérifier les péremptions et les dates de livraison. Aucun envoi automatique. Paramètres limités à cette consultation.'));
   panel.append(link('Consulter les commandes',()=>select('farm-inputs',{tab:'orders'})));
  }
 }
 await load();
}
