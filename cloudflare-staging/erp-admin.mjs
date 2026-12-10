import {mountStaff} from './staff-admin.mjs';
import {renderFinance} from "./finance-admin.mjs";
import {mountHandover} from "./handover-admin.mjs";
import {renderDashboard} from "./dashboard.mjs";
import {renderStatement} from "./statements.mjs";
export async function mountERP(root,{getWriteHeaders}={}){
 root.textContent="Vérification de votre accès…";
 let session;
 try{
 const response=await fetch('/api/admin/me',{credentials:'same-origin',cache:'no-store'});
 if(!response.ok)throw Error('access');
 session=await response.json();
 if(session.success!==true||!Array.isArray(session.permissions)||!session.staff?.role)throw Error('access');
 }catch{root.textContent="Accès indisponible ou non autorisé.";return;}
 const permissions=new Set(session.permissions);
 const identity=document.createElement('p');
 identity.textContent="Fonction : "+({director:'Direction générale',accountant:'Comptabilité',sales:'Ventes',production:'Production',administrator:'Administration',auditor:'Audit'}[session.staff.role]??'Non reconnue');
 const nav=document.createElement("nav");nav.setAttribute("aria-label","Gestion commerciale et financière");
 const panel=document.createElement("section");panel.setAttribute("aria-label","Rapport sélectionné");
 const options=[["dashboard","Tableau de bord"],["finance","Pilotage financier"],["balance","Bilan comptable"],["income","Compte de résultat"],["trial","Balance générale"],["handover","Retrait / Livraison"]].filter(([key])=>permissions.has(key==="handover"?"handover.write":"finance.read"));
 if(session.staff.role==="director")options.push(["staff","Utilisateurs et permissions"]);
 const buttons=[];
 function select(key){
  for(const b of buttons)b.setAttribute("aria-pressed",String(b.dataset.report===key));
  const target=document.createElement("div");panel.replaceChildren(target);
  if(key==="staff")return mountStaff(target,{getWriteHeaders,staffId:session.staff.id});
  if(key==="finance")return renderFinance(target);
  if(key==="handover")return mountHandover(target,{getWriteHeaders});
  return key==="dashboard"?renderDashboard(target):renderStatement(target,key);
 }
 for(const [key,label] of options){
  const b=document.createElement("button");b.type="button";b.dataset.report=key;b.textContent=label;
  b.addEventListener("click",()=>select(key));buttons.push(b);nav.append(b);
 }
 root.replaceChildren(identity,nav,panel);if(!options.length){panel.textContent="Aucun module disponible pour votre fonction.";return;}return select(options[0][0]);
}
