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
 const period=document.createElement('form'),date=document.createElement('input'),label=node('label','Contrôler la période jusqu’au'),button=node('button','Vérifier la période'),report=document.createElement('section');date.type='date';date.required=true;date.name='through_day';button.type='submit';label.append(date);period.append(label,button);section.append(period,report);let sequence=0;period.onsubmit=async e=>{e.preventDefault();if(!date.value)return;const requested=date.value,version=++sequence;button.disabled=true;report.replaceChildren(node('p','Contrôle en cours…'));try{const r=await fetch('/api/admin/finance?section=closing&through='+encodeURIComponent(requested),{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(!r.ok||!d.success)throw Error('Contrôle indisponible.');if(version!==sequence)return;const list=document.createElement('dl');for(const [key,value] of [['Journaux en brouillon',d.checks.draft_journals],['Écritures attendues',d.checks.pending_postings],['Mouvements de stock non valorisés',d.checks.unvalued_movements],['Mouvements du relevé non rapprochés',d.checks.unmatched_bank_entries],['Écritures bancaires non rapprochées',d.checks.unmatched_bank_lines],['Journaux déséquilibrés',d.checks.unbalanced_journals],['Consommations sans valorisation confirmée',d.checks.feed_exceptions]])list.append(node('dt',key),node('dd',String(value)));report.replaceChildren(node('h4','Contrôles jusqu’au '+d.through),node('p',d.latestLock?'Dernier verrouillage : '+d.latestLock:'Aucun verrouillage enregistré.'),list,node('p',d.controlsClear?'Contrôles affichés à zéro. Revue humaine et validation comptable encore nécessaires.':'Anomalies à traiter avant validation.'),node('p','Ce contrôle ne clôture pas la période et ne génère aucune écriture.'));}catch(e){if(version===sequence)report.replaceChildren(node('p',e.message))}finally{if(version===sequence)button.disabled=false;}};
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
 const bank=document.createElement('section'),cost=document.createElement('section');section.append(cost,bank);root.replaceChildren(section);mountCostHistory(cost);await mountBankReconciliation(bank,{getWriteHeaders});
 }catch{root.replaceChildren(node('p','Données financières indisponibles.'))}
}
