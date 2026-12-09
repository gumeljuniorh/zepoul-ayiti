import qrcode from "./qrcode.mjs";
import {logoB64} from "./graham-logo.mjs";
import {inspectPdfContent} from "./pdf-content-bounds.mjs?v=20261209-docs3";

// Preserve vector artwork and natural text size. Only verified blank margins
// may be cropped; use a separate authentication page when no safe band exists.
export async function composeAuthenticatedPdf(source,reg,mode,lib=globalThis.PDFLib,inspect=inspectPdfContent){
 if(!lib)throw Error("Le moteur PDF n’est pas disponible.");
 const {PDFDocument,StandardFonts,rgb}=lib;
 if(!["graham","original"].includes(mode))throw Error("Présentation non reconnue.");
 if(!reg||!/^[A-Z0-9-]{3,80}$/.test(reg.reference)||!/^[a-f0-9]{64}$/.test(reg.token)||reg.url!=="https://www.zepoulayiti.com/verification/#"+reg.token)throw Error("Référence de vérification invalide.");
 let original;
 try{original=await PDFDocument.load(source,{updateMetadata:false});}catch{throw Error("PDF illisible, protégé ou non pris en charge.");}
 const pages=original.getPages();
 if(!pages.length||pages.length>25)throw Error("Le PDF doit contenir entre 1 et 25 pages.");
 if(original.getForm().getFields().length)throw Error("Exportez d’abord un PDF aplati, sans formulaire ni signature numérique.");
 for(const p of pages){
  if(p.getRotation().angle%360!==0)throw Error("Exportez le PDF sans rotation de page.");
  const b=p.getCropBox();
  if(![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width<100||b.height<100||b.width>3000||b.height>3000)throw Error("Format de page non pris en charge.");
 }
 const metrics=await inspect(source);
 if(metrics.length!==pages.length)throw Error("Analyse des pages incomplète.");
 for(let i=0;i<pages.length;i++){
  const b=pages[i].getCropBox(),m=metrics[i],a=m.bounds;
  if(Math.abs(b.width-m.width)>.5||Math.abs(b.height-m.height)>.5||
   ![a.left,a.right,a.bottom,a.top].every(Number.isFinite)||a.left<0||a.bottom<0||a.right>b.width+.5||a.top>b.height+.5||a.right<=a.left||a.top<=a.bottom)
   throw Error("Analyse des marges non conforme au PDF.");
 }
 const out=await PDFDocument.create();
 out.setTitle(reg.reference+" — GL Zepoul Peyi");out.setAuthor("GL Zepoul Peyi");out.setSubject("Original authentifié — ZEPOUL VERIFY");
 const font=await out.embedFont(StandardFonts.Helvetica),bold=await out.embedFont(StandardFonts.HelveticaBold),mono=await out.embedFont(StandardFonts.Courier);
 const navy=rgb(16/255,40/255,73/255),gold=rgb(200/255,161/255,47/255),slate=rgb(82/255,98/255,122/255);
 const logo=mode==="graham"?await out.embedJpg(Uint8Array.from(atob(logoB64),c=>c.charCodeAt(0))):null;
 const write=(page,t,x,y,size=9,face=font,color=navy)=>page.drawText(t,{x,y,size,font:face,color});
 const right=(page,t,x,y,size=9,face=font,color=navy)=>write(page,t,x-face.widthOfTextAtSize(t,size),y,size,face,color);
 const line=(p,x1,x2,y,color=navy,thickness=.6)=>p.drawLine({start:{x:x1,y},end:{x:x2,y},color,thickness});
 const qr=qrcode(0,"M");qr.addData(reg.url);qr.make();
 function authentication(p,w,y,margin){
  const size=72,x=w-margin-size,n=qr.getModuleCount(),step=size/(n+8),top=y+size;
  line(p,margin,w-margin,y+79,gold,.8);
  p.drawRectangle({x,y,width:size,height:size,color:rgb(1,1,1)});
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(qr.isDark(r,c))p.drawRectangle({x:x+(c+4)*step,y:top-(r+5)*step,width:step,height:step,color:rgb(0,0,0)});
  const avail=x-margin-12,fit=(t,s,f=font)=>Math.min(s,avail/f.widthOfTextAtSize(t,s)*s);
  const title="ZEPOUL VERIFY — Vérification du document";
  write(p,title,margin,y+59,fit(title,8.5,bold),bold);
  write(p,reg.reference,margin,y+46,fit(reg.reference,8,bold),bold);
  const url="www.zepoulayiti.com/verification/";
  write(p,url,margin,y+34,fit(url,7.5),font,slate);
  const first=reg.token.slice(0,32),second=reg.token.slice(32);
  write(p,first,margin,y+23,fit(first,7,mono),mono,slate);
  write(p,second,margin,y+14,fit(second,7,mono),mono,slate);
  const validity=reg.validityDays===30?"Validité : 30 jours.":reg.validityDays===15?"Validité : 15 jours.":"Validité : voir le registre.";
  write(p,validity,margin,y+3,7,font,slate);
 }
 function letterhead(p){
  p.drawImage(logo,{x:77,y:695,width:49,height:49});
  write(p,"GL ZEPOUL PEYI",139,732,13,bold);
  write(p,"ZEPOUL AYITI",139,716,9,bold);
  write(p,"Production et commercialisation d’œufs",139,701,8,font,slate);
  right(p,"Port-de-Paix, Nord-Ouest, Haïti",542,732,8,font,slate);
  right(p,"commercial@zepoulayiti.com",542,718,8,font,slate);
  right(p,"www.zepoulayiti.com",542,704,8,font,slate);
  line(p,70,542,684,navy,.7);line(p,70,123,684,gold,1.7);
  const footer="GL Zepoul Peyi  |  Port-de-Paix, Haïti";
  write(p,footer,(612-font.widthOfTextAtSize(footer,8))/2,17,8,font,slate);
 }
 for(let i=0;i<pages.length;i++){
  const src=pages[i],box=src.getCropBox(),m=metrics[i],a=m.bounds,last=i===pages.length-1;
  if(mode==="graham"){
   const p=out.addPage([612,792]);letterhead(p);
   const width=a.right-a.left,height=a.top-a.bottom,top=657,bottom=last?123:40;
   const scale=Math.min(1,472/width,(top-bottom)/height);
   if(scale<.85)throw Error("Le contenu est trop dense pour le papier Graham sans réduction excessive. Choisissez « conserver l’original » ou réorganisez le PDF source.");
   const embedded=await out.embedPage(src,{left:box.x+a.left,bottom:box.y+a.bottom,right:box.x+a.right,top:box.y+a.top});
   const dw=width*scale,dh=height*scale;
   // Maintain the original horizontal placement as far as the letterhead permits.
   const x=Math.max(70,Math.min(542-dw,306+(a.left-box.width/2)*scale));
   p.drawPage(embedded,{x,y:top-dh,width:dw,height:dh});
   if(last)authentication(p,612,32,70);
  }else{
   const w=box.width,h=box.height,p=out.addPage([w,h]);
   const embedded=await out.embedPage(src,{left:box.x,bottom:box.y,right:box.x+w,top:box.y+h});
   p.drawPage(embedded,{x:0,y:0,width:w,height:h});
   if(last){
    if(Number.isFinite(m.blankFooter)&&m.blankFooter>=12&&m.blankFooter+84<=Math.min(190,h)){
     authentication(p,w,m.blankFooter,Math.min(70,Math.max(24,w*.09)));
    }else{
     const ap=out.addPage([612,792]);
     write(ap,"Annexe de vérification",70,716,13,bold);
     write(ap,"Document original conservé sans réduction ni recouvrement.",70,687,10,font,slate);
     write(ap,"Nombre de pages du document : "+pages.length,70,670,10,font,slate);
     authentication(ap,612,550,70);
    }
   }
  }
 }
 const bytes=await out.save({useObjectStreams:true});
 if(bytes.byteLength>1000000)throw Error("Le PDF authentifié dépasse 1 Mo. Compressez le PDF source et réessayez.");
 return bytes;
}
