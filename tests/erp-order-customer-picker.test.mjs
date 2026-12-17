import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderOperational} from '../cloudflare-staging/operational-admin.mjs';
const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
const {JSDOM}=require('jsdom');
test('order customer picker searches authorized records and submits selected reference',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;globalThis.document=dom.window.document;const calls=[],posts=[];
 globalThis.fetch=async(url,options={})=>{calls.push(url);if(options.method==='POST'){posts.push(JSON.parse(options.body));return Response.json({success:true})}if(url.startsWith('/api/admin/quotes'))return Response.json({success:true,defaultPriceCentimes:60500,rows:[]});if(url.startsWith('/api/admin/customers'))return Response.json({success:true,rows:[{id:'customer-1',name:'Ferme Alpha'}],nextOffset:null});return Response.json({success:true,records:[]})};
 const wait=async(predicate)=>{for(let i=0;i<50&&!predicate();i++)await new Promise(r=>setTimeout(r,10));assert.ok(predicate())};
 try{const root=document.querySelector('main');await renderOperational(root,'orders',{getWriteHeaders:async()=>({'x-erp-write':'1'})});
 const selection=root.querySelector('[name=customer_id]'),search=root.querySelector('[name=order_customer_search]'),form=selection.closest('form'),submit=()=>form.dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
 await wait(()=>selection.options.length===2);assert.equal(selection.value,'');submit();assert.equal(posts.length,0);
 search.value='Alpha & fils';search.dispatchEvent(new dom.window.Event('input'));assert.equal(selection.disabled,true);submit();assert.equal(posts.length,0);
 [...form.querySelectorAll('button')].find(b=>b.textContent==='Rechercher').click();await wait(()=>!selection.disabled);assert.ok(calls.includes('/api/admin/customers?offset=0&q=Alpha%20%26%20fils'));selection.value='customer-1';
 const numbers=form.querySelectorAll('input[type=number]');numbers[0].value='1';assert.equal(numbers[1].readOnly,true);assert.equal(Number(numbers[1].value),605);numbers[2].value='0';submit();await wait(()=>posts.length===1);assert.equal(posts[0].customer_id,'customer-1');assert.equal(posts[0].eggs,30);assert.equal(posts[0].unit_price_centimes,60500);assert.equal(posts[0].pricing_unit,'caisse');await new Promise(r=>setTimeout(r,10));
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close()}
});

import {commercialCaisses,handoverEggs} from '../cloudflare-staging/handover-admin.mjs';
test('commercial handover uses crates and converts exactly to internal eggs',()=>{
 assert.equal(commercialCaisses(90),'3 caisses');assert.equal(commercialCaisses(30),'1 caisse');
 assert.equal(handoverEggs('2',90),60);assert.equal(handoverEggs('4',90),null);
 assert.equal(handoverEggs('0.5',90),null);assert.equal(handoverEggs(String(31/30),31),31);
 assert.equal(handoverEggs('1.01',31),null);assert.equal(handoverEggs('',90),null);
});

test('create a client in a direct order without losing quantities',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;globalThis.document=dom.window.document;
 let created=null;
 globalThis.fetch=async(url,options={})=>{if(url==='/api/admin/customers'&&options.method==='POST'){created=JSON.parse(options.body);return Response.json({success:true,id:created.id},{status:201});}if(url.startsWith('/api/admin/quotes'))return Response.json({success:true,defaultPriceCentimes:60000,rows:[]});if(url.startsWith('/api/admin/customers'))return Response.json({success:true,rows:[],nextOffset:null});return Response.json({success:true,records:[]});};
 const wait=async predicate=>{for(let i=0;i<80&&!predicate();i++)await new Promise(r=>setTimeout(r,10));assert.ok(predicate());};
 try{const root=document.querySelector('main');await renderOperational(root,'orders',{getWriteHeaders:async()=>({'x-erp-write':'1'})});const qty=root.querySelector('[name=caisses]');qty.value='12';
  const button=title=>[...root.querySelectorAll('button')].find(b=>b.textContent===title);await wait(()=>button('Ajouter un nouveau client'));button('Ajouter un nouveau client').click();
  const name=root.querySelector('[name=inline_customer_name]');name.value='Client nouveau';name.closest('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));await wait(()=>created&&root.querySelector('[name=customer_id]').value===created.id);
  assert.equal(qty.value,'12');assert.equal(created.name,'Client nouveau');assert.equal(root.querySelectorAll('form form').length,0);
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close();}
});
