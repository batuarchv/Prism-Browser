const {test}=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const reach=require('../src/extension-reach.cjs');
const OTHER='chrome-extension://'+'b'.repeat(32)+'/vault.html';

test('a debugger stays on web pages and blank pages',()=>{
 for(const url of ['https://example.com/','http://localhost:3000/a','about:blank','','data:text/html,hi'])assert.equal(reach.debuggable(url),true,url);
 for(const url of ['file:///etc/hosts',' FILE:///etc/hosts',OTHER,'prism-notes://discover','devtools://devtools/bundled/inspector.html','chrome://gpu','view-source:https://example.com/','https://chromewebstore.google.com/detail/x','javascript:1',null,undefined,7])assert.equal(reach.debuggable(url),false,String(url));
 assert.equal(reach.inside('blob:https://example.com/1'),true);assert.equal(reach.inside(OTHER),false);assert.equal(reach.inside('file:///tmp/a.js'),false);});

test('a tab is sent to the web, a blank page or an installed extension, and nowhere else',()=>{
 const installed=id=>id==='a'.repeat(32);
 assert.equal(reach.tabAddress('https://example.com/',installed),true);assert.equal(reach.tabAddress('about:blank',installed),true);
 assert.equal(reach.tabAddress('chrome-extension://'+'a'.repeat(32)+'/options.html',installed),true);
 for(const url of ['file:///Users/me/Documents/a.pdf',OTHER,'devtools://devtools/x','chrome://settings','view-source:https://a.example/','data:text/html,x','prism-notes://do/tour',''])assert.equal(reach.tabAddress(url,installed),false,url);});

test('debugger commands that reach past the tab are refused',()=>{
 for(const [method,params] of [['Browser.getVersion'],['Target.createTarget',{url:'https://example.com/'}],['Storage.getCookies'],['IO.read',{handle:'1'}],['DOM.setFileInputFiles',{files:['/etc/hosts']}],['Page.setDownloadBehavior',{behavior:'allow',downloadPath:'/tmp'}],
  ['Page.navigate',{url:'file:///etc/hosts'}],['Page.navigate',{url:OTHER}],['Page.navigate',{url:'fi\nle:///etc/hosts'}],['Page.navigate',{}],['Page.navigate',{url:'view-source:file:///etc/hosts'}],['Network.loadNetworkResource',{url:'file:///etc/hosts'}],
  ['Input.dispatchDragEvent',{type:'drop',data:{items:[],files:['/etc/hosts']}}],['Network.getAllCookies'],['Network.clearBrowserCookies'],['Network.clearBrowserCache']])assert.notEqual(reach.refusal(method,params),'',method);
 for(const [method,params] of [['Runtime.evaluate',{expression:'1'}],['Page.navigate',{url:'https://example.com/'}],['Page.navigate',{url:'about:blank'}],['Page.captureScreenshot'],['Target.setAutoAttach',{autoAttach:true,flatten:true}],['Target.getTargetInfo'],
  ['Input.dispatchMouseEvent',{type:'mousePressed'}],['Input.dispatchDragEvent',{type:'drop',data:{items:[{mimeType:'text/plain',data:'x'}],files:[]}}],['Network.loadNetworkResource',{url:'https://example.com/app.js.map'}],['Network.getCookies'],['DOM.getDocument']])assert.equal(reach.refusal(method,params),'',method);});

