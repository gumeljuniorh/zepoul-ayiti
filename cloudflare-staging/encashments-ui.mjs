import {openPdfPreview} from '../verification/pdf-preview.mjs';
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const money=v=>Number.isSafeInteger(v)?new Intl.NumberFormat('fr-HT',{style:'currency',currency:'HTG'}).format(v/100):'Indisponible';
const channels={'101':'Espèces','102':'Banque','103':'MonCash','104':'NatCash'};
export async function renderEncashments(root,{permissions,openFolder,openLegacy}={}){
 const tabs=el('nav'),form=el('form'),status=el('p'),summary=el('dl'),out=el('section'),pages=el('div');
 root.classList.add('zp-encashments-workspace');out.className='records';tabs.className='zp-encashments-tabs';form.className='zp-stock-filters';summary.className='zp-encashments-totals';pages.className='zp-stock-pagination';tabs.setAttribute('aria-label','Vues des encaissements');status.setAttribute('role','status');
 root.replaceChildren(el('h2','Trésorerie · Encaissements'),tabs,form,status,summary,out,pages);
 let mode='all',offset=0,sequence=0;const buttons=new Map();
 for(const [key,label] of [['all','Tous les encaissements'],['due','À encaisser'],['partial','Partiellement réglés'],['settled','Réglés']]){const b=el('button',label);b.type='button';buttons.set(key,b);tabs.append(b);b.onclick=()=>{mode=key;channel.disabled=key!=='all';if(channel.disabled)channel.value='';load(0)}}
 const q=el('input'),from=el('input'),to=el('input'),channel=el('select'),submit=el('button','Rechercher'),reset=el('button','Réinitialiser');
 q.type='search';q.maxLength=200;q.placeholder='Client, facture ou référence';from.type=to.type='date';submit.type='submit';reset.type='button';
 for(const [key,label] of [['','Tous les modes'],...Object.entries(channels)]){const o=el('option',label);o.value=key;channel.append(o)}
 for(const [label,control] of [['Recherche',q],['Du',from],['Au',to],['Mode de paiement (historique)',channel]]){const l=el('label',label);l.append(control);form.append(l)}form.append(submit,reset);
 const prev=el('button','Précédent'),next=el('button','Suivant');prev.type=next.type='button';pages.append(prev,next);prev.onclick=()=>load(Math.max(0,offset-50));next.onclick=()=>load(offset+50);
 form.onsubmit=e=>{e.preventDefault();load(0)};reset.onclick=()=>{form.reset();load(0)};
 const invalidate=()=>{++sequence;summary.replaceChildren();out.replaceChildren();prev.disabled=next.disabled=true;submit.disabled=false;status.textContent='Filtres modifiés. Lancez la recherche.'};for(const c of [q,from,to,channel])c.addEventListener('input',invalidate);
 async function load(n){const token=++sequence;const selected=mode;for(const [k,b] of buttons)b.setAttribute('aria-pressed',String(k===mode));summary.replaceChildren();out.replaceChildren();prev.disabled=next.disabled=true;submit.disabled=true;
 if(from.value&&to.value&&from.value>to.value){status.textContent='Période invalide.';submit.disabled=false;return}
 status.textContent='Chargement…';try{
 const params=new URLSearchParams({action:'encashments',mode:selected,offset:String(n),q:q.value.trim(),from:from.value,to:to.value,channel:selected==='all'?channel.value:''});
 const r=await fetch('/api/admin/operations?'+params,{credentials:'same-origin',cache:'no-store'}),d=await r.json();if(token!==sequence)return;if(!r.ok||d.success!==true||d.mode!==selected||!Array.isArray(d.rows)||!d.summary)throw Error('Données indisponibles.');
 for(const [k,v] of [['Total encaissé brut · date du paiement, hors contrepassations',d.summary.received_centimes],['Reste à encaisser · date de facture, tous modes',d.summary.remaining_centimes]])summary.append(el('dt',k),el('dd',money(v)));
 if(d.summary.review_count>0){const warning=el('p',d.summary.review_count+' facture(s) à contrôler : solde incohérent, exclu des totaux à encaisser.');warning.className='zp-visible-warning';out.append(warning);}
 out.append(el('p',selected==='all'?'Historique des fonds reçus. Les remboursements ne sont pas déduits du total brut. Une application d’avance ne constitue pas un nouvel encaissement.':'Factures émises non annulées. Les montants encaissés et les avoirs sont distingués.'));
 if(!d.rows.length)out.append(el('p','Aucun enregistrement pour ces filtres.'));
 for(const row of d.rows){const card=el('article');card.append(el('h3',row.customer_name||'Client'),el('p',row.day+' · Facture '+(row.invoice_reference||'Non renseignée')));
 if(selected==='all'){
 card.append(el('p',money(row.amount_centimes)+' · '+(channels[row.cash_account]||'Mode non renseigné')),el('p',(row.reversed?'Contrepassé · ':'Encaissé · ')+row.receipt_reference+' · '+row.payment_reference));
 if(row.receipt_access===1&&permissions?.has('invoice.read')&&permissions?.has('payment.approve')){
 const path='/api/admin/native-document-source?kind=receipt&record='+encodeURIComponent(row.id),b=el('button','Aperçu du reçu PDF');b.type='button';b.onclick=()=>openPdfPreview(document.body,async()=>{const r=await fetch(path,{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error('Reçu indisponible');return new Uint8Array(await r.arrayBuffer())},'recu-'+String(row.receipt_reference).replace(/[^a-zA-Z0-9-]/g,'-')+'.pdf',{title:'Aperçu du reçu'});card.append(b);
 }
 }else{const amounts=el('dl');amounts.className='zp-order-amounts';for(const [label,v] of [['Facture',row.total_centimes],['Encaissé',row.paid_centimes],['Avoirs',row.credit_centimes],['Reste à encaisser',row.balance_centimes]])amounts.append(el('dt',label),el('dd',money(v)));card.append(amounts);}
 if(row.order_id&&typeof openFolder==='function'){const b=el('button','Ouvrir le dossier commercial');b.className='erp-primary';b.type='button';b.onclick=()=>openFolder(row.order_id);card.append(b)}
 else if(selected!=='all'&&row.balance_centimes>0&&typeof openLegacy==='function'){const b=el('button','Encaissement historique');b.type='button';b.onclick=openLegacy;card.append(b)}
 out.append(card);
 }
 offset=n;prev.disabled=n===0;next.disabled=d.nextOffset!==n+50;status.textContent=d.rows.length?'Résultats '+(n+1)+'–'+(n+d.rows.length):'Aucun résultat.';
 }catch{if(token===sequence){summary.replaceChildren();out.replaceChildren();status.textContent='Historique indisponible. Réessayez ou vérifiez votre accès.'}}finally{if(token===sequence)submit.disabled=false}}
 await load(0);
}
