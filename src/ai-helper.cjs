// The on-device helper, kept running (0.70). prism-ai --serve loads Apple's model once and answers one JSON request per
// line, so Beam, download names and translation skip the start-up and model load each time. It is started on first use
// and let go after ten quiet minutes (0.70.1; it was two, so a question after a short break paid the start-up
// again; the model itself lives in macOS, the helper process is small). Beam's answers arrive in pieces as they are
// written ({"id":1,"partial":{…}} lines before the result), passed to the request's onPartial. A helper that does not answer {"ready":true} at start (an older build without
// --serve) is run the original way: one process per request.
const {spawn,execFile}=require('node:child_process');
const MODES={'--spectrum':'spectrum','--ask':'ask','--beam':'beam','--reader':'reader','--name':'name','--summary':'summary','--topics':'topics','--group-name':'groupName','--vision-query':'visionQuery','--board-names':'boardNames','--translate':'translate','--detect':'detect','--file-folder':'fileFolder','--tabs-done':'tabsDone','--setup':'setup','--setup-fields':'setupFields','--setup-sites':'setupSites','--prewarm':'prewarm'};
function modeOf(args=[]){for(const a of args)if(MODES[a])return MODES[a];return 'legacyName';}
function createHelper({file,idleMs=600000,timeoutMs=30000,readyMs=4000,spawnFn=spawn,execFn=execFile}){
 let child=null,nextId=1,idle=null,ready=null,serve=true;const pending=new Map();
 // Only what that process was asked: a helper that was let go may still be ending while a new one answers.
 function fail(error,proc){for(const [id,p] of pending){if(p.proc!==proc)continue;clearTimeout(p.timer);p.reject(error);pending.delete(id);}}
 function start(){
  let resolveReady;ready=new Promise(r=>resolveReady=r);
  const proc=spawnFn(file,['--serve'],{stdio:['pipe','pipe','ignore']});child=proc;let buffer='';
  const readyTimer=setTimeout(()=>resolveReady(false),readyMs);
  proc.stdout.setEncoding?.('utf8');
  proc.stdout.on('data',chunk=>{buffer+=chunk;if(buffer.length>4_000_000){buffer='';return;}let i;
   while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);let m;try{m=JSON.parse(line);}catch{continue;}
    if(m&&m.ready===true){clearTimeout(readyTimer);resolveReady(true);continue;}
    const p=typeof m?.id==='number'&&pending.get(m.id);if(!p)continue;
    if(m.partial&&typeof m.partial==='object'&&!('result' in m)){try{p.onPartial?.(m.partial);}catch{}continue;}
    pending.delete(m.id);clearTimeout(p.timer);p.resolve(m.result&&typeof m.result==='object'?m.result:{});}});
  proc.on('error',()=>{clearTimeout(readyTimer);resolveReady(false);});
  proc.on('exit',()=>{clearTimeout(readyTimer);resolveReady(false);if(child===proc)child=null;fail(Error('Apple Intelligence is unavailable on this Mac.'),proc);});
  proc.stdin.on('error',()=>{});
 }
 function touch(){clearTimeout(idle);idle=setTimeout(()=>{if(pending.size)return touch();stop();},idleMs);idle.unref?.();}
 function stop(){clearTimeout(idle);const proc=child;child=null;ready=null;if(!proc)return;try{proc.stdin.end();}catch{}const kill=setTimeout(()=>{try{proc.kill();}catch{}},1500);kill.unref?.();}
 // One process per request, as before 0.70.
 function once(args,value,ms){return new Promise((resolve,reject)=>{const proc=execFn(file,args,{timeout:ms,maxBuffer:4_000_000},(error,out)=>{if(error)return reject(Error('Apple Intelligence is unavailable on this Mac.'));try{resolve(JSON.parse(out));}catch{reject(Error('Apple Intelligence returned an invalid response.'));}});proc.stdin?.on('error',()=>{});proc.stdin?.end(args.includes('--status')?'':JSON.stringify(value));});}
 async function request(args,value,{timeout=timeoutMs,onPartial=null}={}){
  if(args.includes('--status')||!serve)return once(args,value,timeout);
  if(!child)start();
  if(!await ready){stop();serve=false;return once(args,value,timeout);}
  const proc=child;if(!proc)throw Error('Apple Intelligence is unavailable on this Mac.');
  return new Promise((resolve,reject)=>{const id=nextId++;const timer=setTimeout(()=>{pending.delete(id);reject(Error('Apple Intelligence took too long. Try again.'));},timeout);timer.unref?.();
   pending.set(id,{resolve,reject,timer,onPartial,proc});touch();
   try{proc.stdin.write(JSON.stringify({id,mode:modeOf(args),input:value??{}})+'\n');}catch{pending.delete(id);clearTimeout(timer);reject(Error('Apple Intelligence is unavailable on this Mac.'));}});
 }
 return {request,stop,get running(){return !!child;},get serving(){return serve;}};
}
module.exports={createHelper,modeOf,MODES};
