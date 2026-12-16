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


test('quote preparation survives Return and reload and retries the same create/issue identities',async()=>{
 const {renderQuotes}=await import('../cloudflare-staging/quotes-admin.mjs');
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;
 globalThis.document=dom.window.document;let draft=null,revision=0;const posts=[];
 globalThis.fetch=async(url,options={})=>{
  if(url==='/api/admin/quote-draft'){
   if(options.method==='POST'){const d=JSON.parse(options.body);assert.equal(d.revision,revision);draft=JSON.parse(JSON.stringify(d.draft));revision++;}
   return Response.json({success:true,revision,draft});
  }
  if(url.startsWith('/api/admin/customers'))return Response.json({success:true,rows:[{id:'c',name:'Client test'}],nextOffset:null});
  if(options.method==='POST'){const d=JSON.parse(options.body);posts.push(d);if(posts.length===1)throw Error('simulated response loss');if(d.action==='issue')throw Error('simulated issue response loss');return Response.json({success:true,id:d.id});}
  return Response.json({success:true,rows:[],defaultPriceCentimes:60000});
 };
 const until=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw Error('UI state not reached');};
 try{
  const root=document.querySelector('main'),render=()=>renderQuotes(root,{canWrite:true,getWriteHeaders:async()=>({'x-erp-write':'1'})});
  const click=label=>[...root.querySelectorAll('button')].find(b=>b.textContent===label).click();
  await render();click('Nouveau devis');await until(()=>!root.querySelector('[name=customer_id]').disabled);
  root.querySelector('[name=customer_id]').value='c';root.querySelector('[name=customer_id]').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
  root.querySelector('[name=caisses]').value='7';root.querySelector('[name=caisses]').dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  await until(()=>draft?.caisses==='7'&&draft.customer_id==='c');click('Retour');await until(()=>!root.querySelector('[name=caisses]'));
  await render();click('Reprendre le brouillon');await until(()=>!root.querySelector('[name=customer_id]').disabled);
  assert.equal(root.querySelector('[name=caisses]').value,'7');assert.equal(root.querySelector('[name=customer_id]').value,'c');
  const submit=()=>root.querySelector('[name=caisses]').closest('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
  submit();await until(()=>posts.length===1&&root.textContent.includes('simulated response loss'));
  const saved=JSON.parse(JSON.stringify(draft));assert.equal(saved.pending.id,posts[0].id);
  await render();click('Reprendre le brouillon');assert.equal(root.querySelector('[name=caisses]').disabled,true);submit();
  await until(()=>posts.length===3&&root.textContent.includes('simulated issue response loss'));
  assert.deepEqual(posts[0],posts[1]);assert.equal(posts[2].requestId,saved.pending.issueId);
  assert.equal(posts[2].id,saved.pending.id);
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close()}
});


test('focused order persists payment, resumes after reload and reuses exact receipt identity',async()=>{
 const {renderWorkspace}=await import('../cloudflare-staging/operations-ui.mjs');
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;
 globalThis.document=dom.window.document;const posts=[];let followed=0,draft=null,revision=0,recorded=false;
 const row={id:crypto.randomUUID(),display_reference:'DEV-151226-001',customer_name:'Client test',status:'confirmed',invoice_id:'test-invoice',pricing_unit:'caisse',eggs:30,delivered_eggs:0,total_centimes:60000,advance_centimes:0,balance_due:60000,next_action:'collect'};
 globalThis.fetch=async(url,options={})=>{
  if(url.startsWith('/api/admin/payment-draft?')){
   if(options.method==='POST'){const value=JSON.parse(options.body);assert.equal(value.revision,revision);draft=JSON.parse(JSON.stringify(value.draft));revision++;}
   return Response.json({success:true,revision,draft,outcome:draft?.pending?(recorded?'recorded':'unconfirmed'):'draft'});
  }
  if(options.method==='POST'){posts.push(JSON.parse(options.body));if(posts.length===1)throw Error('Simulated network interruption');recorded=true;return Response.json({success:true,id:posts.at(-1).requestId,invoice_payment_state:'pending'});}
  return Response.json({success:true,rows:[row],receipts:[],releases:[],returns:[],documents:[]});
 };
 const until=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw Error('UI state not reached');};
 try{
  const root=document.querySelector('main'),render=()=>renderWorkspace(root,'orders',new Set(['commercial.read','commercial.write','payment.approve']),async()=>({'x-erp-write':'1'}),'',{focus:row.id,openFolder:async()=>{followed++;}});
  const button=label=>[...root.querySelectorAll('button')].find(b=>b.textContent===label);
  await render();
  let tender=root.querySelector('[name=pos_tender]');assert.ok(tender);assert.equal(posts.length,0);
  tender.value='700';tender.dispatchEvent(new dom.window.Event('input',{bubbles:true}));await until(()=>draft?.tender==='700');
  button('Retour au dossier').click();await until(()=>tender.closest('form').parentElement.hidden);
  button('Encaisser le paiement').click();assert.equal(tender.value,'700');assert.equal(tender.closest('form').parentElement.hidden,false);
  await render();tender=root.querySelector('[name=pos_tender]');assert.equal(tender.value,'700');assert.equal(root.querySelector('[name=pos_received]').checked,false);
  root.querySelector('[name=pos_received]').checked=true;root.querySelector('[name=pos_change_returned]').checked=true;tender.closest('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
  await until(()=>root.textContent.includes('Confirmation indisponible'));assert.equal(posts.length,1);assert.equal(JSON.parse(draft.pending).requestId,posts[0].requestId);
  await render();tender=root.querySelector('[name=pos_tender]');assert.equal(tender.disabled,true);assert.equal(tender.value,'700');assert.equal(posts.length,1);
  button('Vérifier / reprendre le paiement').click();await until(()=>followed===1);
  assert.equal(posts.length,2);assert.deepEqual(posts[0],posts[1]);assert.equal(posts[0].amount_centimes,60000);assert.equal(posts[0].change_centimes,10000);assert.equal(draft,null);
  // A committed receipt recovered after response loss must never create a second receipt.
  draft={mode:'cash',tender:'700',reference:'',proof:'',pending:JSON.stringify(posts[0])};recorded=true;
  await render();assert.equal(root.querySelector('[name=pos_tender]'),null);assert.ok(button('Actualiser et terminer la reprise'));button('Actualiser et terminer la reprise').click();
  await until(()=>followed===2);assert.equal(posts.length,2);assert.equal(draft,null);
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close()}
});
