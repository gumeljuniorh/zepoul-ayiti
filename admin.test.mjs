import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const js=readFileSync(new URL('./admin.js',import.meta.url),'utf8');
const html=readFileSync(new URL('./admin.html',import.meta.url),'utf8');
function load(){
  const document={addEventListener(){}};
  const ctx=vm.createContext({document,URLSearchParams,Intl,Date,Number});
  vm.runInContext(js.replace(/\}\)\(\);\s*$/, 'globalThis.testApi={parseApiResponse,state};})();'),ctx);
  return ctx.testApi;
}
test('rejects malformed and unsuccessful responses instead of reporting empty success',async()=>{
 const {parseApiResponse}=load();
 for(const data of [{},null,{success:false}])await assert.rejects(parseApiResponse({ok:true,status:200,json:async()=>data}));
 await assert.rejects(parseApiResponse({ok:true,status:200,json:async()=>{throw Error('not JSON')}}));
 await assert.rejects(parseApiResponse({ok:false,status:403,json:async()=>({success:true})}),e=>e.status===403);
 await assert.rejects(parseApiResponse({ok:false,status:403,json:async()=>null}),e=>e.status===403);
 assert.equal((await parseApiResponse({ok:true,status:200,json:async()=>({success:true,quotes:[]})})).success,true);
});
test('preserves commercial and technical references and frequency-neutral volume',()=>{
 assert(!js.includes('cartons / semaine'));
 assert(js.includes('Quantité (cartons)'));
 assert(js.includes('quote.reference || quote.quoteId'));
 assert(js.includes('quoteId: form.elements.quoteId.value'));
 assert(js.includes('state.reloadPending = true'));
 assert(js.includes('await loadQuotes(); }'));
 assert(js.includes('invalid_quotes_response'));
 assert(html.includes('admin.js?v=20261209-admin-validation2'));
});
test('stock publication validation and spreadsheet formula guard retained',()=>{
 assert(js.includes('form.elements.published.checked && cartons === null'));
 assert(js.includes('Prevent spreadsheet formula execution'));
 assert(js.includes('Référence commerciale'));
 assert(html.includes('data-stock-form hidden'));
});
