const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {createICloudSync,track,merge,apply,seal,unseal}=require('../src/icloud-sync.cjs');

function mac(dir,name,{bookmarks=[],folders=[],tabs=[],clock,passwords=null,key=null}={}){
 const lib={bookmarks,folders},drive=path.join(dir,'drive'),root=path.join(drive,'Prism','Sync');fs.mkdirSync(drive,{recursive:true});
 const sync=createICloudSync({root,stateFile:path.join(dir,name+'-state.json'),read:()=>structuredClone(lib),write:next=>{lib.bookmarks=next.bookmarks;lib.folders=next.folders;},tabs:()=>tabs,
  what:()=>({bookmarks:true,tabs:true,passwords:true}),passwords,key:async()=>key,deviceName:async()=>name,now:clock,watch:()=>({close(){}})});
 return {lib,sync,root};}
const b=(id,url,extra={})=>({id,title:id,url,folder:'',favorite:false,...extra});

test('track keeps times for unchanged items, stamps changes and leaves tombstones',()=>{
 const one=track({},[['a',{x:1}],['b',{x:2}]],100);assert.equal(one.a.t,100);
 const two=track(one,[['a',{x:1}],['c',{x:3}]],200);assert.equal(two.a.t,100);assert.equal(two.c.t,200);assert.deepEqual(two.b,{t:200,deleted:true});
 const three=track(two,[['a',{x:9}]],300);assert.equal(three.a.t,300);assert.equal(three.b.t,200,'old tombstone kept as is');});

test('newest version wins, ties settle the same way both ways',()=>{
 const a={x:{h:'1',t:5,data:1}},b2={x:{h:'2',t:5,data:2}};assert.deepEqual(merge(a,[b2]).x,merge(b2,[a]).x);
 assert.equal(merge({x:{h:'1',t:9,data:1}},[{x:{t:10,deleted:true}}]).x.deleted,true);});

test('apply keeps local order and appends new items without duplicates',()=>{
 const merged={a:{h:'',t:1,o:0,data:b('a','https://a.com/')},c:{h:'',t:1,o:1,data:b('c','https://c.com/')},d:{h:'',t:1,o:2,data:b('d','https://a.com/')}};
 assert.deepEqual(apply([b('a','https://a.com/')],merged,{keyOf:x=>x.id,same:x=>x.url}).map(x=>x.id),['a','c']);});

test('two Macs exchange bookmarks, folders, deletions and tabs through the iCloud folder',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-sync-'));let now=1000;const clock=()=>now;
 const A=mac(dir,'MacBook',{bookmarks:[b('1','https://one.example/',{folder:'Work'})],folders:['Work'],tabs:[{title:'News',url:'https://news.example/'},{title:'x',url:'file:///etc/passwd'}],clock});
 const B=mac(dir,'iMac',{bookmarks:[b('2','https://two.example/',{favorite:true})],clock});
 await A.sync.syncNow();now+=10;await B.sync.syncNow();now+=10;await A.sync.syncNow();
 assert.deepEqual(A.lib.bookmarks.map(x=>x.id).sort(),['1','2']);assert.deepEqual(B.lib.bookmarks.map(x=>x.id).sort(),['1','2']);assert.ok(B.lib.folders.includes('Work'));
 const tabs=B.sync.remoteTabs();assert.equal(tabs.length,1);assert.equal(tabs[0].name,'MacBook');assert.deepEqual(tabs[0].tabs.map(t=>t.url),['https://news.example/']);
 // A renames one, B deletes the other.
 now+=10;A.lib.bookmarks.find(x=>x.id==='2').title='Two renamed';B.lib.bookmarks=B.lib.bookmarks.filter(x=>x.id!=='1');
 await A.sync.syncNow();now+=10;await B.sync.syncNow();now+=10;await A.sync.syncNow();
 assert.deepEqual(A.lib.bookmarks.map(x=>x.title),['Two renamed']);assert.deepEqual(B.lib.bookmarks.map(x=>x.title),['Two renamed']);
 // Each Mac writes only its own file.
 assert.equal(fs.readdirSync(A.root).filter(n=>n.endsWith('.json')).length,2);
 await A.sync.forget();assert.equal(fs.readdirSync(A.root).filter(n=>n.endsWith('.json')).length,1);});

test('the same page saved on both Macs ends up once',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-sync-'));let now=1000;const clock=()=>now;
 const A=mac(dir,'A',{bookmarks:[b('a1','https://same.example/')],clock}),B=mac(dir,'B',{bookmarks:[b('b1','https://same.example/')],clock});
 for(let i=0;i<4;i++){await A.sync.syncNow();now+=5;await B.sync.syncNow();now+=5;}
 assert.equal(A.lib.bookmarks.length,1);assert.deepEqual(A.lib.bookmarks.map(x=>x.id),B.lib.bookmarks.map(x=>x.id));});

test('sealed passwords sync only with a key and never in readable form',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-sync-'));let now=1000;const clock=()=>now,key=crypto.randomBytes(32);
 const vault=rows=>({rows,read:async function(){return structuredClone(this.rows);},write:async function(next){this.rows=next;}});
 const va=vault([{origin:'https://site.example',username:'batu',password:'hunter2-secret'}]),vb=vault([]),vc=vault([]);
 const A=mac(dir,'A',{clock,passwords:va,key}),B=mac(dir,'B',{clock,passwords:vb,key}),C=mac(dir,'C',{clock,passwords:vc,key:null});
 await A.sync.syncNow();now+=5;await B.sync.syncNow();await C.sync.syncNow();
 assert.equal(vb.rows[0].password,'hunter2-secret');assert.equal(vc.rows.length,0,'no key, no passwords');
 for(const name of fs.readdirSync(A.root)){const text=fs.readFileSync(path.join(A.root,name),'utf8');assert.ok(!text.includes('hunter2')&&!text.includes('site.example')&&!text.includes('batu'),name);}
 assert.throws(()=>unseal(crypto.randomBytes(32),seal(key,{a:1})));});

test('a file iCloud has not downloaded yet is requested, not read',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-sync-'));const asked=[];const root=path.join(dir,'drive','Prism','Sync');fs.mkdirSync(root,{recursive:true});
 fs.writeFileSync(path.join(root,'.'+crypto.randomUUID()+'.json.icloud'),'');
 const sync=createICloudSync({root,stateFile:path.join(dir,'s.json'),read:()=>({bookmarks:[],folders:[]}),write:()=>{},download:file=>asked.push(file),watch:()=>({close(){}})});
 const r=await sync.syncNow();assert.equal(r.changed,false);assert.equal(asked.length,1);});
