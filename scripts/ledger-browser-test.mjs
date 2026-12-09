import {chromium} from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch();
try{
 for(const width of [390,1440]){
  const ctx=await browser.newContext({viewport:{width,height:900}});
  const page=await ctx.newPage(),day=new Date().toISOString().slice(0,10);
  const order={id:1,reference:"CMD-2026-12-0001",client_name:"Client fictif",quantity:30,total_cents:1800000};
  const crm={success:true,clients:[],orders:[order],estimates:[{id:1,reference:"DEV-2026-12-0001"}]};
  const store={success:true,month:day.slice(0,7),totals:{invoiced_cents:0,receipts_cents:0,expenses_cents:0},invoices:[],payments:[],deliveries:[],expenses:[],stock:[],audit:[],issued:[{estimate_id:1}],revoked:[]};
  const writes=[];
  await ctx.route("**/*",async r=>{
   const u=new URL(r.request().url()),method=r.request().method();
   if(u.hostname!=="127.0.0.1")return r.abort();
   if(!u.pathname.startsWith("/api/"))return r.continue();
   const p=u.pathname;
   if(p==="/api/admin/quotes")return r.fulfill({json:{success:true,quotes:[]}});
   if(p==="/api/admin/stock")return r.fulfill({json:{success:true,stock:{cartons:30,published:false,status:"Sur demande",message:""}}});
   if(p==="/api/health")return r.fulfill({json:{success:true,storage:"operational"}});
   if(p==="/api/admin/commercial")return r.fulfill({json:crm});
   if(p==="/api/admin/commercial/documents")return r.fulfill({json:{success:true,assetsReady:true}});
   if(p==="/api/admin/commercial/ledger")return r.fulfill({json:store});
   if(method==="POST"&&p.startsWith("/api/admin/commercial/ledger/")){
    const data=r.request().postDataJSON(),kind=p.split("/").pop();writes.push({kind,data});
    if(kind==="invoices"){assert.deepEqual(data,{orderId:1,confirmed:true});store.invoices=[{id:1,order_id:1,reference:"FAC-2026-12-0001",total_cents:1800000,paid_cents:0,balance_cents:1800000}];store.totals.invoiced_cents=1800000;}
    if(kind==="payments"){assert.equal(data.amountCents,600000);assert.match(data.operationId,/^[a-f0-9-]{36}$/);store.payments.push({invoice_id:1,amount_cents:data.amountCents,occurred_on:day,method:data.method,evidence:data.evidence});store.invoices[0].paid_cents=600000;store.invoices[0].balance_cents=1200000;store.totals.receipts_cents=600000;}
    if(kind==="deliveries"){assert.equal(data.cartons,20);store.deliveries.push({order_id:1,cartons:data.cartons,occurred_on:day,evidence:data.evidence});}
    if(kind==="expenses"){assert.equal(data.amountCents,50000);store.expenses.push({amount_cents:data.amountCents,occurred_on:day,category:data.category,evidence:data.evidence});store.totals.expenses_cents=50000;}
    if(kind==="revoke"){assert.equal(data.confirmed,true);store.revoked=[{estimate_id:1}];store.issued=[];}
    return r.fulfill({json:{success:true}});
   }
   return r.abort();
  });
  await page.goto("http://127.0.0.1:8765/admin.html");
  await page.locator("[data-ledger-content]").waitFor({state:"visible"});
  const tab=n=>page.locator('[data-ledger-tab="'+n+'"]').click();
  const form=n=>page.locator('[data-ledger-form="'+n+'"]');
  let f=form("invoices");await f.locator("[name=orderId]").selectOption("1");await f.locator("[name=confirmed]").check();await f.locator("button[type=submit]").click();await page.locator('[data-ledger-rows=invoices]').getByText("FAC-2026-12-0001").waitFor();
  await tab("payments");f=form("payments");await f.locator("[name=invoiceId]").selectOption("1");await f.locator("[name=amount]").fill("6000");await f.locator("[name=occurredOn]").fill(day);await f.locator("[name=method]").selectOption("Virement");await f.locator("[name=evidence]").fill("Reçu fictif");await f.locator("button[type=submit]").click();await page.locator('[data-ledger-rows=payments]').getByText("Reçu fictif").waitFor();
  await tab("deliveries");f=form("deliveries");await f.locator("[name=orderId]").selectOption("1");await f.locator("[name=cartons]").fill("20");await f.locator("[name=occurredOn]").fill(day);await f.locator("[name=evidence]").fill("Livraison fictive");await f.locator("button[type=submit]").click();await page.locator('[data-ledger-rows=deliveries]').getByText("Livraison fictive").waitFor();
  await tab("expenses");f=form("expenses");await f.locator("[name=amount]").fill("500");await f.locator("[name=occurredOn]").fill(day);await f.locator("[name=category]").selectOption("Transport");await f.locator("[name=evidence]").fill("Dépense fictive");await f.locator("button[type=submit]").click();await page.locator('[data-ledger-rows=expenses]').getByText("Dépense fictive").waitFor();
  assert.match(await page.locator("[data-ledger-cash]").innerText(),/5[^0-9]*500/);
  await tab("revoke");f=form("revoke");await f.locator("[name=estimateId]").selectOption("1");await f.locator("[name=reason]").fill("Révocation fictive");await f.locator("[name=confirmed]").check();page.once("dialog",d=>d.dismiss());await f.locator("button[type=submit]").click();assert.equal(writes.length,4);page.once("dialog",d=>d.accept());await f.locator("button[type=submit]").click();await page.waitForFunction(()=>document.querySelector("[data-ledger-issued]").options.length===1);
  assert.equal(writes.length,5);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));console.log("PASS ledger browser "+width+"px — invoice, payment, delivery, expense, revocation");await ctx.close();
 }
}finally{await browser.close();}
