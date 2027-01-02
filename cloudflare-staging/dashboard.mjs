const money=new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG',currencyDisplay:'code'}),number=new Intl.NumberFormat('fr-HT',{maximumFractionDigits:2});
const metricLabels={revenue_centimes:'Chiffre d’affaires comptabilisé',received_centimes:'Flux clients net (encaissements moins sorties)',customer_inflows_centimes:'Entrées de fonds clients',customer_outflows_centimes:'Sorties de fonds clients',accounted_expense_centimes:'Dépenses comptabilisées',cogs_centimes:'Coût des ventes comptabilisé',recorded_gross_centimes:'Résultat brut enregistré',recorded_result_centimes:'Résultat net enregistré',recorded_gross_margin_pct:'Marge brute enregistrée',recorded_net_margin_pct:'Marge nette enregistrée',production_days:'Jours de production enregistrés',eggs:'Œufs produits',rejected:'Œufs rejetés',laying_rate:'Taux de ponte pondéré',feed_grams:'Aliments consommés (kg)'};
const currentLabels={physical_eggs:'Stock physique (œufs)',reserved_eggs:'Œufs réservés',available_eggs:'Œufs disponibles',available_cartons:'Caisses complètes disponibles (30 œufs)',available_loose_eggs:'Œufs disponibles hors caisse complète (équivalent théorique)',valued_stock_eggs:'Quantité valorisée',egg_case_price_centimes:'Prix de vente par caisse',egg_commercial_stock_centimes:'Valeur commerciale du stock d’œufs',recorded_stock_value_centimes:'Valeur comptabilisée des œufs',recorded_inventory_value_centimes:'Valeur comptabilisée des stocks (total)',feed_stock_centimes:'Valeur des aliments et compléments',medicine_stock_centimes:'Valeur des médicaments et vaccins',other_input_stock_centimes:'Valeur des autres intrants',outstanding_centimes:'Créances clients ouvertes',supplier_debt_centimes:'Dettes fournisseurs'};
const legacyLabels={revenue_centimes:'Chiffre d’affaires',received_centimes:'Flux clients net (encaissements moins sorties)',customer_inflows_centimes:'Entrées de fonds clients',customer_outflows_centimes:'Sorties de fonds clients',expense_centimes:'Dépenses enregistrées',eggs_available:'Stock (œufs)',outstanding_centimes:'Créances clients',eggs:'Dernière production (œufs)',laying_rate:'Taux de ponte',feed_grams:'Aliments (kg)',profit_centimes:'Résultat net'};
const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
const format=(key,v)=>Object.is(v,-0)?format(key,0):typeof v!=='number'||!Number.isFinite(v)?'Non disponible':key.endsWith('_centimes')?money.format(v/100):key.endsWith('_pct')||key==='laying_rate'?number.format(v)+' %':key==='feed_grams'?number.format(v/1000):number.format(v);
function list(labels,data){const dl=el('dl');for(const [key,label] of Object.entries(labels))dl.append(el('dt',label),el('dd',format(key,data?.[key])));return dl;}
function table(columns,rows){if(!Array.isArray(rows)||!rows.length)return el('p','Aucun enregistrement sur cette période.');const table=el('table'),head=table.createTHead().insertRow();for(const [,label] of columns){const th=el('th',label);th.scope='col';head.append(th);}const body=table.createTBody();for(const row of rows){const tr=body.insertRow();for(const [key] of columns)tr.insertCell().textContent=['period','classification','category','day','item_name'].includes(key)?String(row[key]??'—'):format(key,row[key]);}const wrap=el('div');wrap.style.overflowX='auto';wrap.append(table);return wrap;}
function isoDate(d){return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(d);}
function cards(items,data){const grid=el('div');grid.className='erp-kpis';for(const [key,label] of items){const card=el('article');card.append(el('p',label),el('strong',format(key,data?.[key])));grid.append(card)}return grid;}
function details(title,...children){const panel=el('details');panel.className='erp-report-detail';panel.append(el('summary',title),...children);return panel;}
const displayDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('/'):v||'—';
const profitabilityExpenseLabels={cost_of_sales:'Coût des ventes',losses:'Pertes comptabilisées',production_expenses:'Autres dépenses de production',operating_expenses:'Dépenses d’exploitation hors production',depreciation:'Amortissements comptabilisés',interest:'Intérêts',taxes:'Impôts et taxes',other_expenses:'Autres dépenses'};
const profitIssueLabels={accounting_controls:'Écritures en attente, mouvements non valorisés ou écart comptable à résoudre',missing_expenses:'Aucune dépense comptabilisée pour les ventes de cette période',missing_cost_of_sales:'Coût des ventes non comptabilisé',expense_reconciliation:'Ventilation des dépenses non rapprochée'};
function eggCostNote(data){
 const p=data.egg_cost_projection;
 if(p?.state==='projected')return 'Le coût des ventes est calculé au coût moyen pondéré des œufs livrés. Le calcul évolue avec les collectes et les consommations enregistrées avant la comptabilisation automatique.';
 return ({
  production:'Le coût de production ne peut pas être confirmé avec les consommations et les charges enregistrées. Le calcul reprend dès que les données concordent.',
  recognition:'Les sorties d’œufs et les ventes comptabilisées ne concordent pas encore. Le rapprochement est automatique dès que la remise et la facture sont confirmées.',
  balance:'Les quantités ou les valeurs du stock ne concordent pas avec les écritures. Le calcul est suspendu pour éviter un résultat erroné.',
  backlog:'Plusieurs opérations restent à traiter dans l’ordre des mouvements de stock. Le calcul sera actualisé après le traitement automatique.',
  scheduled:'La comptabilisation automatique des mouvements de stock est en attente.',
  restricted:'Un mouvement concerne une période verrouillée, une date future ou une séquence comptable incohérente.',
  unsupported:'Un retour ou un ajustement de stock nécessite une vérification de sa valeur d’origine.',
  refresh:'Le calcul automatique n’a pas pu être confirmé lors de cette actualisation.'
 })[p?.reason]||'Le coût des ventes est calculé automatiquement à partir des sorties et des coûts enregistrés. Les données disponibles ne permettent pas encore de confirmer le montant.';
}
function withEggCosts(data){
 const p=data.egg_cost_projection,m=data.metrics;
 if(p?.state!=='projected')return m;
 const revenue=m.revenue_centimes,gross=Number.isSafeInteger(revenue)?revenue-p.cogs_centimes:null;
 const margin=n=>Number.isSafeInteger(n)&&revenue>0?Math.round(n/revenue*10000)/100:null;
 return {...m,cogs_centimes:p.cogs_centimes,accounted_expense_centimes:p.expense_centimes,
  recorded_result_centimes:p.result_centimes,recorded_gross_centimes:Number.isSafeInteger(gross)?gross:null,
  recorded_gross_margin_pct:margin(gross),recorded_net_margin_pct:margin(p.result_centimes)};
}
function profitStatus(p){return p?.period_status==='incomplete'?'Non calculable — données comptables incomplètes':p?.period_status==='provisional'?'Résultat enregistré provisoire, non certifié':'Aucun résultat disponible';}
function profitabilityPanel(data){
 const p=data.profitability,section=el('section');section.append(el('h3','Rentabilité et suivi de l’investissement'));
 if(!p){section.append(el('p','Indicateurs indisponibles sur cette version du serveur.'));return section;}
 const m=data.metrics||{},breakdown=p.period_expense_breakdown;
 section.append(el('h4','Résultat de la période sélectionnée'),cards([['revenue_centimes','Chiffre d’affaires comptabilisé'],['cogs_centimes','Coût des ventes'],['recorded_gross_centimes','Résultat brut enregistré'],['accounted_expense_centimes','Total des dépenses (coût des ventes inclus)'],['recorded_result_centimes','Bénéfice / perte net enregistré'],['recorded_net_margin_pct','Marge nette']],m));
 if(breakdown){const entries=Object.entries(profitabilityExpenseLabels).map(([key,label])=>({category:label,amount_centimes:breakdown[key]}));section.append(details('Ventilation des dépenses comptabilisées — sans double comptage',table([['category','Nature de la dépense'],['amount_centimes','Montant HTG']],entries)));}
 else section.append(el('p','Ventilation non disponible ou non rapprochée.'));
 if(Number.isSafeInteger(data.egg_cost_projection?.result_centimes))section.append(el('p','Résultat estimé avant comptabilisation automatique du stock.'));
 else section.append(el('p',profitStatus(p)));
 if(p.period_status==='incomplete'&&!Number.isSafeInteger(data.egg_cost_projection?.result_centimes)){const ul=el('ul');for(const issue of p.period_issues||[])ul.append(el('li',profitIssueLabels[issue]||'Contrôle comptable à résoudre'));section.append(ul,el('p','Le résultat net, les marges et les séries de bénéfices sont masqués tant que les contrôles nécessaires ne sont pas satisfaits. Les dépenses affichées, si disponibles, restent partielles.'));}
 if(m.invalid_laying_days>0)section.append(el('p','Production : '+m.invalid_laying_days+' jour(s) avec effectif ou collecte incohérents. Taux de ponte non calculable.'));
 section.append(el('h4','Bénéfices cumulés depuis la reprise comptable'));
 if(p.status==='incomplete'&&p.opening){section.append(cards([['initial_capital_centimes','Capital historique comptabilisé']],p.opening),el('p','Capital confirmé le '+displayDay(p.opening.day)+'. Bénéfice cumulé, progression et dates de seuil non calculables jusqu’à résolution des contrôles comptables.'));return section;}
 if(p.status!=='recorded'||!p.opening){section.append(el('p',p.status==='awaiting_opening'?'Bilan d’ouverture non comptabilisé : le capital de référence et le seuil restent indisponibles.':'Capital de référence ou résultats non rapprochés.'));return section;}
 const o=p.opening;
 section.append(el('p','Depuis le '+displayDay(o.day)+' jusqu’au '+displayDay(p.as_of)+' · indépendant du filtre de période.'));
 section.append(cards([['initial_capital_centimes','Capital historique comptabilisé'],['cumulative_net_centimes','Bénéfice / perte net cumulé'],['remaining_profit_target_centimes','Écart restant au seuil'],['profit_to_capital_pct','Bénéfice cumulé / capital historique']],o));
 const progress=el('progress');progress.max=100;progress.value=Math.max(0,Math.min(100,o.profit_to_capital_pct??0));progress.setAttribute('aria-label','Progression du bénéfice cumulé vers le capital historique');section.append(el('p','Progression du résultat net cumulé vers le seuil du capital historique'),progress);
 section.append(el('p',o.recorded_days===0?'Aucun mouvement de résultat comptabilisé depuis la reprise.':o.cumulative_net_centimes>0?'Résultat cumulé positif.':o.cumulative_net_centimes<0?'Résultat cumulé déficitaire.':'Résultat cumulé nul.'));
 section.append(el('p','Premier cumul positif enregistré : '+displayDay(o.first_positive_day)),el('p','Premier seuil historique atteint : '+displayDay(o.first_profit_target_day)),el('p',o.profit_target_met?'Le bénéfice cumulé enregistré atteint ou dépasse le capital historique.':'Le bénéfice cumulé enregistré reste inférieur au capital historique.'));
 if(o.surplus_over_target_centimes>0)section.append(el('p','Excédent de bénéfice au-delà du seuil : '+format('surplus_over_target_centimes',o.surplus_over_target_centimes)));
 section.append(el('p','Indicateur de rentabilité comptable provisoire : ne mesure ni le remboursement effectif des investisseurs ni la trésorerie disponible. Les nouveaux apports, dividendes et investissements futurs ne modifient pas ce seuil historique. Aucun versement automatique.'));
 return section;
}

