// Closing tabs never opens a new one (0.1 Beta): × goes back to the tab used before, closed pinned tabs stay asleep,
// and closing the last tab leaves the space on the start page with no tab row until you open something.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,makeTab,action,snapshot,tabs})=>{
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(`<title>Page ${req.url}</title><h1>${req.url}</h1>`);});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
 const loaded=t=>new Promise(r=>t.view.webContents.once('did-stop-loading',r));
 for(const t of [...tabs].filter(t=>(t.space||'personal')==='personal'))await action('close',t.id);
 const count=()=>tabs.filter(t=>(t.space||'personal')==='personal').length;
 assert.equal(count(),0,'closing every tab leaves none');assert.equal(snapshot().activeId,null,'no active tab');
 await delay(400);assert.equal(await win.webContents.executeJavaScript("document.documentElement.hasAttribute('data-start')"),true,'start page shows');
 const a=makeTab(base+'/a');await loaded(a);const b=makeTab(base+'/b');await loaded(b);const c=makeTab(base+'/c');await loaded(c);
 const select=id=>action('select',id);
 await select(a.id);await select(c.id);assert.equal(snapshot().activeId,c.id);
 await action('close',c.id);assert.equal(snapshot().activeId,a.id,'goes back to the tab used before');assert.equal(count(),2,'no new tab made');
 await action('close',a.id);assert.equal(snapshot().activeId,b.id);assert.equal(count(),1);
 await action('close',b.id);assert.equal(count(),0,'closing the last tab makes no new tab');assert.equal(snapshot().activeId,null);
 await action('navigate',base+'/typed');const typed=tabs.find(t=>t.id===snapshot().activeId);assert.ok(typed,'typing an address on the empty start page opens a tab');assert.equal(typed.url,base+'/typed');assert.equal(count(),1);
 await action('close',typed.id);
 await action('space','work').catch(()=>{});await action('space','personal');assert.equal(count(),0,'returning to an empty space makes no tab');assert.equal(snapshot().activeId,null);
 const report={passed:true,checks:['× returns to the previously used tab','no new tab after closing','empty space shows start page','address opens a tab from empty space','empty space stays empty on return'],electron:process.versions.electron};fs.mkdirSync(path.join(__dirname,'../reports'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../reports/tab-close-results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));server.close();app.exit(0);
};
