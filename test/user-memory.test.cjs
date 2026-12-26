// Memory (0.71): what Prism learns from use, on this Mac only.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createUserMemory,memoryCommand,sensitive,slotOf}=require('../src/user-memory.cjs');
const store=()=>({isAsyncEncryptionAvailable:async()=>true,encryptStringAsync:async v=>Buffer.from('enc:'+v),decryptStringAsync:async b=>({result:b.toString().replace(/^enc:/,'')})});
function make(settings={},clock={t:Date.UTC(2026,11,21,7,0)}){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-mem-'));const file=path.join(dir,'memory.enc');
 return {dir,file,clock,mem:createUserMemory({file,safeStorage:store(),settings,now:()=>clock.t,delay:1})};}
test('never learns from sensitive or local pages',()=>{for(const u of ['https://www.garantibbva.com.tr/','https://online.akbank.com/','https://bank.example.com/x','https://example.com/checkout','https://accounts.google.com/','https://github.com/login','https://www.paypal.com/','https://www.turkiye.gov.tr/','http://localhost:3000/','file:///x','https://192.168.1.1/'])assert.equal(sensitive(u),true,u);
 for(const u of ['https://github.com/batuarchv','https://www.youtube.com/watch?v=1','https://spotify.com/','https://news.ycombinator.com/'])assert.equal(sensitive(u),false,u);});
test('habits come from repeated visits at a part of the day, one per ten minutes',async()=>{const {mem,clock,dir}=make();await mem.load();
 const morning=new Date(2026,11,21,8,0).getTime();// a Monday, 08:00 local
 for(let d=0;d<5;d++){clock.t=morning+d*864e5;mem.visit('https://mail.google.com/mail/u/0');mem.visit('https://mail.google.com/mail/u/0/#inbox');}
 mem.visit('https://www.mybank.com/');mem.visit('https://bank.example.com/');
 const h=mem.habits();assert.equal(h.length,1);assert.equal(h[0].slot,'weekday-morning');assert.deepEqual(h[0].sites,['mail.google.com']);
 clock.t=morning+7*864e5;assert.match(mem.forPrompt('beam').join(' '),/Usually opens mail\.google\.com on weekday mornings/);
 assert.equal(JSON.stringify(mem.list()).includes('bank'),false);fs.rmSync(dir,{recursive:true,force:true});});
test('things you tell it are kept encrypted, can be changed and forgotten',async()=>{const {mem,file,dir}=make();await mem.load();
 const f=mem.remember('that I work at a design studio in Kadıköy');assert.equal(f.text,'I work at a design studio in Kadıköy');mem.remember('I work at a design studio in Kadıköy');assert.equal(mem.list().facts.length,1);
 await mem.flush();const raw=fs.readFileSync(file,'utf8');assert(raw.startsWith('enc:'));
 const again=createUserMemory({file,safeStorage:store(),settings:{}});await again.load();assert.equal(again.list().facts[0].text,'I work at a design studio in Kadıköy');
 assert.equal(again.edit(f.id,'I work at a studio'),true);assert.deepEqual(again.forPrompt('topics'),['I work at a studio']);
 assert.equal(again.forget('studio work'),true);assert.equal(again.list().facts.length,0);fs.rmSync(dir,{recursive:true,force:true});});
test('learning off: still keeps what you tell it, learns nothing new and sends no habits',async()=>{const settings={memoryLearn:false};const {mem,dir}=make(settings);await mem.load();
 mem.visit('https://github.com/');mem.renamed('Invoice Apple','apple fatura');mem.groupNamed('Tez');mem.remember('I prefer Turkish answers');
 const l=mem.list();assert.equal(l.learning,false);assert.deepEqual(l.renames,[]);assert.deepEqual(l.groups,[]);assert.deepEqual(mem.forPrompt('name'),['I prefer Turkish answers']);fs.rmSync(dir,{recursive:true,force:true});});
test('file name and group name style reach only the requests they help',async()=>{const {mem,dir}=make();await mem.load();mem.renamed('Invoice Apple 2026-11','apple fatura kasım');mem.groupNamed('Tez');mem.groupNamed('Prism kodu');
 assert.match(mem.forPrompt('name').join(),/apple fatura kasım/);assert.doesNotMatch(mem.forPrompt('beam').join(),/fatura|Tez/);assert.match(mem.forPrompt('topics').join(),/Tez, Prism kodu/);
 mem.forget('renames');assert.deepEqual(mem.list().renames,[]);fs.rmSync(dir,{recursive:true,force:true});});
test('forgetting a habit keeps it from coming back',async()=>{const {mem,clock,dir}=make();await mem.load();const t0=new Date(2026,11,21,20,0).getTime();
 for(let d=0;d<5;d++){clock.t=t0+d*864e5;mem.visit('https://www.youtube.com/');}assert.equal(mem.habits().length,1);mem.forget('habit:youtube.com');
 for(let d=5;d<10;d++){clock.t=t0+d*864e5;mem.visit('https://www.youtube.com/');}assert.equal(mem.habits().length,0);fs.rmSync(dir,{recursive:true,force:true});});
test('Beam phrases for memory, in English and Turkish',()=>{assert.deepEqual(memoryCommand('remember that my gym is at 7'),{kind:'remember',text:'my gym is at 7'});assert.deepEqual(memoryCommand('hatırla: spor salonum 7de'),{kind:'remember',text:'spor salonum 7de'});
 assert.deepEqual(memoryCommand('spor salonum 7de, hatırla'),{kind:'remember',text:'spor salonum 7de'});assert.deepEqual(memoryCommand('forget my gym'),{kind:'forget',text:'my gym'});assert.deepEqual(memoryCommand('hakkımda ne biliyorsun?'),{kind:'show'});
 assert.equal(memoryCommand('how do I remember things better'),null);assert.equal(memoryCommand('github'),null);});
test('download renames you change are remembered; accepted ones are not',async()=>{const {createAI}=require('../src/ai.cjs');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-mem-ai-'));const file=path.join(dir,'IMG_1.pdf');fs.writeFileSync(file,'x');
 const record={id:'d',name:'IMG_1.pdf',path:file,state:'completed'};const seen=[];let sent;
 const ai=createAI({app:{getPath:()=>dir},safeStorage:{},settings:{aiProvider:'local'},emit:()=>{},downloads:()=>[record],saveDownloads:()=>{},isPrivate:()=>false,memory:()=>({forPrompt:p=>p==='name'?['Renamed a suggested file name "A" to "b"']:[],renamed:(a,b)=>seen.push([a,b])}),localRunner:async v=>{sent=v;return {name:'Invoice Apple'};}});
 let p=await ai.suggest('d');assert.deepEqual(sent.memory,['Renamed a suggested file name "A" to "b"']);await ai.apply({...p,name:'apple fatura'});assert.deepEqual(seen,[['Invoice Apple','apple fatura']]);
 p=await ai.suggest('d');await ai.apply(p);assert.equal(seen.length,1);fs.rmSync(dir,{recursive:true,force:true});});
test('slots follow the clock',()=>{assert.equal(slotOf(new Date(2026,11,26,9).getTime()),'weekend-morning');assert.equal(slotOf(new Date(2026,11,22,23,30).getTime()),'weekday-night');});
