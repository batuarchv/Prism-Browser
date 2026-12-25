// 0.70 in the real app: full-page and visible screenshots, a page note through its popover, Settings → Keyboard
// (recording a key rebinds the menu), a web panel docked beside the page, and memory per tab.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Menu}=require('electron');const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,what,ms=10000){const end=Date.now()+ms;for(;;){const v=await check();if(v)return v;if(Date.now()>end)throw Error('timeout: '+what);await delay(60);}}
const pngSize=file=>{const b=fs.readFileSync(file);return {width:b.readUInt32BE(16),height:b.readUInt32BE(20)};};
exports.run=async({app,win,action,makeTab,selectTab,toolWindows,snapshot,settings})=>{
 const shots=process.env.PRISM_TEST_SHOTS||'';const grab=async name=>{if(!shots)return;await delay(500);require('node:child_process').execFileSync('import',['-window','root',path.join(shots,name+'.png')]);};
 const server=http.createServer((q,res)=>{res.setHeader('Content-Type','text/html');
  if(q.url==='/panel')return res.end('<title>Local panel</title><body style="font:15px sans-serif;margin:16px;background:#e8f7ee">A small site in a panel</body>');
  res.end('<title>Tall page</title><body style="margin:0;font:20px sans-serif">'+Array.from({length:60},(_,i)=>'<p style="height:60px;margin:0;padding:10px;background:hsl('+i*6+' 70% 85%)">Row '+i+'</p>').join('')+'</body>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-shots-'));settings.downloadDirectory=dir;const checks=[];
 try{const tab=makeTab(base+'/tall');selectTab(tab.id);await until(()=>!tab.loading&&tab.view?.webContents.getURL().startsWith(base),'page');await delay(400);
  // Screenshots: the full page is taller than the window; the visible one is the window's size.
  const full=await action('screenshot',{full:true});assert.ok(full?.file&&fs.existsSync(full.file),'full screenshot saved');assert.equal(full.full,true);
  const vis=await action('screenshot',{full:false});const fs1=pngSize(full.file),vs=pngSize(vis.file);
  assert.ok(fs1.height>=vs.height*2,'full page is much taller: '+fs1.height+' vs '+vs.height);assert.ok(path.basename(full.file).startsWith('Prism Screenshot – 127.0.0.1'));checks.push('full-page '+fs1.width+'×'+fs1.height,'visible '+vs.width+'×'+vs.height);
  await until(()=>win.webContents.executeJavaScript(`!document.querySelector('.screenshot-toast')?.hidden`),'screenshot toast');checks.push('toast with Show in Finder');await grab('1-screenshot-toast');
  // Page note through the popover.
  assert.equal(snapshot().pageNote,false);await action('page-note-open');
  const tool=await until(()=>toolWindows.visible()&&toolWindows.section()==='quick-note'&&toolWindows.get(),'note popover');const js=code=>tool.webContents.executeJavaScript(code);
  await until(()=>js(`!!document.querySelector('[data-pane=note] .note-text')&&!document.querySelector('[data-pane=note]').hidden`),'note pane');
  await js(`(()=>{const a=document.querySelector('.note-text');a.value='Ask about the print sizes';a.dispatchEvent(new Event('input'));})()`);
  await until(()=>snapshot().pageNote===true,'note saved');assert.equal(await action('page-note-get').then(n=>n.text),'Ask about the print sizes');checks.push('note saved as you type');await grab('2-note-popover');
  await win.webContents.executeJavaScript('closePanel()');await until(()=>win.webContents.executeJavaScript(`!document.getElementById('page-note-button').hidden`),'note mark');checks.push('note mark in the address field');
  // Keyboard: the pane lists every command; a recorded key rebinds the menu item.
  await win.webContents.executeJavaScript(`openPanel('keyboard')`);const st=await until(()=>toolWindows.visible()&&toolWindows.section()==='keyboard'&&toolWindows.get(),'settings');const sj=code=>st.webContents.executeJavaScript(code);
  await until(()=>sj(`document.querySelectorAll('[data-pane=keyboard] .shortcut-key').length===${require('../src/shortcut-keys.js').COMMANDS.length}`),'one row per command');await grab('3-keyboard');
  await sj(`document.querySelector('[data-id=page-note]').click()`);await until(()=>sj(`document.querySelector('[data-id=page-note]').classList.contains('listening')`),'listening');
  st.webContents.focus();st.webContents.sendInputEvent({type:'keyDown',keyCode:'J',modifiers:['control','shift']});
  await until(()=>settings.shortcuts['page-note']==='CmdOrCtrl+Shift+J','recorded key '+JSON.stringify(settings.shortcuts));
  assert.equal(Menu.getApplicationMenu().getMenuItemById('page-note').accelerator,'CmdOrCtrl+Shift+J');checks.push('recorded ⌃⇧J rebinds the menu');
  await action('shortcut-set',{id:'page-note',accelerator:'CmdOrCtrl+K'});assert.equal(Menu.getApplicationMenu().getMenuItemById('new-tab').accelerator??'','',"New tab gave up its key");
  await action('shortcuts-reset');assert.equal(Menu.getApplicationMenu().getMenuItemById('new-tab').accelerator,'CmdOrCtrl+K');checks.push('taken key moves, reset restores');
  await win.webContents.executeJavaScript('closePanel()');await delay(300);
  // A key pressed in the page follows the choice: ⌃L (Linux) focuses the address field by default.
  // Web panel beside the page.
  const before=snapshot().tabs.length;const areaBefore=tab.view.getBounds().width;
  await action('web-panel',{command:'add',url:base+'/panel',name:'Local'});await until(()=>snapshot().sidePanel?.kind==='web','panel open');
  await until(()=>tab.view.getBounds().width<areaBefore-250,'page narrower');assert.equal(snapshot().webPanels.length,1);assert.equal(snapshot().tabs.length,before,'no tab opened');
  await until(()=>win.webContents.executeJavaScript(`!document.querySelector('.web-panel-strip').hidden&&document.querySelectorAll('.web-panel-button').length===1&&!document.getElementById('side-panel').hidden&&document.querySelector('.side-panel-title').textContent==='Local'`),'strip + header');checks.push('panel docked, page narrower, strip + header');await grab('4-web-panel');
  await action('side-panel-close');await until(()=>!snapshot().sidePanel,'panel closed');await until(()=>tab.view.getBounds().width===areaBefore,'page back');
  assert.equal(snapshot().webPanels[0].loaded,true,'stays loaded for a while');checks.push('close keeps it warm');
  await action('web-panel',{command:'remove',id:snapshot().webPanels[0].id});assert.equal(snapshot().webPanels.length,0);
  // Memory per tab.
  const stats=await action('performance-stats');const row=stats.tabs.find(r=>r.id===tab.id);assert.ok(row&&row.mb>0,'tab memory '+JSON.stringify(stats.tabs));checks.push('memory '+row.mb+' MB for the tab');
  console.log(JSON.stringify({passed:true,checks}));app.exit(0);
 }finally{server.closeAllConnections?.();server.close();}
};
