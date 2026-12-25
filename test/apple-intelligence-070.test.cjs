// 0.70: smarter Apple Intelligence (kept-running helper, file-aware download names, Summarize on this Mac, tabs by
// topic) and Translate this page (Apple's on-device translation).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{EventEmitter}=require('node:events');
const {createHelper,modeOf}=require('../src/ai-helper.cjs');
function fakeServe({ready=true,answer=(m)=>({echo:m.input})}={}){const sent=[];let proc;
 const spawnFn=(file,args)=>{assert.deepEqual(args,['--serve']);proc=new EventEmitter();proc.stdout=new EventEmitter();proc.stdout.setEncoding=()=>{};
  proc.stdin={on(){},end(){proc.emit('exit');},write(line){const m=JSON.parse(line);sent.push(m);setImmediate(()=>proc.stdout.emit('data',JSON.stringify({id:m.id,result:answer(m)})+'\n'));}};proc.kill=()=>{};
  if(ready)setImmediate(()=>proc.stdout.emit('data','{"ready":true,"available":true}\n'));return proc;};
 return {spawnFn,sent};}
test('helper keeps one prism-ai --serve and matches answers by id',async()=>{const f=fakeServe({answer:m=>({mode:m.mode,n:m.input.n})});let spawned=0;
 const h=createHelper({file:'/x/prism-ai',spawnFn:(...a)=>{spawned++;return f.spawnFn(...a);},execFn:()=>{throw Error('no one-shot');}});
 const [a,b]=await Promise.all([h.request(['--beam'],{n:1}),h.request(['--translate'],{n:2})]);
 assert.deepEqual(a,{mode:'beam',n:1});assert.deepEqual(b,{mode:'translate',n:2});assert.equal(spawned,1);assert.equal(h.running,true);h.stop();assert.equal(h.running,false);});
test('an older helper without --serve is run once per request',async()=>{const f=fakeServe({ready:false});let args;
 const h=createHelper({file:'/x/prism-ai',readyMs:20,spawnFn:f.spawnFn,execFn:(file,a,opts,done)=>{args=a;setImmediate(()=>done(null,'{"name":"Old way"}'));return {stdin:{on(){},end(){}}};}});
 assert.deepEqual(await h.request(['--name'],{}),{name:'Old way'});assert.deepEqual(args,['--name']);assert.equal(h.serving,false);});
test('mode names follow the one-shot flags',()=>{assert.equal(modeOf(['--group-name']),'groupName');assert.equal(modeOf([]),'legacyName');assert.equal(modeOf(['--detect']),'detect');});

test('automatic renaming leaves clear names alone',()=>{const {looksGeneric:g}=require('../src/download-names.cjs');
 for(const n of ['IMG_2041.jpg','download (3).pdf','3f2a9c1e-4b7d-4e2a-9f3c-1a2b3c4d5e6f.pdf','document.pdf','fatura_20261201.pdf','export (1).csv','WhatsApp Image 2026-12-01 at 10.22.11.jpeg'])assert.equal(g(n),true,n);
 for(const n of ['Electron 45 Release Notes.pdf','Batuhan CV 2026.pdf','node-v24.1.0-darwin-arm64.tar.gz','Prism Design Brief.docx','cafe menu.pdf'])assert.equal(g(n),false,n);});

const {createAI}=require('../src/ai.cjs');
function makeAI({provider='local',records=[],runner,settings={}}){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-ai70-'));
 return {dir,ai:createAI({app:{getPath:()=>dir,isPackaged:false},safeStorage:{},settings:{aiProvider:provider,autoRenameDownloads:true,language:'tr',...settings},emit:()=>{},downloads:()=>records,saveDownloads:()=>{},isPrivate:()=>false,localRunner:runner})};}
test('Apple Intelligence names a download from its file, on this Mac',async()=>{let sent,args;const {dir,ai}=makeAI({records:[],runner:async(v,s,a)=>{sent=v;args=a;return {name:'Elektrik Faturası Enerjisa 2026-12',about:'an invoice'};}});
 const file=path.join(dir,'fatura_20261201.pdf');fs.writeFileSync(file,'%PDF');const record={id:'d',name:'fatura_20261201.pdf',path:file,state:'completed',pageTitle:'Faturalarım',mime:'application/pdf',url:'https://cdn.example.com/f?id=42',site:'online.enerjisa.com.tr',total:182000,finishedAt:Date.UTC(2026,11,24)};
 const {ai:ai2}=makeAI({records:[record],runner:async(v,s,a)=>{sent=v;args=a;return {name:'Elektrik Faturası Enerjisa 2026-12'};}});
 const proposal=await ai2.suggest('d');assert.deepEqual(args,['--name']);assert.equal(sent.path,file);assert.equal(sent.site,'online.enerjisa.com.tr');assert.equal(sent.date,'2026-12-24');assert.equal(sent.size,'182 KB');assert.equal(sent.language,'Turkish');assert.equal(proposal.name,'Elektrik Faturası Enerjisa 2026-12.pdf');
 fs.rmSync(dir,{recursive:true,force:true});});
