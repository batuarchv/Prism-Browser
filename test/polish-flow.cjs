// The polished places of 0.1.1 end to end (PRISM_TEST_FLOW=polish-flow.cjs): a site grows out of its start page tile and
// its view only takes its place once it has drawn, a stopped page says so and comes back, find has its own window and
// never moves the page, suggestions go with their tab, messages show over the page when the sidebar is hidden, a closed
// tab's row leaves, and the loading light ends with the page.
const assert=require('node:assert/strict'),http=require('node:http');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,makeTab,selectTab,tabs,snapshot})=>{
 const {Menu,BrowserWindow}=require('electron');const checks=[],check=name=>{checks.push(name);console.log('ok -',name);};
 const until=async(f,what,ms=9000)=>{const end=Date.now()+ms;for(;;){try{const v=await f();if(v)return v;}catch{}if(Date.now()>end)throw Error('Timed out: '+what);await delay(40);}};
 const js=code=>win.webContents.executeJavaScript(code);const windowOf=name=>BrowserWindow.getAllWindows().find(w=>!w.isDestroyed()&&w.webContents.getURL().endsWith('/'+name));
 const seen=async sel=>js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});return !!e&&!e.hidden&&e.getClientRects().length>0})()`);
 const menu=label=>{for(const top of Menu.getApplicationMenu().items){const i=top.submenu?.items.find(i=>i.label===label);if(i)return i;}throw Error('No menu item '+label);};
 let hold=0;const server=http.createServer((q,res)=>setTimeout(()=>res.end(`<title>Page ${q.url}</title><style>body{background:#fff}</style><p>light and more light and light</p>`),hold));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const loaded=t=>until(()=>t.view&&!t.view.webContents.isLoading()&&t.view.webContents.getURL().startsWith(base),'loaded '+t.url);
 try{
  await js('finishSetup()').catch(()=>{});win.show();
  // The start page: one grid, and a tile that becomes the page.
  await action('save-bookmark',{title:'Light',url:base+'/light',favorite:true});await action('new');await until(()=>seen('.start-grid .home-favorite'),'start page grid');
  const before=tabs.length;hold=500;await js(`document.querySelector('.start-grid .home-favorite').click()`);
  const tab=await until(()=>tabs.find(t=>t.url===base+'/light'&&t.view),'the site opens');assert.equal(tab.arriving,true,'its view waits');
  const [w]=win.getContentSize();assert.ok(tab.view.getBounds().x>=w-1,'out of sight, still painting');await until(()=>!tab.arriving,'the page arrives');
  assert.ok(tab.view.getBounds().x<w/2,'and takes its place');assert.equal(tabs.length,before,'the empty tab became the site');await until(async()=>!(await seen('#arrival')),'the sheet is gone');hold=0;check('a tile grows into its page');
  // The loading light.
  hold=1200;const slow=makeTab(base+'/slow');selectTab(slow.id);await until(()=>js(`document.querySelector('.load-light i').getAnimations().length>0`),'light on');await loaded(slow);
  await until(()=>js(`document.querySelector('.load-light').getAnimations({subtree:true}).length===0`),'light off');hold=0;check('the loading light ends with the page');
  // Find.
  const place=JSON.stringify(slow.view.getBounds());menu('Find in page').click();const find=await until(()=>{const f=windowOf('find.html');return f?.isVisible()&&f;},'find window');
  const inFind=code=>find.webContents.executeJavaScript(code);const type=text=>inFind(`(()=>{const i=document.getElementById('find-text');i.value=${JSON.stringify(text)};i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await until(()=>inFind(`document.activeElement.id==='find-text'`),'ready to type');await type('light');await until(()=>snapshot().find.matches===3,'three matches');await until(()=>inFind(`document.getElementById('find-count').textContent==='1 / 3'`),'count');
  await inFind(`document.getElementById('find-on').click()`);await until(()=>inFind(`document.getElementById('find-count').textContent==='2 / 3'`),'next');await type('nothing here');await until(()=>inFind(`document.body.classList.contains('none')`),'none');
  assert.equal(JSON.stringify(slow.view.getBounds()),place,'the page never moved');await inFind(`document.getElementById('find-close').click()`);await until(()=>!find.isVisible()&&!snapshot().find.open,'find closes');
  menu('Find in page').click();await until(()=>find.isVisible(),'find again');assert.equal(await inFind(`document.getElementById('find-text').value`),'','starts empty');selectTab(tab.id);await until(()=>!find.isVisible(),'find goes with its tab');check('find floats over the page');
  // Suggestions belong to the tab they were typed over.
  await js(`(()=>{const a=document.getElementById('address');a.focus();a.dispatchEvent(new Event('focus'));a.value='pag';a.dispatchEvent(new Event('input',{bubbles:true}));})()`);await until(()=>js('suggestionsOpen'),'suggestions');selectTab(slow.id);
  await until(()=>js('!suggestionsOpen'),'suggestions close');await until(()=>slow.view._prismVisible,'the page is back');check('suggestions go with their tab');
  // A closed row leaves.
  await js(`window.left=0;new MutationObserver(l=>{for(const m of l)for(const n of m.addedNodes)if(n.classList?.contains('tab-leaving'))window.left++;}).observe(document.querySelector('#sidebar .sidebar-scroll'),{childList:true});0`);
  const extra=makeTab(base+'/extra');await loaded(extra).catch(()=>{});await delay(300);await action('close',extra.id);await until(()=>js('window.left===1'),'the row leaves');await until(()=>js(`!document.querySelector('.tab-leaving')`),'and is gone');check('a closed tab leaves');
  // Messages.
  await js(`toast('Saved')`);await until(()=>seen('.message'),'in the sidebar');await action('set-setting',{key:'sidebarCollapsed',value:true});await delay(300);await js(`toast('Saved again')`);const card=await until(()=>{const m=windowOf('message.html');return m?.isVisible()&&m;},'over the page');
  assert.equal(await card.webContents.executeJavaScript(`document.getElementById('message-text').textContent`),'Saved again');assert.equal(card.isFocused(),false,'never takes the keyboard');await action('set-setting',{key:'sidebarCollapsed',value:false});check('messages show where the eye is');
  // Split view and side panels move in from their own side, and can be dragged away.
  const visible=()=>tabs.filter(t=>t.view?._prismVisible).length,settle=(t,what)=>until(()=>{const a=JSON.stringify(t.view.getBounds());return delay(90).then(()=>JSON.stringify(t.view.getBounds())===a);},what);
  selectTab(tab.id);await action('split-start',{id:slow.id,mode:'vertical'});const inner=win.getContentSize()[0];assert.ok(slow.view.getBounds().x>inner-40,'the second page starts outside');await settle(slow,'and arrives');assert.ok(slow.view.getBounds().x<inner*.7);
  const mid=await until(()=>js(`(()=>{const r=document.getElementById('split-divider').getBoundingClientRect(),n=[...document.querySelectorAll('.split-side')].map(e=>Math.round(e.getBoundingClientRect().left));return r.width&&n.length===2?{x:Math.round(r.x),names:n}:null})()`),'divider');
  assert.ok(Math.abs(mid.x+8-slow.view.getBounds().x)<=1,'the divider lies between the pages');assert.ok(Math.abs(mid.names[1]-slow.view.getBounds().x)<=2&&Math.abs(mid.names[0]-tab.view.getBounds().x)<=2,'each name over its page');
  await action('split-ratio',{at:.2});await action('split-ratio',{done:true});await settle(slow,'comes back');assert.equal(snapshot().split.ratio,.25);await action('split-ratio',{at:.95});await action('split-ratio',{done:true});assert.equal(snapshot().split,null);await until(()=>visible()===1&&tab.view._prismVisible,'dragged away');
  await action('split-start',{id:slow.id,mode:'horizontal'});await settle(slow,'below');await action('split-away',tab.id);await until(()=>snapshot().activeId===slow.id&&!snapshot().split&&visible()===1,'the other side closes');check('split view');
  await action('web-panel',{command:'add',url:base+'/panel',name:'Panel'});await until(()=>js(`!document.getElementById('side-panel').hidden`),'panel');const wide=slow.view.getBounds().width;await action('side-panel-resize',360);await action('side-panel-finish-resize');assert.ok(snapshot().sidePanel,'still there');
  await action('side-panel-resize',60);await action('side-panel-finish-resize');assert.equal(snapshot().sidePanel,null,'dragged out');await until(()=>slow.view.getBounds().width>wide,'the page takes the room');await until(()=>js(`document.getElementById('side-panel').hidden`),'gone');check('side panels');
  // A page that stopped.
  selectTab(slow.id);slow.view.webContents.forcefullyCrashRenderer();await until(()=>seen('#page-stopped'),'it says so');assert.match(await js(`document.getElementById('page-stopped').innerText`),/This page stopped/);assert.doesNotMatch(await js('document.body.innerText'),/crashed|killed/i);
  await js(`document.querySelector('.arrival-again').click()`);await until(async()=>!(await seen('#page-stopped')),'and leaves');await loaded(slow);assert.equal(!!slow.crashed,false);check('a stopped page comes back');
  console.log(JSON.stringify({passed:true,checks}));app.exit(0);
 }finally{server.closeAllConnections?.();server.close();}
};
