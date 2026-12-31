// 0.71 extras (PRISM_TEST_FLOW=extras-flow.cjs, with --host-resolver-rules mapping *.test to the local stand-in and
// --ignore-certificate-errors): the ⌃Tab picture switcher and sidebar previews, sites that belong to a space, a link
// dropped on the tabs, a tab pulled into Lens and back, back to the pinned page, a video's frame, the page's own
// "leave?" question, your own filter lists, a site's daily time and pages Prism watches. PRISM_TEST_SHOTS saves pictures.
const https=require('node:https'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');const {dialog,clipboard,nativeTheme}=require('electron');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(check,message,ms=12000){const deadline=Date.now()+ms;for(;;){try{const r=await check();if(r)return r;}catch{}if(Date.now()>deadline)throw Error(message);await wait(100);}}
const world={price:'249.00',stock:'InStock',status:'In review',line:'First note from the team',ads:0};
const colours={forest:['#1f5b43','#e9f3ec'],sea:['#1d4e89','#e8f0fa'],sand:['#a65e2e','#faf0e6'],plum:['#6b2d5c','#f7eaf3'],slate:['#38424f','#eceff3']};
const page=(name,[ink,paper])=>`<!doctype html><title>${name[0].toUpperCase()+name.slice(1)} journal</title><body style="margin:0;font:16px/1.55 Georgia,serif;background:${paper};color:${ink}"><div style="background:${ink};color:${paper};padding:56px 64px;font-size:44px">${name[0].toUpperCase()+name.slice(1)}</div><main style="padding:36px 64px;max-width:620px"><p>Notes about ${name}, kept short on purpose.</p><a id="out" href="https://figma.test/file">A link to another site</a><p><a id="near" href="https://${name}.test/next">Next page</a></p></main></body>`;
const pages={
 'shop.test/':()=>`<!doctype html><title>Oak chair</title><script type="application/ld+json">${JSON.stringify({'@type':'Product',name:'Oak chair',offers:{'@type':'Offer',price:world.price,priceCurrency:'EUR',availability:'https://schema.org/'+world.stock}})}</script><main><h1>Oak chair</h1><p>${world.price} €</p></main>`,
 'shop.test/status':()=>`<!doctype html><title>Your application</title><main><h1>Application</h1><p>Seen ${Math.floor(Math.random()*1e6)} times</p><p>Status: <b id="state">${world.status}</b></p></main>`,
 'shop.test/news':()=>`<!doctype html><title>News</title><main><p>${world.line}</p><p>${Math.floor(Math.random()*900)} readers now</p></main>`,
 'form.test/':()=>`<!doctype html><title>Editor</title><button id="b">Edit</button><script>addEventListener('beforeunload',e=>{e.preventDefault();e.returnValue='x';});</script>`,
 'paper.test/':()=>`<!doctype html><title>Ads</title><div class="own-banner" style="height:40px">Banner</div><p id="ok">Text</p><script src="https://paper.test/widgets/one.js"></script>`,
 'film.test/':()=>`<!doctype html><title>Short film</title><body style="margin:0;background:#111"><video id="v" muted loop style="width:640px;height:480px"></video><script>
  const c=document.createElement('canvas');c.width=1280;c.height=720;const g=c.getContext('2d');let n=0;setInterval(()=>{g.fillStyle='#e4572e';g.fillRect(0,0,1280,720);g.fillStyle='#fff';g.fillRect((n+=20)%1200,300,80,80);},40);v.srcObject=c.captureStream(25);v.play();</script>`};
exports.run=async ctx=>{const {app,win,action,makeTab,selectTab,settings,toolWindows,peek,snapshot,zen,spectrum}=ctx;let server;const checks=[];const ok=name=>{checks.push(name);console.log('ok -',name);};
 const shots=process.env.PRISM_TEST_SHOTS;const shot=async name=>{if(!shots)return;await wait(450);execFileSync('import',['-window','root',path.join(shots,name+'.png')]);};
 const pictures=ctx.tabPictures(),extras=ctx.extras(),tabs=zen.currentTabs,active=()=>tabs().find(t=>t.id===snapshot().activeId),loaded=t=>eventually(()=>t.view&&!t.loading&&t.view.webContents.getURL().startsWith('https'),'loads '+t.url);
 const inPage=(t,code)=>t.view.webContents.executeJavaScript(code,true),shell=code=>win.webContents.executeJavaScript(code,true);
 const press=async(t,id)=>{const r=await inPage(t,`(()=>{const r=document.getElementById('${id}').getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};})()`);for(const type of ['mouseDown','mouseUp'])t.view.webContents.sendInputEvent({type,...r,button:'left',clickCount:1});};
 const en=!process.env.PRISM_TEST_LANG;const scrollTo=async text=>{for(const wc of require('electron').webContents.getAllWebContents())if(wc!==win.webContents&&/index\.html/.test(wc.getURL()))await wc.executeJavaScript(`[...document.querySelectorAll('h3')].find(h=>h.textContent.trim().startsWith(${JSON.stringify(text)}))?.scrollIntoView({block:'center'});0`).catch(()=>{});};
 const asked=[];let answer=0;const box=dialog.showMessageBox,sync=dialog.showMessageBoxSync;dialog.showMessageBox=async(...a)=>{asked.push(a.at(-1));return {response:answer};};dialog.showMessageBoxSync=(...a)=>{asked.push(a.at(-1));return answer;};
 try{
 server=https.createServer({key:fs.readFileSync(process.env.PRISM_TEST_KEY),cert:fs.readFileSync(process.env.PRISM_TEST_CERT)},(q,res)=>{const u=new URL(q.url,'https://'+q.headers.host),host=u.hostname,key=host+u.pathname;
  if(key==='lists.test/mine.txt'){res.setHeader('Content-Type','text/plain');res.end('! Title: Quiet Web\n||paper.test/widgets/\npaper.test##.own-banner\n@@||paper.test/widgets/fine.js\npaper.test##+js(set, foo, true)\n');return;}
  if(u.pathname.startsWith('/widgets/')){world.ads++;res.setHeader('Content-Type','text/javascript');res.end('window.widget=1');return;}
  res.setHeader('Content-Type','text/html; charset=utf-8');const name=host.split('.')[0];res.end(pages[key]?pages[key]():colours[name]?page(name,colours[name]):`<!doctype html><title>${name}</title><h1>${name}${u.pathname}</h1>`);});
 await new Promise(r=>server.listen(Number(process.env.PRISM_TEST_PORT||8443),'127.0.0.1',r));await wait(1200);
 if(process.env.PRISM_TEST_LANG)await action('set-setting',{key:'language',value:process.env.PRISM_TEST_LANG});nativeTheme.themeSource=process.env.PRISM_TEST_THEME||'light';await action('set-setting',{key:'theme',value:process.env.PRISM_TEST_THEME||'light'});

 // 1. ⌃Tab: recent tabs with their pictures.
 const made=[];for(const name of Object.keys(colours)){const t=makeTab('https://'+name+'.test/',true,'personal');made.push(t);await loaded(t);await eventually(()=>pictures.has(t.id),'picture of '+name);}
 const [forest,sea,sand,plum,slate]=made;win.focus();
 const key=(type,keyCode,modifiers=[])=>win.webContents.sendInputEvent({type,keyCode,modifiers});
 pictures.press(1);assert.equal(pictures.state().ids[0],slate.id);assert.equal(pictures.state().index,1,'the tab before this one');await wait(40);pictures.commit();assert.equal(snapshot().activeId,plum.id,'a quick press goes back to the last tab');assert.equal(pictures.isShown(),false);
pictures.press(1);await eventually(()=>pictures.window('switch')?.isVisible(),'the switcher shows while ⌃ is held');assert.equal(pictures.state().ids[1],slate.id,'newest first');
 pictures.press(1);await wait(500);const sw=pictures.window('switch').webContents;
 const cards=await sw.executeJavaScript(`[...document.querySelectorAll('.card')].map(c=>({title:c.querySelector('.name span:last-child').textContent,picture:!!c.querySelector('.picture img'),on:c.getAttribute('aria-selected')}))`);
 assert.equal(cards.length>=5,true);assert.equal(cards.slice(0,5).every(c=>c.picture),true,'each card has its picture: '+JSON.stringify(cards));assert.equal(cards[2].on,'true');await shot('01-switcher');
 key('keyDown','Escape',['control']);await eventually(()=>!pictures.isOpen(),'Esc closes it');assert.equal(snapshot().activeId,plum.id,'and stays');
  pictures.press(1);pictures.press(1);await eventually(()=>pictures.isShown(),'again');assert.equal(pictures.key({type:'keyUp',key:'Control',control:false}),true);await eventually(()=>!pictures.isOpen(),'letting go picks');assert.equal(snapshot().activeId,sand.id);
 ok('⌃Tab: pictures of recent tabs, newest first; letting go opens, Esc stays');

 // 1b. Sidebar preview through the real pointer path.
 const rowRect=id=>shell(`(()=>{const r=document.querySelector('.tab[data-tab-id="${id}"]').getBoundingClientRect();return {x:Math.round(r.left+40),y:Math.round(r.top+r.height/2)};})()`);
 const point=await rowRect(forest.id);win.webContents.sendInputEvent({type:'mouseMove',x:point.x,y:point.y-1});win.webContents.sendInputEvent({type:'mouseMove',x:point.x,y:point.y});
 await eventually(()=>pictures.window('preview')?.isVisible(),'the preview shows beside the tab');await wait(300);
 assert.equal(await pictures.window('preview').webContents.executeJavaScript(`document.querySelector('#preview strong').textContent`),'Forest journal');await shot('02-preview');
 win.webContents.sendInputEvent({type:'mouseMove',x:700,y:400});win.webContents.sendInputEvent({type:'mouseLeave',x:700,y:400});await eventually(()=>!pictures.window('preview').isVisible(),'and goes when the pointer leaves');
 await action('set-setting',{key:'tabPreviews',value:false});assert.equal(pictures.preview(forest,{right:200,y:200,height:30}),false);await action('set-setting',{key:'tabPreviews',value:true});ok('sidebar preview');

 // 2. A site that belongs to a space.
 await action('site-home',{url:'https://figma.test/file',space:'work'});assert.deepEqual(snapshot().settings.spaces.find(s=>s.id==='work').routes,['figma.test']);
 selectTab(sand.id);await loaded(sand);await press(sand,'out');await eventually(()=>zen.space()==='work'&&active()?.url==='https://figma.test/file','a clicked link opens in Work');
 assert.equal(sand.url,'https://sand.test/','the page it came from stays');await action('space','personal');
 await action('site-home',{url:'https://figma.test/file',space:null});assert.equal(snapshot().settings.spaces.find(s=>s.id==='work').routes?.length||0,0);await action('undo');assert.deepEqual(snapshot().settings.spaces.find(s=>s.id==='work').routes,['figma.test']);await action('site-home',{url:'https://figma.test/file',space:null});ok('a site always opens in its space; undo');

 // 8. A link dropped between two tabs.
 const before=tabs().length;await eventually(()=>shell(`!!document.querySelector('.tab[data-tab-id="${sea.id}"]')`),'back in Personal');await wait(500);await shell(`(()=>{const row=document.querySelector('.tab[data-tab-id="${sea.id}"]'),r=row.getBoundingClientRect(),d=new DataTransfer();d.setData('text/uri-list','https://dropped.test/here');const at={clientX:r.left+30,clientY:r.top+3,bubbles:true,cancelable:true,dataTransfer:d};row.dispatchEvent(new DragEvent('dragover',at));window.__drop=at;})()`);
 await shot('03-link-drop');assert.equal(await shell(`document.querySelector('.tab-drop-line').hidden`),false,'a line shows the place');
 await shell(`document.querySelector('.tab[data-tab-id="${sea.id}"]').dispatchEvent(new DragEvent('drop',window.__drop))`);await eventually(()=>tabs().length===before+1,'a tab is made');
 {const at=tabs().findIndex(t=>t.url==='https://dropped.test/here');assert.equal(tabs()[at+1].id,sea.id,'right above the tab under the line');assert.equal(snapshot().activeId,sand.id,'behind the page you are on');}ok('a link dropped on the tabs opens there');

 // 13. A tab pulled out of the window opens in Lens, the same live page, and comes back.
 selectTab(sea.id);await loaded(sea);await inPage(sea,`window.kept=42`);const contents=sea.view.webContents,windows=peek().windows().length;
 await action('tab-carry',{id:sea.id});await wait(300);await shot('04-carry');await action('tab-carry',null);
 await action('tab-to-lens',{id:sea.id});assert.equal(peek().windows().length,windows+1,'a Lens window');assert.equal(tabs().includes(sea),false,'the tab left the sidebar');assert.equal(contents.isDestroyed(),false);assert.equal(await contents.executeJavaScript('window.kept'),42,'without reloading');await wait(700);await shot('05-lens');
 peek().promote(peek().windows().at(-1));
 await eventually(()=>tabs().includes(sea),'Open as tab brings it back');assert.equal(await contents.executeJavaScript('window.kept'),42);assert.equal(sea.view.webContents,contents);ok('a tab pulled out opens in Lens and comes back as it was');

 // 7. Back to the pinned page.
 selectTab(forest.id);await loaded(forest);await action('pin-tab',forest.id);forest.view.webContents.loadURL('https://forest.test/next');await eventually(()=>forest.url==='https://forest.test/next'&&!forest.loading,'wanders off');
 await action('pin-back',{id:forest.id});await eventually(()=>forest.url==='https://forest.test/','goes back');forest.view.webContents.loadURL('https://forest.test/next');await eventually(()=>forest.url==='https://forest.test/next','off again');
 await action('pin-here',{id:forest.id});assert.equal(forest.home,'https://forest.test/next');await action('undo');assert.equal(forest.home,'https://forest.test/');await action('pin-tab',forest.id);ok('back to the pinned page, or pin this one');

 // 6. A video's frame.
 const film=makeTab('https://film.test/',true,'personal');await loaded(film);await eventually(()=>inPage(film,'v.videoWidth===1280&&v.currentTime>0'),'video plays');
 const copied=await action('video-frame',{how:'copy'});assert.equal(copied.width,1280,JSON.stringify(copied));{const [item]=await clipboard.read(),blob=await item.getType('image/png');assert(item.types.includes('image/png'));const png=Buffer.from(await blob.arrayBuffer());assert.equal(png.readUInt32BE(20),720,'at the video’s own size');}
 const saved=await action('video-frame',{how:'save'});assert(fs.existsSync(saved.file),JSON.stringify(saved));assert.match(path.basename(saved.file),/^Short film 0\.\d\d( \d+)?\.png$/);fs.rmSync(saved.file);
 selectTab(sand.id);assert.match((await action('video-frame',{how:'copy'})).error,en?/No video/:/./);ok('video frame: copied and saved at full size');

 // 10. The page's own "leave?" question.
 const form=makeTab('https://form.test/',true,'personal');await loaded(form);asked.length=0;await action('close',form.id);assert.equal(tabs().includes(form),false,'a page you never touched closes without a question');assert.equal(asked.length,0);
 const form2=makeTab('https://form.test/',true,'personal');await loaded(form2);await inPage(form2,'0');await press(form2,'b');await eventually(()=>inPage(form2,'navigator.userActivation.hasBeenActive'),'clicked');
 answer=0;await action('close',form2.id);assert.equal(asked.length,1);assert.equal(tabs().includes(form2),true,'Stay keeps it');form2.view.webContents.loadURL('https://form.test/else').catch(()=>{});await eventually(()=>asked.length===2,'going elsewhere asks too');await wait(400);assert.equal(form2.view.webContents.getURL(),'https://form.test/');
 answer=1;await action('close',form2.id);assert.equal(tabs().includes(form2),false,'Leave closes it');assert.match(asked[0].detail,/form\.test/);ok('the page’s own “leave?” question');

 // 9. Your own filter list.
 assert.match((await action('filter-list',{command:'add',url:'https://shop.test/'})).error,en?/web page/:/./);assert.match((await action('filter-list',{command:'add',url:'http://plain.test/x'})).error,/https/);
 const added=await action('filter-list',{command:'add',url:'lists.test/mine.txt'});assert.equal(added.name,'Quiet Web',JSON.stringify(added));world.ads=0;
 const ads=makeTab('https://paper.test/',true,'personal');await loaded(ads);await eventually(()=>inPage(ads,`getComputedStyle(document.querySelector('.own-banner')).display==='none'`),'hides');assert.equal(await inPage(ads,'window.widget'),undefined);assert.equal(world.ads,0,'blocked');
 await inPage(ads,`new Promise(r=>{const s=document.createElement('script');s.src='/widgets/fine.js';s.onload=()=>r(1);s.onerror=()=>r(0);document.body.append(s);})`).then(r=>assert.equal(r,1,'its exception lets one through'));
 await action('open-tool',{section:'blocking'});await shell('0');await wait(1500);await shot('06-filter-lists');toolWindows.closeAll();
 await action('filter-list',{command:'toggle',url:'https://lists.test/mine.txt',on:false});ads.view.webContents.reload();await eventually(()=>world.ads>=2,'off lets it load');await action('filter-list',{command:'remove',url:'https://lists.test/mine.txt'});assert.equal(snapshot().extras.filterLists.length,0);ok('your own filter list');

 // 11. A site's daily time.
 const real=extras.limits,now=Date.now();spectrum.setOther('0f0f0f0f-0000-4000-8000-00000000abcd',{day:require('../src/spectrum.cjs').dayKey(now),segments:[[now-50*60000,now-15*60000,'sand.test','Personal',0],[now-14*60000,now-4*60000,'sea.test','Personal',0]],days:[]});
 selectTab(sand.id);win.focus();await action('site-limit',{host:'sand.test',minutes:30});assert.equal(settings.siteLimits['sand.test'],30);
 assert.equal(real.check('sand.test'),'sand.test','says so once');assert.equal(real.check('sand.test'),null);await eventually(()=>shell(`[...document.querySelectorAll('.undo-toast')].some(n=>!n.hidden&&/30 (min|dk)/.test(n.textContent))`),'a note in the corner');await wait(900);await shot('07-daily-time');
 await action('site-limit-more');assert.equal(real.check('sand.test'),null,'ten more minutes');
 await action('open-tool',{section:'quick-spectrum',anchor:{x:240,y:760,left:12}});await wait(1800);await shot('08-spectrum');toolWindows.closeAll();await action('site-limit',{host:'sand.test',minutes:0});assert.deepEqual(settings.siteLimits,{});ok('a site’s daily time');

 // 12. Pages Prism watches.
 const shop=makeTab('https://shop.test/',true,'personal');await loaded(shop);let r=await action('page-watch');assert.equal(r.kind,'offer',JSON.stringify(r));assert.match(r.value,/249/);assert.match(r.value,/In stock/);
 const status=makeTab('https://shop.test/status',true,'personal');await loaded(status);await inPage(status,`getSelection().selectAllChildren(document.getElementById('state'));0`);r=await action('page-watch');assert.equal(r.kind,'part');assert.equal(r.value,'In review');
 const news=makeTab('https://shop.test/news',true,'personal');await loaded(news);r=await action('page-watch');assert.equal(r.kind,'page');
 const told=[];extras.onNotify(x=>told.push(x));await extras.watches.tick({force:true});assert.deepEqual(told,[],'nothing changed, nothing said: '+JSON.stringify(told)+JSON.stringify(extras.watches.list()));assert.equal(extras.watches.list().some(w=>w.lost),false);
 world.price='199.00';world.status='Accepted';world.line='The new season is here';await extras.watches.tick({force:true});assert.equal(told.length,3,JSON.stringify(told));assert.match(told[0].body,/249.*→.*199/);assert.equal(told[1].body,'In review → Accepted');assert.match(told[2].body,/new season/);
 await action('open-tool',{section:'workspace'});await wait(1200);await scrollTo(en?'Watched pages':'İzlenen sayfalar');await wait(400);await shot('09-watched-pages');toolWindows.closeAll();
 selectTab(sand.id);await action('page-watch-open',extras.watches.list()[0].id);assert.equal(active().id,shop.id);assert.equal(extras.watches.list()[0].seen,true);await action('page-watch');assert.equal(extras.watches.list().length,2);await action('undo');assert.equal(extras.watches.list().length,3);ok('Prism watches a price, a selected status and a page');
 // Private: none of it.
 await action('space','private');const secret=makeTab('https://forest.test/',true,'private');await loaded(secret);await wait(1200);assert.equal(pictures.has(secret.id),false);assert.match((await action('page-watch')).error,/./);assert.deepEqual(snapshot().extras.watches,[]);await action('space','personal');ok('Private keeps out of it');
 console.log(JSON.stringify({passed:true,checks}));app.exit(0);
 }catch(error){console.error(error);await shot('99-failure').catch(()=>{});app.exit(1);}finally{dialog.showMessageBox=box;dialog.showMessageBoxSync=sync;server?.close();}};
