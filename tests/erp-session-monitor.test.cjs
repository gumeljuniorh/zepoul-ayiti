const test=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../cloudflare-staging/erp-entry.mjs'),'utf8').replace(/^import .*;\n/gm,'').replace(/start\(\)\.catch\(failed\);\s*$/,'globalThis.started=start().catch(failed);');
const active={success:true,active:true,passkeys:true,expires:Date.now()/1000+3600};const inactive={success:true,active:false,passkeys:true};
function fixture(){let state=active, mounts=0, pending, logout, headers, navigated; const timers=new Map();let count=0,reads=0;const root={textContent:'',children:[],replaceChildren(...x){this.children=x;this.textContent=x.map(i=>i.textContent).join(' ')}};function el(){return {textContent:'',append(...x){this.textContent+=x.map(i=>i.textContent).join(' ')}}};const context=vm.createContext({Date,document:{getElementById:()=>root,createElement:el,querySelector:()=>({addEventListener:(name,fn)=>logout=fn})},fetch:async()=>{reads++;if(pending)return pending;if(state instanceof Error)throw state;return {ok:true,json:async()=>state}},mountERP:async(r,o)=>{mounts++;headers=o.getWriteHeaders;r.textContent='ERP';},mountKeys(){},securityPanel(){},keyRequest:async()=>{},location:{assign:x=>navigated=x},setTimeout:(fn,ms)=>{timers.set(++count,{fn,ms});return count},clearTimeout:id=>timers.delete(id)});vm.runInContext(source,context);return {root,timers,context,reads:()=>reads,setState:s=>state=s,mounts:()=>mounts,headers:()=>headers,logout:()=>logout({preventDefault(){}}),navigated:()=>navigated,hold:()=>{let resolve;pending=new Promise(r=>resolve=r);return s=>{pending=null;resolve({ok:true,json:async()=>s})}},tick:()=>{assert.equal(timers.size,1);const [id,t]=[...timers][0];timers.delete(id);return t.fn()}}}
test('active session preserves form after repeated checks',async()=>{const f=fixture();await f.context.started;f.root.textContent='unsaved form';for(let i=0;i<16;i++)await f.tick();assert.equal(f.mounts(),1);assert.equal(f.root.textContent,'unsaved form');assert.equal(f.timers.size,1)});
test('revoked or expired session clears ERP',async()=>{const f=fixture();await f.context.started;f.setState(inactive);await f.tick();assert.match(f.root.textContent,/Vérification de sécurité/);assert.equal(f.timers.size,0)});
test('temporary network failure preserves mounted form but blocks writes until verified',async()=>{const f=fixture();await f.context.started;f.root.textContent='unsaved form';f.setState(Error('network'));await f.tick();assert.equal(f.root.textContent,'unsaved form');assert.equal(f.timers.size,1);await assert.rejects(f.headers()(),/network/);f.setState(active);await f.tick();assert.equal(f.mounts(),1);assert.equal(f.root.textContent,'unsaved form');assert.equal((await f.headers()())['x-erp-write'],'1')});
test('logout invalidates outstanding session check',async()=>{const f=fixture();await f.context.started;const resolve=f.hold();const check=f.tick();await f.logout();resolve(active);await check;assert.equal(f.timers.size,0);assert.equal(f.root.textContent,'Déconnexion…');assert.equal(f.navigated(),'/cdn-cgi/access/logout')});
test('stale write authorization is denied after logout',async()=>{const f=fixture();await f.context.started;const resolve=f.hold();const write=f.headers()();await f.logout();resolve(active);await assert.rejects(write,/Session changed/)});
test('inactive write check clears business UI immediately',async()=>{const f=fixture();await f.context.started;f.setState(inactive);await assert.rejects(f.headers()(),/MFA required/);assert.match(f.root.textContent,/Vérification de sécurité/);assert.equal(f.timers.size,0)});
test('concurrent session checks share one request but later writes reverify',async()=>{const f=fixture();await f.context.started;const resolve=f.hold();const before=f.reads();const periodic=f.tick(),a=f.headers()(),b=f.headers()();assert.equal(f.reads(),before+1);resolve(active);await periodic;assert.equal((await a)['x-erp-write'],'1');assert.equal((await b)['x-erp-write'],'1');await f.headers()();assert.equal(f.reads(),before+2)});
test('logout invalidates every concurrent pending write check',async()=>{const f=fixture();await f.context.started;const resolve=f.hold(),a=f.headers()(),b=f.headers()();await f.logout();resolve(active);await Promise.all([assert.rejects(a,/Session changed/),assert.rejects(b,/Session changed/)]);assert.equal(f.timers.size,0)});

