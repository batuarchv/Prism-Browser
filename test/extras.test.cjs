// 0.71 extras: the rules behind the tab switcher, video frames, daily time, watched pages and your own filter lists.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const P=require('../src/tab-pictures.cjs'),V=require('../src/video-frame.cjs'),L=require('../src/site-limits.cjs'),W=require('../src/page-watch.cjs'),F=require('../src/filter-lists.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8');

test('the switcher lists tabs newest first, the one on screen leading',()=>{
 const tabs=[{id:1,lastUsed:5},{id:2,lastUsed:9},{id:3,lastUsed:1},{id:4,lastUsed:7}],rank={3:8,1:6};
 assert.deepEqual(P.recentOrder(tabs,2,t=>rank[t.id]||0).map(t=>t.id),[2,3,1,4]);assert.equal(P.step(0,-1,4),3);assert.equal(P.step(3,1,4),0);});
test('switcher and preview stay inside the window',()=>{const content={x:0,y:0,width:1000,height:700};
 const s=P.switcherBounds(content,{x:260,y:6,width:734,height:688},9);assert(s.width<=734);assert(s.x>=260);
 for(const y of [0,340,690]){const p=P.previewBounds(content,{right:250,y,height:36},true);assert(p.y>=8&&p.y+p.height<=692);}});
test('a video frame: named after the page and the moment; bars around the picture are left out',()=>{
 assert.equal(V.fileName('A/B: film',3725),'A B film 1.02.05.png');assert.equal(V.clock(65),'1.05');
 assert.deepEqual(V.pictureRect({rect:{x:0,y:0,width:400,height:400},view:{width:800,height:600},width:1600,height:900}),{x:0,y:88,width:400,height:225});
 const black={resize:()=>({toBitmap:()=>Buffer.alloc(64)})},lit={resize:()=>({toBitmap:()=>Buffer.alloc(64,90)})};assert.equal(V.isBlack(black),true);assert.equal(V.isBlack(lit),false);});
test('daily time: told once, ten more minutes, a new day starts over, subdomains count',()=>{
 let used=0,day='a';const told=[],limits={'youtube.com':30},m=L.createSiteLimits({limits:()=>limits,time:()=>used*60000,day:()=>day,notify:x=>told.push(x)});
 used=29;assert.equal(m.check('m.youtube.com'),null);used=30;assert.equal(m.check('m.youtube.com'),'youtube.com');assert.equal(m.check('youtube.com'),null);assert.equal(told.length,1);
 m.more('youtube.com');assert.equal(m.check('youtube.com'),null);used=40;assert.equal(m.check('youtube.com'),'youtube.com');assert.equal(told[1].minutes,40);
 day='b';used=1;assert.equal(m.check('youtube.com'),null);used=31;assert.equal(m.check('youtube.com'),'youtube.com');assert.equal(m.check('notyoutube.com'),null);
 assert.deepEqual(L.normalizeLimits({'YouTube.com':30,'bad host':20,'x.com':2,'a.co':'9'}),{'youtube.com':30});});
test('a watched page speaks up only for real news',()=>{
 assert.equal(W.changeOf({kind:'page'},'Seen 3 times\nHello','Seen 90 times\nHello'),null);assert.equal(W.changeOf({kind:'page'},'Hello','Hello\nDoors are open').to,'Doors are open');
 assert.deepEqual(W.changeOf({kind:'offer'},'€249.00 · In stock','€199.00 · In stock'),{from:'€249.00 · In stock',to:'€199.00 · In stock'});assert.equal(W.changeOf({kind:'part'},'Open',''),null);});
test('watches: hourly, a page that cannot be read is no news, Private and bad records are refused',async()=>{
 let t=1e12,value='A',saved=[];const told=[],m=W.createPageWatches({load:()=>[{url:'file:///etc/passwd',spec:{kind:'page'}},{url:'https://a.test/',space:'private',spec:{kind:'page'}}],save:x=>{saved=x;},read:async()=>value===null?null:{value,title:'T'},notify:(w,c)=>told.push(c),now:()=>t,random:()=>0});
 assert.equal(m.list().length,0);assert.throws(()=>m.add({url:'https://a.test/',space:'private',spec:{kind:'offer'},value:'A'}));
 const w=m.add({url:'https://a.test/',title:'T',space:'personal',spec:{kind:'offer'},value:'A'});value='B';await m.tick();assert.equal(told.length,0,'not due yet');t+=3.7e6;value=null;await m.tick();assert.equal(told.length,0);assert.equal(saved[0].value,'A');
 t+=3.7e6*3;value='B';await m.tick();assert.deepEqual(told,[{from:'A',to:'B'}]);assert.equal(m.list()[0].seen,false);m.seen('https://a.test/');assert.equal(m.list()[0].seen,true);const gone=m.remove(w.id);assert.equal(m.list().length,0);m.restore(gone);assert.equal(m.list().length,1);});
