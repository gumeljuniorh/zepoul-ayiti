import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {writeFileSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {resolve,extname,sep} from "node:path";
const require=createRequire(import.meta.url);
const lib=require("../verification/vendor/pdf-lib-1.17.1.min.js");
const pwRequire=createRequire("/tmp/zepoul-browser-test/package.json");
const {chromium}=pwRequire("playwright-core");
const token="a".repeat(64),reg={reference:"ZP-ATT-20261209-ABCDEF123456",token,url:"https://www.zepoulayiti.com/verification/#"+token,validityDays:30};
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
const root=resolve(".");
const mime={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".bcmap":"application/octet-stream",".wasm":"application/wasm",".woff2":"font/woff2",".jpg":"image/jpeg",".png":"image/png",".pfb":"application/octet-stream",".ttf":"application/octet-stream"};
async function fixture(header=false,dense=false,small=false){
 const doc=await lib.PDFDocument.create(),font=await doc.embedFont(lib.StandardFonts.Helvetica),bold=await doc.embedFont(lib.StandardFonts.HelveticaBold);
 for(let i=0;i<2;i++){
  const p=doc.addPage([595.28,841.89]);
  if(header){p.drawText("ENTETE ORIGINAL",{x:72,y:793,size:11,font:bold});p.drawText("PIED DE PAGE ORIGINAL",{x:210,y:21,size:9,font});}
  p.drawText("ATTESTATION DE TRAVAIL - TEST",{x:147,y:690,size:small?10:16,font:bold});
  p.drawText("Premiere ligne du texte original "+(i+1),{x:72,y:646,size:small?7.5:11.5,font});
  p.drawText("Document de test fictif - aucun document reel.",{x:72,y:618,size:small?7.5:11.5,font});
  p.drawText("Derniere ligne du contenu original "+(i+1),{x:72,y:small?500:385,size:small?7.5:11.5,font});
  if(dense)for(let y=12;y<250;y+=12)p.drawText("Contenu dans le bas de la page",{x:72,y,size:10,font});
 }
 return doc.save();
}
test("real browser: one upload, natural font size, two presentation modes, safe annex and byte-identical publication",async()=>{
 const server=createServer(async(req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
   const f=resolve(root,"."+pathname);
   if(!f.startsWith(root+sep))throw Error("invalid path");
   res.setHeader("Content-Type",mime[extname(f)]||"application/octet-stream");
   if(pathname==="/verification/index.html"){const config=JSON.parse(await readFile(resolve(root,"vercel.json"),"utf8"));for(const h of config.headers[0].headers)res.setHeader(h.key,h.value);}
   res.end(await readFile(f));
  }catch{res.statusCode=404;res.end();}
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const browser=await chromium.launch({executablePath:process.env.ZEPOUL_CHROME,headless:true,args:["--no-sandbox"]});
 try{
  const page=await browser.newPage();const calls=[];let reference,stored;
  const errors=[];page.on("pageerror",e=>errors.push(String(e)));
  await page.route("**/api/**",async route=>{
   if(!route.request().url().endsWith("/api/admin/documents"))return route.fulfill({status:503,body:"{}"});
   const p=route.request().postDataJSON();calls.push(p.action);
   if(p.action==="reserve"){assert.equal(p.type,"salary");assert.equal(p.validityMonths,6);reference=p.reference;return route.fulfill({json:{...reg,reference,type:p.type,validityMonths:p.validityMonths}});}
   assert.equal(p.action,"publish");assert.equal(p.token,token);assert.equal(p.confirmFinal,true);
   stored=new Uint8Array(Buffer.from(p.pdfBase64,"base64"));
   return route.fulfill({json:{reference,sha256:await sha(stored),expiresAt:"2027-06-09T00:00:00Z",status:"valid",type:"salary",validityMonths:6}});
  });
  await page.goto("http://127.0.0.1:"+server.address().port+"/admin.html");
  assert.equal(await page.evaluate(()=>Boolean(window.PDFLib)),true);
  assert.equal(await page.locator("#demandes").isVisible(),true);
  assert.equal(await page.locator("#gestion-documentaire").isVisible(),false);
  await page.locator("#tab-stock").click();
  assert.equal(await page.locator("#stock").isVisible(),true);
  assert.equal(await page.locator("#demandes").isVisible(),false);
  await page.locator("#tab-stock").press("ArrowRight");
  assert.equal(await page.locator("#devis").isVisible(),true);
  await page.locator("#tab-gestion-documentaire").click();
  assert.equal(await page.locator("#gestion-documentaire").isVisible(),true);
  assert.equal(await page.locator(".admin-tab-panel:not([hidden])").count(),1);
  await page.reload();
  assert.equal(await page.locator("#tab-gestion-documentaire").getAttribute("aria-selected"),"true");
  assert.equal(await page.locator("#gestion-documentaire").isVisible(),true);
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.locator("#tab-stock").isVisible(),true);
  assert.equal(await page.locator("#tab-gestion-documentaire").isVisible(),true);
  await page.setViewportSize({width:1280,height:800});
  const source=await fixture(),original=await fixture(true),dense=await fixture(true,true),small=await fixture(false,false,true);
  // Exercise actual local PDF.js worker on both formats, using fixed synthetic references.
  const results=await page.evaluate(async({source,original,dense,small,reg})=>{
   const {composeAuthenticatedPdf}=await import("/verification/document-compose.mjs");
   const pdfjs=await import("/verification/vendor/pdfjs-4.10.38/pdf.mjs");
   pdfjs.GlobalWorkerOptions.workerSrc="/verification/vendor/pdfjs-4.10.38/pdf.worker.mjs";
   const result={};
   for(const [mode,src] of [["graham",source],["original",original],["dense",dense],["small",small]]){
    const {inspectPdfContent}=await import("/verification/pdf-content-bounds.mjs");
    const metrics=await inspectPdfContent(Uint8Array.from(src));
    let bytes;try{bytes=await composeAuthenticatedPdf(Uint8Array.from(src),reg,mode==="dense"?"original":mode==="small"?"graham":mode,window.PDFLib,async()=>metrics);}catch(e){throw Error(mode+" "+e.message+" metrics="+JSON.stringify(metrics));}
    const task=pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false});
    try{
     const doc=await task.promise,p=await doc.getPage(2),text=(await p.getTextContent()).items;
     const line=text.find(item=>item.str==="Premiere ligne du texte original 2");
     const authPage=await doc.getPage(doc.numPages),auth=(await authPage.getTextContent()).items;
     const block=auth.find(item=>item.str==="AUTHENTIFICATION DU DOCUMENT");
     const links=(await authPage.getAnnotations()).filter(a=>a.subtype==="Link");
     if(links.length!==2||links.some(a=>a.url!==reg.url))throw Error(mode+" missing exact verification hyperlinks");
     result[mode]={bytes:Array.from(bytes),pageCount:doc.numPages,size:Math.hypot(line.transform[0],line.transform[1]),blockX:block?.transform[4],blockY:block?.transform[5],text:text.map(i=>i.str).join(" ")};
    }finally{await task.destroy();}
   }
   const originalBytes=Uint8Array.from(original);
   const manual=await composeAuthenticatedPdf(originalBytes,reg,"original",window.PDFLib,undefined,{x:.65,y:.7});
   const checked=await pdfjs.getDocument({data:manual.slice(),isEvalSupported:false}).promise;
   try{
    if(checked.numPages!==2)throw Error("Manual position added a page");
    const items=(await (await checked.getPage(2)).getTextContent()).items;
    const block=items.find(i=>i.str==="AUTHENTIFICATION DU DOCUMENT");
    const links=(await (await checked.getPage(2)).getAnnotations()).filter(a=>a.subtype==="Link");
    if(links.length!==2||links.some(a=>a.url!==reg.url))throw Error("Manual position missing exact links");
    if(!block||Math.abs(block.transform[4]-(595.28*.65-142.5))>1)throw Error("Manual placement did not follow click");
   }finally{await checked.destroy();}
   let rejected=false;
   try{await composeAuthenticatedPdf(originalBytes,reg,"original",window.PDFLib,undefined,{x:.5,y:.19});}catch(e){rejected=/recouvre/.test(e.message);}
   if(!rejected)throw Error("Overlapping placement was not rejected");
   return result;
  },{source:Array.from(source),original:Array.from(original),dense:Array.from(dense),small:Array.from(small),reg});
  for(const mode of ["graham","original","dense","small"]){
   const result=results[mode];
   assert.equal(result.pageCount,2);
   assert.ok(Math.abs(result.size-((mode==="graham"||mode==="small")?12:11.5))<.15,mode+" body text "+result.size);
   assert.match(result.text,/Derniere ligne du contenu original 2/);
   assert.ok(result.blockX>=250,mode+" signature space "+result.blockX);
   if(mode==="graham"||mode==="small")assert.ok(Math.abs(result.blockY-159)<.2,"quotation-style authentication position");
   if(mode==="original"||mode==="dense")assert.match(result.text,/PIED DE PAGE ORIGINAL/);
   if(process.env.ZEPOUL_DOC_TEST_DIR)writeFileSync(process.env.ZEPOUL_DOC_TEST_DIR+"/"+mode+".pdf",Buffer.from(result.bytes));
  }
  assert.deepEqual(await page.locator("#doc-validity option").evaluateAll(options=>options.map(o=>o.value)),["1","3","6","9","18"]);
  assert.equal(await page.locator("#doc-type option").count(),25);
  await page.locator("#doc-layout").selectOption("original");
  await page.locator("#doc-pdf").setInputFiles({name:"original.pdf",mimeType:"application/pdf",buffer:Buffer.from(original)});
  await page.locator("#doc-placement").selectOption("manual");
  await page.locator("#doc-place-preview").click();
  await page.locator("#doc-placement-pages canvas").waitFor({state:"visible",timeout:30000});
  assert.equal(await page.locator("#doc-placement-pages canvas").count(),1);
  const sourceCanvas=page.locator("#doc-placement-pages canvas");
  const rect=await sourceCanvas.boundingBox();
  await sourceCanvas.click({position:{x:Math.round(rect.width*.65),y:Math.round(rect.height*.7)}});
  assert.ok(Math.abs(Number(await page.locator("#doc-position-x").inputValue())-65)<1);
  assert.ok(Math.abs(Number(await page.locator("#doc-position-y").inputValue())-70)<1);
  await page.locator("#doc-type").selectOption("salary");
  await page.locator("#doc-validity").selectOption("6");
  await page.locator("#doc-layout").selectOption("graham");
  await page.locator("#doc-pdf").setInputFiles({name:"fixture.pdf",mimeType:"application/pdf",buffer:Buffer.from(source)});
  await page.locator("#doc-generate").click();
  await page.locator("#doc-preview-step").waitFor({state:"visible",timeout:30000});
  assert.match(reference,/^ZP-DOC-[0-9]{8}-[A-F0-9]{12}$/);
  await page.locator("#doc-generate").waitFor({state:"visible"});
  await page.locator("#doc-preview-pages canvas").nth(1).waitFor({state:"visible",timeout:30000});
  assert.equal(await page.locator("#doc-preview-pages canvas").count(),2);
  assert.equal(await page.locator("#doc-preview-step iframe").count(),0);
  const visibleInk=await page.locator("#doc-preview-pages canvas").first().evaluate(canvas=>{const d=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;let ink=0;for(let i=0;i<d.length;i+=4)if(d[i]<100&&d[i+1]<100&&d[i+2]<100)ink++;return ink;});
  assert.ok(visibleInk>1000,"actual PDF canvas contains visible content");
  const preview=Uint8Array.from(await page.evaluate(async()=>Array.from(new Uint8Array(await (await fetch(document.getElementById("doc-preview-open").href)).arrayBuffer()))));
  await page.locator("#doc-publish").click();assert.deepEqual(calls,["reserve"]);
  await page.locator("#doc-confirm-share").check();await page.locator("#doc-publish").click();
  await page.locator("#doc-publish-result").waitFor({state:"visible"});
  assert.deepEqual(calls,["reserve","publish"]);assert.deepEqual(stored,preview);
  assert.equal(await page.locator("#doc-result-link").inputValue(),reg.url);
  assert.equal(await page.locator("#doc-open-verify").getAttribute("href"),reg.url);
  const storedDoc=await lib.PDFDocument.load(stored);
  const annots=storedDoc.getPages().at(-1).node.Annots();
  assert.equal(annots.size(),2);
  for(let i=0;i<annots.size();i++){
   const annot=storedDoc.context.lookup(annots.get(i));
   const action=annot.lookup(lib.PDFName.of("A"),lib.PDFDict);
   assert.equal(action.lookup(lib.PDFName.of("URI"),lib.PDFString).decodeText(),reg.url);
  }
  assert.equal(await page.locator("#doc-publish").isDisabled(),true);
  assert.deepEqual(errors,[]);
  // The protected verification tab accepts all registered document types,
  // keeps document creation independent, and allows a local comparison.
  await page.unroute("**/api/**");
  let registryType="salary",registryStatus="valid";
  await page.route("**/api/verification",async route=>{
   const p=route.request().postDataJSON();assert.equal(p.token,token);
   if(p.kind==="pdf")return route.fulfill({status:200,contentType:"application/pdf",body:Buffer.from(stored)});
   return route.fulfill({json:{reference,type:registryType,status:registryStatus,issuedAt:"2026-12-09",expiresAt:"2027-06-09",validityMonths:6,sha256:await sha(stored)}});
  });
  await page.route("**/api/admin/documents",async route=>{
   const p=route.request().postDataJSON();assert.equal(p.action,"revoke");assert.equal(p.token,token);
   registryStatus="revoked";return route.fulfill({json:{reference,status:"revoked"}});
  });
  await page.locator("#tab-devis").click();
  assert.match(page.url(),/#verification$/);
  await page.locator("#token").fill(token);
  await page.locator("#lookup button").click();
  await page.locator("#preview-pages canvas").nth(1).waitFor({state:"visible",timeout:30000});
  assert.match(await page.locator("#metadata").textContent(),/Attestation de salaire/);
  assert.match(await page.locator("#metadata").textContent(),/6 mois/);
  await page.locator("#check").setInputFiles({name:"received.pdf",mimeType:"application/pdf",buffer:Buffer.from(stored)});
  await page.locator("#integrity").filter({hasText:"strictement identique"}).waitFor();
  registryType="quotation";
  await page.locator("#lookup button").click();
  await page.locator("#metadata").filter({hasText:"Devis commercial"}).waitFor();
  await page.locator("#preview-pages canvas").nth(1).waitFor({state:"visible",timeout:30000});
  assert.equal(await page.locator("#verify-admin-revoke").isEnabled(),true);
  page.once("dialog",dialog=>dialog.accept());
  await page.locator("#verify-admin-revoke").click();
  await page.locator("#status").filter({hasText:"révoqué"}).waitFor();
  assert.equal(await page.locator("#verify-admin-revoke").isDisabled(),true);
  await page.unroute("**/api/verification");await page.unroute("**/api/admin/documents");
  // Check the recipient-facing viewer with the actual configured CSP.
  await page.route("**/api/verification",async route=>{
   const p=route.request().postDataJSON();assert.equal(p.token,token);
   if(p.kind==="pdf")return route.fulfill({status:200,contentType:"application/pdf",body:Buffer.from(stored)});
   return route.fulfill({json:{reference,type:"salary",status:"valid",issuedAt:"2026-12-09",expiresAt:"2027-06-09",validityMonths:6,sha256:await sha(stored)}});
  });
  await page.goto("http://127.0.0.1:"+server.address().port+"/verification/index.html#"+token);
  await page.locator("#preview-pages canvas").nth(1).waitFor({state:"visible",timeout:30000});
  assert.equal(await page.locator("#preview-pages canvas").count(),2);
  assert.equal(await page.locator("iframe").count(),0);
  assert.match(await page.locator("#preview-status").textContent(),/Téléchargez le PDF original enregistré et comparez-le/);
  assert.match(await page.locator("#status").textContent(),/Code reconnu/);
  assert.match(await page.locator("#metadata").textContent(),/Attestation de salaire/);
  assert.equal(await page.locator("#integrity").textContent(),"");
  const dlPromise=page.waitForEvent("download");
  await page.locator("#download").click();
  const dl=await dlPromise;
  assert.equal(dl.suggestedFilename(),reference+".pdf");
  assert.deepEqual(new Uint8Array(await readFile(await dl.path())),stored);
  await page.locator("#check").setInputFiles({name:"received.pdf",mimeType:"application/pdf",buffer:Buffer.from(stored)});
  await page.locator("#integrity").filter({hasText:"strictement identique"}).waitFor();
  await page.locator("#check").setInputFiles({name:"changed.pdf",mimeType:"application/pdf",buffer:Buffer.concat([Buffer.from(stored),Buffer.from("changed")])});
  await page.locator("#integrity").filter({hasText:"diffèrent"}).waitFor();
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
});
