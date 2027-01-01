// 0.1 Beta integrations: Handoff, prism:// commands, AppleScript, 1Password/Bitwarden linking, signing check.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHandoff,shareable}=require('../src/handoff.cjs'),{parse,findSpace}=require('../src/url-actions.cjs'),{createAppleScript}=require('../src/apple-script.cjs');
const {createPasswordApps}=require('../src/password-apps.cjs'),signing=require('../src/signing-status.cjs');

test('Handoff offers only web pages outside Private, and only when allowed',async()=>{
 const calls=[];const app={setUserActivity:(...a)=>calls.push(['set',...a]),invalidateCurrentActivity:()=>calls.push(['clear'])};let on=true;
 const h=createHandoff({app,enabled:()=>on,delay:5});
 h.update({url:'https://a.example/x',space:'personal'});h.update({url:'https://b.example/',space:'personal'});await new Promise(r=>setTimeout(r,20));
 assert.deepEqual(calls,[['set','NSUserActivityTypeBrowsingWeb',{},'https://b.example/']],'a quick run of changes is offered once');
 h.update({url:'https://c.example/',space:'private'});assert.deepEqual(calls.at(-1),['clear']);
 on=false;h.update({url:'https://d.example/',space:'personal'});await new Promise(r=>setTimeout(r,20));assert.equal(calls.filter(c=>c[0]==='set').length,1);
 assert.equal(shareable({url:'file:///etc/hosts'}),null);assert.equal(shareable({url:'https://u:p@x.example/'}),null);
 assert.equal(h.receive('NSUserActivityTypeBrowsingWeb',{webpageURL:'https://e.example/'}),'https://e.example/');assert.equal(h.receive('NSUserActivityTypeBrowsingWeb',{webpageURL:'javascript:alert(1)'}),null);assert.equal(h.receive('other',{webpageURL:'https://e.example/'}),null);});

test('prism:// commands only open things',()=>{
 assert.deepEqual(parse('prism://open?url=https%3A%2F%2Fexample.com%2Fa'),{action:'open',url:'https://example.com/a'});
 assert.equal(parse('prism://open?url=javascript:alert(1)'),null);assert.equal(parse('prism://open?url=file:///etc/passwd'),null);
 assert.deepEqual(parse('prism://search?q=hava+durumu'),{action:'search',text:'hava durumu'});assert.equal(parse('prism://search?q='),null);
 assert.deepEqual(parse('prism://space?name=İş'),{action:'space',name:'İş'});assert.deepEqual(parse('prism://tab?id=12'),{action:'tab',id:12});assert.equal(parse('prism://tab?id=-1'),null);
 assert.deepEqual(parse('prism://beam'),{action:'beam'});assert.equal(parse('prism://new-tab'),null,'left to assistant-links');assert.equal(parse('https://open?url=x'),null);
 const spaces=[{id:'personal',name:'Personal'},{id:'s2',name:'Çalışma'}];assert.equal(findSpace(spaces,'calisma').id,'s2');assert.equal(findSpace(spaces,'personal').id,'personal');assert.equal(findSpace(spaces,'nope'),null);});

test('AppleScript commands list, open and close tabs but never touch Private',async()=>{
 let tabs=[{id:1,title:'A',url:'https://a.example/',space:'personal'},{id:2,title:'Secret',url:'https://s.example/',space:'private'}],active=1;const opened=[],closed=[],shown=[];
 const s=createAppleScript({tabs:()=>tabs,activeId:()=>active,spaces:()=>[{id:'personal',name:'Personal'},{id:'w',name:'Work'}],open:u=>{opened.push(u);return 9;},search:q=>{opened.push('search:'+q);return 10;},select:id=>{active=id;},close:async id=>closed.push(id),showSpace:id=>shown.push(id)});
 assert.deepEqual(await s.run({code:'PrsmLstT'}),[{tabId:1,title:'A',url:'https://a.example/',space:'Personal',active:true}]);
 assert.equal(await s.run({code:'PrsmOpnT',direct:'https://b.example'}),9);await assert.rejects(s.run({code:'PrsmOpnT',direct:'file:///etc/passwd'}));
 await assert.rejects(s.run({code:'PrsmClsT',direct:2}),/no open tab/);await s.run({code:'PrsmClsT',direct:1});assert.deepEqual(closed,[1]);
 await s.run({code:'PrsmSpce',direct:'work'});assert.deepEqual(shown,['w']);assert.deepEqual(await s.run({code:'PrsmLstS'}),['Personal','Work']);
 assert.equal((await s.run({command:'currentTab'})).tabId,1);await assert.rejects(s.run({code:'XXXXXXXX'}));
 // The native addon's start/reply handshake.
 const replies=[];let handler;assert.equal(s.attach({start:fn=>{handler=fn;return true;},reply:(...a)=>replies.push(a)}),true);
 handler(5,JSON.stringify({code:'PrsmLstS'}));handler(6,'{bad');handler(7,JSON.stringify({code:'PrsmActT',direct:1}));await new Promise(r=>setTimeout(r,10));
 assert.deepEqual(replies.find(r=>r[0]===5),[5,'["Personal","Work"]','']);assert.equal(replies.find(r=>r[0]===6)[2],'Prism could not read this command.');assert.deepEqual(replies.find(r=>r[0]===7),[7,'','']);
 assert.equal(s.attach(null),false);});

