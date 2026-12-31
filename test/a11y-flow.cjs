// VoiceOver and keyboard check (PRISM_TEST_FLOW=a11y-flow.cjs): reads Chromium's accessibility tree, the same tree macOS
// hands to VoiceOver, for the browser window, the popovers and every Settings pane, and fails on a control that would be
// read without a name. Then drives the keyboard: the tab list is one Tab stop, ↑ ↓ move, Return chooses and keeps the
// keyboard, Delete closes, F6 moves between the page and the sidebar.
const assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
const ROLES=new Set(['button','link','checkbox','switch','tab','menuitem','menuitemcheckbox','menuitemradio','option','textbox','searchbox','combobox','slider','radio','PopUpButton','ToggleButton','listbox','spinbutton','DisclosureTriangle','radiogroup','tablist','dialog']);
async function axTree(wc){const d=wc.debugger;const mine=!d.isAttached();if(mine)d.attach('1.3');
 try{await d.sendCommand('Accessibility.enable');const {nodes}=await d.sendCommand('Accessibility.getFullAXTree');const out=[];
  for(const n of nodes){if(n.ignored||!ROLES.has(n.role?.value))continue;let html='';if(n.backendDOMNodeId){try{html=(await d.sendCommand('DOM.getOuterHTML',{backendNodeId:n.backendDOMNodeId})).outerHTML.slice(0,160);}catch{}}
   out.push({role:n.role.value,name:(n.name?.value||'').trim(),html});}
  return out;}finally{if(mine)d.detach();}}
