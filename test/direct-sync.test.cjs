// Passwords, history, Reading List, notes, boards and Spectrum between the Mac and a linked iPhone, over the real wire:
// this Mac's own stores on one side, the phone's own JavaScript on the other.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {ask,readCode,raw}=require('./phone-client.cjs'),{createPhone}=require('./direct-phone.cjs');
const {MAC}=require('../src/direct-stores.cjs'),{createLedger,address,page}=require('../src/direct-sync.cjs');
const {createSpectrum,dayKey,weave}=require('../src/spectrum.cjs');
const wait=ms=>new Promise(r=>setTimeout(r,ms)),{createMac,png,sha}=require('./direct-mac.cjs');
// Each Mac picks its port by chance: one left running could sit on the next one's port and turn its phone away.
const running=new Set();test.afterEach(()=>{for(const m of running)m.sync.stop();running.clear();});
const mac=async options=>{const m=await createMac(options);running.add(m);return m;};
async function linked(m,options){const who={id:crypto.randomUUID(),name:'iPhone'},c=await readCode(()=>m.sync.action('integration-phone-code'));
 let r;for(let i=0;i<100&&!r;i++)r=await ask(+c.p,raw(c.i),raw(c.k),{op:'link',device:who}).catch(()=>wait(10));
 return createPhone(message=>ask(+c.p,raw(r.id),raw(r.key),message),{device:who.id,...options});}
// The phone's half is the app's own file, so without the iPhone app in the tree there is nothing to talk to.
const both=fs.existsSync(path.join(__dirname,'../ios/Prism/Continuity/direct.js'))?test:name=>test(name,{skip:'the iPhone app is not in this tree'},()=>{});
const visit=(url,at,title=url,visits=1)=>({url,title,at,visits}),T=Date.now()-3600000;

both('history: both ways, visits and titles join, a deletion stays deleted, a clear clears',async()=>{
 const m=await mac({history:[{url:'https://a.example/',title:'A',visitedAt:T,visits:5,spaces:['work']},{url:'https://hidden.example/',title:'Hidden',visitedAt:T,visits:1,spaces:['secret']}]}),p=await linked(m);
 p.data.history=[visit('https://a.example',T+5000,'A, newer',2),visit('https://phone.example/ç',T+1000,'Phone')];await p.sync();
 assert.deepEqual(m.lib.history.map(h=>[h.url,h.title,h.visits]).sort(),[['https://a.example/','A, newer',5],['https://hidden.example/','Hidden',1],['https://phone.example/%C3%A7','Phone',1]]);
 assert.deepEqual(m.lib.history.find(h=>h.title==='A, newer').spaces,['work'],'the Mac keeps its spaces');
 assert.equal(p.data.history.some(h=>h.url.includes('hidden')),false,'a locked space stays on the Mac');assert.equal(p.data.history.find(h=>h.url==='https://a.example/').visits,5);
 const gone='https://phone.example/%C3%A7';m.lib.history=m.lib.history.filter(h=>h.url!==gone);m.sync.forget('history',[{url:gone}]);await p.sync();assert.equal(p.data.history.some(h=>h.url.includes('phone')),false);
 p.remove('history',h=>h.url==='https://a.example/');await p.sync();assert.deepEqual(m.lib.history.map(h=>h.title),['Hidden']);
 p.data.history=[visit('https://a.example/',Date.now(),'Again')];await p.sync();assert.ok(m.lib.history.some(h=>h.title==='Again'),'visited again after it was deleted');
 await wait(5);m.lib.history=[];m.sync.forget('history','all');await p.sync();assert.deepEqual(p.data.history,[]);assert.deepEqual(m.lib.history,[]);
 m.historyOff=true;m.lib.history=[{url:'https://b.example/',title:'B',visitedAt:Date.now(),visits:1}];await p.sync();assert.deepEqual(p.data.history,[]);});

