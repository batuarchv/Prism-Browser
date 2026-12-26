// 0.1 Beta, before the first Developer ID build: activeTab extensions are asked before they get every site, the Plugin
// helper (Widevine) keeps the entitlements it needs under the hardened runtime, Electron's run-as-Node fuses are turned
// off, tpws runs without Prism as Node, and a tpws left over from a crash is stopped.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const access=require('../src/extension-site-access.cjs');
const root=path.join(__dirname,'..');

test('an activeTab extension gets every site only when allowed, and loses access Prism gave it silently before',()=>{
 const mv3={manifest_version:3,permissions:['activeTab','storage'],host_permissions:['https://*.cosmos.so/*']};
 assert.equal(access.need(mv3,{own:true}),'grant');assert.equal(access.need(mv3,{own:true,decision:'allow'}),'grant');
 assert.equal(access.need(mv3,{own:true,decision:'deny'}),null);assert.equal(access.need(mv3,{own:false}),null,'only Prism’s own copies are changed');
 assert.equal(access.need({...mv3,host_permissions:['<all_urls>']},{own:true}),null,'already has every site by its own manifest');
 assert.equal(access.need({manifest_version:3,permissions:['storage']},{own:true}),null);
 const marked={...mv3,host_permissions:['https://*.cosmos.so/*','<all_urls>'],[access.MARK]:true};
 assert.equal(access.need(marked,{own:true}),'revoke','granted silently before 0.1 Beta: asked, and taken away unless allowed');
 assert.equal(access.need(marked,{own:true,decision:'deny'}),'revoke');assert.equal(access.need(marked,{own:true,decision:'allow'}),null);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'site-access-'));fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(mv3));
 assert.equal(access.writeHosts(dir,true),true);let m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
 assert.deepEqual(m.host_permissions,['https://*.cosmos.so/*','<all_urls>']);assert.equal(m[access.MARK],true);assert.equal(access.writeHosts(dir,true),false);
 assert.equal(access.writeHosts(dir,false),true);m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
 assert.deepEqual(m.host_permissions,['https://*.cosmos.so/*']);assert.equal(m[access.MARK],undefined);
 const mv2=path.join(dir,'mv2');fs.mkdirSync(mv2);fs.writeFileSync(path.join(mv2,'manifest.json'),JSON.stringify({manifest_version:2,permissions:['activeTab']}));
 access.writeHosts(mv2,true);assert.deepEqual(JSON.parse(fs.readFileSync(path.join(mv2,'manifest.json'),'utf8')).permissions,['activeTab','<all_urls>']);
});

test('the answer is kept in settings, by extension id',()=>{
 const {normalizeSettings}=require('../src/settings.cjs');const id='mgjneceglphcpbbfbhjplkpgfapebmdg';
 assert.deepEqual(normalizeSettings({extensionSiteAccess:{[id]:'deny','bad id':'allow',bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb:'maybe'}}).extensionSiteAccess,{[id]:'deny'});
 assert.deepEqual(normalizeSettings({}).extensionSiteAccess,{});
});

test('the Widevine helper is signed with library validation off, nothing else is',()=>{
 const {entitlementsFor}=require('../scripts/sign-mac.cjs');const fw='/tmp/Prism.app/Contents/Frameworks/';
 const plugin=entitlementsFor(fw+'Prism Helper (Plugin).app');assert.match(plugin,/entitlements-plugin\.plist$/);
 assert.equal(entitlementsFor(fw+'Prism Helper (Plugin).app/Contents/MacOS/Prism Helper (Plugin)'),plugin);
 for(const other of ['/tmp/Prism.app',fw+'Prism Helper (Renderer).app',fw+'Prism Helper (GPU).app',fw+'Prism Helper.app'])assert.match(entitlementsFor(other),/mac\/entitlements\.plist$/);
 const pluginText=fs.readFileSync(plugin,'utf8'),appText=fs.readFileSync(path.join(root,'scripts/mac/entitlements.plist'),'utf8');
 for(const key of ['allow-jit','allow-unsigned-executable-memory','disable-library-validation'])assert.ok(pluginText.includes('com.apple.security.cs.'+key+'</key><true/>'),key);
 assert.ok(!appText.includes('disable-library-validation'),'the app itself keeps library validation');
});

test('release builds turn the run-as-Node fuses off and Prism no longer needs them',()=>{
 const pack=fs.readFileSync(path.join(root,'scripts/package.cjs'),'utf8');
 for(const fuse of ['RunAsNode','EnableNodeOptionsEnvironmentVariable','EnableNodeCliInspectArguments'])assert.ok(pack.includes('FuseV1Options.'+fuse),fuse);
 assert.ok(require('../package.json').devDependencies['@electron/fuses']);
 for(const fuse of ['EnableCookieEncryption','EnableEmbeddedAsarIntegrityValidation','OnlyLoadAppFromAsar','GrantFileProtocolExtraPrivileges','LoadBrowserProcessSpecificV8Snapshot'])assert.ok(pack.includes('FuseV1Options.'+fuse),fuse+': castLabs EVS signs only its fixed fuse set');
 for(const file of fs.readdirSync(path.join(root,'src')).filter(f=>/\.(c?js)$/.test(f)))
  assert.ok(!/ELECTRON_RUN_AS_NODE:\s*'1'/.test(fs.readFileSync(path.join(root,'src',file),'utf8')),file+' runs Prism as Node');
 assert.ok(!fs.existsSync(path.join(root,'src/zapret-runner.cjs')));
});

test('tpws starts as a plain child process, and one left over from a crash is stopped',async t=>{
 const {PrivateNetwork,reapStale}=require('../src/private-network.cjs');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tpws-'));
 // A stand-in tpws: a shell script that answers the SOCKS5 greeting would need a server, so check start-up via the pid file only.
 const pidFile=path.join(dir,'tpws.pid'),helper=path.join(dir,'tpws');
 fs.writeFileSync(helper,'#!/bin/sh\nexec sleep 30\n',{mode:0o755});
 const session={webRequest:{onBeforeRequest(){}},closeAllConnections:async()=>{},setProxy:async()=>{}};
 const n=new PrivateNetwork({session,helper,pidFile,gate:false});
 await assert.rejects(n.setMode('zapret','plain'),/did not become ready/);
 assert.ok(!fs.existsSync(pidFile),'a helper Prism stopped itself leaves no pid file');
 const {spawn}=require('node:child_process');const orphan=spawn(helper,[],{stdio:'ignore'});t.after(()=>{try{orphan.kill('SIGKILL');}catch{}});
 fs.writeFileSync(pidFile,JSON.stringify({pid:orphan.pid,exe:helper}));
 const exited=new Promise(r=>orphan.once('exit',r));
 assert.equal(reapStale(pidFile,()=>'tpws\n'),true);await exited;assert.ok(!fs.existsSync(pidFile));
 const other=spawn('sleep',['30'],{stdio:'ignore'});t.after(()=>{try{other.kill('SIGKILL');}catch{}});
 fs.writeFileSync(pidFile,JSON.stringify({pid:other.pid,exe:helper}));assert.equal(reapStale(pidFile,()=>'sleep\n'),false,'a process that is not tpws is left alone');
 assert.equal(reapStale(path.join(dir,'missing.pid')),false);
});
