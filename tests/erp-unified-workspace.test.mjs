import test from 'node:test';
import assert from 'node:assert/strict';
import {sections,workspaceEntry,canonicalSection} from '../cloudflare-staging/erp-admin.mjs';
const permissions=(...keys)=>new Set(keys);
const modules=(...keys)=>new Map(keys.map(k=>[k,{}]));
test('all 40 non-dashboard operations are uniquely owned by nine workspaces',()=>{assert.equal(sections.length,9);const keys=sections.flatMap(s=>s[2]);assert.equal(keys.length,40);assert.equal(new Set(keys).size,40);assert.deepEqual(sections.find(s=>s[0]==='publications')[2],['publications']);assert.ok(keys.includes('investments'));assert.ok(keys.includes('handover'));assert.ok(keys.includes('cash-register'));assert.ok(keys.includes('verify'));});
test('commercial entry uses only granted modules and distinguishes read-only access',()=>{const m=modules('quotes','manage-orders','orders');assert.equal(workspaceEntry('sales',m,permissions('commercial.write')),'quotes');assert.equal(workspaceEntry('sales',m,permissions('commercial.read')),'manage-orders');assert.equal(workspaceEntry('sales',modules('handover'),permissions('handover.write')),'handover');assert.equal(workspaceEntry('sales',modules('production'),permissions()),null);});
test('legacy workspace links resolve without reintroducing navigation groups',()=>{assert.equal(canonicalSection('section-procurement'),'section-stocks');assert.equal(canonicalSection('section-delivery'),'section-sales');assert.equal(canonicalSection('section-personnel'),'section-administration');assert.equal(canonicalSection('manage-orders'),'manage-orders');assert.equal(canonicalSection('section-settings'),'section-settings');});
test('section entry never grants an operation not supplied by permission filtering',()=>{for(const [id,,keys] of sections){for(const k of keys)assert.equal(workspaceEntry(id,modules(k),permissions()),k);assert.equal(workspaceEntry(id,modules(),permissions()),null);}});

// Permanent architecture invariant: operational cash register belongs only to Ventes.
test('Caisse is permanently owned by Ventes, never Comptabilité',()=>{const sales=sections.find(s=>s[0]==='sales')[2],accounting=sections.find(s=>s[0]==='accounting')[2];for(const key of ['cash-register','cash-lookup','my-cashier']){assert.ok(sales.includes(key));assert.ok(!accounting.includes(key));}assert.equal(canonicalSection('section-cash'),'section-sales');assert.equal(workspaceEntry('sales',modules('cash-register'),permissions()),'cash-register');assert.equal(workspaceEntry('accounting',modules('cash-register'),permissions()),null);});

import {sectionAccessChoices} from '../cloudflare-staging/staff-admin.mjs';
test('native production, stock and delivery rights are not presented as missing additions',()=>{
 for(const base of [['stock.read','production.write'],['stock.read','stock.write'],['handover.write']]){
  const c=sectionAccessChoices({base,read:[],operate:[]},[]);
  assert.equal(c.eligible,false);assert.equal(c.level,'none');assert.match(c.options[0][1],/Droits de base/);
 }
});
test('all operational additions offered by server remain selectable, even with partial native rights',()=>{
 for(const [read,operate] of [[['stock.read'],['production.write']],[['stock.read'],['stock.write']],[[],['handover.write']],[['finance.read'],['finance.write']],[['commercial.read'],['commercial.write']],[['documents.read'],['documents.write']],[['procurement.read'],['procurement.write']],[['personnel.read'],['personnel.write']],[['settings.read'],['settings.write']]]){
  const section={base:[],read,operate},c=sectionAccessChoices(section,[]);
  assert.equal(c.eligible,true);assert.equal(c.level,'none');assert.ok(c.options.some(([v])=>v==='operate'));
  assert.equal(sectionAccessChoices(section,[...read,...operate]).level,'operate');
  if(read.length)assert.equal(sectionAccessChoices(section,read).level,'read');
  const partial=sectionAccessChoices({base:read,read:[],operate},[]);assert.equal(partial.eligible,true);assert.ok(partial.options.some(([v])=>v==='operate'));
 }
 const audit=sectionAccessChoices({base:[],read:['audit.read'],operate:[]},[]);assert.ok(audit.options.some(([v])=>v==='read'));assert.ok(!audit.options.some(([v])=>v==='operate'));
});

 test('stock entry prioritizes single purchase workflow only for authorized procurement writers',()=>{const m=modules('inventory','farm-inputs','farm-depot');assert.equal(workspaceEntry('stocks',m,permissions('procurement.write')),'farm-inputs');assert.equal(workspaceEntry('stocks',m,permissions('stock.read')),'inventory');assert.equal(workspaceEntry('stocks',modules('farm-depot'),permissions('procurement.write')),'farm-depot');});
