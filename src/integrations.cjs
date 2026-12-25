'use strict';
// Apple and app integrations (0.1 Beta groundwork), in one place so main.cjs only wires them up:
// - iCloud sync of bookmarks, folders and open tabs through iCloud Drive (icloud-sync.cjs). Works on any build; it is
//   listed under Experimental until Prism is signed, because an ad-hoc build may be asked for iCloud Drive access
//   again after each update.
// - Handoff to iPhone, iPad and other Macs (handoff.cjs): Developer ID builds only.
// - 1Password and Bitwarden desktop apps (password-apps.cjs): Bitwarden on any build, 1Password signed builds only.
// - AppleScript (apple-script.cjs + native/prism-script.node) and prism:// commands (url-actions.cjs) need no signature.
// Saved passwords join iCloud sync once their key can live in iCloud Keychain (signed builds); until then they don't.
const path=require('node:path'),{execFile}=require('node:child_process');
const {createSigningStatus}=require('./signing-status.cjs'),{createHandoff}=require('./handoff.cjs'),{createPasswordApps}=require('./password-apps.cjs'),{createICloudSync}=require('./icloud-sync.cjs');
function computerName(){return new Promise(resolve=>{if(process.platform!=='darwin')return resolve(require('node:os').hostname());execFile('/usr/sbin/scutil',['--get','ComputerName'],{timeout:3000},(e,out)=>resolve(String(!e&&out||require('node:os').hostname()).trim().replace(/\.local$/,'')||'Mac'));});}
function createIntegrations({app,userData,settings,readLibrary,writeLibrary,tabs,extensionIds=()=>[],openURL=()=>{},emit=()=>{},platform=process.platform,signing=createSigningStatus({platform}),syncRoot}){
 const isMac=platform==='darwin',signed=()=>signing.current().signed;let apps=[],deviceName=null;
 const handoff=createHandoff({app,enabled:()=>isMac&&signed()&&settings().handoff!==false});
 const passwordApps=createPasswordApps({userData,extensionIds,signed,platform});
 const sync=createICloudSync({...(syncRoot?{root:syncRoot}:{}),stateFile:path.join(userData,'icloud-sync.json'),read:readLibrary,write:writeLibrary,
  tabs:()=>tabs().filter(t=>t.space!=='private'&&/^https?:/.test(t.url||'')).map(t=>({title:t.customTitle||t.title||'',url:t.url})),
  what:()=>({bookmarks:settings().icloudSyncBookmarks!==false,tabs:settings().icloudSyncTabs!==false,passwords:false}),onChange:emit,
  deviceName:async()=>deviceName??=await computerName(),download:isMac?file=>execFile('/usr/bin/brctl',['download',file],{timeout:30000},()=>{}):null});
 let driveAvailable=false;
 async function refreshApps(){try{apps=await passwordApps.snapshot();}catch{apps=[];}emit();}
 async function apply(){driveAvailable=isMac&&await sync.available();if(isMac&&driveAvailable&&settings().icloudSync)await sync.start();else sync.stop();emit();}
 async function start(){await signing.check();await apply();await refreshApps();}
 function snapshot(){const s=signing.current();return {signed:s.signed,team:s.team,platform,
  sync:{...sync.status(),available:driveAvailable,on:!!settings().icloudSync,passwords:s.signed?'soon':'needs-signature'},
  handoff:{available:isMac&&s.signed,on:isMac&&s.signed&&settings().handoff!==false},passwordApps:apps.filter(a=>a.visible)};}
 async function action(name,value){
  if(name==='integration-sync-now'){if(!sync.running())await apply();return sync.syncNow();}
  if(name==='integration-sync-forget')return sync.forget();
  if(name==='integration-link-app'){const r=await passwordApps.link(String(value||''));await refreshApps();return r;}
  if(name==='integration-unlink-app'){const r=await passwordApps.unlink(String(value||''));await refreshApps();return r;}
  if(name==='integration-refresh')return refreshApps();
  if(name==='integration-open-extension'){const id=String(value||'');if(/^[a-p]{32}$/.test(id))openURL('https://chromewebstore.google.com/detail/'+id);return;}
  throw Error('Unknown integration action');}
 function settingChanged(key){if(['icloudSync','icloudSyncBookmarks','icloudSyncTabs'].includes(key)){apply().then(()=>sync.running()&&sync.syncNow());}if(key==='handoff')handoff.clear();}
 return {start,snapshot,action,settingChanged,changed:()=>sync.changed(),tab:t=>handoff.update(t),receiveActivity:(type,details)=>handoff.receive(type,details),
  remoteTabs:()=>settings().icloudSync&&settings().icloudSyncTabs!==false?sync.remoteTabs():[],refreshApps,stop:()=>{sync.stop();handoff.clear();}};}
module.exports={createIntegrations};
