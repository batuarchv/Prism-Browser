// Browser basics (0.1 Beta) in the real app: pop-ups, sound, certificate errors, pages on this Mac, View Page Source,
// the Bookmarks tab and closing the window (src/essentials.cjs).
//   PRISM_TEST_FLOW=essentials-flow.cjs electron . --smoke-test
// Every site is served from this file: the session is pointed at a small proxy here, so the names never leave the
// machine. The certificate checks need the openssl command to make a throwaway certificate; without it they are skipped.
const assert=require('node:assert/strict'),http=require('node:http'),https=require('node:https'),net=require('node:net'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(what,test,ms=9000){const end=Date.now()+ms;for(;;){let value;try{value=await test();}catch{}if(value)return value;if(Date.now()>end)throw Error('Timed out: '+what);await delay(80);}}
const listen=server=>new Promise(r=>server.listen(0,'127.0.0.1',r));
// Half a minute of a quiet 440 Hz note.
function tone(seconds=30){const rate=8000,n=rate*seconds,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(Math.sin(i*2*Math.PI*440/rate)*5000),44+i*2);return b;}
const page=(title,body)=>`<!doctype html><meta charset="utf-8"><title>${title}</title><style>body{font:17px/1.5 system-ui,sans-serif;margin:56px;color:#1d1d1f}button,a{font:inherit}</style><h1>${title}</h1>${body}`;
const PAGES={
 'shop.example/':page('Corner Shop',`<p>Winter sale.</p><button id="signin">Sign in</button> <a id="terms" target="_blank" href="https://shop.example/terms">Terms</a>
  <script>window.unasked=window.open('https://deals.example/today');document.getElementById('signin').onclick=()=>{window.child=window.open('https://login.example/start?from=shop','signin','width=480,height=560');};</script>`),
 'shop.example/terms':page('Terms','<p>Plain terms.</p>'),
 'deals.example/today':page('Today’s deals','<p>Everything must go.</p>'),
 'login.example/start':page('Sign in to Corner Shop','<p>Use your account.</p><script>window.hasOpener=!!window.opener;</script>'),
 'radio.example/':page('Night Radio',`<p>On air.</p><button id="play">Play</button><script>const a=new Audio('/tone.wav');a.loop=true;window.started=a.play().then(()=>'playing',e=>e.name);</script>`),
 'selfsigned.example/':page('Old intranet','<p id="inside">You are in.</p>'),
 'strict.dev/':page('Strict','<p>Never shown.</p>'),
};
async function sites(dir){
 const note=tone(),answer=(host,url,res)=>{const name=String(host||'').replace(/:\d+$/,'')+String(url||'/').replace(/\?.*$/,'');
  if(name.endsWith('/tone.wav')){res.writeHead(200,{'content-type':'audio/wav','content-length':note.length});res.end(note);return;}
  const body=PAGES[name];if(body==null){res.writeHead(404,{'content-type':'text/plain'});res.end('Not here');return;}res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});res.end(body);};
 let tls=null;
 try{const key=path.join(dir,'key.pem'),cert=path.join(dir,'cert.pem');
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','2','-subj','/CN=Prism test site/O=Prism tests'],{stdio:'ignore'});
  tls=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},(req,res)=>answer(req.headers.host,req.url,res));await listen(tls);}catch{tls=null;}
 const proxy=http.createServer((req,res)=>{try{const u=new URL(req.url);answer(u.host,u.pathname,res);}catch{res.writeHead(400);res.end();}});
 proxy.on('connect',(_req,socket,head)=>{if(!tls){socket.destroy();return;}const up=net.connect(tls.address().port,'127.0.0.1',()=>{socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');if(head?.length)up.write(head);up.pipe(socket);socket.pipe(up);});up.on('error',()=>socket.destroy());socket.on('error',()=>up.destroy());});
 await listen(proxy);
 return {port:proxy.address().port,secure:!!tls,close(){proxy.close();tls?.close();proxy.closeAllConnections?.();tls?.closeAllConnections?.();}};
}
const PDF='%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length 44>>stream\nBT /F1 24 Tf 40 100 Td (Prism PDF) Tj ET\nendstream\nendobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n';

exports.run=async({app,win,makeTab,selectTab,action,snapshot,tabs,toolWindows,peek})=>{
 const {session,dialog,Menu}=require('electron'),basics=app.prismBasics,checks=[],skipped=[];
 const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'prism-basics-'))),web=await sites(dir);
 const shell=code=>win.webContents.executeJavaScript(code),ok=name=>{checks.push(name);if(process.env.PRISM_TEST_VERBOSE)console.log('ok',name);};
 const loaded=t=>until('page load '+t.url,()=>t.view&&!t.view.webContents.isLoading()&&!t.loading).then(()=>delay(250));
 const inPage=(t,code)=>t.view.webContents.executeJavaScript(code,true);
 async function click(wc,selector){const at=await wc.executeJavaScript(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};})()`);
  wc.sendInputEvent({type:'mouseDown',x:at.x,y:at.y,button:'left',clickCount:1});wc.sendInputEvent({type:'mouseUp',x:at.x,y:at.y,button:'left',clickCount:1});await delay(300);}
 const settings=async(section,code)=>{await shell(`openPanel('${section}')`);for(let i=0;i<60;i++){await delay(100);const wc=toolWindows.get()?.webContents;if(wc&&!wc.isLoading()&&toolWindows.section()===section&&await wc.executeJavaScript(`typeof panel!=='undefined'&&panel===${JSON.stringify(section)}`).catch(()=>false)){await delay(300);return wc.executeJavaScript(code,true);}}throw Error('Settings did not open: '+section);};
 const open=async url=>{const t=makeTab(url);selectTab(t.id);await loaded(t);return t;};
 try{
 assert.ok(basics,'the basics are loaded');
 await shell('typeof finishSetup==="function"&&finishSetup()').catch(()=>{});win.show();await delay(600);
 const ses=session.fromPartition('persist:smoke');await ses.setProxy({proxyRules:'127.0.0.1:'+web.port,proxyBypassRules:'<-loopback>'});
 // The test sites' throwaway certificate counts as good, except where a bad one is the point.
 ses.setCertificateVerifyProc((request,done)=>done(/^(selfsigned\.example|strict\.dev)$/.test(request.hostname)?-3:0));
 const S=web.secure?'https://':'http://';

 // ---- The menus
 {const labels=[];const walk=items=>{for(const item of items||[]){labels.push(item.label);if(item.submenu)walk(item.submenu.items);}};walk(Menu.getApplicationMenu()?.items);
  if(labels.length){for(const label of ['Open File…','Close Window','New Window','Show All Bookmarks','Export Bookmarks…','View Page Source'])assert.ok(labels.includes(label),'menu has '+label);assert.ok(!labels.includes('New Lens Window'));ok('menus list the new commands');}else skipped.push('menus (no menu bar here)');}

 // ---- Pop-ups
 const before=tabs.length,shop=await open(S+'shop.example/');
 assert.equal(await inPage(shop,'window.unasked'),null,'a window nobody asked for does not open');assert.equal(tabs.length,before+1);
 assert.deepEqual(shop.popups,[{url:S+'deals.example/today',window:false}]);ok('a pop-up nobody asked for is blocked');
 await until('the pop-up notice',()=>shell(`(()=>{const box=window.prismMessages?.visible();return !!box&&box.classList.contains('undo-toast')&&/Pop-up blocked/.test(box.textContent)&&box.querySelector('.undo-button').textContent==='Open';})()`));ok('the window says “Pop-up blocked” with Open');
 await action('popup-open');await until('the blocked page as a tab',()=>tabs.some(t=>t.url===S+'deals.example/today'));{const t=tabs.find(x=>x.url===S+'deals.example/today');await loaded(t);await action('close',t.id);}ok('Open shows the blocked page in a tab');
 selectTab(shop.id);await delay(300);
 await click(shop.view.webContents,'#signin');
 const box=await until('the sign-in window',()=>peek().windows().find(l=>l.kind==='popup'));
 await until('the sign-in page',()=>!box.view.webContents.isLoading()&&box.view.webContents.getURL().includes('login.example'));
 assert.equal(await box.view.webContents.executeJavaScript('window.hasOpener'),true,'the new window still knows the page that opened it');assert.equal(await inPage(shop,'!!window.child&&!window.child.closed'),true);
 const bar=await until('the address in the new window',()=>box.win.webContents.executeJavaScript(`(()=>{const w=document.getElementById('peek-where');return w&&!w.hidden&&document.body.dataset.kind==='popup'?{host:document.getElementById('peek-where-host').textContent,path:document.getElementById('peek-where-path').textContent,note:document.getElementById('peek-where-note').textContent,field:getComputedStyle(document.getElementById('peek-address')).display}:null;})()`));
 assert.equal(bar.host,'login.example');assert.match(bar.path,/^\/start/);assert.equal(bar.note,web.secure?'':'Not secure');ok('a window a page opens shows its address');
 assert.equal(box.win.isFullScreenable(),false);box.view.webContents.executeJavaScript('window.close()').catch(()=>{});await until('the sign-in window closing',()=>!peek().windows().some(l=>l.kind==='popup'));ok('the page can close its own window');
 const tabsNow=tabs.length;await click(shop.view.webContents,'#terms');await until('a clicked link opening a tab',()=>tabs.length===tabsNow+1);{const t=tabs.find(x=>x.url===S+'shop.example/terms');await action('close',t.id);}ok('a clicked link still opens its tab');
 if(web.secure){selectTab(shop.id);await action('site-permission',{permission:'popups',decision:'allow'});const count=tabs.length;shop.view.webContents.reload();await delay(400);await loaded(shop);await until('an allowed pop-up',()=>tabs.length===count+1);{const t=tabs.find(x=>x.url===S+'deals.example/today');await action('close',t.id);}
  assert.ok((await action('site-info')).permissions.some(p=>p.permission==='popups'&&p.decision==='allow'));await action('site-permission',{permission:'popups',decision:'ask'});ok('a site can be allowed to open pop-ups');}
 await action('set-setting',{key:'blockPopups',value:false});{selectTab(shop.id);const count=tabs.length;shop.view.webContents.reload();await delay(400);await loaded(shop);await until('pop-ups with the blocker off',()=>tabs.length===count+1);const t=tabs.find(x=>x.url===S+'deals.example/today');await action('close',t.id);}await action('set-setting',{key:'blockPopups',value:true});ok('the switch turns the blocker off');

 // ---- Sound
 const radio=await open(S+'radio.example/');const rwc=radio.view.webContents;
 assert.equal(await inPage(radio,'window.started'),'playing','the page may start its video or sound');
 assert.equal(radio.held,true);assert.equal(rwc.isAudioMuted(),true,'but nothing is heard until a click');ok('sound that starts by itself is held back');
 const heard=await until('the page being heard',()=>radio.sound,6000).catch(()=>false);
 if(heard){await until('the crossed speaker on the tab',()=>shell(`document.querySelector('#tabs .tab[data-tab-id="${radio.id}"]>.tab-sound')?.dataset.state==='muted'`));ok('the tab shows a crossed speaker while its sound waits');}else skipped.push('speaker on the tab (this machine reports no sound)');
 await click(rwc,'#play');assert.equal(radio.held,false);assert.equal(rwc.isAudioMuted(),false);ok('a click in the page lets its sound through');
 if(heard){await until('the speaker on the tab',()=>shell(`document.querySelector('#tabs .tab[data-tab-id="${radio.id}"]>.tab-sound')?.dataset.state==='on'`));
  assert.deepEqual(basics.tabMenu(radio).map(i=>i.label),['Mute Tab']);
  await shell(`document.querySelector('#tabs .tab[data-tab-id="${radio.id}"]>.tab-sound').click()`);await until('muting from the tab',()=>radio.muted&&rwc.isAudioMuted());assert.equal(snapshot().activeId,radio.id);
  await until('the muted speaker',()=>shell(`document.querySelector('#tabs .tab[data-tab-id="${radio.id}"]>.tab-sound')?.dataset.state==='muted'`));assert.deepEqual(basics.tabMenu(radio).map(i=>i.label),['Unmute Tab']);ok('the speaker on a tab mutes it');}
 else{await action('tab-mute',radio.id);assert.equal(rwc.isAudioMuted(),true);}
 await action('tab-mute',radio.id);assert.equal(radio.muted,false);assert.equal(rwc.isAudioMuted(),false);ok('Mute Tab and Unmute Tab');
 rwc.reload();await delay(400);await loaded(radio);assert.equal(radio.held,false,'a site the person already clicked in keeps its sound');ok('a site you clicked in keeps its sound');
 await action('set-setting',{key:'blockAutoplay',value:false});{const t=await open(S+'radio.example/?again');assert.equal(t.held,false);assert.equal(t.view.webContents.isAudioMuted(),false);await action('close',t.id);}await action('set-setting',{key:'blockAutoplay',value:true});ok('the switch lets sound start by itself');

 // ---- Certificates
 if(web.secure){
  const bad=makeTab('https://selfsigned.example/');selectTab(bad.id);const bwc=bad.view.webContents;
  const seen=await until('the certificate page',()=>bad.failed&&bwc.executeJavaScript(`(()=>{const go=document.getElementById('prism-proceed');return go?{title:document.querySelector('h1').textContent,text:document.body.innerText,go:go.textContent,hidden:!document.querySelector('main').classList.contains('open')}:null;})()`));
  assert.equal(seen.title,'This connection isn’t private');assert.equal(seen.hidden,true,'the way through sits behind Details');assert.match(seen.text,/selfsigned\.example/);assert.equal(bad.failed.code,-202);ok('a certificate error explains itself');
  await bwc.executeJavaScript(`document.getElementById('prism-details').click()`);const card=await bwc.executeJavaScript(`document.getElementById('prism-more').innerText`);assert.match(card,/Prism test site/);assert.match(card,/([0-9A-F]{2}:){8}/);assert.match(card,/ERR_CERT_AUTHORITY_INVALID/);ok('Details show who the certificate is for');
  await bwc.executeJavaScript(`document.getElementById('prism-proceed').click()`);await until('the site after “Visit this site anyway”',()=>!bwc.isLoading()&&bwc.executeJavaScript(`document.getElementById('inside')?.textContent`).then(v=>v==='You are in.'));
  assert.equal(bad.unverified,true);assert.ok(!bad.failed);await until('the globe instead of the lock',()=>shell(`document.getElementById('protocol').dataset.basics?.startsWith('unverified')`));ok('“Visit this site anyway” opens the site and it is marked unverified');
  const again=await open('https://selfsigned.example/');assert.ok(!again.failed);await action('close',again.id);ok('the choice lasts while Prism runs');
  const strict=makeTab('https://strict.dev/');selectTab(strict.id);const swc=strict.view.webContents;
  const firm=await until('the certificate page of a strict site',()=>strict.failed&&swc.executeJavaScript(`(()=>{const d=document.getElementById('prism-details');return d?{go:!!document.getElementById('prism-proceed'),text:document.body.innerText+' '+document.getElementById('prism-more').textContent}:null;})()`));
  assert.equal(firm.go,false,'no way through where the site forbids it');assert.match(firm.text,/can’t be opened without a valid certificate/);ok('a site that insists on its certificate has no way through');
  await action('close',strict.id);await action('close',bad.id);
 }else skipped.push('certificates (no openssl here)');

 // ---- Pages on this Mac
 const folder=path.join(dir,'My Site');fs.mkdirSync(folder);const other=path.join(dir,'Elsewhere');fs.mkdirSync(other);
 fs.writeFileSync(path.join(folder,'index.html'),'<!doctype html><meta charset="utf-8"><title>My page</title><link rel="stylesheet" href="look.css"><h1>Hello from a file</h1><img id="pic" src="pic.svg"><a id="next" href="notes.txt">Notes</a><script src="app.js"></script>');
 fs.writeFileSync(path.join(folder,'look.css'),'h1{color:rgb(10, 20, 30)}');fs.writeFileSync(path.join(folder,'app.js'),'window.ran=true;');fs.writeFileSync(path.join(folder,'pic.svg'),'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="#0a84ff"/></svg>');
 fs.writeFileSync(path.join(folder,'notes.txt'),'Plain notes.');fs.writeFileSync(path.join(folder,'paper.pdf'),PDF);fs.writeFileSync(path.join(other,'private.txt'),'not yours');
 assert.equal(basics.openFiles([path.join(folder,'index.html')]),1);const file=tabs.find(t=>t.id===snapshot().activeId);await loaded(file);
 assert.match(file.url,/^prism-file:\/\/[0-9a-f]{24}\/index\.html$/);assert.equal(file.file.name,'index.html');assert.equal(file.file.path,path.join(folder,'index.html'));
 const local=await inPage(file,`(async()=>({title:document.title,color:getComputedStyle(document.querySelector('h1')).color,ran:window.ran===true,pic:document.getElementById('pic').naturalWidth,read:await fetch('notes.txt').then(r=>r.text(),()=>'refused'),up:await fetch('../Elsewhere/private.txt').then(r=>r.status,()=>'refused'),store:(()=>{try{localStorage.setItem('a','1');return 'kept';}catch{return 'refused';}})()}))()`);
 assert.equal(local.title,'My page');assert.equal(local.color,'rgb(10, 20, 30)');assert.equal(local.ran,true);assert.equal(local.pic,40);ok('a page on this Mac opens with its styles, scripts and pictures');
 assert.equal(local.read,'refused');assert.notEqual(local.up,200);ok('a page on this Mac cannot read other files');
 await until('the file name in the address field',()=>shell(`document.getElementById('address').value==='index.html'&&document.getElementById('protocol').dataset.basics?.startsWith('file')`).then(v=>v||(process.env.PRISM_TEST_VERBOSE&&shell(`[document.getElementById('address').value,document.getElementById('protocol').dataset.basics,document.activeElement?.id]`).then(x=>console.log('address',JSON.stringify(x))),false)));ok('the address field shows the file’s name');
 assert.deepEqual((await action('site-info')).file,{name:'index.html',path:path.join(folder,'index.html')});
 await click(file.view.webContents,'#next');await until('a link to the next file',()=>file.url.endsWith('/notes.txt')&&!file.view.webContents.isLoading());assert.equal(await inPage(file,'document.body.innerText'),'Plain notes.');ok('links between files in one folder work');
 await action('navigate',path.join(folder,'paper.pdf'));await until('the PDF',()=>file.url.endsWith('/paper.pdf')&&!file.view.webContents.isLoading());assert.equal(await inPage(file,'document.contentType'),'application/pdf');ok('a PDF from this Mac opens from its typed path');
 {const outside=await basics.files().resolve('prism-file://000000000000000000000000/private.txt');assert.ok(!outside);const key=new URL(file.url).host;
  const r=await ses.fetch(`prism-file://${key}/..%2FElsewhere/private.txt`).then(x=>x.status,()=>0),real=await ses.fetch(`prism-file://${key}/look.css`).then(x=>x.status,()=>0);assert.equal(real,200);assert.notEqual(r,200);ok('only the opened folder is served');}
 selectTab(shop.id);await delay(200);await inPage(shop,`location.href=${JSON.stringify(file.url.replace('paper.pdf','index.html'))};0`).catch(()=>{});await delay(600);assert.equal(shop.view.webContents.getURL(),S+'shop.example/');ok('a web page cannot send a tab to a file');
 fs.rmSync(path.join(folder,'notes.txt'));selectTab(file.id);await action('navigate',file.url.replace('paper.pdf','notes.txt'));
 await until('the missing file page',()=>file.failed&&inPage(file,`document.body.innerText`).then(text=>/This file can’t be found/.test(text)&&/notes\.txt/.test(text)));ok('a file that moved says so');
 await action('close',file.id);

 // ---- View Page Source
 selectTab(shop.id);await delay(200);await action('view-source');const source=tabs.find(t=>t.id===snapshot().activeId);assert.equal(source.url,'view-source:'+S+'shop.example/');await loaded(source);
 assert.equal(tabs.indexOf(source),tabs.indexOf(shop)+1,'beside its page');assert.equal(snapshot().tabs.find(t=>t.id===source.id).title,'shop.example');
 assert.match(await inPage(source,'document.body.innerText'),/Winter sale/);await until('“Source of” in the address field',()=>shell(`document.getElementById('address').value==='Source of shop.example'`));ok('View Page Source opens the source beside the page');
 await action('close',source.id);

 // ---- Bookmarks
 selectTab(shop.id);await delay(200);
 await action('save-bookmark',{title:'Corner Shop',url:S+'shop.example/',favorite:true});await action('save-bookmark',{title:'Night Radio',url:S+'radio.example/'});
 const rows=await settings('bookmarks',`(async()=>{for(let i=0;i<40&&!document.querySelector('.bookmark-item');i++)await new Promise(r=>setTimeout(r,100));return {names:[...document.querySelectorAll('.bookmark-item strong')].map(e=>e.textContent),groups:[...document.querySelectorAll('.bookmarks-pane h3')].map(e=>e.textContent),tab:!!document.querySelector('[data-section="bookmarks"],[data-target="bookmarks"],#prefs-nav [data-pane-target="bookmarks"]')||[...document.querySelectorAll('button,a')].some(b=>b.textContent.trim()==='Bookmarks')};})()`);
 assert.deepEqual(rows.names.sort(),['Corner Shop','Night Radio']);assert.deepEqual(rows.groups,['Favorites','Pinned']);assert.ok(rows.tab,'Settings lists Bookmarks');ok('Settings → Bookmarks lists every bookmark by group');
 const tool=toolWindows.get().webContents;
 assert.deepEqual(await tool.executeJavaScript(`(async()=>{const s=document.getElementById('bookmarks-search');s.value='radio';s.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,150));const found=[...document.querySelectorAll('.bookmark-item strong')].map(e=>e.textContent);s.value='zzz';s.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,150));const none=document.querySelector('.bookmark-groups').textContent;s.value='';s.dispatchEvent(new Event('input'));return [found,none];})()`),[['Night Radio'],'No matches']);ok('bookmarks can be searched');
 await tool.executeJavaScript(`(async()=>{const row=[...document.querySelectorAll('.bookmark-item')].find(r=>r.textContent.includes('Night Radio'));row.querySelector('.bookmark-tool').click();await new Promise(r=>setTimeout(r,200));const form=document.querySelector('.bookmark-edit');const name=form.querySelector('input');name.value='Late Radio';form.requestSubmit();await new Promise(r=>setTimeout(r,400));})()`,true);
 await until('the renamed bookmark',()=>snapshot().bookmarks.some(b=>b.title==='Late Radio'&&b.url===S+'radio.example/'));ok('a bookmark is edited in place');
 const out=path.join(dir,'Prism Bookmarks.html'),realSave=dialog.showSaveDialog;dialog.showSaveDialog=async()=>({canceled:false,filePath:out});
 try{const done=await action('bookmarks-export');assert.equal(done.message,'Bookmarks exported.');}finally{dialog.showSaveDialog=realSave;}
 const saved=fs.readFileSync(out,'utf8');assert.match(saved,/^<!DOCTYPE NETSCAPE-Bookmark-file-1>/);assert.match(saved,/PERSONAL_TOOLBAR_FOLDER/);assert.match(saved,/>Corner Shop<\/A>/);assert.match(saved,/>Late Radio<\/A>/);ok('bookmarks export as the file other browsers import');
 await tool.executeJavaScript(`[...document.querySelectorAll('.bookmark-item')].find(r=>r.textContent.includes('Late Radio')).querySelectorAll('.bookmark-tool')[1].click()`);await until('the removed bookmark',()=>!snapshot().bookmarks.some(b=>b.title==='Late Radio'));ok('a bookmark is removed from its row');
 const switches=await settings('permissions',`(async()=>{for(let i=0;i<40&&!document.querySelector('input[data-setting="blockPopups"]');i++)await new Promise(r=>setTimeout(r,100));const a=document.querySelector('input[data-setting="blockPopups"]'),b=document.querySelector('input[data-setting="blockAutoplay"]');return a&&b?{popups:a.checked,sound:b.checked,labels:[a,b].map(i=>i.closest('label').querySelector('span').childNodes[0].textContent)}:null;})()`);
 assert.deepEqual(switches,{popups:true,sound:true,labels:['Block pop-ups','Block auto-play sound']});ok('Settings → Site permissions has both switches, on');
 await action('close-tools');

 // ---- A second window
 await action('lens-window',S+'shop.example/terms');const second=await until('the new window',()=>peek().windows().find(l=>l.kind==='window'));assert.equal(second.win.isMaximizable(),true);assert.equal(second.win.isFullScreenable(),true);second.win.close();await delay(300);ok('New Window opens a window that can zoom and go full screen');

 // ---- Closing the window keeps Prism running (the Mac only)
 if(process.platform==='darwin'){process.env.PRISM_TEST_KEEP_RUNNING='1';
  try{selectTab(shop.id);await delay(200);const count=tabs.length;win.close();await until('the window hiding',()=>!win.isVisible()&&basics.hidden());assert.equal(win.isDestroyed(),false);assert.equal(tabs.length,count);ok('closing the window hides it and keeps the tabs');
   await until('the playing tab going quiet',()=>!radio.view,6000).then(()=>ok('a page that was playing stops when the window closes'),()=>skipped.push('playing tab sleeps on close (this machine reports no sound)'));
   app.emit('activate',{},false);await until('the window coming back',()=>win.isVisible()&&!basics.hidden());ok('the Dock icon brings the window back');
   {const find=(items,label)=>{for(const item of items||[]){if(item.label===label)return item;const inside=item.submenu&&find(item.submenu.items,label);if(inside)return inside;}return null;},bar=Menu.getApplicationMenu();
    if(bar){await action('close-window');await until('Close Window from the menu',()=>!win.isVisible());const kept=tabs.length;
     find(bar.items,'New Window').click();const extra=await until('a second window with the first one closed',()=>peek().windows().find(l=>l.kind==='window'));assert.equal(win.isVisible(),false,'a command with its own window leaves the closed one closed');extra.win.close();await delay(300);
     find(bar.items,'Close Tab').click();await until('a menu command bringing the window back',()=>win.isVisible());await delay(300);assert.equal(tabs.length,kept,'Close Tab closes nothing that is out of sight');ok('the menu bar works with the window closed');}}
   await action('close-window');await until('Close Window',()=>!win.isVisible());const t=makeTab(S+'shop.example/terms',true);await until('a new tab bringing the window back',()=>win.isVisible());await loaded(t);await action('close',t.id);ok('Close Window hides it, a new tab brings it back');
  }finally{delete process.env.PRISM_TEST_KEEP_RUNNING;}
 }else skipped.push('closing the window keeps Prism running (Mac only)');

 const report={passed:true,checks,skipped,electron:process.versions.electron};
 try{fs.mkdirSync(path.join(__dirname,'../reports'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../reports/essentials-results.json'),JSON.stringify(report,null,2));}catch{}
 console.log(JSON.stringify(report));
 }catch(error){console.log(JSON.stringify({passed:false,checks,error:String(error?.stack||error)}));process.exitCode=1;}
 finally{web.close();try{fs.rmSync(dir,{recursive:true,force:true});}catch{}app.exit(process.exitCode||0);}
};
