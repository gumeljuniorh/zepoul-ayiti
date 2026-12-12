import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderWorkspace} from '../cloudflare-staging/operations-ui.mjs';
const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
const {JSDOM}=require('jsdom');
test('individual policy requires write access, reason and explicit capability selection',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'}),doc=globalThis.document,fetcher=globalThis.fetch;globalThis.document=dom.window.document;const posts=[];
 const row={id:'s1',display_name:'Collaborateur',role:'sales',available:['commercial.write'],disabled:[],role_disabled:['commercial.write'],effective_disabled:['commercial.write'],revision:2};
 globalThis.fetch=async(url,options={})=>{if(options.method==='POST'){posts.push({url,body:JSON.parse(options.body)});return Response.json({success:true})}return Response.json({success:true,rows:[row]})};
 try{
 const root=document.querySelector('main'),perms=new Set(['staff.manage']);
 await renderWorkspace(root,'individual-policy',perms,undefined);assert.equal(root.querySelector('button'),null);
 await renderWorkspace(root,'individual-policy',perms,async()=>({'x-erp-write':'1'}));
 assert.match(root.textContent,/Suspensions effectives/);
 const configure=[...root.querySelectorAll('button')].find(b=>b.textContent==='Configurer les droits');configure.click();
 const form=root.querySelector('form'),reason=form.querySelector('input[name=reason]'),check=form.querySelector('input[type=checkbox]');
 assert.equal(reason.required,true);assert.equal(check.checked,true);assert.equal(check.value,'commercial.write');
 reason.value='Restriction temporaire';check.checked=false;
 form.dispatchEvent(new dom.window.Event('submit',{cancelable:true}));for(let i=0;i<50&&!posts.length;i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(posts.length,1);assert.equal(posts[0].url,'/api/admin/operations?action=configure-individual');assert.equal(posts[0].body.id,'s1');assert.equal(posts[0].body.role,'sales');assert.equal(posts[0].body.reason,'Restriction temporaire');assert.deepEqual(posts[0].body.disabled,['commercial.write']);assert.equal(posts[0].body.revision,2);await new Promise(r=>setTimeout(r,10));
 }finally{globalThis.document=doc;globalThis.fetch=fetcher;dom.window.close();}
});
