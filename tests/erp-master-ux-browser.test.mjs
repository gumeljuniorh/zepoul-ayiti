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
 quotes:{module:'quotes-admin',call:"renderQuotes(root,{canWrite:true})",fn:'renderQuotes',heading:'Devis',required:['Nouveau devis','Rechercher les devis','Aucun devis.']},
 customers:{module:'commercial-admin',call:"renderCommercial(root,'customers',{getWriteHeaders:async()=>({})})",fn:'renderCommercial',heading:'Clients',required:['Nouveau client','Rechercher','Effacer la recherche']},
 invoices:{module:'operational-admin',call:"renderOperational(root,'invoices')",fn:'renderOperational',heading:'Factures',required:['Filtrer','Effacer les filtres']},
 suppliers:{module:'operations-ui',call:"renderWorkspace(root,'suppliers',new Set(['commercial.read']))",fn:'renderWorkspace',heading:'Fournisseurs',required:['Rechercher un fournisseur','Aucun enregistrement.']},
 settings:{module:'settings-admin',call:"renderSettings(root,{})",fn:'renderSettings',heading:'Paramètres',required:['Configuration actuelle','Modifier le tarif et la durée de vérification']},
 statement:{module:'statements',call:"renderStatement(root,'trial')",fn:'renderStatement',heading:'Balance générale',required:['Exporter CSV']},
 accounting:{module:'accounting-workspace',call:"renderAccounting(root,{permissions:new Set(['finance.read'])})",fn:'renderAccounting',heading:'Comptabilité',required:['Vue d’ensemble','Cahier comptable','Graphiques financiers et tendances']},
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
 for(const width of [390,768,1280])for(const [key,screen] of Object.entries(screens)){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],writes=[],reads=[],loadedModules=[];
  page.on('pageerror',e=>errors.push(e.message));let draft=null,revision=0;
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url()),p=u.pathname;
   if(u.hostname!=='erp-fixture.test')return route.abort();
   if(p==='/erp')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/erp-shell.css"></head><body><header class="top"><h1>ZEPOUL AYITI</h1><a>Déconnexion</a></header><main id="erp"><section class="erp-main-panel"><div id="screen"></div></section></main><script type="module">import {'+screen.fn+'} from "/'+screen.module+'.mjs";const root=document.querySelector('+JSON.stringify(key==='shell'?'#erp':'#screen')+');await '+screen.call+';root.dataset.ready="yes";</script></body></html>'});
   if(/^\/[a-z0-9-]+\.(mjs|css)$/.test(p)){if(p.endsWith('.mjs'))loadedModules.push(p);return route.fulfill({contentType:p.endsWith('.css')?'text/css':'text/javascript',body:readFileSync(new URL('../cloudflare-staging'+p,import.meta.url))});}
   if(/^\/verification\/[a-z0-9-]+\.mjs$/.test(p))return route.fulfill({contentType:'text/javascript',body:readFileSync(new URL('..'+p,import.meta.url))});
   if(p==='/api/admin/collection-draft'){if(route.request().method()==='POST'){const body=route.request().postDataJSON();if(body.revision!==revision)return route.fulfill({status:409,json:{success:false}});draft=body.draft;revision++;}return route.fulfill({json:{success:true,revision,draft}});}
   if(route.request().method()!=='GET'){writes.push(p);if(key==='shell'&&p==='/api/admin/production'&&route.request().postDataJSON().action==='collection')return route.fulfill({json:{success:true}});return route.abort();}
   if(p.startsWith('/api/admin/'))reads.push(p+u.search);
   let data={success:true};
   if(p==='/api/admin/me')data={...data,staff:{id:'self',role:'director',display_name:'Direction test'},permissions:['stock.read','stock.write','production.write','finance.write','finance.read']};
   else if(p==='/api/admin/inventory'&&u.searchParams.get('action')==='physical-count')data={...data,targets:[{target_id:'eggs',name:'Œufs · stock total',unit:'egg',quantity:900,movement_version:1}],counts:[]};
   else if(p==='/api/admin/inventory')data={...data,from:today.slice(0,7)+'-01',to:today,current:{physical_eggs:900,reserved_eggs:300,available_eggs:600},records:[]};
   else if(p==='/api/admin/quotes')data={...data,rows:[],defaultPriceCentimes:50000};
   else if(p==='/api/admin/customers')data={...data,rows:[],nextOffset:null};
   else if(p==='/api/admin/invoices')data={...data,records:[]};
   else if(p==='/api/admin/settings')data={...data,defaults:{revision:1,quotePriceCentimes:50000,verifyMonths:6}};
   else if(p==='/api/admin/dashboard')data={...data,scope:'selected_period',period:{from:today,to:today},metrics:{revenue_centimes:0,accounted_expense_centimes:0,recorded_result_centimes:0},controls:{}};
   else if(p==='/api/admin/order-policies'&&u.searchParams.get('summary')==='forecast')data={...data,asOf:today,estimateOnly:true,daysRecorded:0,averageSaleableEggs:null,feedAutonomyDays:null};
   else if(p==='/api/admin/order-policies'&&u.searchParams.get('summary')==='alerts')data={...data,asOf:today,readOnly:true,counts:{lowStock:0,expiredLots:0,lateDeliveries:0,supplierPayablesDue:0,missingProduction:0,feedExceptions:0}};
   else if(p==='/api/admin/order-policies'&&u.searchParams.get('summary')==='cost')data={...data,records:[]};
   else if(p==='/api/admin/statements')data={...data,currency:'HTG',rows:[]};
   else if(p==='/api/admin/finance')data={...data,from:today.slice(0,7)+'-01',to:today,account:'all',accounts:[],financial:{revenue:0,charges:0,cogs:0},previous:{revenue:0,charges:0},controls:{unvalued_movements:0,pending_postings:0},cashTrends:[],trends:[],expenses:[]};
   else if(p==='/api/admin/production'&&u.searchParams.get('action')==='feed-plan')data={...data,totalGrams:330000,actualGrams:330000,policies:[{scope:'all',revision:1,grams_per_hen:110}],rows:[{scope:'all',name:'Non affecté',hens:3000,gramsPerHen:110,grams:330000}]};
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
    assert.equal(await page.locator('[name=phone]').isVisible(),false);
    await page.getByText('Coordonnées et livraison (facultatif)',{exact:true}).click();
    assert.ok(await page.locator('[name=phone]').isVisible());
   }
   if(key==='production'){
    assert.ok(await page.evaluate(()=>document.querySelector('.zp-production-today').compareDocumentPosition(document.querySelector('.zp-daily-entry'))&Node.DOCUMENT_POSITION_FOLLOWING));
    assert.ok(await page.locator('[name=collection_caisses]').isVisible());
    assert.ok(await page.locator('[name=feed_kg]').isVisible());
    assert.ok(await page.getByRole('heading',{name:'Ration alimentaire du jour'}).isVisible());
    assert.ok(await page.getByText('Quantité à distribuer',{exact:true}).isVisible());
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
    await page.locator('.zp-task-home').getByRole('button',{name:'Production',exact:true}).click();
    await page.getByRole('button',{name:'Poulaillers et lots de poules',exact:true}).click();
    await page.getByRole('heading',{name:'Poulaillers et lots de poules',exact:true}).waitFor();
    assert.equal(await page.getByRole('tab',{name:'Approvisionnement'}).count(),0);
    assert.equal(await page.locator('form[data-action=flock-purchase]').count(),0);
    assert.ok(await page.getByText('Préouverture · anciennes données de test',{exact:true}).isVisible());
    assert.equal(await page.getByText('Préouverture · anciennes données de test',{exact:true}).locator('..').getAttribute('open'),null);
    await page.locator(width<=760?'[data-mobile-report=home]':'[data-report=home]').click();
    await page.getByRole('heading',{name:'Accueil',exact:true}).waitFor();
    assert.equal(await page.locator('.dashboard-report').count(),0,'home is not a second dashboard');
    assert.equal(await page.getByText('Actions rapides',{exact:true}).count(),0);
    assert.equal(await page.locator('.zp-task-home form, .zp-task-home .daily-actions, .zp-task-home .daily-tasks').count(),0);
    assert.ok(await page.locator('.zp-task-home').getByRole('button',{name:'Production',exact:true}).isVisible());
    assert.ok(await page.locator('.zp-task-home').getByRole('button',{name:'Stocks et inventaire',exact:true}).isVisible());
    assert.equal(await page.locator('.erp-sidebar details').count(),0);
    if(width<=760){
     const menu=page.getByRole('button',{name:'Tous les modules',exact:true});
     await menu.click();assert.equal(await menu.getAttribute('aria-expanded'),'true');
     const names=await page.locator('.zp-task-home button').allTextContents();
     for(const name of names){
      const b=page.locator('.erp-sidebar').getByRole('button',{name:name.trim(),exact:true});
      assert.equal(await b.count(),1);await b.scrollIntoViewIfNeeded();assert.ok(await b.isVisible());assert.ok(await b.isEnabled());
      assert.ok(await b.evaluate(el=>{const r=el.getBoundingClientRect();return r.height>=44&&getComputedStyle(el).fontSize!=='0px';}));
     }
     await page.getByRole('button',{name:'Fermer le menu',exact:true}).click();assert.equal(await menu.getAttribute('aria-expanded'),'false');
     await menu.click();await page.locator('.erp-sidebar').getByRole('button',{name:'Rapports et audit',exact:true}).click();
     await page.getByRole('heading',{name:'Rapports et audit',exact:true}).waitFor();
     assert.equal(await menu.getAttribute('aria-expanded'),'false');
     await page.locator('[data-mobile-report=home]').click();
     await page.getByRole('heading',{name:'Accueil',exact:true}).waitFor();
    }
    await page.locator('.zp-task-home').getByRole('button',{name:'Stocks et inventaire',exact:true}).click();
    await page.getByRole('heading',{name:'Stocks et inventaire',exact:true}).waitFor();
    await page.locator('.erp-main-panel').getByRole('button',{name:'État des stocks',exact:true}).click();
    await page.getByRole('heading',{name:'Inventaire général',exact:true}).waitFor();
    await page.getByText('Aliment pondeuse test',{exact:true}).first().waitFor();
    assert.ok(await page.getByText('Médicament test',{exact:true}).first().isVisible());
    assert.equal(await page.locator('.erp-sidebar [data-report=section-stocks]').getAttribute('aria-pressed'),'true');
    assert.ok(await page.getByRole('button',{name:'Retour · Stocks et inventaire',exact:true}).isVisible());
    await page.getByRole('button',{name:'Retour · Stocks et inventaire',exact:true}).click();
    await page.getByRole('button',{name:'Dépôt · articles et lots',exact:true}).click();
    await page.getByRole('heading',{name:'Dépôt · articles et lots',exact:true}).waitFor();
    assert.equal(await page.getByRole('tab',{name:'Approvisionnement'}).count(),0);
    assert.equal(await page.getByRole('tab',{name:'Cheptel'}).count(),0);
    await page.getByRole('button',{name:'Retour · Stocks et inventaire',exact:true}).click();
    await page.getByRole('button',{name:'Inventaire physique',exact:true}).click();
    await page.getByRole('heading',{name:'Inventaire physique',exact:true}).waitFor();
    assert.ok(await page.getByRole('button',{name:'Enregistrer le comptage'}).isVisible());
    assert.ok(await page.getByText('Aucun comptage enregistré.',{exact:true}).isVisible());
    await page.getByRole('button',{name:'Retour · Stocks et inventaire',exact:true}).click();
    await page.getByRole('button',{name:'Dépôt · articles et lots',exact:true}).click();
    await page.getByRole('heading',{name:'Dépôt · articles et lots',exact:true}).waitFor();
    assert.ok(await page.getByText('Aliment pondeuse test',{exact:true}).first().isVisible());
    await page.locator(width<=760?'[data-mobile-report=home]':'[data-report=home]').click();
    await page.locator('.zp-task-home').getByRole('button',{name:'Rapports et audit',exact:true}).click();
    await page.getByRole('heading',{name:'Rapports et audit',exact:true}).waitFor();
    await page.getByText('Aucune tâche détectée dans les dossiers consultés.',{exact:true}).waitFor();
    assert.equal(reads.filter(p=>p.startsWith('/api/admin/order-policies?summary=')).length,0,'collapsed indicators must not fetch detailed reports');
    await page.getByText('Indicateurs de la section',{exact:true}).click();
    await page.getByText('Prévision quotidienne · moyenne des 7 jours précédents',{exact:true}).waitFor();
    assert.equal(reads.filter(p=>p.startsWith('/api/admin/order-policies?summary=')).length,3,'three reports requested only when expanded');

   }
   assert.deepEqual(errors,[],key+' runtime errors');assert.deepEqual(writes,key==='shell'?['/api/admin/production']:[],key+' unexpected write');
  }finally{await page.close();}
 }
 }finally{await browser.close();}
});
