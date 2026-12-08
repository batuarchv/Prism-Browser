// Web pages an installed extension lists under externally_connectable (claude.ai for Claude in Chrome) get Chrome's
// chrome.runtime.sendMessage(extensionId, message[, options][, callback]) (0.57). Claude's sign-in ends on claude.ai,
// which hands the result to the extension this way. The main process (extension-apis.cjs) checks the page's URL
// against the extension's manifest again for every message; other pages get nothing added.
const {contextBridge,ipcRenderer}=require('electron');
// Top frames, and frames inside an extension's own page (Claude's side panel embeds claude.ai in an iframe and talks
// to the extension from there). Other subframes (ads, embeds) are skipped without asking the main process.
const insideExtension=()=>{try{return [...(location.ancestorOrigins||[])].some(o=>o.startsWith('chrome-extension://'));}catch{return false;}};
if(location.protocol==='https:'&&(window===window.top||insideExtension())){
 let ids=[];try{ids=ipcRenderer.sendSync('prism-external-ids',location.href)||[];}catch{}
 if(Array.isArray(ids)&&ids.length){
  try{
   contextBridge.exposeInMainWorld('prismExternalMessaging',{ids:[...ids],send:(id,message)=>ipcRenderer.invoke('prism-external-message',id,message)});
   contextBridge.executeInMainWorld({func:()=>{
    const bridge=globalThis.prismExternalMessaging;delete globalThis.prismExternalMessaging;if(!bridge)return;
    const chrome=globalThis.chrome||(globalThis.chrome={});const runtime=chrome.runtime||(chrome.runtime={});let lastError;
    const clean=error=>String(error?.message||error).replace(/^Error invoking remote method 'prism-external-message': (Error: )?/,'');
    const sendMessage=function(extensionId,message,...rest){const callback=typeof rest[rest.length-1]==='function'?rest.pop():null;
     const promise=typeof extensionId==='string'&&bridge.ids.includes(extensionId)?bridge.send(extensionId,message).catch(error=>{throw new Error(clean(error));}):Promise.reject(new Error('Could not establish connection. Receiving end does not exist.'));
     if(!callback)return promise;promise.then(value=>callback(value),error=>{lastError={message:error.message};try{callback();}finally{lastError=undefined;}});};
    // Chromium may expose its own sendMessage here, which Electron never delivers; Prism's replaces it.
    const set=(target,key,desc)=>{try{Object.defineProperty(target,key,{configurable:true,...desc});return true;}catch{return false;}};
    if(!set(runtime,'sendMessage',{value:sendMessage,writable:true})){const own={...runtime,sendMessage};set(chrome,'runtime',{value:own,writable:true});}
    set(chrome.runtime,'lastError',{get:()=>lastError});
   }});
  }catch(error){console.error('Prism external messaging',error);}
 }
}