both('passwords: only after the owner says yes on the Mac, then both ways and deletions too; nothing in the sync folder',async()=>{
 const m=await mac({vault:[{origin:'https://a.example',username:'ada.l',password:'mac-secret'},{origin:'https://b.example',username:'ada.l',password:'b'}],yes:false}),p=await linked(m,{kinds:['passwords','history']});
 p.data.passwords=[{origin:'https://a.example',username:'ada.l',password:'older'},{origin:'https://c.example',username:'bob.b',password:'phone-secret'}];
 await p.sync();assert.equal(p.last.passwords,undefined);assert.equal(p.data.passwords.length,2,'nothing without asking');assert.equal(m.asked.length,0);
 p.token=crypto.randomUUID();await p.sync();assert.equal(p.last.passwords,'ask');await wait(5);await p.sync();assert.equal(p.last.passwords,'no');assert.equal(m.asked.length,1,'asked once');assert.equal(m.vault.length,2);
 m.yes=true;p.token=crypto.randomUUID();await p.sync();await wait(5);await p.sync();assert.equal(p.last.passwords,'on');
 const list=rows=>rows.map(r=>[r.origin,r.username,r.password]).sort(),all=[['https://a.example','ada.l','mac-secret'],['https://b.example','ada.l','b'],['https://c.example','bob.b','phone-secret']];
 assert.deepEqual(list(m.vault),all);assert.deepEqual(list(p.data.passwords),all,'at the first meeting the Mac wins');
 p.data.passwords.find(r=>r.origin==='https://a.example').password='changed on the phone';await p.sync();assert.equal(m.vault.find(r=>r.origin==='https://a.example').password,'changed on the phone');
 m.vault=m.vault.filter(r=>r.origin!=='https://b.example');await p.sync();assert.equal(p.data.passwords.length,2);
 p.remove('passwords',r=>r.username==='bob.b');await p.sync();assert.deepEqual(m.vault.map(r=>r.origin),['https://a.example']);
 const vault=m.vault;m.vault=null;await p.sync();assert.equal(p.data.passwords.length,1,'a locked vault is not an empty one');m.vault=vault;
 const plain=[];const walk=d=>{for(const f of fs.readdirSync(d,{withFileTypes:true}))f.isDirectory()?walk(path.join(d,f.name)):plain.push(fs.readFileSync(path.join(d,f.name),'utf8'));};walk(m.dir);
 // Names with a dot: three plain letters turn up by chance in an encrypted file's base64.
 for(const word of ['secret','changed on','ada.l','bob.b'])assert.equal(plain.some(t=>t.includes(word)),false,word+' is in no plain file');
 assert.equal(plain.some(t=>/"key"/.test(t)),false,'nor are the link’s keys');
 p.token=null;await p.sync();assert.equal(p.last.kinds.passwords,undefined);});

both('passwords: a vault that suddenly lost most of its rows does not empty the phone',async()=>{
 const rows=Array.from({length:40},(_,i)=>({origin:`https://s${i}.example`,username:'u',password:'p'+i})),m=await mac({vault:rows}),p=await linked(m,{kinds:['passwords']});
 p.token=crypto.randomUUID();await p.sync();await wait(5);await p.sync();assert.equal(p.data.passwords.length,40);m.vault=[];await p.sync();assert.equal(p.data.passwords.length,40);});

both('Reading List and notes: added, read, edited and removed on either side',async()=>{
 const m=await mac(),p=await linked(m);m.lib.readingList=[{id:'x1',url:'https://mac.example/',title:'Mac',at:T,excerpt:'E',minutes:4}];m.notes.set('https://mac.example/?utm_source=x',{text:'from the Mac',title:'Mac'});
 p.data.reading=[{url:'https://phone.example/',title:'Phone',at:T+1}];p.data.notes=[{url:'https://phone.example/',title:'Phone',text:'from the phone',updated:T}];await p.sync();
 assert.deepEqual(m.lib.readingList.map(e=>e.title),['Phone','Mac']);assert.equal(p.data.reading.length,2);assert.equal(p.data.reading.find(e=>e.title==='Mac').minutes,4);assert.equal(m.notes.get('https://phone.example/').text,'from the phone');assert.equal(p.data.notes.length,2);
 p.data.reading.find(e=>e.title==='Mac').readAt=Date.now();p.data.notes.find(n=>n.title==='Mac').text='edited';await p.sync();assert.ok(m.lib.readingList.find(e=>e.title==='Mac').readAt);assert.equal(m.lib.readingList.find(e=>e.title==='Mac').id,'x1');assert.equal(m.notes.get('https://mac.example/').text,'edited');
 m.lib.readingList=[];m.notes.remove('https://phone.example/');await p.sync();assert.deepEqual(p.data.reading,[]);assert.deepEqual(p.data.notes.map(n=>n.title),['Mac']);
 const before=p.rounds;await p.sync({quiet:true});assert.equal(p.rounds,before+1);assert.deepEqual(Object.values(p.last.kinds).flatMap(k=>k.rows),[],'nothing new, nothing sent');});

