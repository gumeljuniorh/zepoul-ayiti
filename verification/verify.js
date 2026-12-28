"use strict";
const $=id=>document.getElementById(id);
let current=null, seq=0, comparisonSeq=0, pdfUrl=null, controller=null;
const admin=document.body?.dataset?.page==="admin";
const staging=document.body?.dataset?.environment==="staging";
const readToken=()=>$("token").value.replace(/\s+/g,"").toLowerCase();
function adminActions(){if(!admin)return;const allowed=current?.ready&&["valid","pending","expired"].includes(current.d.status)&&current.token===readToken();$("verify-admin-actions").hidden=!current?.ready;$("verify-admin-revoke").disabled=!allowed;}
const hex=arr=>Array.from(new Uint8Array(arr),b=>b.toString(16).padStart(2,"0")).join("");
const documentTypes={"credit_note":"Avoir","refund_receipt":"Reçu de remboursement","return_note":"Bon de retour","quality_decision":"Décision qualité","retained_fee_certificate":"Justificatif de frais retenus","quotation":"Devis commercial","employment":"Attestation de travail","salary":"Attestation de salaire","employment_contract":"Contrat de travail","internship":"Attestation de stage","service_certificate":"Certificat de service","recommendation":"Lettre de recommandation","administrative_letter":"Lettre administrative","mission_order":"Ordre de mission","authorization":"Autorisation","power_of_attorney":"Procuration","meeting_minutes":"Procès-verbal","internal_decision":"Décision interne","invoice":"Facture","receipt":"Reçu de paiement","delivery_note":"Bon de livraison","purchase_order":"Bon de commande","payment_certificate":"Attestation de paiement","commercial_letter":"Correspondance commerciale","partnership_agreement":"Convention de partenariat","service_contract":"Contrat de prestation de services","supplier_certificate":"Attestation fournisseur","stock_certificate":"Attestation de stock","production_report":"Rapport de production","quality_certificate":"Certificat interne de qualité","other":"Autre document"};
const statuses={
 pending:"Original enregistré — statut en attente",
 demo:"Démonstration — document fictif, sans valeur commerciale",
 valid:"Code reconnu — original enregistré en cours de validité",
 expired:"Original enregistré — expiré",
 revoked:"Original enregistré — révoqué",
 superseded:"Original enregistré — remplacé"
};
function releasePdf(){
 $("preview-pages").replaceChildren();
 $("preview-pages").hidden=true;
 $("preview-note").textContent="";
 for(const id of ["open","download"]){$(id).removeAttribute("href");$(id).hidden=true;}
 if(pdfUrl){URL.revokeObjectURL(pdfUrl);pdfUrl=null;}
}
async function api(token,kind,signal){
 return fetch(staging?"/api/staging/verify-document":"/api/verification",{method:"POST",headers:{"Content-Type":"application/json",...(staging?{"x-erp-write":"1"}:{})},
  body:JSON.stringify(token==="demo"?{demo:true,kind}:{token,kind}),
  cache:"no-store",credentials:staging?"same-origin":"omit",redirect:"error",referrerPolicy:"same-origin",signal});
}
async function original(c,signal){
 const r=await api(c.token,"pdf",signal);
 if(!r.ok)throw Error("pdf_unavailable");
 const bytes=await r.arrayBuffer();
 if(bytes.byteLength>1000000||new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-")throw Error("invalid_pdf");
 if(hex(await crypto.subtle.digest("SHA-256",bytes))!==c.d.sha256)throw Error("integrity");
 return bytes;
}
async function loadPdf(c,n,signal){
 $("preview-status").textContent="Chargement et contrôle de l’intégrité du document…";
 const bytes=await original(c,signal);
 if(n!==seq||c!==current||signal.aborted)return;
 $("download").disabled=false;
 $("open").hidden=false;$("download").hidden=false;
 $("preview-status").textContent="Téléchargez le PDF original enregistré et comparez-le au document qui vous a été remis. Un code valide ne garantit pas que votre document est identique.";
 $("preview-note").textContent="Chargement de l’aperçu…";
 c.ready=true;
 $("check").disabled=false;
 adminActions();
 delete $("preview-status").dataset.state;
 // A preview is supplementary: a rendering failure must never disable the
 // already verified original download or the separate local file comparison.
 const detached=document.createElement("div");
 try{
  const {renderPdfPreview}=await import("/verification/pdf-preview.mjs?v=20261209-verify3");
  await renderPdfPreview(new Uint8Array(bytes),detached);
  if(n!==seq||c!==current||signal.aborted)return;
  $("preview-pages").replaceChildren(...detached.children);
  $("preview-pages").hidden=false;
  if(!admin)$("preview-pages").scrollIntoView?.({block:"nearest"});
  $("preview-note").textContent="";
 }catch{
  if(n!==seq||c!==current||signal.aborted)return;
  $("preview-note").textContent="Aperçu indisponible sur cet appareil. Téléchargez le PDF original pour le consulter et le comparer.";
 }
}
async function lookup(token){
 const n=++seq;
 if(controller)controller.abort();
 controller=new AbortController();const {signal}=controller;
 current=null;adminActions();if(admin)$("verify-admin-status").textContent="";comparisonSeq++;$("check").disabled=true;releasePdf();$("result").hidden=true;$("check").value="";$("integrity").textContent="";
 $("preview-status").textContent="";delete $("preview-status").dataset.state;
 $("status").dataset.state="";
 if(token!=="demo"&&!/^[a-f0-9]{64}$/.test(token)){
  $("status").textContent="Code de vérification invalide.";return;
 }
 $("status").textContent="Vérification…";
 try{
  const r=await api(token,"metadata",signal);if(n!==seq)return;
  if(r.status===404){$("status").textContent="Document introuvable ou non publié. Ne le considérez pas comme authentifié.";return;}
  if(!r.ok)throw Error("metadata_unavailable");
  const d=await r.json();
  if(n!==seq)return;
  if(!/^[a-f0-9]{64}$/.test(d.sha256)||!Object.hasOwn(statuses,d.status)||!Object.hasOwn(documentTypes,d.type))throw Error("metadata_invalid");
  if(typeof d.reference!=="string"||!/^[A-Z0-9][A-Z0-9-]{2,79}$/.test(d.reference))throw Error("reference");
  current={token,d,ready:false};
  $("status").textContent="Document enregistré — contrôle de l’original en cours.";
  $("metadata").replaceChildren();
  for(const [k,v] of [...(d.pickupStatus?[["Remise physique",d.pickupStatus]]:[]),["Référence",d.reference],["Type",documentTypes[d.type]],["Date du document",d.issuedAt],["Expiration",d.expiresAt],...(d.validityMonths?[["Durée de vérification",d.validityMonths+" mois"]]:[]),["SHA-256",d.sha256]]){
   const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=k;dd.textContent=v;$("metadata").append(dt,dd);
  }
  $("result").hidden=false;
  if(d.status!=="valid"&&!(token==="demo"&&d.status==="demo")){
   $("status").textContent=statuses[d.status];
   $("status").dataset.state=d.status;
   $("preview-status").textContent="Consultation et téléchargement indisponibles.";
   if(admin){current.ready=true;adminActions();}
   return;
  }
  try{
   await loadPdf(current,n,signal);
   if(n!==seq||signal.aborted)return;
   $("status").textContent=(staging?"STAGING — document de test · ":"")+statuses[d.status];$("status").dataset.state=d.status;
  }catch{
   if(n!==seq||signal.aborted)return;
   releasePdf();$("status").textContent="Original non vérifié — consultation indisponible.";
   $("preview-status").textContent="Impossible de récupérer ou de confirmer l’intégrité du PDF original. Veuillez réessayer.";
   $("preview-status").dataset.state="error";
  }
 }catch{
  if(n===seq&&!signal.aborted)$("status").textContent="Service de vérification indisponible. Aucun original n’a pu être consulté.";
 }
}
// Never keep a reusable download URL on the page. Check the registry again
// even when the verified preview is already visible.
async function accessOriginal(event){
 event.preventDefault();
 const c=current,button=event.currentTarget;
 if(!c?.ready||button.hidden||c.busy)return;
 const open=button.id==="open";
 const tab=open?window.open("about:blank","_blank"):null;
 if(tab)tab.opener=null;
 c.busy=true;
 try{
  const bytes=await original(c,controller.signal);
  if(c!==current){tab?.close();return;}
  if(pdfUrl)URL.revokeObjectURL(pdfUrl);
  pdfUrl=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));
  if(tab)tab.location.replace(pdfUrl);
  else{
   const a=document.createElement("a");
   a.href=pdfUrl;
   if(!open)a.download=c.d.reference+".pdf";
   document.body.append(a);a.click();a.remove();
  }
 }catch{
  tab?.close();
  if(c===current){
   ++seq;controller.abort();current=null;releasePdf();adminActions();
   $("check").disabled=true;$("integrity").textContent="";
   $("status").dataset.state="error";
   $("status").textContent="Accès à l’original indisponible. Vérifiez à nouveau le code.";
   $("preview-status").textContent="";
  }
 }finally{c.busy=false;}
}
for(const id of ["open","download"])$(id).addEventListener("click",accessOriginal);
if(!admin)$("token").addEventListener("input",()=>{
 ++seq;controller?.abort();current=null;releasePdf();
 $("result").hidden=true;$("status").textContent="";$("check").disabled=true;
});
$("lookup").addEventListener("submit",e=>{e.preventDefault();lookup(readToken());});
$("check").addEventListener("change",async()=>{
 const c=current,f=$("check").files[0],n=++comparisonSeq;
 $("integrity").textContent="";
 if(!c?.ready||!f)return;
 if(f.size>20000000){$("integrity").textContent="Fichier trop volumineux.";return;}
 $("integrity").textContent="Comparaison du fichier sélectionné…";
 try{
  const bytes=await f.arrayBuffer();
  if(new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-")throw Error("invalid_pdf");
  const h=hex(await crypto.subtle.digest("SHA-256",bytes));
  if(c!==current||n!==comparisonSeq)return;
  $("integrity").textContent=h===c.d.sha256
   ?"Correspondance SHA-256 : votre fichier est strictement identique à l’original enregistré. Statut du registre : "+statuses[c.d.status]+"."
   :"Les empreintes SHA-256 diffèrent : votre fichier n’est pas identique à l’original enregistré. Il peut avoir été modifié ou simplement réenregistré. Comparez les contenus avant de l’accepter.";
 }catch{if(c===current&&n===comparisonSeq)$("integrity").textContent="Comparaison impossible. Sélectionnez un PDF valide.";}
});
if(admin){
 $("token").addEventListener("input",adminActions);
 $("verify-admin-revoke").addEventListener("click",async()=>{
  const c=current;if(!c?.ready||c.token!==readToken()||!["valid","pending","expired"].includes(c.d.status))return;
  if(!window.confirm("Révoquer définitivement le document "+c.d.reference+" ? Cette action ne peut pas être annulée."))return;
  const button=$("verify-admin-revoke"),msg=$("verify-admin-status");
  button.disabled=true;msg.textContent="Révocation en cours…";
  try{
   const r=await fetch("/api/admin/documents",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"revoke",token:c.token})});
   if(!r.ok)throw Error(r.status===403?"Accès administrateur requis.":r.status===409?"Révocation impossible pour ce statut.":"Révocation non confirmée.");
   const d=await r.json();
   if(d.reference!==c.d.reference||d.status!=="revoked")throw Error("Révocation non confirmée.");
   if(current===c){await lookup(c.token);if(current?.token===c.token)msg.textContent="Document révoqué.";}
  }catch(error){if(current===c)msg.textContent=error.message||"Révocation non confirmée.";}
  finally{adminActions();}
 });
}
window.addEventListener("pagehide",()=>{
 ++seq;controller?.abort();current=null;releasePdf();$("result").hidden=true;
});
window.addEventListener("pageshow",e=>{if(e.persisted&&!admin&&readToken())lookup(readToken());});
const t=location.hash.slice(1);
if(!admin&&t){$("token").value=t;history.replaceState(null,"",location.pathname);lookup(t);}
else if(!admin&&new URLSearchParams(location.search).get("demo")==="1")lookup("demo");
else if(!admin&&new URLSearchParams(location.search).has("demo"))$("status").textContent="Exemple de QR code : document de démonstration non enregistré.";
