// Render the exact prepared PDF locally; no native PDF plugin or iframe required.
const base=new URL("./vendor/pdfjs-4.10.38/",import.meta.url);
export async function renderPdfPreview(bytes,container,{lastOnly=false}={}){
 const pdfjs=await import(new URL("pdf.mjs",base).href);
 pdfjs.GlobalWorkerOptions.workerSrc=new URL("pdf.worker.mjs",base).href;
 const task=pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false,enableXfa:false,stopAtErrors:true,cMapUrl:new URL("cmaps/",base).href,cMapPacked:true,standardFontDataUrl:new URL("standard_fonts/",base).href,useSystemFonts:false,disableFontFace:false});
 container.replaceChildren();
 try{
  const pdf=await task.promise;
  if(pdf.numPages<1||pdf.numPages>26)throw Error("Nombre de pages non pris en charge.");
  for(let i=lastOnly?pdf.numPages:1;i<=pdf.numPages;i++){
   const p=await pdf.getPage(i);
   const natural=p.getViewport({scale:1});
   const scale=Math.min(1.8,1200/natural.width,Math.sqrt(2500000/(natural.width*natural.height)));
   const viewport=p.getViewport({scale});
   const figure=document.createElement("figure"),canvas=document.createElement("canvas"),label=document.createElement("figcaption");
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   canvas.setAttribute("role","img");canvas.setAttribute("aria-label","Aperçu PDF — page "+i);
   label.textContent="Page "+i+" / "+pdf.numPages;
   const ctx=canvas.getContext("2d",{alpha:false});
   if(!ctx)throw Error("Aperçu graphique indisponible.");
   await p.render({canvasContext:ctx,viewport,background:"rgb(255,255,255)",annotationMode:pdfjs.AnnotationMode.DISABLE}).promise;
   figure.append(canvas,label);container.append(figure);p.cleanup();
  }
 }catch(error){container.replaceChildren();throw error;}
 finally{await task.destroy();}
}

/** ERP: view the same PDF bytes that the download button will save. No iframe, navigation or remote viewer. */
export async function openPdfPreview(root,loadBytes,name,{title='Aperçu du document',allowDownload=true,allowPrint=false}={}){
 const existing=root.querySelector('dialog.erp-pdf-preview');if(existing){existing.close();existing.remove()}
 const dialog=document.createElement('dialog');dialog.className='erp-pdf-preview';dialog.setAttribute('aria-label',title);
 const header=document.createElement('header'),heading=document.createElement('h2');heading.textContent=title;
 const close=document.createElement('button'),save=document.createElement('button');close.type=save.type='button';close.textContent='Fermer l’aperçu';save.textContent='Télécharger le PDF';save.disabled=true;
 const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Chargement de l’aperçu…';
 const body=document.createElement('div');body.className='erp-pdf-pages';header.append(heading,close);if(allowDownload)header.append(save);dialog.append(header,status,body);root.append(dialog);
 const print=document.createElement('button');
 print.type='button';print.textContent='Imprimer le PDF';print.disabled=true;
 if(allowPrint&&allowDownload)header.append(print);
 const urls=[];
 print.onclick=()=>{
  if(!bytes||closed)return;
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  urls.push(url);
  const link=document.createElement('a');
  link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.click();
  status.textContent='Utilisez Imprimer dans le lecteur PDF ouvert dans le nouvel onglet.';
 };
 let bytes=null,closed=false;
 const cleanup=()=>{closed=true;for(const url of urls)setTimeout(()=>URL.revokeObjectURL(url),60000);bytes=null;body.replaceChildren();dialog.remove()};
 dialog.addEventListener('close',cleanup,{once:true});close.onclick=()=>dialog.close();
 save.onclick=()=>{if(!bytes||closed)return;const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 dialog.showModal();
 try{const loaded=await loadBytes();if(closed||!dialog.isConnected)return;bytes=loaded instanceof Uint8Array?loaded.slice():new Uint8Array(loaded);
  if(bytes.length<8||bytes.length>10000000||new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('PDF invalide ou trop volumineux.');
  await renderPdfPreview(bytes,body);if(closed||!dialog.isConnected){body.replaceChildren();return}
  status.textContent='Aperçu du PDF original. Aucun téléchargement automatique.';save.disabled=false;print.disabled=false;
 }catch{if(!closed&&dialog.isConnected){status.textContent='Aperçu indisponible pour ce PDF.';body.replaceChildren();save.disabled=true}}
}
