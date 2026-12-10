import {mountStaff} from './staff-admin.mjs';
import {renderFinance} from './finance-admin.mjs';
import {mountHandover} from './handover-admin.mjs';
import {renderDashboard} from './dashboard.mjs';
import {renderStatement} from './statements.mjs';
import {renderCommercial} from './commercial-admin.mjs';
const roles={director:'Direction générale',accountant:'Comptabilité',sales:'Ventes',production:'Production',administrator:'Administration',auditor:'Audit'};
const groups=[['Pilotage',[['dashboard','Tableau de bord','finance.read'],['finance','Finances','finance.read']]],['Commerce et opérations',[['customers','Clients','commercial.read'],['history','Historique commercial','commercial.read'],['handover','Retrait / Livraison','handover.write']]],['Comptabilité',[['balance','Bilan comptable','finance.read'],['income','Compte de résultat','finance.read'],['trial','Balance générale','finance.read']]],['Administration',[['staff','Personnel','director']]]];
export async function mountERP(root,{getWriteHeaders}={}){
 root.textContent='Vérification de votre accès…';let session;
 try{const response=await fetch('/api/admin/me',{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error();session=await response.json();if(session.success!==true||!Array.isArray(session.permissions)||!Object.hasOwn(roles,session.staff?.role))throw Error()}catch{root.textContent='Accès indisponible ou non autorisé.';return}
 const permissions=new Set(session.permissions),identity=document.createElement('p'),nav=document.createElement('nav'),panel=document.createElement('section'),buttons=[];
 identity.textContent=roles[session.staff.role]+(typeof getWriteHeaders!=='function'?' · Consultation sécurisée':'');nav.setAttribute('aria-label','Modules ERP');panel.setAttribute('aria-label','Module sélectionné');
 async function select(key){for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.report===key));const target=document.createElement('div');panel.replaceChildren(target);
 try{if(key==='staff')await mountStaff(target,{getWriteHeaders,staffId:session.staff.id});else if(key==='finance')await renderFinance(target);else if(key==='handover')await mountHandover(target,{getWriteHeaders});else if(key==='dashboard')await renderDashboard(target);else if(key==='customers'||key==='history')await renderCommercial(target,key);else await renderStatement(target,key)}catch{target.textContent='Module indisponible.'}}
 for(const [group,items] of groups){const allowed=items.filter(([, ,permission])=>permission==='director'?session.staff.role==='director':permissions.has(permission));if(!allowed.length)continue;const label=document.createElement('small');label.textContent=group;nav.append(label);for(const [key,title] of allowed){const b=document.createElement('button');b.type='button';b.dataset.report=key;b.textContent=title;b.addEventListener('click',()=>select(key));buttons.push(b);nav.append(b)}}
 root.replaceChildren(identity,nav,panel);if(!buttons.length){panel.textContent='Aucun module disponible pour votre fonction.';return}await select(buttons[0].dataset.report);
}
