const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),{EventEmitter}=require('node:events');
const {createSavePrompt}=require('../src/password-save.cjs');
test('replacement cancels both save animation stages and dismissal clears the reused panel',async()=>{
 const ipcMain=new EventEmitter(),ipcRenderer=new EventEmitter(),window={},nodes={},timers=new Map();
 const $=id=>nodes[id]??={classList:{toggle(){},add(){}},style:{setProperty(){}},setAttribute(){},getBoundingClientRect:()=>({height:200})};
 class Host extends EventEmitter{
  webContents=Object.assign(new EventEmitter(),{setWindowOpenHandler(){},send:(k,v)=>ipcRenderer.emit(k,{},v)});
  setAlwaysOnTop(){}setBounds(){}isDestroyed(){return false;}async loadFile(){}isVisible(){return this.visible;}hide(){this.visible=false;}showInactive(){this.visible=true;}
 }
 const prompt=createSavePrompt({BrowserWindow:Host,ipcMain,parent:()=>null});
 ipcRenderer.send=(k,v)=>ipcMain.emit(k,{sender:prompt.window().webContents},v);
 const run=(file,env)=>vm.runInNewContext(fs.readFileSync(require.resolve('../src/'+file),'utf8'),env);
 run('password-save-preload.cjs',{require:()=>({ipcRenderer,contextBridge:{exposeInMainWorld:(k,v)=>window[k]=v}})});
 run('password-save.js',{window,document:{getElementById:$,documentElement:$('root')},URLSearchParams,location:{search:''},addEventListener(){},requestAnimationFrame:f=>f(),
  setTimeout:(f,ms)=>{timers.set(ms,f);return ms;},clearTimeout:id=>timers.delete(id)});
 const ask=password=>prompt.ask({origin:'https://example.com',username:'user',password});
 for(const stage of [1150,220]){
  const first=ask('old');await new Promise(resolve=>setImmediate(resolve));$('save').onclick();assert.equal((await first).password,'old');
  if(stage===220){timers.get(1150)();timers.delete(1150);}assert.ok(timers.has(stage));
  const next=ask('new');await new Promise(resolve=>setImmediate(resolve));assert.equal(timers.size,0);assert.equal($('password').value,'new');assert.equal($('card').hidden,false);
  $('eye').onclick();prompt.close('tab');assert.equal((await next).reason,'tab');assert.equal($('username').value,'');assert.equal($('password').value,'');
  assert.equal($('password').type,'password');assert.equal($('card').hidden,true);
 }
});
