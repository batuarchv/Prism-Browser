// 0.1 Beta in the real app: default keys (⌘T Beam, ⌘K new tab, ⇧⌘N Private, ⌘1–⌘9 and ⌃Tab between tabs), the hidden
// ⌘N, keys pressed inside a page, a key the person chose keeping its place, and keys that close what they opened.
// PRISM_TEST_FLOW=shortcuts-flow.cjs
const assert=require('node:assert/strict'),http=require('node:http');
const {Menu}=require('electron');const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,what,ms=10000){const end=Date.now()+ms;for(;;){const v=await check();if(v)return v;if(Date.now()>end)throw Error('timeout: '+what);await delay(60);}}
exports.run=async({app,win,action,makeTab,selectTab,snapshot,tabs,settings,toolWindows,commandBar,inspector,moodboard,designTools})=>{
 const mac=process.platform==='darwin',cmd=mac?'meta':'control',checks=[];
 const server=http.createServer((q,res)=>{res.setHeader('Content-Type','text/html');res.end('<title>Page '+q.url.slice(1)+'</title><body>'+q.url+'</body>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{const menu=Menu.getApplicationMenu(),item=id=>menu.getMenuItemById(id);
  for(const [id,key] of [['new-tab','CmdOrCtrl+K'],['private-tab','CmdOrCtrl+Shift+N'],['beam','CmdOrCtrl+T'],['save-image','CmdOrCtrl+Shift+I'],['save-media','CmdOrCtrl+Shift+M'],['downloads','CmdOrCtrl+Alt+L'],['clear-view','CmdOrCtrl+Shift+L'],['next-tab','Control+Tab'],['previous-tab','Control+Shift+Tab']])assert.equal(item(id)?.accelerator,key,id);
  const all=[];const walk=m=>{for(const i of m.items){all.push(i);if(i.submenu)walk(i.submenu);}};walk(menu);
  assert.ok(all.some(i=>i.accelerator==='CmdOrCtrl+N'&&!i.visible),'hidden ⌘N');assert.ok(all.some(i=>i.accelerator==='CmdOrCtrl+9'&&!i.visible),'hidden ⌘9');
  const winMenu=menu.items.find(i=>i.role==='windowmenu'||i.label==='Window');assert.ok(winMenu?.submenu.items.some(i=>i.role==='minimize'),'Window menu keeps Minimize');
  checks.push('menu keys as in Safari and Chrome');
  // Three tabs; keys pressed inside a page.
  // Only these three in this space, so the sidebar order is known (the start tab moves to another space).
  for(const t of tabs)if((t.space||'personal')==='personal')t.space='work';
  const made=['a','b','c'].map(n=>makeTab(base+'/'+n,false));selectTab(made[0].id);
  for(const t of made){selectTab(t.id);await until(()=>!t.loading&&t.view?.webContents.getURL().startsWith(base),'page '+t.url);}
  const order=()=>tabs.filter(t=>(t.space||'personal')===snapshot().space&&!t.favoriteId).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)).map(t=>t.id);
  const press=async(keyCode,mods=[cmd])=>{const t=await until(()=>tabs.find(x=>x.id===snapshot().activeId&&x.view&&!x.loading),'active page awake');const wc=t.view.webContents;wc.focus();wc.sendInputEvent({type:'keyDown',keyCode,modifiers:mods});wc.sendInputEvent({type:'keyUp',keyCode,modifiers:mods});};
  selectTab(made[1].id);await press('1');await until(()=>snapshot().activeId===order()[0],'⌘1 → first tab');
  await press('9');await until(()=>snapshot().activeId===order().at(-1),'⌘9 → last tab');checks.push('⌘1 and ⌘9 pick tabs');
  // With recent tabs off, ⌃Tab goes down the sidebar as before; the picture switcher has its own check (extras-flow.cjs).
  await action('set-setting',{key:'tabSwitcher',value:false});const last=snapshot().activeId;await press('Tab',['control']);await until(()=>snapshot().activeId===order()[0],'⌃Tab wraps to the first');
  await press('Tab',['control','shift']);await until(()=>snapshot().activeId===last,'⌃⇧Tab goes back');
  await press(']',[cmd,'shift']);await until(()=>snapshot().activeId===order()[0],'⇧⌘] next');checks.push('⌃Tab, ⌃⇧Tab and ⇧⌘] step through tabs');
  // ⇧⌘N: a new tab in Private.
  await press('N',[cmd,'shift']);await until(()=>snapshot().space==='private'&&tabs.find(t=>t.id===snapshot().activeId)?.space==='private','⇧⌘N opens a Private tab');checks.push('⇧⌘N opens a Private tab');
  await action('space','personal');
  // The sidebar's New tab button shows the person's key.
  const kbd=()=>win.webContents.executeJavaScript(`document.querySelector('#new kbd')?.textContent`);
  await until(async()=>(await kbd())===(mac?'⌘K':'Ctrl+K'),'New tab chip shows the key');
  // A key the person chose stays theirs: New tab gives up ⌘K instead of sharing it.
  await action('shortcut-set',{id:'tidy',accelerator:'CmdOrCtrl+K'});
  assert.equal(Menu.getApplicationMenu().getMenuItemById('tidy').accelerator,'CmdOrCtrl+K');assert.equal(Menu.getApplicationMenu().getMenuItemById('new-tab').accelerator??'','');
  await until(async()=>(await kbd())==='','chip hides when New tab has no key');
  await action('shortcuts-reset');assert.equal(Menu.getApplicationMenu().getMenuItemById('new-tab').accelerator,'CmdOrCtrl+K');checks.push('own key wins, reset restores');
  // Keys that open something close it when pressed again (the menu item is what the key runs).
  const m=()=>Menu.getApplicationMenu(),click=id=>m().getMenuItemById(id).click();
  for(const [id,shown] of [['settings',s=>s&&!s.startsWith('quick-')&&s!=='history'],['downloads',s=>s==='downloads'||s==='quick-downloads'],['history',s=>s==='history']]){
   click(id);await until(()=>toolWindows.visible()&&shown(String(toolWindows.section())),id+' opens');await delay(500);
   win.focus();click(id);await until(()=>!toolWindows.visible(),id+' closes on the second press');await delay(300);}
  checks.push('Settings, Downloads and History close on a second press');
  win.focus();click('beam');await until(()=>commandBar()?.visible(),'Beam opens');await delay(400);click('beam');await until(()=>!commandBar()?.visible(),'Beam closes');checks.push('Beam closes on a second press');
  const t0=tabs.find(t=>t.id===snapshot().activeId&&t.view);if(t0){win.focus();click('inspect');await until(()=>inspector.isOpen(),'inspector opens');await delay(400);click('inspect');await until(()=>!inspector.isOpen(),'inspector closes');checks.push('inspector closes on a second press');}
  // Boards: the key opens the board; pressed with the board in front it closes, with the browser in front it comes forward.
  if(moodboard()){click('board');const bw=await until(()=>moodboard().isOpen()&&moodboard().window()?.isVisible()&&moodboard().window(),'board opens');await delay(600);
   win.focus();await delay(300);if(!bw.isFocused()){click('board');await delay(400);assert.ok(moodboard().isOpen(),'board stays when it was behind');}
   bw.focus();await until(()=>bw.isFocused(),'board in front');click('board');await until(()=>!moodboard().isOpen()||bw.isDestroyed(),'board closes on a second press');checks.push('Board closes on a second press');}
  // Colors & Fonts: View → Design Tools → Colors & Fonts… toggles its panel.
  const kit=()=>{let found=null;const walk=mm=>{for(const i of mm.items){if(i.label==='Colors & Fonts…'&&i.accelerator!==undefined)found=found||i;if(i.submenu)walk(i.submenu);}};walk(m());return found;};
  const {BrowserWindow}=require('electron');const before=BrowserWindow.getAllWindows().length;
  if(kit()){kit().click();await until(()=>BrowserWindow.getAllWindows().filter(w=>w.isVisible()).length>before-1&&BrowserWindow.getAllWindows().length>before,'Colors & Fonts opens');await delay(500);
   kit().click();await until(()=>BrowserWindow.getAllWindows().length===before,'Colors & Fonts closes');checks.push('Colors & Fonts closes on a second press');}
  // Turkish Q: "[" needs ⌥, so the key in its place (ğ) goes back, through the menu item (main.cjs layoutKey).
  {const t=made[0];selectTab(t.id);const wc=t.view.webContents;await wc.loadURL(base+'/a1');await wc.loadURL(base+'/a2');
   const ev={preventDefault(){ev.stopped=true;}},input={type:'keyDown',key:'ğ',code:'BracketLeft',meta:mac,control:!mac,alt:false,shift:false};
   wc.emit('before-input-event',ev,input);assert.ok(ev.stopped,'⌘ğ taken');await until(()=>wc.getURL().endsWith('/a1'),'⌘ğ goes back');
   const w=win.webContents,r=await w.executeJavaScript("navigator.keyboard?navigator.keyboard.getLayoutMap().then(m=>m.size):0");assert.ok(r>0,'layout map readable');
   checks.push('⌘ğ goes back on Turkish Q; keyboard layout readable ('+r+' keys)');}
  console.log(JSON.stringify({passed:true,checks}));app.exit(0);
 }catch(error){console.error(error);console.log(JSON.stringify({passed:false,checks,error:error.message}));app.exit(1);}finally{server.close();}};
