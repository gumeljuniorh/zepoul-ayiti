import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = file => readFileSync(new URL('../cloudflare-staging/'+file, import.meta.url),'utf8');
test('ERP keeps its own authenticated manifest and same-origin launch', () => {
  const html = read('erp.html');
  assert.match(html, /href="\/erp.webmanifest" crossorigin="use-credentials"/);
  assert.match(html, /src="\/erp-mobile.mjs"/);
  const manifest = JSON.parse(read('erp.webmanifest'));
  for (const key of ['id','scope','start_url']) assert.equal(manifest[key], '/erp');
  assert.equal(manifest.display,'standalone');
  assert.deepEqual(manifest.icons.map(i => i.sizes), ['192x192','512x512']);
});

test('install uses one browser prompt, respects offline and installed states', async () => {
  const window = new EventTarget(), button = new EventTarget(), status = {};
  const bar = {querySelector: s => s==='button' ? button : status};
  const navigator = {onLine:true};
  runInNewContext(read('erp-mobile.mjs'), {
    window, navigator, matchMedia:()=>({matches:false}), document:{querySelector:()=>bar}
  });
  assert.equal(bar.hidden,true);
  let calls=0;
  const offer=()=>window.dispatchEvent(Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{
    prompt: async()=>{calls++}
  }));
  assert.equal(offer(),false);
  assert.equal(button.hidden,false);
  navigator.onLine=false;
  window.dispatchEvent(new Event('offline'));
  assert.match(status.textContent,/Hors connexion/);
  assert.equal(button.hidden,true);
  button.dispatchEvent(new Event('click'));
  navigator.onLine=true;
  window.dispatchEvent(new Event('online'));
  assert.equal(calls,0);
  assert.equal(button.hidden,false);
  for (let i=0;i<2;i++) button.dispatchEvent(new Event('click'));
  assert.equal(calls,1);
  assert.equal(bar.hidden,true);
  window.dispatchEvent(new Event('appinstalled'));
  assert.equal(offer(),true);
  assert.equal(bar.hidden,true);
});

import {createRequire} from 'node:module';
test('mobile layout in Chromium', {skip:!process.env.ZEPOUL_CHROME}, async () => {
  const {chromium}=createRequire('/tmp/zepoul-browser-test/package.json')('playwright-core');
  const browser=await chromium.launch({executablePath:process.env.ZEPOUL_CHROME,args:['--no-sandbox']});
  try {
    const page=await browser.newPage({isMobile:true,hasTouch:true});
    const routes=new Map([
      ['/erp',['text/html',read('erp.html')]],
      ['/erp-shell.css',['text/css',read('erp-shell.css')]],
      ['/erp-mobile.css',['text/css',read('erp-mobile.css')]],
      ['/erp-mobile.mjs',['text/javascript',read('erp-mobile.mjs')]],
      ['/erp-entry.mjs',['text/javascript','']],
      ['/erp.webmanifest',['application/manifest+json',read('erp.webmanifest')]]
    ]);
    await page.route('**/*', route=>{
      const [contentType,body]=routes.get(new URL(route.request().url()).pathname)||['text/plain',''];
      return route.fulfill({contentType,body});
    });
    await page.goto('https://erp-staging.zepoulayiti.com/erp');
    await page.evaluate(()=>window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'),{prompt:async()=>{}})));
    const button=page.locator('.erp-mobile button');
    assert.ok(await button.isVisible());
    for(const width of [320,360,390,412,768,1280]){
      await page.setViewportSize({width,height:740});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width));
    }
    await page.context().setOffline(true);
    await page.locator('.erp-mobile [role=status]:not(:empty)').waitFor({timeout:4000});
    assert.ok(await button.isHidden());
    await page.context().setOffline(false);
    await button.click({timeout:4000});
    assert.ok(await button.isHidden());
    // Exercise a representative signed-in shell without using any customer data.
    await page.evaluate(()=>{
      const root=document.querySelector('#erp');
      root.innerHTML=`<nav class="erp-sidebar"><button>Investissements et participations</button></nav>
        <section class="erp-main-panel"><div class="zp-unified-toolbar">
          <strong class="zp-unified-heading">Ventes</strong>
          <label class="zp-unified-picker"><select><option>Commandes et encaissements</option></select></label>
        </div><div class="zp-unified-content">
        <form><label>Quantité<input value="42"></label></form>
        <div class="table-wrap"><table style="min-width:1600px"><tbody><tr><td>Stock</td></tr></tbody></table></div>
        </div></section><nav class="erp-mobile-nav">
        <button>Accueil</button><button>Production</button><button>Stocks</button><button>Ventes</button>
        <button aria-expanded="false">Plus</button></nav>`;
      const more=root.querySelector('[aria-expanded]');
      more.onclick=()=>more.setAttribute('aria-expanded',String(root.classList.toggle('erp-mobile-open')));
    });
    const more=page.locator('.erp-mobile-nav button:last-child');
    const sidebar=page.locator('.erp-sidebar');
    for(const [width,height] of [[320,640],[390,844],[740,360],[768,1024],[820,1180],[1024,768],[1180,820],[1366,1024]]){
      await page.setViewportSize({width,height});
      assert.equal(await more.isVisible(),width<=760);
      assert.equal(await sidebar.isVisible(),width>760);
      assert.ok(await page.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        const table=document.querySelector('.table-wrap');
        return document.documentElement.scrollWidth<=innerWidth && rect('input').height>=44 &&
          rect('select').height>=44 && rect('input').right<=innerWidth &&
          rect('.erp-sidebar').right<=rect('.erp-main-panel').left &&
          table.scrollWidth>table.clientWidth && rect('.table-wrap').right<=innerWidth;
      }), 'touch layout '+width);
    }
    await page.setViewportSize({width:390,height:844});
    await more.click({timeout:3000});
    assert.ok(await sidebar.isVisible());
    await page.touchscreen.tap(379,210);
    assert.ok(await sidebar.isHidden());
    await more.click({timeout:3000});
    await page.keyboard.press('Escape');
    assert.ok(await sidebar.isHidden());
    await more.click({timeout:3000});
    await page.setViewportSize({width:844,height:390});
    await page.waitForSelector('#erp:not(.erp-mobile-open)',{timeout:3000});
    assert.equal(await page.locator('input').inputValue(),'42');
  } finally {await browser.close()}
});
