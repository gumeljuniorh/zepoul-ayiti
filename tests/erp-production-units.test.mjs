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


test('procurement exposes purchase and receipt directly and preselects the supplier debt after a credit purchase',async()=>{
 const {renderFarmInputs}=await import('../cloudflare-staging/farm-inputs.mjs');
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch,event=globalThis.Event;
 globalThis.document=dom.window.document;globalThis.Event=dom.window.Event;
 const posts=[];let lots=[],draft=null,revision=0,recorded=false,replenishmentReads=0;
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());
 const item={id:'feed',name:'Aliment pondeuse',category:'feed',unit:'kg',on_hand_milli:0,expired_milli:0,threshold_milli:50000};
 globalThis.fetch=async(url,options={})=>{
  if(url==='/api/admin/purchase-draft'){if(options.method==='POST'){const body=JSON.parse(options.body);assert.equal(body.revision,revision);draft=JSON.parse(JSON.stringify(body.draft));revision++;}return Response.json({success:true,revision,draft,outcome:draft?.pending?(recorded?'recorded':'unconfirmed'):'draft'});}
  if(options.method==='POST'){
   const d=JSON.parse(options.body);posts.push(d);if(posts.length===1)throw Error('Interrupted response');recorded=true;
   lots=[{id:d.id,item_name:item.name,supplier_name:'Ferme test',reference:d.reference,day:today,lot:'A',unit:'kg',quantity_milli:d.quantity_milli,available_milli:d.quantity_milli,grams_per_bag:d.grams_per_bag,goods_centimes:d.goods_centimes,transport_centimes:d.transport_centimes,other_centimes:d.other_centimes,cost_centimes:d.cost_centimes,payable_centimes:d.cost_centimes}];
   return Response.json({success:true,id:d.id});
  }
  if(url.includes('view=replenishment')){replenishmentReads++;return Response.json({success:true,readOnly:true,asOf:today,rows:[]});}
  return Response.json({success:true,items:[item],lots,suppliers:[{id:'s',name:'Ferme test'}],issues:[],payments:[],orders:[{id:'po',supplier:'Ferme test',reference:'PO-1',item:item.name,unit:'kg',stage:'receive',quantity:100000,received:0,remaining:100000,total:100000,charged:0,unapplied:0,advanced:0,applied:0,payable:0,due:today}],funding:[]});
 };
 const until=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw Error('UI state not reached');};
 try{
  const root=document.querySelector('main'),render=()=>renderFarmInputs(root,{permissions:new Set(['procurement.read','procurement.write']),getWriteHeaders:async()=>({'x-erp-write':'1'}),tab:'orders'});await render();
  let f=root.querySelector('form[data-action=purchase]');assert.ok(f);assert.equal(f.closest('[role=tabpanel]').hidden,false);assert.equal(f.closest('details'),null);
  const receipt=root.querySelector('form[data-action=receive]');assert.ok(receipt);assert.equal(receipt.closest('details').open,true);
  const deferred=[...root.querySelectorAll('details')].find(x=>x.querySelector(':scope > summary')?.textContent==='Commandes exceptionnelles · livraison différée');assert.ok(deferred);assert.equal(deferred.open,false);assert.ok(deferred.contains(receipt));assert.equal(f.querySelector('input[type=checkbox]'),null);
  assert.equal(root.querySelector('form[data-action=payment]'),null);assert.equal(posts.length,0);assert.equal(replenishmentReads,0);
   const proposals=[...root.querySelectorAll('details')].find(x=>x.querySelector('summary')?.textContent==='Propositions de réapprovisionnement');assert.ok(proposals);proposals.open=true;await until(()=>replenishmentReads===1&&proposals.textContent.includes('Aucun article au seuil configuré.'));proposals.open=false;
  const set=(name,value)=>{f.elements[name].value=value;f.elements[name].dispatchEvent(new dom.window.Event('input',{bubbles:true}));f.elements[name].dispatchEvent(new dom.window.Event('change',{bubbles:true}));};
  set('item_id','feed');set('supplier_id','s');set('reference','ACH-1');set('lot','A');set('bag_kg','50');set('bag_count','2');set('unit_cost','1000');set('transport_cost','300');set('other_cost','100');set('settlement_account','201');
  for(const name of ['bag_count','bag_kg','unit_cost','transport_cost']){const input=f.elements[name];assert.equal(input.disabled,false,name);assert.equal(input.readOnly,false,name);assert.equal(input.parentNode.hidden,false,name);}
  assert.equal(f.elements.quantity.parentNode.hidden,true);assert.equal(f.elements.cost.parentNode.hidden,true);assert.equal(f.elements.other_cost.closest('details').open,false);
  assert.equal(f.elements.quantity.value,'100');assert.equal(f.elements.cost.value,'2000.00');await until(()=>draft?.fields.settlement_account==='201'&&draft.fields.cost==='2000.00');
  await render();f=root.querySelector('form[data-action=purchase]');assert.equal(f.elements.quantity.value,'100');assert.equal(f.elements.unit_cost.value,'1000');assert.equal(f.elements.received,undefined);assert.equal(f.querySelector('button[type=submit]').textContent,'Enregistrer l’achat reçu');
  f.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
  await until(()=>posts.length===1&&root.textContent.includes('Interrupted response'));assert.equal(JSON.parse(draft.pending).id,posts[0].id);
  await render();f=root.querySelector('form[data-action=purchase]');assert.equal(f.elements.quantity.disabled,true);assert.equal(posts.length,1);f.querySelector('button[type=submit]').click();
  await until(()=>root.querySelector('form[data-action=payment]')?.elements.lot_id.value===posts[0]?.id&&posts.length===2);assert.deepEqual(posts[0],posts[1]);assert.equal(draft,null);
  assert.equal(posts[0].quantity_milli,100000);assert.equal(posts[0].cost_centimes,240000);assert.equal(posts[0].goods_centimes,200000);assert.equal(posts[0].transport_centimes,30000);assert.equal(posts[0].other_centimes,10000);
  const confirmation=root.querySelector('[data-saved-purchase]');assert.equal(confirmation?.dataset.savedPurchase,posts[0].id);assert.ok(confirmation.textContent.includes('Achat enregistré'));assert.ok(confirmation.textContent.includes('2 sacs de 50 kg'));assert.ok(confirmation.textContent.includes('ACH-1'));assert.ok(root.querySelector('form[data-action=purchase]'));
  const payment=root.querySelector('form[data-action=payment]');assert.equal(payment.elements.amount.value,'2400.00');assert.equal(payment.closest('[role=tabpanel]').hidden,false);assert.equal(posts.length,2);
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;globalThis.Event=event;dom.window.close()}
});


