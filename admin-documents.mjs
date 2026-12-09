import {composeAuthenticatedPdf} from "./verification/document-compose.mjs?v=20261209-docs7";
import {renderPdfPreview} from "./verification/pdf-preview.mjs?v=20261209-docs6";
const $=id=>document.getElementById(id),form=$("doc-register-form");
let prepared=null,busy=false,published=false,previewUrl=null;
const message=text=>{$("doc-register-status").textContent=text;};
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
async function api(payload){
 const r=await fetch("/api/admin/documents",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 if(!r.ok)throw Error(r.status===403?"Accès administrateur requis.":r.status===409?"Référence déjà utilisée ou document déjà enregistré.":r.status===400?"Paramètres ou PDF non acceptés.":"Service indisponible. Aucun enregistrement confirmé.");
 return r.json();
}
function lock(value){
 busy=value;
 for(const el of form.querySelectorAll("button,input,select"))el.disabled=value;
 $("doc-publish").disabled=value||published||!prepared;
}
function clearPreview(){
 if(previewUrl)URL.revokeObjectURL(previewUrl);
 previewUrl=null;prepared=null;published=false;
 $("doc-result-link").value="";$("doc-open-verify").removeAttribute("href");
 $("doc-preview-pages").replaceChildren();
 $("doc-preview-note").textContent="";
 $("doc-preview-open").removeAttribute("href");
 $("doc-preview-step").hidden=true;$("doc-publish-result").hidden=true;$("doc-confirm-share").checked=false;
}
function download(bytes,name){
 const url=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"})),a=document.createElement("a");
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function placementControls(){
 const original=$("doc-layout").value==="original",manual=original&&$("doc-placement").value==="manual";
 $("doc-placement-controls").hidden=!original;
 $("doc-manual-placement").hidden=!manual;
}
for(const id of ["doc-pdf","doc-layout","doc-type","doc-validity","doc-placement","doc-position-x","doc-position-y"]){
 $(id).addEventListener("change",()=>{if(!busy){clearPreview();message("");if(id==="doc-pdf")$("doc-placement-pages").replaceChildren();placementControls();}});
}
placementControls();
$("doc-place-preview").addEventListener("click",async()=>{
 if(busy)return;const f=$("doc-pdf").files[0];
 if(!f||f.size<8||f.size>1000000){message("Sélectionnez un PDF de 1 Mo maximum.");return;}
 lock(true);clearPreview();
 try{
  await renderPdfPreview(new Uint8Array(await f.arrayBuffer()),$("doc-placement-pages"),{lastOnly:true});
  message("Cliquez sur le centre de la zone libre souhaitée, puis générez l’aperçu.");
 }catch{message("Impossible d’afficher le PDF source. Saisissez la position en pourcentage ou choisissez Automatique.");}
 finally{lock(false);}
});
$("doc-placement-pages").addEventListener("click",e=>{
 if(busy||e.target.tagName!=="CANVAS")return;
 const rect=e.target.getBoundingClientRect();if(!rect.width||!rect.height)return;
 $("doc-position-x").value=String(Math.round((e.clientX-rect.left)/rect.width*1000)/10);
 $("doc-position-y").value=String(Math.round((e.clientY-rect.top)/rect.height*1000)/10);
 clearPreview();message("Position sélectionnée. Générez l’aperçu pour vérifier le placement.");
});
$("doc-generate").addEventListener("click",async()=>{
 if(busy)return;
 const f=$("doc-pdf").files[0],mode=$("doc-layout").value,type=$("doc-type").value,validityMonths=Number($("doc-validity").value);
 if(![1,3,6,9,18].includes(validityMonths)||!type){message("Sélectionnez le type et la durée de validité.");return;}
 if(!f||f.size<8||f.size>1000000){message("Sélectionnez un PDF de 1 Mo maximum.");return;}
 lock(true);clearPreview();message("Analyse des marges et préparation locale du document…");
 try{
  const source=new Uint8Array(await f.arrayBuffer());
  if(new TextDecoder().decode(source.slice(0,5))!=="%PDF-")throw Error("Le fichier sélectionné n’est pas un PDF.");
  const date=new Date().toISOString().slice(0,10).replaceAll("-","");
  const suffix=Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>b.toString(16).padStart(2,"0")).join("").toUpperCase();
  const reference="ZP-DOC-"+date+"-"+suffix;
  const reg=await api({action:"reserve",reference,type,validityMonths});
  if(reg.reference!==reference||reg.type!==type||reg.validityMonths!==validityMonths||!/^[a-f0-9]{64}$/.test(reg.token)||reg.url!=="https://www.zepoulayiti.com/verification/#"+reg.token)throw Error("Réservation non conforme.");
  const manual=mode==="original"&&$("doc-placement").value==="manual";
  const placement=manual?{x:$("doc-position-x").valueAsNumber/100,y:$("doc-position-y").valueAsNumber/100}:null;
  const bytes=await composeAuthenticatedPdf(source,reg,mode,undefined,undefined,placement);
  const checksum=await hash(bytes);
  prepared={reg,bytes,checksum};
  previewUrl=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));
  $("doc-preview-open").href=previewUrl;$("doc-preview-ref").textContent=reg.reference;$("doc-preview-validity").textContent=reg.validityMonths+" mois après publication";
  $("doc-preview-step").hidden=false;
  message("Affichage des pages du PDF…");
  try{await renderPdfPreview(bytes,$("doc-preview-pages"));message("Aperçu prêt. Vérifiez le texte, l’en-tête et le QR avant l’enregistrement définitif.");}
  catch{$("doc-preview-note").textContent="Aperçu graphique indisponible. Téléchargez le PDF provisoire pour vérifier sa présentation avant de l’enregistrer.";message("PDF préparé. Vérifiez le fichier avant publication.");}
 }catch(e){message(e.message||"Impossible de préparer le document.");}
 finally{lock(false);}
});
form.addEventListener("submit",async e=>{
 e.preventDefault();if(busy||published||!prepared)return;
 if(!$("doc-confirm-share").checked){message("Confirmez l’autorisation de consultation par le détenteur du code et le contrôle de l’aperçu.");return;}
 const {reg,bytes,checksum}=prepared;
 lock(true);message("Enregistrement de l’original authentifié…");
 try{
  let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  let meta;
  try{meta=await api({action:"publish",token:reg.token,pdfBase64:btoa(binary),confirmFinal:true});}
  catch(error){
   const response=await fetch("/api/verification",{method:"POST",cache:"no-store",credentials:"omit",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"metadata",token:reg.token})}).catch(()=>null);
   if(!response?.ok)throw error;meta=await response.json();
  }
  if(meta.reference!==reg.reference||meta.sha256!==checksum||meta.status!=="valid"||meta.type!==reg.type||meta.validityMonths!==reg.validityMonths)throw Error("L’enregistrement ou l’intégrité n’a pas pu être confirmé.");
  published=true;$("doc-publish-result").hidden=false;$("doc-result-ref").textContent=meta.reference;$("doc-result-hash").textContent=checksum;$("doc-result-expiry").textContent=String(meta.expiresAt).slice(0,10);
  $("doc-result-link").value=reg.url;$("doc-open-verify").href=reg.url;$("doc-download-final").onclick=()=>download(bytes,reg.reference+".pdf");
  message("Document original authentifié et enregistré. Téléchargez le PDF final ci-dessous.");
 }catch(e){message(e.message||"Enregistrement non confirmé.");}
 finally{lock(false);}
});
$("doc-copy-link").addEventListener("click",async()=>{
 if(!published||!prepared)return;
 const field=$("doc-result-link"),url=prepared.reg.url;
 try{await navigator.clipboard.writeText(url);message("Lien direct copié.");}
 catch{field.focus();field.select();message("Sélectionnez et copiez le lien affiché.");}
});
window.addEventListener("pagehide",e=>{if(!e.persisted&&previewUrl)URL.revokeObjectURL(previewUrl);});
