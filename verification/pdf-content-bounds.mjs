// Local renderer: no document bytes leave the browser. Used to find genuinely blank
// margins, not to flatten the vector PDF or extract/alter the user's text.
const base=new URL("./vendor/pdfjs-4.10.38/",import.meta.url);
export async function inspectPdfContent(source){
 const pdfjs=await import(new URL("pdf.mjs",base).href);
 pdfjs.GlobalWorkerOptions.workerSrc=new URL("pdf.worker.mjs",base).href;
 const task=pdfjs.getDocument({
  data:source.slice(),isEvalSupported:false,enableXfa:false,stopAtErrors:true,
  cMapUrl:new URL("cmaps/",base).href,cMapPacked:true,
  standardFontDataUrl:new URL("standard_fonts/",base).href,
  useSystemFonts:false,disableFontFace:false
 });
 const results=[];
 try{
  const pdf=await task.promise;
  if(pdf.numPages<1||pdf.numPages>25)throw Error("Nombre de pages non pris en charge.");
  for(let i=1;i<=pdf.numPages;i++){
   const p=await pdf.getPage(i),view=p.view;
   if(p.rotate%360!==0)throw Error("Exportez le PDF sans rotation.");
   if((await p.getAnnotations()).some(a=>a.subtype!=="Link"))throw Error("Exportez d’abord le PDF aplati, sans annotations actives.");
   const width=view[2]-view[0],height=view[3]-view[1];
   const scale=Math.min(2,Math.sqrt(8000000/(width*height)));
   const vp=p.getViewport({scale});
   const canvas=document.createElement("canvas");canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);
   const ctx=canvas.getContext("2d",{willReadFrequently:true});
   if(!ctx)throw Error("Analyse graphique indisponible.");
   try{
    await p.render({canvasContext:ctx,viewport:vp,background:"rgb(255,255,255)",annotationMode:pdfjs.AnnotationMode.DISABLE}).promise;
    const image=ctx.getImageData(0,0,canvas.width,canvas.height),rows=new Uint8Array(canvas.height);
    const cell=2,gw=Math.ceil(width/cell),gh=Math.ceil(height/cell),stride=gw+1;
    const occupied=new Uint8Array(gw*gh);
    let minX=canvas.width,minY=canvas.height,maxX=-1,maxY=-1;
    for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
     const k=(y*canvas.width+x)*4;
     if(image.data[k+3]!==0&&(image.data[k]<254||image.data[k+1]<254||image.data[k+2]<254)){
      occupied[Math.min(gh-1,Math.floor(y/scale/cell))*gw+Math.min(gw-1,Math.floor(x/scale/cell))]=1;
      rows[y]=1;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
     }
    }
    const text=(await p.getTextContent()).items;
    if(maxX<0&&text.some(t=>t.str?.trim()))throw Error("Le rendu des polices n’a pas pu être confirmé. Réexportez le PDF avec les polices incorporées.");
    const pad=8;
    // Conservative padding around all visible marks. Empty pages are retained in full.
    const bounds=maxX<0?{left:0,right:width,bottom:0,top:height}:{
     left:Math.max(0,minX/scale-pad),right:Math.min(width,(maxX+1)/scale+pad),
     bottom:Math.max(0,height-(maxY+1)/scale-pad),top:Math.min(height,height-minY/scale+pad)
    };
    // Find a completely clear band in the bottom 250 pt, above the institutional footer, with safety margins.
    // An existing footer remains intact; no QR is drawn on top of existing marks.
    let blankFooter=null;
    if(width>=576&&height>=280){
     for(let y=77;y+110<=Math.min(250,height);y+=1){
      const a=Math.max(0,Math.floor((height-(y+110+4))*scale));
      const b=Math.min(rows.length,Math.ceil((height-(y-4))*scale));
      let clear=true;for(let j=a;j<b;j++)if(rows[j]){clear=false;break;}
      if(clear){blankFooter=y;break;}
     }
    }
    // A character-weighted median estimates body text without letting a short
    // large heading determine the scale of the entire letter.
    const sizes=text.filter(t=>typeof t.str==="string"&&t.str.trim().length>=12&&t.transform?.length>=6).map(t=>({size:Math.hypot(t.transform[2],t.transform[3]),weight:t.str.trim().length})).filter(t=>Number.isFinite(t.size)&&t.size>=3&&t.size<=30).sort((a,b)=>a.size-b.size);
    let bodySize=null,weight=0;const half=sizes.reduce((n,t)=>n+t.weight,0)/2;
    for(const t of sizes){weight+=t.weight;if(weight>=half){bodySize=t.size;break;}}
    // Summed area table enables conservative rectangular collision checks,
    // including existing images, signatures, stamps and vector lines.
    const integral=new Uint32Array((gw+1)*(gh+1));
    for(let yy=0;yy<gh;yy++){let run=0;for(let xx=0;xx<gw;xx++){run+=occupied[yy*gw+xx];integral[(yy+1)*stride+xx+1]=integral[yy*stride+xx+1]+run;}}
    const isClear=(left,bottom,right,top)=>{
     if(left<0||bottom<0||right>width||top>height||right<=left||top<=bottom)return false;
     const x0=Math.floor(left/cell),x1=Math.min(gw,Math.ceil(right/cell)),y0=Math.floor((height-top)/cell),y1=Math.min(gh,Math.ceil((height-bottom)/cell));
     return integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0]===0;
    };
    results.push({width,height,bounds,blankFooter,bodySize,isClear});
   }finally{canvas.width=canvas.height=0;p.cleanup();}
  }
  return results;
 }finally{await task.destroy();}
}
