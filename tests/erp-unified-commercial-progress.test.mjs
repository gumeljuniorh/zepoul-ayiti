import test from 'node:test';
import assert from 'node:assert/strict';
import {commercialProgress} from '../cloudflare-staging/operations-ui.mjs';
const order={status:'confirmed',eggs:900,delivered_eggs:0,balance_due:1800000,invoice_authentication:'pending'};
test('confirmed unpaid order remains at payment',()=>assert.deepEqual(commercialProgress(order),['done','current','pending','pending']));
test('full payment is not documentary authentication or physical release',()=>assert.deepEqual(commercialProgress({...order,balance_due:0}),['done','done','current','pending']));
test('authenticated invoice is not physical release',()=>assert.deepEqual(commercialProgress({...order,balance_due:0,invoice_authentication:'valid'}),['done','done','done','current']));
test('only full recorded physical delivery marks release complete',()=>{assert.equal(commercialProgress({...order,balance_due:0,invoice_authentication:'valid',delivered_eggs:899})[3],'current');assert.equal(commercialProgress({...order,status:'fulfilled',balance_due:0,invoice_authentication:'valid',delivered_eggs:900})[3],'done')});
test('cancelled and unknown records do not present a completed workflow',()=>{assert.deepEqual(commercialProgress({...order,status:'cancelled'}),['pending','pending','pending','pending']);assert.deepEqual(commercialProgress({}),['current','pending','pending','pending'])});
