// Process sharing (0.64, PRISM_TEST_FLOW=process-sharing-flow.cjs): tabs on one site share a renderer process, other
// sites keep their own, and Prism's own pages (the browser window, Beam, the Settings panel) share one process.
// Prints the memory of every process; with PRISM_NO_PROCESS_SHARING=1 it only reports (for before/after numbers).
const http=require('node:http'),assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,makeTab,commandBar,toolWindows})=>{
 const server=http.createServer((q,res)=>{res.setHeader('Content-Type','text/html');res.end('<title>'+q.headers.host+'</title><h1>'+q.headers.host+'</h1><script>window.rows=[];for(let i=0;i<20000;i++)rows.push({i,s:"row "+i})</script>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 const tabs=[];for(const [i,h] of ['a','a','a','a','b','b','c'].entries()){const t=makeTab('http://'+h+'.localhost:'+port+'/?'+i,true);const d=Date.now()+15000;while((t.loading||!t.view?.webContents.getURL())&&Date.now()<d)await wait(50);tabs.push(t);}
 await commandBar().open();await wait(1200);commandBar().hide?.();toolWindows.open('appearance');await wait(2500);
 const {webContents}=require('electron'),pid=wc=>{try{return wc.getOSProcessId();}catch{return 0;}};
 const who={};for(const wc of webContents.getAllWebContents())(who[pid(wc)]??=[]).push((wc.getURL()||'').replace(/^file:.*\//,'prism:').slice(0,48));
 const metrics=app.getAppMetrics();let total=0;for(const p of metrics){total+=p.memory.workingSetSize/1024;console.log('PROCESS '+p.pid+' '+p.type+' '+Math.round(p.memory.workingSetSize/1024)+' MB '+JSON.stringify(who[p.pid]||[]));}
 console.log('SHARING '+JSON.stringify({sharing:process.env.PRISM_NO_PROCESS_SHARING!=='1',processes:metrics.length,renderers:metrics.filter(p=>p.type==='Tab').length,residentMiB:Math.round(total)}));
 if(process.env.PRISM_NO_PROCESS_SHARING!=='1'){
  const p=tabs.map(t=>pid(t.view.webContents));
  assert.equal(new Set(p.slice(0,4)).size,1,'four a.localhost tabs share one process');assert.equal(new Set(p.slice(4,6)).size,1,'two b.localhost tabs share one');
  assert.equal(new Set([p[0],p[4],p[6]]).size,3,'different sites keep their own processes');
  const shell=pid(win.webContents),beam=webContents.getAllWebContents().find(wc=>wc.getURL().includes('command-bar'));
  assert.ok(beam&&pid(beam)===shell,'Beam shares the browser window process');assert.equal(pid(toolWindows.get().webContents),shell,'Settings shares it too');
 }
 server.close();console.log('process-sharing-flow ok');app.exit(0);};