function overviewTile(tone,icon,title,value,caption){
 const card=el('article');card.className='zp-overview-tile';card.dataset.tone=tone;
 const mark=el('span');mark.className='zp-overview-icon';mark.setAttribute('aria-hidden','true');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
 const paths={sales:['M4 7h16l1 14H3L4 7Z','M8 8V6a4 4 0 0 1 8 0v2'],production:['M12 3c-4 0-8 7-8 12a8 8 0 0 0 16 0c0-5-4-12-8-12Z'],stock:['m12 3 9 5-9 5-9-5 9-5Z','M3 8v8l9 5 9-5V8','M12 13v8'],cash:['M3 7a9 4 0 1 0 18 0 9 4 0 1 0-18 0','M3 7v5a9 4 0 0 0 18 0V7','M3 12v5a9 4 0 0 0 18 0v-5']};
 for(const d of paths[icon]||[]){const p=document.createElementNS(ns,'path');p.setAttribute('d',d);svg.append(p);}mark.append(svg);
 const body=el('div');body.append(el('p',title),el('strong',value),el('small',caption));card.append(mark,body);return card;
}
function productionSalesChart(trends){
 const card=el('article');card.className='erp-chart-card zp-overview-combined-chart';card.append(el('h3','Évolution des ventes et de la production'));
 const rows=Array.isArray(trends)?trends:[],sales=rows.map(r=>r.revenue_centimes),eggs=rows.map(r=>r.eggs);
 const amounts=sales.filter(Number.isFinite),counts=eggs.filter(Number.isFinite);
 if(!amounts.length&&!counts.length){card.append(el('p','Aucune série disponible pour cette période.'));return card;}
 const ns='http://www.w3.org/2000/svg',n=(tag,a={},t)=>{const x=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(a))x.setAttribute(k,String(v));if(t!==undefined)x.textContent=t;return x};
 const svg=n('svg',{viewBox:'0 0 680 270',role:'img','aria-label':'Chiffre d’affaires en HTG et production en œufs, axes distincts'});
 const left=85,right=610,top=23,bottom=225,width=right-left,step=width/Math.max(rows.length,1);
 const low=Math.min(0,...amounts),high=Math.max(0,...amounts),span=high-low||1,eggMax=Math.max(1,...counts);
 const sy=v=>bottom-(v-low)/span*(bottom-top),ey=v=>bottom-v/eggMax*(bottom-top),xx=i=>left+step*(i+.5);
 for(let i=0;i<=4;i++){const y=bottom-i*(bottom-top)/4;svg.append(n('line',{x1:left,x2:right,y1:y,y2:y,stroke:'#e4e9e6'}));if(amounts.length)svg.append(n('text',{x:left-8,y:y+4,'text-anchor':'end','font-size':11,fill:'#52665b'},number.format((low+i*span/4)/100)));if(counts.length)svg.append(n('text',{x:right+8,y:y+4,'font-size':11,fill:'#52665b'},number.format(i*eggMax/4)));}
 rows.forEach((r,i)=>{if(Number.isFinite(r.revenue_centimes)){const y=sy(r.revenue_centimes),zero=sy(0),w=Math.min(40,step*.68);svg.append(n('rect',{x:xx(i)-w/2,y:Math.min(y,zero),width:w,height:Math.abs(zero-y),rx:Math.min(4,w/4),fill:'#359968'}));}if(i===0||i===rows.length-1||i%Math.max(1,Math.ceil(rows.length/5))===0){svg.append(n('text',{x:xx(i),y:245,'text-anchor':'middle','font-size':10,fill:'#52665b'},String(r.period??'').slice(5)||String(r.period??'')));}});
 let segment=[];const flush=()=>{if(segment.length>1)svg.append(n('polyline',{points:segment.join(' '),fill:'none',stroke:'#d29b20','stroke-width':2.8,'stroke-linecap':'round','stroke-linejoin':'round'}));segment=[]};
 rows.forEach((r,i)=>{if(!Number.isFinite(r.eggs)||r.eggs<0){flush();return;}segment.push(xx(i)+','+ey(r.eggs));});flush();
 rows.forEach((r,i)=>{if(Number.isFinite(r.eggs)&&r.eggs>=0)svg.append(n('circle',{cx:xx(i),cy:ey(r.eggs),r:3,fill:'#fff',stroke:'#d29b20','stroke-width':2}));});
 const legend=el('div');legend.className='erp-chart-legend';if(amounts.length){const a=el('span','Ventes · HTG (axe gauche)');a.className='erp-legend-sales';legend.append(a);}if(counts.length){const b=el('span','Production · œufs (axe droit)');b.className='erp-legend-profit';legend.append(b);}card.append(svg,legend);return card;
}

// Independent read-only dashboard requests share one abort signal. Keep the
// procurement-first/depot-fallback policy and fresh reads (no data cache).
export async function dashboardSupplement(data,{canReadProduction=false,modules,signal,fetcher=fetch,shouldStop=()=>false}={}){
 const read=async(path,check)=>{if(signal?.aborted||shouldStop())return null;try{const r=await fetcher(path,{credentials:'same-origin',cache:'no-store',signal});if(!r.ok)return null;const v=await r.json();return check(v)?v:null;}catch{return null;}};
 const dailyTask=(async()=>{if(data.today)return data.today;if(data.today===null&&data.scope==='selected_period')return null;if(!canReadProduction)return null;const j=await read('/api/admin/production',v=>v.success&&Array.isArray(v.records));return j?.records.find(r=>r.day===isoDate(new Date()))||null;})();
 const stockTask=(async()=>{const check=v=>v.success===true&&Array.isArray(v.items);let procurement=null,depot=null;
  if(modules?.has('farm-inputs')){procurement=await read('/api/admin/farm-inputs?view=dashboard',check);depot=procurement;}
  if(canReadProduction&&!depot)depot=await read('/api/admin/farm-inputs?view=depot',check);
  return {depot,procurement};
 })();
 const [daily,{depot,procurement}]=await Promise.all([dailyTask,stockTask]);
 return {daily,depot,procurement};
}

