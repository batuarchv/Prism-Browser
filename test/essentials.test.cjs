// Browser basics (0.1 Beta): the rules behind pop-ups, sound, certificate errors, pages on this Mac, the bookmark
// export and the new menu rows. The real-app side is test/essentials-flow.cjs.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createPopupGuard,mayOpen,isGesture,popupBounds,popupAddress}=require('../src/popup-guard.cjs');
const autoplay=require('../src/autoplay.cjs'),certs=require('../src/cert-trust.cjs'),local=require('../src/local-files.cjs'),bookmarks=require('../src/bookmark-export.cjs'),errorPage=require('../src/error-page.cjs');
const {createPermissions}=require('../src/site-permissions.cjs'),{pageMenu}=require('../src/page-menu.cjs'),{COMMANDS,RESERVED}=require('../src/shortcut-keys.js');
const {translate}=require('../src/locales.js');require('../src/essentials-locales.js');
const src=name=>fs.readFileSync(path.join(__dirname,'..','src',name),'utf8');

test('a click pays for one window, and only for a few seconds',()=>{let now=1000;const guard=createPopupGuard({now:()=>now});
 assert.equal(guard.take(7),false);guard.gesture(7);assert.equal(guard.has(7),true);assert.equal(guard.take(7),true);assert.equal(guard.take(7),false,'the second window of one click is refused');
 guard.gesture(7);now+=6000;assert.equal(guard.take(7),false,'a click long ago opens nothing');guard.gesture(7);guard.forget(7);assert.equal(guard.take(7),false);});
test('what counts as asking for a window',()=>{
 assert.equal(isGesture('mouse',{type:'mouseDown'}),true);assert.equal(isGesture('mouse',{type:'mouseMove'}),false);assert.equal(isGesture('mouse',{type:'mouseWheel'}),false);
 assert.equal(isGesture('key',{type:'keyDown',key:'Enter'}),true);assert.equal(isGesture('key',{type:'keyDown',key:'Escape'}),false);assert.equal(isGesture('key',{type:'keyDown',key:'Shift'}),false);assert.equal(isGesture('key',{type:'keyUp',key:'Enter'}),false);});
test('pop-ups: the switch, the site’s own choice, then the click',()=>{
 assert.equal(mayOpen({on:true,decision:'ask',gesture:false}),false);assert.equal(mayOpen({on:true,decision:'ask',gesture:true}),true);
 assert.equal(mayOpen({on:true,decision:'allow',gesture:false}),true);assert.equal(mayOpen({on:false,decision:'ask',gesture:false}),true);
 assert.equal(mayOpen({on:false,decision:'block',gesture:false}),false,'a blocked site stays blocked with the switch off');assert.equal(mayOpen({on:true,decision:'block',gesture:true}),true,'a click always opens its window');});
test('a window a page opens fits the screen and makes room for its bar',()=>{const work={x:0,y:25,width:1440,height:875};
 const b=popupBounds({width:480,height:560,x:100,y:100},work);assert.deepEqual(b,{x:100,y:100,width:480,height:606});
 const tiny=popupBounds({width:10,height:10,x:-500,y:-500},work);assert.ok(tiny.width>=360&&tiny.x>=0&&tiny.y>=25);
 const huge=popupBounds({width:9000,height:9000,x:0,y:0},work);assert.ok(huge.width<=1440&&huge.height<=875);});
test('the address a pop-up window shows',()=>{
 assert.deepEqual(popupAddress('https://accounts.example.com/signin?x=1'),{blank:false,host:'accounts.example.com',path:'/signin?x=1',secure:true});
 assert.equal(popupAddress('http://plain.example/').secure,false);assert.equal(popupAddress('https://site.example/').path,'');assert.equal(popupAddress('about:blank').blank,true);assert.equal(popupAddress('').blank,true);
 assert.equal(popupAddress('https://user:secret@site.example/').host,'site.example','a name before @ is never shown as the site');});

test('sound that starts by itself: where it is let through',()=>{
 assert.equal(autoplay.maySound({url:'https://news.example/'}),false);assert.equal(autoplay.maySound({url:'https://www.youtube.com/watch?v=1'}),true);assert.equal(autoplay.maySound({url:'https://open.spotify.com/'}),true);
 assert.equal(autoplay.maySound({url:'https://notyoutube.com/'}),false,'only the site itself and its own subdomains');assert.equal(autoplay.maySound({url:'https://youtube.com.evil.example/'}),false);
 assert.equal(autoplay.maySound({url:'https://news.example/',decision:'allow'}),true);assert.equal(autoplay.maySound({url:'https://www.youtube.com/',decision:'block'}),false);assert.equal(autoplay.maySound({url:'https://news.example/',on:false}),true);
 assert.equal(autoplay.hostOf('https://www.Example.com/a'),'example.com');assert.equal(autoplay.hostOf('prism-file://abc/x.html'),'');});
