const {chromium}=require('playwright');
const fs=require('node:fs'), http=require('node:http'), path=require('node:path');
const root=process.cwd();
const html=fs.readFileSync('cotation.html','utf8');
const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(req.method!=='GET'){res.writeHead(405);return res.end();}
  const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
  if(url.pathname==='/fixture-test'||url.pathname==='/fixture-real'){
    res.writeHead(200,{'Content-Type':'text/html','Content-Security-Policy':csp});
    return res.end(url.pathname==='/fixture-test'?html.replace(/data-sitekey="[^"]+"/,'data-sitekey="1x00000000000000000000AA"'):html);
  }
  const file=path.resolve(root,'.'+url.pathname);
  if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp});
  res.end(fs.readFileSync(file));
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch({headless:true});
  try{
    for(const [label,url] of [['local-test-key','http://127.0.0.1:'+server.address().port+'/fixture-test'],['local-real-key','http://127.0.0.1:'+server.address().port+'/fixture-real'],['live','https://www.zepoulayiti.com/cotation/?v=20261209-browser']]){
      const page=await browser.newPage();
      await page.route('**/api/quote',r=>r.abort());
      const errors=[];
      page.on('pageerror',e=>errors.push('JS '+e.message.slice(0,400)));
      page.on('console',m=>{if(['error','warning'].includes(m.type())&&/turnstile|cloudflare|content security policy|refused to|blocked/i.test(m.text()))errors.push(m.text().slice(0,400));});
      page.on('requestfailed',r=>{if(r.url().startsWith('https://challenges.cloudflare.com/'))errors.push('TURNSTILE_REQUEST_FAILED '+r.failure()?.errorText);});
      try{
        const r=await page.goto(url,{waitUntil:'domcontentloaded',timeout:20000});
        await page.waitForTimeout(10000);
        const result=await page.evaluate(()=>({widget:!!document.querySelector('.cf-turnstile'),iframe:!!document.querySelector('.cf-turnstile iframe'),tokenPresent:!!document.querySelector('input[name="cf-turnstile-response"]')?.value,api:typeof window.turnstile,status:document.querySelector('.turnstile-verification p')?.textContent||null,script:!!document.querySelector('script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]')}));
        console.log(JSON.stringify({label,http:r?.status(),result,errors:errors.slice(0,15)}));
      }catch(e){console.log(JSON.stringify({label,error:e.message.slice(0,300),errors:errors.slice(0,15)}));}
      await page.close();
    }
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.message);server.close();process.exitCode=1;});
