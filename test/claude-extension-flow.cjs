// 0.57 (smoke profile only): the Chrome APIs Claude in Chrome needs, end to end in real Prism.
// 1) A probe extension calls each API from an extension page and from its service worker: debugger (CDP evaluate,
//    screenshot, click, events), tab groups, captureVisibleTab, offscreen, identity, declarativeNetRequest headers,
//    downloads, getContexts, storage.managed, lastError, ⌘E command, and a message from an externally_connectable page.
//    https://connect.test/ is served by the test itself (session protocol handler), so no network is needed.
// 2) The real Claude extension (PRISM_CLAUDE_EXT=<unpacked folder>), if given: its worker starts without errors and its
//    side panel opens on the active tab. Screenshot: reports/claude-extension/panel.png.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(check,message,ms=10000){const deadline=Date.now()+ms;let last;while(!(last=await check())){if(Date.now()>deadline)throw Error(message);await delay(100);}return last;}
function fixture(root,name,files){const dir=path.join(root,name);fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});for(const [file,body] of Object.entries(files))fs.writeFileSync(path.join(dir,file),typeof body==='string'?body:JSON.stringify(body));return dir;}
const results=[];const check=(name,ok,detail)=>{results.push({name,ok:!!ok,detail});console.log((ok?'PASS ':'FAIL ')+name+(detail!==undefined?' '+JSON.stringify(detail).slice(0,300):''));};

