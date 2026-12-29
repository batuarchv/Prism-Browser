'use strict';
// Apple and app integrations (0.1 Beta groundwork), in one place so main.cjs only wires them up:
// - iCloud sync of bookmarks, folders and open tabs through iCloud Drive (icloud-sync.cjs). Works on any build; it is
//   listed under Experimental until Prism is signed, because an ad-hoc build may be asked for iCloud Drive access
//   again after each update.
// - iPhone sync over the home network (phone-link.cjs): a code in Settings, then Prism on the phone syncs on its own.
//   Works on any build, with or without iCloud sync. Passwords, cards, passkeys, sign-ins, spaces, history, Reading
//   List, notes, boards and Spectrum go only this way (direct-sync.cjs), never through the sync folder.
// - Handoff to iPhone, iPad and other Macs (handoff.cjs): Developer ID builds only.
// - 1Password and Bitwarden desktop apps (password-apps.cjs): Bitwarden on any build, 1Password signed builds only.
// - AppleScript (apple-script.cjs + native/prism-script.node) and prism:// commands (url-actions.cjs) need no signature.
// Saved passwords join iCloud sync once their key can live in iCloud Keychain (signed builds); until then they don't.
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process');
const {createSigningStatus}=require('./signing-status.cjs'),{createHandoff}=require('./handoff.cjs'),{createPasswordApps}=require('./password-apps.cjs'),{createICloudSync,driveRoot}=require('./icloud-sync.cjs'),{createPhoneLink}=require('./phone-link.cjs'),{createDirectSync}=require('./direct-sync.cjs');
function computerName(){return new Promise(resolve=>{if(process.platform!=='darwin')return resolve(require('node:os').hostname());execFile('/usr/sbin/scutil',['--get','ComputerName'],{timeout:3000},(e,out)=>resolve(String(!e&&out||require('node:os').hostname()).trim().replace(/\.local$/,'')||'Mac'));});}
// The name this Mac answers to on the local network, without ".local".
function localHostName(){return new Promise(resolve=>{const fallback=require('node:os').hostname();if(process.platform!=='darwin')return resolve(fallback);execFile('/usr/sbin/scutil',['--get','LocalHostName'],{timeout:3000},(e,out)=>resolve(String(!e&&out||fallback).trim()));});}
function createIntegrations({app,userData,settings,readLibrary,writeLibrary,tabs,extensionIds=()=>[],openURL=()=>{},emit=()=>{},platform=process.platform,signing=createSigningStatus({platform}),syncRoot,name=computerName,linkOptions={},stores=null,pictures=null,secure=null,approve=async()=>false}){
 const isMac=platform==='darwin',signed=()=>signing.current().signed;let apps=[],deviceName=null;
 const handoff=createHandoff({app,enabled:()=>isMac&&signed()&&settings().handoff!==false});
 const passwordApps=createPasswordApps({userData,extensionIds,signed,platform});
 // Every device keeps one file in the sync folder: iCloud Drive's when iCloud sync is on, otherwise one only linked phones use.
 const cloudRoot=syncRoot||path.join(driveRoot(),'Prism','Sync'),ownRoot=path.join(userData,'Phone Sync');let driveAvailable=false,root=ownRoot;
 const useCloud=()=>isMac&&driveAvailable&&!!settings().icloudSync;
 const sync=createICloudSync({root:()=>root,stateFile:path.join(userData,'icloud-sync.json'),read:readLibrary,write:writeLibrary,
  tabs:()=>tabs().filter(t=>t.space!=='private'&&/^https?:/.test(t.url||'')).map(t=>({title:t.customTitle||t.title||'',url:t.url})),
  what:()=>({bookmarks:!useCloud()||settings().icloudSyncBookmarks!==false,tabs:!useCloud()||settings().icloudSyncTabs!==false,passwords:false}),onChange:emit,
  deviceName:async()=>deviceName??=await name(),download:isMac?file=>execFile('/usr/bin/brctl',['download',file],{timeout:30000},()=>{}):null});
 const fileOf=(dir,device)=>path.join(dir,device+'.json');
 // stores: what direct-sync.cjs reads and writes, from main.cjs. Its ledger names sites and accounts, so it is encrypted
 // like the link's keys (secure: a createSecureFile for a path).
 const ledgerFile=stores&&secure?secure(path.join(userData,'phone-ledger.enc'),()=>null):null;let ledgerTimer=null,ledgerNext;
 const writeLedger=()=>{if(!ledgerTimer)return;clearTimeout(ledgerTimer);ledgerTimer=null;ledgerFile.write(ledgerNext).catch(()=>{});};
 const direct=ledgerFile&&createDirectSync({stores,newEpoch:()=>require('node:crypto').randomBytes(9).toString('base64url'),log:m=>console.warn('phone sync '+m),
  ledger:{exists:()=>phones.linked(),read:()=>ledgerFile.read(),write:value=>{ledgerNext=value;ledgerTimer??=setTimeout(writeLedger,3000);ledgerTimer.unref?.();}}});
 const PICTURE=/^[0-9a-f]{32}$/;
 // has: which of these pictures are here already. data: one to keep. pic: one to send.
 async function picture(device,m){if(Array.isArray(m.has))return {has:m.has.slice(0,200).filter(p=>PICTURE.test(p)&&pictures.hasPicture(p))};
  if(typeof m.data==='string'){try{return {pic:pictures.keepPicture(Buffer.from(m.data,'base64'),{page:/^https?:/.test(m.page||'')?m.page:'',title:String(m.title||'')})};}catch{return {pic:null};}}
  const file=PICTURE.test(m.pic||'')?pictures.picture(m.pic):null;return file?{ext:file.ext,data:file.data.toString('base64')}:{ext:null};}
 const phones=createPhoneLink({stateFile:path.join(userData,'phone-link.json'),macName:async()=>deviceName??=await name(),hostName:localHostName,vault:secure?secure(path.join(userData,'phone-keys.enc')):null,approve,picture:pictures?picture:null,
  more:direct?async(phone,message,allowed)=>{await ledgerFile.load();return direct.answer(message,{from:phone.device,allowed});}:null,...linkOptions,
  // The phone's list goes into the folder like any other device's; one pass joins it with this Mac's.
  exchange:async(device,doc)=>{if(!sync.running())await apply();const file=fileOf(root,device);
   if(doc){await fs.promises.mkdir(root,{recursive:true});await fs.promises.writeFile(file+'.tmp',JSON.stringify(doc));await fs.promises.rename(file+'.tmp',file);await sync.settled();}
   return {docs:await sync.others(device),known:!!doc||fs.existsSync(file)};},
  drop:async device=>{stores?.dropped?.(device);if(direct&&!phones.linked())direct.reset();for(const dir of [cloudRoot,ownRoot])await fs.promises.rm(fileOf(dir,device),{force:true}).catch(()=>{});await apply();if(sync.running())await sync.syncNow();},onChange:emit});
 async function refreshApps(){try{apps=await passwordApps.snapshot();}catch{apps=[];}emit();}
 async function apply(){driveAvailable=isMac&&await sync.available(cloudRoot);const next=useCloud()?cloudRoot:ownRoot;if(next!==root){sync.stop();root=next;}
  if(useCloud()||phones.linked())await sync.start();else sync.stop();emit();}
 async function start(){await signing.check();if(isMac)await phones.start().catch(error=>console.warn('phone link',error?.message||error));if(phones.linked())ledgerFile?.load().catch(()=>{});await apply();await refreshApps();}
 function snapshot(){const s=signing.current();return {signed:s.signed,team:s.team,platform,
  sync:{...sync.status(),available:driveAvailable,on:useCloud(),passwords:s.signed?'soon':'needs-signature'},
  phone:phones.status(),
  handoff:{available:isMac&&s.signed,on:isMac&&s.signed&&settings().handoff!==false},passwordApps:apps.filter(a=>a.visible)};}
 async function action(name,value){
  if(name==='integration-sync-now'){if(!sync.running())await apply();return sync.syncNow();}
  if(name==='integration-sync-forget'){await sync.forget([cloudRoot,ownRoot]);return apply();}
  if(name==='integration-phone-code'){const code=await phones.showCode();return {svg:require('./qr.cjs').svg(code.text,{border:2}),until:code.until};}
  if(name==='integration-phone-cancel')return phones.hideCode();
  if(name==='integration-phone-unlink')return phones.unlink(String(value||''));
  if(name==='integration-link-app'){const r=await passwordApps.link(String(value||''));await refreshApps();return r;}
  if(name==='integration-unlink-app'){const r=await passwordApps.unlink(String(value||''));await refreshApps();return r;}
  if(name==='integration-refresh')return refreshApps();
  if(name==='integration-open-extension'){const id=String(value||'');if(/^[a-p]{32}$/.test(id))openURL('https://chromewebstore.google.com/detail/'+id);return;}
  throw Error('Unknown integration action');}
 function settingChanged(key){if(['icloudSync','icloudSyncBookmarks','icloudSyncTabs'].includes(key)){apply().then(()=>sync.running()&&sync.syncNow());}if(key==='handoff')handoff.clear();}
 return {start,snapshot,action,settingChanged,changed:()=>sync.changed(),forget:(kind,gone)=>direct?.forget(kind,gone),flush:()=>ledgerFile&&writeLedger(),tab:t=>handoff.update(t),receiveActivity:(type,details)=>handoff.receive(type,details),
  remoteTabs:()=>useCloud()&&settings().icloudSyncTabs===false?[]:sync.running()?sync.remoteTabs():[],refreshApps,stop:()=>{sync.stop();phones.stop();handoff.clear();}};}
module.exports={createIntegrations};