test('the sound is held in the window, not by an engine switch',()=>{const main=src('main.cjs'),glue=src('essentials.cjs');
 assert.ok(!/autoplayPolicy/.test(main+glue),'a video may still start silently');assert.match(glue,/setAudioMuted\(!!t\.muted\|\|!!t\.held\)/);});

test('certificate errors: the cause in words',()=>{const at=Date.parse('2027-01-01T00:00:00Z'),now=at/1000,cert={subjectName:'old.example',issuerName:'Some CA',subject:{commonName:'old.example'},issuer:{commonName:'Some CA'},validStart:now-9e6,validExpiry:now-100,fingerprint:'sha256/'+Buffer.from([1,2,3,255]).toString('base64')};
 const expired=certs.describe('net::ERR_CERT_DATE_INVALID',cert,at);assert.equal(expired.kind,'expired');assert.equal(expired.validUntil,(now-100)*1000);assert.equal(expired.issuedTo,'old.example');assert.equal(expired.issuedBy,'Some CA');assert.equal(expired.fingerprint,'01:02:03:FF');
 assert.equal(certs.describe('net::ERR_CERT_DATE_INVALID',{...cert,validStart:now+100,validExpiry:now+9e6},at).kind,'early');
 assert.equal(certs.describe('net::ERR_CERT_COMMON_NAME_INVALID',cert,now).kind,'name');assert.equal(certs.describe('net::ERR_CERT_AUTHORITY_INVALID',cert,now).kind,'authority');
 assert.equal(certs.describe('net::ERR_CERT_AUTHORITY_INVALID',{...cert,issuerName:'old.example',issuer:{commonName:'old.example'}},now).kind,'self');
 assert.equal(certs.describe('net::ERR_CERT_REVOKED',cert,now).kind,'revoked');assert.equal(certs.describe('net::ERR_CERT_WEAK_KEY',cert,now).kind,'other');
 assert.equal(certs.isCertCode(-202),true);assert.equal(certs.isCertCode(-105),false);assert.equal(certs.isCertCode(-3),false);});
test('certificate errors: when there is a way through, and what it covers',()=>{
 assert.equal(certs.canProceed({kind:'self'},false),true);assert.equal(certs.canProceed({kind:'expired'},false),true);
 assert.equal(certs.canProceed({kind:'self'},true),false,'never for a site that insists on a valid certificate');assert.equal(certs.canProceed({kind:'revoked'},false),false);
 const trust=certs.createTrust();assert.equal(trust.allowed('https://a.example/x','sha256/AAA'),false);trust.allow('https://a.example/x','sha256/AAA');
 assert.equal(trust.allowed('https://a.example/other','sha256/AAA'),true,'the whole site, with that certificate');assert.equal(trust.allowed('https://a.example/','sha256/BBB'),false,'a different certificate asks again');
 assert.equal(trust.allowed('https://b.example/','sha256/AAA'),false);assert.equal(trust.allowed('https://a.example:8443/','sha256/AAA'),false);
 assert.equal(trust.unverified('https://a.example/page'),true);assert.equal(trust.unverified('https://b.example/'),false);trust.clear();assert.equal(trust.unverified('https://a.example/'),false);});
