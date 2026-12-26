import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mountInvestments} from '../cloudflare-staging/investments-ui.mjs';
const require=createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json');
const {JSDOM}=require('jsdom');
const wait=async f=>{for(let i=0;i<100&&!f();i++)await new Promise(r=>setTimeout(r,10));assert.ok(f(),'expected UI state');};
test('investor registration leads directly to subscription, receipt and personal PDF links',async()=>{
 const dom=new JSDOM('<main></main>',{url:'https://erp-staging.zepoulayiti.com/erp'});
 const old={document:globalThis.document,window:globalThis.window,fetch:globalThis.fetch};
 globalThis.document=dom.window.document;globalThis.window=dom.window;
 dom.window.confirm=()=>true;dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
 const root=document.querySelector('main'),writes=[];
 const c={id:'cycle-1',name:'Cycle 1',status:'funding',now:'2026-12-22',deadline:'2026-12-23',start:'2026-12-23',end:'2028-06-23',entries:[],members:[],schedule:[],simulation:[],reviews:[],goal:10000000,raised:0};
 const d={success:true,director:true,testOnly:true,legalLocked:true,today:'2026-12-22',reminders:[],revision:0,ownAvailable:5000000,bank:5000000,reserved:0,cycles:[c],investors:[],events:[],docs:[],voided:[]};
 const doc=kind=>({name:'Investisseur test',investor:'p1',email:'test@example.com',label:kind,kind,ref:kind+'-test',digest:'abc',status:'Projet'});
 globalThis.fetch=async(url,opts={})=>{
  if(opts.method!=='POST')return Response.json(d);
  const p=JSON.parse(opts.body);writes.push(p);assert.equal(p.revision,d.revision++);assert.equal(p.testOnly,true);assert.equal(new Headers(opts.headers).get('x-erp-write'),'1');
  if(p.action==='register'){d.investors.push({id:'p1',name:p.name,email:p.email,status:'active'});d.events.push({id:p.id,person:'p1'});}
  else if(p.action==='subscribe'){assert.ok(['p1','own'].includes(p.person));assert.equal(p.cycle,c.id);c.members.push({id:p.person,pledged:p.amount,received:0,percent:20});if(p.person!=='own')d.docs.push(doc('INV'));}
  else if(p.action==='receive'){assert.ok(['p1','own'].includes(p.person));assert.equal(p.cycle,c.id);c.members.find(m=>m.id===p.person).received+=p.amount;if(p.person!=='own')d.docs.push(doc('RAP'),doc('FIP'));}
  else assert.fail(p.action);
  return Response.json({success:true,id:p.id});
 };
 const button=t=>[...root.querySelectorAll('button')].find(b=>b.textContent===t);
 const own=()=>{button('Investissements').click();button('Nouvel investissement').click();button('Continuer').click()};
 const field=(n,v)=>{const e=root.querySelector('[name="'+n+'"]');assert.ok(e,n);e.value=v;};
 const submit=()=>root.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 try{
  await mountInvestments(root,{tab:'register',getWriteHeaders:async()=>({'x-erp-write':'1'})});
  field('name','Investisseur test');field('email','test@example.com');submit();await wait(()=>button('Ajouter un apport'));
  button('Ajouter un apport').click();assert.equal(root.querySelector('[name=person]').value,'p1');
  field('amount','20000');submit();await wait(()=>root.querySelector('[name=proof]'));
  assert.equal(root.querySelector('[name=person]').value,'p1');field('amount','12000');field('proof','BANK-TEST-1');submit();
  await wait(()=>button('Enregistrer un apport reçu'));
  assert.match(root.textContent,/Reste à verser · 8 000,00 HTG/);
  assert.equal(button('Ajouter un apport'),undefined);
  button('Enregistrer un apport reçu').click();
  assert.equal(root.querySelector('[name=person]').value,'p1');
  assert.equal(root.querySelector('[name=amount]').max,'8000');
  field('amount','8000');field('proof','BANK-TEST-2');submit();
  await wait(()=>root.textContent.includes('Apport intégralement reçu'));
  assert.deepEqual(writes.map(x=>x.action),['register','subscribe','receive','receive']);
  assert.equal(writes[2].amount+writes[3].amount,2000000);assert.ok(root.querySelector('[data-investor-documents] a[href*="RAP-test"]'));
  assert.ok(root.querySelector('[data-investor-documents] a[href*="INV-test"]'));
  assert.match(root.textContent,/Apport intégralement reçu/);
  button('Vue d’ensemble').click();
  own();assert.equal(root.querySelector('[name=person]').value,'own');
  field('amount','50000');submit();await wait(()=>root.querySelector('[name=proof]'));
  assert.equal(root.querySelector('[name=person]').value,'own');field('amount','50000');field('proof','OWN-TEST-1');submit();
  await wait(()=>root.textContent.includes('Apport ZEPOUL AYITI intégralement mobilisé'));
  assert.equal(writes[4].person,'own');assert.equal(writes[5].person,'own');assert.equal(writes[5].amount,5000000);
  assert.equal(d.docs.length,5);assert.ok(d.docs.every(x=>x.investor==='p1'));
  for(const label of ['Versements','Investissements','Vue d’ensemble']){
   button(label).click();assert.equal(root.querySelectorAll('.za-tabs button[aria-pressed]').length,3);
   assert.equal(root.querySelector('[aria-pressed=true]').textContent,label);
  }
  own();
  assert.match(root.textContent,/Capital mobilisé/);assert.equal(root.querySelector('[name=amount]'),null);
  assert.equal(writes.length,6);
  const second={...c,id:'cycle-2',name:'Cycle 2',members:[{id:'own',pledged:100,received:0,percent:0}]};
  d.cycles.push(second);d.ownAvailable=0;
  await mountInvestments(root,{getWriteHeaders:async()=>({'x-erp-write':'1'})});
  own();
  const cycleChoice=root.querySelector('select');cycleChoice.value=second.id;cycleChoice.onchange();
  assert.equal(root.querySelector('[name=person]').value,'own');
  assert.equal(button('Confirmer la mobilisation').disabled,true);
  assert.match(root.textContent,/Aucun fonds propre libre/);
  submit();assert.equal(writes.length,6);
  d.director=false;
  await mountInvestments(root,{tab:'register',getWriteHeaders:async()=>({'x-erp-write':'1'})});
  assert.equal(button('Nouvel investissement'),undefined);
  assert.equal(button('Nouvel investisseur'),undefined);
  assert.equal(root.querySelector('form'),null);
 }finally{Object.assign(globalThis,old);dom.window.close();}
});
