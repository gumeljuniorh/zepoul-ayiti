import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch();
try {
 for(const width of [390,1440]){
 const ctx=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
 const quote={rowNumber:2,reference:"ZP-2026-12-0001",quoteId:"fixture-technical-id",institution:"Client fictif",volume:30,status:"Nouvelle",frequency:"Demande ponctuelle",submittedAt:"2026-12-09T12:00:00Z",email:"fixture@example.invalid",phone:"12345678",zone:"Port-de-Paix"};
 const store={clients:[],estimates:[],orders:[]};const writes=[];
 await ctx.route("**/*",async r=>{
  const u=new URL(r.request().url()),method=r.request().method();
  if(u.hostname!=="127.0.0.1")return r.abort();
  if(!u.pathname.startsWith("/api/"))return r.continue();
  const p=u.pathname;
  if(p==="/api/health")return r.fulfill({json:{success:true,storage:"operational"}});
  if(p==="/api/admin/quotes")return r.fulfill({json:{success:true,quotes:[quote]}});
  if(p==="/api/admin/stock")return r.fulfill({json:{success:true,stock:{cartons:null,published:false,status:"Sur demande",message:"",updatedAt:""}}});
  if(p==="/api/admin/commercial/documents"&&method==="GET")return r.fulfill({json:{success:true,assetsReady:true}});
  if(p==="/api/admin/commercial/documents/issue"&&method==="POST"){assert.deepEqual(r.request().postDataJSON(),{estimateId:1,confirmed:true});return r.fulfill({status:200,contentType:"application/pdf",body:"%PDF-1.4\n% fictional download fixture"});}
  if(p==="/api/admin/commercial"&&method==="GET")return r.fulfill({json:{success:true,...store}});
  if(method==="POST"&&p.startsWith("/api/admin/commercial/")){
   const body=r.request().postDataJSON();writes.push({p,body});
   if(p.endsWith("/clients"))store.clients.push({id:1,source_quote_row:2,name:quote.institution,email:quote.email,phone:quote.phone,zone:quote.zone});
   else if(p.endsWith("/estimates"))store.estimates.push({id:1,quote_row:2,client_id:1,reference:"DEV-2026-12-0001",client_name:quote.institution,client_email:quote.email,client_phone:quote.phone,client_zone:quote.zone,quantity:body.quantity,unit_cents:body.unitCents,tax_cents:body.taxCents,subtotal_cents:body.quantity*body.unitCents,total_cents:body.quantity*body.unitCents+body.taxCents,valid_until:body.validUntil,terms:body.terms,created_at:"2026-12-09T12:00:00Z"});
   else if(p.endsWith("/orders"))store.orders.push({id:1,estimate_id:1,reference:"CMD-2026-12-0001",client_name:quote.institution,quantity:30,total_cents:1800000});
   return r.fulfill({json:{success:true}});
  }
  return r.abort();
 });
 const page=await ctx.newPage();
 await page.goto("http://127.0.0.1:8765/admin.html");
 await page.locator("[data-crm-content]").waitFor({state:"visible"});
 await page.locator("[data-quotes-body] tr").waitFor();
 assert.equal(await page.locator("[data-quotes-body]").innerText().then(s=>s.includes("cartons / semaine")),false);
 await page.locator("[data-crm-client-form] select").selectOption("2");
 await page.locator("[data-crm-client-form] button[type=submit]").click();
 await page.locator("[data-crm-clients]").getByText("Client fictif",{exact:true}).waitFor();
 await page.locator('[data-crm-tab="estimates"]').click();
 const f=page.locator("[data-crm-estimate-form]");
 await f.locator('[name=quoteRow]').selectOption("2");
 assert.equal(await f.locator('[name=quantity]').inputValue(),"30");
 await f.locator('[name=clientId]').selectOption("1");
 await f.locator('[name=unit]').fill("600");
 await f.locator('[name=tax]').fill("0");
 await f.locator('[name=validUntil]').fill("2099-12-31");
 await f.locator('[name=terms]').fill("Conditions fictives");
 await f.locator('button[type=submit]').click();
 await page.locator("[data-crm-estimates]").getByText("DEV-2026-12-0001").waitFor();
 await page.getByRole("button",{name:"Aperçu / PDF"}).click();
 await page.locator("[data-official-issue]").waitFor({state:"visible"});
 page.once("dialog",d=>d.dismiss());
 await page.locator("[data-official-issue]").click();
 page.once("dialog",d=>d.accept());
 const downloadPromise=page.waitForEvent("download");
 await page.locator("[data-official-issue]").click();
 const download=await downloadPromise;assert.equal(download.suggestedFilename(),"DEV-2026-12-0001.pdf");
 assert.match(await page.locator("[data-print-total]").innerText(),/18[^0-9]*000/);
 assert.match(await page.locator("[data-email-subject]").inputValue(),/DEV-2026-12-0001/);
 assert.match(await page.locator("[data-email-body]").inputValue(),/commercial@zepoulayiti.com/);
 assert(await page.getByText("Projet à valider · Sans cachet").isVisible());
 await page.emulateMedia({media:"print"});
 assert.equal(await page.locator("main").isVisible(),false);
 assert.equal(await page.locator(".crm-email-draft").isVisible(),false);
 const pdf=await page.pdf({format:"A4"});assert(pdf.length>1000);
 await page.emulateMedia({media:"screen"});
 await page.locator("[data-crm-close-print]").click();
 await page.locator('[data-crm-tab="orders"]').click();
 const o=page.locator("[data-crm-order-form]");
 await o.locator('[name=estimateId]').selectOption("1");
 await o.locator('[name=approvalNote]').fill("Accord écrit fictif");
 await o.locator('[name=confirmed]').check();
 await o.locator('button[type=submit]').click();
 await page.locator("[data-crm-orders]").getByText("CMD-2026-12-0001").waitFor();
 assert.equal(writes.length,3);
 assert.equal(writes[1].body.unitCents,60000);assert.equal(writes[2].body.confirmed,true);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 console.log("PASS browser lifecycle "+width+"px — client, devis, PDF, commande");
 await ctx.close();
 }
}finally{await browser.close();}
