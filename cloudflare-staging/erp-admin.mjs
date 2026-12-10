import {renderDashboard} from "./dashboard.mjs";
import {renderStatement} from "./statements.mjs";
export function mountERP(root){
 const nav=document.createElement("nav");nav.setAttribute("aria-label","Gestion financière");
 const panel=document.createElement("section");panel.setAttribute("aria-label","Rapport sélectionné");
 const options=[["dashboard","Tableau de bord"],["balance","Bilan comptable"],["income","Compte de résultat"],["trial","Balance générale"]];
 const buttons=[];
 function select(key){
  for(const b of buttons)b.setAttribute("aria-pressed",String(b.dataset.report===key));
  const target=document.createElement("div");panel.replaceChildren(target);
  return key==="dashboard"?renderDashboard(target):renderStatement(target,key);
 }
 for(const [key,label] of options){
  const b=document.createElement("button");b.type="button";b.dataset.report=key;b.textContent=label;
  b.addEventListener("click",()=>select(key));buttons.push(b);nav.append(b);
 }
 root.replaceChildren(nav,panel);return select("dashboard");
}
