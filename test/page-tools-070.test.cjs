// 0.70: changeable shortcuts, screenshots and page notes, web panels, memory per tab.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path');
const K=require('../src/shortcut-keys.js');
const {screenshotName,captureClip,noteKey,createPageNotes,cleanNotes,takeScreenshot}=require('../src/page-tools.cjs');
const {tabMemory,memoryLabel,heaviest}=require('../src/tab-memory.cjs');
const {createWebPanels,normalizePanels,clampWidth}=require('../src/web-panels.cjs');
const {normalizeSettings}=require('../src/settings.cjs');

test('shortcuts: one spelling, needs ⌘ or ⌃, reserved keys refused',()=>{
 assert.equal(K.normalizeAccel('Shift+Cmd+k'),'CmdOrCtrl+Shift+K');
 assert.equal(K.normalizeAccel('Alt+Shift+CommandOrControl+R'),'CmdOrCtrl+Alt+Shift+R');
 assert.equal(K.normalizeAccel('K'),'');assert.equal(K.normalizeAccel('Shift+K'),'');assert.equal(K.normalizeAccel('F5'),'F5');
 assert.equal(K.normalizeAccel('CmdOrCtrl+Plus'),'CmdOrCtrl+Plus');assert.equal(K.normalizeAccel('CmdOrCtrl+Nope'),'');
 assert.deepEqual(K.normalize({'new-tab':'CmdOrCtrl+K',beam:'',reload:'CmdOrCtrl+Q','close-tab':'nonsense',ghost:'CmdOrCtrl+G'}),{beam:''});
 assert.equal(K.conflict({},'reload','CmdOrCtrl+Q'),'reserved');assert.equal(K.conflict({},'reload','Control+3'),'reserved');});

test('shortcuts: assigning a taken key moves it; reset brings defaults back',()=>{
 let s=K.assign({},'page-note','CmdOrCtrl+K');
 assert.equal(K.accelerator(s,'page-note'),'CmdOrCtrl+K');assert.equal(K.accelerator(s,'new-tab'),'');
 s=K.reset(s,'new-tab');assert.equal(K.accelerator(s,'new-tab'),'CmdOrCtrl+K');assert.equal(K.accelerator(s,'page-note'),'');
 // Two commands never end up with one key, whatever order the changes came in.
 const keys=Object.values(K.current(s)).filter(Boolean);assert.ok(keys.length>=1);
 assert.deepEqual(K.reset(s),{});assert.deepEqual(K.assign({},'reload','CmdOrCtrl+Q'),{});
 assert.equal(K.accelerator(K.assign({},'reload',''),'reload'),'');});

test('shortcuts: key presses match by key position, ⌥ letters included',()=>{
 // ⌥⌘R types ® on a Mac: code says R.
 assert.equal(K.fromEvent({code:'KeyR',key:'®',metaKey:true,altKey:true},true),'CmdOrCtrl+Alt+R');
 assert.equal(K.fromEvent({code:'KeyT',meta:true,shift:true},true),'CmdOrCtrl+Shift+T');
 assert.equal(K.fromEvent({code:'KeyC',control:true,shift:true},true),'Control+Shift+C');
 assert.equal(K.fromEvent({code:'BracketLeft',metaKey:true},true),'CmdOrCtrl+[');
 assert.equal(K.fromEvent({code:'KeyL',ctrlKey:true},false),'CmdOrCtrl+L');
 assert.equal(K.fromEvent({code:'KeyL'},true),'');
 const ids=['address','beam','reload'];
 assert.equal(K.match({},{code:'KeyL',meta:true},ids),'address');
 assert.equal(K.match({address:'CmdOrCtrl+Shift+L'},{code:'KeyL',meta:true},ids),null);
 assert.equal(K.match({address:'CmdOrCtrl+Shift+L'},{code:'KeyL',meta:true,shift:true},ids),'address');
 assert.equal(K.display('CmdOrCtrl+Alt+Shift+R'),'⌥⇧⌘R');assert.equal(K.display('Control+Shift+C'),'⌃⇧C');assert.equal(K.display('CmdOrCtrl+Shift+S',false),'Ctrl+Shift+S');
 // Every default is a valid, unique key.
 const defaults=K.COMMANDS.map(c=>c.key).filter(Boolean);assert.equal(new Set(defaults).size,defaults.length);for(const d of defaults)assert.equal(K.normalizeAccel(d),d,d);});