test('filter list addresses: https only, a GitHub page becomes the file',()=>{
 assert.equal(F.listURL('github.com/a/b/blob/main/list.txt'),'https://raw.githubusercontent.com/a/b/main/list.txt');assert.equal(F.listURL('http://a.test/x'),'');assert.equal(F.listURL('https://u:p@a.test/x'),'');assert.equal(F.listURL('abp:subscribe?location=https%3A%2F%2Fa.test%2Fl.txt'),'https://a.test/l.txt');assert.equal(F.hosts('0.0.0.0 ads.example.com # x'),'||ads.example.com^');});
test('filter lists: added, kept across a restart, switched off; pages and empty files are refused; no code gets through',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-lists-'));const files={'https://a.test/l.txt':'! Title: Mine\n||bad.test^\na.test##.x\na.test##+js(set, y, 1)\n','https://a.test/p':'<!doctype html><p>','https://a.test/e':'! nothing\n'};
 const fetch=async url=>({ok:url in files,headers:{get:()=>null},text:async()=>files[url]});const make=()=>F.createFilterLists({dir,fetch});let m=make();
 await assert.rejects(m.add('https://a.test/p'),/web page/);await assert.rejects(m.add('https://a.test/e'),/no filters/);await assert.rejects(m.add('https://a.test/none'),/reached/);assert.equal(m.list().length,0);assert.equal(m.engine(),null);
 assert.deepEqual(await m.add('https://a.test/l.txt'),{name:'Mine',rules:2});await assert.rejects(m.add('https://a.test/l.txt'),/already/);
 m=make();assert.equal(m.list()[0].name,'Mine');const {Request}=require('@ghostery/adblocker');assert.equal(m.engine().match(Request.fromRawDetails({url:'https://bad.test/a.js',sourceUrl:'https://a.test/',type:'script'})).match,true);
 assert.equal(m.engine().getCosmeticsFilters({url:'https://a.test/',hostname:'a.test',domain:'a.test'}).scripts.length,0);await m.toggle('https://a.test/l.txt',false);assert.equal(m.engine(),null);await m.remove('https://a.test/l.txt');assert.deepEqual(fs.readdirSync(dir),['lists.json']);fs.rmSync(dir,{recursive:true});});
test('Shield asks your lists too, and their exceptions win over the built-in ones',()=>{
 const {Blocker}=require('../src/blocker.cjs'),base=F.parse(['||tracker.test^\n']),b=new Blocker({engine:base});const ask=url=>b.decide({url,resourceType:'script',referrer:'https://a.test/',webContentsId:1});
 assert.equal(ask('https://tracker.test/x.js').cancel,true);assert.deepEqual(ask('https://mine.test/x.js'),{});b.setExtra(F.parse(['||mine.test^\n@@||tracker.test/x.js\na.test##.x']));assert.equal(ask('https://mine.test/x.js').cancel,true);assert.deepEqual(ask('https://tracker.test/x.js'),{});assert.match(b.frame({url:'https://a.test/'}).styles,/\.x/);clearTimeout(b.timer);});
test('a picture reaches the clipboard with the old and the new clipboard',async()=>{const {copyImage}=require('../src/copy-image.cjs');let got=null;assert.equal(await copyImage({isEmpty:()=>false},{writeImage:i=>{got=i;}}),true);assert(got);assert.equal(await copyImage({isEmpty:()=>true},{}),false);});
test('every string has its five translations and the same placeholders',()=>{const {add}=require('../src/extras-locales.js');for(const [key,row] of Object.entries(add)){assert.equal(row.length,5,key);for(const p of key.match(/\{\w+\}/g)||[])for(const text of row)assert(text.includes(p),key+' → '+text);}});
test('the watched-page preload carries the current reader',()=>{const made=read('watch-preload.cjs');assert(made.includes(read('watch-read.js')));assert(made.endsWith(read('watch-preload-source.cjs')));});
test('the page menu: a video’s frame, and one row to watch the page or what is selected',()=>{const {pageMenu}=require('../src/page-menu.cjs');const wc={isDestroyed:()=>false,navigationHistory:{canGoBack:()=>false,canGoForward:()=>false}},frame={page:false,copy(){},save(){},board:()=>{}},board={boards:[{id:'b1',name:'Chairs',last:true}],save(){},link(){},note(){}},watch={on:false,toggle(){}};
 const menu=(params,more={})=>pageMenu({wc,params:{editFlags:{},...params},searchEngine:'google',board,watch,videoFrame:frame,openTab(){},...more}),labels=items=>items.map(i=>i.label).filter(Boolean);
 const video=menu({mediaType:'video',srcURL:'https://a.test/v.mp4'});assert(labels(video).includes('Copy Video Frame'));assert(labels(video).includes('Save Video Frame'));assert.equal(video.find(i=>i.label==='Save Frame to Board').submenu[0].label,'Chairs');
 assert(!labels(menu({})).includes('Copy Video Frame'));assert(labels(menu({},{videoFrame:{...frame,page:true}})).includes('Copy Video Frame'),'YouTube covers its video');assert(!labels(menu({mediaType:'video'},{videoFrame:{...frame,board:null}})).includes('Save Frame to Board'),'not from Private');
 assert(labels(menu({})).includes('Tell Me When This Page Changes'));assert(labels(menu({selectionText:'€249'})).includes('Tell Me When This Changes'));assert(!labels(menu({},{watch:null})).some(l=>/Tell Me/.test(l)));});
