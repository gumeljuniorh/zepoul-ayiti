import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderOperational,feedGrams} from '../cloudflare-staging/operational-admin.mjs';
const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
const {JSDOM}=require('jsdom');
test('one collection form submits crates, loose saleable eggs and rejects; husbandry cannot add eggs',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'});const originalDocument=globalThis.document,originalFetch=globalThis.fetch;globalThis.document=dom.window.document;
 let draft=null,revision=0;const requests=[];globalThis.fetch=async(url,options={})=>{if(url==='/api/admin/collection-draft'){if(options.method==='POST'){const d=JSON.parse(options.body);assert.equal(d.revision,revision);draft=d.draft;revision++;}return Response.json({success:true,revision,draft});}if(options.method==='POST'){requests.push(JSON.parse(options.body));return Response.json({success:true})}return Response.json({success:true,records:[]})};
 try{const root=document.querySelector('main');const render=()=>renderOperational(root,'production',{getWriteHeaders:async()=>({'x-erp-write':'1'})});await render();
 assert.equal(root.querySelectorAll('[name=collection_caisses]').length,1);assert.equal(root.querySelector('[name=eggs]'),null);assert.equal(root.querySelector('[name=production_unit]'),null);
 const submit=el=>el.closest('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
 const qty=root.querySelector('[name=collection_caisses]');qty.value='17';root.querySelector('[name=collection_loose]').value='12';root.querySelector('[name=collection_rejected]').value='2';submit(qty);
 for(let i=0;i<50&&!requests.length;i++)await new Promise(r=>setTimeout(r,10));assert.equal(requests[0].caisses,17);assert.equal(requests[0].loose_eggs,12);assert.equal(requests[0].rejected_eggs,2);
 await new Promise(r=>setTimeout(r,30));const care=root.querySelector('[name=feed_kg]').closest('form');for(const i of care.querySelectorAll('input[type=number]'))i.value='0';submit(care.querySelector('input'));
 for(let i=0;i<50&&requests.length<2;i++)await new Promise(r=>setTimeout(r,10));assert.equal(requests[1].action,'husbandry');assert.equal(requests[1].eggs,0);assert.equal(requests[1].rejected,0);
 }finally{globalThis.document=originalDocument;globalThis.fetch=originalFetch;dom.window.close()}
});

import {bagQuantityMilli} from '../cloudflare-staging/farm-inputs.mjs';
test('sack counts convert exactly to the chosen stock unit without assuming a common bag size',()=>{assert.equal(bagQuantityMilli('20','50','kg'),1000000);assert.equal(bagQuantityMilli('15','40','kg'),600000);assert.equal(bagQuantityMilli('2','25.5','g'),51000000);assert.throws(()=>bagQuantityMilli('2','50','unit'));assert.throws(()=>bagQuantityMilli('1.5','50','kg'));});

test('feed kilograms convert exactly to canonical integer grams, reject blanks and excess precision',()=>{
 for(const [v,g] of [['0',0],['330',330000],['0.001',1],['12.345',12345],['12,345',12345],['1000000',1000000000]])assert.equal(feedGrams(v),g);
 for(const v of ['', '-1','0.0001','1e3','1000000.001','Infinity','abc'])assert.ok(Number.isNaN(feedGrams(v)),v);
});
test('daily feed entry sends exact grams and lot allocation, without adding eggs',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;
 globalThis.document=dom.window.document;const posts=[];let draft=null,revision=0;
 globalThis.fetch=async(url,options={})=>{
  if(url==='/api/admin/collection-draft'){if(options.method==='POST'){const d=JSON.parse(options.body);assert.equal(d.revision,revision);draft=d.draft;revision++;}return Response.json({success:true,revision,draft});}
  if(options.method==='POST'){posts.push(JSON.parse(options.body));return Response.json({success:true})}
  if(url.includes('farm-inputs'))return Response.json({success:true,items:[],issues:[],lots:[{id:'feed-1',category:'feed',unit:'kg',available_milli:1000000,item_name:'Aliment',lot:'A'}]});
  return Response.json({success:true,records:[]});
 };
 try{
  const root=document.querySelector('main');await renderOperational(root,'production',{getWriteHeaders:async()=>({})});
  const qty=root.querySelector('[name=feed_kg]'),form=qty.closest('form');form.querySelectorAll('input[type=number]')[0].value='3000';
  qty.value='330.125';qty.dispatchEvent(new dom.window.Event('input',{bubbles:true}));form.querySelector('[name=feed_lot_id]').value='feed-1';
  assert.equal(form.querySelector('[name=feed_lot_kg]').value,'330.125');
  form.dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
  for(let i=0;i<50&&!posts.length;i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(posts[0].feed_grams,330125);assert.deepEqual(posts[0].feed_lots,[{lot_id:'feed-1',grams:330125}]);assert.equal(posts[0].eggs,0);assert.equal(posts[0].rejected,0);
  await new Promise(r=>setTimeout(r,30));
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close()}
});
