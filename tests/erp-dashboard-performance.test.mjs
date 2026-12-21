import test from 'node:test';
import assert from 'node:assert/strict';
import {dashboardSupplement} from '../cloudflare-staging/dashboard.mjs';

const response=v=>({ok:true,json:async()=>v});
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());
const modules=new Set(['farm-inputs']);
const today={day,eggs:123};
const stock={success:true,items:[{id:'synthetic'}]};
test('dashboard: independent reads start together without waiting for either',async()=>{
 const started=[],pending=new Map(),signal=new AbortController().signal;
 const fetcher=(path,options)=>{started.push(path);assert.equal(options.cache,'no-store');assert.equal(options.credentials,'same-origin');assert.equal(options.signal,signal);return new Promise(resolve=>pending.set(path,resolve));};
 const work=dashboardSupplement({}, {modules,canReadProduction:true,signal,fetcher});
 assert.deepEqual(started,['/api/admin/production','/api/admin/farm-inputs?view=dashboard']);
 pending.get('/api/admin/farm-inputs?view=dashboard')(response(stock));
 pending.get('/api/admin/production')(response({success:true,records:[today]}));
 const result=await work;
 assert.deepEqual(result,{daily:today,depot:stock,procurement:stock});
 assert.equal(started.length,2);
});
test('dashboard: permission scope, supplied daily data, fallback and abort remain intact',async()=>{
 let calls=[];
 const fetcher=async path=>{calls.push(path);return path.endsWith('?view=depot')?response(stock):{ok:false};};
 assert.deepEqual(await dashboardSupplement({today},{modules,canReadProduction:true,fetcher}),{daily:today,depot:stock,procurement:null});
 assert.deepEqual(calls,['/api/admin/farm-inputs?view=dashboard','/api/admin/farm-inputs?view=depot']);
 calls=[];
 assert.deepEqual(await dashboardSupplement({},{canReadProduction:false,fetcher}),{daily:null,depot:null,procurement:null});
 assert.deepEqual(calls,[]);
 const controller=new AbortController();controller.abort();
 assert.deepEqual(await dashboardSupplement({},{modules,canReadProduction:true,signal:controller.signal,fetcher}),{daily:null,depot:null,procurement:null});
 assert.deepEqual(calls,[]);
});
