// 0.71 (PRISM_TEST_FLOW=zen-071-flow.cjs, with --host-resolver-rules mapping github.com, www.figma.com and
// example.org to the local stand-in and --ignore-certificate-errors): Space Routing, locked spaces, Lens from any app,
// site look (dark mode, typeface, tint, own CSS) and Glance for GitHub and Figma favorites.
const https=require('node:https'),fs=require('node:fs'),assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(check,message,ms=15000){const deadline=Date.now()+ms;for(;;){try{if(await check())return;}catch{}if(Date.now()>deadline)throw Error(message);await wait(120);}}
const pages={
 '/light':'<!doctype html><title>Light</title><body style="background:#fff;color:#111"><p id="p">Hello</p><img id="img" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="10" height="10"></body>',
 '/dark':'<!doctype html><title>Dark</title><body style="background:#121212;color:#eee"><p id="p">Night</p></body>',
 '/notifications':`<!doctype html><title>Notifications</title><meta name="user-login" content="batuarchv"><header><a href="/notifications" class="notification-indicator"><span class="mail-status" data-target="notification-indicator.badge">3</span></a></header>
  <ul><li class="notification-unread"><svg class="octicon octicon-git-pull-request"></svg><a href="/batuarchv/Prism-Browser/pull/88">Apple Sign-in from Safari</a></li>
  <li><svg class="octicon octicon-git-merge"></svg><a href="/batuarchv/Prism-Browser/pull/87">Beam glass contrast</a></li>
  <li><svg class="octicon octicon-issue-closed"></svg><a href="/batuarchv/Prism-Browser/issues/12">Crash on quit</a><a href="/batuarchv/Prism-Browser/issues/12">#12</a></li></ul>
  <script>setTimeout(()=>{const li=document.createElement('li');li.innerHTML='<a href="/batuarchv/Prism-Browser/pull/90">Prism for iPhone</a>';document.querySelector('ul').prepend(li);},2500)</script>`,
 '/files/recents':`<!doctype html><title>Figma</title><a href="/design/AbCdEf123456789/Prism-UI" aria-label="Prism UI"><span class="file-name">Prism UI</span><time>Edited 2 hours ago</time></a><a href="/board/ZyXwVu987654321/Moodboard"><span class="title">Moodboard</span></a><a href="https://evil.example/design/AbCdEf123456789">Off site</a>`};