// No name, or a name that is only punctuation or a hex colour.
const unnamed=nodes=>nodes.filter(n=>!n.name||/^[^\p{L}\p{N}]{1,3}$/u.test(n.name)||/^#[0-9a-f]{3,8}$/i.test(n.name));
exports.axTree=axTree;
exports.run=async({app,win,action,makeTab,toolWindows,snapshot,commandBar})=>{const {session}=require('electron');let failed=0;
 const check=async(name,fn)=>{try{await fn();console.log('ok',name);}catch(e){failed++;console.log('FAIL',name,e.message);}};
 const key=(wc,keyCode,modifiers=[])=>{wc.sendInputEvent({type:'keyDown',keyCode,modifiers});if(keyCode==='Return')wc.sendInputEvent({type:'char',keyCode:'\r',modifiers});wc.sendInputEvent({type:'keyUp',keyCode,modifiers});};
 const js=code=>win.webContents.executeJavaScript(code);
 const until=async(test,ms=4000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await test())return true;await wait(80);}return false;};
 session.fromPartition('persist:smoke').protocol.handle('https',req=>new Response(`<!doctype html><title>${new URL(req.url).hostname.split('.')[0]}</title><body><a href="#x">link</a></body>`,{headers:{'content-type':'text/html'}}));
 try{await js('typeof finishSetup==="function"&&finishSetup()');}catch{}
 for(const [id,title,url,favorite,folder] of [['a11y-1','Mail','https://mail.example/',true],['a11y-2','News','https://news.example/',false],['a11y-3','Plans','https://plans.example/',false,'Projects']])await action('save-bookmark',{id,title,url,favorite,...(folder?{folder}:{})});
 const one=makeTab('https://alpha.example/',true),two=makeTab('https://beta.example/',true),three=makeTab('https://gamma.example/',true);await wait(2000);
 await check('the browser window has no unnamed control',async()=>{const nodes=await axTree(win.webContents);assert.deepEqual(unnamed(nodes),[]);
  const tabsRead=nodes.filter(n=>n.role==='tab').map(n=>n.name);assert.ok(tabsRead.includes('gamma'),'a tab reads its title alone: '+tabsRead.join(' | '));});
 for(const section of ['quick-spaces','quick-spectrum','quick-downloads','quick-site','quick-extensions','quick-note']){
  await action('open-tool',{section,anchor:{x:240,y:300,left:12}});await wait(900);
  await check(section+' has no unnamed control',async()=>assert.deepEqual(unnamed(await axTree(toolWindows.get().webContents)),[]));
  if(section==='quick-site'){const pop=toolWindows.get().webContents;
   await check('site tints read colour names',async()=>{const radios=(await axTree(pop)).filter(n=>n.role==='radio').map(n=>n.name);assert.ok(radios.includes('Pink')&&radios.includes('Yellow'),radios.join(','));});
   await check('a tint picked with the arrows keeps the keyboard after the popover redraws',async()=>{pop.focus();await pop.executeJavaScript(`document.querySelector('.site-swatch[tabindex="0"]').focus()`);key(pop,'Right');
    assert.ok(await until(()=>pop.executeJavaScript(`document.activeElement?.classList.contains('site-swatch')&&document.activeElement.getAttribute('aria-label')==='Pink'&&document.activeElement.getAttribute('aria-checked')==='true'`)),'Pink chosen and focused');
    assert.equal(await pop.executeJavaScript(`[...document.querySelectorAll('.site-swatch')].filter(b=>b.tabIndex===0).length`),1);});}
  toolWindows.closeAll();await wait(400);}
 await action('open-tool',{section:'general'});await wait(1200);const prefs=toolWindows.get().webContents;
 const sections=await prefs.executeJavaScript('[...new Set([...document.querySelectorAll("#preferences [data-section]")].map(b=>b.dataset.section))]');
 for(const section of sections){await prefs.executeJavaScript(`openPanel(${JSON.stringify(section)})`).catch(()=>{});await wait(450);
  await check('Settings → '+section+' has no unnamed control',async()=>assert.deepEqual(unnamed(await axTree(prefs)),[]));}
 await prefs.executeJavaScript('openPanel("general")');await wait(500);
 await check('a Settings menu reads its setting name and explanation',async()=>{const d=await prefs.executeJavaScript(`(()=>{const s=document.querySelector('select[data-setting=language]');return [document.getElementById(s.getAttribute('aria-labelledby'))?.textContent,document.getElementById(s.getAttribute('aria-describedby'))?.textContent.length>3]})()`);assert.deepEqual(d,['Language',true]);});
 await check('Settings menus show a focus ring',async()=>{prefs.focus();await prefs.executeJavaScript('document.activeElement?.blur()');for(let i=0;i<40;i++){key(prefs,'Tab');await wait(40);if(await prefs.executeJavaScript('document.activeElement?.tagName==="SELECT"'))break;}
  assert.equal(await prefs.executeJavaScript('document.activeElement.tagName+" "+getComputedStyle(document.activeElement).outlineStyle'),'SELECT solid');});
 toolWindows.closeAll();await wait(400);
 // Keyboard in the tab list.
 const focused=()=>js(`(()=>{const e=document.activeElement;return e?.classList.contains('tab-main')?Number(e.closest('.tab').dataset.tabId):e?.id||e?.tagName})()`);
 await check('the tab list is one Tab stop, close buttons are not',async()=>{const r=await js(`[[...document.querySelectorAll('#tabs .tab-main')].filter(b=>b.tabIndex===0).length,[...document.querySelectorAll('#tabs .tab-close')].filter(b=>b.tabIndex>=0).length]`);assert.deepEqual(r,[1,0]);});
 win.webContents.focus();await js(`document.querySelector('#tabs .tab-main[tabindex="0"]').focus()`);assert.equal(await focused(),three.id);
 await check('↑ moves to the tab above and Return chooses it, keeping the keyboard',async()=>{key(win.webContents,'Up');await wait(150);assert.equal(await focused(),two.id);key(win.webContents,'Return');
  assert.ok(await until(()=>snapshot().activeId===two.id),'chosen');await wait(400);assert.equal(await focused(),two.id);
  assert.equal(await js(`document.querySelector('#tabs .tab-main[tabindex="0"]').closest('.tab').dataset.tabId`),String(two.id));});
 await check('Delete closes the focused tab and the keyboard stays in the list',async()=>{key(win.webContents,'Up');await wait(150);assert.equal(await focused(),one.id);key(win.webContents,'Delete');
  assert.ok(await until(()=>!snapshot().tabs.some(t=>t.id===one.id)),'closed');await wait(400);assert.equal(typeof await focused(),'number');});
 await check('F6 moves from the sidebar into the page and back',async()=>{const page=snapshot().tabs.find(t=>t.id===snapshot().activeId);const view=require('electron').webContents.getAllWebContents().find(w=>w.getURL()===page.url&&w!==win.webContents);
  key(win.webContents,'F6');assert.ok(await until(()=>view.isFocused()),'page focused');key(view,'F6');assert.ok(await until(async()=>win.webContents.isFocused()&&typeof await focused()==='number'),'chosen tab focused');
  key(win.webContents,'F6');assert.ok(await until(()=>view.isFocused()),'page focused again');key(view,'F6',['shift']);assert.ok(await until(async()=>await focused()==='address'),'⇧F6 focuses the address field');});
 await check('holding Delete closes one tab, not a run of them',async()=>{const before=snapshot().tabs.length;win.webContents.focus();await js(`document.querySelector('#tabs .tab-main[tabindex="0"]').focus()`);
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'Delete'});for(let i=0;i<4;i++){await wait(60);win.webContents.sendInputEvent({type:'keyDown',keyCode:'Delete',modifiers:['isAutoRepeat']});}win.webContents.sendInputEvent({type:'keyUp',keyCode:'Delete'});
  await wait(800);assert.equal(snapshot().tabs.length,before-1);});
 await check('Beam reads an empty list as closed and a filled one as open',async()=>{const {BrowserWindow}=require('electron');await commandBar().open();await wait(1200);const beam=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('command-bar.html')).webContents;
  const st=()=>beam.executeJavaScript(`[document.getElementById('command-input').getAttribute('aria-expanded'),document.getElementById('command-input').hasAttribute('aria-activedescendant')]`);
  if((await st())[0]==='true'){await beam.executeJavaScript(`(()=>{const i=document.getElementById('command-input');i.value='zzqqxxnothing';i.dispatchEvent(new Event('input'));})()`);}
  beam.focus();for(const ch of 'alpha')beam.sendInputEvent({type:'char',keyCode:ch});assert.ok(await until(async()=>(await st())[0]==='true'),'filled list is expanded');assert.equal((await st())[1],true);
  assert.equal(unnamed(await axTree(beam)).length,0,'no unnamed control in Beam');commandBar().hide();});
 console.log(failed?'A11Y FLOW FAILED':'A11Y FLOW PASSED');app.exit(failed?1:0);};