test('one purchase submission creates missing supplier and article, resumes a lost response, and preserves amounts',async()=>{
 const {renderFarmInputs}=await import('../cloudflare-staging/farm-inputs.mjs');
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch,event=globalThis.Event;
 globalThis.document=dom.window.document;globalThis.Event=dom.window.Event;
 const suppliers=[],items=[],creates=[],purchases=[];let revision=0,draft=null,recorded=false;
 globalThis.fetch=async(url,options={})=>{
  if(url==='/api/admin/purchase-draft'){if(options.method==='POST'){const d=JSON.parse(options.body);assert.equal(d.revision,revision);draft=d.draft;revision++;}return Response.json({success:true,revision,draft,outcome:draft?.pending?(recorded?'recorded':'unconfirmed'):'draft'});}
  if(url.startsWith('/api/admin/operations?action=suppliers'))return Response.json({success:true,rows:suppliers,nextOffset:null});
  if(url==='/api/admin/operations?action=save'){const p=JSON.parse(options.body);creates.push(p);assert.equal(p.contact,'');assert.equal(p.inline,true);suppliers.push({id:p.id,name:p.name});throw Error('Réponse interrompue');}
  if(url.includes('view=item-name'))return Response.json({success:true,rows:items});
  if(options.method==='POST'){const p=JSON.parse(options.body);if(p.action==='purchase-item'){items.push({...p,on_hand_milli:0,expired_milli:0,value_centimes:0});return Response.json({success:true,id:p.id});}assert.equal(p.action,'purchase');purchases.push(p);recorded=true;return Response.json({success:true,id:p.id});}
  return Response.json({success:true,items:structuredClone(items),lots:[],suppliers:structuredClone(suppliers),issues:[],payments:[],orders:[],funding:[]});
 };
 const until=async fn=>{for(let i=0;i<150;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw Error('UI state not reached');};
 try{
  const root=document.querySelector('main');await renderFarmInputs(root,{permissions:new Set(['procurement.read','procurement.write']),getWriteHeaders:async()=>({'x-erp-write':'1'}),scope:'procurement',tab:'orders'});
  const form=root.querySelector('form[data-action=purchase]'),set=(input,value)=>{input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));};
  set(form.querySelector('input[aria-label="Article"]'),'Aliment neuf');
  const category=[...form.querySelectorAll('label')].find(l=>l.firstChild.textContent==='Catégorie du nouvel article').querySelector('select');
  const unit=[...form.querySelectorAll('label')].find(l=>l.firstChild.textContent==='Unité de gestion').querySelector('select');
  set(category,'feed');set(unit,'kg');set(form.querySelector('input[aria-label="Fournisseur"]'),'Nouveau fournisseur');
  for(const [name,value] of [['bag_kg','25'],['bag_count','3'],['unit_cost','400'],['reference','ACH-TEST'],['settlement_account','201']])set(form.elements[name],value);
  assert.equal(form.elements.quantity.value,'75');assert.equal(form.elements.cost.value,'1200.00');assert.equal(items.length,0);assert.equal(suppliers.length,0);
  form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
  await until(()=>root.textContent.includes('Réponse interrompue')&&!form.querySelector('button[type=submit]').disabled);
  assert.equal(creates.length,1);assert.equal(items.length,1);assert.equal(purchases.length,0);
  form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
  await until(()=>purchases.length===1&&draft===null);assert.equal(creates.length,1);assert.equal(items.length,1);
  assert.equal(purchases[0].supplier_id,suppliers[0].id);assert.equal(purchases[0].item_id,items[0].id);assert.equal(purchases[0].quantity_milli,75000);assert.equal(purchases[0].cost_centimes,120000);assert.equal(purchases[0].reference,'ACH-TEST');
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;globalThis.Event=event;dom.window.close();}
});


