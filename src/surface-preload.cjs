// Preload for Prism's small native surfaces (Peek header, command bar, picture-in-picture controls, 0.32). They only
// send named commands to the browser and receive their own state; they never see web content or other Prism state.
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('surface',{
 send:(command,value)=>ipcRenderer.send('prism-surface',String(command),value===undefined?null:value instanceof Uint8Array?value:JSON.parse(JSON.stringify(value))),
 // bytes (0.70, the board window's dropped and exported pictures): an optional Uint8Array passed as it is.
 ask:(command,value,bytes)=>ipcRenderer.invoke('prism-surface-ask',String(command),value===undefined?null:JSON.parse(JSON.stringify(value)),bytes instanceof Uint8Array?bytes:null),
 on:fn=>ipcRenderer.on('surface-state',(_event,value)=>fn(value))
});
