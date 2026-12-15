import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.value='';this.textContent='';this.listeners={};this.classList={add:()=>{}};}
 append(...nodes){for(const n of nodes){n.remove();n.parentElement=this;this.children.push(n)}}
 prepend(...nodes){for(const n of [...nodes].reverse()){n.remove();n.parentElement=this;this.children.unshift(n)}}
 replaceChildren(...nodes){for(const n of this.children)n.parentElement=null;this.children=[];this.append(...nodes)}
 remove(){if(this.parentElement){const p=this.parentElement;p.children=p.children.filter(n=>n!==this);this.parentElement=null}}
 setAttribute(k,v){this[k]=v}
 addEventListener(k,v){this.listeners[k]=v}
 createTHead(){const n=new Node('thead');this.append(n);return n}
 createTBody(){const n=new Node('tbody');this.append(n);return n}
 insertRow(){const n=new Node('tr');this.append(n);return n}
 insertCell(){const n=new Node('td');this.append(n);return n}
}
const walk=n=>[n,...n.children.flatMap(walk)];
const source=(name,entry,fetch)=>runInNewContext(readFileSync(new URL('../'+name,import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'')+'\n'+entry,{document:{createElement:tag=>new Node(tag)},fetch,Response,URLSearchParams,Intl,Date,console,commercialCaisses:n=>String(n)});
test('inventory prioritizes current availability independently of the period; no write on navigation',async()=>{
 const root=new Node('div'),calls=[];
 const data={success:true,from:'2026-12-01',to:'2026-12-15',current:{physical_eggs:900,reserved_eggs:300,available_eggs:600},records:[{day:'2026-12-15',opening:800,entries:100,exits:0,closing:900,collected:100,rejected:0}]};
 const render=source('operational-admin.mjs','renderInventoryHistory',async(url,options)=>{calls.push({url,method:options.method||'GET'});return Response.json(data)});
 await render(root);
 const text=walk(root).map(n=>n.textContent);
 assert.ok(text.includes('Disponible à la vente'));assert.ok(text.indexOf('Disponible à la vente')<text.indexOf('Bilan de la période'));
 assert.ok(text.some(t=>t.includes('600 œufs')));assert.ok(text.some(t=>t.includes('900 œufs')));
 assert.equal(calls.length,1);assert.equal(calls[0].method,'GET');
});
test('depot category, accent-insensitive search and alert filters are local and leave records intact',async()=>{
 const root=new Node('div'),calls=[];
 const data={success:true,items:[{id:'a',name:'Aliment pondeuse',category:'feed',unit:'kg',on_hand_milli:10000,expired_milli:0,threshold_milli:1000},{id:'b',name:'Médicament',category:'medicine',unit:'dose',on_hand_milli:1000,expired_milli:1000,threshold_milli:1000}],lots:[],suppliers:[],issues:[],payments:[]};
 const before=JSON.stringify(data);
 const render=source('farm-inputs.mjs','renderFarmInputs',async(url,options)=>{calls.push({url,method:options.method||'GET'});return Response.json(data)});
 await render(root,{permissions:new Set(['stock.read'])});
 const tableRows=()=>walk(root).filter(n=>n.tag==='td').map(n=>n.textContent);
 assert.ok(tableRows().includes('Aliment pondeuse'));assert.ok(tableRows().includes('Médicament'));
 const search=walk(root).find(n=>n['aria-label']==='Rechercher un article');search.value='medicament';search.listeners.input();
 assert.ok(tableRows().includes('Médicament'));assert.ok(!tableRows().includes('Aliment pondeuse'));
 search.value='';search.listeners.input();
 const selects=walk(root).filter(n=>n.tag==='select');const alert=selects.find(n=>n.children.some(o=>o.value==='low'));
 alert.value='low';alert.listeners.change();assert.ok(tableRows().includes('Médicament'));assert.ok(!tableRows().includes('Aliment pondeuse'));
 assert.equal(calls.length,1);assert.equal(calls[0].method,'GET');assert.equal(JSON.stringify(data),before);
 assert.equal(walk(root).filter(n=>n.tag==='form').length,0);
});
