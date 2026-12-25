'use strict';
// 1Password and Bitwarden desktop apps (0.1 Beta groundwork). Their browser extensions talk to the desktop app through
// native messaging (native-messaging.cjs), which finds the app's host where Chrome-family browsers keep it. This
// module tells Settings which apps are installed and whether Prism can reach them, and can put a copy of the host's
// manifest in Prism's own folder (userData/NativeMessagingHosts) for people with no Chrome-family browser.
// - Bitwarden: Settings → "Allow browser integration" in the desktop app; no signature check on the browser that we
//   know of, so it is offered on any build. To be confirmed on a Mac.
// - 1Password: the desktop app checks the browser's code signature and accepts only browsers it trusts, or ones added
//   under 1Password Settings → Browser. An ad-hoc signed Prism can't pass, so 1Password is shown only on a Developer ID
//   build (signing-status.cjs).
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {searchPaths}=require('./native-messaging.cjs');
const APPS=[
 {id:'bitwarden',name:'Bitwarden',host:'com.8bit.bitwarden',bundles:['/Applications/Bitwarden.app'],extensions:['nngceckbapebfimnlniiiahkandclblb'],needsSignature:false,
  // Used only when no browser on this Mac has the host yet; the desktop app writes the same thing for Chrome.
  template:{name:'com.8bit.bitwarden',description:'Bitwarden desktop <-> browser bridge',path:'/Applications/Bitwarden.app/Contents/MacOS/desktop_proxy',type:'stdio',allowed_origins:['chrome-extension://nngceckbapebfimnlniiiahkandclblb/']},
  where:'Bitwarden → Settings → Allow browser integration'},
 {id:'1password',name:'1Password',host:'com.1password.1password',bundles:['/Applications/1Password.app'],extensions:['aeblfdkhhhdcdjpifhhbdiojplfjncoa','khgocmkkpikpnmmkgmdnfckapcdkgfaf','dppgmdbiimibapkepcbdbmkaabgiofem'],needsSignature:true,template:null,
  where:'1Password → Settings → Browser → Add Browser (choose Prism)'}];
async function exists(file){try{await fs.promises.access(file);return true;}catch{return false;}}
async function readManifest(file){try{const m=JSON.parse(await fs.promises.readFile(file,'utf8'));return m&&typeof m.path==='string'&&path.isAbsolute(m.path)&&Array.isArray(m.allowed_origins)?m:null;}catch{return null;}}
function createPasswordApps({userData,home=os.homedir(),extensionIds=()=>[],signed=()=>false,platform=process.platform,apps=APPS}={}){
 const own=app=>path.join(userData,'NativeMessagingHosts',app.host+'.json');
 async function inspect(app){
  let installed=false;for(const b of app.bundles)if(await exists(b)){installed=true;break;}
  let manifest=null,source=null;for(const file of searchPaths(app.host,{home,userData})){const m=await readManifest(file);if(m){manifest=m;source=file;break;}}
  const hostReady=!!manifest&&await exists(manifest.path),ids=new Set(extensionIds()),extension=app.extensions.find(id=>ids.has(id))||null;
  const allowed=!!manifest&&!!extension&&manifest.allowed_origins.includes(`chrome-extension://${extension}/`);
  const blocked=app.needsSignature&&!signed();
  // ready: the extension can reach the app. Otherwise `next` names the one step that is missing.
  const next=!installed?'install-app':blocked?'needs-signature':!manifest||!hostReady?'turn-on-in-app':!extension?'add-extension':!allowed?'link':null;
  return {id:app.id,name:app.name,installed,visible:platform==='darwin'&&installed&&!blocked,linked:source===own(app),ready:!next,next,where:app.where,extension:app.extensions[0]};}
 async function snapshot(){return Promise.all(apps.map(inspect));}
 // Copies the app's host manifest into Prism's folder (or writes the known one), allowing the extension id installed
 // in Prism. Never touches another browser's files.
 async function link(id){const app=apps.find(a=>a.id===id);if(!app)throw Error('Unknown app');if(app.needsSignature&&!signed())return {error:`${app.name} works with a signed Prism only.`};
  let manifest=null;for(const file of searchPaths(app.host,{home,userData}))if(file!==own(app)&&(manifest=await readManifest(file)))break;
  if(!manifest)manifest=app.template&&structuredClone(app.template);if(!manifest)return {error:`Turn on browser integration in ${app.name} first.`};
  if(!await exists(manifest.path))return {error:`Turn on browser integration in ${app.name} first.`};
  const ids=new Set(extensionIds()),origins=new Set(manifest.allowed_origins);for(const e of app.extensions)if(ids.has(e))origins.add(`chrome-extension://${e}/`);
  const out={...manifest,allowed_origins:[...origins]};await fs.promises.mkdir(path.dirname(own(app)),{recursive:true});
  await fs.promises.writeFile(own(app)+'.tmp',JSON.stringify(out,null,2),{mode:0o644});await fs.promises.rename(own(app)+'.tmp',own(app));return {linked:true};}
 async function unlink(id){const app=apps.find(a=>a.id===id);if(app)await fs.promises.rm(own(app),{force:true});return {linked:false};}
 return {snapshot,link,unlink};}
module.exports={createPasswordApps,APPS};