export async function renderDashboard(container,endpoint='/api/admin/dashboard',{select,modules,direction=false,canReadProduction=false,charts,permissions=new Set()}={}){
 const origin=container.ownerDocument.defaultView.location.origin;const url=new URL(endpoint,origin);if(url.origin!==origin)throw Error('invalid origin');
 const heading=el('h2','Tableau de bord'),form=el('form'),from=el('input'),to=el('input'),group=el('select'),submit=el('button','Actualiser'),status=el('p','Chargement…'),content=el('section');
 from.type=to.type='date';from.required=to.required=true;const now=new Date();to.value=isoDate(now);from.value=to.value.slice(0,7)+'-01';
 for(const [key,label] of [['day','Jour'],['week','Semaine (lundi)'],['month','Mois'],['quarter','Trimestre'],['year','Année']]){const option=el('option',label);option.value=key;group.append(option);}group.value='day';submit.type='submit';
 for(const [label,input] of [['Du',from],['Au',to],['Regroupement',group]]){const l=el('label',label);l.append(input);form.append(l);}const preset=el('select');for(const [v,t] of [['today','Aujourd’hui'],['monday','Cette semaine'],['7','7 derniers jours'],['14','14 derniers jours'],['30','30 derniers jours'],['month','Ce mois-ci'],['quarter','Ce trimestre'],['year','Cette année'],['custom','Période personnalisée']]){const o=el('option',t);o.value=v;preset.append(o)}preset.value='month';const pl=el('label','Période');pl.append(preset);form.prepend(pl);preset.onchange=()=>{if(preset.value==='custom')return;const end=isoDate(new Date()),dt=new Date(end+'T12:00:00Z');to.value=end;const v=preset.value;if(v==='today')from.value=end;else if(v==='monday'){dt.setUTCDate(dt.getUTCDate()-(dt.getUTCDay()+6)%7);from.value=dt.toISOString().slice(0,10)}else if(v==='7'||v==='14'||v==='30'){dt.setUTCDate(dt.getUTCDate()-Number(v)+1);from.value=dt.toISOString().slice(0,10)}else if(v==='month')from.value=end.slice(0,7)+'-01';else if(v==='quarter')from.value=end.slice(0,4)+'-'+String(Math.floor(dt.getUTCMonth()/3)*3+1).padStart(2,'0')+'-01';else from.value=end.slice(0,4)+'-01';group.value=v==='year'?'month':'day';load()};from.onchange=to.onchange=()=>{preset.value='custom'};form.append(submit);status.setAttribute('role','status');container.classList.add('dashboard-report','zp-dashboard-v2');const masthead=el('header');masthead.className='zp-dashboard-masthead';const intro=el('div');intro.append(heading,status);masthead.append(intro,form);container.replaceChildren(masthead,content);content.className='zp-dashboard-overview';
 let controller,lastSuccess=null,disposed=false,lastSnapshot=null;
 const clock=new Intl.DateTimeFormat('en-US',{timeStyle:'medium',timeZone:'America/Port-au-Prince',hourCycle:'h23'});
 async function load(automatic=false){if(from.value>to.value){status.textContent='La date de début doit précéder la date de fin.';return;}controller?.abort();controller=new AbortController();const signal=controller.signal;submit.disabled=true;if(!automatic||!lastSuccess)status.textContent='Chargement…';const detailStates=new Map([...content.querySelectorAll('details')].map(d=>[d.querySelector('summary')?.textContent,d.open]));
  const report=new URL(url);report.searchParams.set('from',from.value);report.searchParams.set('to',to.value);report.searchParams.set('group',group.value);report.searchParams.delete('format');
  try{const response=await fetch(report,{credentials:'same-origin',cache:'no-store',signal});if(!response.ok)throw Error('unavailable');const data=await response.json();if(data.success!==true||data.currency!=='HTG'||!data.metrics)throw Error('invalid response');if(signal.aborted)return;
   if(automatic&&container.ownerDocument.querySelector('dialog[open]'))return;
   if(data.scope!=='selected_period'){status.textContent='Filtres non pris en charge par cette version du serveur. Cumul historique uniquement.';content.replaceChildren();content.append(list(legacyLabels,{...data.metrics,profit_centimes:data.profit_centimes}));return;}
   lastSuccess=new Date();status.textContent=periodName(data.period.from,data.period.to)+' · Actualisé à '+clock.format(lastSuccess)+' (Haïti) · Résultats provisoires, non certifiés.';
   const {daily,depot,procurement}=await dashboardSupplement(data,{canReadProduction,modules,signal,shouldStop:()=>automatic&&!!container.ownerDocument.querySelector('dialog[open]')});
   if(signal.aborted||automatic&&container.ownerDocument.querySelector('dialog[open]'))return;
   const snapshot=JSON.stringify([data,daily,depot,procurement]);if(automatic&&snapshot===lastSnapshot)return;lastSnapshot=snapshot;
   content.replaceChildren();
   const current=data.current||{},metrics=data.metrics;
   const overview=el('div');overview.className='zp-overview-tiles';overview.append(overviewTile('green','sales','Chiffre d’affaires',format('revenue_centimes',metrics.revenue_centimes),'Période sélectionnée · comptabilisé'),overviewTile('amber','production','Production du jour',format('eggs',daily?.eggs),'Œufs collectés'),overviewTile('blue','stock','Valeur commerciale du stock d’œufs',format('egg_commercial_stock_centimes',current.egg_commercial_stock_centimes),Number.isSafeInteger(current.egg_case_price_centimes)?(Number.isSafeInteger(current.available_cartons)?number.format(current.available_cartons)+' caisses disponibles × '+format('egg_case_price_centimes',current.egg_case_price_centimes):'Quantité disponible à vérifier'):'Prix par caisse à définir dans Paramètres'),overviewTile('violet','cash','Flux clients net',format('received_centimes',metrics.received_centimes),'Période sélectionnée · entrées moins sorties'),overviewTile('green','cash','Trésorerie actuelle',format('treasury_centimes',current.treasury_centimes),'Solde comptabilisé · toutes périodes'),overviewTile('violet','cash','Trésorerie après dettes fournisseurs',format('treasury_after_supplier_debt_centimes',current.treasury_after_supplier_debt_centimes),'Trésorerie moins dette fournisseurs restant à régler'));const [sales,production,stock,clientFlow,cash,afterDebt]=overview.children;
   const headlineResult=withEggCosts(data).recorded_result_centimes;
   overview.replaceChildren(sales,
    overviewTile('amber','cash','Charges comptabilisées',format('accounted_expense_centimes',metrics.accounted_expense_centimes),'Période sélectionnée'),
    overviewTile('blue','cash',data.egg_cost_projection?.state==='projected'?'Résultat net estimé':'Résultat net comptable',format('recorded_result_centimes',headlineResult),'Période sélectionnée · provisoire'),
    overviewTile('amber','stock','Dettes fournisseurs',format('supplier_debt_centimes',current.supplier_debt_centimes),'Solde actuel'),
    overviewTile('blue','sales','Créances clients',format('outstanding_centimes',current.outstanding_centimes),'Solde actuel'),
    cash,production,stock,clientFlow,afterDebt);
   content.append(overview);
   const flow=data.cash_activity;
   if(flow&&Object.hasOwn(flow,'committed_centimes')){
    const finance=el('section'),grid=el('div');
    finance.className='zp-dashboard-commitments zp-pilotage-period';
    grid.className='zp-pilotage-grid zp-depot-metrics';
    finance.append(el('h3','Finance · '+periodName(data.period.from,data.period.to)));
    const projected=data.egg_cost_projection?.state==='projected',net=withEggCosts(data).recorded_result_centimes,partial=projected?null:data.partial_recorded_result_centimes;
    const amount=n=>format('amount_centimes',n);
    const tile=(title,n,caption)=>{const card=el('article');card.className='zp-pilotage-metric';card.append(el('p',title),el('strong',amount(n)),el('small',caption));grid.append(card);};
    tile('Total des achats et dépenses engagés',flow.committed_centimes,'Achats + personnel + autres dépenses directes');
    tile('Total des paiements effectués',flow.payments_centimes,'Fournisseurs, personnel et frais, avances incluses · hors virements internes');
    if(projected)tile('Résultat net estimé',net,Number.isSafeInteger(net)?'Coût des ventes inclus · calcul automatique':'Autres contrôles en attente');
    else tile(Number.isSafeInteger(net)?'Résultat net comptable':Number.isSafeInteger(partial)?'Solde provisoire':'Résultat net comptable',net??partial,Number.isSafeInteger(net)?'Produits moins charges comptabilisées':data.profitability?.period_status==='incomplete'?'Coûts ou écritures à rapprocher · voir les contrôles':'Aucune écriture sur cette période');
    tile('Achats au comptant',flow.cash_purchases_centimes,'Réglés intégralement à l’achat');
    tile('Achats à crédit',flow.credit_purchases_centimes,'Factures entières, même avec acompte');
    tile('Encaissements clients',metrics.customer_inflows_centimes,'Avant remboursements');
    tile('Dépenses de personnel',flow.payroll_centimes,'Salaires acquis, payés ou à payer');
    tile('Autres dépenses engagées',flow.other_commitments_centimes,'Frais directs hors achats et salaires');
    tile('Coût de production',flow.production_cost_centimes,'Intrants consommés et coûts directs');
    tile(projected?'Coût des ventes estimé':'Coût des ventes',withEggCosts(data).cogs_centimes,projected?'Calcul automatique au coût moyen pondéré':'Valeur comptable des œufs vendus');
    finance.append(grid);
    if(!flow.purchases_reconciled)finance.append(el('p','Écart entre les achats et leurs modes de règlement. Vérifier les écritures fournisseurs.'));
    finance.append(el('p','Les règlements réduisent la dette. Seules les charges comptabilisées entrent dans le résultat.'));
    content.append(finance);
   }
   const currentSection=el('section');currentSection.className='zp-pilotage-current';
   currentSection.append(el('h3','Situation actuelle'),el('p','Stock et production du jour · indépendants de la période sélectionnée.'));
   const summary=el('div');summary.className='zp-pilotage-grid zp-unified-dashboard-grid';
   const eggValue=n=>Number.isSafeInteger(n)&&n>=0?number.format(Math.floor(n/30))+' caisses'+(n%30?' + '+number.format(n%30)+' œufs':''):'Non disponible';
   const makeMetric=(title,value,caption,key,primary=false)=>{
    const card=el('article');card.className='zp-pilotage-metric'+(primary?' zp-pilotage-primary':'');const label=el('p',title);const mark=el('span',({inventory:'STOCK',production:'ÉLEVAGE',finance:'FINANCE','manage-sales':'VENTES'})[key]||'INDICATEUR');mark.className='zp-dashboard-metric-tag';card.append(mark,label,el('strong',value));
    if(caption)card.append(el('small',caption));
    if(select&&modules?.has(key)){const b=el('button',key==='farm-depot'?'Voir le dépôt':key==='farm-flock'?'Voir le cheptel':key==='inventory'?'Consulter le stock':key==='production'?'Voir la production':key==='finance'?'Voir la comptabilité':key==='cash-register'?'Consulter la caisse':'Voir les ventes');b.type='button';b.onclick=()=>select(key);card.append(b);}
    return card;
   };
   const eggCaption=n=>Number.isSafeInteger(n)&&n>=0?number.format(n)+' œufs':'Quantité non disponible';
   summary.append(makeMetric('Œufs disponibles à la vente',eggValue(current.available_eggs),eggCaption(current.available_eggs),'inventory',true),makeMetric('Production du jour',eggValue(daily?.eggs),eggCaption(daily?.eggs),'production'));
   const {feedAvailable}=await import('./farm-inputs.mjs');if(signal.aborted)return;
   summary.append(makeMetric('Effectif vivant',Number.isSafeInteger(procurement?.flock?.after_count)?number.format(procurement.flock.after_count)+' poules':'Non confirmé','Registre actuel du cheptel',modules?.has('farm-flock')?'farm-flock':'production'),makeMetric('Aliments disponibles',feedAvailable(depot?.items),Number.isSafeInteger(daily?.feed_grams)?'Consommation du jour · '+format('feed_grams',daily.feed_grams)+' kg':'Stock utilisable du dépôt',modules?.has('farm-depot')?'farm-depot':'inventory'));
   const otherProduction=el('div');otherProduction.className='zp-pilotage-grid';otherProduction.append(makeMetric('Œufs réservés',eggValue(current.reserved_eggs),eggCaption(current.reserved_eggs),'inventory'));
   currentSection.append(summary,details('Réservations',otherProduction));content.append(currentSection);
   if(Object.hasOwn(current,'recorded_inventory_value_centimes')){
    const inventoryValues=el('section');inventoryValues.className='zp-dashboard-stock-value';inventoryValues.append(el('h3','Stocks · situation comptable'));
    inventoryValues.append(cards([['egg_stock_book_centimes','Œufs'],['feed_stock_centimes','Aliments et compléments'],['medicine_stock_centimes','Médicaments et vaccins'],['other_input_stock_centimes','Autres intrants']],current));
    if(current.stock_valuation_complete!==true)inventoryValues.append(el('p','Valorisation incomplète : certains mouvements ou écarts du stock d’œufs restent à régulariser. Le total affiché comprend uniquement les montants comptabilisés.'));
    inventoryValues.append(el('p','Les poules et les immobilisations sont suivies séparément. Les coûts de production en cours ne sont pas comptés deux fois.'));
    content.append(details('Valeur comptable des stocks · détail',inventoryValues));
   }
   const financialPosition=el('section');financialPosition.className='zp-dashboard-financial-position';financialPosition.append(el('h3','Situation financière actuelle'));
   const positionGrid=el('div');positionGrid.className='zp-pilotage-grid zp-depot-metrics';
   for(const [key,label] of [['cash_centimes','Caisse'],['bank_centimes','Banque HTG'],['moncash_centimes','MonCash'],['natcash_centimes','NatCash'],['salary_debt_centimes','Salaires à payer']]){
    const metric=makeMetric(label,format(key,current[key]),'Solde actuel · hors filtre de période',key==='cash_centimes'?'cash-register':'finance');
    positionGrid.append(metric);
   }
   financialPosition.append(positionGrid,el('p','Le solde après dettes fournisseurs ne déduit pas les salaires, autres dettes ni les engagements non comptabilisés.'));
   overview.after(financialPosition);
   const business=el('section');business.className='zp-pilotage-period zp-business-coverage';const bc=data.business_coverage;
   if(bc&&bc.status!=='unavailable'){
    business.append(el('h3','Rentabilité de l’entreprise'),el('p','Depuis le début des opérations enregistrées · indépendamment de la période sélectionnée.'));
    if(Object.hasOwn(current,'investments_centimes')){
     business.append(cards([['invested_capital_centimes','Capital investi'],['investments_centimes','Total des investissements'],['investment_gap_centimes','Investissements restant à couvrir']],current),el('p','Investissements en poules, bâtiments et équipements, reprise comprise. Le montant à couvrir correspond aux investissements moins le résultat cumulé, avec un minimum de zéro.'));if(Object.hasOwn(current,'net_book_value_centimes'))business.append(el('h3','Patrimoine de l’entreprise'),cards([['initial_fixed_investments_centimes','Immobilisations initiales comptabilisées'],['total_assets_book_centimes','Total des actifs comptabilisés'],['total_liabilities_book_centimes','Total des dettes comptabilisées'],['net_book_value_centimes','Valeur nette comptable enregistrée']],current),el('p','Actifs moins dettes, amortissements inclus. Valeur provisoire des écritures enregistrées, distincte de la valeur de marché. Les investissements et apports déjà comptabilisés ne sont pas ajoutés une seconde fois.'));
    }
    const bg=el('div');bg.className='zp-pilotage-grid zp-depot-metrics';
    const cumulative=bc.accounting_profit_available&&bc.status==='recorded'?bc.net_accounting_centimes:null;
    const resultLabel=Number.isSafeInteger(cumulative)?cumulative>0?'Entreprise bénéficiaire':cumulative<0?'Entreprise en perte':'À l’équilibre':'Résultat à vérifier';
    const dateLabel=d=>d?d.split('-').reverse().join('/'):'Non atteint';
    bg.append(makeMetric('Ventes réalisées',format('sales_centimes',bc.sales_centimes),'Ventes comptabilisées depuis le début','manage-sales'),
      makeMetric('Achats enregistrés',format('purchases_centimes',bc.purchases_centimes),'Poules, aliments, médicaments, équipements et autres intrants','finance'),
      makeMetric('Investissements historiques',format('opening_investments_centimes',bc.opening_investments_centimes),'Achats repris au bilan d’ouverture','finance'),
      makeMetric('Autres dépenses',format('direct_expenses_centimes',bc.direct_expenses_centimes),'Salaires, transport, fonctionnement et autres dépenses directes','finance'),
      makeMetric('Total achats et dépenses',format('total_costs_centimes',bc.total_costs_centimes),'Sans double comptage','finance'),
      makeMetric('Solde après achats et dépenses',format('coverage_centimes',bc.coverage_centimes),bc.status!=='recorded'?'Situation provisoire · contrôles à vérifier':bc.coverage_centimes>0?'Ventes supérieures aux coûts enregistrés':bc.coverage_centimes<0?'Achats et dépenses non encore couverts':'Coûts enregistrés couverts','finance'),
      makeMetric('Ventes manquantes pour couvrir les engagements',format('remaining_centimes',bc.remaining_centimes),'Sur la base des ventes comptabilisées','finance'),
      makeMetric('Bénéfice / perte net cumulé',format('net_accounting_centimes',cumulative),resultLabel,'finance'));
    business.append(bg);
    if(bc.status==='recorded'){
     business.append(el('p','Première date de couverture excédentaire : '+dateLabel(bc.first_coverage_day)));
     if(bc.accounting_profit_available)business.append(el('p','Première date de bénéfice net : '+dateLabel(bc.first_profit_day)+(cumulative>0&&bc.last_profit_day&&bc.last_profit_day!==bc.first_profit_day?' · Retour au bénéfice le '+dateLabel(bc.last_profit_day):'')));
    }else business.append(el('p','Les données sont provisoires : les écritures et la valorisation doivent être complètes avant de confirmer le bénéfice.'));
    business.append(el('p','Les achats sont comptés une seule fois, même à crédit. Les règlements fournisseurs et salaires ne sont pas déduits une seconde fois. Le solde de couverture est distinct du bénéfice comptable et des fonds effectivement encaissés.'));
    overview.after(business);
   }
   const salaryAlert=el('section');salaryAlert.className='zp-admin-card zp-payroll-reminder';const pay=data.payroll_reminder;
   if(pay?.show===true){
    salaryAlert.setAttribute('role','status');
    salaryAlert.append(el('h3','Rappel · Paie et salaires'));
    if(pay.current_alert){const due=pay.due_day.split('-').reverse().join('/');const days=pay.days_until_due;
     salaryAlert.append(el('p',days>0?'Échéance le '+due+' · Dans '+days+' jour'+(days===1?'':'s'):days===0?'Échéance aujourd’hui · '+due:'Échéance dépassée depuis '+(-days)+' jour'+(days===-1?'':'s')+' · '+due));
     if(pay.recorded_count===0)salaryAlert.append(el('p','Aucun salaire enregistré pour ce mois. Préparer et vérifier la paie.'));
     else salaryAlert.append(el('p',pay.unpaid_count+' salaire(s) à régler · '+format('outstanding_centimes',pay.outstanding_centimes)));
    }
    if(pay.prior_unpaid_count>0)salaryAlert.append(el('p','Salaires antérieurs non réglés : '+pay.prior_unpaid_count+' · '+format('prior_outstanding_centimes',pay.prior_outstanding_centimes)));
    if(select&&modules?.has('finance')){const b=el('button','Consulter la paie');b.type='button';b.onclick=()=>select('finance',{auditTab:'payroll'});salaryAlert.append(b);}
    content.prepend(salaryAlert);
   }
   const liabilities=el('section');liabilities.className='zp-dashboard-liabilities';liabilities.append(el('h3','Créances et dettes'));const liabilitiesGrid=el('div');liabilitiesGrid.className='zp-pilotage-grid zp-depot-metrics';liabilitiesGrid.append(makeMetric('Dettes fournisseurs',format('supplier_debt_centimes',current.supplier_debt_centimes),'Solde du compte 201 · tous achats à crédit, moins règlements','finance'),makeMetric('Créances clients',format('outstanding_centimes',current.outstanding_centimes),'Solde actuel · indépendant de la période','finance'));liabilities.append(liabilitiesGrid);
   if(procurement&&Number.isSafeInteger(current.supplier_debt_centimes)&&current.supplier_debt_centimes>0){
    const open=[...(procurement.lots||[]).map(x=>({...x,paymentAction:'payment'})),...(procurement.flockPurchases||[]).map(x=>({...x,item_name:x.quantity+' poules · '+x.breed,paymentAction:'flock-payment'}))].filter(x=>Number.isSafeInteger(x.payable_centimes)&&x.payable_centimes>0);
    open.sort((a,b)=>String(a.supplier_name).localeCompare(String(b.supplier_name),'fr')||String(a.day).localeCompare(String(b.day))||String(a.id).localeCompare(String(b.id)));
    const supplierDetails=details('Achats fournisseurs à régler');const direct=liabilitiesGrid.firstElementChild?.querySelector('button');if(direct&&open.some(x=>x.paymentAction==='payment'?permissions.has('procurement.write'):permissions.has('finance.write')&&procurement.flockWrite===true)){direct.textContent='Régler les fournisseurs';direct.onclick=()=>{supplierDetails.open=true;supplierDetails.scrollIntoView?.({block:'nearest'});};}
    const ledger=el('div');ledger.className='zp-depot-preview';
    for(const x of open){const row=el('article'),label=el('div'),amount=el('div');label.append(el('strong',x.supplier_name),el('small',x.item_name+' · '+x.reference+' · '+displayDay(x.day)));amount.append(el('strong',format('supplier_debt_centimes',x.payable_centimes)));
     const allowed=x.paymentAction==='payment'?permissions.has('procurement.write'):permissions.has('finance.write')&&procurement.flockWrite===true;
     if(select&&modules?.has('farm-inputs')&&allowed){const button=el('button','Régler');button.type='button';button.setAttribute('aria-label','Régler '+x.supplier_name+' · '+x.reference);button.onclick=()=>select('farm-inputs',{tab:x.paymentAction==='flock-payment'?'flock':'orders',supplierPayment:{action:x.paymentAction,lot:x.id}});amount.append(button);}
     row.append(label,amount);ledger.append(row);}
    supplierDetails.append(ledger);liabilities.append(supplierDetails);
    const listed=open.reduce((sum,x)=>sum+x.payable_centimes,0);
    if(!open.length||listed!==current.supplier_debt_centimes)supplierDetails.append(el('p','Détail partiel ou non rapproché : consulter le compte fournisseurs. Le solde comptable reste la référence.'));
   }
   content.append(liabilities);
   if(data.commercial){const operations=el('section');operations.className='zp-dashboard-commercial-followup';operations.append(el('h3','Suivi des opérations commerciales'));const grid=el('div');grid.className='zp-pilotage-grid zp-depot-metrics';for(const [label,value,caption,key] of [['Commandes à encaisser',format('unpaid_order_centimes',data.commercial.unpaid_order_centimes),'Solde restant des commandes confirmées','cash-lookup'],['Caisses à remettre',format('pending_release_caisses',data.commercial.pending_release_caisses),'Commandes payées en attente de remise','handover']]){const metric=makeMetric(label,value,caption,modules?.has(key)?key:'manage-orders');const button=metric.querySelector('button');if(button)button.textContent=key==='cash-lookup'?'Consulter les encaissements':'Consulter les remises';grid.append(metric);}operations.append(grid);content.append(operations);}
   if(canReadProduction){
    const section=el('section');section.className='zp-pilotage-depot';section.append(el('h3','Aliments et intrants'));
    if(!depot){section.append(el('p','Situation du dépôt non disponible.'));}
    else{
     const free=x=>Number.isSafeInteger(x.on_hand_milli)&&Number.isSafeInteger(x.expired_milli)&&x.expired_milli>=0&&x.on_hand_milli>=x.expired_milli?x.on_hand_milli-x.expired_milli:null;
     const low=x=>free(x)!==null&&Number.isSafeInteger(x.threshold_milli)&&free(x)<=x.threshold_milli;
     const expired=x=>Number.isSafeInteger(x.expired_milli)&&x.expired_milli>0;
     const grid=el('div');grid.className='zp-pilotage-grid zp-depot-metrics';
     grid.append(makeMetric('Articles suivis',number.format(depot.items.length),'Registre du dépôt','inventory'),makeMetric('À réapprovisionner',number.format(depot.items.filter(low).length),'Seuil configuré atteint','inventory'),makeMetric('Stock expiré',number.format(depot.items.filter(expired).length),'Articles à contrôler','inventory'));section.append(grid);
     const priority=[...depot.items].filter(x=>expired(x)||low(x)||x.category==='feed').sort((a,b)=>Number(expired(b))-Number(expired(a))||Number(low(b))-Number(low(a))||String(a.name).localeCompare(String(b.name),'fr'));
     if(priority.length){const preview=el('div');preview.className='zp-depot-preview';preview.append(el('h4','Aliments et articles à surveiller'));for(const x of priority.slice(0,4)){const row=el('article'),label=el('div'),amount=el('div');label.append(el('strong',x.name));const qty=free(x);amount.append(el('strong',qty===null?'Non disponible':number.format(qty/1000)+' '+x.unit));if(expired(x)||low(x)){const flag=el('small',expired(x)?'Péremption à contrôler':'À réapprovisionner');flag.className='zp-stock-attention';amount.append(flag);}if(low(x)&&select&&modules?.has('farm-inputs')&&permissions.has('procurement.write')){const b=el('button','Préparer un achat');b.type='button';b.setAttribute('aria-label','Préparer un achat · '+x.name);b.onclick=()=>select('farm-inputs',{tab:'orders',purchaseItem:x.id});amount.append(b);}row.append(label,amount);preview.append(row);}section.append(preview);}
    }
    content.append(section);
   }
   if(procurement){const purchases=el('section');purchases.className='zp-dashboard-purchase-history';purchases.append(el('h3','Achats et trésorerie'));const funds=Object.fromEntries((procurement.funding||[]).map(x=>[x.code,x.balance_centimes]));const grid=el('div');grid.className='zp-pilotage-grid zp-depot-metrics';for(const [code,label] of [['101','Solde caisse'],['102','Solde banque HTG']])if(Number.isSafeInteger(funds[code]))grid.append(makeMetric(label,format('recorded_stock_value_centimes',funds[code]),'Solde comptabilisé actuel','finance'));if(grid.children.length)purchases.append(grid);const recent=[...(procurement.lots||[]),...(procurement.flockPurchases||[]).map(x=>({...x,item_name:x.quantity+' poules · '+x.breed}))].filter(x=>Number.isSafeInteger(x.cost_centimes)).sort((a,b)=>String(b.day).localeCompare(String(a.day))).slice(0,5);if(recent.length){purchases.append(el('h4','Derniers achats reçus'),table([['day','Date'],['item_name','Article'],['cost_centimes','Montant achat'],['payable_centimes','Reste dû']],recent));}else purchases.append(el('p','Aucun achat récent disponible.'));content.append(purchases);}
   const periodSection=el('section');periodSection.className='zp-pilotage-period';periodSection.append(el('h3','Résultats de la période'),el('p',periodName(data.period.from,data.period.to)));
   const periodGrid=el('div');periodGrid.className='zp-pilotage-grid zp-pilotage-grid-period';
   const result=metrics.recorded_result_centimes,partial=data.partial_recorded_result_centimes;const resultCaption=Number.isSafeInteger(result)?(result>0?'Bénéficiaire':result<0?'Déficitaire':'À l’équilibre')+' · résultat comptabilisé provisoire':profitStatus(data.profitability);
   if(data.egg_cost_projection?.state==='projected'){
    const costs=withEggCosts(data);
    periodGrid.append(makeMetric('Ventes',format('revenue_centimes',metrics.revenue_centimes),'Chiffre d’affaires comptabilisé','manage-sales'),
     makeMetric('Dépenses estimées',format('accounted_expense_centimes',costs.accounted_expense_centimes),'Coût des ventes inclus','finance'),
     makeMetric('Résultat net estimé',format('recorded_result_centimes',costs.recorded_result_centimes),'Calcul automatique provisoire','finance'));
   }else periodGrid.append(makeMetric('Ventes',format('revenue_centimes',metrics.revenue_centimes),'Chiffre d’affaires comptabilisé','manage-sales'),makeMetric('Dépenses',format('accounted_expense_centimes',metrics.accounted_expense_centimes),'Dépenses comptabilisées','finance'),makeMetric(Number.isSafeInteger(result)||!Number.isSafeInteger(partial)?'Résultat net':'Solde comptabilisé (partiel)',format('recorded_result_centimes',Number.isSafeInteger(result)?result:partial),Number.isSafeInteger(result)||!Number.isSafeInteger(partial)?resultCaption:'Montant enregistré · bénéfice net non confirmé','finance'));
   periodSection.append(periodGrid);if(data.profitability?.period_status==='incomplete'){
    const pending=el('div');pending.className='zp-admin-card';
    pending.append(el('h4','Comptabilité automatique · suivi'));
    const c=data.controls||{},recon=data.reconciliation||{};
    if(recon.first_flock_event)pending.append(el('p',c.unvalued_flock_events+' sortie(s) de poules sans valeur comptable validée · '+recon.first_flock_event));
    if(c.pending_recognition_centimes>0)pending.append(el('p','Ventes remises en attente de comptabilisation · '+format('pending_recognition_centimes',c.pending_recognition_centimes)));
    if(data.egg_cost_projection)pending.append(el('p',eggCostNote(data)));
    else if(recon.first_movement)pending.append(el('p','Premier mouvement à valoriser · '+recon.movement_day+' · '+recon.first_movement));
    if(recon.first_pending)pending.append(el('p','Première écriture en attente · '+recon.first_pending));
    if(recon.first_review_day)pending.append(el('p','Premier écart de coût de production · '+recon.first_review_day));
    if(!data.egg_cost_projection&&c.unvalued_movements>0)pending.append(el('p',c.unvalued_movements+' mouvement(s) de stock en attente de coût réel. Les coûts vérifiables sont calculés automatiquement après la journée de production.'));
    if(c.pending_postings>0)pending.append(el('p',c.pending_postings+' écriture(s) à rapprocher.'));
    if(c.production_cost_review_days>0)pending.append(el('p',c.production_cost_review_days+' journée(s) dont les coûts ont été complétés après valorisation.'));
    if(Number.isSafeInteger(c.journal_difference_centimes)&&c.journal_difference_centimes!==0)pending.append(el('p','Écart comptable à vérifier.'));
    pending.append(el('p','Le solde enregistré ne constitue pas un bénéfice définitif. Aucun coût manquant n’est estimé à partir du prix de vente.'));
    periodSection.append(pending);
   }if(data.cash_activity){const activity=el('section');activity.append(el('h3','Achats et mouvements de trésorerie · période'));const g=el('div');g.className='zp-pilotage-grid zp-depot-metrics';for(const [key,label] of [['total_purchases_centimes','Total des achats, investissements compris'],['fixed_investment_centimes','Bâtiments et équipements'],['production_cost_centimes','Coûts directs de production'],['cogs_centimes','Coût des ventes'],['payroll_centimes','Dépenses de personnel · paie'],['other_expense_centimes','Autres dépenses hors paie et coût des ventes'],['flock_purchase_centimes','Achats de poules'],['input_purchase_centimes','Achats d’aliments et intrants'],['cash_in_centimes','Entrées de trésorerie'],['supplier_payments_centimes','Règlements fournisseurs'],['cash_out_centimes','Sorties de trésorerie'],['net_cash_movement_centimes','Variation nette de trésorerie']])g.append(makeMetric(label,format(key,key==='cogs_centimes'?metrics[key]:data.cash_activity[key]),'Écritures comptabilisées','finance'));activity.append(g,el('p','La trésorerie inclut la caisse, les banques et les portefeuilles électroniques. Les entrées et sorties incluent les transferts internes, qui se compensent dans la variation nette. Les règlements fournisseurs sont inclus dans les sorties, ne pas les déduire une seconde fois. Les achats de stock et de poules diminuent la trésorerie lorsqu’ils sont payés, sans être immédiatement déduits du bénéfice comptable.'));periodSection.append(details('Encaissements, décaissements et achats',activity));}
   const warnings=el('section');warnings.className='zp-dashboard-controls';const p=data.profitability;
   if(Number.isSafeInteger(data.egg_cost_projection?.result_centimes))warnings.append(el('p',eggCostNote(data)));
   else if(p?.period_status==='incomplete'||p?.status==='incomplete'){warnings.append(el('p',profitStatus(p)));const issues=el('ul');for(const issue of p.period_issues||[])issues.append(el('li',profitIssueLabels[issue]||'Contrôle comptable à résoudre'));warnings.append(issues);}
   if(data.metrics?.invalid_laying_days>0)warnings.append(el('p','Production : '+data.metrics.invalid_laying_days+' jour(s) avec effectif ou collecte incohérents. Taux de ponte non calculable.'));
   if(p?.status==='awaiting_opening')warnings.append(el('p','Aucune reprise historique enregistrée. Le capital affiché repose sur les apports comptabilisés.'));
   if(data.controls?.pending_postings>0||data.controls?.unvalued_movements>0||Number.isFinite(data.controls?.journal_difference_centimes)&&data.controls.journal_difference_centimes!==0)warnings.append(el('p','Contrôles comptables à traiter · consulter le détail ci-dessous.'));
   if(warnings.children.length){warnings.prepend(el('h3','Contrôles à traiter'));if(select&&modules?.has('internal-controls')){const b=el('button','Examiner les contrôles internes');b.type='button';b.onclick=()=>select('internal-controls');warnings.append(b);}content.append(warnings);}
   // Mount the period section before positioning the historical charts.
   content.append(periodSection);
   // Keep only decision metrics expanded; existing supporting registers remain available.
   const commitments=content.querySelector('.zp-dashboard-commitments');
   if(commitments)overview.after(commitments,liabilities,currentSection,periodSection);
   else overview.after(periodSection,liabilities,currentSection);
   if(warnings.children.length){const controlsDetail=details('Contrôles à traiter',warnings);currentSection.after(controlsDetail);}
   const extra=details('Autres informations et rapports');
   for(const node of [...content.children])if(node!==overview&&node!==commitments&&node!==periodSection&&node!==liabilities&&node!==currentSection&&node!==financialPosition&&node!==salaryAlert&&node!==business&&node.tagName!=='DETAILS')extra.append(node);
   content.append(extra);
   extra.append(details('Rentabilité et investissement · détail',profitabilityPanel(data)));if(data.commercial){extra.append(details('Activité commerciale · situation actuelle',cards([['completed_sales_centimes','Ventes réalisées · période'],['unpaid_order_centimes','Reste à encaisser'],['paid_pending_release_centimes','Payé · remise en attente'],['pending_release_caisses','Caisses à remettre']],data.commercial)));extra.append(details('Suivi commercial · période sélectionnée',list({issued_invoice_centimes:'Factures émises',issued_invoice_count:'Nombre de factures',confirmed_order_count:'Commandes confirmées ou remises',completed_sales_count:'Ventes intégralement remises',completed_sales_centimes:'Montant des ventes réalisées',released_caisses:'Caisses remises',pending_recognition_centimes:'Ventes remises · comptabilisation en attente'},data.commercial)));}
   const originalCharts=visualCharts(data.trends,daily);const mainCharts=el('div');mainCharts.className='zp-overview-charts';const rate=originalCharts.lastElementChild;mainCharts.append(productionSalesChart(data.trends),rate);extra.append(mainCharts);const graphs=details('Graphiques et tendances',originalCharts);graphs.classList.add('zp-unified-charts');graphs.open=false;overview.after(graphs);graphs.open=true;
   const cashRows=[['Entrées, virements inclus',flow?.cash_in_centimes],['Sorties, virements inclus',flow?.cash_out_centimes],['Variation nette de trésorerie',flow?.net_cash_movement_centimes]].filter(([,v])=>Number.isSafeInteger(v));
   if(cashRows.length){
    const movements=el('article');movements.className='erp-chart-card za-movements';movements.append(el('h3','Flux de trésorerie · période'));
    const max=Math.max(1,...cashRows.map(([,v])=>Math.abs(v)));
    for(const [label,value] of cashRows){
     const line=el('p',label),bar=el('meter');line.append(el('strong',format('amount_centimes',value)));
     bar.max=max;bar.value=Math.abs(value);bar.setAttribute('aria-label',label+' · valeur absolue');movements.append(line,bar);
    }
    originalCharts.append(movements);
   }
   extra.append(details('Tous les indicateurs de la période',list(metricLabels,data.metrics)),list({available_loose_eggs:currentLabels.available_loose_eggs},{available_loose_eggs:Number.isSafeInteger(data.current?.available_eggs)&&data.current.available_eggs>=0?data.current.available_eggs%30:null}),details('Détail du stock et des créances',list(Object.fromEntries(Object.entries(currentLabels).filter(([key])=>key!=='available_loose_eggs')),data.current)));
   extra.append(el('p','Coût moyen pondéré des mouvements validés. Mouvements non valorisés exclus.'));
   extra.append(details('Contrôles comptables',list({pending_postings:'Écritures en attente',unvalued_flock_events:'Sorties de poules à valoriser',unvalued_movements:'Mouvements non valorisés',journal_difference_centimes:'Écart comptable',production_cost_review_days:'Journées de production à rapprocher'},data.controls)));
   extra.append(details('Dépenses enregistrées par catégorie',table([['classification','Classification'],['category','Catégorie'],['expense_centimes','Montant HTG']],data.expense_breakdown)));
   extra.append(details('Évolution de l’activité',table([['period','Période'],['revenue_centimes','CA'],['accounted_expense_centimes','Dépenses'],['recorded_result_centimes','Résultat'],['eggs','Œufs'],['laying_rate','Taux de ponte']],data.trends)));
   // Group the dashboard by purpose without re-computing any ledger field.
   const pulse=el('div');pulse.className='ux-pulse';
   const analytic=el('div');analytic.className='ux-analytics';
   const more=el('div');more.className='ux-secondary';
   const side=el('section');side.className='ux-snapshot';side.append(el('h3','Exploitation · aujourd’hui'));
   for(const card of summary.children){
    const label=card.querySelector('p'),value=card.querySelector('strong');
    if(label&&value){const row=el('div');row.append(el('span',label.textContent),el('strong',value.textContent));side.append(row)}
   }
   const recent=el('section');recent.className='ux-recent';
   const activity=Array.isArray(data.trends)?data.trends.slice(-5).reverse():[];
   recent.append(el('h3','Activité récente'),table([['period','Période'],['revenue_centimes','Ventes'],['accounted_expense_centimes','Charges'],['recorded_result_centimes','Résultat'],['eggs','Œufs']],activity));
   const secondary=el('div');secondary.className='ux-secondary-totals';
   secondary.append(more);
   more.append(production,stock,clientFlow,afterDebt);overview.append(secondary);
   const cashPanel=originalCharts.querySelector('.za-movements');
   if(cashPanel)side.append(cashPanel);
   analytic.append(graphs,side);pulse.append(overview,analytic,recent);
   content.prepend(pulse);
   const alert=content.querySelector('.zp-payroll-reminder');
   if(alert){alert.classList.add('ux-alert');pulse.prepend(alert)}
   if(charts){
    const [,, ,debt,receivable]=overview.children;
    const rows=(data.trends||[]).map(t=>{
     const convert=k=>Number.isSafeInteger(t[k])?t[k]/100:null;
     return {period:t.period,sales:convert('revenue_centimes'),costs:convert('accounted_expense_centimes'),net:convert('recorded_result_centimes')};
    });
    const plot=charts('Performance financière',rows,[{title:'Chiffre d’affaires',key:'sales'},{title:'Charges',key:'costs'},{title:'Résultat enregistré',key:'net'}]);
    const shortcuts=el('div');shortcuts.className='v22-switch';
    for(const [key,title] of [['7','7 j'],['14','14 j'],['month','Mois']]){
     const button=el('button',title);button.type='button';button.setAttribute('aria-pressed',String(preset.value===key));button.onclick=()=>{preset.value=key;preset.onchange()};shortcuts.append(button);
    }
    plot.firstElementChild.append(shortcuts);
    const alerts=el('section');alerts.className='v22-box v22-monitor';alerts.append(el('h3','À surveiller'));
    if(alert)alerts.append(alert);
    alerts.append(receivable,debt);
    const grid=el('div');grid.className='v22-grid';
    plot.classList.add('v22-wide');recent.className='v22-box v22-wide v22-recent';side.className='v22-box v22-list';
    if(Number.isSafeInteger(daily?.eggs)&&Number.isSafeInteger(daily?.active_hens)&&daily.active_hens>0&&daily.eggs>=0&&daily.eggs<=daily.active_hens){
     const r=el('div');r.append(el('span','Taux de ponte'),el('strong',format('laying_rate',daily.eggs*100/daily.active_hens)));side.insertBefore(r,side.children[1]);
    }
    if(cashPanel)originalCharts.append(cashPanel);
    for(const line of side.querySelectorAll(':scope > div'))line.className='v22-line';
    grid.append(plot,side,recent,alerts);
    pulse.classList.add('v22-direction');
    overview.classList.add('v22-strip');
    if(select&&modules?.has('production')){
     const view=el('button','Ouvrir Production');view.type='button';view.onclick=()=>select('production');side.append(view);
    }
    pulse.replaceChildren(overview,grid);
    graphs.open=false;
    pulse.after(graphs);
   }
   const csv=el('a','Exporter les séries CSV');const download=new URL(report);download.searchParams.set('format','csv');csv.href=download.pathname+download.search;content.append(csv);
   const {attachReport}=await import('./statements.mjs');
   if(!signal.aborted){attachReport(content,'dashboard',()=>directionModel(data,permissions.has('investments.read'),direction),{investments:permissions.has('investments.read')});for(const d of content.querySelectorAll('details')){const title=d.querySelector('summary')?.textContent;if(detailStates.has(title))d.open=detailStates.get(title);}}
  }catch{if(!signal.aborted)status.textContent=lastSuccess?'Actualisation impossible · dernières données affichées à '+clock.format(lastSuccess)+' (Haïti).':'Données indisponibles, période invalide ou accès non autorisé.';}finally{if(!signal.aborted)submit.disabled=false;}
 }
 form.addEventListener('submit',e=>{e.preventDefault();load();});
 const doc=container.ownerDocument,win=doc.defaultView;const refresh=()=>{if(disposed)return;if(!container.isConnected){dispose();return}if(doc.hidden||submit.disabled||doc.querySelector('dialog[open]')||form.contains(doc.activeElement))return;load(true);};
 const dispose=()=>{disposed=true;win.clearInterval(timer);controller?.abort();doc.removeEventListener('visibilitychange',refresh);win.removeEventListener('focus',refresh);observer.disconnect();};
 const timer=win.setInterval(refresh,15000);const observer=new win.MutationObserver(()=>{if(!container.isConnected)dispose()});observer.observe(doc.body,{childList:true,subtree:true});doc.addEventListener('visibilitychange',refresh);win.addEventListener('focus',refresh);await load();
}

