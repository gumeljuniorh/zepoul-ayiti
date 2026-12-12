import {renderLifecycle} from './lifecycle-ui.mjs';
import {workspaces,renderWorkspace} from './operations-ui.mjs';
import {mountStaff} from './staff-admin.mjs';
import {renderFinance} from './finance-admin.mjs';
import {mountHandover} from './handover-admin.mjs';
import {renderDashboard} from './dashboard.mjs';
import {renderStatement} from './statements.mjs';
import {renderCommercial} from './commercial-admin.mjs';
import {renderOperational,operationalKeys} from './operational-admin.mjs';
const roles={director:'Direction générale',accountant:'Comptabilité',sales:'Ventes',production:'Production',administrator:'Administration',auditor:'Audit'};
const groups=[['Pilotage',[['dashboard','Tableau de bord','finance.read'],['finance','Finances','finance.read']]],['Commerce et opérations',[['customers','Clients','commercial.read'],['history','Historique commercial','commercial.read'],['handover','Retrait / Livraison','handover.write'],['orders','Commandes','commercial.read'],['invoices','Factures','commercial.read'],['production','Production','stock.read'],['inventory','Inventaire','stock.read']]],['Comptabilité',[['balance','Bilan comptable','finance.read'],['income','Compte de résultat','finance.read'],['trial','Balance générale','finance.read']]],['Administration',[['staff','Personnel','director'],['document-approvals','Approbations documentaires','documents.read'],['audit','Journal d’audit','audit.read']]]];
groups.push(['Gestion',Object.entries(workspaces).map(([key,[title,permission]])=>['manage-'+key,title,permission])]);
export async function mountERP(root,{getWriteHeaders}={}){
 root.textContent='Vérification de votre accès…';let session;
 try{const response=await fetch('/api/admin/me',{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error();session=await response.json();if(session.success!==true||!Array.isArray(session.permissions)||!Object.hasOwn(roles,session.staff?.role))throw Error()}catch{root.textContent='Accès indisponible ou non autorisé.';return}
 const permissions=new Set([...session.permissions,...(session.corrective||[])]),identity=document.createElement('p'),nav=document.createElement('nav'),panel=document.createElement('section'),buttons=[];
 identity.textContent=roles[session.staff.role]+(typeof getWriteHeaders!=='function'?' · Consultation sécurisée':'');nav.setAttribute('aria-label','Modules ERP');panel.setAttribute('aria-label','Module sélectionné');
 async function select(key){for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.report===key));const container=document.createElement('div'),target=document.createElement('div');container.append(target);panel.replaceChildren(container);
 const modules=session.lifecycle||[];
 const show=module=>renderLifecycle(container,modules,module,getWriteHeaders);
 try{if(key==='lifecycle'||key==='quotes'){await show(key==='quotes'?'quotes':undefined);return}
 if(key.startsWith('manage-'))await renderWorkspace(target,key.slice(7),permissions,getWriteHeaders);else if(key==='staff')await mountStaff(target,{getWriteHeaders,staffId:session.staff.id});else if(key==='finance')await renderFinance(target);else if(key==='handover')await mountHandover(target,{getWriteHeaders});else if(key==='dashboard')await renderDashboard(target);else if(key==='customers'||key==='history')await renderCommercial(target,key,{canEdit:session.canEditCustomer,getWriteHeaders:permissions.has('commercial.write')?getWriteHeaders:undefined});else if(operationalKeys.includes(key))await renderOperational(target,key,{getWriteHeaders:(permissions.has('commercial.write')&&key==='orders')||(permissions.has('stock.write')&&key==='production')?getWriteHeaders:undefined});else await renderStatement(target,key);
 const current=key==='staff'?'permissions':key==='handover'?'deliveries':key==='manage-movements'?'inventory':key==='manage-ledger'?'accounting':key.replace(/^manage-/,'');
 if(modules.includes(current)){
  const button=document.createElement('button');
  button.type='button';button.textContent=current==='permissions'?'Gestion des autorisations':current==='documents'?'Émettre, vérifier ou révoquer':'Brouillons et corrections';
  button.onclick=()=>show(current);container.prepend(button);
 }
 }catch{target.textContent='Module indisponible.'}}
 for(const [group,items] of groups){const allowed=items.filter(([, ,permission])=>permission==='director'?session.staff.role==='director':permissions.has(permission));if(!allowed.length)continue;const label=document.createElement('small');label.textContent=group;nav.append(label);for(const [key,title] of allowed){const b=document.createElement('button');b.type='button';b.dataset.report=key;b.textContent=title;b.addEventListener('click',()=>select(key));buttons.push(b);nav.append(b)}}
 if(session.lifecycle?.includes('quotes')){
  const button=document.createElement('button');button.type='button';button.dataset.report='quotes';button.textContent='Devis';button.onclick=()=>select('quotes');buttons.push(button);nav.append(button);
 }
 if(session.lifecycle?.length){
  const button=document.createElement('button');button.type='button';button.dataset.report='lifecycle';
  button.textContent='Gestion des enregistrements';button.onclick=()=>select('lifecycle');buttons.push(button);nav.append(button);
 }
 root.replaceChildren(identity,nav,panel);if(!buttons.length){panel.textContent='Aucun module disponible pour votre fonction.';return}await select(buttons[0].dataset.report);
}
