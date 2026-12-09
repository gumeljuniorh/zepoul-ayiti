import qrcode from "./qrcode.mjs";
import {logoB64} from "./graham-logo.mjs";
import {inspectPdfContent} from "./pdf-content-bounds.mjs?v=20261209-docs4";

// Preserve vector artwork and normalize small body text to Graham letterhead proportions. Only verified blank margins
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
 // Use a common proportional scale for the whole document. Fit visible content,
 // not the source paper rectangle. Small body type can grow toward 12 pt,
 // but never stretch text independently or cover the signature/QR zone.
 const bodySizes=metrics.map(m=>m.bodySize).filter(v=>Number.isFinite(v)&&v>0).sort((a,b)=>a-b);
 const bodySize=bodySizes.length?bodySizes[Math.floor(bodySizes.length/2)]:null;
 const preferredScale=bodySize===null?1.25:Math.max(1,Math.min(2,12/bodySize));
 const grahamScale=Math.min(preferredScale,...metrics.map((m,i)=>{
   const a=m.bounds,room=657-(i===metrics.length-1?193:60);
   return Math.min(472/(a.right-a.left),room/(a.top-a.bottom));
 }));
 if(mode==="graham"&&grahamScale<.85)throw Error("Le contenu est trop dense pour le papier Graham sans réduction excessive. Choisissez « conserver l’original » ou réorganisez le PDF source.");
 const out=await PDFDocument.create();
 out.setTitle(reg.reference+" — GL Zepoul Peyi");out.setAuthor("GL Zepoul Peyi");out.setSubject("Original authentifié — ZEPOUL VERIFY");
 const font=await out.embedFont(StandardFonts.Helvetica),bold=await out.embedFont(StandardFonts.HelveticaBold),mono=await out.embedFont(StandardFonts.Courier);
 const navy=rgb(16/255,40/255,73/255),gold=rgb(200/255,161/255,47/255),slate=rgb(82/255,98/255,122/255);
 const logo=mode==="graham"?await out.embedJpg(Uint8Array.from(atob(logoB64),c=>c.charCodeAt(0))):null;
 const write=(page,t,x,y,size=9,face=font,color=navy)=>page.drawText(t,{x,y,size,font:face,color});
 const right=(page,t,x,y,size=9,face=font,color=navy)=>write(page,t,x-face.widthOfTextAtSize(t,size),y,size,face,color);
 const line=(p,x1,x2,y,color=navy,thickness=.6)=>p.drawLine({start:{x:x1,y},end:{x:x2,y},color,thickness});
 const qr=qrcode(0,"M");qr.addData(reg.url);qr.make();
 // Authentication is part of the document body, separate from the Graham footer.
 // Match the commercial quotation geometry: x=257, QR x=451, y=77 on US Letter.
 // The left side is deliberately unprinted for a handwritten signature or stamp.
 function authentication(p,w,y,margin){
  const size=91,x=w-margin-size,n=qr.getModuleCount(),step=size/(n+8),top=y+size;
  const tx=x-194,avail=x-tx-8;
  if(tx-margin<150)throw Error("Page trop étroite pour réserver un espace de signature.");
  p.drawRectangle({x,y,width:size,height:size,color:rgb(1,1,1)});
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(qr.isDark(r,c))p.drawRectangle({x:x+(c+4)*step,y:top-(r+5)*step,width:step,height:step,color:rgb(0,0,0)});
  const fit=(t,s,f=font)=>Math.min(s,avail/f.widthOfTextAtSize(t,s)*s);
  const title="AUTHENTIFICATION DU DOCUMENT";
  write(p,title,tx,y+82,fit(title,8,bold),bold);
  write(p,"Code de vérification :",tx,y+66,8,font,slate);
  const first=reg.token.slice(0,32),second=reg.token.slice(32);
  write(p,first,tx,y+53,fit(first,7.5),font,rgb(0,0,0));
  write(p,second,tx,y+41,fit(second,7.5),font,rgb(0,0,0));
  const url="www.zepoulayiti.com/verification/";
  write(p,url,tx,y+24,fit(url,8),font,navy);
  write(p,"Scannez le QR code ou saisissez le code.",tx,y+11,7.5,font,slate);
  write(p,reg.reference,tx,y+94,fit(reg.reference,7.5),font,slate);
  if([1,3,6,9,18].includes(reg.validityMonths))write(p,"Vérification : "+reg.validityMonths+" mois",tx,y,7,font,slate);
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
  line(p,70,542,45,rgb(.85,.87,.89),.65);line(p,70,112.5,45,gold,2);
  const name="GL Zepoul Peyi",location="  |  Port-de-Paix, Haïti";
  const nameWidth=bold.widthOfTextAtSize(name,9),footerX=(612-nameWidth-font.widthOfTextAtSize(location,9))/2;
  write(p,name,footerX,28.3,9,bold,slate);write(p,location,footerX+nameWidth,28.3,9,font,slate);
 }
 for(let i=0;i<pages.length;i++){
  const src=pages[i],box=src.getCropBox(),m=metrics[i],a=m.bounds,last=i===pages.length-1;
  if(mode==="graham"){
   const p=out.addPage([612,792]);letterhead(p);
   const width=a.right-a.left,height=a.top-a.bottom,top=657,bottom=last?193:60;
   const scale=grahamScale;
   const embedded=await out.embedPage(src,{left:box.x+a.left,bottom:box.y+a.bottom,right:box.x+a.right,top:box.y+a.top});
   const dw=width*scale,dh=height*scale;
   // Maintain the original horizontal placement as far as the letterhead permits.
   const x=Math.max(70,Math.min(542-dw,306+(a.left-box.width/2)*scale));
   p.drawPage(embedded,{x,y:top-dh,width:dw,height:dh});
   if(last)authentication(p,612,77,70);
  }else{
   const w=box.width,h=box.height,p=out.addPage([w,h]);
   const embedded=await out.embedPage(src,{left:box.x,bottom:box.y,right:box.x+w,top:box.y+h});
   p.drawPage(embedded,{x:0,y:0,width:w,height:h});
   if(last){
    if(w>=576&&Number.isFinite(m.blankFooter)&&m.blankFooter>=77&&m.blankFooter+110<=Math.min(250,h)){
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