both('boards: names, tiles and pictures go both ways; the Mac keeps its layout',async()=>{
 const m=await mac(),p=await linked(m),a=png(900,600,'mac'),b=png(400,800,'phone');
 const added=await m.board.ask('drop',{name:'poster.png'},new Uint8Array(a));await m.board.add({kind:'image',ref:added.ref.id},{board:'work'});await m.board.add({kind:'palette',colors:['#112233','#445566']},{board:'work'});
 const id=crypto.randomUUID();p.data.boards=[{id,name:'From the phone'}];p.files.set(sha(b),b);p.data.items=[{board:id,id:crypto.randomUUID(),kind:'image',at:T,pic:sha(b),w:400,h:800,page:'https://site.example/'},{board:id,id:crypto.randomUUID(),kind:'note',at:T,text:'hello'}];
 await p.sync();
 assert.deepEqual(m.board.boards().map(x=>x.name).sort(),['From the phone','Work']);assert.deepEqual(p.data.boards.map(x=>x.name).sort(),['From the phone','Work']);
 const mine=m.board.load(id).items;assert.deepEqual(mine.map(i=>i.kind),['image','note']);assert.deepEqual([mine[0].w,mine[0].h],[160,320]);assert.deepEqual(m.references.read(m.references.get(mine[0].ref)),b);
 assert.deepEqual(p.files.get(sha(a)),a);assert.deepEqual(p.data.items.find(i=>i.kind==='palette').colors,['#112233','#445566']);
 // Moving a tile on the Mac's canvas is nobody else's business.
 const work=m.board.load('work');m.board.store('work',{...work,items:work.items.map(i=>({...i,x:i.x+300}))});await p.sync();assert.deepEqual(Object.values(p.last.kinds).flatMap(k=>k.rows),[]);
 p.data.boards.find(x=>x.id==='work').name='Studio';p.remove('items',i=>i.kind==='palette');await p.sync();assert.equal(m.board.boards().find(x=>x.id==='work').name,'Studio');assert.deepEqual(m.board.load('work').items.map(i=>[i.kind,i.x]),[['image',work.items[0].x+300]]);
 await m.board.ask('board-delete',{id:'work'});await p.sync();assert.deepEqual(p.data.boards.map(x=>x.name),['From the phone']);assert.equal(p.data.items.some(i=>i.board==='work'),false);
 p.remove('boards',()=>true);p.remove('items',()=>true);await p.sync();assert.equal(m.board.boards().some(x=>x.name==='From the phone'),false);
 // Only pictures on a board can be fetched, not the archive.
 assert.equal(m.references.load().length,2);assert.equal(m.board.synced.picture(sha(a)),null);});

both('an open board shows what arrives, and an older save from its page does not undo it',async()=>{
 const m=await mac(),p=await linked(m);await m.board.add({kind:'note',text:'one'},{board:'work'});m.board.open('work');m.board.command('ready');await p.sync();
 const old=structuredClone(m.board.load('work').items);p.data.items.push({board:'work',id:'phone-tile',kind:'note',at:T,text:'two'});await p.sync();
 const news=m.sent.findLast(s=>s.type==='synced');assert.equal(news.put[0].text,'two');
 m.board.command('save',{id:'work',rev:0,items:old,view:{}});assert.deepEqual(m.board.load('work').items.map(i=>i.text),['one','two']);
 m.board.command('save',{id:'work',rev:news.rev,items:old,view:{}});assert.deepEqual(m.board.load('work').items.map(i=>i.text),['one'],'a page that saw it can delete it');await p.sync();assert.equal(p.data.items.length,1);});

