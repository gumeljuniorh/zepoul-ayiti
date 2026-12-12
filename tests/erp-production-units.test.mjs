import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderOperational} from '../cloudflare-staging/operational-admin.mjs';
const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
const {JSDOM}=require('jsdom');
test('production switches eggs and caisses without loss and submits only canonical eggs',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'});const originalDocument=globalThis.document,originalFetch=globalThis.fetch;globalThis.document=dom.window.document;
 const requests=[];globalThis.fetch=async(url,options={})=>{if(options.method==='POST'){requests.push(JSON.parse(options.body));return Response.json({success:true})}return Response.json({success:true,records:[]})};
 try{
 const root=document.querySelector('main');await renderOperational(root,'production',{getWriteHeaders:async()=>({'x-erp-write':'1'})});
 const eggs=root.querySelector('[name=eggs]'),unit=root.querySelector('[name=production_unit]'),caisses=root.querySelector('[name=caisses]'),loose=root.querySelector('[name=loose_eggs]');
 const change=v=>{unit.value=v;unit.dispatchEvent(new dom.window.Event('change'))};
 for(const n of [0,29,30,100,294,500,1000,1000000000]){eggs.value=String(n);change('caisses');assert.equal(Number(caisses.value),Math.floor(n/30));assert.equal(Number(loose.value),n%30);assert.equal(eggs.disabled,true);change('eggs');assert.equal(Number(eggs.value),n);assert.equal(caisses.disabled,true)}
 eggs.value='500';change('caisses');caisses.value='17';loose.value='12';change('eggs');assert.equal(eggs.value,'522');change('caisses');assert.equal(caisses.value,'17');assert.equal(loose.value,'12');
 assert.equal(loose.required,false);loose.value='';change('eggs');assert.equal(eggs.value,'510');change('caisses');assert.equal(loose.value,'0');loose.value='12';
 const inputs=root.querySelectorAll('input');for(const i of inputs)if(i.type==='number'&&!i.name)i.value='0';
 const submit=()=>root.querySelector('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
 loose.value='30';submit();assert.equal(requests.length,0);
 loose.value='12';submit();for(let i=0;i<50&&!requests.length;i++)await new Promise(r=>setTimeout(r,10));assert.equal(requests.length,1);assert.equal(requests[0].eggs,522);assert.equal(Object.hasOwn(requests[0],'caisses'),false);
 }finally{globalThis.document=originalDocument;globalThis.fetch=originalFetch;dom.window.close()}
});
