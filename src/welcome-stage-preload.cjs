// Preload for the first launch's stage (welcome-stage.cjs): it only hears its own cues (where to land, the wallpaper's
// picture) and reports its own moments (ready, playing, reveal, landed, gone). It never sees web content or Prism's state.
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('prismStage',{
 send:(type,value)=>ipcRenderer.send('prism-welcome-stage',String(type),value===undefined?null:JSON.parse(JSON.stringify(value))),
 on:fn=>ipcRenderer.on('prism-welcome-stage',(_event,message)=>fn(message))
});
