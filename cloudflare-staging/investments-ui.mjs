const api='/api/admin/participations';
const money=v=>Number.isSafeInteger(v)?(v/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}).replace(/\s/g,' ')+' HTG':'Non disponible';
const stamp=t=>t?new Date(t.replace(' ','T')+(t.endsWith('Z')?'':'Z')).toLocaleString('en-US',{timeZone:'America/Port-au-Prince',hour12:true}):'';
const status={active:'En activité',funding:'Financement',closed:'Clôturé',settling:'Liquidation',cancelled:'Annulé'};
const el=(tag,v)=>{const n=document.createElement(tag);if(v!==undefined)n.textContent=v;return n};
const btn=(v,cb)=>{const b=el('button',v);b.type='button';b.onclick=cb;return b};
function choice(label,opts,current,change){
 const a=el('label',label),s=el('select');a.append(s);
 for(const [id,name] of opts)s.add(new Option(name,id,false,id===current));
 s.onchange=()=>change(s.value);return a;
}
function table(parent,title,head,rows){
 const area=el('div');area.className='za-scroll';area.tabIndex=0;
 const t=el('table');t.append(el('caption',title));const h=t.createTHead().insertRow();
 for(const v of head){const th=el('th',v);th.scope='col';h.append(th)}
 const body=t.createTBody();
 for(const row of rows){const tr=body.insertRow();for(const v of row)tr.insertCell().append(v??'—')}
 if(!rows.length){const td=body.insertRow().insertCell();td.colSpan=head.length;td.textContent='Aucune donnée enregistrée.'}
 area.append(t);parent.append(area);
}
async function read(){
 const r=await fetch(api,{credentials:'same-origin',cache:'no-store'});
 if(!r.ok)throw Error('Consultation indisponible.');
 const d=await r.json();if(!d.success||!d.testOnly||!d.legalLocked)throw Error('État du verrou non confirmé.');return d;
}
function patrimoine(d){
 const balance=k=>d.accounts.find(x=>x.code===k)?.balance;
 return [['Actifs comptabilisés',money(d.assetsBook)],['Trésorerie disponible dans les comptes',money(d.available)],['Trésorerie affectée aux cycles',money(d.reserved)],['Créances clients',money(balance('110'))],['Stocks d’œufs',money(balance('120'))],['Stocks alimentaires',money(balance('121'))],['Cheptel',money(balance('150'))],['Bâtiments',money(balance('151'))],['Équipements',money(balance('152'))],['Amortissements cumulés',money(-balance('159'))],['Dettes et autres passifs',money(d.liabilities)],['Dont participations classées en dettes',money(-balance('211'))],['Capitaux propres, résultat inclus',money(d.net)],['Dont apports externes classés en fonds propres',money(-balance('302'))],['Valeur nette comptable de l’entreprise',money(d.net)],['Terrains identifiés dans les immobilisations',d.plans.some(x=>x.category==='Terrain')?money(d.plans.filter(x=>x.category==='Terrain').reduce((n,p)=>n+d.assets.find(a=>a.id===p.asset).book_centimes,0)):'Non ventilé'],['Estimation économique','Non disponible']];
}
export async function directionTables(){
 const d=await read(),out=[['Patrimoine au '+d.today+' · test',patrimoine(d)]];
 const sum=f=>money(d.plans.reduce((n,x)=>n+f(x),0));
 out.push(['Investissements · situation actuelle',[['Récupération financière cumulée',sum(x=>x.recovered)],['Reste à récupérer',sum(x=>x.remaining)],['Documents à transmettre',String(d.docs.filter(x=>!x.sent).length)],['Cycles enregistrés',String(d.cycles.length)]]]);
 for(const c of d.cycles)out.push([c.name+' · '+status[c.status],[['Date de test',c.now],['Capital propre affecté',money(c.raised-c.external)],['Apports externes reçus',money(c.external)],['Financement manquant',money(c.gap)],['Résultat des écritures affectées',money(c.ledgerResult)],['Résultat cumulé après récupération',money(c.result)],['Rentabilité sur apports',c.raised?(100*c.result/c.raised).toFixed(2)+' %':'Non disponible'],['Part de ZEPOUL AYITI',money(c.company)],['Versements effectués',money(c.members.reduce((n,m)=>n+m.principal+m.profit,0))],['Engagements externes résiduels',money(c.members.reduce((n,m)=>n+(m.id==='own'||!m.received||c.status==='closed'?0:m.remaining+m.entitlement),0))],['Réserve disponible',money(c.reserve)],['Échéance suivante',c.schedule[c.reviews.length]?.due||'Sans objet'],['Rapprochement',c.reconciled===d.count&&!c.stale&&c.riskDay===c.now?'Documenté':'À contrôler']]]);
 return out;
}
function documents(parent,d,list,act){
 const link=(ref,key,label)=>{const a=el('a',label);a.href=api+'?'+key+'='+encodeURIComponent(ref);a.target='_blank';a.rel='noopener noreferrer';return a};
 table(parent,'Correspondance individuelle',['Investisseur','Document','Échéance','Statut','Fichier privé','Suivi'],list.map(x=>{
  const p=el('div',x.name),file=el('div'),actions=el('div'),desc=el('div',x.label);
  p.append(el('small',x.email||'Courriel manquant'));
  desc.append(el('small',x.ref),el('small',x.version_of||''));
  if(x.email)p.append(btn('Copier le courriel',async e=>{try{await navigator.clipboard.writeText(x.email);e.target.textContent='Copié'}catch{e.target.textContent='Copie manuelle requise'}}));
  if(x.digest){
   if(x.kind!=='SIG')file.append(link(x.ref,'pdf','Aperçu et impression'));
   const a=link(x.ref,'pdf','Télécharger');a.href+='&download=1';file.append(a,link(x.ref,'verify','SHA-256'));
   if(act&&!x.sent&&x.email)actions.append(btn('Marquer comme envoyé',()=>act('sent',{ref:x.ref,manual:true},'Confirmer l’envoi manuel de '+x.ref+' à '+x.email+' ?')));
   if(act&&x.kind==='SIG'&&!x.validated)actions.append(btn('Contrôler la signature',()=>act('validate',x)));
   if(act&&['INV','AVE','RIN'].includes(x.kind)&&!x.signed)actions.append(btn('Importer le contrat signé',()=>act('signed',x)));
  }else file.textContent='Indisponible';
  if(x.validated||x.signed)actions.append(el('small','Signature contrôlée en test'));
  if(x.sent)actions.append(el('small',[x.sent.actor,stamp(x.sent.at),x.sent.email].join(' · ')));
  return [p,desc,x.due,x.status,file,actions];
 }));
}
export async function reminderCenter(parent,select){
 const d=await read(),pending=d.docs.filter(x=>!x.sent);
 parent.append(btn('Rappels des investissements ('+(pending.length+d.reminders.length)+')',()=>select('investments',{tab:'docs'})),btn('Patrimoine',()=>select('investments',{tab:'plan'})));
 for(const s of d.reminders)parent.append(el('p',s));
 if(pending.length)documents(parent,d,pending);
}
const tabs={home:'Vue d’ensemble',simulate:'Prévisions',register:'Investisseurs',cycle:'Cycles et apports',assign:'Résultats et versements',plan:'Patrimoine',docs:'Documents et rappels'};
const operations={simulate:'Comparer les scénarios',cycle:'Ouvrir un financement fictif',register:'Créer un dossier',profile:'Actualiser le dossier',subscribe:'Souscrire ou réinvestir',receive:'Valider un apport reçu',activate:'Verrouiller et activer',amend:'Modifier le financement',cancel:'Annuler le financement',assign:'Affecter une écriture',link:'Rattacher un lot ou une production',risk:'Rapprocher les comptes',review:'Arrêter le trimestre',pay:'Enregistrer un versement effectué',reserve:'Utiliser la réserve',sell:'Vendre le cheptel',release:'Liquider la réserve',close:'Clôturer',clock:'Avancer la date de test',reverse:'Régulariser',plan:'Planifier la récupération',recover:'Constater une récupération',signed:'Importer le PDF signé',validate:'Contrôler le PDF signé',sent:'Confirmer l’envoi',generate:'Préparer les PDF en attente'};
const groups={cycle:['cycle','subscribe','receive','activate','amend','cancel','clock'],assign:['assign','link','risk','review','pay','reserve','sell','release','close','reverse','clock'],register:['register','profile'],plan:['plan','recover']};
const fields={hens:'Nombre de poules',henPrice:'Prix par poule',lay:'Ponte (%)',mortality:'Mortalité (%)',sellRate:'Commercialisation (%)',price:'Prix de la caisse de 30',feedGrams:'Aliment en g par poule et par jour',feedPrice:'Prix du kg',payroll:'Salaires mensuels',medicine:'Médicaments par mois',transport:'Transport par mois',other:'Autres charges mensuelles',structure:'Charges structurelles mensuelles admissibles',buffer:'Besoin de trésorerie'};
function scenarios(parent,arr){
 table(parent,'Prévisions sur 18 mois · aucun rendement garanti',['Scénario','Œufs par jour','Œufs par mois','Caisses vendues par mois','Ventes par mois','Charges par mois','Charges du cycle, achat inclus','Résultat','Seuil en caisses par mois','Capital nécessaire','Rentabilité'],arr.map(x=>[x.scenario,x.eggs,x.monthlyEggs,x.sold,money(x.monthlyRevenue),money(x.monthlyCost),money(x.cost),money(x.result),x.breakEven,x.roi===null?'Non disponible':x.roi+' %']));
}
export async function mountInvestments(root,{getWriteHeaders,tab='home',modules,select,cycleId:requested}={}){
 let d=await read(),page=tab==='sell'?'assign':tab,op=tab,cycleId=requested,personId,doc,inputs={},projection,notice='',busy=false,retry;
 const can=d.director&&typeof getWriteHeaders==='function',name=id=>id==='own'?'ZEPOUL AYITI':d.investors.find(x=>x.id===id)?.name;
 const container=el('section');container.className='za-invest';root.replaceChildren(container);
 const message=el('p');message.setAttribute('role','status');
 async function act(action,params,question){
  if(busy)return;
  if(['signed','validate'].includes(action)&&params.kind){doc=params;op=action;draw();container.scrollIntoView();return}
  if(question&&!window.confirm(question))return;
  busy=true;message.textContent='Validation en cours…';
  try{
   const body={action,...params,testOnly:true,confirmed:true,revision:d.revision},key=JSON.stringify(body);
   if(retry&&retry.key!==key)throw Error('Réponse incertaine. Actualisez le dossier avant toute autre opération.');
   retry??={key,id:crypto.randomUUID()};
   const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
   const r=await fetch(api,{credentials:'same-origin',method:'POST',headers,body:JSON.stringify({...body,id:retry.id})}),v=await r.json();
   if(!r.ok||!v.success){if(r.status<500)retry=null;throw Error(v.message||'Accès ou validation refusé.')}
   retry=null;
   if(action==='simulate'){projection=v.forecast;notice='Simulation sans écriture comptable.'}
   else{
    notice='Opération enregistrée.';message.textContent=notice;
    d=await read();
    if(action==='cycle'){cycleId=v.id;op='subscribe'}
    if(action==='register'){personId=d.events.find(x=>x.id===v.id)?.person;op='profile'}
    if(action==='subscribe'){personId=params.person;page='cycle';op='receive';notice='Souscription enregistrée. Enregistrez maintenant le montant effectivement reçu et son justificatif.'}
    if(action==='receive'){personId=params.person;if(personId!=='own'){page='register';op='profile'}else{page='cycle';op='cycle'}notice='Apport enregistré. Les participations sont actualisées.'}
    if(v.pending)notice+=' PDF en attente : utilisez « Préparer les PDF en attente » dans le dossier.';
    if(page==='docs')op='docs';
    else if(page==='register'&&['signed','validate','sent','generate'].includes(action))op='profile';
   }
   draw();
  }catch(e){message.textContent=e.message;message.scrollIntoView({block:'nearest'})}
  finally{busy=false}
 }
 function draw(){
  container.replaceChildren(el('h2','Investissements & Participations'),el('p','Staging · Données fictives uniquement. Collecte réelle verrouillée. Les durées de récupération et le taux de réserve restent provisoires.'));
  const nav=el('div');nav.className='za-tabs';
  for(const [key,label] of Object.entries(tabs)){
   if(key==='simulate'&&!can)continue;
   const b=btn(label,()=>{page=op=key;draw()});b.setAttribute('aria-pressed',String(page===key));nav.append(b);
  }
  container.append(nav,message);message.textContent=notice;notice='';
  const controls=el('div');controls.className='za-grid';container.append(controls);
  const c=d.cycles.find(x=>x.id===cycleId)||d.cycles[0],i=d.investors.find(x=>x.id===personId)||d.investors[0];
  if(c&&['home','cycle','assign','plan'].includes(page))controls.append(choice('Cycle',d.cycles.map(x=>[x.id,x.name]),c.id,v=>{cycleId=v;draw()}));
  if(i&&page==='register')controls.append(choice('Dossier',d.investors.map(x=>[x.id,x.name]),i.id,v=>{personId=v;op='profile';draw()}));
  if(can&&groups[page])controls.append(choice('Opération',groups[page].map(k=>[k,operations[k]]),op,v=>{op=v;draw()}));
  if(c&&['cycle','assign'].includes(page))container.append(el('p',c.name+' · '+status[c.status]+' · '+c.now+' · Trésorerie libre du cycle '+money(c.free)+' · '+(c.reconciled===d.count&&c.riskDay===c.now&&!c.stale?'Rapprochement documenté':'Rapprochement requis avant distribution')));
  // Keep the existing accounting and signature controls; expose the ordinary workflow directly.
  const jump=(target,operation,cycle,person)=>{page=target;op=operation;if(cycle)cycleId=cycle;if(person)personId=person;draw();container.scrollIntoView({block:'start'})};
  if(can&&page==='register'){
   const quick=el('div');quick.className='za-grid';
   quick.append(btn('Nouvel investisseur',()=>jump('register','register')));
   if(i&&i.status==='active'&&op!=='register'){
    const funding=d.cycles.filter(x=>x.status==='funding'&&x.now<=x.deadline);
    if(funding.length){
     const selected=funding.find(x=>x.id===cycleId)||funding[0],member=selected.members.find(m=>m.id===i.id);
     quick.append(choice('Cycle pour cet investisseur',funding.map(x=>[x.id,x.name]),selected.id,v=>{cycleId=v;draw()}));
     if(!member)quick.append(btn('Ajouter un apport',()=>jump('cycle','subscribe',selected.id,i.id)));
     else if(member.received<member.pledged)quick.append(btn('Enregistrer un apport reçu',()=>jump('cycle','receive',selected.id,i.id)));
     else quick.append(el('p','Apport intégralement reçu pour ce cycle.'));
    }else quick.append(el('p','Aucun cycle ouvert au financement. Créez un cycle avant d’enregistrer un apport.'),btn('Nouveau cycle',()=>jump('cycle','cycle')));
   }
   if(i&&op!=='register')quick.append(btn('Documents de l’investisseur',()=>container.querySelector('[data-investor-documents]')?.scrollIntoView({block:'start'})));
   container.append(quick);
  }
  if(can&&page==='cycle'){
   const quick=el('div');quick.className='za-grid';
   quick.append(btn('Nouveau cycle',()=>jump('cycle','cycle')));
   if(c?.status==='funding'&&c.now<=c.deadline){
    const own=c.members.find(m=>m.id==='own');
    if(!own)quick.append(btn('Ajouter un apport ZEPOUL AYITI',()=>jump('cycle','subscribe',c.id,'own')));
    else if(own.received<own.pledged)quick.append(btn('Ajouter un apport ZEPOUL AYITI',()=>jump('cycle','receive',c.id,'own')));
    else quick.append(el('p','Apport ZEPOUL AYITI intégralement mobilisé : '+money(own.received)));
    if(d.investors.some(x=>x.status==='active'&&!c.members.some(m=>m.id===x.id))||!c.members.some(m=>m.id==='own'))quick.append(btn('Nouvelle souscription',()=>jump('cycle','subscribe',c.id)));
    if(c.members.some(m=>m.received<m.pledged))quick.append(btn('Enregistrer un apport reçu',()=>jump('cycle','receive',c.id)));
   }
   quick.append(btn('Investisseurs et documents',()=>jump('register','profile')));
   container.append(quick);
  }
  const independent=['register','profile','cycle','simulate','plan','reverse','signed','validate'].includes(op);
  const eligible=op==='subscribe'?c?.status==='funding'&&c.now<=c.deadline&&(!c.members.some(m=>m.id==='own')||d.investors.some(x=>x.status==='active'&&!c.members.some(m=>m.id===x.id))):op==='receive'?c?.status==='funding'&&c.now<=c.deadline&&c.members.some(m=>m.received<m.pledged):op==='profile'?!!i:true;
  if(can&&!eligible)container.append(el('p',op==='profile'?'Créez d’abord un dossier investisseur.':'Aucun participant admissible pour cette opération dans le cycle sélectionné.'));
  if(can&&eligible&&operations[op]&&(independent||c)&&(op!=='reverse'||c)){
   const form=el('form');form.className='za-grid';container.append(form);
   const parsers={},preset=independent?{}:{cycle:c.id};
   function field(k,label,type='text',value='',required=true){
    const a=el('label',label+(type==='amount'?' (HTG)':'')),x=el(Array.isArray(type)?'select':'input');a.append(x);form.append(a);x.name=k;x.required=required;
    if(Array.isArray(type)){for(const [id,title] of type)x.add(new Option(title,id,false,id===value))}
    else{
     x.type=['amount','percent','int'].includes(type)?'number':type;
     if(type==='file')x.accept='application/pdf';
     else if(x.type==='number'){x.min='0';x.step=type==='int'?'1':'0.01';if(type==='percent')x.max='100';x.value=value===''?'':type==='int'?value:value/100}
     else if(type!=='checkbox')x.value=value;
    }
    parsers[k]=async()=>{
     if(type==='file'){
      const file=x.files[0];if(!file||file.size>1500000)throw Error('PDF de 1,5 Mo maximum.');
      return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)});
     }
     if(type==='checkbox')return x.checked;
     if(type==='amount'||type==='percent'){if(!/^\d+(?:\.\d{1,2})?$/.test(x.value))throw Error('Deux décimales au maximum.');const [n,f='']=x.value.split('.');return Number(n+f.padEnd(2,'0'))}
     return type==='int'?Number(x.value):x.value.trim();
    };return x;
   }
   const amount=(k='amount',label='Montant',v)=>field(k,label,'amount',v);
   const check=(k,label,required)=>field(k,label,'checkbox','',required);
   const basis=()=>field('basis','Décision et justification (5 à 200 caractères)');
   const proof=()=>field('proof','Référence unique du justificatif');
   const date=(k,label,v=d.today)=>field(k,label,'date',v);
   const note=s=>{const p=el('p',s);p.className='za-wide';form.append(p)};
   const list=a=>a.map(x=>[x.id,x.name||x.label||[x.day,x.lot||x.source_ref||x.id].join(' · ')]);
   if(['register','profile'].includes(op)){
    if(op==='register')field('name','Nom complet ou raison sociale');else{preset.person=i?.id;check('inactive','Dossier inactif',false).checked=i?.status==='inactive'}
    const p=op==='profile'?i:null;
    field('email','Courriel','email',p?.email);field('phone','Téléphone facultatif','tel',p?.phone,false);field('identification','Référence d’identification si nécessaire','text',p?.identification,false);
   }
   if(['simulate','cycle'].includes(op)){
    note('Mois de 30 jours. Les scénarios font varier la ponte de 5 points, le prix de 5 % et le coût alimentaire de 10 % en sens inverse. Les moyennes de ponte et de consommation disponibles sont reprises du registre.');
    for(const [k,label] of Object.entries(fields))field(k,label,['hens','feedGrams'].includes(k)?'int':['lay','mortality','sellRate'].includes(k)?'percent':'amount',inputs[k]??d.history?.[k]??'');
   }
   if(op==='cycle'){
    field('name','Nom du cycle');field('lot','Référence du lot de poules');date('start','Début des 18 mois');
    field('rate','Réserve provisoire (%)','percent',800);field('account','Hypothèse comptable de test',[['211','Droits en dettes'],['302','Apports en fonds propres']]);
   }
   if(['cycle','amend'].includes(op)){
    const v=op==='amend'?c:null;
    amount('budget','Budget',v?.budget??projection?.[1].cost);amount('goal','Objectif de financement',v?.goal??projection?.[1].capital);
    date('deadline','Fin du financement',v?.deadline);basis();
    if(v){field('hens','Nouvel effectif','int',c.hens);proof()}
   }
   if(['subscribe','receive','pay'].includes(op)){
    const opts=op==='subscribe'?[['own',name('own')],...list(d.investors.filter(x=>x.status==='active'))].filter(([id])=>!c.members.some(m=>m.id===id)):c.members.filter(x=>op==='receive'?x.received<x.pledged:op!=='pay'||x.id!=='own').map(x=>[x.id,name(x.id)]);
    field('person','Participant',opts,personId);
    if(op!=='pay')amount();
    if(op==='subscribe'){
     if(personId==='own')note('ZEPOUL AYITI : fonds propres affectés au cycle. Aucun apport externe ni dette envers la société.');
     else note('Étape 1 sur 2 : montant souscrit. La convention est générée, puis vous indiquez le montant effectivement reçu.');
     field('previous','Origine des fonds',[['','Nouvel apport'],...list(d.cycles.filter(v=>v.status==='closed'))],'',false);
     check('voluntary','Réinvestissement volontaire après règlement du cycle précédent',false);field('basis','Décision de réinvestissement le cas échéant','text','',false);
    }else{if(op==='receive')note(personId==='own'?'Montant de fonds propres effectivement mobilisé. La disponibilité en banque est contrôlée, sans nouvel encaissement.':'Étape 2 : montant effectivement reçu. Le reçu et la fiche de participation sont générés automatiquement.');proof()}
    if(op==='pay'){amount('principal','Capital remboursé',0);amount('profit','Bénéfice versé',0);check('paid','Je confirme le versement bancaire de test effectué.')}
   }
   if(op==='activate')check('policy','Je valide en test la base de réserve sur résultat positif, ses utilisations et sa libération au terme.');
   if(op==='clock')date('date','Prochaine date fictive',c.schedule[c.reviews.length]?.due||c.end);
   if(op==='assign'){
    field('source','Écriture validée',d.sources.filter(x=>!x.reversed&&x.assigned<10000).map(x=>[x.id,x.day+' · '+x.source_ref+' · reste '+(100-x.assigned/100)+' %']));
    field('bps','Part imputée (%)','percent',10000);field('tag','Nature de l’opération');note('Seules les charges communes se ventilent. Documentez la clé de répartition. La somme des parts ne peut pas dépasser 100 %.');
   }
   if(op==='link'){
    const map={lot:d.lots,stock:d.stocks,production:d.production};
    const group=field('group','Origine',[['lot','Cheptel'],['stock','Stock'],['production','Production']]),source=field('source','Pièce',list(map.lot));
    group.onchange=()=>{source.replaceChildren();for(const [id,title] of list(map[group.value]))source.add(new Option(title,id))};
   }
   if(op==='risk'){
    amount('needs','Besoins futurs',c.needs);amount('obligations','Obligations hors dettes déjà comptabilisées',c.obligations);
    note('Dettes affectées '+money(c.debt)+' · Banque '+money(d.bank)+' · Trésorerie totale '+money(d.available)+' · Affectée '+money(d.reserved));
    check('checked','J’ai rapproché les comptes, les imputations, les taxes et les obligations.');
    if(c.unassigned?.length){note('Charges ou dettes restant à affecter · '+c.unassigned.join(', '));check('excluded','Les soldes de ces écritures sont hors cycle. Je justifie cette exclusion dans la décision.',false)}
   }
   if(op==='review')amount('capital','Capital remboursable cumulé autorisé',c.reviews.at(-1)?.capital||0);
   if(op==='reserve'){field('source','Charge imputée',list(c.entries.filter(x=>x.charge>0)));amount()}
   if(op==='release')check('noFlock','Absence exceptionnelle de cheptel documentée',false);
   if(op==='sell'){field('exit','Sortie physique finale non valorisée',list(d.exits));amount('amount','Prix de vente encaissé en banque')}
   if(op==='reverse')field('target','Opération à corriger',d.events.filter(x=>['pay','assign','receive'].includes(x.action)&&x.cycle===c.id&&!d.voided.includes(x.id)).map(x=>[x.id,[x.day,operations[x.action],x.proof||x.entry?.id].join(' · ')]));
   if(op==='plan'){
    field('asset','Immobilisation du registre',list(d.assets.filter(a=>a.acquisition_verified)));field('category','Catégorie',['Terrain','Construction','Bâtiment','Poulailler','Installation','Équipement','Autre immobilisation'].map(x=>[x,x]));
    date('start','Début de récupération');field('months','Durée provisoire en mois','int',48);
   }
   if(op==='recover'){field('plan','Investissement',list(d.plans));amount();check('noOverlap','Aucune déduction en double avec les charges et amortissements.')}
   if(['signed','validate'].includes(op)){
    preset.ref=doc.ref;note(doc.name+' · '+doc.ref+' · SHA-256 '+doc.digest);
    if(op==='signed')field('file','PDF signé (1,5 Mo maximum)','file');
    else{preset.digest=doc.digest;check('signatureChecked','J’ai contrôlé le contenu, la signature et l’empreinte de cette version de test.')}
   }
   if(['sell','recover','cancel'].includes(op))proof();
   if(['activate','cancel','risk','assign','link','review','reserve','release','sell','close','plan','recover','reverse','validate'].includes(op))basis();
   const submit=el('button',operations[op]);submit.type='submit';form.append(submit);
   form.onsubmit=async e=>{
    e.preventDefault();if(busy||submit.disabled)return;submit.disabled=true;
    try{
     const params={...preset};for(const [k,fn] of Object.entries(parsers))params[k]=await fn();
     if(['cycle','simulate'].includes(op)){
      inputs={};for(const k of Object.keys(fields)){inputs[k]=params[k];delete params[k]}params.inputs=inputs;
     }
     await act(op,params,op==='simulate'?null:operations[op]+' · Confirmer cette opération fictive ?');
    }catch(error){message.textContent=error.message}finally{submit.disabled=false}
   };
  }
  if(page==='simulate'&&projection){scenarios(container,projection);container.append(btn('Reprendre ces hypothèses dans un cycle',()=>{page=op='cycle';draw()}))}
  if(page==='home'){
   table(container,'Situation par cycle',['Cycle','État','Capital propre','Externe','À financer','Résultat affecté','Trésorerie','Prochain arrêté'],d.cycles.map(x=>[x.name,status[x.status],money(x.raised-x.external),money(x.external),money(x.gap),money(x.ledgerResult),money(x.cash),x.schedule[x.reviews.length]?.due]));
   container.append(btn('Rappels et documents à envoyer ('+d.docs.filter(x=>!x.sent).length+')',()=>{page=op='docs';draw()}));
  }
  if(c&&['home','cycle','assign'].includes(page)){
   container.append(el('h3',c.name+' · '+c.start+' au '+c.end),el('p','Lot '+c.lot+' · '+c.hens+' poules · Budget '+money(c.budget)+' · Objectif '+money(c.goal)+' · Reçu '+money(c.raised)+' · Fin du financement '+c.deadline));
   table(container,'Participations '+(c.locked?'définitives':'provisoires'),['Participant','Souscrit','Reçu','Reste à verser','Part','Gain ou perte','Capital versé en retour','Bénéfice versé','Capital autorisé restant','Bénéfice autorisé restant'],c.members.map(m=>[name(m.id),money(m.pledged),money(m.received),money(m.pledged-m.received),m.percent+' %',money(m.share),money(m.principal),money(m.profit),money(m.capitalDue),money(m.profitDue)]));
   if(page==='cycle')scenarios(container,c.simulation);
   table(container,'Résultats des opérations affectées',['Écritures','Récupération','Résultat ajusté','Part entreprise','Base de réserve','Taux','Constitué','Utilisations','Réserve','Potentiellement distribuable'],[[money(c.ledgerResult),money(c.recovered),money(c.result),money(c.company),money(Math.max(0,c.result)),c.rate/100+' %',money(c.constituted),money(c.used),money(c.reserve),money(c.distributable)]]);
   table(container,'Échéancier trimestriel',['Date','Trimestre','Cumul','Pertes antérieures','Capital autorisé cumulé','État'],c.schedule.map(q=>[q.due,...[q.net,q.cumulative,q.previousLoss].map(v=>q.due<=c.now?money(v):'—'),money(q.review?.capital),q.review?'Arrêté':'À venir ou à traiter']));
   if(page==='assign'){
    table(container,'Écritures affectées',['Date','Source','Nature','Résultat','Trésorerie','Dettes'],c.entries.map(x=>[x.day,x.id,x.kind,money(x.net),money(x.cash),money(x.debt)]));
    table(container,'Historique du cycle',['Date','Opération','Justification','Référence','Auteur'],d.events.filter(e=>e.cycle===c.id).map(e=>[e.day,operations[e.action],e.basis,e.proof||e.ref||e.link,e.actor]));
   }
  }
  if(page==='register'&&i){
   container.append(el('h3',i.name),el('p',[i.id,i.day,i.email,i.phone,i.status==='inactive'?'Inactif':'Actif'].join(' · ')));
   const rows=d.cycles.flatMap(x=>x.members.filter(m=>m.id===i.id).map(m=>[x.name,m.percent+' %',m.pledged,m.received,m.principal,m.exposed||0,m.profit,m.loss||0,m.previous?m.pledged:0]));
   rows.push(['Total','',...Array.from({length:7},(_,k)=>rows.reduce((n,r)=>n+r[k+2],0))]);
   table(container,'Dossier individuel',['Cycle','Part','Souscrit','Investi','Remboursé','Exposé','Bénéfices reçus','Pertes','Réinvestissement souscrit'],rows.map(r=>[...r.slice(0,2),...r.slice(2).map(money)]));
   table(container,'Mouvements',['Date','Cycle','Opération','Montant','Justificatif'],d.events.filter(e=>e.person===i.id&&e.amount).map(e=>[e.day,d.cycles.find(x=>x.id===e.cycle)?.name,operations[e.action]+(d.voided.includes(e.id)?' · contrepassé':''),money(e.amount),e.proof]));
   const docSection=el('section');docSection.setAttribute('data-investor-documents','');docSection.append(el('h3','Documents et rappels de '+i.name));
   const personalDocs=d.docs.filter(x=>x.investor===i.id);
   if(can&&personalDocs.some(x=>!x.digest))docSection.append(btn(operations.generate,()=>act('generate',{})));
   documents(docSection,d,personalDocs,can?act:null);
   container.append(docSection);
  }
  if(page==='plan'){
   table(container,'Patrimoine · soldes du grand livre',['Poste','Valeur'],patrimoine(d));
   if(modules?.has('finance'))container.append(btn('Registre comptable des immobilisations',()=>select('finance',{auditTab:'opening'})));
   table(container,'Immobilisations du registre · détail inclus dans les actifs',['Bien','Coût initial','Amortissement','Valeur nette comptable'],d.assets.map(a=>[a.label,money(a.acquisition_centimes),money(a.depreciation_centimes),a.acquisition_verified?money(a.book_centimes):'À rapprocher']));
   table(container,'Récupération financière hors amortissement',['Bien','Catégorie','Initial','Récupéré','Reste','Durée','Progression','Admissible à ce jour'],d.plans.map(p=>[p.name,p.category,money(p.amount),money(p.recovered),money(p.remaining),p.months+' mois',(100*p.recovered/p.amount).toFixed(2)+' %',money(p.allowed)]));
   for(const p of d.plans){const a=el('details');a.append(el('summary','Échéancier · '+p.name));table(a,p.name,['Échéance','Quote-part'],p.schedule.map(x=>[x.due,money(x.amount)]));container.append(a)}
  }
  if(page==='docs'){
   for(const r of d.reminders)container.append(el('p',r));
   if(can&&d.docs.some(x=>!x.digest))container.append(btn(operations.generate,()=>act('generate',{})));
   container.append(el('p','La confirmation manuelle consigne l’envoi déclaré. Elle ne prouve pas la réception.'));
   documents(container,d,d.docs,can?act:null);
  }
 }
 draw();
}
