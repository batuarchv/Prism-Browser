// Beta updates: pinned Ed25519 signature + archive hash. Sources are the local feed directory and, when configured, one GitHub repository's releases.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
// Electron treats app.asar as a virtual directory; removal must use the real filesystem.
const disk=process.versions.electron?require('original-fs'):fs;
const {execFile,spawn}=require('node:child_process'),{promisify}=require('node:util');const exec=promisify(execFile);
const {parse}=require('./signing-status.cjs');
const DEVELOPER_ID='=anchor apple generic and certificate 1[field.1.2.840.113635.100.6.2.6] exists and certificate leaf[field.1.2.840.113635.100.6.1.13] exists';
const verifyArgs=(app,developerID)=>['--verify','--deep','--strict',...(developerID?['-R',DEVELOPER_ID]:[]),app];
// The local feed path may start with ~ so the config holds no user name.
function feedDirectory(dir){return typeof dir==='string'&&dir.startsWith('~/')?path.join(require('node:os').homedir(),dir.slice(2)):dir;}
function newer(a,b){const parse=v=>/^\d+\.\d+\.\d+$/.test(v||'')?v.split('.').map(Number):null;const x=parse(a),y=parse(b);if(!x||!y)return false;for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]>y[i];}return false;}
function verifyManifest(envelope,key,current){
 if(typeof envelope?.payload!=='string'||envelope.payload.length>4096||typeof envelope.signature!=='string'||!crypto.verify(null,Buffer.from(envelope.payload),key,Buffer.from(envelope.signature,'base64')))throw Error('Local update signature is invalid.');
 const m=JSON.parse(envelope.payload);if(m.bundleID!=='local.prism.browser'||m.arch!=='arm64'||!/^Prism-Electron-\d+\.\d+\.\d+\.zip$/.test(m.file)||! /^[a-f0-9]{64}$/.test(m.sha256)||!Number.isSafeInteger(m.size)||m.size<1||m.size>1024**3)throw Error('Invalid local update manifest.');
 return newer(m.version,current)?m:null;
}
async function digest(file){const hash=crypto.createHash('sha256');for await(const chunk of fs.createReadStream(file))hash.update(chunk);return hash.digest('hex');}
function createLocalUpdater({app,config,onChange=()=>{},fetch,platform=process.platform}){
 const localFeed=path.isAbsolute(feedDirectory(config.directory)||'')?feedDirectory(config.directory):null;
 let github=null;try{if(config.github?.enabled===true)github=require('./github-update-source.cjs').createGitHubSource({repository:config.github.repository,...(fetch?{fetch}:{})});}catch{}
 const enabled=app.isPackaged&&platform==='darwin'&&config.enabled===true&&!!config.publicKey&&(!!localFeed||!!github);
 let status=enabled?'idle':'setup-required',version=null,busy=false,latest=null,timer=null;
 const failure=path.join(app.getPath('userData'),'local-update-failed-version'),transaction=path.join(app.getPath('userData'),'local-update-transaction.json');
 // GitHub downloads wait here, with their signed manifest, until the next launch or "Restart and install".
 const downloads=path.join(app.getPath('userData'),'updates'),pending=path.join(downloads,'pending.json');
 function snapshot(){return {status,configured:enabled,channel:'beta',source:github?'github':'local',repository:github?.repository||null,currentVersion:app.getVersion(),version,displayVersion:typeof latest?.displayVersion==='string'?latest.displayVersion.slice(0,40):version};}
 async function readManifest(file){if((await fs.promises.stat(file)).size>8192)throw Error('Oversized update manifest.');return JSON.parse(await fs.promises.readFile(file,'utf8'));}
 async function downloaded(){if(!fs.existsSync(pending))return null;try{const m=verifyManifest(await readManifest(pending),config.publicKey,app.getVersion()),archive=m&&path.join(downloads,m.file);if(m&&fs.existsSync(archive)&&(await fs.promises.stat(archive)).size===m.size)return {...m,archive};}catch{}await disk.promises.rm(downloads,{recursive:true,force:true}).catch(()=>{});return null;}
 function change(s){status=s;onChange();}
 // Collects every valid newer manifest and keeps the newest. A source that fails or is tampered with contributes nothing.
 async function check({network=true}={}){if(!enabled||busy)return snapshot();busy=true;change('checking');let failed=false,replacing=false;const found=[];
  try{
   if(localFeed){try{const file=path.join(localFeed,'latest.json');if(fs.existsSync(file)){const m=verifyManifest(await readManifest(file),config.publicKey,app.getVersion());if(m)found.push({...m,archive:path.join(localFeed,m.file)});}}catch{failed=true;}}
   if(github){const ready=await downloaded();if(ready)found.push(ready);
    if(network){try{const envelope=await github.manifest(),m=verifyManifest(envelope,config.publicKey,app.getVersion());
     if(m&&!found.some(x=>x.version===m.version&&x.archive.startsWith(downloads))&&!found.some(x=>!newer(m.version,x.version))){replacing=true;change('downloading');await disk.promises.rm(downloads,{recursive:true,force:true});await fs.promises.mkdir(downloads,{recursive:true,mode:0o700});const archive=path.join(downloads,m.file);await github.download(m,archive);await fs.promises.writeFile(pending,JSON.stringify(envelope),{mode:0o600});found.push({...m,archive});}}
     // An update that is already downloaded stays ready when GitHub can't be reached.
     catch{failed=true;if(replacing)await fs.promises.rm(path.join(downloads,'pending.json'),{force:true}).catch(()=>{});}}}
   latest=found.reduce((best,m)=>!best||newer(m.version,best.version)?m:best,null);
   if(latest&&fs.existsSync(failure)&&(await fs.promises.readFile(failure,'utf8')).trim()===latest.version)throw Error('The last installation failed.');
   version=latest?.version||null;change(latest?'ready':failed?'error':'current');
  }catch{latest=null;change('error');}finally{busy=false;}return snapshot();}
 async function install(){if(!enabled||busy||!latest)return false;busy=true;change('downloading');let root;
 try{
  // A copy run from elsewhere (a test build, the DMG) updates the Prism in Applications instead of failing silently (0.63.3).
  let bundle=path.resolve(app.getPath('exe'),'../../..');const homeApp=path.join(app.getPath('home'),'Applications','Prism.app');
  if(!['/Applications',path.dirname(homeApp)].includes(path.dirname(bundle)))bundle=fs.existsSync('/Applications/Prism.app')?'/Applications/Prism.app':fs.existsSync(homeApp)?homeApp:bundle;
  const parent=path.dirname(bundle);
  if(path.basename(bundle)!=='Prism.app'||!['/Applications',path.join(app.getPath('home'),'Applications')].includes(parent)||fs.lstatSync(bundle).isSymbolicLink())throw Error('Install Prism in Applications first.');
  await fs.promises.access(parent,fs.constants.W_OK);const archive=latest.archive,stat=await fs.promises.stat(archive);
  if(stat.size!==latest.size||await digest(archive)!==latest.sha256)throw Error('Update archive did not match its signature.');
  root=await fs.promises.mkdtemp(path.join(parent,'.prism-update-'));const localArchive=path.join(root,'update.zip');await fs.promises.copyFile(archive,localArchive);
  if(await digest(localArchive)!==latest.sha256)throw Error('Update changed during staging.');
  await exec('/usr/bin/ditto',['-x','-k','--norsrc','--noextattr',localArchive,root],{timeout:60000});const staged=path.join(root,'Prism.app');
  // Once the installed Prism carries an Apple Developer ID, an update has to carry one too. Not one fixed team: the
  // Ed25519 key above already says who made the update, and a pinned team would strand every copy if the account changes.
  const installed=await exec('/usr/bin/codesign',['-dv','--verbose=2',bundle],{timeout:10000}).then(r=>parse(String(r.stderr)+String(r.stdout)),()=>({signed:false}));
  await exec('/usr/bin/codesign',verifyArgs(staged,installed.signed),{timeout:30000});
  const plist=path.join(staged,'Contents/Info.plist');for(const [key,value]of [['CFBundleIdentifier','local.prism.browser'],['CFBundleShortVersionString',latest.version]]){const r=await exec('/usr/libexec/PlistBuddy',['-c','Print '+key,plist]);if(r.stdout.trim()!==value)throw Error('Update bundle identity mismatch.');}
  await fs.promises.unlink(localArchive);await fs.promises.mkdir(app.getPath('userData'),{recursive:true});await fs.promises.writeFile(transaction,JSON.stringify({root,version:latest.version,bundle}),{mode:0o600});
  const helper=path.join(root,'install.sh');await fs.promises.writeFile(helper,await fs.promises.readFile(path.join(__dirname,'local-update-install.sh')),{mode:0o600});
  const child=spawn('/bin/sh',[helper,String(process.pid),bundle,root,failure,latest.version],{detached:true,stdio:'ignore'});await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});child.unref();return true;
 }catch{if(root)await disk.promises.rm(root,{recursive:true,force:true}).catch(()=>{});change('error');return false;}finally{busy=false;}}
 // Launch never waits on the network: it installs only what the local feed or an earlier background download already holds.
 async function startup(){if(!enabled)return false;await check({network:false});return status==='ready'&&await install();}
 // A build published to the local feed while Prism is open is picked up within seconds (manifest watch) and when
 // Prism comes back to the front, instead of waiting for the next launch or the 6-hour check.
 let watcher=null,debounce=null,lastFeedCheck=0;
 function feedCheck(){if(!enabled||!localFeed||busy||status==='ready'||status==='downloading')return;lastFeedCheck=Date.now();check({network:false}).catch(()=>{});}
 // Polls the manifest's modification time (a cheap stat every 2 s); folder events can be coalesced or dropped on macOS.
 function watchFeed(){if(!enabled||!localFeed||watcher)return;const file=path.join(localFeed,'latest.json');fs.watchFile(file,{interval:2000,persistent:false},(now,before)=>{if(now.mtimeMs!==before.mtimeMs){clearTimeout(debounce);debounce=setTimeout(feedCheck,500);debounce.unref?.();}});watcher={close:()=>fs.unwatchFile(file)};
  // fs.watchFile takes its first stat asynchronously, so a feed written in that moment is the baseline and never looks changed. One check after the first poll catches it.
  clearTimeout(debounce);debounce=setTimeout(feedCheck,2500);debounce.unref?.();}
 function resumed(){if(Date.now()-lastFeedCheck>60000)feedCheck();}
 let turn=0;
 function schedule(automatic){const mine=++turn;clearTimeout(timer);timer=null;if(!enabled||!github||!automatic)return;const run=()=>{check().catch(()=>{}).finally(()=>{if(mine!==turn)return;timer=setTimeout(run,6*3600000);timer.unref?.();});};timer=setTimeout(run,20000);timer.unref?.();}
 async function healthy(){try{const t=JSON.parse(await fs.promises.readFile(transaction,'utf8')),bundle=path.resolve(app.getPath('exe'),'../../..');if(t.version!==app.getVersion()||t.bundle!==bundle||path.dirname(t.root)!==path.dirname(bundle)||!path.basename(t.root).startsWith('.prism-update-'))return;await disk.promises.rm(t.root,{recursive:true,force:true});await fs.promises.unlink(transaction);await fs.promises.rm(failure,{force:true});await disk.promises.rm(downloads,{recursive:true,force:true});}catch{}}
 return {snapshot,check,install,startup,healthy,schedule,watchFeed,resumed,close(){turn++;clearTimeout(timer);timer=null;clearTimeout(debounce);watcher?.close();watcher=null;}};
}
module.exports={verifyArgs,createLocalUpdater,verifyManifest,newer,digest,feedDirectory};
