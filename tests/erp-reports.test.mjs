import test from 'node:test';
import assert from 'node:assert/strict';
import {statementModel,amount} from '../cloudflare-staging/statements.mjs';
const meta={scope:'cumulative',currency:'HTG',success:true,unit:'centimes',certified:false};
const income={revenue_centimes:120,expense_centimes:0,result_centimes:120};
test('Only provisional HTG data with actual amounts',()=>{
 for(const patch of [{rows:[]},{certified:true},{success:false},{unit:'HTG'},{scope:'other'},{currency:'USD'},{rows:[{...income,expense_centimes:null}]}])
  assert.throws(()=>statementModel('income',{...meta,rows:[income],...patch}));
 assert.equal(statementModel('income',{...meta,rows:[income]}).sections[0].rows[1][1],'0,00');
 assert.equal(amount(-1),'-0,01');
 assert.throws(()=>amount(Number.MAX_SAFE_INTEGER+1));
});
test('Trial totals preserve centimes, including long tables',()=>{
 const rows=Array.from({length:65},(_,i)=>({code:String(i),name:'Compte',kind:'Actif',debit_centimes:12345,credit_centimes:12345}));
 const section=statementModel('trial',{...meta,rows}).sections[0];
 assert.deepEqual(section.total.slice(-2),['8 024,25','8 024,25']);
 assert.equal(section.rows.length,65);
});
test('Balance sheet distinguishes zero liabilities and missing amounts',()=>{
 const row={assets_centimes:101,liabilities_centimes:0,equity_including_result_centimes:101};
 assert.equal(statementModel('balance',{...meta,rows:[row]}).sections[0].total[1],'1,01');
 assert.throws(()=>statementModel('balance',{...meta,rows:[{...row,assets_centimes:null}]}));
});
