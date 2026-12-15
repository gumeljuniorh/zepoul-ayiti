import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(process.env.ZEPOUL_BROWSER_TEST_DEPS||'/tmp/zepoul-browser-test/package.json');
const {chromium}=require('playwright-core');
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());
const screens={
 production:{module:'operational-admin',call:"renderOperational(root,'production',{getWriteHeaders:async()=>({}),isDirector:true})",fn:'renderOperational',heading:'Production',required:['Consommation alimentaire et suivi quotidien','Enregistrer une collecte','Alimentation du jour : exception à contrôler. Coût complet non confirmé.']},
 cash:{module:'quotes-admin',call:"renderCashRegister(root,{getWriteHeaders:async()=>({})})",fn:'renderCashRegister',heading:'Caisse · Ouverture et dépôts',required:['État de la caisse','Caisse non ouverte','Ouvrir la caisse']},
 staff:{module:'staff-admin',call:"mountStaff(root,{staffId:'self',getWriteHeaders:async()=>({})})",fn:'mountStaff',heading:'Utilisateurs et permissions',required:['Direction test','Production test','Modifier les accès']},
 verify:{module:'verify-admin',call:"renderVerify(root,{})",fn:'renderVerify',heading:'Zepoul Verify',required:['Vérifier','Comparer un PDF avec l’original','Registre des documents staging']},
 encashments:{module:'encashments-ui',call:"renderEncashments(root,{permissions:new Set()})",fn:'renderEncashments',heading:'Trésorerie · Encaissements',required:['À encaisser','1 facture(s) à contrôler : solde incohérent, exclu des totaux à encaisser.']},
};
test('responsive presentation and critical controls in isolated Chromium fixtures',async()=>{
 const browser=await chromium.launch({executablePath:process.env.ZEPOUL_CHROME,args:['--no-sandbox']});
 try{
 for(const width of [390,768,1280])for(const [key,screen] of Object.entries(screens)){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],writes=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url()),p=u.pathname;
   if(u.hostname!=='erp-fixture.test')return route.abort();
   if(p==='/erp')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/erp-shell.css"></head><body><header class="top"><h1>ZEPOUL AYITI</h1><a>Déconnexion</a></header><main id="erp"><section class="erp-main-panel"><div id="screen"></div></section></main><script type="module">import {'+screen.fn+'} from "/'+screen.module+'.mjs";const root=document.querySelector("#screen");await '+screen.call+';root.dataset.ready="yes";</script></body></html>'});
   if(/^\/[a-z0-9-]+\.(mjs|css)$/.test(p))return route.fulfill({contentType:p.endsWith('.css')?'text/css':'text/javascript',body:readFileSync(new URL('../cloudflare-staging'+p,import.meta.url))});
   if(/^\/verification\/[a-z0-9-]+\.mjs$/.test(p))return route.fulfill({contentType:'text/javascript',body:readFileSync(new URL('..'+p,import.meta.url))});
   if(route.request().method()!=='GET'){writes.push(p);return route.abort();}
   let data={success:true};
   if(p==='/api/admin/production')data={...data,records:[{day:today,active_hens:3000,feed_grams:330000,feed_trace_state:'exception',eggs:2400,saleable_eggs:2400,rejected:0}],collections:[],flock:{current:{after_count:3000},houses:[],lots:[],locations:[],totals:{}}};
   else if(p==='/api/admin/farm-inputs')data={...data,lots:[],issues:[],items:[],suppliers:[],payments:[]};
   else if(p==='/api/admin/cash-register'&&u.searchParams.get('section')==='bank-requests')data={...data,day:today,rows:[],requests:[],sales:false};
   else if(p==='/api/admin/cash-register')data={...data,day:today,book_centimes:4050000,summary:{withdrawn:0,deposited:0,in_transit:0},rows:[],events:[],regularizations:[]};
   else if(p==='/api/admin/staff')data={...data,staff:[{id:'self',display_name:'Direction test',email:'director@example.test',role:'director',active:1},{id:'worker',display_name:'Production test',email:'worker@example.test',role:'production',active:0}]};
   else if(p==='/api/admin/operations')data={...data,mode:u.searchParams.get('mode'),summary:{received_centimes:20000,remaining_centimes:30000,review_count:1},rows:[]};
   else if(p.includes('verify'))data={...data,records:[]};
   else return route.fulfill({status:404,json:{success:false}});
   return route.fulfill({json:data});
  });
  try{
   await page.goto('https://erp-fixture.test/erp');
   await page.locator('#screen[data-ready=yes]').waitFor({timeout:10000});
   await page.getByRole('heading',{name:screen.heading,exact:true}).first().waitFor();
   for(const label of screen.required)assert.ok(await page.getByText(label,{exact:true}).first().isVisible(),key+' '+width+' '+label);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),key+' horizontal overflow at '+width);
   if(key==='production'){await page.getByText('Consommation alimentaire et suivi quotidien',{exact:true}).click();assert.ok(await page.locator('[name=feed_grams]').isVisible());}
   if(key==='staff'){await page.getByText('Modifier les accès',{exact:true}).click();assert.ok(await page.getByRole('button',{name:'Mettre à jour les accès'}).last().isVisible());}
   assert.deepEqual(errors,[],key+' runtime errors');assert.deepEqual(writes,[],key+' unexpected write');
  }finally{await page.close();}
 }
 }finally{await browser.close();}
});
