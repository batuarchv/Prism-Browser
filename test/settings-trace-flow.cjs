// Traces a cold Settings open (0.51) with Chromium tracing and prints the longest events on renderer main threads
// (TRACE lines), to find what the first 2 s on macOS are spent on.
const wait=ms=>new Promise(r=>setTimeout(r,ms)),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
exports.run=async({app,win,action,toolWindows})=>{try{const {contentTracing}=require('electron');
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 await wait(Number(process.env.SETTLE||6000));toolWindows.destroy();await wait(1000);
 const cats=['devtools.timeline','blink','blink.user_timing','v8','loading','toplevel','fonts','disabled-by-default-devtools.timeline'];let dbg=null;
 const attached=new Promise(r=>app.once('web-contents-created',(_e,w)=>{dbg=w.debugger;try{dbg.attach('1.3');r(dbg.sendCommand('Tracing.start',{transferMode:'ReturnAsStream',streamFormat:'json',traceConfig:{includedCategories:cats,recordMode:'recordUntilFull'}}).catch(e=>console.log('TRACE start failed',e.message)));}catch(e){console.log('TRACE attach failed',e.message);r();}}));
 const t0=Date.now();await action('open-tool',{section:'appearance'});await attached;const wc=toolWindows.get().webContents;await wc.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');console.log('TRACE painted',Date.now()-t0);
 const done=new Promise(r=>dbg.on('message',(_e,m,p)=>{if(m==='Tracing.tracingComplete')r(p.stream);}));await dbg.sendCommand('Tracing.end');const stream=await done;let text='';for(;;){const c=await dbg.sendCommand('IO.read',{handle:stream,size:1<<20});text+=c.base64Encoded?Buffer.from(c.data,'base64').toString():c.data;if(c.eof)break;}
 const data=JSON.parse(text);const ev=(data.traceEvents||data).filter(e=>e.ph==='X'&&e.dur>Number(process.env.MIN_US||15000));
 const pid=wc.getOSProcessId();console.log('TRACE pids',[...new Set((data.traceEvents||data).map(e=>e.pid))].join(','),'events',(data.traceEvents||data).length);const mine=ev.filter(e=>e.pid===pid).sort((a,b)=>b.dur-a.dur).slice(0,Number(process.env.TOPN||40)).map(e=>`${Math.round(e.dur/1000)}ms ${e.cat} ${e.name} ${JSON.stringify(e.args?.data||e.args||{}).slice(0,160)}`);
 console.log('TRACE renderer',pid,'\n'+mine.join('\n'));
 const others=ev.filter(e=>e.pid!==pid).sort((a,b)=>b.dur-a.dur).slice(0,10).map(e=>`${Math.round(e.dur/1000)}ms pid${e.pid} ${e.name}`);console.log('TRACE others\n'+others.join('\n'));
 app.exit(0);}catch(e){console.error(e);app.exit(1);}};
