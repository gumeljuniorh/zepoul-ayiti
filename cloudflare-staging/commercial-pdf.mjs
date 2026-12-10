import {composeAuthenticatedPdf} from "../verification/document-compose.mjs";
// Only use records fetched from an authorized server. Registration and publishing
// must use the existing admin document workflow; this module never claims publication.
export async function commercialPdf(record,kind,lib=globalThis.PDFLib){
 if(!["invoice","payment","pickup","delivery","credit","quote"].includes(kind)||!record||!lib)throw Error("invalid document");
 const {PDFDocument,StandardFonts,rgb}=lib;
 const pdf=await PDFDocument.create(),page=pdf.addPage([595.28,841.89]);
 const font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const green=rgb(.06,.24,.13);
 const clean=v=>String(v??"Non disponible").replace(/[\r\n\t]/g," ").slice(0,160);
 const draw=(s,y,size=11,f=font)=>page.drawText(clean(s),{x:48,y,size,font:f,color:green});
 draw("GL ZEPOUL PEYI",780,23,bold);draw("Zepoul Ayiti | Port-de-Paix, Haïti",756);
 draw({invoice:"FACTURE",payment:"REÇU DE PAIEMENT",pickup:"BON DE RETRAIT",delivery:"BON DE LIVRAISON",credit:"AVOIR",quote:"DEVIS"}[kind],700,19,bold);
 const money=v=>Number.isSafeInteger(v)&&v>=0?(v/100).toFixed(2)+" HTG":"Non disponible";
 const fields=[["Référence",record.id],["Date",record.day??record.recorded_at]];
 if(kind==="invoice")fields.push(["Client",record.customer_name],["Montant total",money(record.total_centimes)],["Statut",record.status]);
 if(kind==="payment")fields.push(["Facture",record.invoice_id],["Montant reçu",money(record.amount_centimes)],["Référence de paiement",record.external_ref]);
 if(kind==="pickup"||kind==="delivery")fields.push(["Commande",record.order_id],["Réceptionnaire",record.recipient],["Œufs remis",record.eggs],["Preuve",record.proof_ref]);
 if(kind==="credit")fields.push(["Facture",record.invoice_id],["Montant de l’avoir",money(record.amount_centimes)],["Motif",record.reason]);
 if(kind==="quote")fields.push(["Client",record.customer_name],["Quantité",record.eggs],["Montant proposé",money(record.total_centimes)],["Validité",record.valid_until]);
 let y=650;
 for(const [label,value] of fields){const line=label+" : "+clean(value);if(font.widthOfTextAtSize(line,11)>499)throw Error("document field too long");draw(line,y);y-=30;}
 draw("Document commercial — validation requise avant émission.",350,10);
 return pdf.save();
}
export async function prepareAuthenticatedCommercialPdf(source,registration,lib=globalThis.PDFLib,placement=null){
 if(!registration)throw Error("server registration required");
 return composeAuthenticatedPdf(source,registration,"original",lib,undefined,placement);
}
