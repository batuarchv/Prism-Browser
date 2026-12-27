const {contextBridge, ipcRenderer} = require('electron');
// Each UI module subscribes to state once per page; there are more than Node's default of 10.
ipcRenderer.setMaxListeners(32);
contextBridge.exposeInMainWorld('prism', {
  action: (name, value) => ipcRenderer.invoke('action', name, value),
  onGmail: fn => ipcRenderer.on('gmail-preview',(_e,data)=>fn(data)),
  onGlance: fn => ipcRenderer.on('glance-preview',(_e,data)=>fn(data)),
  onPanelHidden: fn => ipcRenderer.on('panel-hidden',()=>fn()),
  onFeedback: fn => ipcRenderer.on('prism-feedback',(_event,value)=>fn({kind:String(value?.kind||''),detail:value?.detail})),
  onRenameTab: fn => ipcRenderer.on('rename-tab',(_event,id)=>{if(Number.isInteger(id))fn(id);}),
  onState: fn => ipcRenderer.on('state', (_event, state) => fn(state)),
  onPanel: fn => ipcRenderer.on('open-panel', (_event, section) => fn(section)),
  onEdit: fn => ipcRenderer.on('edit-bookmark', (_event, entry) => fn(entry)),
  onScrollPhase: fn => ipcRenderer.on('scroll-phase',(_event,code)=>fn(Number(code)||0)),
  onFocus: fn => ipcRenderer.on('focus-address', () => fn())
});