// The real handlers, with a stand-in for Electron, the library's router and a tab.
function setup({url='https://example.com/'}={}){
 const Module=require('node:module'),realLoad=Module._load;Module._load=function(req,...rest){if(req==='electron')return {ipcMain:{on(){},handle(){},removeHandler(){}},BrowserWindow:function(){},shell:{},webContents:{fromId:()=>null},app:{getPath:()=>'/tmp'}};return realLoad.call(this,req,...rest);};
 delete require.cache[require.resolve('../src/extension-apis.cjs')];const {createExtensionApis}=require('../src/extension-apis.cjs');Module._load=realLoad;
 const handlers={},library=[];const router={handlers:new Map(),getHandler(name){const h=this.handlers.get(name);if(!h)throw Error(name+' is not a registered handler');return h;},apiHandler(){return (name,callback,opts={})=>{this.handlers.set(name,{callback,...opts});handlers[name]=callback;};},sendEvent(...args){sent.push(args);}};
 // What the library registers before Prism adds its own.
 for(const name of ['tabs.update','tabs.create'])router.handlers.set(name,{callback:(event,...args)=>{library.push([name,...args]);return {ok:true};},extensionContext:true,allowRemote:false});
 const sent=[],commands=[];
 const dbg=Object.assign(new EventEmitter(),{attached:false,attach(){this.attached=true;},detach(){this.attached=false;},isAttached(){return this.attached;},sendCommand:async(method,params,sessionId)=>{commands.push([method,params,sessionId]);return {};}});
 const wc=Object.assign(new EventEmitter(),{id:7,url,debugger:dbg,getURL(){return this.url;},getTitle:()=>'',isDestroyed:()=>false});
 const store=Object.assign(new EventEmitter(),{tabs:new Set([wc]),getTabById:id=>id===7?wc:null,tabDetailsCache:new Map()});const events=[];
 const apis=createExtensionApis({ses:{on(){},webRequest:{onBeforeSendHeaders(){},onHeadersReceived(){}},serviceWorkers:{},extensions:{on(){},getAllExtensions:()=>[],getExtension:id=>id==='a'.repeat(32)?{id}:null}},router,store,tabsApi:{updated(){},details:w=>({id:w.id})},groups:{},onDebugger:e=>events.push(e)});
 const extension={id:'a'.repeat(32),url:'chrome-extension://'+'a'.repeat(32)+'/',manifest:{permissions:['debugger','tabs']}};
 return {handlers,router,library,sent,commands,dbg,wc,store,events,apis,extension,call:(name,...args)=>router.getHandler(name).callback({extension},...args)};}

test('a debugger is not attached to a page off the web, or to a tab on its way to one',async()=>{
 for(const url of ['file:///etc/hosts',OTHER,'prism-notes://discover']){const s=setup({url});await assert.rejects(async()=>s.call('debugger.attach',{tabId:7}));assert.equal(s.dbg.attached,false,url);}
 const s=setup({url:''});s.wc.emit('did-start-navigation',{url:OTHER,isMainFrame:true,isSameDocument:false},OTHER,false,true);
 await assert.rejects(async()=>s.call('debugger.attach',{tabId:7}));assert.equal(s.dbg.attached,false);
 // The tab got there or gave up: what counts is the page it shows.
 s.wc.emit('did-fail-load',{},-3,'ERR_ABORTED',OTHER,true);await s.call('debugger.attach',{tabId:7});assert.equal(s.dbg.attached,true);});

test('a debugger lets go before its tab leaves the web',async()=>{
 for(const [event,args] of [['did-start-navigation',[{url:'file:///etc/hosts',isMainFrame:true,isSameDocument:false},'file:///etc/hosts',false,true]],['did-redirect-navigation',[{},OTHER,false,true]],['did-navigate',[{},'prism-notes://release']]]){
  const s=setup();await s.call('debugger.attach',{tabId:7});assert.equal(s.dbg.attached,true);
  s.wc.emit(event,...args);assert.equal(s.dbg.attached,false,event);assert.deepEqual(s.events.at(-1),{tabId:7,extensionId:s.extension.id,attached:false});
  assert.ok(s.sent.some(a=>a[1]==='debugger.onDetach'),event);
  await assert.rejects(async()=>s.call('debugger.sendCommand',{tabId:7},'Runtime.evaluate',{expression:'1'}));}
 // Frames, and moves inside the page, change nothing; nor does going from one web page to the next.
 const s=setup();await s.call('debugger.attach',{tabId:7});
 s.wc.emit('did-start-navigation',{url:OTHER,isMainFrame:false,isSameDocument:false},OTHER,false,false);s.wc.emit('did-start-navigation',{url:'https://example.com/#a',isMainFrame:true,isSameDocument:true},'https://example.com/#a',true,true);
 s.wc.emit('did-start-navigation',{url:'https://example.org/',isMainFrame:true,isSameDocument:false},'https://example.org/',false,true);s.wc.emit('did-navigate',{},'https://example.org/');assert.equal(s.dbg.attached,true);});

test('a tab added later is watched as well',async()=>{
 const s=setup();const later=Object.assign(new EventEmitter(),{id:9,url:'',debugger:Object.assign(new EventEmitter(),{attached:false,attach(){this.attached=true;},detach(){this.attached=false;},isAttached(){return this.attached;},sendCommand:async()=>({})}),getURL(){return this.url;},isDestroyed:()=>false});
 s.store.tabs.add(later);s.store.getTabById=id=>id===9?later:id===7?s.wc:null;s.store.emit('tab-added',later);
 later.emit('did-start-navigation',{url:OTHER,isMainFrame:true,isSameDocument:false},OTHER,false,true);
 await assert.rejects(async()=>s.call('debugger.attach',{tabId:9}));assert.equal(later.debugger.attached,false);});