test('Summarize and tab topics run on this Mac with Apple Intelligence',async()=>{const calls=[];const {dir,ai}=makeAI({runner:async(v,s,a)=>{calls.push(a[0]);if(a[0]==='--summary')return {gist:'Bir özet.',points:['Bir','İki']};if(a[0]==='--topics')return {groups:[{name:'Gezi',ids:['1','3','99']},{name:'Kod',ids:['2']}]};return {};}});
 const sum=await ai.summarize({text:'x'.repeat(8000),title:'T'});assert.equal(sum.gist,'Bir özet.');assert.equal(sum.partial,true);
 const topics=await ai.tabTopics([{id:1,title:'Roma uçuşları',url:'https://a.com'},{id:2,title:'PR',url:'https://github.com'},{id:3,title:'Otel',url:'https://b.com'},{id:4,title:'?',url:'https://c.com'}]);
 assert.deepEqual(topics,[{name:'Gezi',ids:['1','3']},{name:'Kod',ids:['2']},{name:'Other',ids:['4']}]);assert.deepEqual(calls,['--summary','--topics']);fs.rmSync(dir,{recursive:true,force:true});});
test('translation works in Private and without Apple Intelligence',async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-tr-'));let args;
 const ai=createAI({app:{getPath:()=>dir},safeStorage:{},settings:{aiProvider:'openai'},emit:()=>{},downloads:()=>[],saveDownloads:()=>{},isPrivate:()=>true,localRunner:async(v,s,a)=>{args=a;return {texts:v.texts.map(t=>t.toUpperCase()),source:'en'};}});
 assert.deepEqual(await ai.translate({texts:['hello','world'],target:'tr'}),{texts:['HELLO','WORLD'],source:'en'});assert.deepEqual(args,['--translate']);
 await assert.rejects(ai.summarize({text:'x'}),/Private/);fs.rmSync(dir,{recursive:true,force:true});});

test('topics become named tab groups in place, loose tabs after, pinned tabs untouched',()=>{const {applyTopics}=require('../src/tab-topics.cjs');
 const tabs=[{id:0,pinned:true,space:'personal'},{id:1,space:'personal'},{id:2,space:'personal'},{id:3,space:'personal'},{id:4,space:'personal'},{id:5,space:'work'}];
 const out=applyTopics(tabs,'personal',[{name:'Trip',ids:['3','1']},{name:'Solo',ids:['2']},{name:'Other',ids:['4']}],{makeId:n=>'g'+n});
 assert.deepEqual(out.map(t=>t.id),[0,3,1,2,4,5]);assert.equal(out[1].groupName,'Trip');assert.equal(out[2].group,'g0');assert.equal(out[3].group,'');assert.equal(out[0].group,undefined);});

test('settings keep translation lists clean',()=>{const {normalizeSettings}=require('../src/settings.cjs');const s=normalizeSettings({translateAlways:['en','zh-Hant','<x>'],translateNever:['Example.COM','nodot'],translateTo:'xx'});
 assert.deepEqual(s.translateAlways,['en','zh-Hant']);assert.deepEqual(s.translateNever,['example.com']);assert.equal(s.translateTo,'auto');assert.equal(s.translateOffer,true);});

// The page side is driven through a stand-in for the isolated world: it answers the controller's scripts.
function fakeTab(texts){const applied=[];let queue=texts.map((text,i)=>({id:i,text})),restored=false,setup=false;
 const wc={isDestroyed:()=>false,getURL:()=>'https://news.example.com/a',executeJavaScriptInIsolatedWorld:async(world,[{code}])=>{assert.equal(world,1997);
  if(code.includes('innerText'))return {lang:'en',text:'This is an English article about browsers and the web.'};
  if(code.includes('__prismT={'))return setup=true;if(code.endsWith('.scan()'))return queue.length;
  if(code.includes('.next('))return queue.splice(0,2);if(code.includes('.apply(')){applied.push(...JSON.parse(code.slice(code.indexOf('.apply(')+7,-1)));return;}
  if(code.includes('.restore()'))return restored=true;if(code.includes('dirty()'))return 0;}};
 return {t:{id:1,url:wc.getURL(),navigationVersion:1,view:{webContents:wc}},applied,get restored(){return restored;},get setup(){return setup;}};}
