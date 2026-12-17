import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderWorkspace} from '../cloudflare-staging/operations-ui.mjs';
const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
const {JSDOM}=require('jsdom');
const wait=async f=>{for(let i=0;i<100&&!f();i++)await new Promise(r=>setTimeout(r,10));assert.ok(f());};
test('paid single-release order explicitly authenticates before physical handover, retries safely and never records a handover automatically',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;globalThis.document=dom.window.document;
 const row={id:'order1',customer_name:'Test client',invoice_id:'invoice1',invoice_reference:'FAC-1',status:'confirmed',next_action:'pickup',eggs:900,delivered_eggs:0,balance_due:0,total_centimes:1800000,advance_centimes:1800000,pricing_unit:'caisse',handover_mode:'pickup',single_release_invoice:1,invoice_authentication:'pending',hold_state:'protected'};
 let posts=[],opened=[],authorized=false;const root=document.querySelector('main'),button=label=>[...root.querySelectorAll('button')].find(b=>b.textContent===label),getWriteHeaders=async()=>({'x-erp-write':'1'});
 globalThis.fetch=async(url,options={})=>{if(options.method==='POST'){posts.push({url,data:JSON.parse(options.body),headers:new Headers(options.headers)});return Response.json({success:true,state:authorized?'valid':'pending'});}return Response.json({success:true,rows:[row],documents:[],receipts:[],releases:[]});};
 try{
  const permissions=new Set(['commercial.read','commercial.write','handover.write','invoice.read']);const filters={focus:row.id,openFolder:async(id,n)=>opened.push({id,n})};
  await renderWorkspace(root,'orders',permissions,getWriteHeaders,'',filters);
  const authorize=button('Autoriser la remise et authentifier la facture');assert.ok(authorize);assert.equal(button('Préparer la remise au client'),undefined);assert.equal(posts.length,0);
  authorize.click();await wait(()=>posts.length===1&&!authorize.disabled);assert.equal(opened.length,0);assert.match(root.textContent,/Authentification en attente/);
  authorized=true;authorize.click();await wait(()=>opened.length===1);assert.equal(posts.length,2);assert.ok(posts.every(p=>p.url==='/api/admin/order-cash?action=authorize-release'&&p.data.confirmed===true&&p.data.invoice_id===row.invoice_id&&p.headers.get('x-erp-write')==='1'));assert.equal(posts[0].data.requestId,posts[1].data.requestId);
  row.invoice_authentication='valid';await renderWorkspace(root,'orders',permissions,getWriteHeaders,'',filters);assert.ok(button('Préparer la remise au client'));assert.equal(button('Autoriser la remise et authentifier la facture'),undefined);assert.equal(posts.length,2);
  row.invoice_authentication='pending';await renderWorkspace(root,'orders',new Set(['commercial.read','handover.write']),getWriteHeaders,'',filters);assert.equal(button('Autoriser la remise et authentifier la facture'),undefined);assert.equal(button('Préparer la remise au client'),undefined);assert.equal(posts.length,2);
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close();}
});
