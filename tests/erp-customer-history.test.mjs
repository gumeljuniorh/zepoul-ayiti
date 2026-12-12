import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderCommercial} from '../cloudflare-staging/commercial-admin.mjs';
const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
const {JSDOM}=require('jsdom');
test('customer history is filtered and does not reset the customer editor',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;
 globalThis.document=dom.window.document;const calls=[];
 globalThis.fetch=async(url)=>{calls.push(url);if(url.startsWith('/api/admin/customers'))return Response.json({success:true,rows:[{id:'customer-1',name:'Ferme Alpha',contact:null,revision:0}],nextOffset:null});return Response.json({success:true,rows:[{day:'2026-12-11',customer_id:'customer-1',kind:'invoice',reference:'F-1',status:'issued',amount_centimes:60000}],nextOffset:null});};
 try{
 const root=document.querySelector('main');await renderCommercial(root,'customers',{getWriteHeaders:async()=>({'x-erp-write':'1'})});
 const input=root.querySelector('input');input.value='Unsaved customer';
 const history=[...root.querySelectorAll('button')].find(b=>b.textContent==='Historique');history.click();
 for(let i=0;i<50&&!root.textContent.includes('F-1');i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(calls.at(-1),'/api/admin/history?offset=0&customer=customer-1');
 assert.match(root.textContent,/Historique commercial · Ferme Alpha/);assert.match(root.textContent,/F-1/);assert.equal(input.value,'Unsaved customer');
 root.querySelector('section button').click();assert.equal(root.querySelector('section').hidden,true);assert.equal(input.value,'Unsaved customer');
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close();}
});

test('history dates validate, retain customer filter and reset independently',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;globalThis.document=dom.window.document;const calls=[];
 globalThis.fetch=async url=>{calls.push(url);return Response.json({success:true,rows:[],nextOffset:null})};
 try{const root=document.querySelector('main');await renderCommercial(root,'history',{customerRecord:{id:'customer-1',name:'Client'}});const start=root.querySelector('[name=history_from]'),end=root.querySelector('[name=history_to]'),submit=()=>start.closest('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
 start.value='2026-12-31';end.value='2026-12-01';submit();assert.equal(calls.length,1);assert.match(root.textContent,/La date de début doit précéder/);
 start.value='2026-12-01';end.value='2026-12-31';submit();assert.equal(calls.at(-1),'/api/admin/history?offset=0&customer=customer-1&from=2026-12-01&to=2026-12-31');
 const reset=[...root.querySelectorAll('button')].find(b=>b.textContent==='Toutes les dates');reset.click();assert.equal(calls.at(-1),'/api/admin/history?offset=0&customer=customer-1');await new Promise(r=>setTimeout(r,10));
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close();}
});

test('quote history clearly distinguishes a quotation from a recognized sale',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;globalThis.document=dom.window.document;
 globalThis.fetch=async()=>Response.json({success:true,rows:[{day:'2026-12-11',customer_id:'c',kind:'quote',reference:'ZP-DEV-STG-TEST',status:'approved',amount_centimes:600000}],nextOffset:null});
 try{const root=document.querySelector('main');await renderCommercial(root,'history');assert.match(root.textContent,/Ne pas additionner/);assert.deepEqual([...root.querySelectorAll('tbody td')].slice(2,5).map(x=>x.textContent),['Devis','ZP-DEV-STG-TEST','Approuvé']);}finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close();}
});
