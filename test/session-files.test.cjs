const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url');
const files=require('../src/session-files.cjs');
const SRC=path.join(__dirname,'..','src'),at=name=>pathToFileURL(path.join(SRC,name)).href;

test('Reader’s page and the files it names are the only files a browsing session hands out',()=>{
 for(const name of files.OWN){assert.equal(files.ownFile(at(name)),path.join(SRC,name),name);assert.ok(fs.existsSync(path.join(SRC,name)),name+' is there');}
 assert.equal(files.ownFile(at('reader.html')+'?x=1#top'),path.join(SRC,'reader.html'),'a question or a place on the page changes nothing');
 // Prism's own window, its program, the project and the computer's files stay out of reach.
 for(const name of ['index.html','main.cjs','settings.html','surface-preload.cjs','gesture-preload.cjs','../package.json','../CHANGELOG.md'])assert.equal(files.ownFile(at(name)),'',name);
 for(const address of ['file:///etc/hosts','file:///etc/passwd','file:///','file:///tmp/reader.html','file:///reader.html',at('reader.html').replace('/src/','/src/../src/../')+'/../../package.json',
  at('reader.html')+'/../main.cjs',at('reader.html').replace('reader.html','READER.HTML%00'),at('').replace(/\/?$/,'/')+'%2e%2e/package.json',at('').replace(/\/?$/,'/')+'reader.html%2F..%2Fmain.cjs',
  'file://elsewhere'+path.join(SRC,'reader.html'),'https://example.com/reader.html','prism-notes://release','chrome-extension://'+'a'.repeat(32)+'/reader.html','reader.html','',null,undefined,{},42])
  assert.equal(files.ownFile(address),'',String(address));
 // Another folder with a file of the same name is not Prism's.
 assert.equal(files.ownFile(pathToFileURL(path.join(os.tmpdir(),'src','reader.html')).href),'');
 // A path that only ends up at the page by climbing around still names the page itself, nothing else.
 assert.equal(files.ownFile(at('reader.html').replace('/reader.html','/../src/reader.html')),path.join(SRC,'reader.html'));});

test('the list is what Reader’s page loads: nothing missing, nothing extra',()=>{
 const html=fs.readFileSync(path.join(SRC,'reader.html'),'utf8');
 const named=[...html.matchAll(/<(?:script|link|img|iframe|source|audio|video|object|embed)\b[^>]*?\b(?:src|href|data)\s*=\s*["']?([^"'\s>]+)/gi)].map(m=>m[1]);
 assert.ok(named.length>=5,'the page names its files');
 for(const name of named)assert.ok(files.OWN.includes(name),name+' is loaded by reader.html and has to be in the list of session-files.cjs');
 assert.deepEqual([...files.OWN].sort(),['reader.html',...named].sort());
 // Its stylesheet and scripts pull in no further file, so the list is complete.
 for(const name of files.OWN.filter(n=>n.endsWith('.css')))assert.doesNotMatch(fs.readFileSync(path.join(SRC,name),'utf8'),/@import|url\(/,name);
 for(const name of files.OWN.filter(n=>n.endsWith('.js')))assert.doesNotMatch(fs.readFileSync(path.join(SRC,name),'utf8'),/\bimport\s*\(|importScripts|new Worker|createElement\(['"](?:script|link|iframe)['"]\)/,name);});

test('the session answers with the file for Reader and with a failure for the rest',async()=>{
 let handler=null;const ses={protocol:{handle:(scheme,h)=>{assert.equal(scheme,'file');handler=h;}}};files.refuseFiles(ses);assert.equal(typeof handler,'function');
 const ask=(url,method='GET')=>handler({url,method,headers:new Headers()});
 for(const [name,type] of [['reader.html','text/html; charset=utf-8'],['reader.css','text/css; charset=utf-8'],['reader.js','text/javascript; charset=utf-8']]){
  const response=await ask(at(name));assert.equal(response.status,200,name);assert.equal(response.headers.get('content-type'),type);assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  assert.equal(Buffer.from(await response.arrayBuffer()).toString('utf8'),fs.readFileSync(path.join(SRC,name),'utf8'),name+' arrives whole');}
 const head=await ask(at('reader.html'),'HEAD');assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);
 for(const [url,method] of [['file:///etc/hosts'],[at('index.html')],[at('main.cjs')],[at('../package.json')],[at('reader.html'),'POST'],[at('reader.html'),'PUT'],['file:///nowhere/reader.html']])
  assert.equal((await ask(url,method)).type,'error',(method||'GET')+' '+url);
 // A file that is on the list and missing is a failure too, never an exception.
 assert.equal((await files.answer({url:pathToFileURL(path.join(os.tmpdir(),'nothing-here','reader.html')).href,method:'GET'},path.join(os.tmpdir(),'nothing-here'))).type,'error');
 // A session that can't take the rule says so and the app goes on.
 const errors=[],was=console.error;console.error=(...a)=>errors.push(a.join(' '));try{files.refuseFiles({protocol:{handle(){throw Error('taken');}}});}finally{console.error=was;}
 assert.match(errors.join('\n'),/file addresses.*taken/);});

test('every session that holds tabs gets the rule, and Reader is why it has a list',()=>{
 const main=fs.readFileSync(path.join(SRC,'main.cjs'),'utf8'),reader=fs.readFileSync(path.join(SRC,'reader.cjs'),'utf8');
 assert.match(main,/function registerGestures\(ses\)\{require\('\.\/session-files\.cjs'\)\.refuseFiles\(ses\);/);
 // Reader's view is made in the tab's own session and loads its page from a file there.
 assert.match(reader,/makeView\(wc\.session\)/);assert.match(reader,/webPreferences:\{[^}]*\bsession\b[^}]*\}/);assert.match(reader,/loadFile\(surfaces\.page\('reader\.html'\)\)/);});
