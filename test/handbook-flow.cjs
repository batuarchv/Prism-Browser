// 0.1 Beta: the Prism Handbook in the real app (PRISM_TEST_FLOW=handbook-flow.cjs).
// 1. Three clicks on the pyramid in Settings bring up the book, and that is remembered.
// 2. The book opens as a tab and Settings closes. Its script, fonts and photos load under the page's own rules.
// 3. Pages turn with the keys, a chapter tab and the arrows; a photo opens larger and Escape puts it back.
// 4. A Try button runs its command and the page stays. Opening the book again comes back to the same tab.
// 5. A web page can't load the book's files.
// It ends with "HANDBOOK FLOW OK" and how long one page turn took, in frames (on a Mac this wants to be near 60 a second).
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');const {webContents}=require('electron');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,tabs,snapshot,makeTab,toolWindows})=>{
 const until=async(fn,ms=8000,what='')=>{const end=Date.now()+ms;for(;;){let v;try{v=await fn();}catch{}if(v)return v;if(Date.now()>end)throw Error('waited too long'+(what?' for '+what:''));await delay(120);}};
 const panel=()=>webContents.getAllWebContents().find(w=>!w.isDestroyed()&&/[?&]tool=panel/.test(w.getURL())),book=()=>webContents.getAllWebContents().find(w=>!w.isDestroyed()&&w.getURL().startsWith('prism-notes://handbook'));
 const click=async(wc,selector)=>{const r=await wc.executeJavaScript(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;const r=e.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);assert.ok(r,'nothing at '+selector);
  wc.sendInputEvent({type:'mouseMove',x:r.x,y:r.y});wc.sendInputEvent({type:'mouseDown',x:r.x,y:r.y,button:'left',clickCount:1});wc.sendInputEvent({type:'mouseUp',x:r.x,y:r.y,button:'left',clickCount:1});};
 const key=(wc,keyCode)=>{wc.sendInputEvent({type:'keyDown',keyCode});wc.sendInputEvent({type:'keyUp',keyCode});};
 const server=http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html'});r.end('<title>Asks</title><img id="a" src="prism-notes://handbook/shot/beam.webp"><img id="b" src="prism-notes://handbook/0/shot/beam.webp"><script src="prism-notes://handbook/book.js"></script><iframe id="f" src="prism-notes://handbook"></iframe>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{
  // Wide enough for the book to lie open on two pages.
  win.setBounds({x:40,y:40,width:1440,height:900});win.show();win.focus();
  await delay(1200);await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()').catch(()=>{});await delay(400);
  assert.equal(snapshot().settings.handbookFound,false,'a new profile has not found the book');
  // 1. The pyramid in Settings.
  toolWindows.open('appearance');const s=await until(panel,8000,'Settings');await until(()=>s.executeJavaScript(`!!document.querySelector('#preferences .prefs-footer .handbook-egg button')`),8000,'the egg');
  assert.equal(await s.executeJavaScript(`document.querySelector('.handbook-egg button').hidden`),true,'the book is not there before it is found');
  const logo='#preferences .prefs-title .settings-logo';
  await click(s,logo);await delay(250);await click(s,logo);await delay(250);assert.equal(snapshot().settings.handbookFound,false,'two clicks are not enough');
  await click(s,logo);await until(()=>snapshot().settings.handbookFound===true,4000,'the third click');
  const egg=await s.executeJavaScript(`(()=>{const b=document.querySelector('.handbook-egg button'),r=b.getBoundingClientRect(),f=document.querySelector('.prefs-footer').getBoundingClientRect(),n=document.querySelector('#prefs-nav')?.getBoundingClientRect();return {hidden:b.hidden,label:b.getAttribute('aria-label'),words:b.textContent,above:r.bottom<=f.top+4,inside:r.left>=0&&r.right<=f.right+1,nav:n?n.bottom:0,top:r.top}})()`);
  assert.equal(egg.hidden,false);assert.equal(egg.label,'Open the Prism Handbook');assert.equal(egg.words,'Oh. You found me.');assert.ok(egg.above&&egg.inside,'the book sits above the version lines, inside the column');
  // 2. The book.
  await delay(900);await click(s,'.handbook-egg button');const b=await until(book,8000,'the handbook tab');
  await until(()=>!panel(),8000,'Settings to close');const tab=tabs.find(t=>t.id===snapshot().activeId);assert.ok(tab.url.startsWith('prism-notes://handbook'),'the book is the tab in front');
  await until(()=>b.executeJavaScript(`document.readyState==='complete'&&document.documentElement.classList.contains('ready')`),8000,'the book to lay itself out');
  const photos=fs.readdirSync(path.join(__dirname,'..','assets','handbook')).filter(f=>f.endsWith('.webp')).length;
  const made=await b.executeJavaScript(`(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));return {on:document.documentElement.classList.contains('on'),title:document.title,pages:document.querySelectorAll('.page').length,fonts:[...document.fonts].map(f=>f.family.replace(/"/g,'')+':'+f.status),images:document.images.length,loaded:[...document.images].filter(i=>i.complete&&i.naturalWidth>0).length,shown:[...document.querySelectorAll('.page.show')].map(p=>p.id)}})()`);
  assert.equal(made.on,true,'its script ran');assert.equal(made.title,'Prism Handbook');assert.ok(made.pages>=44);assert.ok(made.fonts.includes('Prism Sans:loaded')&&made.fonts.includes('Handbook Hand:loaded'),'fonts: '+made.fonts.join(', '));
  assert.equal(made.images,photos);assert.equal(made.loaded,photos,'every photo loaded');assert.deepEqual(made.shown,['cover']);assert.equal(await b.executeJavaScript(`document.documentElement.hasAttribute('data-single')`),false,'two pages at this size');
  // 3. Turning pages.
  const shown=()=>b.executeJavaScript(`document.querySelector('.air .leaf')?null:[...document.querySelectorAll('.page.show')].map(p=>p.id)`),rest=async want=>{const got=await until(async()=>{const v=await shown();return v&&JSON.stringify(v)===JSON.stringify(want)?v:null;},30000,want.join(' + '));return got;};
  await b.executeJavaScript(`window.__t={n:0,t0:performance.now(),t1:0};(function f(){if(document.querySelector('.air .leaf')){__t.n++;__t.t1=performance.now();}if(performance.now()-__t.t0<30000&&!__t.done)requestAnimationFrame(f);})();0`);
  win.focus();b.focus();await delay(300);key(b,'Right');await rest(['contents','title']);const turn=await b.executeJavaScript(`__t.done=1;({frames:__t.n,ms:Math.round(__t.t1-__t.t0)})`);
  await click(b,'.tabs a[data-chapter=keep]');await rest(['site-look','save-image']);assert.equal(await b.executeJavaScript(`document.querySelector('.tabs a[aria-current]')?.dataset.chapter`),'keep');assert.match(b.getURL(),/^prism-notes:\/\/handbook#[a-z-]+$/,'the address names the page, once');
  await click(b,'.turn.next');await rest(['save-media','capture']);await click(b,'.turn.prev');await rest(['site-look','save-image']);
  await click(b,'#save-image a.photo');await until(()=>b.executeJavaScript(`!!document.querySelector('.zoom img')`),4000,'the photo to open');key(b,'Escape');await until(()=>b.executeJavaScript(`!document.querySelector('.zoom')`),8000,'the photo to close');
  assert.ok(b.getURL().startsWith('prism-notes://handbook#'),'a photo does not leave the book');
  // 4. Try, and coming back.
  await click(b,'.contents a, .tabs a[data-chapter=safe]');await rest(['tempo','shield']);await click(b,'#shield a.try');
  await until(()=>panel()?.getURL().includes('section=blocking'),8000,'the Privacy Report');assert.ok(b.getURL().startsWith('prism-notes://handbook#'),'the page stays');toolWindows.closeAll();await delay(500);
  const count=tabs.length;await action('handbook');await delay(600);assert.equal(tabs.length,count,'the book is one tab');assert.equal(snapshot().activeId,tab.id);
  // 5. From the web.
  makeTab(base+'/',true);const web=await until(()=>{const w=webContents.fromId(snapshot().activeWebContentsId);return w&&w.getTitle()==='Asks'?w:null;},8000,'the web page');await delay(1500);
  const asked=await web.executeJavaScript(`({a:document.getElementById('a').naturalWidth,b:document.getElementById('b').naturalWidth,on:document.documentElement.classList.contains('on')})`);
  assert.deepEqual(asked,{a:0,b:0,on:false},'a web page gets none of the book’s files');
  const inside=web.mainFrame.frames.find(f=>f.url.startsWith('prism-notes://handbook'));
  assert.ok(!inside||!(await inside.executeJavaScript('document.querySelectorAll(".page").length').catch(()=>0)),'and cannot show the book inside itself');
  console.log(`HANDBOOK FLOW OK (one page turn: ${turn.frames} frames in ${turn.ms} ms)`);
 }catch(error){console.error(error);process.exitCode=1;}
 finally{server.close();app.exit(process.exitCode||0);}
};
