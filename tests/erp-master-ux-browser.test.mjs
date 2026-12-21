import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(process.env.ZEPOUL_BROWSER_TEST_DEPS||'/tmp/zepoul-browser-test/package.json');
const {chromium}=require('playwright-core');
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Port-au-Prince'}).format(new Date());
const screens={
 inventory:{module:'operational-admin',call:"renderOperational(root,'inventory')",fn:'renderOperational',heading:'Inventaire général',required:['Disponible à la vente','Stock physique enregistré','Aliment pondeuse test','Médicament test']},
 depot:{module:'farm-inputs',call:"renderFarmInputs(root,{permissions:new Set(['stock.read'])})",fn:'renderFarmInputs',heading:'Stocks et approvisionnements',required:['Dépôt','Cheptel']},
 quotes:{module:'quotes-admin',call:"renderQuotes(root,{canWrite:true})",fn:'renderQuotes',heading:'Devis et commande',required:['Nouveau devis','Rechercher les devis','Aucun devis.']},
 customers:{module:'commercial-admin',call:"renderCommercial(root,'customers',{getWriteHeaders:async()=>({})})",fn:'renderCommercial',heading:'Clients',required:['Nouveau client','Rechercher','Effacer la recherche']},
 invoices:{module:'operational-admin',call:"renderOperational(root,'invoices')",fn:'renderOperational',heading:'Factures',required:['Filtrer','Effacer les filtres']},
 suppliers:{module:'operations-ui',call:"renderWorkspace(root,'suppliers',new Set(['commercial.read']))",fn:'renderWorkspace',heading:'Fournisseurs',required:['Rechercher un fournisseur','Aucun enregistrement.']},
 settings:{module:'settings-admin',call:"renderSettings(root,{})",fn:'renderSettings',heading:'Paramètres',required:['Configuration actuelle','Modifier le tarif et la durée de vérification']},
 statement:{module:'statements',call:"renderStatement(root,'trial')",fn:'renderStatement',heading:'Balance générale',required:['Exporter CSV']},
 accounting:{module:'accounting-workspace',call:"renderAccounting(root,{permissions:new Set(['finance.read'])})",fn:'renderAccounting',heading:'Comptabilité',required:['Vue d’ensemble','Trésorerie','Graphiques financiers et tendances']},
 shell:{module:'erp-admin',call:"mountERP(root,{getWriteHeaders:async()=>({})})",fn:'mountERP',heading:'Production',required:['Achats de poules','Consommation alimentaire et suivi quotidien']},

 production:{module:'operational-admin',call:"renderOperational(root,'production',{getWriteHeaders:async()=>({}),isDirector:true})",fn:'renderOperational',heading:'Production',required:['Consommation alimentaire et suivi quotidien','Enregistrer une collecte','Alimentation du jour : exception à contrôler. Coût complet non confirmé.']},
 cash:{module:'quotes-admin',call:"renderCashRegister(root,{getWriteHeaders:async()=>({})})",fn:'renderCashRegister',heading:'Caisse · Ouverture et dépôts',required:['État de la caisse','Caisse non ouverte','Ouvrir la caisse']},
 staff:{module:'staff-admin',call:"mountStaff(root,{staffId:'self',getWriteHeaders:async()=>({})})",fn:'mountStaff',heading:'Utilisateurs et permissions',required:['Direction test','Production test','Modifier les accès']},
 verify:{module:'verify-admin',call:"renderVerify(root,{})",fn:'renderVerify',heading:'Zepoul Verify',required:['Vérifier','Comparer un PDF avec l’original','Registre des documents staging']},
 encashments:{module:'encashments-ui',call:"renderEncashments(root,{permissions:new Set()})",fn:'renderEncashments',heading:'Trésorerie · Encaissements',required:['À encaisser','1 facture(s) à contrôler : solde incohérent, exclu des totaux à encaisser.']},
};
test('responsive presentation and critical controls in isolated Chromium fixtures',async()=>{
 const browser=await chromium.launch({executablePath:process.env.ZEPOUL_CHROME,args:['--no-sandbox']});
 try{
 for(const width of [360,390,768,1024,1280,1440,1920])for(const [key,screen] of Object.entries(screens)){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],writes=[],reads=[],loadedModules=[];
  page.on('pageerror',e=>errors.push(e.message));let draft=null,revision=0;
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url()),p=u.pathname;
   if(u.hostname!=='erp-fixture.test')return route.abort();
   if(p==='/erp')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="fr"><head><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/erp-shell.css"></head><body><header class="top"><h1>ZEPOUL AYITI</h1><a>Déconnexion</a></header><main id="erp"><section class="erp-main-panel"><div id="screen"></div></section></main><script type="module">import {'+screen.fn+'} from "/'+screen.module+'.mjs";const root=document.querySelector('+JSON.stringify(key==='shell'?'#erp':'#screen')+');await '+screen.call+';root.dataset.ready="yes";</script></body></html>'});
   if(/^\/[a-z0-9-]+\.(mjs|css)$/.test(p)){if(p.endsWith('.mjs'))loadedModules.push(p);return route.fulfill({contentType:p.endsWith('.css')?'text/css':'text/javascript',body:readFileSync(new URL('../cloudflare-staging'+p,import.meta.url))});}
   if(/^\/verification\/[a-z0-9-]+\.mjs$/.test(p))return route.fulfill({contentType:'text/javascript',body:readFileSync(new URL('..'+p,import.meta.url))});
   if(p==='/api/admin/collection-draft'){if(route.request().method()==='POST'){const body=route.request().postDataJSON();if(body.revision!==revision)return route.fulfill({status:409,json:{success:false}});draft=body.draft;revision++;}return route.fulfill({json:{success:true,revision,draft}});}
   if(route.request().method()!=='GET'){writes.push(p);if(key==='shell'&&p==='/api/admin/production'&&route.request().postDataJSON().action==='collection')return route.fulfill({json:{success:true}});return route.abort();}
   if(p.startsWith('/api/admin/'))reads.push(p+u.search);
   let data={success:true};
   if(p==='/api/admin/me')data={...data,staff:{id:'self',role:'director',display_name:'Direction test'},permissions:['stock.read','stock.write','production.write','finance.write','finance.read','commercial.read','commercial.write']};
   else if(p==='/api/admin/inventory')data={...data,from:today.slice(0,7)+'-01',to:today,current:{physical_eggs:900,reserved_eggs:300,available_eggs:600},records:[]};
   else if(p==='/api/admin/quote-draft')data={...data,revision:0,draft:null};
   else if(p==='/api/admin/quotes')data={...data,rows:[],defaultPriceCentimes:50000};
   else if(p==='/api/admin/customers')data={...data,rows:[],nextOffset:null};
   else if(p==='/api/admin/invoices')data={...data,records:[]};
   else if(p==='/api/admin/settings')data={...data,defaults:{revision:1,quotePriceCentimes:50000,verifyMonths:6}};
   else if(p==='/api/admin/dashboard')data={...data,currency:'HTG',current:{physical_eggs:900,reserved_eggs:300,available_eggs:600,available_cartons:20},expense_breakdown:[],trends:[],scope:'selected_period',period:{from:today,to:today},metrics:{revenue_centimes:0,accounted_expense_centimes:0,recorded_result_centimes:0},controls:{}};
   else if(p==='/api/admin/order-policies'&&u.searchParams.get('summary')==='forecast')data={...data,asOf:today,estimateOnly:true,daysRecorded:0,averageSaleableEggs:null,feedAutonomyDays:null};
   else if(p==='/api/admin/order-policies'&&u.searchParams.get('summary')==='alerts')data={...data,asOf:today,readOnly:true,counts:{lowStock:0,expiredLots:0,lateDeliveries:0,supplierPayablesDue:0,missingProduction:0,feedExceptions:0}};
   else if(p==='/api/admin/order-policies'&&u.searchParams.get('summary')==='cost')data={...data,records:[]};
   else if(p==='/api/admin/statements')data={...data,currency:'HTG',rows:[]};
   else if(p==='/api/admin/finance'&&u.searchParams.get('section')==='migration-readiness')data={...data,day:today,blockers:1,reviewCount:0,rows:[{id:'egg_unvalued',label:'Mouvements non valorisés · test',level:'blocker',status:'blocked',value:1}],balances:[],manualGates:['Vérifier le comptage physique']};
   else if(p==='/api/admin/finance')data={...data,from:today.slice(0,7)+'-01',to:today,account:'all',accounts:[],financial:{revenue:0,charges:0,cogs:0},previous:{revenue:0,charges:0},controls:{unvalued_movements:0,pending_postings:0},cashTrends:[],trends:[],expenses:[]};
   else if(p==='/api/admin/production')data={...data,records:[{day:today,active_hens:3000,feed_grams:330000,feed_trace_state:'exception',eggs:2400,saleable_eggs:2400,rejected:0}],collections:[],flock:{current:{after_count:3000},houses:[],lots:[],locations:[],totals:{}}};
   else if(p==='/api/admin/farm-inputs')data={...data,lots:[],issues:[],items:[{id:'feed-test',name:'Aliment pondeuse test',category:'feed',unit:'kg',on_hand_milli:250000,expired_milli:0,threshold_milli:50000},{id:'medicine-test',name:'Médicament test',category:'medicine',unit:'dose',on_hand_milli:20000,expired_milli:0,threshold_milli:5000}],suppliers:[{id:'supplier-1',name:'Ferme test'}],payments:[],flock:{after_count:3000},flockWrite:true,flockCoverage:{unattributed:3000},testFeed:[{id:'test-1',day:today,feed_grams:330000,reviewed_at:'2026-12-15T12:00:00Z'}]};
   else if(p==='/api/admin/cash-register'&&u.searchParams.get('section')==='bank-requests')data={...data,day:today,rows:[],requests:[],sales:false};
   else if(p==='/api/admin/cash-register')data={...data,day:today,book_centimes:4050000,summary:{withdrawn:0,deposited:0,in_transit:0},rows:[],events:[],regularizations:[]};
   else if(p==='/api/admin/staff')data={...data,staff:[{id:'self',display_name:'Direction test',email:'director@example.test',role:'director',active:1},{id:'worker',display_name:'Production test',email:'worker@example.test',role:'production',active:0}]};
   else if(p==='/api/admin/operations')data={...data,mode:u.searchParams.get('mode'),summary:{received_centimes:20000,remaining_centimes:30000,review_count:1},rows:[]};
   else if(p.includes('verify'))data={...data,records:[]};
   else return route.fulfill({status:404,json:{success:false}});
   return route.fulfill({json:data});
  });
  try{
   await page.goto('https://erp-fixture.test/erp'+(key==='shell'?'#production':''));
   await page.locator((key==='shell'?'#erp':'#screen')+'[data-ready=yes]').waitFor({timeout:10000});
   await page.getByRole('heading',{name:screen.heading,exact:true}).first().waitFor();
   if(key==='accounting')assert.deepEqual(await page.locator('.erp-accounting-tabs [role=tab]').allTextContents(),['Vue d’ensemble','Trésorerie','Comptabilité']);
   if(key==='depot')await page.getByText('Registres · Dépôt',{exact:true}).click();
   for(const label of screen.required)assert.ok(await page.getByText(label,{exact:true}).first().isVisible(),key+' '+width+' '+label);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),key+' horizontal overflow at '+width);
   if(key==='customers'){
    const entry=page.locator('details').filter({has:page.getByText('Nouveau client',{exact:true})}).first();
    assert.equal(await entry.getAttribute('open'),null);
    await page.getByText('Nouveau client',{exact:true}).click();
    assert.ok(await page.getByRole('button',{name:'Créer la fiche client'}).isVisible());
    assert.equal(await page.locator('[name=profile_email]').isVisible(),false);
   }
   if(key==='quotes'){
    await page.getByRole('button',{name:'Nouveau devis'}).click();
    assert.ok(await page.locator('[name=caisses]').isVisible());
    assert.equal(await page.getByRole('heading',{name:'Registre des devis'}).isVisible(),false);
    assert.ok(await page.getByRole('heading',{name:'Nouveau devis',exact:true}).isVisible());
    assert.equal(await page.locator('[name=phone]').isVisible(),false);
    await page.getByText('Coordonnées et livraison (facultatif)',{exact:true}).click();
    assert.ok(await page.locator('[name=phone]').isVisible());
    await page.getByRole('button',{name:'Retour',exact:true}).click();
    assert.ok(await page.getByRole('heading',{name:'Registre des devis'}).isVisible());
    assert.equal(await page.locator('[name=caisses]').isVisible(),false);
   }
   if(key==='production'){
    assert.ok(await page.evaluate(()=>document.querySelector('.zp-daily-entry').compareDocumentPosition(document.querySelector('.zp-production-today'))&Node.DOCUMENT_POSITION_FOLLOWING));
    assert.ok(await page.locator('[name=collection_caisses]').isVisible());
    assert.ok(await page.locator('[name=distribution_kg]').isVisible());
    await page.locator('summary').filter({hasText:'Suivi quotidien et alimentation'}).click();
    assert.ok(await page.locator('[name=feed_kg]').isVisible());
    assert.ok(await page.getByText('Mortalité et mouvements du cheptel',{exact:true}).isVisible());
    assert.ok(await page.getByRole('heading',{name:'Santé animale · traitements et vaccinations',exact:true}).isVisible());
    assert.equal(await page.locator('[name=feed_kg]').getAttribute('step'),'0.001');
    await page.locator('[name=collection_caisses]').fill('3');
    await page.locator('[name=feed_kg]').fill('12.5');
    assert.equal(await page.locator('[name=collection_caisses]').inputValue(),'3');
    assert.equal(await page.locator('details[name=zepoul-production-operation]').count(),0);
    assert.ok(await page.getByText('Alimentation du jour : exception à contrôler. Coût complet non confirmé.',{exact:true}).isVisible());
   }
   if(key==='cash'){
    await page.getByRole('button',{name:'Ouvrir la caisse',exact:true}).click();
    assert.ok(await page.evaluate(()=>document.querySelector('.zp-quote-editor').compareDocumentPosition(document.querySelector('.zp-cash-summary'))&Node.DOCUMENT_POSITION_FOLLOWING));
    assert.ok(await page.locator('.zp-quote-editor form').isVisible());
   }
   if(key==='staff'){await page.getByText('Modifier les accès',{exact:true}).click();assert.ok(await page.getByRole('button',{name:'Mettre à jour les accès'}).last().isVisible());}
   if(key==='depot')assert.equal(await page.getByRole('tab',{name:'Approvisionnement'}).count(),0,'stock-only role must not access procurement');
   if(key==='shell'){
    for(const name of ['/accounting-workspace.mjs','/dashboard.mjs','/staff-admin.mjs','/quotes-admin.mjs','/settings-admin.mjs'])assert.ok(!loadedModules.includes(name),'opening Production must not load unrelated '+name);
    const nav=page.locator('.zp-stock-nav');assert.equal(await nav.count(),1);
    assert.ok(await page.locator('[name=collection_caisses]').isVisible());
    await page.locator('[name=collection_caisses]').fill('1');
    await page.getByText('Brouillon enregistré.',{exact:true}).waitFor();
    await page.reload();await page.locator('#erp[data-ready=yes]').waitFor();
    assert.equal(await page.locator('[name=collection_caisses]').inputValue(),'1');
    await page.locator('form').filter({has:page.locator('[name=collection_caisses]')}).getByRole('button',{name:'Enregistrer la collecte'}).click();
    await page.waitForFunction(()=>document.querySelector('[name=collection_caisses]')?.value==='0');
    assert.equal(await nav.count(),1);assert.ok(await nav.getByRole('button',{name:'Achats de poules'}).isVisible());
    await nav.getByRole('button',{name:'Achats de poules'}).click();
    await page.locator('[name=hen_unit_price]').waitFor({state:'visible'});
    assert.ok(await page.locator('[name=hen_count]').isVisible());
    assert.equal(await page.getByRole('tab',{name:'Dépôt'}).count(),0,'procurement must not repeat the depot');
    assert.equal(await page.getByText('Préouverture · anciennes données de test',{exact:true}).count(),0);
    await page.locator(width<=760?'[data-mobile-report=home]':'[data-report=home]').click();
    const openSection=async name=>{
     if(width<=760)await page.locator('.erp-mobile-nav').getByRole('button',{name:'Plus'}).click();
     await page.locator('.erp-sidebar').getByRole('button',{name,exact:true}).click();
    };
    const picker=page.locator('.zp-unified-picker select');
    await openSection('Production');
    await picker.selectOption({label:'Poulaillers et lots de poules'});
    await page.getByRole('heading',{name:'Poulaillers et lots de poules',exact:true}).waitFor();
    assert.equal(await page.getByRole('tab',{name:'Approvisionnement'}).count(),0);
    assert.equal(await page.locator('form[data-action=flock-purchase]').count(),0);
    assert.ok(await page.getByText('Préouverture · anciennes données de test',{exact:true}).isVisible());
    assert.equal(await page.getByText('Préouverture · anciennes données de test',{exact:true}).locator('..').getAttribute('open'),null);
    await page.locator(width<=760?'[data-mobile-report=home]':'[data-report=home]').click();
    await page.getByRole('heading',{name:'Tableau de bord',exact:true}).waitFor();
    await page.locator('.zp-pilotage-current').waitFor();
    assert.equal(await page.locator('.dashboard-report').count(),1,'single dashboard');
    assert.equal(await page.getByText('Actions rapides',{exact:true}).count(),0);
    assert.equal(await page.locator('.daily-actions, .daily-tasks').count(),0);
    assert.equal(await page.locator('.erp-sidebar details').count(),0);
    await openSection('Stocks et approvisionnements');
    assert.equal(await picker.inputValue(),'inventory');
    await page.getByRole('heading',{name:'Inventaire général',exact:true}).waitFor();
    await page.getByText('Aliment pondeuse test',{exact:true}).first().waitFor();
    assert.ok(await page.getByText('Médicament test',{exact:true}).first().isVisible());
    assert.equal(await page.locator('.erp-sidebar [data-report=section-stocks]').getAttribute('aria-pressed'),'true');
    await picker.selectOption({label:'Dépôt · articles et lots'});
    await page.getByRole('heading',{name:'Dépôt · articles et lots',exact:true}).waitFor();
    assert.equal(await page.getByRole('tab',{name:'Approvisionnement'}).count(),0);
    assert.equal(await page.getByRole('tab',{name:'Cheptel'}).count(),0);
    assert.ok(await page.getByText('Aliment pondeuse test',{exact:true}).filter({visible:true}).first().isVisible());
    await page.locator(width<=760?'[data-mobile-report=home]':'[data-report=home]').click();
    await openSection('Audit et contrôle');
    await page.getByRole('heading',{name:'Mouvements non valorisés · test'}).waitFor();
    await page.locator('.zp-unified-queue > summary').click();
    await page.getByText('Aucune tâche détectée dans les dossiers consultés.',{exact:true}).waitFor();
    assert.equal(reads.filter(p=>p.startsWith('/api/admin/order-policies?summary=')).length,0,'collapsed indicators must not fetch detailed reports');
    await page.getByText('Indicateurs de la section',{exact:true}).click();
    await page.getByText('Prévision quotidienne · moyenne des 7 jours précédents',{exact:true}).waitFor();
    assert.equal(reads.filter(p=>p.startsWith('/api/admin/order-policies?summary=')).length,3,'three reports requested only when expanded');
    if(width>760){
     // A fixed sidebar click can leave the viewport deep in the preceding register.
     await page.evaluate(()=>{const panel=document.querySelector('.erp-main-panel');panel.style.minHeight='2500px';window.scrollTo(0,1600);});
     assert.ok(await page.evaluate(()=>window.scrollY)>1000);
     await openSection('Ventes');
     const quoteEditor=page.getByRole('heading',{name:'Nouveau devis',exact:true});
     await quoteEditor.waitFor();
     const client=page.locator('[name=customer_search]');
     const clientBox=await client.boundingBox();
     assert.ok(clientBox.y>0&&clientBox.y+clientBox.height<450,'client field sits in the top half of the viewport');
     assert.equal(await page.getByRole('heading',{name:'Registre des devis'}).isVisible(),false);
     await picker.selectOption({label:'Clients'});
     await page.getByRole('heading',{name:'Clients',exact:true}).waitFor();
     await picker.selectOption({label:'Devis'});
     await quoteEditor.waitFor();
     const selectedClientBox=await client.boundingBox();
     assert.ok(selectedClientBox.y>0&&selectedClientBox.y+selectedClientBox.height<450,'Devis opens straight to the visible client field');

    }

   }
   assert.deepEqual(errors,[],key+' runtime errors');assert.deepEqual(writes,key==='shell'?['/api/admin/production']:[],key+' unexpected write');
  }finally{await page.close();}
 }
 }finally{await browser.close();}
});


