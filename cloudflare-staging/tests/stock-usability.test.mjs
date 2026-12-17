import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {workspaces} from '../erp-workspaces.mjs';
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.value='';this.textContent='';this.listeners={};this.classList={add:()=>{}};}
 append(...nodes){for(const n of nodes){n.remove();n.parentElement=this;this.children.push(n)}}
 prepend(...nodes){for(const n of [...nodes].reverse()){n.remove();n.parentElement=this;this.children.unshift(n)}}
 replaceChildren(...nodes){for(const n of this.children)n.parentElement=null;this.children=[];this.append(...nodes)}
 remove(){if(this.parentElement){const p=this.parentElement;p.children=p.children.filter(n=>n!==this);this.parentElement=null}}
 querySelectorAll(tag){return this.children.flatMap(walk).filter(n=>n.tag===tag)}
 setAttribute(k,v){this[k]=v}
 addEventListener(k,v){this.listeners[k]=v}
 createTHead(){const n=new Node('thead');this.append(n);return n}
 createTBody(){const n=new Node('tbody');this.append(n);return n}
 insertRow(){const n=new Node('tr');this.append(n);return n}
 insertCell(){const n=new Node('td');this.append(n);return n}
}
const walk=n=>[n,...n.children.flatMap(walk)];
const source=(name,entry,fetch)=>runInNewContext(readFileSync(new URL('../'+name,import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'')+'\n'+entry,{workspaces,document:{createElement:tag=>new Node(tag)},fetch,Response,URLSearchParams,Intl,Date,console,commercialCaisses:n=>String(n),renderDepotSummary:root=>root.append(new Node('details')),renderProductionHealth:root=>root.append(new Node('section')),reservationSettings:async()=>{},renderOfficialMarks:async()=>{},composeAuthenticatedPdf:()=>{throw Error('unexpected composition')}});
test('inventory prioritizes current availability independently of the period; no write on navigation',async()=>{
 const root=new Node('div'),calls=[];
 const data={success:true,from:'2026-12-01',to:'2026-12-15',current:{physical_eggs:900,reserved_eggs:300,available_eggs:600},records:[{day:'2026-12-15',opening:800,entries:100,exits:0,closing:900,collected:100,rejected:0}]};
 const render=source('operational-admin.mjs','renderInventoryHistory',async(url,options)=>{calls.push({url,method:options.method||'GET'});return Response.json(data)});
 await render(root);
 const text=walk(root).map(n=>n.textContent);
 assert.ok(text.includes('Disponible à la vente'));assert.ok(text.indexOf('Disponible à la vente')<text.indexOf('Bilan de la période'));
 assert.ok(text.some(t=>t.includes('600 œufs')));assert.ok(text.some(t=>t.includes('900 œufs')));
 assert.equal(calls.length,2);assert.ok(calls.every(c=>c.method==='GET'));assert.ok(calls.some(c=>c.url==='/api/admin/farm-inputs?view=depot'));assert.ok(calls.some(c=>c.url.startsWith('/api/admin/inventory?')));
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

test('production distinguishes unrecorded feed from confirmed zero and displays actual kilograms; GET only',async()=>{
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());
 for(const [active,grams,expected] of [[null,0,'Non saisi'],[3000,0,'0 kg'],[3000,330000,'330 kg']]){
  const root=new Node('div'),calls=[],row={day:today,active_hens:active,feed_grams:grams,eggs:2400,rejected:0,saleable_eggs:2400,collection_count:1};
  const render=source('operational-admin.mjs','renderOperational',async(url,options)=>{calls.push(options.method||'GET');return Response.json(url.includes('farm-inputs')?{success:true,lots:[],issues:[]}:{success:true,records:[row],collections:[],flock:{current:{after_count:3000},totals:{}}})});
  await render(root,'production');
  const labels=walk(root),label=labels.find(n=>n.textContent==='Aliments consommés');assert.ok(label);
  assert.equal(label.parentElement.children[1].textContent,expected);
  const history=labels.find(n=>n.textContent==='Historique quotidien de production');assert.ok(history);assert.notEqual(history.parentElement.open,true);
  assert.deepEqual(calls,['GET','GET','GET']);assert.equal(labels.filter(n=>n.tag==='form').length,0);
 }
});

test('cash register shows correct daily state and distinguishes absent physical count; no write',async()=>{
 const base={success:true,day:'2026-12-15',book_centimes:4050000,summary:{withdrawn:0,deposited:0,in_transit:0},rows:[],events:[],regularizations:[]};
 for(const [extra,expected,count] of [[{},'Caisse non ouverte','Non renseigné'],[{unclosedDay:'2026-12-14'},'Clôture précédente manquante','Non renseigné'],[{open:{counted_centimes:100},expected_physical_centimes:0},'Caisse ouverte','0,00'],[{open:{counted_centimes:100},close:{counted_centimes:200}},'Caisse clôturée','2,00']]){
  const root=new Node('div'),calls=[];
  const render=source('quotes-admin.mjs','renderCashRegister',async(url,options)=>{calls.push(options.method||'GET');return Response.json({...base,...extra})});
  await render(root);
  const labels=walk(root),state=labels.find(n=>n.textContent==='État de la caisse');assert.equal(state.parentElement.children[1].textContent,expected);
  const amount=labels.find(n=>['Espèces à la clôture','Espèces attendues','Comptage du jour'].includes(n.textContent));assert.ok(amount.parentElement.children[1].textContent.includes(count));
  assert.deepEqual(calls,['GET']);assert.ok(!labels.some(n=>n.textContent==='Ouvrir la caisse'));
 }
});
test('commercial summary presents amounts without inventing a balance',()=>{
 const render=source('operations-ui.mjs','orderAmounts',()=>{throw Error('unexpected fetch')});
 const dl=render({total_centimes:50000,advance_centimes:0,balance_due:null});
 assert.deepEqual(dl.children.filter(x=>x.tag==='dt').map(x=>x.textContent),['Montant total','Avance enregistrée','Solde restant dû']);
 assert.equal(dl.children.at(-1).textContent,'Non renseigné');
 assert.ok(dl.children[3].textContent.includes('0,00'));
});

test('staff overview exposes identities and account status while edit forms are closed; own account is locked',async()=>{
 const root=new Node('div'),calls=[],staff=[{id:'self',display_name:'Direction test',email:'director@example.test',role:'director',active:1},{id:'worker',display_name:'Production test',email:'worker@example.test',role:'production',active:0}];
 const render=source('staff-admin.mjs','mountStaff',async(url,options)=>{calls.push(options.method||'GET');return Response.json({success:true,staff})});
 await render(root,{staffId:'self',getWriteHeaders:async()=>{throw Error('unexpected write')}});
 const labels=walk(root);assert.ok(labels.some(n=>n.textContent==='Direction test'));assert.ok(labels.some(n=>n.textContent==='Production · Compte désactivé'));
 const own=labels.find(n=>n.textContent==='Consulter les accès');assert.ok(own);assert.notEqual(own.parentElement.open,true);assert.ok(walk(own.parentElement).find(n=>n.textContent==='Mettre à jour les accès').disabled);
 const edit=labels.find(n=>n.textContent==='Modifier les accès');assert.ok(edit);assert.notEqual(edit.parentElement.open,true);assert.equal(walk(edit.parentElement).find(n=>n.textContent==='Mettre à jour les accès').disabled,false);
 assert.deepEqual(calls,['GET']);
});
test('settings current tariff and validity are visible while edit form remains collapsed',async()=>{
 const root=new Node('div'),calls=[];
 const render=source('settings-admin.mjs','renderSettings',async(url,options)=>{calls.push(options.method||'GET');return Response.json({success:true,defaults:{revision:1,quotePriceCentimes:50000,verifyMonths:6}})});
 await render(root);
 const labels=walk(root);assert.ok(labels.some(n=>n.textContent.includes('500.00 HTG · Vérification par défaut : 6 mois')));
 const edit=labels.find(n=>n.textContent==='Modifier le tarif et la durée de vérification');assert.ok(edit);assert.notEqual(edit.parentElement.open,true);
 assert.ok(labels.find(n=>n.textContent==='Appliquer les paramètres').disabled);assert.deepEqual(calls,['GET']);
});


test('production and input stock reads start together without waiting for production response',async()=>{
 const root=new Node('div'),calls=[];let release;
 const production=new Promise(resolve=>{release=resolve});
 const render=source('operational-admin.mjs','renderOperational',async(url,options)=>{
  calls.push(url);assert.equal(options.method||'GET','GET');
  if(url==='/api/admin/production')return production;
  if(url==='/api/admin/farm-inputs?view=production')return Response.json({success:true,items:[],lots:[],issues:[]});
  if(url==='/api/admin/production?action=feed-plan')return Response.json({success:true,rows:[],policies:[],totalGrams:null,actualGrams:null});
  throw Error('unexpected request');
 });
 const rendering=render(root,'production');
 try{assert.deepEqual(calls,['/api/admin/production','/api/admin/farm-inputs?view=production','/api/admin/production?action=feed-plan']);}
 finally{release(Response.json({success:true,records:[],collections:[],flock:{current:{after_count:3000},totals:{}}}));await rendering;}
 assert.ok(walk(root).some(n=>n.textContent==='Aliments consommés'));
});
