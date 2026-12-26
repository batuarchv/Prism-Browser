// 0.70.2: borderless glass windows clear their page canvas after each load on the Mac (Beam was black on batu's Mac
// until this; Lens, the save-password panel, design tools, Device Preview, boards and What's New are built the same way).
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),fs=require('node:fs'),path=require('node:path');
function onMac(fn){const real=Object.getOwnPropertyDescriptor(process,'platform');Object.defineProperty(process,'platform',{value:'darwin'});try{return fn();}finally{Object.defineProperty(process,'platform',real);}}
test('clearCanvas sets a transparent background on the window and its content view, now and after every load',()=>{
 const {clearCanvas}=require('../src/window-look.cjs');const calls=[];const win={isDestroyed:()=>false,webContents:new EventEmitter(),setBackgroundColor:c=>calls.push('window '+c),contentView:{setBackgroundColor:c=>calls.push('view '+c)}};
 onMac(()=>clearCanvas(win));assert.deepEqual(calls,['window #00000000','view #00000000']);win.webContents.emit('did-finish-load');assert.equal(calls.length,4);});
test('clearCanvas does nothing off the Mac',()=>{const {clearCanvas}=require('../src/window-look.cjs');let n=0;const win={isDestroyed:()=>false,webContents:new EventEmitter(),setBackgroundColor:()=>n++};if(process.platform!=='darwin'){clearCanvas(win);win.webContents.emit('did-finish-load');assert.equal(n,0);}});
test('every borderless glass window uses it',()=>{for(const f of ['peek.cjs','design-tools.cjs','device-preview.cjs','moodboard.cjs','password-save.cjs','main.cjs'])assert.match(fs.readFileSync(path.join(__dirname,'..','src',f),'utf8'),/clearCanvas\(/,f);});
