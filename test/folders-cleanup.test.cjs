const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const folders=require('../src/download-folders.cjs'),tc=require('../src/tab-cleanup.cjs'),{createUserMemory}=require('../src/user-memory.cjs');
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'prism-dl-'));
test('kindOf sorts by extension, then by type',()=>{
 assert.equal(folders.kindOf('IMG_2041.HEIC'),'Images');assert.equal(folders.kindOf('Prism.dmg'),'Apps');assert.equal(folders.kindOf('notes.tar.gz'),'Archives');
 assert.equal(folders.kindOf('fatura.pdf'),'Documents');assert.equal(folders.kindOf('blob','audio/mpeg'),'Music');assert.equal(folders.kindOf('thing.xyz'),'');
 assert.equal(folders.folderName('Images','tr'),'Görseller');assert.equal(folders.folderName('Images','en'),'Images');});
test('ownFolders leaves out hidden folders and type folders in any language',async()=>{const d=tmp();for(const n of ['Faturalar','.secret','Görseller','Images','Okul','Thing.app'])fs.mkdirSync(path.join(d,n));fs.writeFileSync(path.join(d,'a.txt'),'x');
 assert.deepEqual(await folders.ownFolders(d,['Görseller','Images']),['Faturalar','Okul']);});
test('chooseFolder: learned beats AI, AI only picks existing folders, else the type folder',async()=>{const d=tmp();fs.mkdirSync(path.join(d,'Faturalar'));const record={name:'turkcell-fatura-aralik.pdf',site:'turkcell.com.tr',pageTitle:'Faturam'};
 assert.deepEqual(await folders.chooseFolder({record,directory:d,learned:'Okul'}),{folder:'Okul',why:'learned'});
 assert.deepEqual(await folders.chooseFolder({record,directory:d,learned:''}),{folder:'',why:'kept'});
 assert.deepEqual(await folders.chooseFolder({record,directory:d,pick:async()=>'faturalar'}),{folder:'Faturalar',why:'ai'});
 assert.deepEqual(await folders.chooseFolder({record,directory:d,pick:async()=>'Made Up',typeName:k=>folders.folderName(k,'tr')}),{folder:'Belgeler',why:'type'});
 assert.deepEqual(await folders.chooseFolder({record,directory:d,pick:async()=>{throw Error('x');}}),{folder:'Documents',why:'type'});
 assert.deepEqual(await folders.chooseFolder({record:{name:'weird.xyz'},directory:d}),{folder:'',why:'unknown'});});
test('moveInto never overwrites and stays inside the download folder',async()=>{const d=tmp();fs.mkdirSync(path.join(d,'Images'));fs.writeFileSync(path.join(d,'Images','a.png'),'old');fs.writeFileSync(path.join(d,'a.png'),'new');
 const r={state:'completed',path:path.join(d,'a.png'),name:'a.png'};await folders.moveInto(r,d,'Images');
 assert.equal(r.path,path.join(d,'Images','a 2.png'));assert.equal(fs.readFileSync(path.join(d,'Images','a.png'),'utf8'),'old');assert.equal(r.folder,'Images');
 await folders.moveInto(r,d,'');assert.equal(r.path,path.join(d,'a 2.png'));assert.equal(r.folder,'');
 assert.equal(folders.safeFolder('../etc'),'etc');await assert.rejects(folders.moveInto({state:'progressing',path:r.path},d,'X'));});
test('memory remembers folders per site, never for bank sites, and can forget them',async()=>{const m=createUserMemory({file:path.join(tmp(),'m.enc'),settings:{},delay:1e9});await m.load();
 m.filed('www.turkcell.com.tr','Faturalar');m.filed('garantibbva.com.tr','Banka');m.filed('github.com','');
 assert.equal(m.folderFor('turkcell.com.tr'),'Faturalar');assert.equal(m.folderFor('garantibbva.com.tr'),undefined);assert.equal(m.folderFor('github.com'),'');assert.equal(m.folderFor('x.com'),undefined);
 assert.deepEqual(m.list().folders.map(f=>f.site),['turkcell.com.tr','github.com']);assert.match(m.forPrompt('folder').join('\n'),/turkcell\.com\.tr go in the folder "Faturalar"/);
 assert.ok(m.forget('folder:turkcell.com.tr'));assert.equal(m.folderFor('turkcell.com.tr'),undefined);});
