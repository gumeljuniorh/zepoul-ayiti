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
  } finally {await browser.close()}
});