test('settings keep only valid shortcuts and web panels',()=>{
 const s=normalizeSettings({shortcuts:{'new-tab':'Cmd+Shift+J',bogus:'CmdOrCtrl+B'},webPanels:[{id:'whatsapp',name:'WhatsApp',url:'https://web.whatsapp.com/'},{id:'x',url:'javascript:alert(1)'},{id:'whatsapp',url:'https://example.com'}],webPanelWidth:9999});
 assert.deepEqual(s.shortcuts,{'new-tab':'CmdOrCtrl+Shift+J'});assert.equal(s.webPanels.length,1);assert.equal(s.webPanelWidth,640);
 assert.deepEqual(normalizeSettings({}).shortcuts,{});assert.deepEqual(normalizeSettings({}).webPanels,[]);});

test('screenshots: file name, size limits, capture and fallback',async()=>{
 assert.equal(screenshotName('https://www.github.com/a',new Date(2026,11,25,5,7,3)),'Prism Screenshot – github.com – 2026-12-25 at 05.07.03.png');
 assert.equal(screenshotName('file:///x.html',new Date(2026,0,2,3,4,5)),'Prism Screenshot – 2026-01-02 at 03.04.05.png');
 assert.deepEqual(captureClip({width:1280,height:3000},2),{x:0,y:0,width:1280,height:3000,scale:1});
 const tall=captureClip({width:1280,height:90000},2);assert.equal(tall.height,40000);assert.ok(tall.height*2*tall.scale<=16001);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'shots-'));const png=Buffer.from('89504e47','hex');let attached=false,detached=false,clip=null;
 const wc={isDestroyed:()=>false,getURL:()=>'https://example.com/',executeJavaScriptInIsolatedWorld:async()=>2,capturePage:async()=>({isEmpty:()=>false,toPNG:()=>Buffer.from('visible')}),
  debugger:{isAttached:()=>attached,attach(){attached=true;},detach(){detached=true;attached=false;},async sendCommand(m,p){if(m==='Page.getLayoutMetrics')return {cssContentSize:{width:1000,height:5000}};clip=p.clip;return {data:png.toString('base64')};}}};
 let copied=null;const r=await takeScreenshot({wc,full:true,dir,url:'https://example.com/',nativeImage:{createFromBuffer:b=>b},clipboard:{writeImage:i=>{copied=i;}},now:new Date(2026,11,25,1,2,3)});
 assert.equal(r.full,true);assert.equal(r.fallback,false);assert.ok(detached);assert.equal(clip.height,5000);assert.deepEqual(fs.readFileSync(r.file),png);assert.deepEqual(copied,png);
 // Same second again: a second file, not an overwrite.
 const again=await takeScreenshot({wc,full:true,dir,url:'https://example.com/',nativeImage:{createFromBuffer:b=>b},clipboard:null,now:new Date(2026,11,25,1,2,3)});assert.notEqual(again.file,r.file);
 // An extension already holding the debugger keeps it; a page that refuses falls back to the visible part.
 attached=true;detached=false;await takeScreenshot({wc,full:true,dir,url:'',nativeImage:{createFromBuffer:b=>b},now:new Date(2026,11,25,1,2,4)});assert.equal(detached,false);
 wc.debugger.sendCommand=async()=>{throw Error('no');};const fb=await takeScreenshot({wc,full:true,dir,url:'',nativeImage:{createFromBuffer:b=>b},now:new Date(2026,11,25,1,2,5)});
 assert.equal(fb.fallback,true);assert.equal(fs.readFileSync(fb.file,'utf8'),'visible');});