test('tab clean-up rules: duplicates, searches, finished pages, a week old; never protected tabs',()=>{const now=Date.now(),h=3600000,day=24*h;
 const tabs=[{id:1,space:'s',url:'https://news.site/a',lastUsed:now},{id:2,space:'s',url:'https://news.site/a?utm_source=x',lastUsed:now-h},
  {id:3,space:'s',url:'https://www.google.com/search?q=prism',lastUsed:now-3*h},{id:4,space:'s',url:'https://shop.com/checkout/success',title:'Thank you',lastUsed:now-2*h},
  {id:5,space:'s',url:'https://blog.com/post',lastUsed:now-8*day},{id:6,space:'s',url:'https://blog.com/old',lastUsed:now-8*day,pinned:true},
  {id:7,space:'s',url:'https://mail.google.com/',lastUsed:now-9*day},{id:8,space:'s',url:'https://x.com/old',lastUsed:now-9*day,audible:true},
  {id:9,space:'s',url:'https://www.google.com/search?q=now',lastUsed:now-10*60000},{id:10,space:'o',url:'https://blog.com/z',lastUsed:now-9*day},{id:11,space:'s',url:'https://form.com',lastUsed:now-9*day,dirty:true}];
 const got=Object.fromEntries(tc.ruleCandidates(tabs,{now,activeId:1,space:'s'}).map(x=>[x.id,x.reason]));
 assert.deepEqual(got,{2:'Open twice',3:'Search results',4:'Finished page',5:'Not opened in a week'});
 const ask=tc.askable(tabs,[{id:5}],{now,activeId:1,space:'s'}).map(t=>t.id);assert.deepEqual(ask,[]);
 assert.ok(tc.shouldOffer({count:25,candidates:6,lastOffered:0}));assert.ok(!tc.shouldOffer({count:25,candidates:6,lastOffered:Date.now()-3600000}));assert.ok(!tc.shouldOffer({count:12,candidates:9}));});
test('afterName runs after the automatic rename settles, and right away when renaming is off',async()=>{const {createAI}=require('../src/ai.cjs');const seen=[];
 const settings={autoRenameDownloads:false,aiProvider:'local'};const ai=createAI({app:{getPath:()=>tmp()},safeStorage:{},settings,emit(){},downloads:()=>[],saveDownloads(){},isPrivate:()=>false,localRunner:async()=>({}),afterName:id=>seen.push(id)});
 ai.enqueue('a');assert.deepEqual(seen,['a']);settings.autoRenameDownloads=true;ai.enqueue('b');await new Promise(r=>setTimeout(r,50));assert.deepEqual(seen,['a','b']);});
test('tabsDone and fileFolder keep only answers that match what was asked',async()=>{const {createAI}=require('../src/ai.cjs');
 const settings={aiProvider:'local'};const ai=createAI({app:{getPath:()=>tmp()},safeStorage:{},settings,emit(){},downloads:()=>[],saveDownloads(){},isPrivate:()=>false,localRunner:async(v,s,args)=>s?{available:true}:args.includes('--tabs-done')?{done:[{id:'1',reason:'"Done"'},{id:'1',reason:'again'},{id:'99',reason:'not asked'}]}:{folder:'invented'}});
 assert.deepEqual(await ai.tabsDone([{id:1,title:'a',url:'https://a.com'}]),[{id:'1',reason:'Done'}]);
 assert.equal(await ai.fileFolder({name:'x.pdf',folders:['Okul']}),'');});
