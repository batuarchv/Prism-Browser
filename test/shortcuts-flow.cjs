// 0.1 Beta in the real app: default keys as in Safari and Chrome (⌘T new tab, ⇧⌘N Private, ⌘K Beam, ⌘1–⌘9 and ⌃Tab
// between tabs), the hidden ⌘N, keys pressed inside a page, and a key the person chose keeping its place.
// PRISM_TEST_FLOW=shortcuts-flow.cjs
const assert=require('node:assert/strict'),http=require('node:http');
const {Menu}=require('electron');const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,what,ms=10000){const end=Date.now()+ms;for(;;){const v=await check();if(v)return v;if(Date.now()>end)throw Error('timeout: '+what);await delay(60);}}
exports.run=async({app,win,action,makeTab,selectTab,snapshot,tabs,settings})=>{
 const mac=process.platform==='darwin',cmd=mac?'meta':'control',checks=[];
 const server=http.createServer((q,res)=>{res.setHeader('Content-Type','text/html');res.end('<title>Page '+q.url.slice(1)+'</title><body>'+q.url+'</body>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{const menu=Menu.getApplicationMenu(),item=id=>menu.getMenuItemById(id);
  for(const [id,key] of [['new-tab','CmdOrCtrl+T'],['private-tab','CmdOrCtrl+Shift+N'],['beam','CmdOrCtrl+K'],['save-image','CmdOrCtrl+Shift+I'],['save-media','CmdOrCtrl+Shift+M'],['downloads','CmdOrCtrl+Alt+L'],['clear-view','CmdOrCtrl+Shift+L'],['next-tab','Control+Tab'],['previous-tab','Control+Shift+Tab']])assert.equal(item(id)?.accelerator,key,id);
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
  const last=snapshot().activeId;await press('Tab',['control']);await until(()=>snapshot().activeId===order()[0],'⌃Tab wraps to the first');
  await press('Tab',['control','shift']);await until(()=>snapshot().activeId===last,'⌃⇧Tab goes back');
  await press(']',[cmd,'shift']);await until(()=>snapshot().activeId===order()[0],'⇧⌘] next');checks.push('⌃Tab, ⌃⇧Tab and ⇧⌘] step through tabs');
  // ⇧⌘N: a new tab in Private.
  await press('N',[cmd,'shift']);await until(()=>snapshot().space==='private'&&tabs.find(t=>t.id===snapshot().activeId)?.space==='private','⇧⌘N opens a Private tab');checks.push('⇧⌘N opens a Private tab');
  await action('space','personal');
  // The sidebar's New tab button shows the person's key.
  const kbd=()=>win.webContents.executeJavaScript(`document.querySelector('#new kbd')?.textContent`);
  await until(async()=>(await kbd())===(mac?'⌘T':'Ctrl+T'),'New tab chip shows the key');
  // A key the person chose stays theirs: New tab gives up ⌘T instead of sharing it.
  await action('shortcut-set',{id:'tidy',accelerator:'CmdOrCtrl+T'});
  assert.equal(Menu.getApplicationMenu().getMenuItemById('tidy').accelerator,'CmdOrCtrl+T');assert.equal(Menu.getApplicationMenu().getMenuItemById('new-tab').accelerator??'','');
  await until(async()=>(await kbd())==='','chip hides when New tab has no key');
  await action('shortcuts-reset');assert.equal(Menu.getApplicationMenu().getMenuItemById('new-tab').accelerator,'CmdOrCtrl+T');checks.push('own key wins, reset restores');
  console.log(JSON.stringify({passed:true,checks}));app.exit(0);
 }catch(error){console.error(error);console.log(JSON.stringify({passed:false,checks,error:error.message}));app.exit(1);}finally{server.close();}};