exports.run=async({app,win,action,snapshot,services,sidePanels,makeTab,selectTab,settings,extensionApi})=>{
 const {BrowserWindow,session,webContents}=require('electron');
 const out=path.resolve(__dirname,'../reports/claude-extension');fs.mkdirSync(out,{recursive:true});
 const logs=[];
 try{
  await win.webContents.executeJavaScript('finishSetup()').catch(()=>{});
  const first=makeTab('https://connect.test/page.html');const ses=first.view.webContents.session;
  ses.serviceWorkers.on('console-message',(_e,d)=>logs.push({where:'worker',level:d.level,message:String(d.message).slice(0,400),source:d.sourceUrl}));
  app.on('web-contents-created',(_e,wc)=>wc.on('console-message',(e)=>{if(e.level==='error'||e.level==='warning')logs.push({where:wc.getURL().slice(0,80),level:e.level,message:String(e.message).slice(0,400)});}));
  const seen=[];
  await ses.protocol.handle('https',async request=>{const u=new URL(request.url);seen.push({url:request.url,headers:Object.fromEntries(request.headers)});
   if(u.hostname!=='connect.test')return new Response('offline',{status:404});
   if(u.pathname==='/auth')return new Response(null,{status:302,headers:{Location:u.searchParams.get('to')}});
   if(u.pathname==='/echo')return new Response(JSON.stringify(Object.fromEntries(request.headers)),{headers:{'content-type':'application/json','access-control-allow-origin':'*'}});
   return new Response(`<!doctype html><title>connect ${u.pathname}</title><button id=b style="position:fixed;left:10px;top:10px;width:200px;height:80px" onclick="document.title='clicked'">Click</button><input id=i style="position:fixed;left:10px;top:120px">`,{headers:{'content-type':'text/html'}});});
  settings.downloadDirectory=fs.mkdtempSync(path.join(os.tmpdir(),'prism-dl-'));
  selectTab(first.id);await eventually(()=>!first.view.webContents.isLoading()&&first.view.webContents.getURL().startsWith('https://connect.test'),'fixture page loads');

  const root=path.join(app.getPath('userData'),'claude-api-fixtures');
  const probe=await services.installExtension(fixture(root,'probe',{
   'manifest.json':{manifest_version:3,name:'API probe',version:'1.0',
    permissions:['sidePanel','storage','activeTab','scripting','debugger','tabGroups','tabs','alarms','offscreen','identity','declarativeNetRequestWithHostAccess','downloads','nativeMessaging'],
    host_permissions:['<all_urls>'],background:{service_worker:'sw.js'},action:{default_title:'Probe'},
    externally_connectable:{matches:['https://connect.test/*']},commands:{'toggle-side-panel':{suggested_key:{default:'Ctrl+E',mac:'Command+E'},description:'Toggle'}}},
   'sw.js':`    const log=(k,v)=>chrome.storage.local.set({[k]:v});
    log('swApis',['debugger','tabGroups','offscreen','identity','declarativeNetRequest','downloads','sidePanel','alarms'].filter(n=>chrome[n]).concat(typeof chrome.tabs.group==='function'?['tabs.group']:[],typeof chrome.runtime.getContexts==='function'?['getContexts']:[],typeof chrome.tabs.captureVisibleTab==='function'?['captureVisibleTab']:[]));
    chrome.debugger.onEvent.addListener((source,method,params)=>{if(method==='Page.frameNavigated')log('swEvent',{tabId:source.tabId,method,url:params.frame.url});});
    chrome.runtime.onMessageExternal.addListener((message,sender,sendResponse)=>{(async()=>{await new Promise(r=>setTimeout(r,50));sendResponse({pong:message.type,origin:sender.origin,tab:sender.tab?.id??null});})();return true;});
    chrome.commands.onCommand.addListener((name,tab)=>log('command',{name,tab:tab?.id??null}));
    chrome.runtime.onMessage.addListener((m,s,r)=>{if(m==='offscreen-ready')log('offscreen',{at:Date.now(),url:s.url});});`,
   'offscreen.html':'<script src="offscreen.js"></script>','offscreen.js':"chrome.runtime.sendMessage('offscreen-ready');",
   'page.html':'<title>probe</title>','framed.html':'<title>framed</title><iframe id=f src="https://connect.test/inframe.html" width=300 height=200></iframe>'}),false);
  const id=probe.id;
  await delay(1500);
  const page=new BrowserWindow({show:false,webPreferences:{session:ses,sandbox:true,contextIsolation:true}});await page.loadURL(`chrome-extension://${id}/page.html`);
  const run=code=>page.webContents.executeJavaScript(`(async()=>{try{return await (async()=>{${code}})();}catch(e){return {error:String(e&&e.message||e)};}})()`);
  const tabId=first.view.webContents.id;

  check('service worker sees the APIs',(await eventually(async()=>(await run("return (await chrome.storage.local.get('swApis')).swApis"))?.length>=11&&await run("return (await chrome.storage.local.get('swApis')).swApis"),'sw apis',8000)).length>=11,await run("return (await chrome.storage.local.get('swApis')).swApis"));
  // debugger
  check('debugger.getTargets lists the tab',(await run(`return (await chrome.debugger.getTargets()).some(t=>t.tabId===${tabId})`))===true);
  check('debugger.attach',(await run(`await chrome.debugger.attach({tabId:${tabId}},'1.3');return 'ok'`))==='ok');
  check('second attach is refused',/already attached/.test((await run(`await chrome.debugger.attach({tabId:${tabId}},'1.3');return 'ok'`))?.error||''));
  check('Runtime.evaluate',(await run(`return (await chrome.debugger.sendCommand({tabId:${tabId}},'Runtime.evaluate',{expression:'6*7',returnByValue:true})).result.value`))===42);
  const shot=await run(`return (await chrome.debugger.sendCommand({tabId:${tabId}},'Page.captureScreenshot',{format:'png'})).data.length`);check('Page.captureScreenshot',shot>1000,shot);
  await run(`for(const type of ['mousePressed','mouseReleased'])await chrome.debugger.sendCommand({tabId:${tabId}},'Input.dispatchMouseEvent',{type,x:100,y:50,button:'left',clickCount:1});return 1`);
  check('Input.dispatchMouseEvent clicks the page',await eventually(()=>first.view.webContents.getTitle()==='clicked','click',4000).catch(()=>false),first.view.webContents.getTitle());
  await run(`await chrome.debugger.sendCommand({tabId:${tabId}},'Runtime.evaluate',{expression:'document.getElementById("i").focus()'});await chrome.debugger.sendCommand({tabId:${tabId}},'Input.insertText',{text:'hello'});return 1`);
  check('Input.insertText types',(await first.view.webContents.executeJavaScript('document.getElementById("i").value'))==='hello');
  check('browser-level CDP is refused',/wasn't found/.test((await run(`return await chrome.debugger.sendCommand({tabId:${tabId}},'Browser.getVersion')`))?.error||''));
  await run(`await chrome.debugger.sendCommand({tabId:${tabId}},'Page.enable');return 1`);first.view.webContents.reload();
  check('debugger.onEvent reaches the worker',await eventually(async()=>(await run("return (await chrome.storage.local.get('swEvent')).swEvent"))?.method==='Page.frameNavigated','event',8000).catch(()=>false));
  check('debugger.detach',(await run(`await chrome.debugger.detach({tabId:${tabId}});return 'ok'`))==='ok');
  check('lastError for callbacks',(await run(`return await new Promise(r=>chrome.debugger.detach({tabId:${tabId}},()=>r(chrome.runtime.lastError?.message||'none')))`))?.includes?.('not attached'));
  // tab groups
  await eventually(()=>!first.view.webContents.isLoading(),'reloaded');
  const second=makeTab('https://connect.test/two.html',true);await eventually(()=>second.view&&!second.view.webContents.isLoading(),'second tab');const tab2=second.view.webContents.id;
  const gid=await run(`return await chrome.tabs.group({tabIds:[${tabId}]})`);check('tabs.group',Number.isInteger(gid)&&gid>0,gid);
  await run(`await chrome.tabs.group({groupId:${gid},tabIds:[${tab2}]});return 1`);
  await run(`await chrome.tabGroups.update(${gid},{title:'Claude',color:'orange'});return 1`);
  check('tabGroups.get',JSON.stringify(await run(`const g=await chrome.tabGroups.get(${gid});return {title:g.title,color:g.color}`))==='{"title":"Claude","color":"orange"}');
  check('Prism shows the group',snapshot().tabs.filter(t=>t.groupName==='Claude').length===2,snapshot().tabs.map(t=>[t.groupName,t.group]));
  check('tabs.get reports groupId',(await run(`return (await chrome.tabs.get(${tab2})).groupId`))===gid);
  check('tabs.query by groupId',(await run(`return (await chrome.tabs.query({groupId:${gid}})).length`))===2);
  await run(`await chrome.tabs.ungroup([${tabId},${tab2}]);return 1`);
  check('tabs.ungroup',!snapshot().tabs.some(t=>t.group)&&(await run(`return (await chrome.tabs.get(${tabId})).groupId`))===-1);
  // screenshots
  selectTab(first.id);await delay(500);
  const cap=await run(`return await chrome.tabs.captureVisibleTab({format:'jpeg',quality:60})`);check('tabs.captureVisibleTab',typeof cap==='string'&&cap.startsWith('data:image/jpeg;base64,')&&cap.length>1000,typeof cap==='string'?cap.slice(0,40):cap);
  // offscreen
  await run(`await chrome.offscreen.createDocument({url:'offscreen.html',reasons:[chrome.offscreen.Reason.AUDIO_PLAYBACK],justification:'test'});return 1`);
  check('offscreen document talks to the worker',await eventually(async()=>(await run("return (await chrome.storage.local.get('offscreen')).offscreen"))?.url?.endsWith('offscreen.html'),'offscreen',6000).catch(()=>false));
  check('offscreen.hasDocument',(await run(`return await chrome.offscreen.hasDocument()`))===true);
  const contexts=await run(`return (await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT']})).map(c=>c.documentUrl)`);check('runtime.getContexts',Array.isArray(contexts)&&contexts.length===1,contexts);
  await run(`await chrome.offscreen.closeDocument();return 1`);check('offscreen.closeDocument',(await run(`return await chrome.offscreen.hasDocument()`))===false);
  // identity
  check('identity.getRedirectURL',(await run(`return chrome.identity.getRedirectURL('cb')`))===`https://${id}.chromiumapp.org/cb`);
  const flow=await run(`return await chrome.identity.launchWebAuthFlow({url:'https://connect.test/auth?to='+encodeURIComponent(chrome.identity.getRedirectURL('cb')+'?code=abc'),interactive:false,abortOnLoadForNonInteractive:false,timeoutMsForNonInteractive:5000})`);
  check('identity.launchWebAuthFlow returns the redirect',flow===`https://${id}.chromiumapp.org/cb?code=abc`,flow);
  const noFlow=await run(`return await chrome.identity.launchWebAuthFlow({url:'https://connect.test/login',interactive:false})`);check('non-interactive flow that needs a user fails',/interaction/.test(noFlow?.error||''),noFlow);
  // declarativeNetRequest
  await run(`await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:[1],addRules:[{id:1,priority:1,action:{type:'modifyHeaders',requestHeaders:[{header:'x-prism-test',operation:'set',value:'yes'}]},condition:{urlFilter:'https://connect.test/echo',resourceTypes:['xmlhttprequest','other']}}]});return 1`);
  check('getSessionRules',(await run(`return (await chrome.declarativeNetRequest.getSessionRules()).length`))===1);
  const server=require('node:http').createServer((req,res)=>{res.setHeader('access-control-allow-origin','*');res.setHeader('content-type','application/json');res.end(JSON.stringify(req.headers));});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const echoURL=`http://127.0.0.1:${server.address().port}/echo`;
  await run(`await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:[1],addRules:[{id:1,priority:1,action:{type:'modifyHeaders',requestHeaders:[{header:'x-prism-test',operation:'set',value:'yes'}]},condition:{urlFilter:'${echoURL}',resourceTypes:['xmlhttprequest','other']}}]});return 1`);
  const echoed=await page.webContents.executeJavaScript(`fetch('${echoURL}').then(r=>r.json())`).catch(e=>({error:e.message}));server.close();
  check('session rule sets the request header',echoed['x-prism-test']==='yes',echoed);
  await run(`await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:[1]});return 1`);
  // downloads
  const dl=await run(`return await chrome.downloads.download({url:'data:image/gif;base64,R0lGODlhAQABAAAAACw=',filename:'../claude-test.gif'})`);
  check('downloads.download writes the file',Number.isInteger(dl)&&fs.existsSync(path.join(settings.downloadDirectory,'claude-test.gif')),dl);
  check('downloads.search',(await run(`return (await chrome.downloads.search({id:${dl}}))[0]?.state`))==='complete');
  // storage.managed
  await run(`await chrome.storage.local.set({policy:'local'});return 1`);check('storage.managed is empty, not storage.local',JSON.stringify(await run(`return await chrome.storage.managed.get('policy')`))==='{}');
  // externally_connectable
  const reply=await first.view.webContents.executeJavaScript(`new Promise(r=>chrome.runtime.sendMessage(${JSON.stringify(id)},{type:'ping'},v=>r(v??{lastError:chrome.runtime.lastError?.message,type:typeof chrome.runtime.sendMessage})))`).catch(e=>({error:e.message}));
  check('claude.ai-style page messages the extension',reply?.pong==='ping'&&reply.origin==='https://connect.test'&&reply.tab===tabId,reply);
  // The same from claude.ai inside the extension's own page (Claude's side panel embeds claude.ai/cic in an iframe).
  {await run(`await chrome.sidePanel.setOptions({path:'framed.html',enabled:true});return 1`);sidePanels().open(id);
   const host={webContents:await eventually(()=>{const wc=sidePanels().webContents();return wc&&wc.getURL().endsWith('framed.html')&&!wc.isLoading()&&wc;},'probe panel',8000)},close=()=>sidePanels().close(id);
   const frame=await eventually(()=>host.webContents.mainFrame.frames.find(f=>f.url.startsWith('https://connect.test/inframe')&&f),'iframe loads',8000).catch(()=>null);
   const framed=frame?await frame.executeJavaScript(`new Promise(r=>chrome.runtime.sendMessage(${JSON.stringify(id)},{type:'ping'},v=>r(v??{lastError:chrome.runtime.lastError?.message})))`).catch(e=>({error:e.message})):{error:'no frame'};
   if(frame)framed.debug=await frame.executeJavaScript('[String(chrome.runtime.sendMessage).slice(0,60),JSON.stringify([...location.ancestorOrigins]),window===window.top]').catch(e=>e.message);check('claude.ai framed in the extension page messages it',framed?.pong==='ping'&&framed.origin==='https://connect.test'&&framed.tab===null,framed);close();}
  const other=makeTab('https://other.test/x.html',true);await eventually(()=>other.view&&!other.view.webContents.isLoading(),'other');
  check('other sites get no bridge',(await other.view.webContents.executeJavaScript('typeof window.chrome?.runtime?.sendMessage'))!=='function');
  // ⌘E (Command+E on macOS, Ctrl+E elsewhere)
  const mac=process.platform==='darwin';first.view.webContents.focus();first.view.webContents.sendInputEvent({type:'keyDown',keyCode:'E',modifiers:[mac?'meta':'control']});
  check('extension shortcut reaches commands.onCommand',await eventually(async()=>(await run("return (await chrome.storage.local.get('command')).command"))?.name==='toggle-side-panel','command',5000).catch(()=>false),await run("return (await chrome.storage.local.get('command')).command"));
  page.destroy();

  // The real extension.
  const claudeDir=process.env.PRISM_CLAUDE_EXT;
  if(claudeDir&&fs.existsSync(path.join(claudeDir,'manifest.json'))){
   const since=logs.length;const claude=await services.installExtension(claudeDir,false);check('Claude installs',claude?.id==='fcoeoabgfenejglbffodgkkbkcdhcgfn',claude?.id);
   await delay(4000);
   const running=await ses.serviceWorkers.startWorkerForScope(`chrome-extension://${claude.id}/`).then(()=>true,e=>e.message);check('Claude worker runs',running===true,running);
   selectTab(first.id);await delay(500);
   await action('extension-action',{id:claude.id});
   const panel=await eventually(()=>snapshot().sidePanel?.id===claude.id&&sidePanels().webContents(),'Claude side panel opens',10000).catch(()=>null);check('Claude side panel opens',!!panel);
   if(panel){await eventually(()=>!panel.isLoading(),'panel loads',15000).catch(()=>{});await delay(5000);
    const text=await panel.executeJavaScript('document.body.innerText.slice(0,400)').catch(e=>e.message);check('Claude panel renders',typeof text==='string'&&text.trim().length>0,text);
    // Signed in, the panel shows claude.ai/cic in an iframe that talks to the extension; signed out it may not exist yet.
    const cic=panel.mainFrame.framesInSubtree.find(f=>f.url.startsWith('https://claude.ai/'));
    if(cic)check('Claude panel’s claude.ai frame has the bridge',!/native code/.test(await cic.executeJavaScript('String(chrome.runtime.sendMessage)').catch(e=>'native code '+e.message)));
    fs.writeFileSync(path.join(out,'panel.png'),(await panel.capturePage()).toPNG());fs.writeFileSync(path.join(out,'window.png'),(await win.webContents.capturePage()).toPNG());}
   const errors=logs.slice(since).filter(l=>l.level==='error'||l.level===3||l.level==='warning'||l.level===2);
   fs.writeFileSync(path.join(out,'claude-logs.json'),JSON.stringify(errors,null,1));
   const notSupported=errors.filter(l=>/not supported in Prism|is not a function|Cannot read properties of undefined/.test(l.message));check('Claude logs no missing-API errors',notSupported.length===0,notSupported.slice(0,6));
  }
 }catch(error){check('flow',false,error.stack);}
 finally{fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({results,logs:logs.slice(-200)},null,1));
  const failed=results.filter(r=>!r.ok);console.log(`CLAUDE-FLOW ${results.length-failed.length}/${results.length} passed`);app.exit(failed.length?1:0);}
};