function visualCharts(trends,daily){
 const grid=el('div');grid.className='erp-chart-grid';const chart=el('article'),rate=el('article');chart.className='erp-chart-card zp-dashboard-sales-chart';rate.className='erp-chart-card zp-dashboard-laying-chart';chart.append(el('h3','Ventes et résultats'));rate.append(el('h3','Taux de ponte · aujourd’hui'));grid.append(chart,rate);
 const ns='http://www.w3.org/2000/svg';const make=(tag,attrs={},text)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n};
 const rows=Array.isArray(trends)?trends:[],keys=['revenue_centimes','recorded_result_centimes','accounted_expense_centimes'],all=rows.flatMap(r=>keys.map(k=>r[k]).filter(Number.isFinite));
 if(!all.length)chart.append(el('p','Aucune série comptabilisée disponible pour cette période.'));
 else{const svg=make('svg',{viewBox:'0 0 620 245',role:'img','aria-label':'Évolution réelle du chiffre d’affaires, des charges et du résultat enregistré en HTG'});const lo=Math.min(0,...all),hi=Math.max(0,...all),span=hi-lo||1,y=v=>185-(v-lo)/span*155,x=i=>78+i*520/Math.max(1,rows.length-1);
  for(let i=0;i<=4;i++){const v=lo+i*span/4,py=y(v);svg.append(make('line',{x1:78,y1:py,x2:598,y2:py,stroke:'#DCE2E8'}),make('text',{x:70,y:py+4,'text-anchor':'end','font-size':10,fill:'#536477'},number.format(v/100)))}
  for(const [k,color] of [[keys[0],'var(--series-sales,#10243E)'],[keys[1],'var(--series-profit,#996100)'],[keys[2],'var(--series-expense,#64748B)']]){let segment=[];const flush=()=>{if(segment.length>1)svg.append(make('polyline',{points:segment.join(' '),fill:'none',stroke:color,'stroke-width':2.7,'stroke-linejoin':'round'}));segment=[]};rows.forEach((r,i)=>{if(!Number.isFinite(r[k])){flush();return}segment.push(x(i)+','+y(r[k]));svg.append(make('circle',{cx:x(i),cy:y(r[k]),r:rows.length>45?2:3,fill:color}))});flush()}
  rows.forEach((r,i)=>{if(i===0||i===rows.length-1||i%Math.max(1,Math.ceil(rows.length/5))===0)svg.append(make('text',{x:x(i),y:205,'font-size':9,'text-anchor':i===0?'start':i===rows.length-1?'end':'middle',fill:'#536477'},r.period))});const legend=el('div');legend.className='erp-chart-legend';const a=el('span','Ventes · HTG'),b=el('span','Résultat enregistré · HTG');a.className='erp-legend-sales';b.className='erp-legend-profit';const c=el('span','Charges · HTG');c.className='za-expense';legend.append(a,b,c);chart.append(legend,svg)}
 const eggs=daily?.eggs,hens=daily?.active_hens,valid=Number.isSafeInteger(eggs)&&eggs>=0&&Number.isSafeInteger(hens)&&hens>0&&eggs<=hens,pct=valid?eggs/hens*100:null;
 if(!valid)rate.append(el('p',Number.isSafeInteger(eggs)&&Number.isSafeInteger(hens)&&eggs>hens?'Collecte supérieure à l’effectif : taux non calculable, vérifier les données.':'Collecte ou effectif du jour indisponible ou incohérent.'));
 else{const svg=make('svg',{viewBox:'0 0 200 200',role:'img','aria-label':number.format(pct)+' % de ponte'});svg.append(make('circle',{cx:100,cy:100,r:70,fill:'none',stroke:'#E8EDF1','stroke-width':16}),make('circle',{cx:100,cy:100,r:70,fill:'none',stroke:'#20583e','stroke-width':16,'stroke-linecap':'round',pathLength:100,'stroke-dasharray':Math.max(0,Math.min(100,pct))+' 100',transform:'rotate(-90 100 100)'}),make('text',{x:100,y:110,'text-anchor':'middle','font-size':32,'font-weight':750,fill:'#101828'},number.format(pct)+' %'));const label=el('p',number.format(eggs)+' œufs / '+number.format(hens)+' poules');label.className='erp-donut-label';rate.append(svg,label);if(pct>100)rate.append(el('p','Taux supérieur à 100 % · vérifier la collecte.'))}
 return grid;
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
export function dashboardModel(data){
 const {from,to}=data.period;
 const section=(name,labels,values)=>({
  headers:[name,'Valeur'],widths:[348,160],right:1,
  rows:Object.entries(labels).map(([k,label])=>[label,format(k,values?.[k])])
 });
 const current=data.current;
 if(!Object.values(data.metrics).some(Number.isFinite))throw Error('Indicateurs indisponibles');
 const select=keys=>Object.fromEntries(keys.map(k=>[k,metricLabels[k]]));
 const sections=[
  ...(Number.isSafeInteger(data.partial_recorded_result_centimes)?[section('Solde partiel hors écritures manquantes',{partial_recorded_result_centimes:'Solde comptabilisé (partiel)'},data)]:[]),
  ...(data.cash_activity?.committed_centimes!=null?[section('Engagements de la période',{cash_purchases_centimes:'Achats au comptant',credit_purchases_centimes:'Achats à crédit, acomptes inclus',other_commitments_centimes:'Autres dépenses engagées',committed_centimes:'Total des achats et dépenses engagés',payments_centimes:'Paiements effectués hors transferts internes'},data.cash_activity),section('Investissements cumulés',{invested_capital_centimes:'Capital investi',investments_centimes:'Total des investissements',investment_gap_centimes:'Investissements restant à couvrir'},current)]:[]),
  ...(data.cash_activity?[section('Achats et dépenses de la période',{total_purchases_centimes:'Total des achats, investissements compris',fixed_investment_centimes:'Bâtiments et équipements',production_cost_centimes:'Coûts directs de production',payroll_centimes:'Dépenses de personnel · paie',other_expense_centimes:'Autres dépenses hors paie et coût des ventes'},data.cash_activity)]:[]),
  section('Situation financière',select(['accounted_expense_centimes','recorded_result_centimes','recorded_net_margin_pct']),data.metrics),
  {headers:['Contrôle de rentabilité','État'],widths:[185,323],right:2,rows:[['Résultat et marges',profitStatus(data.profitability)],...(data.profitability?.period_issues||[]).map(k=>['Contrôle à résoudre',profitIssueLabels[k]||'Contrôle comptable'])]},
  section('Performance commerciale',select(['revenue_centimes','customer_inflows_centimes','customer_outflows_centimes','received_centimes','cogs_centimes','recorded_gross_centimes','recorded_gross_margin_pct']),data.metrics),
  ...(data.commercial?[section('Activité commerciale · situation actuelle',{completed_sales_centimes:'Ventes réalisées · période',pending_recognition_centimes:'Ventes remises · comptabilisation en attente',unpaid_order_centimes:'Reste à encaisser',paid_pending_release_centimes:'Payé · remise en attente',pending_release_caisses:'Caisses à remettre'},data.commercial)]:[]),
  section('Production',select(['production_days','eggs','rejected','laying_rate','feed_grams']),data.metrics),
  section('Stock et valorisation au coût moyen pondéré · situation actuelle',currentLabels,{...current,
   available_loose_eggs:Number.isSafeInteger(current?.available_eggs)&&current.available_eggs>=0?current.available_eggs%30:null}),
  section('Contrôles · mouvements non valorisés exclus de la valeur',{pending_postings:'Écritures en attente',unvalued_flock_events:'Sorties de poules à valoriser',unvalued_movements:'Mouvements non valorisés',journal_difference_centimes:'Écart comptable',production_cost_review_days:'Journées de production à rapprocher'},data.controls)
 ];
 if(data.expense_breakdown?.length)sections.push({headers:['Classification','Catégorie','Montant HTG'],widths:[174,184,150],right:2,
  rows:data.expense_breakdown.map(r=>[r.classification??'Non disponible',r.category??'Non disponible',format('expense_centimes',r.expense_centimes)])});
 if(data.trends?.length)sections.push({headers:['Évolution','CA','Dépenses','Résultat','Œufs','Ponte'],widths:[72,95,95,95,70,81],right:1,
  rows:data.trends.map(r=>[/^\d{4}-\d{2}-\d{2}$/.test(r.period)?r.period.split('-').reverse().join('/'):r.period,...['revenue_centimes','accounted_expense_centimes','recorded_result_centimes','eggs','laying_rate'].map(k=>format(k,r[k]))])});
 if(!data.expense_breakdown?.length)sections.push({headers:['Dépenses par catégorie','État'],widths:[348,160],right:1,rows:[['Ventilation',Array.isArray(data.expense_breakdown)?'Aucun enregistrement':'Non disponible']]});
 if(!data.trends?.length)sections.push({headers:['Évolution de la période','État'],widths:[348,160],right:1,rows:[['Séries',Array.isArray(data.trends)?'Aucun enregistrement':'Non disponible']]});
 for(const section of sections)for(const row of section.rows)for(let i=section.right;i<row.length;i++){
   row[i]=row[i].replace(/\s*(HTG|G)$/,'').replace(/\s+/g,' ');
  }
 return {title:'Rapport de direction',period:periodName(from,to),sections};
}

