import qrcode from "/verification/qrcode.mjs";
const $=id=>document.getElementById(id);
const form=$("doc-register-form");
let registration=null, busy=false, qrBlob=null, published=false;
const message=(text)=>{$("doc-register-status").textContent=text;};
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
async function api(payload){
 const r=await fetch("/api/admin/documents",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 if(!r.ok)throw Error(r.status===403?"Accès administrateur requis.":r.status===409?"Référence déjà utilisée ou document déjà enregistré.":r.status===400?"Paramètres ou PDF non acceptés.":"Service indisponible. Aucun enregistrement confirmé.");
 return r.json();
}
function lock(value){busy=value;for(const b of form.querySelectorAll("button"))b.disabled=value;}
function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function drawQr(reg){
 const qr=qrcode(0,"M");qr.addData(reg.url);qr.make();
 const n=qr.getModuleCount(),canvas=$("doc-qr"),step=8,side=(n+8)*step;
 canvas.width=Math.max(740,side+30);canvas.height=side+158;
 const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle="#102849";ctx.font="bold 22px Arial";ctx.textAlign="center";
 ctx.fillText("ZEPOUL VERIFY — Authentification",canvas.width/2,28);
 const offset=Math.floor((canvas.width-side)/2);
 ctx.fillStyle="#000";
 for(let row=0;row<n;row++)for(let col=0;col<n;col++)if(qr.isDark(row,col))ctx.fillRect(offset+(col+4)*step,42+(row+4)*step,step,step);
 ctx.fillStyle="#102849";ctx.font="19px Arial";ctx.fillText(reg.reference,canvas.width/2,side+57);
 ctx.font="16px Arial";ctx.fillText("www.zepoulayiti.com/verification/",canvas.width/2,side+81);
 ctx.font="16px monospace";ctx.fillText(reg.token.slice(0,32),canvas.width/2,side+105);ctx.fillText(reg.token.slice(32),canvas.width/2,side+126);
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("QR indisponible.")),"image/png"));
}
function setRegistration(reg){
 registration=reg;published=false;$("doc-reserve-step").hidden=true;$("doc-upload-step").hidden=false;$("doc-ref-display").textContent=reg.reference;$("doc-code-display").value=reg.token;
}
$("doc-generate").addEventListener("click",async()=>{
 if(busy)return;
 lock(true);message("Réservation de la référence…");
 try{
  const date=new Date().toISOString().slice(0,10).replaceAll("-","");
  const suffix=Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>b.toString(16).padStart(2,"0")).join("").toUpperCase();
  const reference="ZP-ATT-"+date+"-"+suffix;
  const reg=await api({action:"reserve",reference,type:"employment"});
  if(reg.reference!==reference||!/^[a-f0-9]{64}$/.test(reg.token)||reg.url!=="https://www.zepoulayiti.com/verification/#"+reg.token||reg.validityDays!==30)throw Error("Réservation non conforme.");
  qrBlob=await drawQr(reg);setRegistration(reg);message("Référence réservée. Insérez le visuel QR dans votre document Word, puis exportez le PDF final.");
 }catch(e){message(e.message||"Impossible de réserver le document.");}
 finally{lock(false);}
});
$("doc-download-qr").addEventListener("click",()=>{if(qrBlob&&registration)download(qrBlob,registration.reference+"-QR.png");});
$("doc-new").addEventListener("click",()=>{
 if(busy||!window.confirm("Commencer un autre document ? La référence en cours ne sera plus utilisée ici."))return;
 registration=null;qrBlob=null;published=false;form.reset();$("doc-upload-step").hidden=true;$("doc-reserve-step").hidden=false;$("doc-publish-result").hidden=true;$("doc-code-display").value="";message("");
});
form.addEventListener("submit",async e=>{
 e.preventDefault();
 if(busy||published||!registration)return;
 const f=$("doc-pdf").files[0];if(!f||f.size<8||f.size>1000000){message("Sélectionnez un PDF final de 1 Mo maximum.");return;}
 if(!$("doc-confirm-qr").checked||!$("doc-confirm-share").checked){message("Confirmez l’insertion du QR et l’autorisation de consultation par le détenteur du code.");return;}
 lock(true);message("Contrôle du PDF et enregistrement…");
 try{
  const bytes=new Uint8Array(await f.arrayBuffer());if(new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-")throw Error("Le fichier sélectionné n’est pas un PDF.");
  const checksum=await hash(bytes);
  let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  let meta;
  try{meta=await api({action:"publish",token:registration.token,pdfBase64:btoa(binary),confirmFinal:true});}
  catch(error){
    const result=await fetch("/api/verification",{method:"POST",cache:"no-store",credentials:"omit",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"metadata",token:registration.token})}).catch(()=>null);
    if(!result?.ok)throw error;
    meta=await result.json();
  }
  if(meta.reference!==registration.reference||meta.sha256!==checksum||meta.status!=="valid")throw Error("L’enregistrement ou l’intégrité n’a pas pu être confirmé.");
  published=true;$("doc-publish-result").hidden=false;$("doc-result-ref").textContent=meta.reference;$("doc-result-hash").textContent=checksum;$("doc-result-expiry").textContent=String(meta.expiresAt).slice(0,10);
  $("doc-open-verify").href=registration.url;$("doc-download-final").onclick=()=>download(new Blob([bytes],{type:"application/pdf"}),registration.reference+".pdf");
  message("Document original enregistré. Son empreinte SHA-256 correspond exactement au PDF importé.");
 }catch(e){message(e.message||"Enregistrement non confirmé.");}
 finally{lock(false);if(published)$("doc-publish").disabled=true;}
});