test('one click translates the page in place and another brings the original back',async()=>{const {createPageTranslator}=require('../src/page-translate.cjs');
 const settings={language:'tr',translateTo:'auto',translateAlways:[],translateNever:[]};const page=fakeTab(['Hello','World','Read more']);let intervals=0;
 const tr=createPageTranslator({ai:{detectLanguage:async v=>({source:'en',status:'installed'}),translate:async v=>({texts:v.texts.map(x=>'TR:'+x),source:'en'})},settings,saveSettings:()=>{},emit:()=>{},activeTab:()=>page.t,timers:{setInterval:()=>++intervals,clearInterval:()=>{}}});
 await tr.check(page.t);assert.equal(page.t.translation.state,'offer');assert.equal(page.t.translation.targetName,'Türkçe');assert.equal(page.t.translation.sourceName,'English');
 await tr.toggle(page.t);assert.equal(page.t.translation.state,'on');assert.equal(page.setup,true);assert.deepEqual(page.applied,[[0,'TR:Hello'],[1,'TR:World'],[2,'TR:Read more']]);assert.equal(intervals,1);
 await tr.toggle(page.t);assert.equal(page.t.translation.state,'offer');assert.equal(page.restored,true);});
test('always-translate languages translate on load; never-translate sites only offer',async()=>{const {createPageTranslator}=require('../src/page-translate.cjs');
 const settings={language:'tr',translateAlways:['en'],translateNever:[]};const page=fakeTab(['Hello']);let saved=0;
 const tr=createPageTranslator({ai:{detectLanguage:async()=>({source:'en-US',status:'installed'}),translate:async v=>({texts:v.texts.map(x=>'TR:'+x)})},settings,saveSettings:()=>saved++,emit:()=>{},activeTab:()=>page.t,timers:{setInterval:()=>1,clearInterval:()=>{}}});
 await tr.check(page.t);await new Promise(r=>setTimeout(r,10));assert.equal(page.t.translation.state,'on');
 tr.setNever(page.t,true);assert.deepEqual(settings.translateNever,['news.example.com']);assert.equal(saved,1);
 const again=fakeTab(['Hi']);await tr.check(again.t);assert.equal(again.t.translation.never,true);assert.equal(again.t.translation.state,'offer');assert.deepEqual(again.applied,[]);});
test('languages that are not downloaded point to System Settings instead of translating',async()=>{const {createPageTranslator}=require('../src/page-translate.cjs');
 const page=fakeTab(['Hello']);const opened=[];const tr=createPageTranslator({ai:{detectLanguage:async()=>({source:'de',status:'supported'}),translate:async()=>{throw Error('should not run');}},settings:{language:'tr'},saveSettings:()=>{},emit:()=>{},activeTab:()=>page.t,openSettings:w=>opened.push(w)});
 await tr.check(page.t);const r=await tr.start(page.t);assert.equal(r.code,'download');const items=tr.menu(page.t,s=>s);assert.equal(items[0].label,'Download Deutsch and Türkçe…');items[0].click();assert.deepEqual(opened,['languages']);});
test('page side translates only real text and puts it back',()=>{const {pageSide}=require('../src/page-translate.cjs');assert.match(pageSide.toString(),/translate="no"/);assert.match(pageSide.toString(),/contenteditable/);assert.match(pageSide.toString(),/MutationObserver/);});
test('page assistant summarizes and translates on this Mac with Apple Intelligence',async()=>{const {createPageAssistant}=require('../src/page-assistant.cjs');
 const wc={getURL:()=>'https://example.com/a',isDestroyed:()=>false,executeJavaScriptInIsolatedWorld:async()=>'First line\nSecond line'};const tab={view:{webContents:wc},navigationVersion:1};
 const pa=createPageAssistant({activeTab:()=>tab,isPrivate:()=>false,getKey:async()=>'',getProvider:()=>'local',local:{summarize:async v=>({gist:'Gist',points:['A','B']}),translate:async v=>({texts:v.texts.map(x=>'TR '+x),source:'en'})}});
 let p=await pa.prepare('page');assert.equal((await pa.run({token:p.token,task:'summary',language:'Turkish'})).text,'Gist\n• A\n• B');
 p=await pa.prepare('selection');assert.equal((await pa.run({token:p.token,task:'translate',language:'Turkish'})).text,'TR First line\n\nTR Second line');});
