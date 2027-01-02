import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {securityPanel} from '../cloudflare-staging/passkeys-ui.mjs';
const {JSDOM}=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json')('jsdom');

test('Direction monitoring needs explicit capability and never invents recovery evidence',async()=>{
 const dom=new JSDOM('<main></main>'),doc=globalThis.document,original=globalThis.fetch;
 try{
  globalThis.document=dom.window.document;
  const root=document.querySelector('main');
  securityPanel(root,{director:true});
  assert.equal(root.querySelectorAll('details').length,1);
  root.replaceChildren();
  securityPanel(root,{director:true,securityMonitor:true});
  const panel=root.lastElementChild;
  assert.equal(panel.querySelector('summary').textContent,'Sécurité et surveillance');
  globalThis.fetch=async url=>{
   assert.equal(url,'/api/admin/security');
   return Response.json({success:true,rows:[],evidence:{},incidents:[{severity:'critical',code:'integrity_failure',at:100}]});
  };
  await panel.querySelector('button').onclick();
  assert.match(panel.textContent,/Écart comptable/);
  assert.match(panel.textContent,/Sauvegarde vérifiée · Non documenté/);
  globalThis.fetch=async()=>new Response(null,{status:403});
  await panel.querySelector('button').onclick();
  assert.doesNotMatch(panel.textContent,/Écart comptable/);
 }finally{globalThis.fetch=original;globalThis.document=doc;dom.window.close()}
});
