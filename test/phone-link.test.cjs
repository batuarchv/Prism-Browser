// iPhone sync over the home network: linking with the code, trading lists, and what a stranger on the same Wi-Fi gets.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net'),crypto=require('node:crypto');
const {ask,readCode,raw}=require('./phone-client.cjs');
const {addresses,cleanDoc,seal}=require('../src/phone-link.cjs'),{createIntegrations}=require('../src/integrations.cjs'),{track}=require('../src/icloud-sync.cjs');
const b=(id,url,extra={})=>({id,title:id,url,folder:'',favorite:false,...extra});
const running=new Set();test.after(()=>{for(const m of running)m.sync.stop();});
async function mac({bookmarks=[],folders=[],settings={},tabs=[]}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-phone-')),userData=path.join(dir,'ud'),drive=path.join(dir,'drive');fs.mkdirSync(userData);fs.mkdirSync(drive);
 const lib={bookmarks,folders},clock={skip:0};
 const make=()=>createIntegrations({app:{},userData,settings:()=>settings,readLibrary:()=>structuredClone(lib),writeLibrary:n=>Object.assign(lib,n),tabs:()=>tabs,platform:'darwin',signing:{current:()=>({signed:false}),check:async()=>{}},syncRoot:path.join(drive,'Prism','Sync'),name:async()=>'MacBook',
  linkOptions:{now:()=>Date.now()+clock.skip,hostName:async()=>'MacBook',listAddresses:()=>['192.168.1.5']}});
 const m={userData,drive,lib,settings,clock,sync:make()};await m.sync.start();running.add(m);
 m.restart=async()=>{m.sync.stop();await new Promise(r=>setTimeout(r,20));m.sync=make();await m.sync.start();await listening(m);};
 m.phones=()=>m.sync.snapshot().phone.phones;return m;}
const portOf=m=>JSON.parse(fs.readFileSync(path.join(m.userData,'phone-link.json'),'utf8')).port;
async function listening(m){for(let i=0;i<100;i++){try{await new Promise((ok,no)=>{const s=net.connect(portOf(m),'127.0.0.1');s.on('connect',()=>{s.destroy();ok();});s.on('error',no);});return;}catch{await new Promise(r=>setTimeout(r,10));}}throw Error('never listened');}
async function code(m){const c=await readCode(()=>m.sync.action('integration-phone-code'));await listening(m);return c;}
const device=()=>({id:crypto.randomUUID(),name:'iPhone'});
async function linked(m,who=device()){const c=await code(m),r=await ask(+c.p,raw(c.i),raw(c.k),{op:'link',device:who});return {who,c,r,say:(message,o)=>ask(+c.p,raw(r.id),raw(r.key),message,o)};}
const doc=(who,items,{tabs=[],at=Date.now(),prev={}}={})=>({v:1,device:who,bookmarks:track(prev,items.map(x=>[x.id,x]),at),folders:{},passwords:{},tabs,at});