test('the certificate page: one sentence per cause, in every language, and no way through where there is none',()=>{
 const info={kind:'expired',error:'net::ERR_CERT_DATE_INVALID',issuedTo:'old.example',issuedBy:'Some CA',validFrom:1600000000000,validUntil:1700000000000,fingerprint:'AA:BB'};
 for(const lang of ['en','tr','es','pt','fr','uk']){const lines=new Set(['expired','early','name','authority','self','revoked','other'].map(kind=>errorPage.certLine({...info,kind},lang)));assert.equal(lines.size,7,lang+' has a sentence for each cause');
  for(const line of lines){assert.ok(line.length>10);assert.ok(!line.includes('—'),'no em-dash');}}
 assert.notEqual(errorPage.certLine(info,'tr'),errorPage.certLine(info,'en'));
 const open=errorPage.renderCertificate({info,url:'https://old.example/',proceed:true}),shut=errorPage.renderCertificate({info:{...info,kind:'revoked'},url:'https://old.example/',proceed:false});
 assert.match(open,/id="prism-proceed"/);assert.match(open,/old\.example/);assert.match(open,/AA:BB/);assert.match(open,/ERR_CERT_DATE_INVALID/);assert.ok(!/id="prism-proceed"/.test(shut));
 const hostile=errorPage.renderCertificate({info:{...info,issuedTo:'<img src=x onerror=alert(1)>'},url:'https://old.example/',proceed:true});assert.ok(!hostile.includes('<img src=x'),'names from a certificate are text');
 assert.doesNotThrow(()=>new Function('return '+errorPage.certificateScript({info,url:'https://old.example/',proceed:true})));});

test('pages on this Mac: what opens, and under which address',()=>{const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'prism-local-')));
 try{const folder=path.join(dir,'Site');fs.mkdirSync(folder);fs.mkdirSync(path.join(dir,'Other'));fs.writeFileSync(path.join(folder,'index.html'),'<h1>hi</h1>');fs.writeFileSync(path.join(folder,'a b.css'),'h1{}');fs.writeFileSync(path.join(dir,'Other','secret.txt'),'no');fs.symlinkSync(path.join(dir,'Other','secret.txt'),path.join(folder,'link.txt'));
  const store=path.join(dir,'local-files.json'),files=local.createLocalFiles({file:store});
  const url=files.grant(path.join(folder,'index.html'));assert.match(url,/^prism-file:\/\/[0-9a-f]{24}\/index\.html$/);assert.equal(files.grant(path.join(folder,'index.html')),url,'the same folder keeps its address');
  assert.equal(files.resolve(url),fs.realpathSync(path.join(folder,'index.html')));assert.equal(files.nameOf(url),'index.html');assert.equal(files.pathOf(url),path.join(folder,'index.html'));
  const key=new URL(url).host;assert.equal(files.resolve(`prism-file://${key}/a%20b.css`),fs.realpathSync(path.join(folder,'a b.css')));
  for(const bad of [`prism-file://${key}/../Other/secret.txt`,`prism-file://${key}/..%2FOther%2Fsecret.txt`,`prism-file://${key}/link.txt`,`prism-file://${key}/`,`prism-file://${'0'.repeat(24)}/index.html`,`prism-file://${key}/missing.html`])assert.ok(!files.resolve(bad),'refused: '+bad);
  assert.equal(files.sameFolder(url,`prism-file://${key}/a%20b.css`),true);assert.equal(files.sameFolder('https://web.example/',url),false);assert.equal(files.sameFolder(url,`prism-file://${'0'.repeat(24)}/x.html`),false);
  assert.equal(files.grant(folder),'','a folder is not a page');assert.equal(files.grant(path.join(folder,'tool.exe')),'');
  if(process.platform!=='win32')assert.equal(fs.statSync(store).mode&0o777,0o600,'the list of opened folders is private to the user');
  const again=local.createLocalFiles({file:store});assert.equal(again.resolve(url),fs.realpathSync(path.join(folder,'index.html')),'addresses survive a restart');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}});
test('pages on this Mac: typed paths, file addresses and kinds of file',()=>{
 assert.equal(local.pathFrom('/Users/me/a.html'),'/Users/me/a.html');assert.equal(local.pathFrom('file:///Users/me/My%20Page.html'),'/Users/me/My Page.html');assert.equal(local.pathFrom('~/a.pdf'),path.join(os.homedir(),'a.pdf'));
 assert.ok(!local.pathFrom('example.com/a'));assert.ok(!local.pathFrom('https://example.com/a.html'));assert.ok(!local.pathFrom('file://server/share/a.html'),'no files from another computer');
 assert.equal(local.openable('/a/b.HTML'),true);assert.equal(local.openable('/a/b.pdf'),true);assert.equal(local.openable('/a/b.app'),false);assert.equal(local.openable('/a/b.command'),false);
 assert.equal(local.typeOf('/a/b.html'),'text/html');assert.equal(local.typeOf('/a/b.pdf'),'application/pdf');assert.equal(local.isLocal('prism-file://abc/x'),true);assert.equal(local.isLocal('file:///x'),false);});
