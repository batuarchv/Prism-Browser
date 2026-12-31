'use strict';
// iCloud sync (0.1 Beta groundwork). Bookmarks, bookmark folders and open tabs travel between Macs through a folder in
// iCloud Drive (~/Library/Mobile Documents/com~apple~CloudDocs/Prism/Sync). That folder is plain files, so it works for an
// ad-hoc signed Prism too; CloudKit and iCloud Keychain need a Developer ID certificate with iCloud entitlements, which
// Prism doesn't have yet (see docs/integrations.md).
// Each Mac writes only its own file (<device id>.json) and reads everyone else's, so iCloud never has to settle a
// conflict between two copies of one file. Every item carries the time it last changed on the Mac that changed it; for
// each item the newest version wins, and a deletion is kept as a tombstone for 60 days so it reaches every Mac.
// The same folder format carries an iPhone's list: phone-link.cjs puts the phone's file next to the Macs'. With iCloud off,
// integrations.cjs points `root` at a folder of Prism's own, so a phone works without it.
// A category can be sealed with a key (AES-256-GCM, keys and change checks as HMACs): that is how saved passwords will
// sync once the key can live in iCloud Keychain. Without a key, a sealed category is never written.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const VERSION=1,TOMBSTONE_DAYS=60,TAB_DAYS=14,MAX_RECORD=64*1024,MAX_TABS=200,REFRESH=10*60*1000;
const driveRoot=(home=os.homedir())=>path.join(home,'Library','Mobile Documents','com~apple~CloudDocs');
const hash=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('base64url').slice(0,22);
const hmac=(key,value)=>crypto.createHmac('sha256',key).update(typeof value==='string'?value:JSON.stringify(value)).digest('base64url').slice(0,22);
function seal(key,value){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv),body=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);return Buffer.concat([iv,c.getAuthTag(),body]).toString('base64');}
function unseal(key,text){const raw=Buffer.from(String(text),'base64');if(raw.length<29)throw Error('Sealed record is too short');const d=crypto.createDecipheriv('aes-256-gcm',key,raw.subarray(0,12));d.setAuthTag(raw.subarray(12,28));return JSON.parse(Buffer.concat([d.update(raw.subarray(28)),d.final()]).toString('utf8'));}

// Brings an index ({key:{h,t,o,data}|{t,deleted:true}}) up to date with the items a Mac has now. An unchanged item
// keeps its time; a changed or new one gets `now`; one that is gone becomes a tombstone.
function track(prev,entries,now,{digest=hash}={}){
 const out={},seen=new Set();let order=0;
 for(const [key,data] of entries){if(seen.has(key))continue;seen.add(key);const h=digest(data),old=prev?.[key];
  out[key]=old&&!old.deleted&&old.h===h?{...old,o:order}:{h,t:now,o:order,data};order++;}
 for(const [key,old] of Object.entries(prev||{}))if(!seen.has(key)&&(!old.deleted||now-old.t<TOMBSTONE_DAYS*864e5))out[key]=old.deleted?old:{t:now,deleted:true};
 return out;}
// The newest version of every item across indexes. Equal times are settled the same way on every Mac.
function newer(a,b){if(!a)return b;if(!b)return a;if(a.t!==b.t)return a.t>b.t?a:b;const ka=(a.deleted?'1':'0')+(a.h||''),kb=(b.deleted?'1':'0')+(b.h||'');return ka>=kb?a:b;}
function merge(local,remotes){const out={...local};for(const index of remotes)for(const [key,record] of Object.entries(index||{}))if(valid(record))out[key]=newer(out[key],record);return out;}
function valid(r){return !!r&&typeof r==='object'&&Number.isFinite(r.t)&&(r.deleted===true||(typeof r.h==='string'&&r.data!==undefined));}
// Puts merged items into a list: items this Mac has keep its order, new ones follow in the order their Mac had them.
// A new item that duplicates one already here (same `same(...)` key) is left out, and the next pass retires it.
function apply(current,merged,{keyOf,same=keyOf}){
 const out=[],used=new Set(),taken=new Set();
 for(const item of current){const k=keyOf(item),r=merged[k];if(!r||r.deleted||used.has(k))continue;used.add(k);out.push(r.data);taken.add(same(r.data));}
 const added=Object.entries(merged).filter(([k,r])=>!r.deleted&&!used.has(k)).sort((a,b)=>(a[1].o??0)-(b[1].o??0)||(a[0]<b[0]?-1:1));
 for(const [,r] of added){const s=same(r.data);if(taken.has(s))continue;taken.add(s);out.push(r.data);}
 return out;}