test('a phone links with the code and trades bookmarks and tabs, without iCloud',async()=>{
 const m=await mac({bookmarks:[b('m1','https://mac.example/',{folder:'Work'})],folders:['Work'],tabs:[{title:'News',url:'https://news.example/',space:'personal'},{title:'Secret',url:'https://secret.example/',space:'private'}]});
 assert.deepEqual(m.phones(),[]);const p=await linked(m);assert.equal(p.c.h,'MacBook.local');assert.equal(p.c.a,'192.168.1.5');assert.equal(p.r.mac.name,'MacBook');assert.notEqual(p.r.key,p.c.k,'the key on screen is not the one that is kept');
 assert.equal(m.sync.snapshot().phone.showing,false);assert.equal(m.phones()[0].name,'iPhone');
 let r=await p.say({op:'sync',doc:doc(p.who,[b('p1','https://phone.example/')],{tabs:[{title:'On the phone',url:'https://tab.example/'}]})});
 assert.deepEqual(m.lib.bookmarks.map(x=>x.id).sort(),['m1','p1'],'one round is enough');assert.equal(r.docs.length,1);assert.equal(r.docs[0].device.name,'MacBook');
 assert.deepEqual(Object.keys(r.docs[0].bookmarks).sort(),['m1','p1']);assert.deepEqual(r.docs[0].tabs.map(t=>t.url),['https://news.example/'],'Private stays private');assert.deepEqual(r.docs[0].passwords,{});
 assert.equal(m.sync.remoteTabs()[0].name,'iPhone');assert.equal(m.sync.remoteTabs()[0].tabs[0].url,'https://tab.example/');
 const again=await p.say({op:'sync',doc:null,have:r.have});assert.equal(again.docs,null,'nothing new, nothing sent');assert.equal(again.want,false);
 assert.ok(!fs.existsSync(path.join(m.drive,'Prism')),'iCloud Drive is left alone while its sync is off');
 // The link outlives a restart, on the same port.
 const port=portOf(m);await m.restart();assert.equal(portOf(m),port);r=await p.say({op:'sync',doc:null});assert.equal(r.docs.length,1);
 // A deletion on the phone reaches the Mac.
 const d=doc(p.who,[b('m1','https://mac.example/',{folder:'Work'})],{at:Date.now()+5,prev:r.docs[0].bookmarks});assert.equal(d.bookmarks.p1.deleted,true);await p.say({op:'sync',doc:d});assert.deepEqual(m.lib.bookmarks.map(x=>x.id),['m1']);});

test('with iCloud sync on, the phone joins the same folder as the other Macs',async()=>{
 const m=await mac({bookmarks:[b('m1','https://mac.example/')]}),p=await linked(m),folder=path.join(m.drive,'Prism','Sync'),other=device();await p.say({op:'sync',doc:doc(p.who,[])});
 fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,other.id+'.json'),JSON.stringify(doc({...other,name:'iMac'},[b('i1','https://imac.example/')])));
 m.settings.icloudSync=true;m.sync.settingChanged('icloudSync');
 let r;for(let i=0;i<100;i++){r=await p.say({op:'sync',doc:null});if(r.want)break;await new Promise(x=>setTimeout(x,10));}
 assert.equal(r.want,true,'the folder changed, so the Mac asks for the list again');r=await p.say({op:'sync',doc:doc(p.who,[])});assert.deepEqual(r.docs.map(d=>d.device.name).sort(),['MacBook','iMac']);
 assert.deepEqual(m.lib.bookmarks.map(x=>x.id).sort(),['i1','m1']);assert.ok(fs.existsSync(path.join(folder,p.who.id+'.json')));
 // Turning iCloud off for good keeps the phone going.
 m.settings.icloudSync=false;await m.sync.action('integration-sync-forget');assert.deepEqual(fs.readdirSync(folder).filter(n=>n.endsWith('.json')).sort(),[other.id,p.who.id].map(x=>x+'.json').sort());
 r=await p.say({op:'sync',doc:doc(p.who,[])});assert.equal(r.docs.length,1);assert.equal(m.lib.bookmarks.length,2);});

test('the code works once, for one phone, for five minutes',async()=>{
 const m=await mac(),c=await code(m),one=device();
 const first=await ask(+c.p,raw(c.i),raw(c.k),{op:'link',device:one}),same=await ask(+c.p,raw(c.i),raw(c.k),{op:'link',device:one});assert.equal(first.id,same.id,'a lost answer can be asked for again');
 await assert.rejects(ask(+c.p,raw(c.i),raw(c.k),{op:'link',device:device()}));await assert.rejects(ask(+c.p,raw(c.i),raw(c.k),{op:'sync'}));
 await ask(+c.p,raw(first.id),raw(first.key),{op:'sync',doc:null});assert.equal(await ask(+c.p,raw(c.i),raw(c.k),{op:'link',device:one}),null,'used up');
 const late=await code(m);m.clock.skip=6*60000;assert.equal(await ask(+late.p,raw(late.i),raw(late.k),{op:'link',device:device()}),null);assert.equal(m.phones().length,1);
 await m.sync.action('integration-phone-code');await m.sync.action('integration-phone-cancel');assert.equal(m.sync.snapshot().phone.showing,false);});

