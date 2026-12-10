// Trusted, authorized assets only. Apply before hashing and registry publication.
export async function applyOfficialAssets(source,{letterhead,signature,stamp,approved=false}={},lib=globalThis.PDFLib){
 if(!lib||!letterhead)throw Error("official letterhead required");
 if((signature||stamp)&&approved!==true)throw Error("explicit approval required");
 const pdf=await lib.PDFDocument.load(source);
 if(pdf.getPageCount()!==1)throw Error("single page required");
 const template=await lib.PDFDocument.load(letterhead);
 if(template.getPageCount()!==1)throw Error("single page letterhead required");
 const output=await lib.PDFDocument.create();
 const [background]=await output.copyPages(template,[0]);
 output.addPage(background);
 const {width,height}=background.getSize();
 const [content]=await output.embedPages([pdf.getPage(0)]);
 // Caller must supply a verified content-only PDF and confirm no overlap with template.
 const scale=Math.min((width-80)/content.width,(height-220)/content.height);
 if(scale<=0)throw Error("invalid template");
 background.drawPage(content,{x:(width-content.width*scale)/2,y:110,width:content.width*scale,height:content.height*scale});
 for(const [asset,x] of [[signature,48],[stamp,width-148]]){
  if(!asset)continue;
  const img=await output.embedPng(asset),s=Math.min(100/img.width,65/img.height);
  background.drawImage(img,{x,y:55,width:img.width*s,height:img.height*s});
 }
 return output.save();
}
