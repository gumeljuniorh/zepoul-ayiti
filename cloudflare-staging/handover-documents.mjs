import {commercialCaisses} from './handover-admin.mjs';
export function renderHandoverDocument(root,{handover,order}){
 if(!handover||!order||handover.order_id!==order.id||!["pickup","delivery"].includes(order.handover_mode))throw Error("invalid handover");
 const article=document.createElement("article");
 const add=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;article.append(el);};
 add("h1","GL ZEPOUL PEYI — Zepoul Ayiti");
 add("p","Port-de-Paix, Nord-Ouest, Haïti");
 add("h2",order.handover_mode==="pickup"?"Bon de retrait":"Bon de livraison");
 for(const [label,value] of Object.entries({"Référence":handover.id,"Commande":order.id,"Date (UTC)":handover.recorded_at,"Réceptionnaire":handover.recipient,"Quantité remise":commercialCaisses(handover.eggs),"Référence de preuve":handover.proof_ref}))add("p",label+" : "+String(value??"Non disponible"));
 add("p","Ce document atteste la remise enregistrée. Il ne constitue pas un reçu de paiement.");
 const print=document.createElement("button");print.type="button";print.textContent="Imprimer / Enregistrer en PDF";print.addEventListener("click",()=>window.print());
 root.replaceChildren(article,print);
}