test('strangers, old messages and changed messages get nothing',async()=>{
 const m=await mac({bookmarks:[b('m1','https://mac.example/')]}),p=await linked(m),{p:port}=p.c;
 assert.equal(await ask(+port,crypto.randomBytes(16),crypto.randomBytes(32),{op:'sync'}),null);
 await assert.rejects(ask(+port,raw(p.r.id),crypto.randomBytes(32),{op:'sync'}),'right link, wrong key');
 let kept;await ask(+port,raw(p.r.id),raw(p.r.key),null,{tamper:ch=>kept=seal(raw(p.r.key),Buffer.concat([Buffer.from('phone'),ch]),{op:'sync',doc:doc(p.who,[b('x1','https://x.example/')])})});assert.equal(m.lib.bookmarks.length,2);
 await assert.rejects(ask(+port,raw(p.r.id),raw(p.r.key),null,{tamper:()=>kept}),'replayed');
 await new Promise((ok,no)=>{const s=net.connect(+port,'127.0.0.1',()=>s.write(Buffer.concat([Buffer.from([255,255,255,255]),raw(p.r.id)])));s.on('error',ok);s.on('close',ok);s.resume();setTimeout(()=>no(Error('kept a huge message open')),2000).unref();});
 assert.equal((await p.say({op:'sync',doc:null})).docs.length,1,'the real phone is unaffected');
 const text=fs.statSync(path.join(m.userData,'phone-link.json'));assert.equal(text.mode&0o777,0o600);});

test('unlinking works from both sides and takes the phone\'s tabs with it',async()=>{
 const m=await mac({bookmarks:[b('m1','https://mac.example/')]});let p=await linked(m);await p.say({op:'sync',doc:doc(p.who,[b('p1','https://phone.example/')],{tabs:[{title:'T',url:'https://tab.example/'}]})});assert.equal(m.sync.remoteTabs().length,1);
 await m.sync.action('integration-phone-unlink',p.who.id);assert.deepEqual(m.phones(),[]);assert.equal(m.sync.remoteTabs().length,0);assert.equal(m.lib.bookmarks.length,2,'what came over stays');
 p=await linked(m);assert.deepEqual(await p.say({op:'unlink'}),{ok:true});assert.deepEqual(m.phones(),[]);await new Promise(r=>setTimeout(r,1100));await assert.rejects(p.say({op:'sync'}),'nothing listens without a phone');});

test('only real bookmarks and home addresses pass',()=>{
 const who=device(),d=cleanDoc({v:1,device:{id:'x'},bookmarks:{a:{h:'1',t:1,data:b('a','javascript:alert(1)')},b:{h:'1',t:1,data:b('c','https://c.example/')},d:{t:1,deleted:true},e:{h:'1',t:1,data:b('e','https://e.example/')}},folders:{Work:{h:'1',t:1,data:'Work'},Bad:{h:'1',t:1,data:{}}},passwords:{z:1},tabs:[{url:'file:///etc/passwd'}],at:5},who);
 assert.deepEqual(Object.keys(d.bookmarks),['d','e']);assert.deepEqual(Object.keys(d.folders),['Work']);assert.deepEqual(d.passwords,{});assert.deepEqual(d.tabs,[]);assert.equal(d.device,who);assert.equal(cleanDoc({v:2},who),null);
 const v4=(address,internal=false)=>({family:'IPv4',address,internal});assert.deepEqual(addresses({lo0:[v4('127.0.0.1',true)],bridge0:[v4('192.168.64.1')],en0:[{family:'IPv6',address:'fe80::1'},v4('192.168.1.5')],utun3:[v4('100.90.1.2')],en5:[v4('85.1.2.3')]}),['192.168.1.5','192.168.64.1']);});