test('password apps: Bitwarden links on any build, 1Password waits for a signed one',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-apps-')),home=path.join(dir,'home'),userData=path.join(dir,'ud'),bin=path.join(dir,'proxy');fs.writeFileSync(bin,'');
 const chrome=path.join(home,'Library','Application Support','Google','Chrome','NativeMessagingHosts');fs.mkdirSync(chrome,{recursive:true});
 fs.writeFileSync(path.join(chrome,'com.8bit.bitwarden.json'),JSON.stringify({name:'com.8bit.bitwarden',path:bin,type:'stdio',allowed_origins:['chrome-extension://aaaa/']}));
 fs.writeFileSync(path.join(chrome,'com.1password.1password.json'),JSON.stringify({name:'com.1password.1password',path:bin,type:'stdio',allowed_origins:['chrome-extension://aeblfdkhhhdcdjpifhhbdiojplfjncoa/']}));
 const apps=[{id:'bitwarden',name:'Bitwarden',host:'com.8bit.bitwarden',bundles:[bin],extensions:['nngceckbapebfimnlniiiahkandclblb'],needsSignature:false,template:null,where:''},{id:'1password',name:'1Password',host:'com.1password.1password',bundles:[bin],extensions:['aeblfdkhhhdcdjpifhhbdiojplfjncoa'],needsSignature:true,template:null,where:''}];
 let signed=false;const ext=['nngceckbapebfimnlniiiahkandclblb','aeblfdkhhhdcdjpifhhbdiojplfjncoa'];
 const pa=createPasswordApps({userData,home,extensionIds:()=>ext,signed:()=>signed,platform:'darwin',apps});
 let [bw,op]=await pa.snapshot();assert.equal(bw.next,'link');assert.equal(bw.visible,true);assert.equal(op.next,'needs-signature');assert.equal(op.visible,false);
 assert.ok((await pa.link('1password')).error);assert.deepEqual(await pa.link('bitwarden'),{linked:true});
 const copy=JSON.parse(fs.readFileSync(path.join(userData,'NativeMessagingHosts','com.8bit.bitwarden.json'),'utf8'));assert.deepEqual(copy.allowed_origins,['chrome-extension://aaaa/','chrome-extension://nngceckbapebfimnlniiiahkandclblb/']);
 [bw]=await pa.snapshot();assert.equal(bw.ready,true);assert.equal(bw.linked,true);
 signed=true;[,op]=await pa.snapshot();assert.equal(op.ready,true,'1Password reaches its app once Prism is signed');
 await pa.unlink('bitwarden');[bw]=await pa.snapshot();assert.equal(bw.linked,false);
 // Prism's own copy wins over another browser's (native-messaging.cjs).
 assert.equal(require('../src/native-messaging.cjs').searchPaths('x',{home,userData})[0],path.join(userData,'NativeMessagingHosts','x.json'));});

test('signing check reads codesign output',async()=>{
 assert.deepEqual(signing.parse('Executable=/A\nAuthority=Developer ID Application: Friend (ABCDE12345)\nAuthority=Developer ID Certification Authority\nTeamIdentifier=ABCDE12345\n'),{signed:true,team:'ABCDE12345',authority:'Developer ID Application: Friend (ABCDE12345)'});
 assert.equal(signing.parse('Signature=adhoc\nTeamIdentifier=not set\n').signed,false);
 assert.equal(signing.bundlePath('/Applications/Prism.app/Contents/MacOS/Prism'),'/Applications/Prism.app');
 assert.equal((await signing.createSigningStatus({platform:'linux',env:{}}).check()).signed,false);
 assert.equal((await signing.createSigningStatus({env:{PRISM_TEST_SIGNED:'T1'}}).check()).team,'T1');
 const s=signing.createSigningStatus({platform:'darwin',exe:'/Applications/Prism.app/Contents/MacOS/Prism',env:{},run:(_c,_a,_o,cb)=>cb(null,'','Authority=Developer ID Application: X (T2)\nTeamIdentifier=T2\n')});assert.equal((await s.check()).team,'T2');});
test('scripts never get the tabs of a locked space',()=>{const fs=require('node:fs'),path=require('node:path');
 // apple-script.cjs leaves out Private itself; the tabs it is handed already leave out spaces that are locked.
 assert.match(fs.readFileSync(path.join(__dirname,'../src/main.cjs'),'utf8'),/createAppleScript\(\{tabs:\(\)=>tabs\.filter\(t=>!spaceLocked\(t\.space\)\)/);});
