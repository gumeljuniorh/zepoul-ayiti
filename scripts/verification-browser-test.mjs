import {chromium} from "playwright";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const browser=await chromium.launch();
try{
 for(const width of [390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:900}});
  const page=await ctx.newPage(),token="a".repeat(32),pdf=Buffer.from("%PDF-1.4\noriginal fixture"),sha=createHash("sha256").update(pdf).digest("hex");
  let requests=[],revoked=false;
  await ctx.route("**/*",async route=>{
   const u=new URL(route.request().url());
   if(u.hostname!=="127.0.0.1")return route.abort();
   if(u.pathname!=="/api/verify-document")return route.continue();
   const p=route.request().postDataJSON();requests.push(p);assert.equal(route.request().method(),"POST");
   if(p.token!==token)return route.fulfill({json:{success:true,found:false}});
   return route.fulfill({json:{success:true,found:true,type:"Devis",reference:"DEV-2026-12-0001",issuedOn:"2026-12-09",validUntil:"2026-12-31",revoked,fileMatches:p.sha256===undefined?null:p.sha256===sha}});
  });
  await page.goto("http://127.0.0.1:8765/verification/#"+token);
  await page.getByText("Document enregistré",{exact:true}).waitFor();
  assert.equal(new URL(page.url()).hash,"");assert.deepEqual(requests[0],{token});
  await page.locator("#pdf").setInputFiles({name:"fixture.pdf",mimeType:"application/pdf",buffer:pdf});
  await page.getByRole("button",{name:"Vérifier le document"}).click();
  await page.getByText("PDF conforme au registre",{exact:true}).waitFor();
  assert.deepEqual(requests[1],{token,sha256:sha});
  await page.locator("#pdf").setInputFiles({name:"changed.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.4\nchanged")});
  await page.getByRole("button",{name:"Vérifier le document"}).click();
  await page.getByText("PDF non conforme",{exact:true}).waitFor();
  revoked=true;await page.getByRole("button",{name:"Vérifier le document"}).click();await page.getByText("Document révoqué",{exact:true}).waitFor();
  await page.locator("#code").fill("b".repeat(32));await page.getByRole("button",{name:"Vérifier le document"}).click();
  await page.getByText("Code non reconnu",{exact:true}).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log("PASS verification browser "+width+"px — QR fragment, exact file, modified file, unknown code");
  await ctx.close();
 }
}finally{await browser.close();}
