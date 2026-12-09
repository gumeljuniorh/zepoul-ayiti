(function(){
"use strict";
const $=id=>document.getElementById(id);
const form=$("verification-form"),code=$("code"),file=$("pdf"),result=$("result"),button=form.querySelector("button");
function show(title,message,details=[]){
 $("result-title").textContent=title;$("result-message").textContent=message;
 const list=$("result-details");list.replaceChildren();
 for(const [label,value] of details){const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=label;dd.textContent=value;list.append(dt,dd);}
 result.hidden=false;
}
async function fileHash(f){
 if(f.size>10*1024*1024)throw Error("file_too_large");
 if(!globalThis.crypto?.subtle)throw Error("hash_unavailable");
 const data=await f.arrayBuffer(),bytes=new Uint8Array(data);
 if(bytes.length<5||String.fromCharCode(...bytes.slice(0,5))!=="%PDF-")throw Error("invalid_pdf");
 const digest=await crypto.subtle.digest("SHA-256",data);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
}
async function verify(event){
 event?.preventDefault();
 const token=code.value.trim().toLowerCase();if(!/^[a-f0-9]{32}$/.test(token)){show("Code invalide","Saisissez les 32 caractères du code figurant sur le document.");return;}
 button.disabled=true;
 try{
  const payload={token},f=file.files[0];if(f)payload.sha256=await fileHash(f);
  const response=await fetch("/api/verify-document",{method:"POST",credentials:"omit",cache:"no-store",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(payload)});
  const d=await response.json().catch(()=>null);if(!response.ok||d?.success!==true||typeof d.found!=="boolean")throw Error("verification_unavailable");
  if(!d.found){show("Code non reconnu","Aucun document correspondant n’a été trouvé. Vérifiez le code ou contactez GL Zepoul Peyi.");return;}
  if(typeof d.revoked!=="boolean"||typeof d.reference!=="string"||typeof d.issuedOn!=="string"||typeof d.validUntil!=="string"||typeof d.type!=="string"||d.fileMatches!==(f?true:null)&&d.fileMatches!==(f?false:null))throw Error("verification_unavailable");
  const details=[["Type",d.type],["Référence",d.reference],["Émis le",d.issuedOn],["Valable jusqu’au",d.validUntil]];
  if(d.revoked)show("Document révoqué","Ce devis a été révoqué par GL Zepoul Peyi. Ne l’utilisez pas, même si son empreinte correspond au PDF original.",details);
  else if(d.fileMatches===true)show("PDF conforme au registre","L’empreinte SHA-256 de ce fichier correspond exactement à celle du document émis.",details);
  else if(d.fileMatches===false)show("PDF non conforme","Le code est reconnu, mais ce fichier diffère du PDF original enregistré. Ne vous fiez pas à ce fichier sans vérification auprès de l’entreprise.",details);
  else show("Document enregistré","Le code correspond à un document émis. L’intégrité du fichier n’a pas été contrôlée : sélectionnez le PDF original pour la vérifier.",details);
 }catch(e){
  const messages={file_too_large:"Sélectionnez un PDF de 10 Mo maximum.",invalid_pdf:"Le fichier sélectionné ne semble pas être un PDF.",hash_unavailable:"Le calcul local nécessite une connexion HTTPS et un navigateur compatible."};
  show("Vérification impossible",messages[e.message]||"Le service est momentanément indisponible. Réessayez ou contactez GL Zepoul Peyi.");
 }finally{button.disabled=false;}
}
form.addEventListener("submit",verify);
const fragment=location.hash.slice(1).toLowerCase();
if(/^[a-f0-9]{32}$/.test(fragment)){code.value=fragment;history.replaceState(null,"",location.pathname);verify();}
})();
