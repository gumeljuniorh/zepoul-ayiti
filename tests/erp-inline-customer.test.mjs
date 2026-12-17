import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderOperational} from '../cloudflare-staging/operational-admin.mjs';
import {renderQuotes} from '../cloudflare-staging/quotes-admin.mjs';
const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
const {JSDOM}=require('jsdom');
const wait=async f=>{for(let i=0;i<100&&!f();i++)await new Promise(r=>setTimeout(r,10));assert.ok(f(),'expected UI state');};
for(const mode of ['quote','order'])test(mode+' inline client creation preserves quantities, uses authorized POST and selects new customer',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),originalDocument=globalThis.document,originalFetch=globalThis.fetch;
 globalThis.document=dom.window.document;const root=document.querySelector('main'),creates=[],sales=[],drafts=[];let rev=0,fail=true;
 globalThis.fetch=async(url,opts={})=>{
  const p=String(url),body=opts.body?JSON.parse(opts.body):null;
  if(p==='/api/admin/quote-draft'){if(!body)return Response.json({success:true,revision:rev,draft:null});drafts.push(body.draft);return Response.json({success:true,revision:++rev});}
  if(p.startsWith('/api/admin/customers')){if(opts.method==='POST'){creates.push(body);assert.equal(new Headers(opts.headers).get('x-erp-write'),'1');if(fail){fail=false;throw Error('simulated response loss');}return Response.json({success:true,id:body.id});}return Response.json({success:true,rows:[],nextOffset:null});}
  if(opts.method==='POST'){sales.push(body);return Response.json({success:false},{status:400});}
  if(p.startsWith('/api/admin/quotes'))return Response.json({success:true,defaultPriceCentimes:60500,rows:[],nextOffset:null});
  return Response.json({success:true,records:[],rows:[],nextOffset:null});
 };
 const getWriteHeaders=async()=>({'x-erp-write':'1'}),click=text=>{const b=[...root.querySelectorAll('button')].find(x=>x.textContent===text);assert.ok(b,text);b.click();},submit=f=>f.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 try{
  if(mode==='quote'){await renderQuotes(root,{canWrite:true,isDirector:true,getWriteHeaders});click('Nouveau devis');}else await renderOperational(root,'orders',{getWriteHeaders});
  const qty=root.querySelector('[name=caisses]'),select=root.querySelector('[name=customer_id]'),form=qty.closest('form');assert.ok(qty&&select);qty.value='7';qty.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  await wait(()=>!select.disabled);click('Ajouter un nouveau client');const name=root.querySelector('[name=inline_customer_name]'),phone=root.querySelector('[name=inline_customer_phone]'),clientForm=name.closest('form');assert.notEqual(form,clientForm);assert.equal(form.contains(clientForm),false);
  submit(form);assert.equal(sales.length,0);name.value='Nouveau client test';phone.value='555-0100';submit(clientForm);await wait(()=>creates.length===1&&!name.disabled);submit(clientForm);await wait(()=>select.value===creates[0].id);
  assert.equal(creates.length,2);assert.equal(creates[0].id,creates[1].id);assert.equal(creates[1].profile.phone,'555-0100');assert.equal(qty.value,'7');assert.equal(qty.closest('form'),form);assert.equal(root.querySelector('[name=inline_customer_name]'),null);assert.equal(select.disabled,false);
  submit(form);await wait(()=>sales.length>0);assert.equal(sales[0].customer_id,creates[0].id);assert.equal(mode==='quote'?sales[0].caisses:sales[0].eggs,mode==='quote'?7:210);if(drafts.length)assert.ok(drafts.some(d=>d?.customer_id===creates[0].id&&d.caisses==='7'));
  await new Promise(r=>setTimeout(r,20));
 }finally{globalThis.document=originalDocument;globalThis.fetch=originalFetch;dom.window.close();}
});
test('read-only quote screen does not expose client creation',async()=>{const dom=new JSDOM('<main></main>'),d=globalThis.document,f=globalThis.fetch;globalThis.document=dom.window.document;globalThis.fetch=async()=>Response.json({success:true,rows:[],defaultPriceCentimes:60500});try{const root=document.querySelector('main');await renderQuotes(root,{canWrite:false});assert.doesNotMatch(root.textContent,/Ajouter un nouveau client/);}finally{globalThis.document=d;globalThis.fetch=f;dom.window.close();}});