both('Spectrum: the two days are one, without counting an overlap twice',async()=>{
 const noon=new Date();noon.setHours(0,30,0,0);const at=min=>noon.getTime()+min*60000,day=dayKey(noon.getTime()),m=await mac(),p=await linked(m);
 const pack=(active,h=9)=>({active,making:0,hours:Array.from({length:24},(_,i)=>i===h?Math.min(60,active):0),kinds:{code:active},focus:active,switches:1}),y=new Date(noon);y.setDate(y.getDate()-1);const yesterday=dayKey(y.getTime());
 m.day=createSpectrum({now:()=>at(120),spaceName:id=>m.spaces.find(s=>s.id===id)?.name||id,load:()=>({day,segments:[{from:at(0),to:at(30),host:'github.com',space:'work'},{from:at(30),to:at(40),host:'secret.example',space:'secret'}],moments:[],habits:{},history:[{day:yesterday,by:{'':pack(50),work:pack(50)}}]})});
 p.data.spectrum=[{device:p.device,day,segments:[[at(10),at(20),'youtube.com','İş',0],[at(60),at(70),'x.com','Kişisel',0]],days:[{day:yesterday,by:{'':pack(20),'iş':pack(20)}}]}];await p.sync();
 const all=m.day.view(),work=m.day.view({space:'work'});assert.deepEqual(all.segments.map(s=>[s.host,(s.from-at(0))/60000,(s.to-at(0))/60000]),[['github.com',0,10],['youtube.com',10,20],['github.com',20,30],['secret.example',30,40],['x.com',60,70]]);
 assert.equal(all.active,50*60000);assert.deepEqual(work.segments.map(s=>s.host),['github.com','youtube.com','github.com']);assert.equal(all.week.at(-2).active,70);assert.equal(work.week.at(-2).active,70);
 const macs=p.data.spectrum.find(s=>s.device===MAC);assert.deepEqual(macs.segments.map(s=>s[2]),['github.com'],'a locked space’s sites stay on the Mac');assert.equal(p.data.spectrum.length,2);
 await m.sync.action('integration-phone-unlink',p.device);assert.equal(m.day.view().segments.length,2);
 assert.deepEqual(weave([{from:0,to:9000,host:'a'}],[{from:0,to:3000,host:'b'}]).map(s=>[s.host,s.from,s.to]),[['b',0,3000],['a',3000,9000]]);});

both('a restart on either side, or a Mac that starts over, loses nothing and brings nothing back',async()=>{
 const m=await mac(),p=await linked(m);m.lib.readingList=[1,2,3].map(i=>({id:'r'+i+'xx',url:`https://r${i}.example/`,title:'R'+i,at:T+i}));await p.sync();p.restart();
 p.remove('reading',e=>e.title==='R1');await p.sync();assert.deepEqual(m.lib.readingList.map(e=>e.title),['R3','R2']);
 const secret=name=>[...m.files].find(([f])=>f.endsWith(name))[1],epoch=p.last.epoch;m.sync.flush();assert.ok(secret('phone-ledger.enc').read().seq);await m.restart();
 m.lib.readingList=m.lib.readingList.filter(e=>e.title!=='R2');await p.sync();assert.equal(p.last.epoch,epoch);assert.deepEqual(p.data.reading.map(e=>e.title),['R3']);
 m.sync.flush();m.sync.stop();await secret('phone-ledger.enc').write(null);p.data.reading.push({url:'https://new.example/',title:'New',at:T+9});await m.restart();await p.sync();assert.notEqual(p.last.epoch,epoch);
 assert.deepEqual(m.lib.readingList.map(e=>e.title),['New','R3']);assert.deepEqual(p.data.reading.map(e=>e.title).sort(),['New','R3']);await p.sync();assert.deepEqual(Object.values(p.last.kinds).flatMap(k=>k.rows),[]);});

test('the ledger: newest wins whatever the clocks say, ties agree, partial batches go on',()=>{
 const A=createLedger({mac:true,now:()=>1000}),B=createLedger({now:()=>9e9}),n=(text,updated)=>({url:'https://x.example/',title:'',text,updated});
 A.look('notes',[n('a',5)],{all:true});B.look('notes',[n('b',5)]);let r=A.join('notes',B.rows('notes',e=>e.d,[n('b',5)]).out),q=B.join('notes',A.rows('notes',()=>true,[n(r.put.length?'b':'a',5)]).out);assert.equal(r.put.length+q.put.length,1,'both end up with the same one');
 // The phone's clock is far ahead; a later change on the Mac still counts as later.
 B.look('notes',[n('ahead',1)]);A.join('notes',B.rows('notes',e=>e.d,[n('ahead',1)]).out);A.settle('notes',[n('ahead',1)],[n('ahead',1)]);A.look('notes',[n('after',1)],{all:true});assert.equal(B.join('notes',A.rows('notes',()=>true,[n('after',1)]).out).put[0].text,'after');
 const big=Array.from({length:400},(_,i)=>({url:`https://big.example/${i}`,title:'',text:String(i).padEnd(20000,'x')})),C=createLedger({mac:true});C.look('notes',big,{all:true});let since=0,got=0,rounds=0,step;do{step=C.rows('notes',e=>e.s>since,big);got+=step.out.length;since=step.last;rounds++;}while(step.full);assert.equal(got,400);assert.ok(rounds>1);
 assert.equal(address('https://user:pw@x.example/'),'');assert.equal(address('javascript:alert(1)'),'');assert.equal(address('HTTPS://X.example:443/ü#a'),'https://x.example/%C3%BC#a');assert.equal(page('https://x.example/a/?utm_source=n&b=1&a=2#top'),'https://x.example/a?a=2&b=1');});
