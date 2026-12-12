import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderCommercial} from '../cloudflare-staging/commercial-admin.mjs';
const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
const {JSDOM}=require('jsdom');
test('customer search resets pagination, encodes terms and clears filter',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'});const doc=globalThis.document,fetcher=globalThis.fetch;globalThis.document=dom.window.document;const calls=[];
 globalThis.fetch=async url=>{calls.push(url);return Response.json({success:true,rows:[],nextOffset:null})};
 try{const root=document.querySelector('main');await renderCommercial(root,'customers');const input=root.querySelector('[name=customer_search]');input.value='Alpha & 100%';input.closest('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));assert.equal(calls.at(-1),'/api/admin/customers?offset=0&q=Alpha%20%26%20100%25');const reset=[...root.querySelectorAll('button')].find(b=>b.textContent==='Effacer la recherche');reset.click();assert.equal(calls.at(-1),'/api/admin/customers?offset=0');assert.equal(input.value,'');await new Promise(r=>setTimeout(r,10));}
 finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close()}
});