test('refused debugger commands never reach the tab',async()=>{
 const s=setup();await s.call('debugger.attach',{tabId:7});
 for(const [method,params] of [['Page.navigate',{url:'file:///etc/hosts'}],['Page.navigate',{url:OTHER,frameId:'F'}],['DOM.setFileInputFiles',{files:['/etc/hosts'],nodeId:1}],['Target.attachToTarget',{targetId:'x'}]])await assert.rejects(async()=>s.call('debugger.sendCommand',{tabId:7},method,params),method);
 assert.deepEqual(s.commands,[]);
 await s.call('debugger.sendCommand',{tabId:7},'Page.navigate',{url:'https://example.org/'});assert.deepEqual(s.commands,[['Page.navigate',{url:'https://example.org/'},undefined]]);});

test('a frame that is not part of the web is let go and stays unseen',async()=>{
 const s=setup();await s.call('debugger.attach',{tabId:7});const seen=()=>s.sent.filter(a=>a[1]==='debugger.onEvent').map(a=>[a[3],a[4]?.sessionId]);
 s.dbg.emit('message',{},'Target.attachedToTarget',{sessionId:'WEB',targetInfo:{targetId:'T1',type:'iframe',url:'https://ads.example/frame'},waitingForDebugger:false});
 s.dbg.emit('message',{},'Target.attachedToTarget',{sessionId:'EXT',targetInfo:{targetId:'T2',type:'iframe',url:OTHER},waitingForDebugger:false});
 assert.deepEqual(seen(),[['Target.attachedToTarget','WEB']]);assert.deepEqual(s.commands,[['Target.detachFromTarget',{sessionId:'EXT'},undefined]]);
 await assert.rejects(async()=>s.call('debugger.sendCommand',{tabId:7,sessionId:'EXT'},'Runtime.evaluate',{expression:'1'}));
 s.dbg.emit('message',{},'Runtime.executionContextCreated',{context:{}},'EXT');s.dbg.emit('message',{},'Target.detachedFromTarget',{sessionId:'EXT',targetId:'T2'});assert.equal(seen().length,1);
 await s.call('debugger.sendCommand',{tabId:7,sessionId:'WEB'},'Runtime.evaluate',{expression:'1'});assert.deepEqual(s.commands.at(-1),['Runtime.evaluate',{expression:'1'},'WEB']);
 // A web frame that moves to such a page is let go then, and the extension is told it is gone.
 s.dbg.emit('message',{},'Target.targetInfoChanged',{targetInfo:{targetId:'T1',type:'iframe',url:OTHER}});
 assert.deepEqual(s.commands.at(-1),['Target.detachFromTarget',{sessionId:'WEB'},undefined]);assert.deepEqual(seen().at(-1),['Target.detachedFromTarget','WEB']);
 await assert.rejects(async()=>s.call('debugger.sendCommand',{tabId:7,sessionId:'WEB'},'Runtime.evaluate',{expression:'1'}));
 // A session the tab never announced is not passed on.
 await assert.rejects(async()=>s.call('debugger.sendCommand',{tabId:7,sessionId:'MADE-UP'},'Runtime.evaluate',{expression:'1'}));});

