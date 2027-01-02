const api='/api/admin/participations';
const money=v=>Number.isSafeInteger(v)?((v||0)/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2}).replace(/\s/g,' ')+' HTG':'Non disponible';
const financingGap=c=>c.status==='funding'?money(c.gap):'—';
const upcoming=c=>['funding','active'].includes(c.status)?c.schedule.find(q=>!q.review)?.due||'—':'—';
const stamp=t=>t?new Date(t.replace(' ','T')+(t.endsWith('Z')?'':'Z')).toLocaleString('fr-FR',{timeZone:'America/Port-au-Prince',hourCycle:'h23'}):'';
const status={active:'En activité',funding:'Financement',closed:'Clôturé',settling:'Liquidation',cancelled:'Annulé'};
const el=(tag,v)=>{const n=document.createElement(tag);if(v!==undefined)n.textContent=v;return n};
const btn=(v,cb)=>{const b=el('button',v);b.type='button';b.onclick=cb;return b};
function option(name,id,selected=false){
 const o=el('option',name);o.value=id;o.selected=selected;return o;
}
function choice(label,opts,current,change){
 const a=el('label',label),s=el('select');a.append(s);
 for(const [id,name] of opts)s.add(option(name,id,id===current));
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
 const negative=n=>Number.isSafeInteger(n)?money(-n):"Non disponible";
 const balance=k=>d.accounts.find(x=>x.code===k)?.balance;
 return [['Actifs comptabilisés',money(d.assetsBook)],['Trésorerie disponible dans les comptes',money(d.available)],['Trésorerie affectée aux cycles',money(d.reserved)],['Créances clients',money(balance('110'))],['Stocks d’œufs',money(balance('120'))],['Stocks alimentaires',money(balance('121'))],['Cheptel',money(balance('150'))],['Bâtiments',money(balance('151'))],['Équipements',money(balance('152'))],['Amortissements cumulés',negative(balance('159'))],['Dettes et autres passifs',money(d.liabilities)],['Dont participations classées en dettes',negative(balance('211'))],['Capitaux propres, résultat inclus',money(d.net)],['Dont apports externes classés en fonds propres',negative(balance('302'))],['Valeur nette comptable de l’entreprise',money(d.net)],['Terrains identifiés dans les immobilisations',d.plans.some(x=>x.category==='Terrain')?money(d.plans.filter(x=>x.category==='Terrain').reduce((n,p)=>n+d.assets.find(a=>a.id===p.asset).book_centimes,0)):'Non ventilé'],['Estimation économique','Non disponible']];
}
export async function directionTables(){
 const d=await read(),out=[['Patrimoine au '+d.today,patrimoine(d)]];
 const sum=f=>money(d.plans.reduce((n,x)=>n+f(x),0));
 out.push(['Investissements · situation actuelle',[['Récupération financière cumulée',sum(x=>x.recovered)],['Reste à récupérer',sum(x=>x.remaining)],['Documents à transmettre',String(d.docs.filter(x=>!x.sent).length)],['Cycles enregistrés',String(d.cycles.length)]]]);
 for(const c of d.cycles)out.push([c.name+' · '+status[c.status],[['Date de situation',c.now],['Capital propre affecté',money(c.raised-c.external)],['Apports externes reçus',money(c.external)],['Financement manquant',financingGap(c)],['Résultat des écritures affectées',money(c.ledgerResult)],['Résultat cumulé après récupération',money(c.result)],['Rentabilité sur apports',c.raised?(100*c.result/c.raised).toFixed(2).replace('.',',')+' %':'Non disponible'],['Part de ZEPOUL AYITI',money(c.company)],['Versements effectués',money(c.members.reduce((n,m)=>n+m.principal+m.profit,0))],['Engagements externes résiduels',money(c.members.reduce((n,m)=>n+(m.id==='own'||!m.received||c.status==='closed'?0:m.remaining+m.entitlement),0))],['Réserve disponible',money(c.reserve)],['Échéance suivante',upcoming(c)==='—'?'Sans objet':upcoming(c)],['Rapprochement',c.reconciled===d.count&&!c.stale&&c.riskDay===c.now?'Documenté':'À contrôler']]]);
 if(d.docs.some(x=>!x.sent))out.push(['Suivi des documents à transmettre',d.docs.filter(x=>!x.sent).map(x=>[x.label+' · '+x.ref,x.digest?x.status:'Original à générer'])]);
 return out;
}
function documents(parent,d,list,act){
 const link=(ref,key,label)=>{const a=el('a',label);a.href=api+'?'+key+'='+encodeURIComponent(ref);a.target='_blank';a.rel='noopener noreferrer';return a};
 table(parent,'Correspondance individuelle',['Investisseur','Document','Échéance','Statut','Fichier privé','Suivi'],list.map(x=>{
  const p=el('div',x.name),file=el('div'),actions=el('div'),desc=el('div',x.label);
  p.append(el('small',x.email||'Courriel manquant'));
  desc.append(el('small',d.cycles.find(c=>c.id===x.cycle)?.name||''),el('small',x.ref),el('small',x.version_of||''));
  if(x.email)p.append(btn('Copier le courriel',async e=>{try{await navigator.clipboard.writeText(x.email);e.target.textContent='Copié'}catch{e.target.textContent='Copie manuelle requise'}}));
  if(x.digest){
   if(x.kind!=='SIG')file.append(link(x.ref,'pdf','Aperçu et impression'));
   const a=link(x.ref,'pdf','Télécharger');a.href+='&download=1';a.removeAttribute('target');a.download=x.ref+'.pdf';file.append(a,link(x.ref,'verify','SHA-256'));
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
const tabs={home:'Vue d’ensemble',cycle:'Investissements',assign:'Versements'};
const section=p=>({simulate:'home',plan:'home',register:'cycle',docs:'assign'})[p]||p;
const operations={simulate:'Comparer les scénarios',cycle:'Ouvrir un financement fictif',register:'Créer un dossier',profile:'Actualiser le dossier',subscribe:'Souscrire ou réinvestir',receive:'Valider un apport reçu',activate:'Verrouiller et activer',amend:'Modifier le financement',cancel:'Annuler le financement',assign:'Affecter une écriture',link:'Rattacher un lot ou une production',risk:'Rapprocher les comptes',review:'Arrêter le trimestre',pay:'Enregistrer un versement effectué',reserve:'Utiliser la réserve',sell:'Vendre le cheptel',release:'Liquider la réserve',close:'Clôturer',clock:'Avancer la date de test',reverse:'Régulariser',plan:'Planifier la récupération',recover:'Constater une récupération',signed:'Importer le PDF signé',validate:'Contrôler le PDF signé',sent:'Confirmer l’envoi',generate:'Préparer les PDF en attente'};
const groups={cycle:['cycle','subscribe','receive','activate','amend','cancel','clock'],assign:['assign','link','risk','review','pay','reserve','sell','release','close','reverse','clock'],register:['register','profile'],plan:['plan','recover']};
const fields={hens:'Nombre de poules',henPrice:'Prix par poule',lay:'Ponte (%)',mortality:'Mortalité (%)',sellRate:'Commercialisation (%)',price:'Prix de la caisse de 30',feedGrams:'Aliment en g par poule et par jour',feedPrice:'Prix du kg',payroll:'Salaires mensuels',medicine:'Médicaments par mois',transport:'Transport par mois',other:'Autres charges mensuelles',structure:'Charges structurelles mensuelles admissibles',buffer:'Besoin de trésorerie'};
function scenarios(parent,arr){
 table(parent,'Prévisions sur 18 mois · aucun rendement garanti',['Scénario','Œufs par jour','Œufs par mois','Caisses vendues par mois','Ventes par mois','Charges par mois','Charges du cycle, achat inclus','Résultat','Seuil en caisses par mois','Capital nécessaire','Rentabilité'],arr.map(x=>[x.scenario,x.eggs,x.monthlyEggs,x.sold,money(x.monthlyRevenue),money(x.monthlyCost),money(x.cost),money(x.result),x.breakEven,x.roi===null?'Non disponible':x.roi+' %']));
}
export async function mountInvestments(root,{getWriteHeaders,tab='home',modules,select,cycleId:requested}={}){
 let reinvestFrom,direct=false,company=false,returnTo, d=await read(),page=tab==='sell'?'assign':tab,op=tab==='assign'?'summary':tab,cycleId=requested||d.cycles.find(x=>x.status==='active')?.id,creating=false,personId,doc,inputs={},projection,notice='',busy=false,retry;
 if(page==='register'&&d.investors.length)op='profile';
 const can=d.director&&typeof getWriteHeaders==='function',name=id=>id==='own'?'ZEPOUL AYITI':d.investors.find(x=>x.id===id)?.name;
 const container=el('section');container.className='za-invest';root.replaceChildren(container);
 const message=el('p');message.setAttribute('role','status');
 async function act(action,params,question){
  if(busy)return;
  if(['signed','validate'].includes(action)&&params.kind){doc=params;op=action;draw();container.scrollIntoView();return}
  if(question&&!window.confirm(question))return;
  busy=true;message.textContent='Validation en cours…';
  try{
   const body={action,...params,deferPdf:true,testOnly:true,confirmed:true,revision:d.revision},key=JSON.stringify(body);
   if(retry&&retry.key!==key)throw Error('Réponse incertaine. Actualisez le dossier avant toute autre opération.');
   retry??={key,id:crypto.randomUUID()};
   const headers=new Headers(await getWriteHeaders());headers.set('content-type','application/json');
   let r,v;
   try{
    r=await fetch(api,{credentials:'same-origin',method:'POST',headers,body:JSON.stringify({...body,id:retry.id})});
    v=await r.json();
   }catch{
    // A transport error can follow a committed write. Never replay the financial operation here.
    const snapshot=await read().catch(()=>null);
    if(!snapshot?.events.some(e=>e.id===retry.id)){
     if(['generate','simulate'].includes(action))retry=null;
     throw Error(action==='generate'?'Préparation des PDF interrompue. Consultez les documents en attente.':'Réponse incertaine. Actualisez le dossier avant toute autre opération.');
    }
    v={success:true,id:retry.id,pending:true};
    r={ok:true};
   }
   if(!r.ok||!v.success){if(r.status<500)retry=null;throw Error(v.message||'Accès ou validation refusé.')}
   if(action==='simulate'){projection=v.forecast;notice='Simulation sans écriture comptable.'}
   else{
    notice='Opération enregistrée.';message.textContent=notice;
    try{d=await read()}catch{throw Error('Opération enregistrée. Actualisez le dossier pour consulter le nouveau solde.')}
    if(action==='cycle'){
     cycleId=v.id;op=returnTo?'subscribe':'summary';
     if(returnTo){personId=returnTo;direct=true;company=personId==='own';returnTo=undefined}
     else{direct=false;company=false;personId=undefined}
    }
    if(action==='register'){
     personId=d.events.find(x=>x.id===v.id)?.person;op='profile';
     if(creating&&personId){creating=false;page='cycle';direct=true;op='subscribe'}
    }
    if(action==='pay'){direct=false;op='summary'}
    if(action==='subscribe'){personId=params.person;page='cycle';op='receive';direct=true;company=personId==='own';notice=company?'Engagement enregistré. Confirmez le montant mobilisé et son justificatif.':'Souscription enregistrée. Enregistrez maintenant le montant effectivement reçu et son justificatif.'}
    if(action==='receive'){
     personId=params.person;direct=false;company=false;
     if(personId!=='own'){page='register';op='profile'}
     else{page='cycle';op='summary'}
     notice='Apport enregistré. Les participations sont actualisées.';
    }
    if((v.pending||v.replay)&&d.docs.some(x=>x.event_id===v.id&&!x.digest)){
     message.textContent=notice+' Préparation des PDF…';
     try{
      const h=new Headers(await getWriteHeaders());h.set('content-type','application/json');
      await fetch(api,{credentials:'same-origin',method:'POST',headers:h,body:JSON.stringify({action:'generate',testOnly:true,confirmed:true,id:crypto.randomUUID(),revision:d.revision})});
      d=await read();
     }catch{ /* The confirmed operation stays visible even if the PDF service is unavailable. */ }
    }
    if(d.docs.some(x=>x.event_id===v.id&&!x.digest))notice+=' PDF en attente : utilisez « Préparer les PDF en attente » dans le dossier.';
    if(['signed','validate'].includes(action))page='docs';
    if(page==='docs')op='docs';
    else if(page==='register'&&['signed','validate','sent','generate'].includes(action))op='profile';
    if(['activate','cancel','close'].includes(action))op='summary';
   }
   retry=null;draw();message.scrollIntoView({block:'nearest'});
  }catch(e){message.textContent=e.message;message.scrollIntoView({block:'nearest'})}
  finally{busy=false}
 }
 function draw(){
  container.replaceChildren(el('h2','Investissements & Participations'),el('p','Staging · Données fictives uniquement. Collecte réelle verrouillée. Les durées de récupération et le taux de réserve restent provisoires.'));
  const nav=el('div');nav.className='za-tabs';
  const funding=d.cycles.filter(x=>x.status==='funding'&&x.now<=x.deadline);
  const memberOf=(cycle,id)=>cycle?.members.find(m=>m.id===id);
  function navigate(target,operation,cycle,person,focused=false){
   if(busy)return;
   if(!focused)reinvestFrom=undefined;
   creating=operation==='inline';returnTo=undefined;page=target;op=operation;direct=focused;company=focused&&person==='own';
   if(cycle)cycleId=cycle;
   if(person)personId=person;
   if(page==='register'&&personId==='own')personId=undefined;
   if(operation==='cycle'&&focused)returnTo=person;
   draw();container.scrollIntoView({block:'start'});
  }
  function participate(person,cycle){
   if(!cycle){navigate('cycle','cycle',null,person,true);return}
   const m=memberOf(cycle,person);
   navigate('cycle',!m?'subscribe':m.received<m.pledged?'receive':'summary',cycle.id,person,true);
  }
  for(const [key,label] of Object.entries(tabs)){
   
   const b=btn(label,()=>navigate(key,key==='home'?'home':'summary'));b.setAttribute('aria-pressed',String(section(page)===key));nav.append(b);
  }
  const header=el('header');header.className='ux-invest-nav';header.append(nav);container.append(header,message);message.textContent=notice;notice='';
  const controls=el('div');controls.className='za-grid';container.append(controls);
  const c=d.cycles.find(x=>x.id===cycleId)||d.cycles[0],i=d.investors.find(x=>x.id===personId)||d.investors[0];
  const fold=(label,parent=container)=>{const box=el('details');box.append(el('summary',label));parent.append(box);return box};
  if(page==='home'){
   const links=el('div');links.className='za-tabs';
   if(can)links.append(btn('Prévisions',()=>navigate('simulate','simulate')));
   links.append(btn('Patrimoine',()=>navigate('plan','plan')));
   container.append(links);
   if(c){
    const stats=el('div');stats.className='za-grid';
    for(const [label,value] of [['Capital ZEPOUL AYITI',c.raised-c.external],['Capital externe',c.external],['Résultat réalisé',c.ledgerResult],['Bénéfice distribuable',c.distributable],['Capital externe restant après pertes',c.members.reduce((v,m)=>v+(m.id==='own'||c.status==='closed'?0:m.remaining??0),0)],['Prochaine échéance',upcoming(c)]]){
     const item=el('div');item.className='za-metric';item.append(el('small',label),el('strong',typeof value==='number'?money(value):value));stats.append(item)
    }
    stats.classList.add('v22-capital');
    container.append(el('h3',c.name+' · '+status[c.status]),stats);
    const register=el('section');register.className='v22-box';
    table(register,'Situation des cycles',['Cycle','État','Capital propre','Externe','Résultat réalisé','Échéance'],d.cycles.map(x=>[btn(x.name,()=>navigate('cycle','summary',x.id)),status[x.status],money(x.raised-x.external),money(x.external),money(x.ledgerResult),upcoming(x)]));
    container.append(register);
   }
   for(const r of d.reminders.slice(0,3))container.append(el('p',r));
  }
  if(can&&page==='cycle'&&op==='summary'){
   const actions=el('div');actions.className='za-tabs';
   const start=btn('Nouvel investissement',()=>navigate('cycle',funding.length?'choose':'cycle',funding.includes(c)?c.id:funding[0]?.id));
   start.className='za-primary';actions.append(start,btn('Nouveau cycle',()=>navigate('cycle','cycle')),btn('Investisseurs',()=>navigate('register',i?'profile':'register')));
   container.insertBefore(actions,message);
  }
  if(can&&page==='cycle'&&op==='choose'&&funding.length){
   const options=[['own','ZEPOUL AYITI'],...d.investors.filter(v=>v.status==='active').map(v=>[v.id,v.name]),['new','Créer un investisseur…']];
   let who='own';
   controls.append(choice('Cycle',funding.map(x=>[x.id,x.name]),c.id,v=>{cycleId=v;draw()}),choice('Investisseur',options,who,v=>who=v),
    btn('Continuer',()=>who==='new'?navigate('register','inline',c.id):participate(who,c)));
   return;
  }
  if(creating)op='register';
  if(c&&['home','cycle','assign','plan'].includes(page)&&op!=='cycle'){
   const choices=direct&&op!=='pay'?funding:d.cycles;
   controls.append(choice('Cycle',choices.map(x=>[x.id,x.name]),c.id,v=>{
    if(direct&&op!=='pay')participate(personId,d.cycles.find(x=>x.id===v));
    else{cycleId=v;direct=false;op='summary';draw()}
   }));
  }
  if(i&&page==='register'&&!creating){
   const list=d.investors.map(x=>[x.id,x.name]);
   if(op==='register')list.unshift(['','Choisir un dossier existant']);
   controls.append(choice('Dossier',list,op==='register'?'':i.id,v=>{if(v)navigate('register','profile',null,v)}));
  }
  if(can&&page==='register'&&!creating&&op==='profile')controls.append(btn('Nouvel investisseur',()=>navigate('register','register')));
  if(page==='assign'&&!c)container.append(el('p','Aucun cycle enregistré.'),btn('Documents et rappels',()=>navigate('docs','docs')));
  if(can&&groups[page]&&(c||page==='plan')&&!direct&&page!=='register'&&op!=='cycle'){
   const options=groups[page].filter(k=>k!=='cycle').map(k=>[k,operations[k]]);
   if(page==='cycle'||page==='assign')options.unshift(['summary','Choisir une opération…']);
   const box=fold('Opérations de gestion');box.open=op!=='summary';
   box.append(choice('Opération',options,op,v=>{op=v;draw()}));
  }
  if(can&&page==='register'&&i&&op==='profile'){
   const quick=el('div');quick.className='za-grid';
   if(i.status==='active'){
    const selected=funding.find(x=>x.id===cycleId)||funding[0],m=memberOf(selected,i.id);
    if(selected){
     quick.append(choice('Cycle pour cet investisseur',funding.map(x=>[x.id,x.name]),selected.id,v=>{cycleId=v;draw()}));
     if(m&&m.received===m.pledged)quick.append(el('p','Apport intégralement reçu pour ce cycle.'));
     else quick.append(btn(m?'Enregistrer un apport reçu':'Ajouter un apport',()=>participate(i.id,selected)));
     if(m)quick.append(el('p','Reste à verser · '+money(m.pledged-m.received)+' · Participation provisoire '+m.percent+' %'));
    }else quick.append(btn('Créer un cycle pour cet investisseur',()=>participate(i.id)));
   }
   quick.append(btn('Documents de l’investisseur',()=>container.querySelector('[data-investor-documents]')?.scrollIntoView({block:'start'})));
   container.append(quick);
  }
  if(can&&page==='cycle'&&!direct&&op!=='cycle'){
   const quick=el('div');quick.className='za-tabs';
   if(funding.includes(c)){
    if(!c.gap&&c.members.length&&c.members.every(m=>m.received===m.pledged))quick.append(btn('Valider le financement',()=>navigate('cycle','activate',c.id)));
   }

   container.append(quick);
  }
  if(page==='cycle'&&op==='cycle'&&returnTo)container.append(el('p','Aucun financement ouvert. Créez le cycle pour poursuivre avec '+name(returnTo)+'.'));
  const companyDetails=el('div');
  if(page==='cycle'&&op!=='cycle'&&c){
   container.append(el('p',c.name+' · '+status[c.status]+(c.status==='funding'?' · Mobilisé '+money(c.raised)+' · À financer '+financingGap(c):' · Capital mobilisé au cours du cycle '+money(c.raised))));
   if(direct&&!company&&i)container.append(btn('Retour au dossier de '+i.name,()=>navigate('register','profile',null,i.id)));
   if(company||op==='summary'&&memberOf(c,'own')){
    const own=memberOf(c,'own');
    container.append(el('h3','Fonds propres de ZEPOUL AYITI'),el('p','Mobilisable en banque · '+money(d.ownAvailable)+'   |   Banque · '+money(d.bank)+'   |   Trésorerie déjà affectée · '+money(d.reserved)));
    if(own&&own.received===own.pledged)container.append(el('p','Apport ZEPOUL AYITI intégralement mobilisé. Les montants validés sont conservés dans ce cycle.'));
    if(own)table(companyDetails,'Situation de l’entreprise dans ce cycle',['Poste','Valeur'],[
     ['Capital engagé',money(own.pledged)],['Capital mobilisé',money(own.received)],['Reste à mobiliser',money(own.pledged-own.received)],
     ['Participation '+(c.locked?'définitive':'provisoire'),own.percent+' %'],['Part du bénéfice ou de la perte',money(own.share??0)],
     ['Bénéfices réinvestis',own.unclassified?'Ventilation à justifier':money(own.reinvestedProfit??0)],['Capital encore exposé',money(own.exposed??0)]]);
   }
  }
  if(page==='assign'&&op!=='summary'&&c)container.append(el('p',c.name+' · '+status[c.status]+' · '+c.now+' · Trésorerie libre du cycle '+money(c.free)+' · '+(c.reconciled===d.count&&c.riskDay===c.now&&!c.stale?'Rapprochement documenté':'Rapprochement requis avant distribution')));
  if(page==='home'&&can&&!d.cycles.length)container.append(btn('Créer le premier cycle',()=>navigate('cycle','cycle')));
  const independent=['register','profile','cycle','simulate','plan','reverse','signed','validate'].includes(op);
  const eligible=op==='subscribe'?c?.status==='funding'&&c.now<=c.deadline&&(!c.members.some(m=>m.id==='own')||d.investors.some(x=>x.status==='active'&&!c.members.some(m=>m.id===x.id))):op==='receive'?c?.status==='funding'&&c.now<=c.deadline&&c.members.some(m=>m.received<m.pledged):op==='profile'?!!i:true;
  if(can&&!eligible)container.append(el('p',op==='profile'?'Créez d’abord un dossier investisseur.':'Aucun participant admissible pour cette opération dans le cycle sélectionné.'));
  if(can&&eligible&&operations[op]&&(independent||c)&&(op!=='reverse'||c)){
   const form=el('form');form.className='za-grid';container.append(form);
   const parsers={},preset=independent?{}:{cycle:c.id};
   function field(k,label,type='text',value='',required=true){
    const a=el('label',label+(type==='amount'?' (HTG)':'')),x=el(Array.isArray(type)?'select':'input');a.append(x);form.append(a);x.name=k;x.required=required;
    if(Array.isArray(type)){for(const [id,title] of type)x.add(option(title,id,id===value))}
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
    field('rate','Réserve provisoire (%)','percent','');field('account','Hypothèse comptable de test',[['','Choisir la qualification'],['211','Droits en dettes'],['302','Apports en fonds propres']]);
   }
   if(['cycle','amend'].includes(op)){
    const v=op==='amend'?c:null;
    amount('budget','Budget',v?.budget??projection?.[1].cost);amount('goal','Objectif de financement',v?.goal??projection?.[1].capital);
    date('deadline','Fin du financement',v?.deadline);basis();
    if(v){field('hens','Nouvel effectif','int',c.hens);proof()}
   }
   if(['subscribe','receive','pay'].includes(op)){
    const opts=op==='subscribe'?[['own',name('own')],...list(d.investors.filter(x=>x.status==='active'))].filter(([id])=>!c.members.some(m=>m.id===id)):c.members.filter(x=>op==='receive'?x.received<x.pledged:op!=='pay'||x.id!=='own').map(x=>[x.id,name(x.id)]);
    const selected=opts.find(([id])=>id===personId)?.[0]||opts[0]?.[0];
    const participant=field('person','Participant',direct?opts.filter(([id])=>id===selected):opts,selected);
    participant.onchange=()=>{personId=participant.value;draw()};
    const own=selected==='own',m=memberOf(c,selected);
    if(op==='subscribe'){
     note('Date du cycle · '+c.now+' · Conditions · '+c.basis);
     amount('amount',own?'Capital engagé':'Montant souscrit').min='0.01';
     note(own?'Affectation interne, sans recette ni dette. Les fonds seront contrôlés à la mobilisation.':'La souscription produit la convention. Seul le montant encaissé et justifié entre dans la participation.');
     const prior=d.cycles.filter(v=>v.status==='closed'&&memberOf(v,selected)?.received>0);
     if(prior.length){
      const prev=field('previous','Origine des fonds',[['','Nouvel apport'],...list(prior)],reinvestFrom||'',false);
      const agree=check('voluntary','Réinvestissement volontaire après règlement du cycle précédent',false);
      const decision=field('basis','Décision de réinvestissement','text','',false);
      prev.onchange=()=>{for(const input of [agree,decision]){input.parentElement.hidden=!prev.value;input.required=!!prev.value}};
      prev.onchange();
     }
    }else{
     if(op==='receive'){
      note((own?'Engagé · ':'Souscrit · ')+money(m.pledged)+(own?'   |   Mobilisé · ':'   |   Reçu · ')+money(m.received)+'   |   Solde · '+money(m.pledged-m.received));
      const x=amount('amount',own?'Montant effectivement mobilisé':'Montant effectivement reçu',m.pledged-m.received);
      x.min='0.01';x.max=String((m.pledged-m.received)/100);
      if(own&&Number.isSafeInteger(d.ownAvailable))x.max=String(Math.min(d.ownAvailable,m.pledged-m.received)/100);
      if(own&&m.previous){
       const source=d.cycles.find(x=>x.id===m.previous);
       note('Origine · '+source.name+' · Capital disponible '+money(source.ownReinvestment?.capital)+' · Bénéfices disponibles '+money(source.ownReinvestment?.profit));
       amount('reinvestedProfit','Dont bénéfices réinvestis');
      }
      note(own?'Seuls les fonds libres en banque peuvent être mobilisés. Aucun nouvel encaissement.':'Saisissez uniquement les fonds reçus. Le reçu et la fiche de participation seront préparés automatiquement.');
     }
     proof();
    }
    if(op==='pay'){
     if(m)note('Droits restant à régler · Capital '+money(m.capitalDue)+' · Bénéfice '+money(m.profitDue)+' · Trésorerie libre du cycle '+money(c.free));
     amount('principal','Capital remboursé',m?.capitalDue??0);amount('profit','Bénéfice versé',m?.profitDue??0);check('paid','Je confirme le versement bancaire de test effectué.')}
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
    group.onchange=()=>{source.replaceChildren();for(const [id,title] of list(map[group.value]))source.add(option(title,id))};
   }
   if(op==='risk'){
    amount('needs','Besoins futurs',c.needs);amount('obligations','Obligations hors dettes déjà comptabilisées',c.obligations);
    note('Dettes affectées '+money(c.debt)+' · Banque '+money(d.bank)+' · Trésorerie totale '+money(d.available)+' · Affectée '+money(d.reserved));
    check('checked','J’ai rapproché les comptes, les imputations, les taxes et les obligations.');
    if(c.unassigned?.length){note('Charges ou dettes restant à affecter · '+c.unassigned.join(', '));check('excluded','Les soldes de ces écritures sont hors cycle. Je justifie cette exclusion dans la décision.',false)}
   }
   if(op==='review'){
    const quarter=c.schedule[c.reviews.length];
    if(quarter){
     note('Échéance du '+quarter.due+' · Plafond cumulé après pertes '+money(c.capitalLimit)+' · Capital déjà remboursé '+money(c.repaid)+' · Bénéfice potentiellement distribuable '+money(c.distributable));
     const cap=amount('capital','Capital remboursable cumulé autorisé',Math.min(c.reviews.at(-1)?.capital||0,c.capitalLimit));
     cap.min=String(c.repaid/100);cap.max=String(c.capitalLimit/100);
    }else note('Les six arrêtés trimestriels sont enregistrés.');
   }
   if(op==='reserve'){field('source','Charge imputée',list(c.entries.filter(x=>x.charge>0)));amount()}
   if(op==='release')check('noFlock','Absence exceptionnelle de cheptel documentée',false);
   if(op==='sell'){field('exit','Sortie physique finale non valorisée',list(d.exits));amount('amount','Prix de vente encaissé en banque')}
   if(op==='reverse')field('target','Opération à corriger',d.events.filter(x=>['pay','assign','receive'].includes(x.action)&&x.cycle===c.id&&!d.voided.includes(x.id)).map(x=>[x.id,[x.day,operations[x.action],x.proof||x.entry?.id].join(' · ')]));
   if(op==='plan'){
    field('asset','Immobilisation du registre',list(d.assets.filter(a=>a.acquisition_verified)));field('category','Catégorie',['Terrain','Construction','Bâtiment','Poulailler','Installation','Équipement','Autre immobilisation'].map(x=>[x,x]));
    date('start','Début de récupération');field('months','Durée approuvée en mois','int','');
   }
   if(op==='recover'){field('plan','Investissement',list(d.plans));amount();check('noOverlap','Aucune déduction en double avec les charges et amortissements.')}
   if(['signed','validate'].includes(op)){
    preset.ref=doc.ref;note(doc.name+' · '+doc.ref+' · SHA-256 '+doc.digest);
    if(op==='signed')field('file','PDF signé (1,5 Mo maximum)','file');
    else{preset.digest=doc.digest;check('signatureChecked','J’ai contrôlé le contenu, la signature et l’empreinte de cette version de test.')}
   }
   if(['sell','recover','cancel'].includes(op))proof();
   if(['activate','cancel','risk','assign','link','review','reserve','release','sell','close','plan','recover','reverse','validate'].includes(op))basis();
   const label=op==='subscribe'?(company?'Enregistrer le capital engagé':'Enregistrer la souscription'):op==='receive'&&company?'Confirmer la mobilisation':operations[op];
   const submit=el('button',label);
   if(op==='review'&&!c.schedule[c.reviews.length])submit.disabled=true;
   if(op==='receive'&&form.querySelector('[name=person]').value==='own'&&d.ownAvailable===0){
    submit.disabled=true;note('Aucun fonds propre libre en banque. Vérifiez le solde bancaire et les affectations avant de continuer.');
   }submit.type='submit';form.append(submit);
   form.onsubmit=async e=>{
    e.preventDefault();if(busy||submit.disabled)return;submit.disabled=true;
    try{
     const params={...preset};for(const [k,fn] of Object.entries(parsers))params[k]=await fn();
     if(['cycle','simulate'].includes(op)){
      inputs={};for(const k of Object.keys(fields)){inputs[k]=params[k];delete params[k]}params.inputs=inputs;
     }
     await act(op,params,op==='simulate'?null:label+' · Confirmer cette opération fictive ?');
    }catch(error){message.textContent=error.message}finally{submit.disabled=false}
   };
  }
  if(companyDetails.childElementCount)container.append(companyDetails);
  if(page==='simulate'&&projection){scenarios(container,projection);container.append(btn('Reprendre ces hypothèses dans un cycle',()=>{page=op='cycle';draw()}))}
  if(page==='home'){
   table(fold('Tous les cycles'),'Situation par cycle',['Cycle','État','Capital propre','Externe','À financer','Résultat affecté','Trésorerie','Prochain arrêté'],d.cycles.map(x=>[x.name,status[x.status],money(x.raised-x.external),money(x.external),financingGap(x),money(x.ledgerResult),money(x.cash),upcoming(x)]));
   container.append(btn('Rappels et documents à envoyer ('+d.docs.filter(x=>!x.sent).length+')',()=>{page=op='docs';draw()}));
  }
  if(c&&op!=='cycle'&&['home','cycle','assign'].includes(page)){
   if(page==='cycle'&&op==='summary'){
    if(!c.members.length)container.append(el('p','Aucun investissement pour ce cycle.'));
    for(const m of c.members){
     const file=fold(name(m.id)+' · '+money(m.received)+' · '+m.percent+' %');
     file.append(el('p',c.name+' · '+status[c.status]+' · '+c.basis));
     if(can&&funding.includes(c)&&m.received<m.pledged)file.append(btn('Enregistrer le solde',()=>participate(m.id,c)));
     if(can&&c.status==='closed')file.append(btn('Réinvestir volontairement',()=>{
      reinvestFrom=c.id;participate(m.id,funding.find(v=>!memberOf(v,m.id)))
     }));
     table(file,'Historique individuel',['Date','Opération','Montant','Justificatif'],d.events.filter(e=>e.cycle===c.id&&e.person===m.id).map(e=>[e.day,operations[e.action]+(d.voided.includes(e.id)?' · contrepassé':''),money(e.amount),e.proof]));
     documents(file,d,d.docs.filter(x=>x.cycle===c.id&&x.investor===m.id),can?act:null);
    }
   }
   if(page==='assign'&&op==='summary'){
    const rows=[];
    if(['active','settling'].includes(c.status))for(const q of c.schedule.filter(q=>!q.review)){
     const due=q.due<=c.now;
     rows.push([q.due,due?(q.due<c.now?'En retard':'À traiter'):'À venir','Arrêté trimestriel',can&&due&&q===c.schedule[c.reviews.length]?btn('Préparer l’arrêté',()=>navigate('assign','review',c.id)):'—']);
    }
    for(const m of c.members.filter(m=>m.id!=='own'&&(m.capitalDue||m.profitDue)&&c.status!=='closed')){
     const date=c.reviews.at(-1)?.day||c.now;
     rows.push([date,'À régler',name(m.id)+' · '+money(m.capitalDue+m.profitDue),can?btn('Enregistrer le versement',()=>navigate('assign','pay',c.id,m.id,true)):'—']);
    }
    for(const e of d.events.filter(e=>e.cycle===c.id&&e.action==='pay'&&!d.voided.includes(e.id)))rows.push([e.day,'Effectué',name(e.person)+' · '+money(e.amount),e.proof]);
    table(container,'Versements et échéances',['Date','État','Objet','Action ou pièce'],rows.sort((a,b)=>a[0].localeCompare(b[0])));
    container.append(btn('Rapports, justificatifs et rappels',()=>navigate('docs','docs')));
    if(can&&['settling','cancelled'].includes(c.status))container.append(btn('Clôturer le cycle',()=>navigate('assign','close',c.id)));
   }
   const detail=fold('Détail financier du cycle');
   detail.append(el('h3',c.name+' · '+c.start+' au '+c.end),el('p','Lot '+c.lot+' · '+c.hens+' poules · Budget '+money(c.budget)+' · Objectif '+money(c.goal)+' · Reçu '+money(c.raised)+' · Fin du financement '+c.deadline));
   table(detail,'Participations '+(c.locked?'définitives':'provisoires'),['Participant','Souscrit','Reçu','Reste à verser','Part','Gain ou perte','Capital versé en retour','Bénéfice versé','Capital autorisé restant','Bénéfice autorisé restant'],c.members.map(m=>[name(m.id),money(m.pledged),money(m.received),money(m.pledged-m.received),m.percent+' %',money(m.share),money(m.principal),money(m.profit),money(m.capitalDue),money(m.profitDue)]));
   if(page==='cycle'&&op==='summary')scenarios(detail,c.simulation);
   table(detail,'Résultats des opérations affectées',['Écritures','Récupération','Résultat ajusté','Part entreprise','Base de réserve','Taux','Constitué','Utilisations','Réserve','Potentiellement distribuable'],[[money(c.ledgerResult),money(c.recovered),money(c.result),money(c.company),money(Math.max(0,c.result)),c.rate/100+' %',money(c.constituted),money(c.used),money(c.reserve),money(c.distributable)]]);
   table(detail,'Échéancier trimestriel',['Date','Trimestre','Cumul','Pertes antérieures','Capital autorisé cumulé','État'],c.schedule.map(q=>[q.due,...[q.net,q.cumulative,q.previousLoss].map(v=>q.due<=c.now?money(v):'—'),money(q.review?.capital),q.review?'Arrêté':'À venir ou à traiter']));
   if(page==='assign'){
    table(detail,'Écritures affectées',['Date','Source','Nature','Résultat','Trésorerie','Dettes'],c.entries.map(x=>[x.day,x.id,x.kind,money(x.net),money(x.cash),money(x.debt)]));
    table(detail,'Historique du cycle',['Date','Opération','Justification','Référence','Auteur'],d.events.filter(e=>e.cycle===c.id).map(e=>[e.day,operations[e.action],e.basis,e.proof||e.ref||e.link,e.actor]));
   }
  }
  if(page==='register'&&i&&op!=='register'){
   container.append(el('h3',i.name),el('p',[i.id,i.day,i.email,i.phone,i.status==='inactive'?'Inactif':'Actif'].join(' · ')));
   const rows=d.cycles.flatMap(x=>x.members.filter(m=>m.id===i.id).map(m=>[x.name,m.percent+' % · '+(x.locked?'définitive':'provisoire'),m.pledged,m.received,m.pledged-m.received,m.principal,m.exposed||0,m.profit,m.loss||0,m.previous?m.pledged:0]));
   rows.push(['Total','',...Array.from({length:8},(_,k)=>rows.reduce((n,r)=>n+r[k+2],0))]);
   table(container,'Dossier individuel',['Cycle','Part','Souscrit','Reçu','Reste à verser','Remboursé','Exposé','Bénéfices reçus','Pertes','Réinvestissement souscrit'],rows.map(r=>[...r.slice(0,2),...r.slice(2).map(money)]));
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
