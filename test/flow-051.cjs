// 0.51 flow: Beam is preloaded and opens at once, ranks while typing (accents, slips), learns the row you pick;
// ⌘⇧R reloads the page past the cache; Settings opens, searches and clears. PRISM_TEST_PREWARM=1.
const http=require('node:http');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,makeTab,commandBar,library,toolWindows})=>{
 const ok=(c,m)=>{if(!c)throw Error('FAILED: '+m);console.log('ok -',m);};
 const {BrowserWindow,Menu}=require('electron');let hits=[];
 const server=http.createServer((req,res)=>{hits.push({url:req.url,cache:req.headers['cache-control']||'',pragma:req.headers.pragma||''});res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'max-age=3600'});res.end(`<title>Şişli Belediyesi ${req.url}</title><script src="/app.js"></script><p>hi</p>`);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
 try{
  try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
  const t=makeTab(base+'/page',true);await wait(5000);
  const beamWin=()=>BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().includes('command-bar'));
  ok(!!beamWin(),'Beam is loaded ahead of time');
  const t0=Date.now();await commandBar().open();const opened=Date.now()-t0;ok(beamWin().isVisible(),'Beam opens ('+opened+' ms)');ok(opened<250,'warm Beam opens fast');
  const type=async q=>beamWin().webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input');i.value=${JSON.stringify(q)};i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,250));return [...document.querySelectorAll('.command-row')].map(r=>r.querySelector('strong').textContent+' | '+(r.querySelector('small')?.textContent||''))})()`);
  console.log('TAB',t.title,t.url,t.space);console.log(await type('127'));let rows=await type('sisli');ok(rows.some(r=>r.includes('Şişli')),'folded letters find Şişli: '+rows[0]);
  rows=await type('beldiyesi');ok(rows.some(r=>r.includes('Şişli')),'a typing slip still finds it');
  // Run the tab row and check the pick is remembered.
  await beamWin().webContents.executeJavaScript(`(async()=>{const i=document.getElementById('command-input');i.value='sis';i.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,250));const row=[...document.querySelectorAll('.command-row')].find(r=>r.textContent.includes('Şişli'));row.click();})()`);
  await wait(400);const picks=library().beamPicks||{};ok(picks.sis&&Object.keys(picks.sis).some(k=>k.includes('127.0.0.1')),'the pick is remembered: '+JSON.stringify(picks));
  // ⌘⇧R
  const item=Menu.getApplicationMenu().items.flatMap(m=>m.submenu?.items||[]).find(i=>i.label==='Reload without cache');ok(item&&item.accelerator==='CmdOrCtrl+Shift+R','menu item is ⌘⇧R');
  hits=[];item.click();await wait(2500);ok(hits.some(h=>h.url==='/page'&&/no-cache/.test(h.cache+h.pragma)),'page fetched past the cache: '+JSON.stringify(hits));
  // ⌘⇧R typed in the page itself
  hits=[];const wc=t.view.webContents;wc.sendInputEvent({type:'keyDown',keyCode:'R',modifiers:['shift',process.platform==='darwin'?'meta':'control']});await wait(2500);ok(hits.some(h=>h.url==='/page'&&/no-cache/.test(h.cache+h.pragma)),'⌘⇧R in the page reloads past the cache');
  // Settings search
  await action('open-tool',{section:'appearance'});await wait(800);const sw=toolWindows.get().webContents;
  const res=await sw.executeJavaScript(`(async()=>{const s=document.querySelector('#prefs-search');s.value='sleep';s.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,100));const n=document.querySelectorAll('.settings-search-result').length,nav=[...document.querySelectorAll('#prefs-nav button.search-hit')].length,clear=!document.querySelector('.prefs-search-clear').hidden;document.querySelector('.prefs-search-clear').click();return {n,nav,clear,after:document.querySelector('#prefs-search-results').hidden,hero:!!document.querySelector('[data-pane=appearance] .pane-hero')}})()`);
  ok(res.n>0&&res.nav>0&&res.clear&&res.after&&res.hero,'Settings search: '+JSON.stringify(res));
  await action('close-tools');console.log('FLOW 051 OK');app.exit(0);
 }catch(e){console.error(e);app.exit(1);}finally{server.close();}};
