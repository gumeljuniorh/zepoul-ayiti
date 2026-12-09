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
