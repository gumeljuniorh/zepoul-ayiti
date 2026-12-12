import {mountCostHistory} from './cost-history.mjs';
import {mountBankReconciliation} from './bank-reconciliation.mjs';
export async function renderFinance(root,{getWriteHeaders}={}){
 const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
 const money=v=>Number.isSafeInteger(v)?new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG'}).format(v/100):'Non disponible';
 root.replaceChildren(node('p','Chargement…'));
 try{
 const response=await fetch('/api/admin/finance',{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)throw Error('unavailable');
 const data=await response.json();if(data.success!==true)throw Error('unavailable');
 const section=document.createElement('section');
 section.append(node('h2','Pilotage financier'),node('p','Résultats enregistrés — non certifiés.'));
 const list=document.createElement('dl');
 for(const [label,value] of [['Valeur du stock valorisé',money(data.valuedStock?.value_centimes)],['Mouvements non valorisés',data.controls?.unvalued_movements],['Écritures en attente',data.controls?.pending_postings],['Écart comptable',money(data.controls?.journal_difference_centimes)]]){
 list.append(node('dt',label),node('dd',value??'Non disponible'));
 }section.append(list);
 section.append(node('h3','Préparation de la clôture'));
 const closing=document.createElement('dl');
 const checks=[['Journaux non validés','draft_journals'],['Écritures en attente','pending_postings'],['Stocks non valorisés','unvalued_movements'],['Opérations bancaires non rapprochées','unmatched_bank_entries']];
 for(const [label,key] of checks){const v=data.closing?.[key];closing.append(node('dt',label),node('dd',Number.isSafeInteger(v)&&v>=0?String(v):'Non disponible'));}
 section.append(closing,node('p',checks.every(([,key])=>data.closing?.[key]===0)?'Contrôles affichés à zéro — validation comptable encore requise.':'Contrôles à vérifier avant clôture.'));
 const period=document.createElement('form'),date=document.createElement('input'),label=node('label','Contrôler la période jusqu’au'),button=node('button','Vérifier la période'),report=document.createElement('section');date.type='date';date.required=true;date.name='through_day';button.type='submit';label.append(date);period.append(label,button);section.append(period,report);let sequence=0;period.onsubmit=async e=>{e.preventDefault();if(!date.value)return;const requested=date.value,version=++sequence;button.disabled=true;report.replaceChildren(node('p','Contrôle en cours…'));try{const r=await fetch('/api/admin/finance?section=closing&through='+encodeURIComponent(requested),{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok||!d.success)throw Error('Contrôle indisponible.');if(version!==sequence)return;const list=document.createElement('dl');for(const [key,value] of [['Journaux en brouillon',d.checks.draft_journals],['Écritures attendues',d.checks.pending_postings],['Mouvements de stock non valorisés',d.checks.unvalued_movements],['Mouvements du relevé non rapprochés',d.checks.unmatched_bank_entries],['Écritures bancaires non rapprochées',d.checks.unmatched_bank_lines],['Mouvements électroniques non rapprochés',d.checks.unmatched_electronic_entries],['Écritures électroniques non rapprochées',d.checks.unmatched_electronic_lines],['Journaux déséquilibrés',d.checks.unbalanced_journals],['Consommations sans valorisation confirmée',d.checks.feed_exceptions]])list.append(node('dt',key),node('dd',String(value)));report.replaceChildren(node('h4','Contrôles jusqu’au '+d.through),node('p',d.latestLock?'Dernier verrouillage : '+d.latestLock:'Aucun verrouillage enregistré.'),list,node('p',d.controlsClear?'Contrôles affichés à zéro. Revue humaine et validation comptable encore nécessaires.':'Anomalies à traiter avant validation.'),node('p','Ce contrôle ne clôture pas la période et ne génère aucune écriture.'));}catch(e){if(version===sequence)report.replaceChildren(node('p',e.message))}finally{if(version===sequence)button.disabled=false;}};
 function table(title,columns,rows){
 section.append(node('h3',title));if(!Array.isArray(rows)||!rows.length){section.append(node('p','Aucune donnée disponible.'));return}
 const t=document.createElement('table'),head=document.createElement('thead'),hr=document.createElement('tr');
 for(const [label] of columns){const th=node('th',label);th.scope='col';hr.append(th)}head.append(hr);t.append(head);
 const body=document.createElement('tbody');for(const row of rows){const tr=document.createElement('tr');for(const [,get] of columns)tr.append(node('td',get(row)));body.append(tr)}t.append(body);section.append(t);
 }
 table('Trésorerie par canal',[['Compte',r=>r.name],['Solde comptabilisé',r=>money(r.balance_centimes)]],data.treasury);
 if(Array.isArray(data.treasury)&&data.treasury.length&&data.treasury.every(r=>Number.isSafeInteger(r.balance_centimes)))section.append(node('p','Trésorerie consolidée : '+money(data.treasury.reduce((sum,r)=>sum+r.balance_centimes,0))));
 table('Résultats mensuels',[['Période',r=>r.period],['Revenus',r=>money(r.revenue_centimes)],['Charges',r=>money(r.expense_centimes)],['Résultat',r=>money(r.recorded_result_centimes)]],data.monthly);
 table('Affectations trimestrielles',[['Période',r=>r.period],['Réserve',r=>money(r.reserve_centimes)],['Dividende maximal',r=>money(r.maximum_dividend_centimes)],['Rapprochement',r=>r.reconciled===1?'Conforme':'À revoir']],data.allocations);
 const bank=document.createElement('section'),electronic=document.createElement('section'),cost=document.createElement('section');section.append(cost,bank,electronic);root.replaceChildren(section);mountCostHistory(cost);await Promise.all([mountBankReconciliation(bank,{getWriteHeaders}),mountElectronic(electronic)]);
 async function mountElectronic(target){
 const status=node('p','Chargement…'),rows=document.createElement('div'),prev=node('button','Précédent'),next=node('button','Suivant');status.setAttribute('role','status');prev.type=next.type='button';
 target.append(node('h3','Rapprochement MonCash / NatCash'),node('p','Saisir uniquement les mouvements vérifiés sur un relevé réel. Le rapprochement est automatique si le canal, la référence et le montant concordent. Aucune écriture supplémentaire.'),status);
 let offset=0,sequence=0;
 const api=async(query='',body)=>{const headers=new Headers(body?await getWriteHeaders():undefined);if(body)headers.set('content-type','application/json');const r=await fetch('/api/admin/finance?section=electronic'+query,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers,...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok||!d.success)throw Error(r.status===409?'Référence déjà enregistrée ou opération incompatible.':'Opération non confirmée.');return d};
 if(typeof getWriteHeaders==='function'){
 const form=document.createElement('form'),channel=document.createElement('select'),inputs={};channel.name='electronic_channel';for(const [code,name] of [['103','MonCash'],['104','NatCash']]){const o=node('option',name);o.value=code;channel.append(o)}
 const label=node('label','Opérateur');label.append(channel);form.append(label);
 for(const [name,title,type,max] of [['day','Date du mouvement','date',10],['transaction_ref','Référence transaction opérateur','text',80],['amount','Montant signé en HTG','text',14],['evidence_ref','Justificatif du relevé','text',200]]){const l=node('label',title),i=document.createElement('input');i.name='electronic_'+name;i.type=type;i.required=true;i.maxLength=max;if(name==='amount')i.inputMode='decimal';l.append(i);form.append(l);inputs[name]=i}
 const confirmed=document.createElement('input');confirmed.type='checkbox';confirmed.required=true;const confirmLabel=node('label','Je confirme le mouvement sur le relevé réel.');confirmLabel.prepend(confirmed);const submit=node('button','Enregistrer le mouvement électronique');submit.type='submit';form.append(confirmLabel,submit);target.append(form);let pending=null;
 form.onsubmit=async e=>{e.preventDefault();if(submit.disabled||!confirmed.checked)return;const m=/^(-?)(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(inputs.amount.value.trim());if(!m){status.textContent='Montant invalide.';return}const signed=(m[1]?-1:1)*(Number(m[2])*100+Number((m[3]||'').padEnd(2,'0')));if(!signed){status.textContent='Montant non nul requis.';return}const payload={action:'entry',account_code:channel.value,transaction_ref:(channel.value==='103'?'MONCASH:':'NATCASH:')+inputs.transaction_ref.value.trim().toUpperCase(),day:inputs.day.value,signed_centimes:signed,evidence_ref:inputs.evidence_ref.value.trim(),confirmed:true},key=JSON.stringify(payload);if(pending?.key!==key)pending={key,id:crypto.randomUUID()};submit.disabled=true;try{await api('',{...payload,requestId:pending.id});pending=null;form.reset();await load(0)}catch(e){status.textContent=e.message}finally{submit.disabled=false}};
 }
 target.append(rows,prev,next);
 async function load(n){const token=++sequence;prev.disabled=next.disabled=true;try{const d=await api('&offset='+n);if(token!==sequence)return;offset=n;status.textContent=d.unmatched+' mouvement(s) du relevé et '+d.unmatchedLines+' écriture(s) électroniques à rapprocher.';rows.replaceChildren();for(const r of d.rows)rows.append(node('p',r.day+' · '+r.transaction_ref+' · '+money(r.signed_centimes)+' · '+(r.line_id?'Rapproché':'À rapprocher')));if(!d.rows.length)rows.append(node('p','Aucun mouvement électronique enregistré.'));prev.disabled=n===0;next.disabled=d.nextOffset!==n+50}catch(e){if(token===sequence)status.textContent=e.message}}
 prev.onclick=()=>load(Math.max(0,offset-50));next.onclick=()=>load(offset+50);await load(0);
 }
 }catch{root.replaceChildren(node('p','Données financières indisponibles.'))}
}
