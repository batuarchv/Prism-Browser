// Beam 0.70.1: Apple Intelligence answers stream in pieces from prism-ai --serve, and Beam drops pieces it moved on from.
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {createHelper}=require('../src/ai-helper.cjs');
function streamingServe(pieces){let proc;return (file,args)=>{proc=new EventEmitter();proc.stdout=new EventEmitter();proc.stdout.setEncoding=()=>{};proc.kill=()=>{};
 proc.stdin={on(){},end(){proc.emit('exit');},write(line){const m=JSON.parse(line);let k=0;const next=()=>{if(k<pieces.length){proc.stdout.emit('data',JSON.stringify({id:m.id,partial:{answer:pieces[k++]}})+'\n');setImmediate(next);}else proc.stdout.emit('data',JSON.stringify({id:m.id,result:{run:'',answer:pieces.at(-1)}})+'\n');};setImmediate(next);}};
 setImmediate(()=>proc.stdout.emit('data','{"ready":true,"available":true}\n'));return proc;};}
test('helper passes answer pieces to onPartial before the result',async()=>{const seen=[];
 const h=createHelper({file:'/x/prism-ai',spawnFn:streamingServe(['Istanbul','Istanbul sits','Istanbul sits on two continents.']),execFn:()=>{throw Error('no one-shot');}});
 const result=await h.request(['--ask'],{request:'q'},{onPartial:p=>seen.push(p.answer)});
 assert.deepEqual(seen,['Istanbul','Istanbul sits','Istanbul sits on two continents.']);assert.equal(result.answer,'Istanbul sits on two continents.');h.stop();});
test('helper stays for ten quiet minutes by default',()=>{assert.match(require('node:fs').readFileSync(require.resolve('../src/ai-helper.cjs'),'utf8'),/idleMs=600000/);});
test('Beam forwards pieces of the current question only',async()=>{const {createCommandBar}=require('../src/command-bar.cjs');let registered,sent=[],partial;
 class FakeWindow extends EventEmitter{constructor(){super();this.webContents=new EventEmitter();this.webContents.isDestroyed=()=>false;this.webContents.focus=()=>{};}loadFile(){return Promise.resolve();}isDestroyed(){return false;}setBounds(){}show(){}focus(){}hide(){}isFocused(){return true;}destroy(){}setVibrancy(){}}
 const parent={isDestroyed:()=>false,getContentBounds:()=>({x:0,y:0,width:1200,height:800})};
 const bar=createCommandBar({BrowserWindow:FakeWindow,parent:()=>parent,surfaces:{preload:'',page:x=>x,register:(wc,h)=>{registered=h;},send:(wc,v)=>sent.push(v)},entries:()=>[],run:()=>{},look:()=>({}),
  ask:(q,onPartial)=>{partial=onPartial;return new Promise(()=>{});}});
 await bar.open();assert.ok(sent.some(s=>s.type==='open'));
 registered.ask('ai','why?');partial({answer:'Because'});assert.equal(sent.at(-1).type,'answer-partial');assert.equal(sent.at(-1).text,'Because');
 registered.ask('query','why not');const before=sent.length;partial({answer:'Because it'});assert.equal(sent.length,before,'typing again drops the old answer');});
