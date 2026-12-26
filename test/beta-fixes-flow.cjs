// 0.1 Beta fixes from the new-user test (PRISM_TEST_FLOW=beta-fixes-flow.cjs):
// 1. Right-click in the address bar opens its menu in all three layouts (Electron 45's clipboard.readText is async).
// 2. A site that can't be reached shows Prism's error page, not a white page and a raw toast, and no lock.
// 3. An address that downloads a file leaves no error and puts the blank tab back on the start page.
// 4. The start page's search box never carries text into another space (Private).
// 5. Discover Prism's buttons and links run inside Prism.
const http=require('node:http'),assert=require('node:assert/strict');const {Menu,clipboard,webContents}=require('electron');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,tabs,settings,snapshot,selectTab})=>{const js=c=>win.webContents.executeJavaScript(c);
 const menus=[],popup=Menu.prototype.popup;Menu.prototype.popup=function(...a){menus.push(this.items.map(i=>i.label||i.type));return popup.apply(this,a);};
 const server=http.createServer((q,r)=>{if(q.url==='/file.bin'){r.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="file.bin"','Content-Length':'4096'});r.end(Buffer.alloc(4096));}else{r.writeHead(200,{'Content-Type':'text/html'});r.end('<title>Fine</title><p>fine</p>');}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const active=()=>tabs.find(t=>t.id===snapshot().activeId);const page=()=>webContents.fromId(snapshot().activeWebContentsId);
 const rightClick=async id=>{const r=await js(`(()=>{const r=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);for(const type of ['mouseDown','mouseUp'])win.webContents.sendInputEvent({type,x:Math.round(r[0]),y:Math.round(r[1]),button:'right',clickCount:1});await delay(700);};
 try{
  // 1. Address bar menu, with text on the clipboard, in every layout.
  await clipboard.writeText('prism browser');
  for(const layout of ['sidebar','top','expanding']){await action('set-setting',{key:'addressBar',value:layout});await delay(500);menus.length=0;await rightClick('address');
   assert.ok(menus.some(m=>m.includes('Paste and Search')&&m.includes('Select All')),'address menu in '+layout+': '+JSON.stringify(menus));}
  await action('set-setting',{key:'addressBar',value:'sidebar'});
  // 2. Unreachable site: the error page fills the tab and the site icon is not a lock.
  const toasts=[];const watch=setInterval(()=>js("document.getElementById('toast')?.textContent||''").then(x=>{if(/ERR_/.test(x))toasts.push(x);},()=>{}),200);
  await action('navigate','http://127.0.0.1:1/');for(let i=0;i<30&&!active()?.failed;i++)await delay(200);
  assert.ok(active().failed,'the tab knows the load failed');await delay(500);
  assert.match(await page().executeJavaScript('document.body.innerText'),/This site can’t be reached[\s\S]*Try Again/);
  assert.equal(await js("document.querySelector('#protocol use, #protocol svg')?.outerHTML.includes('lock')||false"),false,'no lock on a failed page');
  await action('navigate',base+'/');for(let i=0;i<30&&active()?.title!=='Fine';i++)await delay(200);assert.equal(active().failed,null,'a good load clears the error');
  // 3. Download from a blank tab: no error, the tab is a new tab again, the file arrives.
  await action('new');await delay(400);await action('navigate',base+'/file.bin');await delay(2500);clearInterval(watch);
  assert.deepEqual(toasts,[],'no raw error toast');assert.equal(active().url,'','blank tab returns to the start page');
  assert.ok(snapshot().downloads.some(d=>/file\.bin/.test(d.name||d.filename||'')),'the file downloaded');
  // 4. Start page text stays in its own space.
  await js("document.getElementById('search').value='typed in personal'");await action('select-space','private').catch(()=>{});
  if(snapshot().space!=='private'){const item=Menu.getApplicationMenu().items.find(i=>i.label==='Spaces').submenu.items.find(i=>i.label==='Private');item.click();}
  await delay(800);assert.equal(snapshot().space,'private');assert.equal(await js("document.getElementById('search').value"),'','Private starts with an empty box');
  // 5. Discover Prism: a card runs its command, Release notes opens in the tab.
  const personal=Menu.getApplicationMenu().items.find(i=>i.label==='Spaces').submenu.items.find(i=>i.label==='Personal');personal.click();await delay(600);
  await action('discover');for(let i=0;i<30&&active()?.url!=='prism-notes://discover';i++)await delay(200);await delay(800);
  await page().executeJavaScript(`document.querySelector('a[href="prism-notes://do/privacy-report"]').click()`);await delay(1200);
  assert.equal(snapshot().popover.open,'blocking','Prism Shield card opens the privacy report');await action('close-tools');
  await page().executeJavaScript(`document.querySelector('a[href="prism-notes://release"]').click()`);for(let i=0;i<30&&active()?.url!=='prism-notes://release';i++)await delay(200);
  assert.equal(active().url,'prism-notes://release');
  console.log('BETA FIXES FLOW OK');
 }catch(error){console.error(error);process.exitCode=1;}
 finally{Menu.prototype.popup=popup;server.close();app.exit(process.exitCode||0);}
};
