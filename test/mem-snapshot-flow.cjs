// Development: idle memory snapshot per process type after opening a few local tabs (PRISM_TEST_FLOW=mem-snapshot-flow.cjs).
// Prints one JSON line "MEM {...}" with working set (KB) per process type, used to compare builds.
const http=require('node:http');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async(ctx)=>{const {app,win,makeTab,action}=ctx;
 const server=http.createServer((q,res)=>{res.setHeader('Content-Type','text/html');res.end('<title>Site '+q.url+'</title><body style="font:16px sans-serif;padding:40px"><h1>Page '+q.url+'</h1><p>'+'Lorem ipsum dolor sit amet. '.repeat(60)+'</p></body>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 win.setSize(1280,800);for(const p of ['/a','/b','/c'])makeTab(base+p);await wait(3000);
 // Open and close the main popovers once, like a person would in the first minute.
 for(const kind of ['quick-downloads','quick-site']){try{await action('open-popover',{section:kind});}catch{}await wait(600);try{await action('close-popover',{});}catch{}await wait(300);}
 try{ctx.commandBar()?.open?.();}catch{}await wait(800);try{ctx.commandBar()?.close?.();}catch{}
 await wait(Number(process.env.PRISM_MEM_IDLE||8000));
 const sum={},rows=app.getAppMetrics();for(const m of rows){const k=m.type+(m.name?':'+m.name:'');sum[k]=(sum[k]||0)+m.memory.workingSetSize;}
 const shell=win.webContents.getOSProcessId();const shellRow=rows.find(m=>m.pid===shell);
 console.log('MEM '+JSON.stringify({total:rows.reduce((n,m)=>n+m.memory.workingSetSize,0),processes:rows.length,shell:shellRow?.memory.workingSetSize,byType:sum,shellHeap:await win.webContents.executeJavaScript('performance.memory?Math.round(performance.memory.usedJSHeapSize/1024):0')}));
 server.close();app.exit(0);};
