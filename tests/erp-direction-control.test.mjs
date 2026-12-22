import test from 'node:test';
import assert from 'node:assert/strict';
import {supply,commitments,project,alerts} from '../cloudflare-staging/direction-control.mjs';
const d={today:'2026-08-31',cash:20000,debts:[{kind:'Intrants',amount:10000},{kind:'Salaires',amount:100}],salary:100,supplier:10000,tax:0,otherDebt:0,orders:[{amount:500,due:'2026-11-01'}],investments:{cycles:[{profit:200,capital:5000,reserve:700}]}};
const p={cases:100,price:1000,feed:10000,payroll:5000,medicine:0,transport:0,upkeep:0,other:0,variable:500,depreciation:500,hens:8000,works:0,buffer:500};
test('orders, wages, advances and investor capital never debit operating result again',()=>{
 const initial=structuredClone(d),rows=project(d,p);
 assert.equal(rows.length,15);assert.equal(rows[13].until,'2028-02-29');
 assert.equal(rows[1].accounting,34500);assert.equal(rows[1].closing,31700);
 assert.equal(rows[1].breakEven,31);assert.equal(rows[1].eggs,930);
 assert.equal(rows[1].cashCases,39);
 assert.equal(rows[1].fixed.total,15300);assert.equal(rows[4].fixed.total,15800);
 assert.equal(commitments(d,'2026-10-01').reserve,700);
 assert.ok(rows[0].accounting<rows[1].accounting&&rows[2].accounting>rows[1].accounting);
 assert.deepEqual(d,initial);
 assert.equal(project(d,{...p,variable:1000})[1].breakEven,null);
 assert.throws(()=>project(d,{...p,medicine:null}));
 assert.throws(()=>project(d,p,[['Prudent',-101,0]]));
 assert.equal(project({...d,cash:0},{...p,cases:0})[1].need,39500);
});
test('stock projections exclude today, subtract on-order once and do not invent missing costs',()=>{
 const i={available:3000,ordered:1000,threshold:0,history:{'2026-08-31':80000,'2026-08-30':7000,'2026-08-23':3500}};
 const a=supply(i,d.today,7,5,2);
 assert.equal(a.average,1000);assert.equal(a.empty,'2026-09-03');assert.equal(a.need,3000);assert.equal(a.cost,null);
 assert.equal(a.unusual,true);assert.equal(a.change,100);assert.equal(supply({...i,paid:1000,bought:2000},d.today,7,5,2).cost,1500);
 assert.equal(supply({...i,history:{}},d.today).days,null);
 assert.throws(()=>supply(i,d.today,0));
});
test('one alert per exception family and no assumed failure where costs await end of day',()=>{
 const fixture={...d,investments:null,egg:{explained:1,movements:4},costReason:'await_day_end',cashState:{prior_open:1,today_open:0},bankOrigin:[{also_unallocated:2}],stock:[],production:[],imbalances:[],receivables:[],controls:['egg_qty','egg_unvalued','cash_diff','cash_missing','central_open','bank_lines','bank_unallocated'].map(id=>({id,value:2}))};
 const r=alerts(fixture);assert.equal(r.length,5);assert.equal(r.find(x=>x.id==='eggs').level,'En cours');
 assert.equal(r.find(x=>x.id==='cash').target,'cash-register');
 assert.equal(alerts({...fixture,egg:{explained:0}}).find(x=>x.id==='eggs').level,'Bloquant');
});
