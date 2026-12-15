import {commercialCaisses} from './handover-admin.mjs';

function localTimestamp(value){
 const raw=String(value??'').trim();
 const iso=raw.replace(' ','T');
 const t=Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(iso)?iso:iso+'Z');
 return Number.isFinite(t)?new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:'America/Port-au-Prince'}).format(t):raw||'Non disponible';
}
export function renderHandoverDocument(root,{handover,order}){
 if(!handover||!order||handover.order_id!==order.id||!["pickup","delivery"].includes(order.handover_mode))throw Error("invalid handover");
 const el=(tag,value,cls)=>{const node=document.createElement(tag);if(value!==undefined)node.textContent=value;if(cls)node.className=cls;return node;};
 const article=el('article',undefined,'erp-handover-print');
 const header=el('header'),brand=el('div',undefined,'erp-print-brand'),logo=el('img');
 logo.src='/logo-mark.jpg';logo.alt='';logo.width=52;logo.height=52;
 const identity=el('div');identity.append(el('h1','GL ZEPOUL PEYI'),el('p','ZEPOUL AYITI'),el('p','Production et commercialisation d’œufs'));
 brand.append(logo,identity);header.append(brand,el('p','Port-de-Paix, Nord-Ouest, Haïti\ncommercial@zepoulayiti.com\nwww.zepoulayiti.com','erp-print-contact'));
 article.append(header,el('h2',order.handover_mode==='pickup'?'BON DE RETRAIT':'BON DE LIVRAISON'));
 const production=globalThis.location?.origin==='https://erp.zepoulayiti.com';
 article.append(el('p',production?'Copie de remise enregistrée · non authentifiée':'DOCUMENT DE TEST · non authentifié','erp-print-status'));
 const details=el('dl');
 for(const [label,value] of Object.entries({'Référence':handover.id,'Commande':order.id,'Date de remise (heure d’Haïti)':localTimestamp(handover.recorded_at),'Réceptionnaire':handover.recipient,'Quantité remise':commercialCaisses(handover.eggs),'Référence de preuve':handover.proof_ref})){
  details.append(el('dt',label),el('dd',String(value??'Non disponible')));
 }
 article.append(details,el('p','Ce document atteste la remise enregistrée. Il ne constitue pas un reçu de paiement.','erp-print-note'),el('footer','GL ZEPOUL PEYI · Port-de-Paix, Haïti'));
 const print=el('button','Imprimer / Enregistrer en PDF');print.type='button';print.addEventListener('click',()=>window.print());
 root.replaceChildren(article,print);
}