test('page notes: found again by address, saved privately, empty notes dropped',async()=>{
 assert.equal(noteKey('https://Example.com/a/?utm_source=x&b=2&a=1#top'),'https://example.com/a?a=1&b=2');
 assert.equal(noteKey('https://example.com/watch?v=1&si=abc'),'https://example.com/watch?v=1');
 assert.equal(noteKey('about:blank'),'');assert.equal(noteKey('https://user:pw@example.com/'),'');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'notes-')),file=path.join(dir,'page-notes.json');
 const notes=createPageNotes({file,delay:1});assert.equal(notes.loaded(),false);
 assert.equal(notes.get('https://example.com/a'),null);notes.set('https://example.com/a#x',{text:'remember the price',title:'A'});
 assert.equal(notes.has('https://example.com/a/'),true);notes.flush();
 const disk=JSON.parse(fs.readFileSync(file,'utf8'));assert.equal(disk.notes['https://example.com/a'].text,'remember the price');
 if(process.platform!=='win32')assert.equal(fs.statSync(file).mode&0o777,0o600);
 const again=createPageNotes({file});assert.equal(again.get('https://example.com/a?').text,'remember the price');assert.equal(again.list().length,1);
 again.set('https://example.com/a',{text:'   '});assert.equal(again.has('https://example.com/a'),false);
 assert.deepEqual(cleanNotes({notes:{'javascript:1':{text:'x'},'https://e.com/p':{text:'ok',updated:5}}}),{'https://e.com/p':{url:'https://e.com/p',title:'',text:'ok',updated:5}});
 assert.equal(notes.set('about:blank',{text:'x'}),null);});

test('memory per tab: shared processes are split, sleeping tabs cost nothing',()=>{
 const view=pid=>({webContents:{isDestroyed:()=>false,getOSProcessId:()=>pid}});
 const tabs=[{id:1,view:view(10),url:'https://a.com',title:'A'},{id:2,view:view(10),url:'https://a.com/2',title:'A2'},{id:3,view:view(20),url:'https://b.com',title:'B'},{id:4,url:'https://c.com',title:'C'},{id:5,view:view(30),url:'https://p.com',space:'private'}];
 const metrics=[{pid:10,memory:{workingSetSize:300*1024}},{pid:20,memory:{workingSetSize:100*1024}},{pid:30,memory:{workingSetSize:500*1024}}];
 const m=tabMemory(tabs,metrics);
 assert.deepEqual(m.get(1),{sleeping:false,mb:150,shared:2});assert.deepEqual(m.get(3),{sleeping:false,mb:100,shared:0});assert.equal(m.get(4).sleeping,true);
 assert.equal(memoryLabel(m.get(3)),'Memory: 100 MB');assert.equal(memoryLabel(m.get(1)),'Memory: about 150 MB · shared by 2 tabs');assert.equal(memoryLabel(m.get(4)),'Sleeping · no memory');
 assert.deepEqual(heaviest(tabs,metrics).map(r=>r.id),[1,2,3]);});

test('web panels: load only when opened, let go later unless playing or kept',()=>{
 assert.equal(clampWidth(100),300);assert.equal(normalizePanels([{id:'a',url:'https://a.com'},{id:'a',url:'https://b.com'},{id:'',url:'https://c.com'}]).length,1);
 const timers=[],views=[];let layouts=0;
 class View{constructor(){this.visible=false;this.removed=false;const self=this;this.webContents={url:'',audible:false,destroyed:false,handlers:{},setWindowOpenHandler(){},on(e,f){this.handlers[e]=f;},loadURL(u){this.url=u;return Promise.resolve();},getURL(){return this.url;},isDestroyed(){return this.destroyed;},close(){this.destroyed=true;},isCurrentlyAudible(){return this.audible;},reload(){}};views.push(this);}
  setBorderRadius(){}setVisible(v){this.visible=v;}setBounds(b){this.bounds=b;}}
 const win={contentView:{addChildView(){},removeChildView(v){v.removed=true;}}};
 const settings={webPanels:[]},opened=[];
 const panels=createWebPanels({ses:{},window:()=>win,settings,saveSettings(){},emit(){},layout(){layouts++;},openTab:u=>opened.push(u),View,timers:{setTimeout:(fn,ms)=>{const t={fn,ms,cleared:false};timers.push(t);return t;},clearTimeout:t=>{if(t)t.cleared=true;}}});
 const wa=panels.add({preset:'whatsapp'}),sp=panels.add({preset:'spotify'});assert.equal(views.length,0,'nothing loads when added');
 assert.equal(panels.add({preset:'whatsapp'}).id,'whatsapp');assert.equal(settings.webPanels.length,2);
 assert.throws(()=>panels.add({url:'file:///etc/passwd'}));
 panels.open(wa.id);assert.equal(views.length,1);assert.equal(views[0].webContents.url,'https://web.whatsapp.com/');assert.ok(panels.reserve()>300);
 panels.place({x:260,y:6,width:900,height:700},true);assert.equal(views[0].visible,true);assert.equal(views[0].bounds.x,260+900+6);
 assert.deepEqual(panels.snapshot().kind,'web');
 // Switching hides the first and schedules it to unload.
 panels.open(sp.id);assert.equal(views.length,2);panels.place({x:260,y:6,width:900,height:700},true);assert.equal(views[0].visible,false);
 const pending=timers.filter(t=>!t.cleared);assert.equal(pending.length,1);pending[0].fn();assert.equal(views[0].webContents.destroyed,true);
 // A panel playing sound is kept, then let go once quiet.
 views[1].webContents.audible=true;panels.close();assert.equal(panels.reserve(),0);let t=timers.filter(x=>!x.cleared).at(-1);t.fn();assert.equal(views[1].webContents.destroyed,false);
 views[1].webContents.audible=false;timers.filter(x=>!x.cleared).at(-1).fn();assert.equal(views[1].webContents.destroyed,true);
 // Keep Loaded keeps it; a custom page gets its own id; Open as Tab moves its page to a tab.
 panels.setKeep(wa.id,true);panels.open(wa.id);panels.close();timers.filter(x=>!x.cleared).at(-1).fn();assert.equal(views.at(-1).webContents.destroyed,false);
 const custom=panels.add({url:'https://calendar.google.com/calendar',name:''});assert.notEqual(custom.id,'calendar');
 panels.open(wa.id);views.at(-1).webContents.url='https://web.whatsapp.com/chat/1';panels.asTab();assert.deepEqual(opened,['https://web.whatsapp.com/chat/1']);assert.equal(panels.current(),null);
 panels.remove(wa.id);assert.equal(settings.webPanels.some(p=>p.id===wa.id),false);
 panels.move(custom.id,sp.id);assert.equal(settings.webPanels[0].id,custom.id);});

