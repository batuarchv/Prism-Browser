// 0.1 Beta: crash reports and Report a Problem, with nothing sent unless the person chooses to.
// How: Electron's crashReporter writes minidumps to the crashDumps folder and never uploads them. A "running" marker is
// written at launch and removed on a normal quit, so a launch that finds it knows the last session ended unexpectedly.
// Renderer and helper process deaths go to a small log (reason and exit code only, never URLs or titles). After an
// unexpected quit Prism offers to open a GitHub issue filled in with versions, macOS and the last log lines; the person
// sees and edits everything on GitHub before sending. The crash file itself stays on the Mac and the report never asks
// for it: a minidump is a piece of the app's memory, so it can hold parts of open pages, and an issue is public.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const MAX_LOG=40,ISSUE_URL_MAX=7000;
// Removes anything that could identify what someone was browsing: addresses, file paths under the home folder, emails.
function scrub(text){return String(text||'').replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'")]+/gi,'<url>').replace(/\/Users\/[^/\s]+/g,'~').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g,'<email>').slice(0,300);}
function displayVersion(pkg){return pkg.displayVersion||pkg.version;}
function versionLine(pkg,versions=process.versions){const shown=displayVersion(pkg);return (shown===pkg.version?shown:shown+' (build '+pkg.version+')')+' · Electron '+versions.electron+' · Chromium '+versions.chrome;}
function macOSVersion(){try{return 'macOS '+require('node:child_process').execFileSync('/usr/bin/sw_vers',['-productVersion'],{encoding:'utf8',timeout:2000}).trim();}catch{return os.type()+' '+os.release();}}
// GitHub issue forms take field values from the query string by field id (bug_report.yml: version, os, steps, result, extra).
function issueURL(repository,fields){
 const u=new URL('https://github.com/'+repository+'/issues/new');u.searchParams.set('template','bug_report.yml');
 for(const [k,v] of Object.entries(fields))if(v)u.searchParams.set(k,v);
 // Long logs are cut from the top so the newest lines survive GitHub's URL limit.
 while(u.href.length>ISSUE_URL_MAX&&u.searchParams.get('extra')){const lines=u.searchParams.get('extra').split('\n');if(lines.length<=3){u.searchParams.delete('extra');break;}lines.splice(2,1);u.searchParams.set('extra',lines.join('\n'));}
 return u.href;}
function createBetaReport({app,dir,pkg,repository='batuarchv/Prism-Browser',electron=require('electron'),platformVersion=macOSVersion}){
 let offered,waiting=false;const offerDone=new Promise(resolve=>{offered=resolve;});
 const marker=path.join(dir,'running.json'),logFile=path.join(dir,'problem-log.json');let log=[],crashedLastTime=null;
 function read(){try{log=JSON.parse(fs.readFileSync(logFile,'utf8')).filter(x=>x&&typeof x.text==='string').slice(-MAX_LOG);}catch{log=[];}}
 function write(){try{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(logFile,JSON.stringify(log),{mode:0o600});}catch{}}
 function note(text){log.push({at:new Date().toISOString(),text:scrub(text)});log=log.slice(-MAX_LOG);write();}
 function newestDump(){try{const root=app.getPath('crashDumps'),files=[];const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(e.name.endsWith('.dmp'))files.push({f,t:fs.statSync(f).mtimeMs});}};walk(root);return files.sort((a,b)=>b.t-a.t)[0]||null;}catch{return null;}}
 function start(){
  try{electron.crashReporter.start({uploadToServer:false,compress:true,productName:'Prism',ignoreSystemCrashHandler:false});}catch(error){console.warn('[Prism] crash reporter: '+error.message);}
  read();
  try{const last=JSON.parse(fs.readFileSync(marker,'utf8'));if(last?.version)crashedLastTime={version:last.version,started:last.started};}catch{}
  waiting=!!crashedLastTime;
  if(crashedLastTime)note('Previous session ended unexpectedly (started '+crashedLastTime.started+', version '+crashedLastTime.version+')');
  try{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(marker,JSON.stringify({version:pkg.version,started:new Date().toISOString(),pid:process.pid}),{mode:0o600});}catch{}
  const ended=()=>{try{fs.rmSync(marker,{force:true});}catch{}};app.on('will-quit',ended);
  // Installing an update (and the quit timeout) ends Prism with app.exit(0), which skips will-quit, so every update
  // used to leave the marker behind and the next launch claimed Prism had quit unexpectedly. A code-0 exit is a quit.
  if(typeof app.exit==='function'){const exit=app.exit.bind(app);app.exit=(code=0)=>{if(!code)ended();exit(code);};}
  app.on('render-process-gone',(_e,_wc,d)=>{if(d?.reason&&d.reason!=='clean-exit')note('Page process gone: '+d.reason+' (exit '+d.exitCode+')');});
  app.on('child-process-gone',(_e,d)=>{if(d?.reason&&d.reason!=='clean-exit')note((d.type||'helper')+' process gone: '+d.reason+(d.name?' ('+d.name+')':'')+' exit '+d.exitCode);});
  process.on('uncaughtExceptionMonitor',error=>note('Error: '+(error?.message||error)));
  process.on('unhandledRejection',error=>note('Unhandled: '+(error?.message||error)));}
 function environment(){return {version:versionLine(pkg),os:platformVersion()+' · '+os.arch()};}
 function logText(){return log.length?'Recent events (no addresses or page titles):\n'+log.slice(-15).map(x=>x.at.slice(0,19).replace('T',' ')+'  '+x.text).join('\n'):'';}
 function reportURL({crash=false,dump=false}={}){const env=environment();return issueURL(repository,{version:env.version,os:env.os,title:crash?'Prism quit unexpectedly':'',extra:(crash?'Prism quit unexpectedly.'+(dump?' A crash file was kept on the Mac. It is not attached, because it can hold parts of the pages that were open.':'')+'\n\n':'')+logText()});}
 async function open(url){await electron.shell.openExternal(url);}
 // Help → Report a Problem…
 async function reportProblem(parent){
  const r=await electron.dialog.showMessageBox(parent,{type:'info',buttons:['Continue on GitHub','Cancel'],defaultId:0,cancelId:1,message:'Report a problem',detail:'GitHub opens with your Prism version, macOS version and a short list of recent errors filled in. It never includes the sites you visit. You can read and change everything before you send it.'});
  if(r.response===0)await open(reportURL());}
 // Once per unexpected quit, after the window is up.
 async function offerAfterCrash(parent){try{return await askAfterCrash(parent);}finally{waiting=false;offered();}}
 async function askAfterCrash(parent){
  if(!crashedLastTime)return false;const seen=crashedLastTime;crashedLastTime=null;
  const recent=newestDump(),dump=recent&&recent.t>=Date.parse(seen.started)-1000?recent:null,buttons=dump?['Report…','Show Crash File','Not Now']:['Report…','Not Now'];
  const r=await electron.dialog.showMessageBox(parent,{type:'warning',buttons,defaultId:0,cancelId:buttons.length-1,message:'Prism quit unexpectedly',detail:'Telling us helps fix it. Nothing is sent unless you choose Report, and you see the report on GitHub before sending it. '+(dump?'The crash file stays on your Mac: it can hold parts of the pages that were open, so keep it out of the report. ':'')+'Your tabs are back as you left them.'});
  if(r.response===0)await open(reportURL({crash:true,dump:!!dump}));
  else if(dump&&r.response===1)electron.shell.showItemInFolder(dump.f);
  return seen;}
 // The next launch dialog (What's New) waits until the crash question has been answered, so they never stack.
 function afterCrashOffer(){return waiting?offerDone:Promise.resolve();}
 return {start,note,reportProblem,offerAfterCrash,afterCrashOffer,reportURL,get crashedLastTime(){return crashedLastTime;}};}
module.exports={createBetaReport,scrub,issueURL,versionLine,displayVersion};