export async function directionModel(data,investments=false,direction=false){
 const {from,to}=data.period;
 const get=async url=>{try{const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});if(r.ok){const v=await r.json();if(v.success&&v.from===from&&v.to===to)return v}}catch{}return null};
 const url='/api/admin/finance?'+new URLSearchParams({section:'workspace',from,to});
 const [workspace,analysis]=await Promise.all([get(url),get(url+'&view=analytics')]);
 const a=analysis?.analytics||{},c=data.current||{},m=withEggCosts(data),f=data.cash_activity||{},k=data.controls||{};
 const model=dashboardModel(data),sections=[];
 const value=(v,key='value_centimes')=>format(key,v).replace(/\s*(HTG|G)$/,'').replace(/\s+/g,' ');
 const table=(title,rows,page)=>sections.push({headers:[title,'Valeur'],widths:[341,167],right:1,rows,page});
 const entries=(source,pairs)=>pairs.map(([key,label])=>[label,value(source[key],key)]);
 const find=prefix=>model.sections.find(x=>x.headers[0].startsWith(prefix))?.rows||[];
 const projected=data.egg_cost_projection?.state==='projected';
 const net=projected?m.recorded_result_centimes:data.profitability?.period_status==='provisional'?m.recorded_result_centimes:null;
 const status=projected&&Number.isSafeInteger(net)?(net<0?'Perte estimée':net>0?'Bénéfice estimé':'Résultat estimé nul'):Number.isSafeInteger(net)?(net<0?'Perte provisoire':net>0?'Bénéfice provisoire':'Résultat nul provisoire'):'Résultat net non calculable';
 const balances=workspace?.accounts||[],close=code=>balances.find(x=>x.code===code)?.closing;
 const total=workspace?.totals;
 table('Synthèse de direction',[
  ['Chiffre d’affaires',value(m.revenue_centimes)],['Achats et dépenses engagés',value(f.committed_centimes)],
  [projected?'Résultat net estimé':'Résultat net comptable',value(net)],['Trésorerie au '+to,value(total?.closing)],
  ...entries(c,[['supplier_debt_centimes','Dettes fournisseurs actuelles'],['outstanding_centimes','Créances clients actuelles'],['investments_centimes','Investissements cumulés à ce jour'],['investment_gap_centimes','Investissements restant à couvrir']]),
  ['Production de la période',value(m.eggs,'eggs')+' œufs'],['Rejets',value(m.rejected,'eggs')+' œufs']
 ]);
 table('Engagements de la période',entries(f,[['full_cash_centimes','Achats au comptant'],['full_credit_centimes','Achats à crédit'],['mixed_purchases_centimes','Achats avec paiement partiel'],['total_purchases_centimes','Total des achats, investissements compris'],['fixed_investment_centimes','Bâtiments et équipements'],['payroll_centimes','Dépenses de personnel'],['other_commitments_centimes','Autres dépenses engagées']]));
 table('Financement à ce jour',[['Capital investi',value(c.invested_capital_centimes)],['Dettes salariales',value(c.salary_debt_centimes)]]);if(Object.hasOwn(c,'net_book_value_centimes'))table('Patrimoine comptable enregistré · provisoire',[['Immobilisations initiales comptabilisées',value(c.initial_fixed_investments_centimes)],['Total des actifs comptabilisés',value(c.total_assets_book_centimes)],['Total des dettes comptabilisées',value(c.total_liabilities_book_centimes)],['Valeur nette comptable enregistrée',value(c.net_book_value_centimes)]]);
 table('Performance financière et commerciale',[
  ...entries(m,[['revenue_centimes','Chiffre d’affaires'],['cogs_centimes',projected?'Coût des ventes estimé':'Coût des ventes'],['recorded_gross_centimes','Résultat brut'],['recorded_gross_margin_pct','Marge brute'],['accounted_expense_centimes',projected?'Dépenses estimées, coût des ventes inclus':'Dépenses comptabilisées'],['recorded_net_margin_pct','Marge nette']]),
  ['Coûts directs de production',value(f.production_cost_centimes)],['Autres dépenses hors paie et coût des ventes',value(f.other_expense_centimes)],
  ...(!projected&&Number.isSafeInteger(data.partial_recorded_result_centimes)?[['Solde partiel hors écritures manquantes',value(data.partial_recorded_result_centimes)]]:[])
 ],'Finance et trésorerie');
 table('Trésorerie au '+to,[['Caisse',value(close('101'))],['Banque HTG',value(close('102'))],['MonCash',value(close('103'))],['NatCash',value(close('104'))],['Fonds en transit',value(close('105'))],['Disponibilités',value(total?.closing)]]);
 table('Mouvements de la période',[
  ['Ouverture',value(total?.opening)],['Entrées externes',value(total?.entries)],['Sorties externes',value(total?.exits)],['Transferts internes nets',value(total?.transfer_net)],
  ...entries(m,[['customer_inflows_centimes','Encaissements clients'],['customer_outflows_centimes','Sorties de fonds clients'],['received_centimes','Flux clients net']]),
  ['Règlements fournisseurs',value(f.supplier_payments_centimes)],['Paiements hors transferts internes',value(f.payments_centimes)]
 ]);
 table('Production et alimentation',[
  ['Poules vivantes à la clôture',value(a.living,'hens')],['Mortalités de la période',value(a.mortalities,'hens')],
  ...find('Production'),['Stock alimentaire utilisable (kg)',value(a.feed_stock_kg,'kg')],['Autonomie selon la consommation enregistrée (jours)',value(a.feed_autonomy_days,'days')]
 ],'Production, stocks et contrôles');
 table('Stocks actuels · valeurs distinctes',find('Stock et').filter(([label])=>!['Créances','Dettes'].some(s=>label.startsWith(s))));
 table('Contrôles à la date d’édition',find('Contrôles'));
 const codes=data.profitability?.period_issues||[];
 const costNote=projected||data.egg_cost_projection||codes.includes('missing_cost_of_sales')?eggCostNote(data):null;
 const issues=[];
 if(Number.isSafeInteger(total?.closing)&&[total.opening,total.entries,total.exits,total.transfer_net].every(Number.isSafeInteger)&&total.closing!==total.opening+total.entries-total.exits+total.transfer_net)issues.push(['Écart de trésorerie','Comparer les soldes et les mouvements du livre de caisse.']);
 if(costNote)issues.push([projected?'Coût des ventes estimé au coût moyen pondéré':'Calcul automatique des coûts en attente',costNote]);
 for(const code of codes){
  if(costNote&&(code==='missing_cost_of_sales'||code==='missing_expenses'))continue;
  if(code==='accounting_controls'&&costNote&&k.unvalued_movements>0&&!k.pending_postings&&!k.journal_difference_centimes&&!k.production_cost_review_days&&!k.unvalued_flock_events&&!k.pending_recognition_centimes)continue;
  issues.push([profitIssueLabels[code]||'Contrôle à effectuer',code==='missing_expenses'?'Les dépenses enregistrées restent à confirmer.':'Consulter les écarts signalés dans les contrôles comptables.']);
 }
 if(!workspace)issues.push(['Trésorerie non chargée','Vérifier les droits financiers et relancer le rapport.']);
 if(!analysis)issues.push(['Indicateurs techniques incomplets','Vérifier la disponibilité de l’analyse de production.']);
 if(data.commercial?.pending_release_caisses>0)issues.push(['Retraits en attente',number.format(data.commercial.pending_release_caisses)+' caisses à remettre. Vérifier la liste du dépôt.']);
 if(issues.length)sections.push({headers:['Observation','Action proposée'],widths:[256,252],right:2,rows:issues});
 const details=model.sections.filter(x=>x.headers[0]==='Classification'||x.headers[0]==='Évolution'&&x.rows.length>1);
 const commercial=find('Activité');
 if(commercial.length)sections.splice(6,0,{headers:['Activité commerciale actuelle','Valeur'],widths:[341,167],right:1,rows:commercial});
 sections.push(...details);
 if(investments){
  try{const {directionTables}=await import('./investments-ui.mjs');for(const [title,rows] of await directionTables())table(title,rows)}
  catch{table('Patrimoine et participations',[['Situation actuelle','Indisponible']])}
 }
 if(direction){
  try{const {directionReport}=await import('./direction-control.mjs');for(const [title,rows] of await directionReport())table(title,rows)}
  catch{table('Contrôles de la Direction',[['État du rapprochement','Indisponible']])}
 }
 return explainReport({...model,sections,status,costNote});
}

