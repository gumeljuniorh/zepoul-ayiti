import test from 'node:test';
import assert from 'node:assert/strict';
import {commercialProgress} from '../cloudflare-staging/operations-ui.mjs';
const order={status:'confirmed',eggs:900,delivered_eggs:0,balance_due:1800000,invoice_authentication:'pending'};
test('confirmed unpaid order remains at payment',()=>assert.deepEqual(commercialProgress(order),['done','current','pending','pending']));
test('full payment is not documentary authentication or physical release',()=>assert.deepEqual(commercialProgress({...order,balance_due:0}),['done','done','current','pending']));
test('authenticated invoice is not physical release',()=>assert.deepEqual(commercialProgress({...order,balance_due:0,invoice_authentication:'valid'}),['done','done','done','current']));
test('only full recorded physical delivery marks release complete',()=>{assert.equal(commercialProgress({...order,balance_due:0,invoice_authentication:'valid',delivered_eggs:899})[3],'current');assert.equal(commercialProgress({...order,status:'fulfilled',balance_due:0,invoice_authentication:'valid',delivered_eggs:900})[3],'done')});
test('cancelled and unknown records do not present a completed workflow',()=>{assert.deepEqual(commercialProgress({...order,status:'cancelled'}),['pending','pending','pending','pending']);assert.deepEqual(commercialProgress({}),['current','pending','pending','pending'])});

import {createRequire} from 'node:module';
import {renderOperational} from '../cloudflare-staging/operational-admin.mjs';

test('a saved direct order keeps its confirmation and opens the exact draft',async()=>{
 const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
 const {JSDOM}=require('jsdom');
 const dom=new JSDOM('<main></main>');
 const restore={document:globalThis.document,fetch:globalThis.fetch};
 globalThis.document=dom.window.document;
 let savedId,openedId,writes=0;
 globalThis.fetch=async(path,options)=>{
  if(options.method==='POST'){
   writes++;
   savedId=JSON.parse(options.body).id;
   return Response.json({success:true,id:savedId,status:'draft'},{status:201});
  }
  if(path.startsWith('/api/admin/quotes'))return Response.json({success:true,defaultPriceCentimes:50000});
  if(path.startsWith('/api/admin/customers'))return Response.json({success:true,rows:[{id:'test-customer',name:'Client de recette'}]});
  return Response.json({success:true,records:[]});
 };
 try{
  const root=document.querySelector('main');
  await renderOperational(root,'orders',{getWriteHeaders:async()=>({}),onOrderCreated:id=>{openedId=id;}});
  await new Promise(resolve=>setImmediate(resolve));
  const customer=root.querySelector('select[name=customer_id]');
  customer.value='test-customer';
  root.querySelector('input[name=caisses]').value='1';
  customer.form.dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
  for(let i=0;i<30&&!root.textContent.includes('Brouillon de commande enregistré.');i++)await new Promise(resolve=>setImmediate(resolve));
  assert.match(root.textContent,/Brouillon de commande enregistré\./);
  const open=[...root.querySelectorAll('button')].find(button=>button.textContent==='Ouvrir le brouillon');
  assert.ok(open);
  open.click();
  assert.equal(openedId,savedId);
  assert.equal(writes,1);
 }finally{
  Object.assign(globalThis,restore);
  dom.window.close();
 }
});

test('Nouveau devis replaces the register with a dedicated screen and restores it with the draft',async()=>{
 const {renderQuotes}=await import('../cloudflare-staging/quotes-admin.mjs');
 const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
 const {JSDOM}=require('jsdom');
 const dom=new JSDOM('<main></main>');
 const restore={document:globalThis.document,fetch:globalThis.fetch};
 globalThis.document=dom.window.document;
 globalThis.fetch=async path=>Response.json(path.startsWith('/api/admin/customers')
   ?{success:true,rows:[]}
   :{success:true,rows:[],defaultPriceCentimes:50000});
 try{
  const root=document.querySelector('main');
  let draft=null,revision=0;
  const read=globalThis.fetch;
  globalThis.fetch=async(path,options)=>{
   if(path!=='/api/admin/quote-draft')return read(path);
   if(options.method==='POST'){
    const payload=JSON.parse(options.body);
    assert.equal(payload.revision,revision);
    draft=payload.draft;
    revision++;
   }
   return Response.json({success:true,draft,revision});
  };
  await renderQuotes(root,{canWrite:true,getWriteHeaders:async()=>({})});
  const register=root.querySelector('.zp-quote-register-view');
  const create=register.querySelector('.erp-primary');
  assert.equal(create.textContent,'Nouveau devis');
  assert.equal(register.hidden,false);
  create.click();
  const quantity=root.querySelector('input[name=caisses]');
  assert.ok(quantity);
  assert.equal(register.hidden,true);
  assert.equal(document.activeElement.textContent,'Nouveau devis');
  quantity.value='7';
  root.querySelector('.zp-quote-editor-header button').click();
  for(let i=0;i<30&&register.hidden;i++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(register.hidden,false);
  assert.equal(document.activeElement,create);
  assert.equal(create.textContent,'Reprendre le brouillon');
  create.click();
  assert.equal(register.hidden,true);
  assert.equal(root.querySelector('input[name=caisses]').value,'7');
 }finally{
  Object.assign(globalThis,restore);
  dom.window.close();
 }
});
