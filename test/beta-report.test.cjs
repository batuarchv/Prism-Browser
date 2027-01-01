const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{EventEmitter}=require('node:events');
const {createBetaReport,scrub,issueURL,versionLine}=require('../src/beta-report.cjs');
function fakes(){const app=new EventEmitter();const dumps=fs.mkdtempSync(path.join(os.tmpdir(),'dumps-'));app.getPath=()=>dumps;const opened=[],shown=[];let answer=0;
 const electron={crashReporter:{start(){app.started=true;}},shell:{openExternal:async u=>opened.push(u),showItemInFolder:f=>shown.push(f)},dialog:{showMessageBox:async()=>({response:answer})}};
 return {app,electron,opened,shown,dumps,setAnswer:a=>{answer=a;}};}
const pkg={version:'0.70.0',displayVersion:'0.1 Beta'};
test('scrub removes addresses, home paths and emails',()=>{assert.strictEqual(scrub('failed https://bank.example/x?a=1 at /Users/batu/Library mail a.b@c.com'),'failed <url> at ~/Library mail <email>');});
test('version line shows the beta name and the build',()=>{assert.strictEqual(versionLine(pkg,{electron:'45.2.1',chrome:'156'}),'0.1 Beta (build 0.70.0) · Electron 45.2.1 · Chromium 156');});
test('issue URL fills the bug form and stays under the limit',()=>{const u=new URL(issueURL('o/r',{version:'v',extra:'head\n\n'+'x'.repeat(200)+'\n'.repeat(1)+Array.from({length:400},(_,i)=>'line '+i+' '+'y'.repeat(30)).join('\n')}));assert.strictEqual(u.searchParams.get('template'),'bug_report.yml');assert.ok(u.href.length<=7000);assert.match(u.searchParams.get('extra'),/line 399/);});
test('a normal quit is not reported; a missing quit is offered once',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'beta-'));
 let f=fakes();let r=createBetaReport({app:f.app,dir,pkg,electron:f.electron,platformVersion:()=>'macOS 27.0'});r.start();assert.ok(f.app.started);f.app.emit('will-quit');
 f=fakes();r=createBetaReport({app:f.app,dir,pkg,electron:f.electron,platformVersion:()=>'macOS 27.0'});r.start();assert.strictEqual(await r.offerAfterCrash({}),false);
 // no will-quit: next launch sees the marker
 f.app.emit('render-process-gone',{}, {}, {reason:'crashed',exitCode:11});
 fs.writeFileSync(path.join(f.dumps,'a.dmp'),'x');
 const g=fakes();fs.writeFileSync(path.join(g.dumps,'b.dmp'),'x');r=createBetaReport({app:g.app,dir,pkg,electron:g.electron,platformVersion:()=>'macOS 27.0'});r.start();
 const seen=await r.offerAfterCrash({});assert.strictEqual(seen.version,'0.70.0');assert.strictEqual(g.opened.length,1);assert.strictEqual(g.shown.length,0,'reporting does not bring the crash file up');
 const u=new URL(g.opened[0]);assert.strictEqual(u.searchParams.get('os'),'macOS 27.0 · '+os.arch());assert.match(u.searchParams.get('extra'),/Page process gone: crashed \(exit 11\)/);assert.doesNotMatch(g.opened[0],/bank/);
 // The crash file is a piece of memory and an issue is public: the report says one exists and never asks for it.
 assert.match(u.searchParams.get('extra'),/crash file was kept on the Mac\. It is not attached/);assert.doesNotMatch(u.searchParams.get('extra'),/drag|attach it|upload/i);
 assert.strictEqual(await r.offerAfterCrash({}),false);
 // Show Crash File only shows it in Finder.
 const h=fakes();fs.writeFileSync(path.join(h.dumps,'c.dmp'),'x');r=createBetaReport({app:h.app,dir,pkg,electron:h.electron,platformVersion:()=>'macOS 27.0'});r.start();
 const again=createBetaReport({app:Object.assign(fakes().app,{getPath:()=>h.dumps}),dir,pkg,electron:h.electron,platformVersion:()=>'macOS 27.0'});again.start();h.setAnswer(1);
 assert.ok(await again.offerAfterCrash({}));assert.strictEqual(h.opened.length,0);assert.strictEqual(h.shown.length,1);
 assert.doesNotMatch(fs.readFileSync(path.join(__dirname,'../.github/ISSUE_TEMPLATE/bug_report.yml'),'utf8'),/DiagnosticReports|crash reports from/);});
test('Report a Problem opens GitHub only after Continue',async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'beta-'));const f=fakes();const r=createBetaReport({app:f.app,dir,pkg,electron:f.electron,platformVersion:()=>'macOS 27.0'});f.setAnswer(1);await r.reportProblem({});assert.strictEqual(f.opened.length,0);f.setAnswer(0);await r.reportProblem({});assert.match(f.opened[0],/^https:\/\/github\.com\/batuarchv\/Prism-Browser\/issues\/new\?template=bug_report\.yml/);});

test('an update ends with app.exit(0): not reported as a crash, and What\'s New does not wait',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'beta-report-exit-'));try{
 let f=fakes(),exited=null;f.app.exit=code=>{exited=code;};let r=createBetaReport({app:f.app,dir,pkg,electron:f.electron,platformVersion:()=>'macOS 27.0'});r.start();
 f.app.exit(0);assert.strictEqual(exited,0);
 f=fakes();r=createBetaReport({app:f.app,dir,pkg,electron:f.electron,platformVersion:()=>'macOS 27.0'});r.start();
 assert.strictEqual(r.crashedLastTime,null);assert.strictEqual(await r.offerAfterCrash({}),false);await r.afterCrashOffer();
 // a real crash: What's New waits for the answer
 f=fakes();r=createBetaReport({app:f.app,dir,pkg,electron:f.electron,platformVersion:()=>'macOS 27.0'});r.start();f.setAnswer(1);
 let after=false;const waited=r.afterCrashOffer().then(()=>{after=true;});await new Promise(s=>setTimeout(s,5));assert.strictEqual(after,false,'waits while the crash question is pending');
 await r.offerAfterCrash({});await waited;assert.strictEqual(after,true);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}});
