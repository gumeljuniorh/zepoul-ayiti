import test from 'node:test';
import assert from 'node:assert/strict';
import {sections,workspaceEntry,canonicalSection} from '../cloudflare-staging/erp-admin.mjs';
const permissions=(...keys)=>new Set(keys);
const modules=(...keys)=>new Map(keys.map(k=>[k,{}]));
test('all 38 non-dashboard operations are uniquely owned by seven workspaces',()=>{assert.equal(sections.length,7);const keys=sections.flatMap(s=>s[2]);assert.equal(keys.length,38);assert.equal(new Set(keys).size,38);assert.ok(keys.includes('handover'));assert.ok(keys.includes('cash-register'));assert.ok(keys.includes('verify'));});
test('commercial entry uses only granted modules and distinguishes read-only access',()=>{const m=modules('quotes','manage-orders','orders');assert.equal(workspaceEntry('sales',m,permissions('commercial.write')),'quotes');assert.equal(workspaceEntry('sales',m,permissions('commercial.read')),'manage-orders');assert.equal(workspaceEntry('sales',modules('handover'),permissions('handover.write')),'handover');assert.equal(workspaceEntry('sales',modules('production'),permissions()),null);});
test('legacy workspace links resolve without reintroducing navigation groups',()=>{assert.equal(canonicalSection('section-procurement'),'section-stocks');assert.equal(canonicalSection('section-delivery'),'section-sales');assert.equal(canonicalSection('section-personnel'),'section-administration');assert.equal(canonicalSection('manage-orders'),'manage-orders');assert.equal(canonicalSection('section-settings'),'section-settings');});
test('section entry never grants an operation not supplied by permission filtering',()=>{for(const [id,,keys] of sections){for(const k of keys)assert.equal(workspaceEntry(id,modules(k),permissions()),k);assert.equal(workspaceEntry(id,modules(),permissions()),null);}});
