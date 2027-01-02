import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(process.env.ZEPOUL_BROWSER_TEST_DEPS||'/tmp/zepoul-browser-test/package.json');
const {chromium}=require('playwright-core');
test('dashboard remainder and print presentation in Chromium',async()=>{
 const browser=await chromium.launch({executablePath:process.env.ZEPOUL_CHROME,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:375,height:812}});let currentStock=294,casePrice=60000;await page.addInitScript(()=>{const original=window.setInterval;window.setInterval=(fn,ms,...args)=>{if(ms===15000){window.testDashboardRefresh=fn;}return original(fn,ms,...args)}});
 await page.route('https://erp-staging.zepoulayiti.com/**',async route=>{
 const path=new URL(route.request().url()).pathname;
 if(path==='/erp')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="fr"><head><link rel="stylesheet" href="/erp-shell.css"></head><body><a class="skip">Aller</a><header class="top"><h1>ZEPOUL AYITI</h1><a>Déconnexion</a></header><main id="erp"><p>Direction générale</p><nav>Modules</nav><section><div id="report"></div></section><section class="key-panel">Sécurité</section></main><footer>GL ZEPOUL PEYI</footer><script type="module">import {renderDashboard} from "/dashboard.mjs"; await renderDashboard(document.querySelector("#report"),"/api/admin/dashboard",{canReadProduction:true});</script></body></html>'});
 if(path==='/erp-shell.css'||path==='/dashboard.mjs'||path==='/statements.mjs'||path==='/farm-inputs.mjs')return route.fulfill({contentType:path.endsWith('.css')?'text/css':'text/javascript',body:readFileSync(new URL('../cloudflare-staging'+path,import.meta.url),'utf8')});
 if(['/verification/qrcode.mjs','/verification/pdf-preview.mjs','/verification/graham-logo.mjs','/verification/vendor/pdf-lib-1.17.1.min.js','/verification/vendor/pdfjs-4.10.38/pdf.mjs','/verification/vendor/pdfjs-4.10.38/pdf.worker.mjs'].includes(path))
  return route.fulfill({contentType:'text/javascript',body:readFileSync(new URL('..'+path,import.meta.url))});
 if(path==='/api/admin/production')return route.fulfill({json:{success:true,records:[]}});
 if(path==='/api/admin/farm-inputs'){assert.equal(new URL(route.request().url()).searchParams.get('view'),'depot');return route.fulfill({json:{success:true,items:[{id:'feed',name:'Aliment pondeuse test',category:'feed',unit:'kg',on_hand_milli:100000,expired_milli:0,threshold_milli:150000},{id:'vaccine',name:'Vaccin test',category:'vaccine',unit:'dose',on_hand_milli:20000,expired_milli:2000,threshold_milli:5000}],lots:[]}});}
 if(path==='/api/admin/dashboard')return route.fulfill({json:{success:true,currency:'HTG',scope:'selected_period',period:{from:'2026-12-01',to:'2026-12-11'},metrics:{eggs:125,recorded_result_centimes:null},partial_recorded_result_centimes:600000,profitability:{period_status:'incomplete',period_issues:['accounting_controls']},current:{available_eggs:currentStock,available_cartons:Math.floor(currentStock/30),egg_case_price_centimes:casePrice,egg_commercial_stock_centimes:Math.floor(currentStock/30)*casePrice,treasury_centimes:2900000,cash_centimes:1500000,bank_centimes:1000000,moncash_centimes:300000,natcash_centimes:100000,supplier_debt_centimes:1000000,treasury_after_supplier_debt_centimes:1900000},business_coverage:{status:'recorded',sales_centimes:2200000,purchases_centimes:500000,opening_investments_centimes:1000000,direct_expenses_centimes:500000,total_costs_centimes:2000000,coverage_centimes:200000,remaining_centimes:0,net_accounting_centimes:1200000,accounting_profit_available:true,first_coverage_day:'2026-12-06',first_profit_day:'2026-12-05',last_profit_day:'2026-12-05'},payroll_reminder:{show:true,current_alert:true,due_day:'2026-12-30',days_until_due:5,recorded_count:2,unpaid_count:1,outstanding_centimes:3000000,prior_unpaid_count:0,prior_outstanding_centimes:0},controls:{unvalued_movements:2,pending_postings:0,journal_difference_centimes:0,production_cost_review_days:0},expense_breakdown:[],trends:[]}});
 return route.abort();
 });
 await page.goto('https://erp-staging.zepoulayiti.com/erp');
 const remainder=page.locator('dt').filter({hasText:'Œufs disponibles hors caisse complète'}).locator('xpath=following-sibling::dd[1]');
 await page.locator('.zp-overview-tiles').waitFor();
 // Compare with the actual overview colors, including cards inside closed details.
 for(const width of [1366,375]){
  await page.setViewportSize({width,height:812});
  const {tones,checked,missed}=await page.evaluate(()=>{
   const root=document.querySelector('#erp .dashboard-report.zp-dashboard-v2');
   const bg=element=>getComputedStyle(element).backgroundColor;
   const tones=[...new Set([...root.querySelectorAll('.zp-overview-tile')].map(bg))];
   const cards=[...root.querySelectorAll('.zp-pilotage-metric,.erp-kpis>article,.erp-chart-card,.zp-payroll-reminder')];
   return {tones,checked:cards.length,missed:cards.filter(card=>!tones.includes(bg(card))).map(card=>card.textContent.slice(0,40))};
  });
  assert.equal(tones.length,4);
  assert.ok(checked>10);
  assert.deepEqual(missed,[],`Uncolored dashboard cards at ${width}px`);
 }
 const extra=page.getByText('Autres informations et rapports',{exact:true});assert.equal(await extra.locator('..').getAttribute('open'),null);
 const salary=page.locator('.zp-payroll-reminder');await salary.waitFor();assert.equal(await salary.isVisible(),true);assert.match(await salary.textContent(),/Dans 5 jours/);assert.match((await salary.textContent()).replace(/\s/g,''),/30000,00HTG/);
 const coverage=page.locator('.zp-business-coverage');await coverage.waitFor();assert.equal(await coverage.isVisible(),true);assert.match(await coverage.textContent(),/Première date de bénéfice net : 05\/12\/2026/);assert.match(await coverage.textContent(),/Première date de couverture excédentaire : 06\/12\/2026/);
 const position=page.locator('.zp-dashboard-financial-position');
 assert.equal(await position.count(),1);assert.equal(await position.isVisible(),true);
 for(const [label,expected] of [['Caisse','15000,00HTG'],['Banque HTG','10000,00HTG'],['MonCash','3000,00HTG'],['NatCash','1000,00HTG']]){
  const card=position.locator('article').filter({has:page.getByText(label,{exact:true})});
  assert.equal(await card.count(),1,label);assert.equal(await card.isVisible(),true,label);
  assert.equal((await card.locator('strong').textContent()).replace(/\s/g,''),expected,label);
 }
 await extra.click();await remainder.waitFor();
 const hero=page.locator('.zp-pilotage-primary');
 assert.match(await hero.locator('strong').textContent(),/^9 caisses \+ 24 œufs$/);
 assert.match(await hero.locator('small').textContent(),/294 œufs/);
 assert.equal(await page.locator('.zp-pilotage-current h3').textContent(),'Situation actuelle');
 assert.equal(await page.locator('.zp-pilotage-period:not(.zp-business-coverage) > h3').textContent(),'Résultats de la période');
 const partial=page.locator('.zp-pilotage-period:not(.zp-business-coverage) article').filter({hasText:'Solde comptabilisé (partiel)'});assert.equal(await partial.isVisible(),true);assert.match((await partial.locator('strong').textContent()).replace(/\s/g,''),/6000,00HTG/);assert.match(await partial.textContent(),/bénéfice net non confirmé/);assert.equal(await page.getByText('Comptabilité automatique · suivi',{exact:true}).isVisible(),true);
 const cashTile=page.locator('.zp-overview-tile').filter({hasText:'Trésorerie actuelle'});assert.equal(await cashTile.count(),1);assert.match((await cashTile.locator('strong').textContent()).replace(/\s/g,''),/^29000,00HTG$/);for(const title of ['Chiffre d’affaires','Production du jour','Valeur commerciale du stock d’œufs','Flux clients net']){const tile=page.locator('.zp-overview-tile').filter({hasText:title});assert.equal(await tile.count(),1);assert.equal(await tile.isVisible(),true);}const after=page.locator('.zp-overview-tile').filter({hasText:'Trésorerie après dettes fournisseurs'});assert.match((await after.locator('strong').textContent()).replace(/\s/g,''),/^19000,00HTG$/);
 const eggTile=page.locator('.zp-overview-tile').filter({hasText:'Valeur commerciale du stock d’œufs'});assert.match((await eggTile.locator('strong').textContent()).replace(/\s/g,''),/^5400,00HTG$/);assert.match(await eggTile.textContent(),/9 caisses disponibles/);
 assert.equal(await page.locator('.erp-kpi-mark').count(),0,'No decorative marks');
 const depot=page.locator('.zp-pilotage-depot');assert.equal(await depot.locator('h3').textContent(),'Aliments et intrants');
 assert.equal(await depot.locator('.zp-pilotage-metric').filter({hasText:'À réapprovisionner'}).locator('strong').textContent(),'1');
 assert.equal(await depot.locator('.zp-pilotage-metric').filter({hasText:'Stock expiré'}).locator('strong').textContent(),'1');
 assert.match(await depot.locator('.zp-depot-preview').textContent(),/100 kg/);
 const effectif=page.locator('.zp-pilotage-current article').filter({hasText:'Effectif vivant'});assert.equal(await effectif.isVisible(),true);
 assert.equal(await effectif.locator('strong').textContent(),'Non confirmé');
 const feed=page.locator('.zp-pilotage-current article').filter({hasText:'Aliments disponibles'});assert.equal(await feed.isVisible(),true);assert.equal(await feed.locator('strong').textContent(),'100 kg');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true,'No document-level horizontal overflow');
 assert.equal(await remainder.textContent(),'24');currentStock=295;casePrice=65000;await page.evaluate(()=>window.testDashboardRefresh());await page.waitForFunction(()=>Array.from(document.querySelectorAll('dt')).some(x=>x.textContent.includes('Œufs disponibles hors caisse complète')&&x.nextElementSibling.textContent==='25'));assert.match((await eggTile.locator('strong').textContent()).replace(/\s/g,''),/^5850,00HTG$/);
 assert.equal(await page.locator('nav').isVisible(),true);
 await page.emulateMedia({media:'print'});
 for(const selector of ['nav','.top a','.key-panel','#erp>p','.dashboard-report form','.dashboard-report button','.dashboard-report a']){const matches=page.locator(selector);assert.ok(await matches.count()>0,selector);for(const match of await matches.all())assert.equal(await match.isVisible(),false,selector);}
 assert.equal(await remainder.isVisible(),true);
 assert.equal(await page.locator('footer').isVisible(),true);
 assert.equal(await page.locator('#erp').evaluate(e=>getComputedStyle(e).display),'block');
 await page.emulateMedia({media:'screen'});
 assert.equal(await page.locator('nav').isVisible(),true);
 await page.getByText('Générer le rapport PDF').click({timeout:5000});
 await page.locator('dialog canvas').first().waitFor({timeout:10000});
 await page.locator('dialog button:enabled').filter({hasText:'Imprimer le PDF'}).waitFor({timeout:5000});
 assert.equal(await page.getByText('Télécharger le PDF').isEnabled(),true);
 }finally{await browser.close()}
});