test('paid pickup remains reserved and can return to sales without a payment or physical handover; document history stays optional',async()=>{
 const {renderWorkspace}=await import('../cloudflare-staging/operations-ui.mjs');
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;
 globalThis.document=dom.window.document;
 const row={id:crypto.randomUUID(),display_reference:'DEV-161226-001',invoice_reference:'DEV-161226-001',customer_name:'Client retrait',status:'confirmed',invoice_id:'invoice-1',invoice_authentication:'valid',pricing_unit:'caisse',eggs:600,delivered_eggs:0,total_centimes:1200000,advance_centimes:1200000,balance_due:0,next_action:'pickup',hold_state:'protected'};
 const other={...row,id:crypto.randomUUID(),customer_name:'Client impayé',next_action:'collect',advance_centimes:0,balance_due:1200000,hold_state:undefined};
 let returned=0;const requests=[];
 globalThis.fetch=async(url,opts={})=>{requests.push([url,opts.method||'GET']);return Response.json({success:true,rows:url.includes('order-cash?id=')?[row]:[row,other],receipts:[],releases:[],returns:[],documents:[{kind:'invoice',rid:'invoice-1',original:'registered',document_state:'valid'},{kind:'receipt',rid:'legacy',original:'old',document_state:'valid'}]});};
 try{
  const root=document.querySelector('main'),p=new Set(['commercial.read','invoice.read','handover.write']),openFolder=()=>{},onReturnToOrders=()=>returned++;
  await renderWorkspace(root,'orders',p,async()=>({}),'',{focus:row.id,openFolder,onReturnToOrders});
  assert.ok(root.textContent.includes('Payée · En attente de retrait'));assert.ok(root.textContent.includes('Quantité restant réservée'));
  assert.equal([...root.querySelectorAll('button')].filter(b=>b.textContent==='Aperçu de la facture').length,1);
  assert.equal([...root.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent==='Documents et historique d’authentification').open,false);
  [...root.querySelectorAll('button')].find(b=>b.textContent==='Retrait ultérieur · Retour aux ventes').click();
  assert.equal(returned,1);assert.ok(requests.every(([,method])=>method==='GET'));
  await renderWorkspace(root,'orders',p,async()=>({}),'',{openFolder,onReturnToOrders});
  const filter=root.querySelector('select[aria-label="État de la commande"]');filter.value='pickup';filter.dispatchEvent(new dom.window.Event('change'));
  assert.equal(root.querySelector('[data-record-id="'+row.id+'"]').hidden,false);assert.equal(root.querySelector('[data-record-id="'+other.id+'"]').hidden,true);
  assert.ok(requests.every(([,method])=>method==='GET'));
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close()}
});


test('feed bag order preserves exact cents and refuses a lossy conversion',async()=>{
 const {bagOrderAmounts}=await import('../cloudflare-staging/farm-inputs.mjs');
 assert.deepEqual(bagOrderAmounts('10','50','2500','kg'),{quantity:500000,price:5000,total:2500000});
 assert.deepEqual(bagOrderAmounts('3','25','1234.50','kg'),{quantity:75000,price:4938,total:370350});
 assert.throws(()=>bagOrderAmounts('3','50','2250.75','kg'),/exactement/);
 assert.throws(()=>bagOrderAmounts('1.5','50','2500','kg'));
});

test('audit opens flock valuation directly without submitting any operation',async()=>{const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;globalThis.document=dom.window.document;let writes=0;globalThis.fetch=async(url,options={})=>{if(options.method==='POST')writes++;return Response.json({success:true,items:[],lots:[],suppliers:[],issues:[],payments:[],flock:{after_count:100},flockValuePending:[{id:'m1',kind:'mortality',day:'2026-12-18',quantity:1}],flockValueLots:[],flockValueReviews:[]});};try{const {renderFarmInputs}=await import('../cloudflare-staging/farm-inputs.mjs');const root=document.querySelector('main');await renderFarmInputs(root,{permissions:new Set(['finance.read']),scope:'procurement',tab:'flock',next:{action:'flock-valuation'}});const panel=root.querySelector('[data-audit-target="flock-valuation"]');assert.ok(panel?.open);assert.equal(panel.closest('[role=tabpanel]').hidden,false);assert.equal(writes,0);assert.equal(root.querySelector('form[data-action="flock-value"]'),null);}finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close();}});
