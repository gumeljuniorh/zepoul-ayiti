import test from "node:test";
import assert from "node:assert/strict";
const bytes=new TextEncoder().encode("%PDF-1.4\nsynthetic original\n%%EOF");
const checksum=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
test("opening an archived PDF never asserts that a presented PDF matches; compare separately",async()=>{
 const elements=new Map();
 const node=id=>{if(!elements.has(id))elements.set(id,{id,hidden:false,disabled:true,value:"",files:[],dataset:{},textContent:"",listeners:{},addEventListener(k,f){this.listeners[k]=f;},removeAttribute(k){delete this[k];},replaceChildren(){},append(){}});return elements.get(id);};
 globalThis.document={getElementById:node,createElement:()=>({})};
 globalThis.window={addEventListener(){}};
 globalThis.location={hash:"",search:""};
 let status="valid",pdfRequests=0;
 globalThis.fetch=async(url,options)=>{
  assert.equal(url,"/api/verification");const p=JSON.parse(options.body);
  if(p.kind==="pdf")pdfRequests++;
  return p.kind==="pdf"?new Response(bytes):Response.json({reference:"TEST-DOC-001",type:"quotation",status,issuedAt:"2026-12-09",expiresAt:"2027-01-08",sha256:checksum});
 };
 const {readFile}=await import("node:fs/promises");
 const source=await readFile(new URL("../verification/verify.js",import.meta.url),"utf8");
 // Export the exact implementation's lookup function to await its asynchronous completion.
 const mod=await import("data:text/javascript;base64,"+Buffer.from(source+"\nexport {lookup};").toString("base64"));
 await mod.lookup("a".repeat(64));
 assert.equal(node("status").textContent,"Code reconnu — original enregistré en cours de validité");
 assert.match(node("preview-status").textContent,/Téléchargez le PDF original enregistré et comparez-le/);
 assert.equal(node("integrity").textContent,"");assert.equal(node("check").disabled,false);
 assert.equal(node("download").hidden,false);
 assert.match(node("preview-note").textContent,/Téléchargez le PDF original/);
 node("check").files=[new File([bytes],"original.pdf")];
 await node("check").listeners.change();
 assert.match(node("integrity").textContent,/Correspondance SHA-256 : votre fichier est strictement identique/);
 node("check").files=[new File([bytes,"modified"],"other.pdf")];
 await node("check").listeners.change();
 assert.match(node("integrity").textContent,/Les empreintes SHA-256 diffèrent/);
 for(status of ["revoked","pending","superseded","expired"]){
  await mod.lookup("a".repeat(64));
  assert.equal(node("download").hidden,true);
  assert.equal(node("open").hidden,true);
  assert.equal(pdfRequests,1);
 }
 status="valid";
 await mod.lookup("a".repeat(64));
 globalThis.fetch=async()=>new Response(null,{status:410});
 await node("download").listeners.click({preventDefault(){},currentTarget:node("download")});
 assert.equal(node("download").hidden,true);
 assert.equal(node("preview-pages").hidden,true);
 await mod.lookup("invalid");
 assert.equal(node("check").disabled,true);assert.equal(node("integrity").textContent,"");
});
