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

test('name is the only required customer field and the profile editor restores optional values',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;globalThis.document=dom.window.document;const posts=[];
 const row={id:'c',name:'Client A',contact:null,revision:1,profile:{phone:'555-1234',email:'client@example.com',commune:'Port-de-Paix'}};
 globalThis.fetch=async(url,options={})=>{if(options.method){posts.push(JSON.parse(options.body));return Response.json({success:true})}return Response.json({success:true,rows:[row],nextOffset:null})};
 try{const root=document.querySelector('main');await renderCommercial(root,'customers',{getWriteHeaders:async()=>({'x-erp-write':'1'})});
 const form=root.querySelector('[name=customer_name]').closest('form');assert.equal(form.querySelectorAll('input[required]').length,1);assert.equal(form.closest('details'),null);
 form.querySelector('input').value='Client minimal';form.dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
 for(let i=0;i<50&&!posts.length;i++)await new Promise(r=>setTimeout(r,10));assert.equal(posts[0].name,'Client minimal');assert.ok(!Object.hasOwn(posts[0],'profile'));
 await new Promise(r=>setTimeout(r,20));[...root.querySelectorAll('button')].find(b=>b.textContent==='Modifier').click();
 assert.equal(root.querySelector('[name=profile_phone]').value,row.profile.phone);assert.equal(root.querySelector('[name=profile_email]').value,row.profile.email);
 [...root.querySelectorAll('button')].find(b=>b.textContent==='Fiche client').click();assert.match(root.textContent,/Port-de-Paix/);
 root.querySelector('[name=profile_phone]').value='';form.dispatchEvent(new dom.window.Event('submit',{cancelable:true}));for(let i=0;i<50&&posts.length<2;i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(posts[1].profile.phone,null);assert.equal(posts[1].profile.email,row.profile.email);await new Promise(r=>setTimeout(r,20));
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close()}
});

test('customer archive controls require director UI capability and a reason',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;globalThis.document=dom.window.document;const calls=[];let archived=0;
 globalThis.fetch=async(url,options={})=>{calls.push({url,options});if(options.method==='POST'){archived=1;return Response.json({success:true})}return Response.json({success:true,rows:archived&&!url.includes('state=archived')?[]:[{id:'c',name:'Client',revision:archived,archived,profile:{}}],nextOffset:null})};
 try{const root=document.querySelector('main'),headers=async()=>({'x-erp-write':'1'});await renderCommercial(root,'customers',{getWriteHeaders:headers});assert.ok(![...root.querySelectorAll('button')].some(b=>b.textContent==='Archiver'));
 await renderCommercial(root,'customers',{getWriteHeaders:headers,canArchive:true});[...root.querySelectorAll('button')].find(b=>b.textContent==='Archiver').click();const reason=root.querySelector('[name=archive_reason]');assert.equal(reason.required,true);reason.value='Motif test';reason.closest('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));for(let i=0;i<50&&!root.textContent.includes('Client archivé.');i++)await new Promise(r=>setTimeout(r,10));assert.equal(JSON.parse(calls.find(c=>c.options.method==='POST').options.body).reason,'Motif test');
 const state=root.querySelector('[name=customer_state]');state.value='archived';state.closest('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));for(let i=0;i<50&&![...root.querySelectorAll('button')].some(b=>b.textContent==='Restaurer');i++)await new Promise(r=>setTimeout(r,10));assert.ok([...root.querySelectorAll('button')].some(b=>b.textContent==='Restaurer'));assert.ok(![...root.querySelectorAll('button')].some(b=>b.textContent==='Modifier'));
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close()}
});