test('pages on this Mac: the answer for a file, a part of it and a missing one',async()=>{const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'prism-local-')));
 try{fs.writeFileSync(path.join(dir,'song.txt'),'0123456789');const files=local.createLocalFiles({file:path.join(dir,'store.json')}),url=files.grant(path.join(dir,'song.txt'));
  const whole=local.respond(files,new Request(url));assert.equal(whole.status,200);assert.equal(whole.headers.get('x-content-type-options'),'nosniff');assert.equal(whole.headers.get('cache-control'),'no-store');assert.equal(await whole.text(),'0123456789');
  const part=local.respond(files,new Request(url,{headers:{range:'bytes=2-5'}}));assert.equal(part.status,206);assert.equal(part.headers.get('content-range'),'bytes 2-5/10');assert.equal(await part.text(),'2345');
  assert.equal(local.respond(files,new Request(url,{headers:{range:'bytes=50-60'}})).status,416);
  const none=local.respond(files,new Request(url.replace('song.txt','gone.txt')));assert.equal(none.type,'error','a missing file fails like a page that could not be reached');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}});
test('Prism never loads a file: address itself',()=>{const glue=src('essentials.cjs');
 assert.ok(!/loadURL\((?:'|"|`)file:/.test(glue));assert.ok(!/loadFile\(/.test(glue));assert.match(glue,/\/\^file:\/i\.test\(url\)\)\{event\.preventDefault\(\)/,'a file: navigation is always stopped');
 assert.ok(!/registerSchemesAsPrivileged/.test(glue+src('local-files.cjs')),'the address for local pages gets no special powers');});

test('bookmarks export as the file every browser imports',()=>{
 const list=[{id:'1',title:'Fav & <Co>',url:'https://fav.example/?a=1&b=2',favorite:true},{id:'2',title:'Pinned',url:'https://pinned.example/'},{id:'3',title:'In folder',url:'https://folder.example/',folder:'Work "A"'},{id:'4',title:'Script',url:'javascript:alert(1)'},{id:'5',title:'',url:'https://untitled.example/'}];
 const html=bookmarks.exportHTML(list,['Work "A"','Empty'],{now:1700000000000});
 assert.match(html,/^<!DOCTYPE NETSCAPE-Bookmark-file-1>/);assert.match(html,/PERSONAL_TOOLBAR_FOLDER="true"/);assert.match(html,/<A HREF="https:\/\/fav\.example\/\?a=1&amp;b=2"[^>]*>Fav &amp; &lt;Co&gt;<\/A>/);
 assert.match(html,/<H3[^>]*>Work &quot;A&quot;<\/H3>/);assert.ok(!html.includes('javascript:'),'only web addresses are written');assert.match(html,/>untitled\.example<\/A>|>https:\/\/untitled\.example\/<\/A>/);
 assert.equal(bookmarks.count(list,[]),4);assert.equal(bookmarks.count([],[]),0);
 const back=require('../src/browser-migrate.cjs');if(typeof back.parseBookmarksHTML==='function'){const read=back.parseBookmarksHTML(html);assert.ok(read.some(b=>b.url==='https://pinned.example/'));}});

test('a site that only tried a pop-up or sound is not kept in a list',()=>{let saved=null;
 const p=createPermissions({load:[{origin:'https://old.example',permission:'popups',decision:'ask'},{origin:'https://ok.example',permission:'popups',decision:'allow'}],save:rows=>{saved=rows;},tabFor:()=>null,prompt:async()=>'allow'});
 assert.deepEqual(p.rows().map(r=>r.origin),['https://ok.example']);assert.equal(p.decision('https://ok.example','popups'),'allow');assert.equal(p.decision('https://new.example','popups'),'ask');
 assert.equal(p.noted('https://new.example','autoplay'),true);assert.equal(saved,null,'nothing is written');assert.deepEqual(p.forSite('https://new.example').map(x=>x.permission),['camera','microphone','autoplay'],'but the site’s own settings offer the choice');
 p.set('https://new.example','autoplay','allow');assert.equal(saved.length,2);p.set('https://new.example','autoplay','ask');assert.equal(saved.length,1,'back to the ordinary rule leaves no trace');assert.ok(p.forSite('https://new.example').some(x=>x.permission==='autoplay'));
 p.set('https://new.example','popups','block');assert.equal(p.noted('https://new.example','popups'),false);});

function menu(params,extra={}){const calls=[],wc={isDestroyed:()=>false,focus(){},replaceMisspelling:w=>calls.push(['replace',w]),session:{addWordToSpellCheckerDictionary:w=>calls.push(['learn',w])},navigationHistory:{canGoBack:()=>false,canGoForward:()=>false}};
 return {calls,items:pageMenu({wc,params,clipboard:{writeText(){}},openTab(){},...extra})};}
test('the page menu: Add to Dictionary and View Page Source',()=>{
 const word=menu({misspelledWord:'teh',dictionarySuggestions:['the','ten'],isEditable:true,editFlags:{canPaste:true},inputFieldType:'plainText'});
 const labels=word.items.map(i=>i.label);assert.ok(labels.includes('the'));assert.ok(labels.includes('Add to Dictionary'));word.items.find(i=>i.label==='Add to Dictionary').click();assert.deepEqual(word.calls,[['learn','teh']]);
 assert.ok(menu({misspelledWord:'xqzt',dictionarySuggestions:[],isEditable:true,editFlags:{},inputFieldType:'plainText'}).items.some(i=>i.label==='Add to Dictionary'),'also when there is nothing to suggest');
 assert.ok(!menu({misspelledWord:'hunter2',dictionarySuggestions:[],isEditable:true,editFlags:{},inputFieldType:'password'}).items.some(i=>i.label==='Add to Dictionary'),'never from a password field');
 let asked=0;const page=menu({},{viewSource:()=>{asked++;},inspect(){}}),names=page.items.map(i=>i.label);
 assert.ok(names.includes('View Page Source'));assert.ok(names.indexOf('View Page Source')<names.indexOf('Inspect Element'));page.items.find(i=>i.label==='View Page Source').click();assert.equal(asked,1);
 assert.ok(!menu({},{inspect(){}}).items.some(i=>i.label==='View Page Source'),'not on pages without a source to show');
 assert.ok(!menu({selectionText:'words'},{viewSource(){},inspect(){}}).items.some(i=>i.label==='View Page Source'),'kept out of the way of a selection');});

test('the new commands, their keys and their names',()=>{const by=id=>COMMANDS.find(c=>c.id===id);
 assert.deepEqual(by('open-file'),{id:'open-file',label:'Open File…',menu:'File',key:'CmdOrCtrl+O'});assert.deepEqual(by('view-source'),{id:'view-source',label:'View Page Source',menu:'View',key:'CmdOrCtrl+Alt+U'});assert.equal(by('bookmarks').label,'Show All Bookmarks');assert.equal(by('lens-window').label,'New Window');
 const keys=COMMANDS.map(c=>c.key).filter(Boolean);assert.equal(new Set(keys).size,keys.length,'no two commands share a key');assert.ok(RESERVED.includes('CmdOrCtrl+Shift+W'),'Close Window keeps ⇧⌘W');
 const main=src('main.cjs');assert.match(main,/label:'Close Window',id:'close-window',accelerator:'CmdOrCtrl\+Shift\+W'/);assert.ok(!/New Lens Window/.test(main));});
test('every new sentence is in all six languages',()=>{
 const used=new Set();for(const file of ['essentials.cjs','essentials-ui.js','peek.js']){const text=src(file);
  for(const m of text.matchAll(/(?:\bt|menuLabel)\((['"])((?:(?!\1).)+)\1\)/g))used.add(m[2]);for(const m of text.matchAll(/(?:error|message|label|button):'((?:[^'\\]|\\.)+)'/g))used.add(m[1].replace(/\\'/g,"'"));}
 for(const own of ['Block pop-ups','Block auto-play sound','Pop-ups','Auto-play sound','Mute Tab','Unmute Tab','Close Window','New Window','Open File…','View Page Source','Show All Bookmarks','Export Bookmarks…','Add to Dictionary','Connection isn’t secure','Connection isn’t verified','Local page','Show in Finder','No bookmarks yet','No matches','Private does not show bookmarks','Search bookmarks','Not secure','Blank page','Pop-up blocked','Stops windows that open without a click. You can allow a site from its site settings.','Videos can play silently until you click. Video sites such as YouTube are allowed.'])used.add(own);
 const missing=[];for(const key of used){if(key.length<3||/^[a-z-]+$/.test(key)||/\$\{/.test(key))continue;for(const lang of ['tr','es','pt','fr','uk']){const said=translate(lang,key);if(!said||said===key)missing.push(lang+': '+key);}}
 // (Portuguese says “Pop-ups” too.)
 assert.deepEqual(missing.filter(m=>m!=='pt: Pop-ups'),[]);});