const bookmarkKey=b=>b.id,bookmarkSame=b=>b.url+'\0'+(b.folder||'');
const webURL=u=>{try{const x=new URL(u);x.username=x.password='';return /^https?:$/.test(x.protocol)?x.href:null;}catch{return null;}};
function cleanBookmark(b){if(!b||typeof b!=='object'||typeof b.id!=='string'||!webURL(b.url))return null;const out={id:b.id.slice(0,200),title:String(b.title||'').slice(0,200),url:webURL(b.url),folder:String(b.folder||'').slice(0,200),favorite:!!b.favorite};if(b.icon!==undefined)out.icon=b.icon;return JSON.stringify(out).length<=MAX_RECORD?out:null;}
function cleanTabs(list){return (Array.isArray(list)?list:[]).map(t=>({title:String(t?.title||'').slice(0,300),url:webURL(t?.url)})).filter(t=>t.url).slice(0,MAX_TABS);}

function createICloudSync({root=path.join(driveRoot(),'Prism','Sync'),stateFile,read,write,tabs=()=>[],what=()=>({bookmarks:true,tabs:true}),passwords=null,key=async()=>null,onChange=()=>{},deviceName=async()=>os.hostname().replace(/\.local$/,''),now=Date.now,fsp=fs.promises,download=null,interval=60000,watch=fs.watch}={}){
 const folder=typeof root==='function'?root:()=>root;
 let state=null,busy=null,again=false,timer=null,watcher=null,soon=null,running=false,lastWritten='',lastWriteAt=0,remote=[],status={at:0,error:'',devices:[]};
 async function load(){if(state)return state;try{state=JSON.parse(await fsp.readFile(stateFile,'utf8'));}catch{state={};}
  if(typeof state.device!=='string'||!/^[0-9a-f-]{36}$/.test(state.device))state.device=crypto.randomUUID();for(const k of ['bookmarks','folders','passwords'])if(!state[k]||typeof state[k]!=='object')state[k]={};return state;}
 async function atomic(file,text,mode){await fsp.mkdir(path.dirname(file),{recursive:true});const tmp=file+'.'+process.pid+'.tmp';await fsp.writeFile(tmp,text,mode?{mode}:undefined);await fsp.rename(tmp,file);}
 async function available(dir=folder()){try{return (await fsp.stat(path.dirname(path.dirname(dir)))).isDirectory();}catch{return false;}}
 // Other Macs' files. One iCloud has not downloaded yet shows up as ".<name>.icloud": ask for it, read it next time.
 async function others(self,root=folder()){let names=[];try{names=await fsp.readdir(root);}catch{return [];}const docs=[];
  for(const name of names){const m=/^\.(.+\.json)\.icloud$/.exec(name);if(m){if(!names.includes(m[1]))download?.(path.join(root,name));continue;}
   if(!/^[0-9a-f-]{36}\.json$/.test(name)||name===self+'.json')continue;
   try{const doc=JSON.parse(await fsp.readFile(path.join(root,name),'utf8'));if(doc?.v===VERSION&&doc.device?.id===name.slice(0,-5))docs.push(doc);}catch{}}
  return docs;}
 async function pass(){
  const root=folder(),s=await load(),docs=await others(s.device,root),t=now(),want=what(),lib=read(),secret=passwords?await key():null;
  const pick=k=>docs.map(d=>d[k]);let changed=false;const next={bookmarks:lib.bookmarks,folders:lib.folders};
  if(want.bookmarks){
   const ownB=track(s.bookmarks,lib.bookmarks.map(cleanBookmark).filter(Boolean).map(b=>[b.id,b]),t),mergedB=merge(ownB,pick('bookmarks'));
   const ownF=track(s.folders,lib.folders.filter(f=>typeof f==='string'&&f).map(f=>[f,f]),t),mergedF=merge(ownF,pick('folders'));
   // Bookmarks that aren't valid sync records (or too large) stay as they are, where they are.
   const keep=lib.bookmarks.filter(b=>!cleanBookmark(b)),synced=apply(lib.bookmarks.filter(b=>cleanBookmark(b)),mergedB,{keyOf:bookmarkKey,same:bookmarkSame});
   next.bookmarks=[...synced.map(b=>{const local=lib.bookmarks.find(x=>x.id===b.id);return local&&hash(cleanBookmark(local))===hash(b)?local:b;}),...keep];
   next.folders=apply(lib.folders,mergedF,{keyOf:f=>f});
   for(const b of next.bookmarks)if(b.folder&&!next.folders.includes(b.folder))next.folders.push(b.folder);
   changed=JSON.stringify(next.bookmarks)!==JSON.stringify(lib.bookmarks)||JSON.stringify(next.folders)!==JSON.stringify(lib.folders);
   s.bookmarks=track(mergedB,next.bookmarks.map(cleanBookmark).filter(Boolean).map(b=>[b.id,b]),t);s.folders=track(mergedF,next.folders.map(f=>[f,f]),t);}
  let passwordsChanged=null;
  if(passwords&&secret&&want.passwords){
   const digest=v=>hmac(secret,v),id=e=>hmac(secret,e.origin+'\n'+e.username),rows=await passwords.read();
   const open=index=>{const out={};for(const [k,r] of Object.entries(index||{})){if(r?.deleted){out[k]=r;continue;}try{out[k]={...r,data:unseal(secret,r.data)};}catch{}}return out;};
   const own=track(open(s.passwords),rows.map(e=>[id(e),e]),t,{digest}),merged=merge(own,docs.map(d=>open(d.passwords)));
   const result=apply(rows,merged,{keyOf:id});if(JSON.stringify(result)!==JSON.stringify(rows))passwordsChanged=result;
   const sealed={};for(const [k,r] of Object.entries(track(merged,result.map(e=>[id(e),e]),t,{digest})))sealed[k]=r.deleted?r:{...r,data:seal(secret,r.data)};s.passwords=sealed;}
  if(changed)await write(next);
  if(passwordsChanged)await passwords.write(passwordsChanged);
  // Sealed records get a fresh IV each pass, so the change check skips them; they change only with their HMAC.
  const doc={v:VERSION,device:{id:s.device,name:String(await deviceName()).slice(0,80)},bookmarks:want.bookmarks?s.bookmarks:{},folders:want.bookmarks?s.folders:{},passwords:secret&&want.passwords?s.passwords:{},tabs:want.tabs?cleanTabs(tabs()):[]};
  const signature=hash({...doc,passwords:Object.fromEntries(Object.entries(doc.passwords).map(([k,r])=>[k,r.h||r.t]))});
  if(signature!==lastWritten||t-lastWriteAt>REFRESH){await atomic(path.join(root,s.device+'.json'),JSON.stringify({...doc,at:t}));lastWritten=signature;lastWriteAt=t;}
  await atomic(stateFile,JSON.stringify(s),0o600);
  remote=docs.map(d=>({id:d.device.id,name:String(d.device.name||'Mac').slice(0,80),at:Number(d.at)||0,tabs:cleanTabs(d.tabs)}));
  status={at:t,error:'',devices:remote.map(({id,name,at})=>({id,name,at}))};onChange();return {changed,passwords:!!passwordsChanged};}
 function syncNow(){if(busy){again=true;return busy;}busy=pass().catch(error=>{status={...status,error:error?.message||String(error)};onChange();return {error:status.error};}).finally(()=>{busy=null;if(again&&running){again=false;syncNow();}});return busy;}
 // One full pass that starts after this call, not one already under way.
 async function settled(run=true){while(busy)await busy;if(run){await syncNow();while(busy)await busy;}}
 // Local edits wait a few seconds so a burst of them is written once.
 function changed(){if(!running)return;clearTimeout(soon);soon=setTimeout(syncNow,4000);soon.unref?.();}
 async function start(){if(running)return;running=true;lastWritten='';const root=folder();await fsp.mkdir(root,{recursive:true}).catch(()=>{});
  try{watcher=watch(root,()=>changed());watcher.on?.('error',()=>{});}catch{}timer=setInterval(syncNow,interval);timer.unref?.();return syncNow();}
 function stop(){running=false;clearTimeout(soon);clearInterval(timer);timer=null;try{watcher?.close();}catch{}watcher=null;}
 // Tabs open on the other Macs, newest Mac first; a Mac quiet for two weeks drops off.
 function remoteTabs(){const limit=now()-TAB_DAYS*864e5;return remote.filter(d=>d.at>=limit&&d.tabs.length).sort((a,b)=>b.at-a.at);}
 // Stops this Mac from syncing: its own file goes, so the other Macs stop showing its tabs. Their data stays.
 async function forget(roots=[folder()]){stop();await settled(false);const s=await load();for(const root of roots)await fsp.rm(path.join(root,s.device+'.json'),{force:true});await fsp.rm(stateFile,{force:true});state=null;lastWritten='';remote=[];status={at:0,error:'',devices:[]};onChange();}
 return {start,stop,syncNow,settled,others,changed,remoteTabs,forget,available,running:()=>running,status:()=>({...status,running})};}
module.exports={createICloudSync,track,merge,apply,newer,seal,unseal,hmac,cleanBookmark,cleanTabs,driveRoot,VERSION};
