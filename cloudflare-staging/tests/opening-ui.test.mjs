import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
// Exercises the actual DOM construction and event handlers with a minimal DOM adapter.
// Browser layout, CSS and authentication still need a smoke test on staging.
const source=readFileSync(new URL('../accounting-workspace.mjs',import.meta.url),'utf8').replace(/^import .*;\n/gm,'').replace(/^export /gm,'');
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.value='';this.textContent='';this.isConnected=true;}
 append(...xs){for(const x of xs){x.remove();this.children.push(x);x.parentElement=this;}}
 prepend(...xs){for(const x of xs.reverse()){x.remove();this.children.unshift(x);x.parentElement=this;}}
 replaceChildren(...xs){for(const x of this.children)x.parentElement=null;this.children=[];this.append(...xs);}
 remove(){if(this.parentElement){const p=this.parentElement;p.children=p.children.filter(x=>x!==this);this.parentElement=null;}}
 setAttribute(k,v){this[k]=v;}
 createTHead(){const n=new Node('thead');this.append(n);return n;}
 createTBody(){const n=new Node('tbody');this.append(n);return n;}
 insertRow(){const n=new Node('tr');this.append(n);return n;}
 insertCell(){const n=new Node('td');this.append(n);return n;}
 addEventListener(){}
 focus(){}
 scrollIntoView(){}
 querySelector(tag){return this.children.flatMap(walk).find(n=>n.tag===tag);}
}
const walk=n=>[n,...n.children.flatMap(walk)];
const matches=(root,tag)=>walk(root).filter(n=>n.tag===tag);
const button=(root,label)=>matches(root,'button').find(n=>n.textContent===label);
const next=()=>new Promise(resolve=>setImmediate(resolve));
const date='2026-12-14';
const basic={currency:'HTG',original:'10000',htg_centimes:1000000,rate:'',actual_htg:'',fx_source:''};
const draft={day:date,gross:1000000,funding:1000000,prior:0,issues:[],ready:true,assets:[{...basic,id:'asset',label:'Équipement synthétique',account_code:'152',service_day:date,useful_months_input:'60',residual:'0',prior_centimes:0,evidence_ref:'fixture-asset'}],contributions:[{...basic,id:'capital',name:'Investisseur synthétique',day:date,classification:'capital',evidence_ref:'fixture-capital'}]};
async function setup(state, director=true){
 const root=new Node('div'),calls=[];
 const fetch=async (url,options={})=>{
  if(options.method==='POST'){const p=JSON.parse(options.body);calls.push(p);state.revision++;if(p.action==='save')state.draft=draft;if(p.action==='post'){state.posted={id:'posted'};state.canWrite=false;}return Response.json({success:true},{status:201});}
  return Response.json({...state,success:true,day:date});
 };
 const mount=runInNewContext(source+'\nmountOpeningBalances;', {document:{createElement:tag=>new Node(tag)},fetch,Headers,Response,crypto,confirm:()=>true,Intl,Date});
 await mount(root,{isDirector:director,getWriteHeaders:async()=>({})});
 return {root,calls};
}
test('saved opening renders two tables and no editor until explicit Director modification',async()=>{
 const {root,calls}=await setup({draft,posted:null,canWrite:true,revision:3});
 assert.equal(matches(root,'table').length,2);assert.equal(matches(root,'form').length,0);assert.equal(matches(root,'fieldset').length,0);
 assert.ok(matches(root,'p').some(n=>n.textContent.includes('Lecture seule')));
 button(root,'Modifier le brouillon').onclick();
 assert.equal(matches(root,'form').length,1);assert.equal(matches(root,'table').length,0);assert.equal(matches(root,'fieldset').length,2);
 assert.equal(button(root,'Valider et comptabiliser'),undefined);
 button(root,'Annuler les modifications').onclick();await next();
 assert.equal(matches(root,'table').length,2);assert.equal(matches(root,'form').length,0);assert.equal(calls.length,0);
 button(root,'Modifier le brouillon').onclick();await matches(root,'form')[0].onsubmit({preventDefault(){}});
 assert.equal(calls[0].action,'save');assert.equal(calls[0].day,date);assert.equal(matches(root,'form').length,0);assert.equal(matches(root,'table').length,2);
});
test('posted dossier is locked even if write flag is inconsistent, and readers never get edit controls',async()=>{
 for(const [state,director] of [[{draft,posted:{id:'p'},canWrite:true,revision:4},true],[{draft,posted:null,canWrite:true,revision:3},false]]){
  const {root,calls}=await setup(state,director);
  assert.equal(matches(root,'table').length,2);assert.equal(matches(root,'form').length,0);
  assert.equal(button(root,'Modifier le brouillon'),undefined);assert.equal(button(root,'Valider et comptabiliser'),undefined);assert.equal(calls.length,0);
 }
});