test('only recent trusted foreground activity can request renewal, never idle polling',async()=>{
 const events={},calls=[];
 let now=1000000000000,timer;
 const context=vm.createContext({
  Date:{now:()=>now},document:{getElementById:()=>({}),querySelector:()=>null,addEventListener:(name,fn)=>events[name]=fn},
  fetch:async(url,options)=>{calls.push(options);return {ok:true,json:async()=>({...active,renewable:true,serverTime:now/1000,expires:now/1000+800})}},
  mountERP:async()=>{},securityPanel(){},location:{hash:''},setTimeout:fn=>timer=fn,clearTimeout(){}
 });
 vm.runInContext(source,context);await context.started;
 const tick=async()=>{now+=60000;await timer();return calls.at(-1).method};
 assert.equal(await tick(),undefined);
 events.input({isTrusted:false});assert.equal(await tick(),undefined);
 for(const type of ['input','touchstart','keydown','pointerdown']){
  events[type]({isTrusted:true});assert.equal(await tick(),'POST');
  assert.equal(calls.at(-1).headers['x-erp-activity'],'1');
  assert.equal(await tick(),undefined);
 }
 context.document.hidden=true;events.touchstart({isTrusted:true});assert.equal(await tick(),undefined);
});
test('encrypted draft survives reauthentication in same tab, rejects tampering, isolates users and clears on logout',async()=>{
 const f=fixture();await f.context.started;
 const store={};
 Object.assign(f.context,{crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,sessionStorage:{
  setItem:(k,v)=>store[k]=v,getItem:k=>store[k],removeItem:k=>delete store[k]
 }});
 const a=await f.context.recovery('aa'.repeat(32)),value={recipient:'Private recipient',pending:{id:'unique-id'}};
 await a.write('handover',value);
 const k=Object.keys(store)[0];assert.ok(!store[k].includes('recipient'));
 const b=await f.context.recovery('bb'.repeat(32));assert.equal(await b.read('handover'),null);
 const again=await f.context.recovery('aa'.repeat(32));assert.equal(JSON.stringify(await again.read('handover')),JSON.stringify(value));
 const damaged=JSON.parse(store[k]);damaged[1][0]^=1;store[k]=JSON.stringify(damaged);
 await assert.rejects(again.read('handover'));
 again.clear('handover');assert.equal(await again.read('handover'),null);
 await again.write('order',value);Object.assign(f.context.sessionStorage,store);
 await f.logout();assert.equal(Object.keys(store).length,0);
});

test('lost handover response and remount preserve request ID but require a fresh signature confirmation',async()=>{
 const {JSDOM}=require('node:module').createRequire(process.env.ZEPOUL_ERP_TEST_DEPS||'/tmp/zepoul-erp-ui-tests/package.json')('jsdom');
 const {mountHandover}=await import('../cloudflare-staging/handover-admin.mjs');
 const dom=new JSDOM('<main></main>'),old={document:global.document,FormData:global.FormData,fetch:global.fetch};
 try{
  global.document=dom.window.document;global.FormData=dom.window.FormData;
  const root=document.querySelector('main'),posts=[],headers=async()=>({'x-erp-write':'1'});
  let draft;
  headers.recovery={write:async(k,v)=>{draft=v},read:async()=>draft,clear:()=>draft=null,draftFailure:()=>assert.fail()};
  global.fetch=async(url,o)=>{posts.push(JSON.parse(o.body));if(posts.length===1)throw Error('offline');return Response.json({success:true,handover:{}})};
  const order={id:'order',eggs:60,delivered_eggs:0,customer_name:'Client',invoice_reference:'INV'};
  for(let i=0;i<2;i++){
   mountHandover(root,{order,getWriteHeaders:headers});await new Promise(setImmediate);
   const signed=root.querySelector('[type=checkbox]');
   assert.equal(signed.checked,false);signed.checked=true;
   if(!i)root.querySelector('[name=recipient]').value='Mandataire';
   root.querySelector('form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));await new Promise(setImmediate);
  }
  assert.equal(posts.length,2);assert.ok(posts[0].id);assert.deepEqual(posts[1],posts[0]);assert.equal(posts[1].recipient,'Mandataire');assert.equal(draft,null);
 }finally{Object.assign(global,old);dom.window.close();}
});
