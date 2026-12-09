import qrcode from "./qrcode.mjs";
import {logoB64} from "./graham-logo.mjs";

// Local-only composition. Original page artwork is embedded as vector content,
// with a reserved authentication strip, never placed on top of the original text.
export async function composeAuthenticatedPdf(source,reg,mode,lib=globalThis.PDFLib){
 if(!lib)throw Error("Le moteur PDF n’est pas disponible.");
 const {PDFDocument,StandardFonts,rgb}=lib;
 if(!["graham","original"].includes(mode))throw Error("Présentation non reconnue.");
 if(!reg||!/^[A-Z0-9-]{3,80}$/.test(reg.reference)||!/^[a-f0-9]{64}$/.test(reg.token)||reg.url!=="https://www.zepoulayiti.com/verification/#"+reg.token)throw Error("Référence de vérification invalide.");
 let original;
 try{original=await PDFDocument.load(source,{updateMetadata:false});}catch{throw Error("PDF illisible, protégé ou non pris en charge.");}
 const pages=original.getPages();
 if(!pages.length||pages.length>25)throw Error("Le PDF doit contenir entre 1 et 25 pages.");
 // Dynamic forms, signed PDFs, and rotated pages require special handling.
 if(original.getForm().getFields().length)throw Error("Exportez d’abord un PDF aplati, sans formulaire ni signature numérique.");
 for(const p of pages){
  if(p.getRotation().angle%360!==0)throw Error("Exportez le PDF sans rotation de page.");
  const b=p.getCropBox();
  if(![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width<100||b.height<100||b.width>3000||b.height>3000)throw Error("Format de page non pris en charge.");
 }
 const out=await PDFDocument.create();
 out.setTitle(reg.reference+" — GL Zepoul Peyi");out.setAuthor("GL Zepoul Peyi");out.setSubject("Original authentifié — ZEPOUL VERIFY");
 const font=await out.embedFont(StandardFonts.Helvetica),bold=await out.embedFont(StandardFonts.HelveticaBold);
 const navy=rgb(16/255,40/255,73/255),gold=rgb(200/255,161/255,47/255),slate=rgb(82/255,98/255,122/255),gray=rgb(.87,.89,.91);
 const logo=mode==="graham"?await out.embedJpg(Uint8Array.from(atob(logoB64),c=>c.charCodeAt(0))):null;
 const write=(page,t,x,y,size=9,face=font,color=navy)=>page.drawText(t,{x,y,size,font:face,color});
 const right=(page,t,x,y,size=9,face=font,color=navy)=>write(page,t,x-face.widthOfTextAtSize(t,size),y,size,face,color);
 const line=(p,x1,x2,y,color=gray,thickness=.6)=>p.drawLine({start:{x:x1,y},end:{x:x2,y},color,thickness});
 const qr=qrcode(0,"M");qr.addData(reg.url);qr.make();
 function authentication(p,w,y){
  const margin=mode==="graham"?50:Math.max(24,Math.min(45,w*.07));
  const available=w-2*margin;
  const size=Math.min(100,available*.32),x=w-margin-size;
  const n=qr.getModuleCount(),step=size/(n+8),top=y+size;
  line(p,margin,w-margin,y+size+14,gold,1);
  p.drawRectangle({x,y,width:size,height:size,color:rgb(1,1,1)});
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(qr.isDark(r,c))p.drawRectangle({x:x+(c+4)*step,y:top-(r+5)*step,width:step,height:step,color:rgb(0,0,0)});
  const textWidth=x-margin-12;
  const fit=(t,s,f=font)=>Math.min(s,textWidth/f.widthOfTextAtSize(t,s)*s);
  write(p,"ZEPOUL VERIFY — Authentification",margin,y+size-8,fit("ZEPOUL VERIFY — Authentification",10,bold),bold);
  write(p,reg.reference,margin,y+size-24,fit(reg.reference,9,bold),bold);
  const url="www.zepoulayiti.com/verification/";
  write(p,url,margin,y+size-38,fit(url,8),font,slate);
  write(p,"Code de vérification :",margin,y+size-51,8,font,slate);
  for(const [i,t] of [reg.token.slice(0,32),reg.token.slice(32)].entries())write(p,t,margin,y+size-63-i*10,fit(t,7.5),font);
  const validity=reg.validityDays===30?"Validité : 30 jours après enregistrement.":reg.validityDays===15?"Validité : 15 jours après enregistrement.":"Validité : voir le registre.";
  write(p,validity,margin,y+5,fit(validity,7.5),font,slate);
 }
 for(let i=0;i<pages.length;i++){
  const src=pages[i],box=src.getCropBox(),last=i===pages.length-1;
  const w=mode==="graham"?612:Math.max(420,box.width),h=mode==="graham"?792:Math.max(500,box.height);
  const p=out.addPage([w,h]);
  const margin=mode==="graham"?50:0;
  const top=mode==="graham"?h-122:h;
  const bottom=last?(mode==="graham"?169:132):(mode==="graham"?60:0);
  if(mode==="graham"){
   p.drawImage(logo,{x:57,y:h-101,width:55,height:55});
   write(p,"GL ZEPOUL PEYI",125,h-64,14,bold);
   write(p,"ZEPOUL AYITI",125,h-80,9,bold);
   write(p,"Production et commercialisation d’œufs",125,h-94,8,font,slate);
   right(p,"Port-de-Paix, Nord-Ouest, Haïti",w-50,h-64,8,font,slate);
   right(p,"commercial@zepoulayiti.com",w-50,h-79,8,font,slate);
   right(p,"www.zepoulayiti.com",w-50,h-94,8,font,slate);
   line(p,50,w-50,h-112,navy,.7);line(p,50,103,h-112,gold,2);
   line(p,50,w-50,45);line(p,50,93,45,gold,2);
   const footer="GL Zepoul Peyi  |  Port-de-Paix, Haïti";
   write(p,footer,(w-font.widthOfTextAtSize(footer,9))/2,28,9,font,slate);
  }
  const embedded=await out.embedPage(src,{left:box.x,bottom:box.y,right:box.x+box.width,top:box.y+box.height});
  const scale=Math.min(1,(w-2*margin)/box.width,(top-bottom)/box.height);
  const dw=box.width*scale,dh=box.height*scale;
  p.drawPage(embedded,{x:(w-dw)/2,y:top-dh,width:dw,height:dh});
  if(last)authentication(p,w,mode==="graham"?57:13);
 }
 const bytes=await out.save({useObjectStreams:true});
 if(bytes.byteLength>1000000)throw Error("Le PDF authentifié dépasse 1 Mo. Compressez le PDF source et réessayez.");
 return bytes;
}