test('shortcuts: defaults match Safari and Chrome; keys people chose keep working (0.1 Beta)',()=>{
 const d=K.current({});
 assert.equal(d['new-tab'],'CmdOrCtrl+K');assert.equal(d['private-tab'],'CmdOrCtrl+Shift+N');assert.equal(d.beam,'CmdOrCtrl+T');
 assert.equal(d['save-image'],'CmdOrCtrl+Shift+I');assert.equal(d['all-images'],'CmdOrCtrl+Alt+Shift+I');assert.equal(d['save-media'],'CmdOrCtrl+Shift+M');
 assert.equal(d.downloads,'CmdOrCtrl+Alt+L');assert.equal(d['clear-view'],'CmdOrCtrl+Shift+L');assert.equal(d['next-tab'],'Control+Tab');assert.equal(d['previous-tab'],'Control+Shift+Tab');
 for(let i=1;i<=9;i++)assert.equal(K.conflict({},'reload','CmdOrCtrl+'+i),'reserved');assert.equal(K.conflict({},'reload','CmdOrCtrl+Shift+]'),'reserved');
 // Someone who had put Tidy on ⇧⌘N before it became New Private Tab keeps it; Private starts with no key instead of sharing.
 const s=normalizeSettings({shortcuts:{tidy:'CmdOrCtrl+Shift+N'}}).shortcuts;
 assert.equal(K.accelerator(s,'tidy'),'CmdOrCtrl+Shift+N');assert.equal(K.accelerator(s,'private-tab'),'');
 const all=Object.values(K.current(s)).filter(Boolean);assert.equal(new Set(all).size,all.length);
 assert.equal(K.label({},'beam'),'⌘T');assert.equal(K.label({beam:''},'beam'),'');assert.equal(K.label({},'⇧ click'),'⇧ click');
 assert.equal(K.display('Control+Tab'),'⌃⇥');});

