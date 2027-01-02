import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
const require=createRequire(process.env.ZEPOUL_BROWSER_TEST_DEPS||'/tmp/zepoul-browser-test/package.json');
const {chromium}=require('playwright-core');

test('cash receipt shows three distinct operators without clipping at 375 and 1330 px',async()=>{
 const browser=await chromium.launch({executablePath:process.env.ZEPOUL_CHROME,args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  const id='order-cash:test',day='2027-01-02',reference='REC-020127-001',total=12500000;
  const chain=[['order.created','Vente A','CMD-020127-001'],['order.receipt','Caisse B',reference],['handover.created','Dépôt C','BR-020127-001']]
   .map(([action,actor,reference],i)=>({action,actor,reference,snapshot:1,recorded_at:'2027-01-02 12:20:4'+i,...(i===1?{amount_centimes:total}:i===2?{eggs:7500}:{})}));
  const entry={success:true,head:{id,day,source_ref:id,status:'posted',entry_reference:'ECR-0000011',business_reference:reference},
   origin:{eggs:7500,cash_account:'101',unit_price_centimes:50000,pricing_unit:'caisse'},operation:chain[1],chain,reversals:[],
   lines:[{account_code:'220',name:'Avances clients',debit:0,credit:total},{account_code:'101',name:'Caisse',debit:total,credit:0}]};
  const book={success:true,from:day,to:day,currency:'HTG',financial:{revenue:0,charges:0,cogs:0},previous:{revenue:0,charges:0,cogs:0},accounts:[],account:'all',controls:{},expenses:[],trends:[],cashTrends:[],customers:[],suppliers:[],
   rows:[{sequence:1,id,day,source_ref:id,reference,account:'Caisse',delta:total,balance:total,cash_debit:total,cash_credit:0}],
   totals:{opening:0,closing:total,entries:total,exits:0,transfer_net:0,matched:1}};
  await page.route('**/*',r=>{
   const u=new URL(r.request().url()),p=u.pathname;
   if(p==='/erp')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/erp-shell.css"><link rel="stylesheet" href="/erp-mobile.css"><main id="erp"></main>'});
   if(p==='/api/admin/finance')return r.fulfill({json:u.searchParams.has('detail')?entry:book});
   const path=new URL((p.startsWith('/verification/')?'..':'../cloudflare-staging')+p,import.meta.url);
   if(!existsSync(path))return r.abort();
   return r.fulfill({contentType:p.endsWith('.css')?'text/css':'text/javascript',body:readFileSync(path)});
  });
  await page.goto('https://erp-staging.zepoulayiti.com/erp');
  await page.evaluate(async()=>{const {renderAccounting}=await import('/accounting-workspace.mjs');await renderAccounting(document.querySelector('main'),{initialTab:'book',permissions:new Set()})});
  await page.getByRole('button',{name:reference,exact:true}).first().click({timeout:5000});
  const dlg=page.locator('dialog');
  await dlg.getByText('Équilibrée',{exact:true}).waitFor({timeout:5000});
  for(const width of [375,1330]){
   await page.setViewportSize({width,height:900});
   const text=await dlg.innerText();
   assert.match(text,/Vente A[\s\S]+Caisse B[\s\S]+Dépôt C/);
   assert.match(text,/125\s000,00\sHTG/);
   assert.doesNotMatch(text,/order-cash:/);
   assert.ok(await dlg.locator('.erp-ac-events').evaluate(d=>d.clientWidth===d.scrollWidth));
   assert.ok(await dlg.evaluate(d=>d.clientWidth===d.scrollWidth));
  }
 }finally{await browser.close()}
});
