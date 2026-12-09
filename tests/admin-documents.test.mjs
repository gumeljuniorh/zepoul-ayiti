import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
test("employment document admin reserves QR, refuses unconfirmed upload and verifies exact original PDF hash",async()=>{
 const elements=new Map();
 const node=id=>{if(!elements.has(id))elements.set(id,{id,hidden:false,disabled:false,checked:false,files:[],value:"",textContent:"",listeners:{},addEventListener(k,f){this.listeners[k]=f;},querySelectorAll(){return [];},reset(){}});return elements.get(id);};
 let modules=0;
 Object.assign(node("doc-qr"),{getContext(){return {fillRect(){modules++;},fillText(){}};},toBlob(cb){cb(new Blob(["synthetic QR fixture"],{type:"image/png"}));}});
 globalThis.document={getElementById:node};
 const calls=[],token="a".repeat(64),bytes=new TextEncoder().encode("%PDF-1.4\nsynthetic test\n%%EOF\n");
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
 let reference;
 globalThis.fetch=async(url,options)=>{
   assert.equal(url,"/api/admin/documents");assert.equal(options.credentials,"same-origin");
   const p=JSON.parse(options.body);calls.push(p.action);
   if(p.action==="reserve"){assert.equal(p.type,"employment");reference=p.reference;return Response.json({reference,token,url:"https://www.zepoulayiti.com/verification/#"+token,validityDays:30});}
   assert.equal(p.action,"publish");assert.equal(p.token,token);assert.equal(p.confirmFinal,true);assert.deepEqual(new Uint8Array(Buffer.from(p.pdfBase64,"base64")),bytes);
   return Response.json({reference,sha256:sha,expiresAt:"2027-01-08T00:00:00Z",status:"valid"});
 };
 const source=(await readFile(new URL("../admin-documents.mjs",import.meta.url),"utf8")).replace('"/verification/qrcode.mjs"',JSON.stringify(new URL("../verification/qrcode.mjs",import.meta.url).href));
 await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
 await node("doc-generate").listeners.click();
 assert.match(reference,/^ZP-ATT-[0-9]{8}-[A-F0-9]{12}$/);assert.ok(modules>100);
 assert.equal(node("doc-upload-step").hidden,false);assert.equal(node("doc-code-display").value,token);
 node("doc-pdf").files=[new File([bytes],"fixture.pdf",{type:"application/pdf"})];
 const e={preventDefault(){}};
 await node("doc-register-form").listeners.submit(e);assert.deepEqual(calls,["reserve"]);
 node("doc-confirm-qr").checked=true;node("doc-confirm-share").checked=true;
 await node("doc-register-form").listeners.submit(e);
 assert.deepEqual(calls,["reserve","publish"]);assert.equal(node("doc-result-hash").textContent,sha);assert.equal(node("doc-publish-result").hidden,false);assert.equal(node("doc-publish").disabled,true);
 await node("doc-register-form").listeners.submit(e);assert.equal(calls.length,2);
});