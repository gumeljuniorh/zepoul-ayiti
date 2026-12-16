import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(process.env.ZEPOUL_BROWSER_TEST_DEPS||'/tmp/zepoul-browser-test/package.json');
const {chromium}=require('playwright-core');
test('dashboard remainder and print presentation in Chromium',async()=>{
 const browser=await chromium.launch({executablePath:process.env.ZEPOUL_CHROME,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:375,height:812}});let currentStock=294;await page.addInitScript(()=>{const original=window.setInterval;window.setInterval=(fn,ms,...args)=>{if(ms===15000){window.testDashboardRefresh=fn;}return original(fn,ms,...args)}});
 await page.route('https://erp-staging.zepoulayiti.com/**',async route=>{
 const path=new URL(route.request().url()).pathname;
 if(path==='/erp')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="fr"><head><link rel="stylesheet" href="/erp-shell.css"></head><body><a class="skip">Aller</a><header class="top"><h1>ZEPOUL AYITI</h1><a>Déconnexion</a></header><main id="erp"><p>Direction générale</p><nav>Modules</nav><section><div id="report"></div></section><section class="key-panel">Sécurité</section></main><footer>GL ZEPOUL PEYI</footer><script type="module">import {renderDashboard} from "/dashboard.mjs"; await renderDashboard(document.querySelector("#report"));</script></body></html>'});
 if(path==='/erp-shell.css'||path==='/dashboard.mjs'||path==='/statements.mjs')return route.fulfill({contentType:path.endsWith('.css')?'text/css':'text/javascript',body:readFileSync(new URL('../cloudflare-staging'+path,import.meta.url),'utf8')});
 if(['/verification/pdf-preview.mjs','/verification/graham-logo.mjs','/verification/vendor/pdf-lib-1.17.1.min.js','/verification/vendor/pdfjs-4.10.38/pdf.mjs','/verification/vendor/pdfjs-4.10.38/pdf.worker.mjs'].includes(path))
  return route.fulfill({contentType:'text/javascript',body:readFileSync(new URL('..'+path,import.meta.url))});
 if(path==='/api/admin/dashboard')return route.fulfill({json:{success:true,currency:'HTG',scope:'selected_period',period:{from:'2026-12-01',to:'2026-12-11'},metrics:{eggs:125},current:{available_eggs:currentStock,available_cartons:Math.floor(currentStock/30)},controls:{},expense_breakdown:[],trends:[]}});
 return route.abort();
 });
 await page.goto('https://erp-staging.zepoulayiti.com/erp');
 const remainder=page.locator('dt').filter({hasText:'Œufs disponibles hors caisse complète'}).locator('xpath=following-sibling::dd[1]');
 await remainder.waitFor();
 const hero=page.locator('.zp-pilotage-primary');
 assert.match(await hero.locator('strong').textContent(),/^9 caisses \+ 24 œufs$/);
 assert.match(await hero.locator('small').textContent(),/294 œufs/);
 assert.equal(await page.locator('.zp-pilotage-current h3').textContent(),'Situation actuelle');
 assert.equal(await page.locator('.zp-pilotage-period h3').textContent(),'Résultats de la période');
 assert.equal(await page.locator('.erp-kpi-mark').count(),0,'No decorative marks');
 const effectif=page.locator('.zp-pilotage-current article').filter({hasText:'Effectif du jour'});
 assert.equal(await effectif.locator('strong').textContent(),'Non disponible');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true,'No document-level horizontal overflow');
 assert.equal(await remainder.textContent(),'24');currentStock=295;await page.evaluate(()=>window.testDashboardRefresh());await page.waitForFunction(()=>Array.from(document.querySelectorAll('dt')).some(x=>x.textContent.includes('Œufs disponibles hors caisse complète')&&x.nextElementSibling.textContent==='25'));
 assert.equal(await page.locator('nav').isVisible(),true);
 await page.emulateMedia({media:'print'});
 for(const selector of ['nav','.top a','.key-panel','#erp>p','.dashboard-report form','.dashboard-report button','.dashboard-report a']){const matches=page.locator(selector);assert.ok(await matches.count()>0,selector);for(const match of await matches.all())assert.equal(await match.isVisible(),false,selector);}
 assert.equal(await remainder.isVisible(),true);
 assert.equal(await page.locator('footer').isVisible(),true);
 assert.equal(await page.locator('#erp').evaluate(e=>getComputedStyle(e).display),'block');
 await page.emulateMedia({media:'screen'});
 assert.equal(await page.locator('nav').isVisible(),true);
 await page.getByText('Générer le PDF').click({timeout:5000});
 await page.locator('dialog canvas').first().waitFor({timeout:10000});
 await page.locator('dialog button:enabled').filter({hasText:'Imprimer le PDF'}).waitFor({timeout:5000});
 assert.equal(await page.getByText('Télécharger le PDF').isEnabled(),true);
 }finally{await browser.close()}
});
