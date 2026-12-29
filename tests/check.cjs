const fs=require('fs'),os=require('os'),http=require('http'),path=require('path'),assert=require('assert/strict');
const {chromium}=require('playwright');
const read=f=>fs.readFileSync(f,'utf8');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'rowport-test-'));
const custom=`<meta charset=utf-8><title>Edge cases</title>
<table><tr><th rowspan=2>Code</th><th colspan=2>Items</th></tr><tr><th>Name</th><th>Cost</th></tr>
<tr><td>0019</td><td>=1+1</td><td>9.50</td></tr>
<tr><td>0019</td><td>=1+1</td><td>9.50</td></tr>
<tr hidden><td>HIDDEN</td></tr><tr><td>0020</td><td>مصر &amp; جدة</td><td>-30</td></tr></table>
<div role=grid aria-label="Inbox"><div role=row><div role=gridcell>First</div></div><div role=row><div role=gridcell>Second</div></div></div>
<a href="javascript:void(0)">bad</a><a href="https://demo:private@example.org/path">Read more</a>`;
const server=http.createServer((req,res)=>{
 res.setHeader('Content-Type','text/html; charset=utf-8');
 if(req.url.startsWith('/paging/')){
  const [, ,type,n]=req.url.split('/'),i=Number(n);
  const link=type==='external'?'https://example.com/page/2':('/paging/'+type+'/'+(i===3?1:i+1));
  return res.end('<table><thead><tr><th>'+(type==='change'&&i===2?'Different':'Value')+'</th></tr></thead><tbody><tr><td>'+(type==='repeat'?1:i)+'</td></tr></tbody><tfoot><tr><th>Value</th></tr></tfoot></table><a rel="next" href="'+link+'">Next</a>');
 }
 res.end(req.url==='/edge'?custom:req.url==='/empty'?'<p>Empty</p>':read('tests/store.html'));
});
let ctx;
async function download(tab,dest){
 const [file]=await Promise.all([tab.waitForEvent('download',{timeout:5000}),tab.click('#export')]);
 await file.saveAs(dest);
}
function demo(data){
 data.host='Order Desk'; delete data.tab;data.url='https://store.example/1';data.next='https://store.example/2';
 const main=data.sources[0],all=main.rows;main.rows=all.slice(0,10);
 data.pages=[10,20].map((offset,i)=>({sources:[{...main,rows:all.slice(offset,offset+10)}],next:i?null:'https://store.example/3'}));
 for(const s of data.sources)if(s.links)for(const row of s.rows)row[1]=row[1].replace(/^http:\/\/127.0.0.1:\d+/,'https://store.example');
 const base=f=>fs.readFileSync('extension/assets/'+f).toString('base64');
 const css=read('extension/desk.css').replace('assets/dm-sans.woff2','data:font/woff2;base64,'+base('dm-sans.woff2'));
 const html=read('extension/desk.html').replace('<link rel="stylesheet" href="pages.css">',()=>'<style>'+read('extension/pages.css')+'</style>').replaceAll('assets/mark-48.png','data:image/png;base64,'+base('mark-48.png')).replace('<link rel="stylesheet" href="desk.css">',()=>'<style>'+css+'</style>').replace(/<script defer.*?<\/script>/g,'').replace('</body>',()=>'<script>window.ROWPORT_DEMO='+JSON.stringify(data).replaceAll('<','\\u003c')+';\n'+read('extension/excel.js')+'\n'+read('extension/desk.js')+'</script><script>'+read('extension/pages.js')+'</script></body>');
 fs.writeFileSync('preview/index.html',html);fs.mkdirSync('docs',{recursive:true});fs.writeFileSync('docs/index.html',html);
}
const sites=[
 ['https://www.scrapethissite.com/pages/forms/', 'hockey',75],
 ['https://books.toscrape.com/','books',null],
 ['https://datatables.net/examples/basic_init/zero_configuration.html','dynamic',30]
];
async function liveChecks(scan){
 let failed=false;
 for(const [url,key,expected] of sites){
  if(process.env.SITE&&process.env.SITE!==key)continue;
  try{
   const view=await scan(url);
   console.log(key,await view.innerText('#stats'),await view.innerText('#pagingTitle'));
   await view.fill('#limit','3');
   await view.click('#gather');await view.waitForFunction(()=>!document.querySelector('#reset').disabled,null,{timeout:40000});
   const msg=await view.innerText('#pagingTitle'),stats=await view.innerText('#stats');
   console.log(key,msg,stats,await view.innerText('#progress'));
   assert.equal(msg,'3 pages collected');
   if(expected)assert(stats.startsWith(expected+' rows'));
   await download(view,'tests/'+key+'.xlsx');
  }catch(e){failed=true;console.error(key,e.message.slice(0,240))}
 }
 assert(!failed,'Live tests failed');
}
async function main(){
 fs.mkdirSync("preview",{recursive:true});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 const ext=path.join(tmp,'extension');
 fs.cpSync('extension',ext,{recursive:true});
 const m=JSON.parse(read(ext+'/manifest.json'));
 assert(!m.host_permissions);
 // Only this isolated test copy can access the local fixture without a manual toolbar click.
 m.host_permissions=['http://127.0.0.1/*'];
 if(process.env.LIVE)m.host_permissions.push(...sites.map(([u])=>new URL(u).origin+'/*'));
 fs.writeFileSync(ext+'/manifest.json',JSON.stringify(m));
 const chrome=process.env.ROWPORT_CHROME||chromium.executablePath();
 ctx=await chromium.launchPersistentContext('',{executablePath:chrome,headless:true,viewport:{width:1440,height:932},args:['--headless=new','--disable-extensions-except='+ext,'--load-extension='+ext]});
 ctx.setDefaultTimeout(15000);
 const errors=[];
 ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
 const site=ctx.pages()[0]||await ctx.newPage();
 async function scan(route){
   const address=route.startsWith('https:')?route:url+route;
   await site.goto(address,{waitUntil:'domcontentloaded',timeout:30000});
   if(address.includes('datatables.net'))await site.waitForSelector('.dt-paging button.next',{timeout:15000});
   await site.waitForTimeout(300);const [p]=await Promise.all([ctx.waitForEvent('page'),worker.evaluate(async u=>{
     const tab=(await chrome.tabs.query({})).find(t=>t.url===u);
     if(!tab)throw Error('Missing fixture '+u);
     await captureTab(tab);
   },site.url())]);
   await p.waitForSelector('#layout:visible, #message:visible');return p;
 }
 const tab=await scan('/');
 console.log('capture',await tab.locator('body').innerText().then(s=>s.slice(0,200)));
 const data=await tab.evaluate(async()=>{let k=location.hash.slice(1);return (await chrome.storage.session.get(k))[k]});
 assert.deepEqual(data.sources.map(s=>s.rows.length),[29,2,29]);demo(data);
 assert(await tab.isHidden('#message'));await tab.evaluate(()=>document.fonts.ready);
 await tab.screenshot({path:'preview/overview.png'});
 await download(tab,'preview/Store-orders.xlsx');
 await tab.bringToFront();
 await tab.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async txt=>{window.testCopy=txt}}}));
 await tab.click('#copy');
 await tab.waitForFunction(()=>document.querySelector('#toast').textContent.includes('copied'));
 const copied=await tab.evaluate(()=>window.testCopy);
 assert.equal(copied.trim().split(/\r?\n/).length,30);
 await tab.click('#next');assert.equal(await tab.innerText('#page'),'2 / 3');
 await tab.click('#next');assert.equal(await tab.locator('tbody tr').count(),5);
 await tab.click('#prev');
 await tab.fill('#filter','processing');assert((await tab.innerText('#stats')).includes('10 columns'));
 await tab.click('#all');assert(await tab.isDisabled('#export'));
 await tab.click('#all');await tab.click('#reset');
 await tab.click('#sources button:nth-child(2)');
 await tab.locator('#fields input').nth(1).uncheck();
 await tab.getByRole('button',{name:'Net paid',exact:true}).click();
 await download(tab,'tests/filtered.xlsx');
 await tab.click('#sources button:nth-child(3)');assert.equal(await tab.innerText('#heading'),'Page links');
 const edge=await scan('/edge');
 assert.equal(await edge.locator('#sources button').count(),3);
 await edge.check('#dedupe');assert.equal(await edge.locator('tbody tr').count(),2);
 await download(edge,'tests/edge.xlsx');
 await edge.click('#sources button:nth-child(2)');await edge.check('#promote');
 assert.equal(await edge.locator('thead button').innerText(),'First');assert.equal(await edge.locator('tbody tr').count(),1);
 await edge.click('#sources button:nth-child(3)');assert.equal(await edge.locator('tbody tr').count(),1);
 assert.equal(await edge.locator('tbody td').last().innerText(),'https://example.org/path');
 const key=edge.url().split('#')[1];await edge.close();
 const empty=await scan('/empty');assert.match(await empty.innerText('#message'),/No visible/);
 assert.equal(await worker.evaluate(async k=>!!(await chrome.storage.session.get(k))[k],key),false);
 for(const [test,count] of [['cycle',3],['change',1],['repeat',1],['external',1],['stop',2]]){
   const v=await scan('/paging/'+test+'/1');
   if(test==='external')assert(await v.isHidden('#collect'));
   else{
     await v.click('#gather');
     if(test==='stop'){await v.waitForFunction(()=>document.querySelector('#stats').textContent.startsWith('2 rows'));await v.click('#gather')}
     await v.waitForFunction(()=>!document.querySelector('#reset').disabled);
   }
   assert((await v.innerText('#stats')).startsWith(count+' row'),test+' '+await v.innerText('#stats'));
   await v.close();
 }
 const local=await ctx.newPage();
 await local.goto(require('url').pathToFileURL(path.resolve('preview/index.html')).href);
 await local.waitForSelector('tbody tr');assert(await local.isHidden('#message'),'Demo must open without warnings');
 await local.evaluate(()=>document.fonts.ready);
 await local.click('#gather');await local.waitForFunction(()=>document.querySelector('#pagingTitle').innerText==='3 pages collected');
 for(const label of ['SKUs','Created'])await local.getByRole('checkbox',{name:label,exact:true}).uncheck();
 await local.mouse.move(0,0);
 await local.screenshot({path:'preview/demo.png'});
 await local.click('#reset');
 await local.setViewportSize({width:390,height:850});assert(await local.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await local.fill('#filter','207');assert.equal(await local.locator('tbody tr').count(),1);
 await download(local,'tests/demo.xlsx');
 if(process.env.LIVE)await liveChecks(scan,tab);
 assert.deepEqual(errors,[]);
 console.log('Extension capture, cleanup, filtering, table selection, paging, sorting, dedupe, ARIA, empty state, offline preview, mobile width and downloads OK');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{if(ctx)await ctx.close();server.close();fs.rmSync(tmp,{recursive:true,force:true})});