test('a frame with no page yet can only be got ready',async()=>{
 const s=setup();await s.call('debugger.attach',{tabId:7});let now='';
 s.dbg.sendCommand=async(method,params,sessionId)=>{s.commands.push([method,params,sessionId]);return method==='Target.getTargetInfo'?{targetInfo:{targetId:params.targetId,url:now}}:{};};
 s.dbg.emit('message',{},'Target.attachedToTarget',{sessionId:'NEW',targetInfo:{targetId:'T3',type:'iframe',url:''},waitingForDebugger:true});
 for(const method of ['Page.enable','Runtime.enable','Runtime.runIfWaitingForDebugger','Target.setAutoAttach'])await s.call('debugger.sendCommand',{tabId:7,sessionId:'NEW'},method,{});
 for(const [method,params] of [['Page.addScriptToEvaluateOnNewDocument',{source:'1'}],['Runtime.evaluate',{expression:'1'}],['DOM.getDocument',{}],['Fetch.fulfillRequest',{requestId:'1',responseCode:200}]])await assert.rejects(async()=>s.call('debugger.sendCommand',{tabId:7,sessionId:'NEW'},method,params),/not loaded yet/,method);
 assert.ok(!s.commands.some(c=>c[2]==='NEW'&&!/enable$|runIfWaiting|setAutoAttach/.test(c[0])));
 // Its page turns out to be another extension's: gone. A second one turns out to be a web page: usable.
 now=OTHER;await assert.rejects(async()=>s.call('debugger.sendCommand',{tabId:7,sessionId:'NEW'},'Runtime.evaluate',{expression:'1'}),/No session/);assert.deepEqual(s.commands.at(-1),['Target.detachFromTarget',{sessionId:'NEW'},undefined]);
 s.dbg.emit('message',{},'Target.attachedToTarget',{sessionId:'NEW2',targetInfo:{targetId:'T4',type:'iframe',url:''},waitingForDebugger:false});now='https://pay.example/frame';
 await s.call('debugger.sendCommand',{tabId:7,sessionId:'NEW2'},'Runtime.evaluate',{expression:'1'});assert.deepEqual(s.commands.at(-1),['Runtime.evaluate',{expression:'1'},'NEW2']);
 s.dbg.emit('message',{},'Target.attachedToTarget',{sessionId:'NEW3',targetInfo:{targetId:'T5',type:'iframe',url:''},waitingForDebugger:false});s.dbg.emit('message',{},'Target.targetInfoChanged',{targetInfo:{targetId:'T5',url:'https://pay.example/two'}});
 const before=s.commands.length;await s.call('debugger.sendCommand',{tabId:7,sessionId:'NEW3'},'Runtime.evaluate',{expression:'1'});assert.equal(s.commands.length,before+1);});

test('when a frame of the page sets off for a page off the web, every frame session is let go',async()=>{
 const s=setup();await s.call('debugger.attach',{tabId:7});
 s.dbg.emit('message',{},'Target.attachedToTarget',{sessionId:'A',targetInfo:{targetId:'T1',type:'iframe',url:'https://one.example/'}});s.dbg.emit('message',{},'Target.attachedToTarget',{sessionId:'B',targetInfo:{targetId:'T2',type:'iframe',url:'https://two.example/'}});
 s.wc.emit('did-start-navigation',{url:'https://three.example/',isMainFrame:false,isSameDocument:false},'https://three.example/',false,false);assert.equal(s.commands.length,0);
 s.wc.emit('did-start-navigation',{url:OTHER,isMainFrame:false,isSameDocument:false},OTHER,false,false);
 assert.deepEqual(s.commands.map(c=>[c[0],c[1].sessionId]),[['Target.detachFromTarget','A'],['Target.detachFromTarget','B']]);assert.equal(s.dbg.attached,true);
 for(const id of ['A','B'])await assert.rejects(async()=>s.call('debugger.sendCommand',{tabId:7,sessionId:id},'Runtime.evaluate',{expression:'1'}));
 await s.call('debugger.sendCommand',{tabId:7},'Runtime.evaluate',{expression:'1'});});

test('tabs.update and tabs.create only pass on addresses a tab may go to',async()=>{
 const s=setup();
 for(const args of [[7,{url:'file:///etc/hosts'}],[{url:OTHER}],[7,{url:'devtools://devtools/bundled/inspector.html'}],[{url:'view-source:file:///etc/hosts'}]]){await assert.rejects(async()=>s.call('tabs.update',...args));await assert.rejects(async()=>s.call('tabs.create',args.at(-1)));}
 assert.deepEqual(s.library,[]);
 await s.call('tabs.update',7,{url:'https://example.org/'});await s.call('tabs.update',{muted:true});await s.call('tabs.create',{url:'options.html'});await s.call('tabs.create',{});
 assert.deepEqual(s.library,[['tabs.update',7,{url:'https://example.org/'}],['tabs.update',{muted:true}],['tabs.create',{url:'options.html'}],['tabs.create',{}]]);
 assert.equal(s.router.getHandler('tabs.update').extensionContext,true);});

test('a picture of the tab is only taken of a web page',async()=>{
 const s=setup({url:'file:///etc/hosts'});s.store.getActiveTabOfCurrentWindow=()=>s.wc;s.wc.capturePage=async()=>assert.fail('no picture');
 await assert.rejects(async()=>s.call('tabs.captureVisibleTab',{}));});
