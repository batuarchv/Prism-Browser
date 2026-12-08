// Profiles a cold Settings open (0.51): a CPU profile of the panel page from its first moment; prints the slowest
// functions and scripts (PROFILE lines) and the main-process event-loop stalls during the open.
const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,toolWindows})=>{try{
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 await wait(Number(process.env.SETTLE||8000));toolWindows.destroy();await wait(1000);
 let started=null;app.once('web-contents-created',(_e,wc)=>{started=(async()=>{try{wc.debugger.attach('1.3');await wc.debugger.sendCommand('Profiler.enable');await wc.debugger.sendCommand('Profiler.setSamplingInterval',{interval:200});await wc.debugger.sendCommand('Profiler.start');}catch(e){console.log('PROFILE attach failed',e.message);}return wc;})();});
 let lag=0,last=Date.now();const tick=setInterval(()=>{const n=Date.now();lag=Math.max(lag,n-last-10);last=n;},10);
 const t0=Date.now();await action('open-tool',{section:'appearance'});const opened=Date.now()-t0;clearInterval(tick);const wc=await started;await wait(300);
 const {profile}=await wc.debugger.sendCommand('Profiler.stop');const total={},byUrl={};const dt=profile.timeDeltas;const nodes=new Map(profile.nodes.map(n=>[n.id,n]));
 profile.samples.forEach((id,i)=>{const n=nodes.get(id),f=n.callFrame,key=(f.functionName||'(anon)')+' '+f.url.split('/').pop()+':'+f.lineNumber;total[key]=(total[key]||0)+(dt[i]||0)/1000;const u=f.url.split('/').pop()||f.functionName;byUrl[u]=(byUrl[u]||0)+(dt[i]||0)/1000;});
 const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,14).map(([k,v])=>k+' '+v.toFixed(0)+'ms');
 console.log('PROFILE opened',opened,'mainLagMax',lag);console.log('PROFILE byFn',JSON.stringify(top(total),null,1));console.log('PROFILE byUrl',JSON.stringify(top(byUrl),null,1));
 app.exit(0);}catch(e){console.error(e);app.exit(1);}};
