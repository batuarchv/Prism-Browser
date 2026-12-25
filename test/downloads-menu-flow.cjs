// The Downloads popover (0.69.2, downloads-menu.js) with real downloads: a running one lights its row as it goes without
// rebuilding it, pause and cancel work, a finished one shows its size and opens from the keyboard list, clearing empties
// the menu, and the popover is as tall as its rows.
const assert=require('node:assert/strict'),http=require('node:http');const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,what,ms=8000){const end=Date.now()+ms;for(;;){const v=await check();if(v)return v;if(Date.now()>end)throw Error('timeout: '+what);await delay(60);}}
exports.run=async({app,win,action,makeTab,selectTab,toolWindows,snapshot})=>{
 const open=new Set();const server=http.createServer((q,res)=>{if(q.url==='/')return res.end('<title>files</title>');const slow=q.url.startsWith('/slow'),size=400000;res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':size,'Content-Disposition':'attachment; filename="'+q.url.slice(1)+'"'});if(!slow)return res.end(Buffer.alloc(size));let sent=0;const timer=setInterval(()=>{if(sent>=size*.9||res.destroyed)return clearInterval(timer);sent+=20000;res.write(Buffer.alloc(20000));},120);open.add(()=>{clearInterval(timer);res.end(Buffer.alloc(Math.max(0,size-sent)));});});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{const tab=makeTab(base+'/');selectTab(tab.id);await until(()=>!tab.loading&&tab.view?.webContents.getURL().startsWith(base),'page');const wc=tab.view.webContents;
  await win.webContents.executeJavaScript(`openPanel('quick-downloads')`);const tool=await until(()=>toolWindows.visible()&&toolWindows.section()==='quick-downloads'&&toolWindows.get(),'popover');const js=code=>tool.webContents.executeJavaScript(code);
  await until(()=>js(`!!document.querySelector('.dl-empty')`),'empty menu');await until(()=>js(`Math.abs(document.querySelector('#download-list').scrollHeight+14-innerHeight)<=2`),'short when empty');
  wc.downloadURL(base+'/slow.zip');await until(()=>js(`document.querySelector('.dl-row')?.dataset.state==='progressing'`),'running row');
  await js(`window.keptRow=document.querySelector('.dl-row');window.p0=+keptRow.style.getPropertyValue('--done');0`);
  await until(()=>js(`+document.querySelector('.dl-row').style.getPropertyValue('--done')>p0+.1`),'light grows');assert.ok(await js(`document.querySelector('.dl-row')===keptRow`),'progress keeps the row');
  await js(`document.querySelector('.dl-action').click()`);await until(()=>js(`document.querySelector('.dl-row').dataset.state==='paused'`),'paused');await js(`document.querySelector('.dl-action').click()`);await until(()=>js(`document.querySelector('.dl-row').dataset.state==='progressing'`),'resumed');
  wc.downloadURL(base+'/quick.png');await until(()=>js(`!!document.querySelector('.dl-row[data-state=completed][data-kind=image] .dl-size')?.textContent`),'finished row');
  for(const end of open)end();await until(()=>js(`document.querySelectorAll('.dl-row[data-state=completed]').length===2`),'both finished');
  await until(()=>js(`Math.abs(document.querySelector('#download-list').scrollHeight+14-innerHeight)<=2`),'fits its rows');
  assert.ok(await js(`document.querySelector('.prefs-heading').offsetHeight===0&&document.querySelector('#quick-manage').offsetHeight===0`),'no title bar');
  assert.equal(await js(`(()=>{const f=document.querySelector('.dl-main');f.focus();for(let i=0;i<2;i++)document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));return document.activeElement.className})()`),'dl-foot','arrows reach the rows below');
  await js(`document.querySelector('.dl-foot').click()`);await until(()=>js(`!!document.querySelector('.dl-empty')`),'cleared');assert.equal(snapshot().downloads.length,0);
  // Settings → Downloads keeps its own rows.
  wc.downloadURL(base+'/again.pdf');await until(()=>js(`!!document.querySelector('.dl-row[data-state=completed]')`),'third');await js(`[...document.querySelectorAll('.dl-foot')].at(-1).click()`);await until(()=>js(`!!document.querySelector('#download-list .download-row')&&!document.querySelector('#download-list.dl-list')`),'settings rows');
  await win.webContents.executeJavaScript('closePanel()');console.log(JSON.stringify({passed:true,checks:['short when empty','a running download lights its row in place','pause and resume','finished rows','as tall as its rows, no title bar','arrow keys','clear finished','Settings keeps its rows']}));app.exit(0);
 }finally{for(const end of open)try{end();}catch{}server.closeAllConnections?.();server.close();}
};