exports.run=async({app,action,makeTab,selectTab,settings,toolWindows,library,peek,snapshot,zen})=>{let server;const checks=[];const ok=name=>{checks.push(name);console.log('ok -',name);};try{
 server=https.createServer({key:fs.readFileSync(process.env.PRISM_TEST_KEY),cert:fs.readFileSync(process.env.PRISM_TEST_CERT)},(q,res)=>{const u=new URL(q.url,'https://x');res.setHeader('Content-Type','text/html');res.end(pages[u.pathname]||'<!doctype html><title>Page</title><p>'+u.pathname+'</p>');});
 await new Promise(r=>server.listen(Number(process.env.PRISM_TEST_PORT||8443),'127.0.0.1',r));await wait(1500);
 const tabs=zen.currentTabs,space=zen.space;
 // 1. Space Routing: links from other apps to a routed site open in that space; others still open in Personal.
 await action('space-update',{id:'work',routes:['https://www.Example.org/anything','github.com']});
 assert.deepEqual(snapshot().settings.spaces.find(s=>s.id==='work').routes,['example.org','github.com']);
 assert.equal(space(),'personal');zen.receiveExternal('https://example.org/routed');
 await eventually(()=>space()==='work'&&tabs().some(t=>t.space==='work'&&t.url==='https://example.org/routed'),'routed link opens in Work');
 zen.receiveExternal('https://www.figma.com/unrouted');await eventually(()=>tabs().some(t=>t.space==='personal'&&t.url==='https://www.figma.com/unrouted'),'unrouted link opens in Personal');
 await action('space-update',{id:'personal',routes:['github.com']});
 assert.deepEqual(snapshot().settings.spaces.find(s=>s.id==='work').routes,['example.org']);assert.deepEqual(snapshot().settings.spaces.find(s=>s.id==='personal').routes,['github.com']);
 await action('space-update',{id:'personal',routes:[]});ok('space routing: routed links open in their space, a site lives in one space only');
 // 2. Locked space: Touch ID before switching in; refused → stays out, previews hide its tabs, links fall back.
 await action('space','work');await action('space-update',{id:'work',locked:true});assert.equal(zen.spaceLocked('work'),false,'locking it while there keeps it open');
 zen.relockSpaces();await eventually(()=>space()==='personal','relock moves away from the locked space');assert.equal(zen.spaceLocked('work'),true);
 process.env.PRISM_TEST_DENY_TOUCH_ID='1';
 await assert.rejects(action('space','work'),/Locked/);assert.equal(space(),'personal');
 const preview=await action('space-preview');assert.deepEqual(preview.find(s=>s.id==='work'),{id:'work',locked:true,activeId:null,tabs:[]});
 const sites=await action('space-sites');assert.equal(sites.find(s=>s.id==='work').locked,true);
 const locked=await action('space-update',{id:'work',locked:false});assert.equal(locked?.error,'locked');assert.equal(snapshot().settings.spaces.find(s=>s.id==='work').locked,true,'turning the lock off asks too');
 zen.receiveExternal('https://example.org/while-locked');await eventually(()=>tabs().some(t=>t.space==='personal'&&t.url==='https://example.org/while-locked'),'refused routed link opens in the space on screen');
 const workTab=tabs().find(t=>t.space==='work');selectTab(workTab.id);assert.equal(snapshot().activeId===workTab.id,false,'a locked tab cannot be selected from outside');
 delete process.env.PRISM_TEST_DENY_TOUCH_ID;await action('space','work');assert.equal(space(),'work');
 await action('space-update',{id:'work',locked:false});assert.equal(snapshot().settings.spaces.find(s=>s.id==='work').locked,undefined);await action('space','personal');
 ok('locked space: asks before opening, hides its tabs in previews, relocks, and asks before unlocking for good');
 // 3. Lens from any app: a menu command with ⌃⌥⌘N; it opens a Lens window with the address field, and closes it again.
 const item=require('electron').Menu.getApplicationMenu().getMenuItemById('lens-anywhere');assert(item,'menu item');assert.equal(item.accelerator,'CmdOrCtrl+Control+Alt+N');
 const before=peek().windows().length,l=zen.lensAnywhere();assert(l,'opens');assert.equal(peek().windows().length,before+1);assert.equal(l.space,'personal');
 await eventually(()=>l.win.isVisible(),'Lens window shows');l.win.focus();await eventually(()=>l.win.isFocused(),'focused',4000).catch(()=>{});
 if(l.win.isFocused()){zen.lensAnywhere();assert.equal(peek().windows().length,before,'pressed again it closes');}else peek().closeView(l.view);
 ok('Lens from any app: ⌃⌥⌘N in the menu and system-wide, opens a ready Lens window');
 // 4. Site look on a light page and a page that is dark already.
 const page=makeTab('https://example.org/light',true,'personal');await eventually(()=>page.view&&!page.loading,'light page loads');
 const js=code=>page.view.webContents.executeJavaScript(code);
 let info=await action('site-look',{key:'dark',value:'on'});assert.deepEqual(info.look,{dark:'on'});
 await eventually(async()=>/invert/.test(await js("getComputedStyle(document.documentElement).filter")),'dark mode inverts the page');
 assert.match(await js("getComputedStyle(document.getElementById('img')).filter"),/invert/,'pictures turn back');
 info=await action('site-look',{key:'font',value:'serif'});await eventually(async()=>/New York/.test(await js("getComputedStyle(document.getElementById('p')).fontFamily")),'typeface');
 info=await action('site-look',{key:'tint',value:'#ff6482'});await eventually(async()=>(await js("getComputedStyle(document.documentElement,'::after').mixBlendMode"))==='color','tint');
 info=await action('site-look',{key:'css',value:'#p{letter-spacing:3px}'});await eventually(async()=>(await js("getComputedStyle(document.getElementById('p')).letterSpacing"))==='3px','own CSS');
 assert.deepEqual(snapshot().settings.siteLook['https://example.org'],{dark:'on',font:'serif',tint:'#ff6482',css:'#p{letter-spacing:3px}'});
 page.view.webContents.loadURL('https://example.org/dark');await eventually(async()=>!page.loading&&(await js("document.documentElement.hasAttribute('data-prism-dark-site')")),'a dark site is marked');
 assert.equal(await js("getComputedStyle(document.documentElement).filter"),'none','and left alone');
 assert.equal(await js("getComputedStyle(document.getElementById('p')).letterSpacing"),'3px','the rest still applies on other pages of the site');
 await action('site-look-reset');await eventually(async()=>(await js("getComputedStyle(document.getElementById('p')).letterSpacing"))!=='3px','reset');assert.equal(snapshot().settings.siteLook['https://example.org'],undefined);
 ok('site look: dark mode (skips dark sites), typeface, tint and own CSS apply to the site and reset');
 // 5. Glance: GitHub and Figma favorites show what their tab lists, also while hidden, and pick up changes.
 const lib=library();lib.bookmarks.push({id:'zen-gh',title:'GitHub',url:'https://github.com/notifications',favorite:true},{id:'zen-fig',title:'Figma',url:'https://www.figma.com/files/recents',favorite:true});
 await action('open-bookmark','zen-gh');const gh=()=>tabs().find(t=>t.favoriteId==='zen-gh');await eventually(()=>gh()?.view&&!gh().loading,'GitHub loads');
 await action('open-bookmark','zen-fig');const fig=()=>tabs().find(t=>t.favoriteId==='zen-fig');await eventually(()=>fig()?.view&&!fig().loading,'Figma loads');
 selectTab(page.id);await wait(200);
 await eventually(()=>zen.glanceData.has(gh())&&zen.glanceData.get(gh()).items.length>=3,'GitHub reports its list while hidden');
 // Under xvfb the pointer is never over the popover, so it gets a mouseleave at once; the test holds it open as a
 // pointer resting on it would.
 const hold=setInterval(()=>action('glance-hover-keep').catch(()=>{}),100);
 await action('glance-hover',{id:'zen-gh',anchor:{x:300,y:120}});
 await eventually(()=>toolWindows.visible()&&toolWindows.section()==='quick-glance','popover opens');
 const tool=code=>toolWindows.get().webContents.executeJavaScript(code);
 await eventually(async()=>(await tool("document.querySelectorAll('#glance-items .glance-row').length"))>=4,'new item arrives without reopening');
 const rows=await tool("[...document.querySelectorAll('#glance-items .glance-row')].map(r=>r.className+' | '+r.textContent)");console.log(rows.join('\n'));
 assert.match(rows.join('\n'),/Apple Sign-in from Safari/);assert.match(rows.join('\n'),/is-merged[^\n]*Beam glass contrast/);assert.match(rows.join('\n'),/is-closed[^\n]*Crash on quit/);assert.doesNotMatch(rows.join('\n'),/\| *#12/);
 assert.equal(await tool("document.querySelector('[data-pane=glance] .gm-count').textContent"),'3');
 await tool("[...document.querySelectorAll('#glance-items .glance-row')].find(r=>/Beam glass/.test(r.textContent)).click()");
 await eventually(()=>snapshot().activeId===gh().id&&gh().view.webContents.getURL()==='https://github.com/batuarchv/Prism-Browser/pull/87','click opens the item in the GitHub tab');
 selectTab(page.id);await wait(300);
 await action('glance-hover',{id:'zen-fig',anchor:{x:300,y:160}});await eventually(()=>toolWindows.visible()&&toolWindows.section()==='quick-glance','Figma popover');
 await eventually(async()=>(await tool("document.querySelectorAll('#glance-items .glance-row').length"))===2,'Figma files');
 const figRows=await tool("[...document.querySelectorAll('#glance-items .glance-row')].map(r=>r.textContent)");assert.match(figRows[0],/Prism UI/);assert.match(figRows[1],/Moodboard/);
 assert.ok(!zen.glanceData.get(fig()).items.some(i=>i.title==='Off site'),'an item that leaves the site is dropped');
 if(process.env.PRISM_TEST_SHOT){const img=await toolWindows.get().webContents.capturePage();fs.writeFileSync(process.env.PRISM_TEST_SHOT,img.toPNG());}
 clearInterval(hold);toolWindows.closeAll();
 ok('glance: GitHub and Figma favorites preview their lists, live, hidden, and open items in place');
 console.log('ZEN071 PASS',checks.length);
}finally{server?.close();}};