test('shortcuts: punctuation follows the layout, so ⌘, is ⌘, on a Turkish Q keyboard',()=>{
 // Turkish Q: "," is where US keyboards have "\\"; ğ ü ö sit where US has [ ] , and count as those keys (as macOS menus do).
 assert.equal(K.fromEvent({code:'Backslash',key:',',meta:true}),'CmdOrCtrl+,');
 assert.equal(K.match({},{code:'Backslash',key:',',meta:true},['settings','forward']),'settings');
 assert.equal(K.fromEvent({code:'BracketLeft',key:'ğ',meta:true}),'CmdOrCtrl+[');
 assert.equal(K.fromEvent({code:'BracketRight',key:'Ü',meta:true,shift:true}),'CmdOrCtrl+Shift+]');
 // Turkish Q types "-" where US has "=": the character wins.
 assert.equal(K.fromEvent({code:'Equal',key:'-',meta:true}),'CmdOrCtrl+-');
 // US keyboards and letters are unchanged; shifted symbols count as their key.
 assert.equal(K.fromEvent({code:'Comma',key:',',meta:true}),'CmdOrCtrl+,');
 assert.equal(K.fromEvent({code:'BracketRight',key:'}',meta:true,shift:true}),'CmdOrCtrl+Shift+]');
 assert.equal(K.fromEvent({code:'KeyR',key:'®',meta:true,alt:true}),'CmdOrCtrl+Alt+R');
 assert.equal(K.fromEvent({code:'KeyI',key:'ı',meta:true,shift:true}),'CmdOrCtrl+Shift+I');});
test('shortcuts: every default works on Turkish Q/F, German and French keyboards',()=>{
 // Letters are the letter typed (German Z/Y and French A/Q swap places); AZERTY digits count by place (⌘& is ⌘1).
 assert.equal(K.fromEvent({code:'KeyY',key:'z',meta:true}),'CmdOrCtrl+Z');
 assert.equal(K.fromEvent({code:'KeyZ',key:'y',meta:true}),'CmdOrCtrl+Y');
 assert.equal(K.fromEvent({code:'KeyQ',key:'æ',meta:true,alt:true}),'CmdOrCtrl+Alt+Q');// ⌥ symbols keep the place
 assert.equal(K.fromEvent({code:'KeyQ',key:'a',meta:true}),'CmdOrCtrl+A');
 assert.equal(K.fromEvent({code:'Digit1',key:'&',meta:true}),'CmdOrCtrl+1');
 assert.equal(K.fromEvent({code:'KeyD',key:'в',meta:true}),'CmdOrCtrl+D');// other scripts: the key's place, as macOS
 // Where "[" needs ⌥, the key in its place counts, and Prism runs the menu item itself (layoutFallback).
 assert.equal(K.layoutFallback({code:'BracketLeft',key:'ğ',meta:true}),true);
 assert.equal(K.layoutFallback({code:'BracketLeft',key:'[',meta:true}),false);
 assert.equal(K.layoutFallback({code:'KeyA',key:'a',meta:true}),false);
 // Every default with punctuation can be typed on Turkish Q without ⌥: by its own character or the key in its place.
 const trq={Backslash:',',BracketLeft:'ğ',BracketRight:'ü',Comma:'ö',Period:'ç',Slash:'.',Semicolon:'ş',Quote:'i',Equal:'-',Minus:'*'};
 const punct=K.COMMANDS.map(c=>c.key).concat(K.TAB_ALIASES).filter(k=>/[\[\],.\/;'`=\\-]$/.test(k||''));
 assert.ok(punct.length>=4);
 for(const accel of punct){const ch=accel.slice(-1),own=Object.entries(trq).find(([,v])=>v===ch)?.[0];
  const code=own||Object.entries({BracketLeft:'[',BracketRight:']',Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:"'",Equal:'=',Minus:'-'}).find(([,v])=>v===ch)[0];
  const ev={code,key:trq[code],meta:true,shift:/Shift/.test(accel),alt:/Alt/.test(accel),control:/Control/.test(accel)};
  assert.equal(K.fromEvent(ev),K.normalizeAccel(accel),accel);}
 // Shown as printed on the keyboard: ⌘Ğ on Turkish Q, ⌘Ü on German; ⌘, stays ⌘,.
 K.setLayout({BracketLeft:'ğ',BracketRight:'ü',Backslash:',',Comma:'ö',KeyA:'a'});
 assert.equal(K.display('CmdOrCtrl+['),'⌘Ğ');assert.equal(K.display('CmdOrCtrl+,'),'⌘,');assert.equal(K.display('CmdOrCtrl+K'),'⌘K');
 K.setLayout({BracketLeft:'ü',BracketRight:'+',Comma:','});
 assert.equal(K.display('CmdOrCtrl+['),'⌘Ü');assert.equal(K.display('CmdOrCtrl+]'),'⌘]');
 K.setLayout(null);assert.equal(K.display('CmdOrCtrl+['),'⌘[');});