// Presentation only. All amounts and control counts come from the existing scoped reads.
export function explainReport(model){
 const get=name=>model.sections.find(s=>s.headers[0].startsWith(name))?.rows||[];
 const lookup=(section,name)=>get(section).find(([k])=>k.startsWith(name))?.[1];
 const checks=lookup('Contrôles à','Mouvements non valorisés'),pending=Number(String(checks).replace(/\s/g,''))>0;
 const farm=lookup('Production et','Jours de production')==='0';
 const physical=Number(String(lookup('Stocks actuels','Stock physique')).replace(/\s/g,''));
 const none=physical>0&&lookup('Stocks actuels','Quantité valorisée')==='0';
 const missing=k=>{
  if(/Production de la période|Œufs produits|Rejets|Œufs rejetés/.test(k))return farm?'Aucun jour enregistré':'Collectes à vérifier';
  if(/Mortalités|Poules vivantes/.test(k))return 'Effectif à vérifier';
  if(/ponte/.test(k))return 'Ponte ou effectif manquant';
  if(/Autonomie/.test(k))return 'Moyenne indisponible';
  if(/Aliments consommés/.test(k))return 'Consommation non établie';
  if(/restant à couvrir/.test(k))return lookup('Synthèse','Investissements cumulés')==='0,00'?'Sans objet':'Couverture à vérifier';
  if(/Coût|Marge|Résultat|Dépenses comptabilisées|Seuil indicatif|Chiffre d’affaires correspondant/.test(k))return pending?'Coûts à rapprocher':'Base de calcul incomplète';
  if(/Estimation économique/.test(k))return 'Aucune expertise jointe';
  if(/Rentabilité/.test(k))return 'Base non déterminée';
  return 'Source à vérifier';
 };
 for(const s of model.sections){
  if(s.headers.length!==2)continue;
  for(const row of s.rows){
   const [k,v]=row;
   if(/^(Non disponible|n\.d\.|Indisponible)( œufs)?$/.test(v))row[1]=missing(k);
   if(/^-0,00( HTG)?$/.test(v))row[1]=v.slice(1);
   if(none&&/^(Valeur comptabilisée des œufs|Stocks d’œufs)$/.test(k)&&/^0,00( HTG)?$/.test(v))row[1]='Non valorisé';
   if(pending&&/^(Valeur comptabilisée des stocks|Valeur nette comptable|Total des actifs|Actifs comptabilisés)/.test(k))row[0]=k+' (partiel)';
   if(k==='Coûts directs de production')row[0]='Coûts directs inscrits sur la période';
   if(k==='Œufs disponibles hors caisse complète (équivalent théorique)')row[0]='Œufs disponibles hors caisses complètes';
   if(k==='Valeur commerciale du stock d’œufs')row[0]='Valeur commerciale des caisses disponibles';
  }
 }
 if(pending){
  const note=checks+(checks==='1'?' mouvement':' mouvements')+' sans coût comptabilisé. Vérifier les consommations et les charges des premières collectes. Le prix de vente ne fixe pas le coût.';
  if(/non calculable|indétermin|non détermin/i.test(model.status||''))model.costNote=note;
  const obs=get('Observation');
  if(obs.length&&obs[0][0].includes('Calcul automatique'))obs[0]=['Coût des ventes en attente',note];
 }
 return model;
}