test('supplier debts are visible from accounting and reuse settlement actions for partial and full payments',async()=>{
 const browser=await chromium.launch({executablePath:process.env.ZEPOUL_CHROME,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:900}}),errors=[],writes=[];
 page.on('pageerror',e=>errors.push(e.message));let inputDue=100000,henDue=200000;
 await page.route('https://erp-fixture.test/**',async route=>{
  const u=new URL(route.request().url()),p=u.pathname;
  if(p==='/erp')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><main id="root"></main><script type="module">import {renderAccounting} from "/accounting-workspace.mjs";await renderAccounting(document.querySelector("#root"),{permissions:new Set(["finance.read","finance.write","procurement.read","procurement.write"]),getWriteHeaders:async()=>({})});</script></body></html>'});
  if(/^\/[a-z0-9-]+\.(mjs|css)$/.test(p))return route.fulfill({contentType:p.endsWith('.css')?'text/css':'text/javascript',body:readFileSync(new URL('../cloudflare-staging'+p,import.meta.url))});
  if(/^\/verification\/[a-z0-9-]+\.mjs$/.test(p))return route.fulfill({contentType:'text/javascript',body:readFileSync(new URL('..'+p,import.meta.url))});
  if(p==='/api/admin/finance')return route.fulfill({json:{success:true,from:today.slice(0,7)+'-01',to:today,account:'all',accounts:[],financial:{revenue:0,charges:0,cogs:0},previous:{revenue:0,charges:0},controls:{unvalued_movements:0,pending_postings:0},cashTrends:[],trends:[],expenses:[]}});
  if(p==='/api/admin/farm-inputs'){
   if(route.request().method()==='POST'){
    const d=route.request().postDataJSON();writes.push(d);
    assert.match(d.id,/^[a-f0-9-]{36}$/);
    if(d.action==='payment'){assert.equal(d.lot_id,'input-debt');inputDue-=d.amount_centimes;}
    else if(d.action==='flock-payment'){assert.equal(d.purchase_id,'hen-debt');assert.equal(d.confirmed,true);henDue-=d.amount_centimes;}
    else throw Error('Unexpected payment action');
    return route.fulfill({json:{success:true,id:d.id}});
   }
   assert.equal(u.searchParams.get('view'),'payments');
   return route.fulfill({json:{success:true,items:[],suppliers:[],funding:[{code:'101',balance_centimes:1000000}],flockWrite:true,
    lots:inputDue>0?[{id:'input-debt',supplier_name:'Fournisseur A',reference:'ACH-A',item_name:'Aliment',cost_centimes:100000,payable_centimes:inputDue}]:[],
    flockPurchases:henDue>0?[{id:'hen-debt',supplier_name:'Fournisseur B',reference:'ACH-B',lot:'Lot B',cost_centimes:200000,payable_centimes:henDue}]:[],payments:[],flockPayments:[]}});
  }
  return route.fulfill({status:404,json:{success:false}});
 });
 await page.goto('https://erp-fixture.test/erp');
 await page.getByRole('button',{name:'Dettes fournisseurs',exact:true}).click();
 const input=page.locator('form[data-action=payment]'),hen=page.locator('form[data-action=flock-payment]');
 await input.waitFor();assert.equal(await hen.isVisible(),true);
 assert.equal(writes.length,0);
 await input.locator('[name=lot_id]').selectOption('input-debt');
 await input.locator('[name=amount]').fill('250');await input.locator('[name=cash_account]').selectOption('101');await input.locator('[name=reference]').fill('TEST-A');
 await input.getByRole('button',{name:'Enregistrer',exact:true}).click();
 await page.getByText('Règlement fournisseur enregistré',{exact:true}).waitFor();assert.equal(inputDue,75000);
 await input.locator('[name=lot_id]').selectOption('input-debt');
 assert.equal(await input.locator('[name=amount]').inputValue(),'750.00');
 await input.locator('[name=cash_account]').selectOption('101');await input.locator('[name=reference]').fill('TEST-B');await input.getByRole('button',{name:'Enregistrer',exact:true}).click();
 await input.waitFor({state:'detached'});
 await hen.locator('[name=hen_purchase]').selectOption('hen-debt');await hen.locator('[name=hen_cash]').selectOption('101');await hen.locator('[name=hen_proof]').fill('TEST-C');await hen.locator('input[type=checkbox]').check();
 await hen.getByRole('button',{name:'Enregistrer',exact:true}).click();
 await page.getByText('Aucune dette fournisseur en cours.',{exact:true}).waitFor();
 assert.equal(henDue,0);assert.equal(writes.length,3);assert.equal(new Set(writes.map(w=>w.id)).size,3);assert.deepEqual(errors,[]);
 await page.getByRole('button',{name:'Retour à la trésorerie'}).click();
 }finally{await browser.close()}
});


