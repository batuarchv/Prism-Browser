// 0.1 Beta: what a web page or an extension can set off in Prism (PRISM_TEST_FLOW=reach-flow.cjs).
// 1. A web page that asks for the address of a button on Prism's own pages runs nothing, and can't show those pages
//    inside itself.
// 2. The same button on Discover Prism works.
// 3. A tab is never sent to a file: address: not by loading it, not by an extension's tabs.update or debugger. Its
//    session hands out Reader's own page and no other file.
// 4. An extension's debugger lets go when its tab leaves the web, and nothing it left behind runs there.
const http=require('node:http'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');const {webContents}=require('electron');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,tabs,snapshot,makeTab,extensionApi})=>{
 const active=()=>tabs.find(t=>t.id===snapshot().activeId),page=()=>webContents.fromId(snapshot().activeWebContentsId);
 const server=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html'});
  r.end(q.url==='/asks'?'<title>Asks</title><img src="prism-notes://do/privacy-report"><link rel="stylesheet" href="prism-notes://do/privacy-report"><iframe src="prism-notes://do/privacy-report"></iframe><iframe id="own" src="prism-notes://discover"></iframe><a id="link" href="prism-notes://do/privacy-report">x</a>':'<title>Fine</title><p>fine</p>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{
  await delay(1500);
  // 1. Asking for a button's address from a web page.
  makeTab(base+'/asks',true);for(let i=0;i<40&&page()?.getTitle()!=='Asks';i++)await delay(200);await delay(1500);
  assert.equal(snapshot().popover.open,null,'a web page that asks for a button’s address opens nothing');
  const own=page().mainFrame.frames.find(f=>f.url.startsWith('prism-notes://discover'));
  assert.ok(!own||!(await own.executeJavaScript('document.querySelectorAll("li").length').catch(()=>0)),'Discover Prism is not shown inside a web page');
  // 2. The button itself.
  await action('discover');for(let i=0;i<40&&active()?.url!=='prism-notes://discover';i++)await delay(200);await delay(800);
  await page().executeJavaScript(`document.querySelector('a[href="prism-notes://do/privacy-report"]').click()`);for(let i=0;i<20&&snapshot().popover.open!=='blocking';i++)await delay(200);
  assert.equal(snapshot().popover.open,'blocking','the button on Discover Prism opens the privacy report');assert.equal(active().url,'prism-notes://discover','and the page stays put');await action('close-tools');
  // 3. A file: address never loads in a tab.
  const t=makeTab(base+'/fine',true);for(let i=0;i<40&&page()?.getTitle()!=='Fine';i++)await delay(200);const wc=t.view.webContents;
  const direct=await wc.loadURL('file:///etc/hosts').then(()=>'loaded',()=>'refused');assert.equal(direct,'refused','a tab does not load a file: address');
  await wc.loadURL(base+'/fine');
  // The tab's session hands out Reader's own page, which is shown from there, and no other file: not Prism's window, not its program.
  const src=path.join(__dirname,'..','src'),got=file=>wc.session.fetch(pathToFileURL(file).href).then(r=>r.ok?'given':'refused',()=>'refused');
  assert.equal(await got(path.join(src,'reader.html')),'given','Reader’s page');
  for(const file of ['/etc/hosts',path.join(src,'index.html'),path.join(src,'main.cjs'),path.join(src,'..','package.json')])assert.equal(await got(file),'refused',file);
  const api=extensionApi();assert.ok(api?.ctx?.router,'the extension library is running');
  const extension={id:'a'.repeat(32),url:'chrome-extension://'+'a'.repeat(32)+'/',manifest:{permissions:['debugger','tabs']}};
  const call=(name,...args)=>Promise.resolve().then(()=>api.ctx.router.getHandler(name).callback({type:'frame',sender:win.webContents,extension},...args)).then(value=>({value}),error=>({error:error.message}));
  for(const url of ['file:///etc/hosts','devtools://devtools/bundled/inspector.html','view-source:file:///etc/hosts']){const r=await call('tabs.update',wc.id,{url});assert.ok(r.error,'tabs.update to '+url+' is refused');}
  await delay(400);assert.equal(wc.getURL(),base+'/fine','the tab stayed where it was');
  // 4. The debugger.
  assert.ok(!(await call('debugger.attach',{tabId:wc.id})).error,'a debugger attaches to a web page');
  for(const [method,params] of [['Page.enable',{}],['Page.addScriptToEvaluateOnNewDocument',{source:'window.__left=1'}]])assert.ok(!(await call('debugger.sendCommand',{tabId:wc.id},method,params)).error,method);
  for(const [method,params] of [['Page.navigate',{url:'file:///etc/hosts'}],['Page.navigate',{url:'prism-notes://discover'}],['DOM.setFileInputFiles',{files:['/etc/hosts'],nodeId:1}],['Browser.getVersion',{}]])assert.ok((await call('debugger.sendCommand',{tabId:wc.id},method,params)).error,method+' is refused');
  await wc.loadURL(base+'/fine');assert.equal(await wc.executeJavaScript('window.__left'),1,'on the web its script still runs');assert.equal(wc.debugger.isAttached(),true);
  await wc.loadURL('prism-notes://release');
  assert.equal(wc.debugger.isAttached(),false,'the debugger let go when the tab left the web');assert.equal(await wc.executeJavaScript('typeof window.__left'),'undefined','nothing it left behind ran on Prism’s own page');
  assert.ok((await call('debugger.attach',{tabId:wc.id})).error,'and it can’t attach there');
  console.log('REACH FLOW OK');
 }catch(error){console.error(error);process.exitCode=1;}
 finally{server.close();app.exit(process.exitCode||0);}
};
