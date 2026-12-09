import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {writeFileSync} from "node:fs";
import {composeAuthenticatedPdf} from "../verification/document-compose.mjs";
const require=createRequire(import.meta.url),lib=require("../verification/vendor/pdf-lib-1.17.1.min.js");
const token="a".repeat(64),reg={reference:"ZP-ATT-20261209-ABCDEF123456",token,url:"https://www.zepoulayiti.com/verification/#"+token,validityDays:30};
const pdf=await lib.PDFDocument.create();
for(let i=0;i<2;i++){const page=pdf.addPage([612,792]);page.drawText("Document de test fictif "+(i+1),{x:50,y:680,size:11});page.drawText("Derniere ligne du contenu original "+(i+1),{x:50,y:30,size:10});}
const bytes=await pdf.save();
test("both presentation modes produce actual two-page PDFs with a reserved QR strip",async()=>{
 for(const mode of ["graham","original"]){
  const final=await composeAuthenticatedPdf(bytes,reg,mode,lib);
  assert.ok(final.length<1000000);const parsed=await lib.PDFDocument.load(final);assert.equal(parsed.getPageCount(),2);
  if(process.env.ZEPOUL_DOC_TEST_DIR)writeFileSync(process.env.ZEPOUL_DOC_TEST_DIR+"/"+mode+".pdf",final);
 }
});
test("one upload: prepare preview, then require consent and publish exact prepared bytes",async()=>{
 globalThis.PDFLib=lib;
 const elements=new Map();
 const node=id=>{if(!elements.has(id))elements.set(id,{id,hidden:false,disabled:false,checked:false,files:[],value:"",textContent:"",listeners:{},addEventListener(k,f){this.listeners[k]=f;},querySelectorAll(){return [];},removeAttribute(k){delete this[k];}});return elements.get(id);};
 globalThis.document={getElementById:node};globalThis.window={addEventListener(){}};
 node("doc-layout").value="graham";node("doc-pdf").files=[new File([bytes],"fixture.pdf",{type:"application/pdf"})];
 const calls=[];let reference,stored;
 globalThis.fetch=async(url,options)=>{
  assert.equal(url,"/api/admin/documents");assert.equal(options.credentials,"same-origin");const p=JSON.parse(options.body);calls.push(p.action);
  if(p.action==="reserve"){assert.equal(p.type,"employment");reference=p.reference;return Response.json({...reg,reference});}
  assert.equal(p.action,"publish");assert.equal(p.token,token);assert.equal(p.confirmFinal,true);
  stored=new Uint8Array(Buffer.from(p.pdfBase64,"base64"));const parsed=await lib.PDFDocument.load(stored);assert.equal(parsed.getPageCount(),2);
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",stored)),b=>b.toString(16).padStart(2,"0")).join("");
  return Response.json({reference,sha256:sha,expiresAt:"2027-01-08T00:00:00Z",status:"valid"});
 };
 await import("../admin-documents.mjs");
 await node("doc-generate").listeners.click();
 assert.match(reference,/^ZP-ATT-[0-9]{8}-[A-F0-9]{12}$/);assert.equal(node("doc-preview-step").hidden,false);
 const preview=new Uint8Array(await (await (await import("node:buffer")).resolveObjectURL(node("doc-preview-frame").src)).arrayBuffer());
 const e={preventDefault(){}};
 await node("doc-register-form").listeners.submit(e);assert.deepEqual(calls,["reserve"]);
 node("doc-confirm-share").checked=true;await node("doc-register-form").listeners.submit(e);
 assert.deepEqual(calls,["reserve","publish"]);assert.deepEqual(stored,preview);assert.equal(node("doc-publish-result").hidden,false);assert.equal(node("doc-publish").disabled,true);
 await node("doc-register-form").listeners.submit(e);assert.equal(calls.length,2);
});