test('operational capital contribution is directly accessible and only posted on confirmed submission',async()=>{
 const browser=await chromium.launch({executablePath:process.env.ZEPOUL_CHROME,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:900}}),writes=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://erp-fixture.test/**',async route=>{
  const u=new URL(route.request().url()),p=u.pathname;
  if(p==='/erp')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><main id="root"></main><script type="module">import {renderAccounting} from "/accounting-workspace.mjs";await renderAccounting(document.querySelector("#root"),{permissions:new Set(["finance.read","finance.write"]),isDirector:true,getWriteHeaders:async()=>({})});</script></body></html>'});
  if(/^\/[a-z0-9-]+\.(mjs|css)$/.test(p))return route.fulfill({contentType:p.endsWith('.css')?'text/css':'text/javascript',body:readFileSync(new URL('../cloudflare-staging'+p,import.meta.url))});
  if(/^\/verification\/[a-z0-9-]+\.mjs$/.test(p))return route.fulfill({contentType:'text/javascript',body:readFileSync(new URL('..'+p,import.meta.url))});
  if(p==='/api/admin/finance')return route.fulfill({json:{success:true,from:today.slice(0,7)+'-01',to:today,account:'all',accounts:[],financial:{revenue:0,charges:0,cogs:0},previous:{revenue:0,charges:0},controls:{unvalued_movements:0,pending_postings:0},cashTrends:[],trends:[],expenses:[]}});
  if(p==='/api/admin/cash-register'&&u.searchParams.get('section')==='capital-contributions'){
   if(route.request().method()==='POST'){const d=route.request().postDataJSON();writes.push(d);return route.fulfill({json:{success:true,id:d.requestId}});}
   return route.fulfill({json:{success:true,day:today,canWrite:true,cashOpen:true,total_centimes:writes.length?500000:0,accounts:[{code:'101',name:'Caisse',balance_centimes:writes.length?500000:0}],rows:writes.map(x=>({...x,id:x.requestId})),nextOffset:null}});
  }
  return route.fulfill({status:404,json:{success:false}});
 });
 await page.goto('https://erp-fixture.test/erp');
 assert.equal(await page.getByRole('button',{name:'Investisseurs',exact:true}).isVisible(),true);
 assert.equal(await page.getByRole('button',{name:'Investissements initiaux',exact:true}).isVisible(),true);
 await page.getByRole('button',{name:'Apports en capital',exact:true}).click();
 await page.getByRole('heading',{name:'Apports en capital',exact:true}).waitFor();
 await page.getByLabel('Investisseur',{exact:true}).fill('Investisseur test');
 await page.getByLabel('Montant reçu (HTG)',{exact:true}).fill('5000');
 await page.getByLabel('Compte crédité',{exact:true}).selectOption('101');
 await page.getByLabel('Référence du justificatif',{exact:true}).fill('APPORT-TEST');
 assert.equal(writes.length,0);
 await page.getByLabel('Je confirme la réception réelle des fonds en capital.',{exact:true}).check();
 await page.getByRole('button',{name:'Enregistrer l’apport',exact:true}).click();
 await page.getByText('Apport enregistré. Trésorerie et capital mis à jour.',{exact:true}).waitFor();
 assert.equal(writes.length,1);assert.equal(writes[0].amount_centimes,500000);assert.equal(writes[0].cash_account,'101');assert.equal(writes[0].confirmed,true);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
