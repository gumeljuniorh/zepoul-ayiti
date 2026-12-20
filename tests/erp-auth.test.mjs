import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {renderCommercial} from '../cloudflare-staging/commercial-admin.mjs';
const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
const {JSDOM}=require('jsdom');
const response=data=>Response.json(data);
async function waitFor(check){for(let i=0;i<50;i++){if(check())return;await new Promise(r=>setTimeout(r,10));}throw Error('UI did not reach expected state');}
function page(){const dom=new JSDOM('<main id="erp"></main>',{url:'https://erp-staging.zepoulayiti.com/erp'});globalThis.document=dom.window.document;return dom;}
test('MFA gate does not load business modules without proof or invent an enrollment',async()=>{
 const dom=page(),calls=[];globalThis.fetch=async url=>{calls.push(url);return response({success:true,active:false,stepUpAvailable:false});};
 await import('../cloudflare-staging/erp-entry.mjs?no-mfa');await waitFor(()=>document.querySelector('h1'));
 assert.match(document.body.textContent,/double authentification/);assert.equal(document.querySelectorAll('input').length,0);assert.deepEqual(calls,['/api/staging/session']);dom.window.close();
});
test('configured TOTP submits the code with CSRF header and mounts only after success',async()=>{
 const dom=page(),requests=[];let active=false;
 globalThis.fetch=async(url,options={})=>{requests.push({url,options});if(url==='/api/staging/step-up'){active=true;return response({success:true});}if(url==='/api/staging/session')return response({success:true,active,stepUpAvailable:true});if(url==='/api/admin/me')return response({success:true,staff:{id:'staging-director',role:'director'},permissions:['commercial.read','commercial.write']});if(url.startsWith('/api/admin/customers'))return response({success:true,rows:[],nextOffset:null});return response({success:false});};
 await import('../cloudflare-staging/erp-entry.mjs?totp');await waitFor(()=>document.querySelector('input'));
 document.querySelector('input').value='123456';document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 await waitFor(()=>document.querySelector('nav'));
 const sent=requests.find(r=>r.url==='/api/staging/step-up');assert.equal(sent.options.headers['x-erp-write'],'1');assert.equal(sent.options.credentials,'same-origin');assert.deepEqual(JSON.parse(sent.options.body),{code:'123456'});
 assert.ok(document.body.textContent.includes('Accueil'));document.querySelector('[data-report=section-sales]').click();await waitFor(()=>[...document.querySelectorAll('.erp-main-panel button')].some(b=>b.textContent==='Clients'));[...document.querySelectorAll('.erp-main-panel button')].find(b=>b.textContent==='Clients').click();await waitFor(()=>document.body.textContent.includes('Créer la fiche client'));assert.ok(document.body.textContent.includes('Créer la fiche client'));dom.window.close();
});
test('customer form creates then edits selected revision, preserving request identity on retry',async()=>{
 const dom=page(),root=document.querySelector('#erp'),requests=[];let rows=[],failOnce=false;
 globalThis.fetch=async(url,options={})=>{if(!options.method)return response({success:true,rows,nextOffset:null});const data=JSON.parse(options.body);requests.push({method:options.method,data,headers:new Headers(options.headers)});if(failOnce){failOnce=false;throw Error('simulated response loss');}rows=[{id:data.id,name:data.name,contact:data.contact,revision:options.method==='PATCH'?data.revision+1:0}];return response({success:true});};
 await renderCommercial(root,'customers',{getWriteHeaders:async()=>({'x-erp-write':'1'})});
 const submit=()=>document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 document.querySelector('input').value='TEST client';submit();await waitFor(()=>document.querySelector('td button'));
 document.querySelector('td button').click();document.querySelector('input').value='TEST revised';failOnce=true;submit();await waitFor(()=>document.body.textContent.includes('Enregistrement non confirmé'));
 submit();await waitFor(()=>document.querySelector('tbody').textContent.includes('TEST revised'));
 assert.deepEqual(requests.map(r=>r.method),['POST','PATCH','PATCH']);assert.equal(requests[1].data.id,requests[0].data.id);assert.equal(requests[1].data.revision,0);assert.equal(requests[1].data.changeId,requests[2].data.changeId);assert.ok(requests.every(r=>r.headers.get('x-erp-write')==='1'));dom.window.close();
});
test('supplier form follows server grants, writes with MFA headers and reloads saved rows',async()=>{
 const {renderWorkspace}=await import('../cloudflare-staging/operations-ui.mjs');
 const dom=page(),root=document.querySelector('main'),rows=[],requests=[];
 globalThis.fetch=async(url,options)=>{
  requests.push({url,options});
  if(options.method==='POST')rows.push({...JSON.parse(options.body),revision:1});
  return response({success:true,rows});
 };
 const headers=async()=>({'x-erp-write':'1'});
 await renderWorkspace(root,'suppliers',new Set(['procurement.read']),headers);
 assert.equal(root.querySelector('button'),null);
 await renderWorkspace(root,'suppliers',new Set(['procurement.read','procurement.write']),headers);
 root.querySelector('button').click();
 root.querySelector('[name=name]').value='Ferme';
 root.querySelector('[name=contact]').value='Contact';
 root.querySelector('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
 await waitFor(()=>root.textContent.includes('Archiver'));
 assert.equal(requests[2].options.headers['x-erp-write'],'1');
 assert.equal(requests[2].url,'/api/admin/operations?action=save');
 assert.match(root.textContent,/Ferme/);
});
test('director explicitly suspends one accountant permission at the current revision',async()=>{
 const {renderWorkspace}=await import('../cloudflare-staging/operations-ui.mjs');
 const dom=page(),root=document.querySelector('main');let saved;
 globalThis.fetch=async(url,options)=>{
  if(options.method==='POST')saved=JSON.parse(options.body);
  return response({success:true,rows:[{role:'accountant',available:['finance.write','payment.approve'],disabled:[],revision:2}]});
 };
 await renderWorkspace(root,'policy',new Set(['staff.manage']),async()=>({'x-erp-write':'1'}));
 root.querySelector('button').click();
 root.querySelector('input[value="payment.approve"]').click();
 root.querySelector('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
 await waitFor(()=>saved);
 assert.deepEqual(saved.disabled,['payment.approve']);
 assert.equal(saved.revision,2);
 assert.equal(saved.role,'accountant');
});
test('missing signed amr offers concrete enrollment without granting business access',async()=>{
 const dom=page(),calls=[];
 const original=globalThis.PublicKeyCredential;
 globalThis.PublicKeyCredential=class {static parseCreationOptionsFromJSON(){} static parseRequestOptionsFromJSON(){} toJSON(){}};
 try{
  globalThis.fetch=async url=>{calls.push(url);return response({success:true,active:false,passkeys:true,director:true,hasKey:false,amr:'missing'})};
  await import('../cloudflare-staging/erp-entry.mjs?enrollment');
  await waitFor(()=>document.querySelector('.key-panel'));
  assert.match(document.body.textContent,/Créer ma clé d’accès/);
  assert.match(document.body.textContent,/sans fournir le champ amr/);
  assert.doesNotMatch(document.body.textContent,/Vérifier à nouveau/);
  assert.deepEqual(calls,['/api/staging/session']);
 }finally{globalThis.PublicKeyCredential=original;dom.window.close()}
});

test('supplier editor preserves optional profile and filters directory by status',async()=>{
 const {renderWorkspace}=await import('../cloudflare-staging/operations-ui.mjs');const dom=page(),root=document.querySelector('main'),calls=[];
 const row={id:'supplier-1',name:'Ferme',contact:'Contact',revision:1,archived:0,profile:{phone:'555-0100',currency:'DOP'}};
 globalThis.fetch=async(url,options={})=>{calls.push({url,options});return response({success:true,rows:[row],nextOffset:null})};
 await renderWorkspace(root,'suppliers',new Set(['procurement.read','procurement.write']),async()=>({'x-erp-write':'1'}));
 assert.match(root.textContent,/555-0100/);[...root.querySelectorAll('button')].find(b=>b.textContent==='Modifier').click();
 assert.equal(root.querySelector('[name=profile_phone]').value,'555-0100');assert.equal(root.querySelector('[name=profile_currency]').value,'DOP');
 root.querySelector('[name=profile_email]').value='test@example.com';root.querySelector('[name=profile_phone]').closest('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
 await waitFor(()=>calls.some(c=>c.options.method==='POST'));assert.equal(JSON.parse(calls.find(c=>c.options.method==='POST').options.body).profile.email,'test@example.com');
 await waitFor(()=>!root.querySelector('[name=profile_phone]'));const search=root.querySelector('[name=supplier_search]');search.value='Ferme & 100%';root.querySelector('[name=supplier_state]').value='archived';search.closest('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
 await waitFor(()=>calls.some(c=>c.url.includes('state=archived')));assert.match(calls.at(-1).url,/q=Ferme\+%26\+100%25/);dom.window.close();
});
