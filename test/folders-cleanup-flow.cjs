// Sorted downloads + tab clean-up (0.71), smoke profile with the fake on-device AI (PRISM_TEST_FAKE_AI=1):
// a bill goes into the person's own "Faturalar" folder, a picture into Görseller, "Keep in Downloads" style moves are
// remembered per site; old, duplicate and "done" tabs are dimmed, Close closes them and Undo brings them back.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(check,message,ms=10000){const deadline=Date.now()+ms;while(!await check()){if(Date.now()>deadline)throw Error(message);await wait(100);}}
const shot=name=>process.env.PRISM_TEST_SHOTS?new Promise(r=>require('node:child_process').exec(`import -window root ${process.env.PRISM_TEST_SHOTS}/${name}.png`,()=>r())):Promise.resolve();
exports.run=async({app,win,action,settings,services,makeTab,selectTab,snapshot})=>{const {session}=require('electron');
 const server=http.createServer((req,res)=>{const name=path.basename(req.url);res.writeHead(200,{'Content-Type':name.endsWith('.png')?'image/png':'application/pdf','Content-Disposition':'attachment; filename="'+name+'"'});res.end('x'.repeat(2048));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 try{
  try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
  await action('set-setting',{key:'language',value:'tr'}).catch(()=>{});settings.language='tr';
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-sorted-'));fs.mkdirSync(path.join(dir,'Faturalar'));settings.downloadDirectory=dir;settings.aiProvider='local';settings.sortDownloads=true;settings.askWhereToSave=false;
  const ses=session.fromPartition('persist:smoke');
  const done=name=>services.downloads().find(d=>d.name.startsWith(name.replace(/\..*/,''))&&d.state==='completed'&&d.folder!==undefined);
  ses.downloadURL(base+'faturalar-aralik.pdf');await eventually(()=>done('faturalar-aralik.pdf'),'bill sorted');
  assert.equal(path.dirname(done('faturalar-aralik.pdf').path),path.join(dir,'Faturalar'),'into the person\'s own folder');
  ses.downloadURL(base+'IMG_2041.png');await eventually(()=>done('IMG_2041.png'),'picture sorted');
  assert.equal(path.dirname(done('IMG_2041.png').path),path.join(dir,'Görseller'),'type folder in Turkish');
  assert.equal(settings.sortDownloadsTold,true,'told once where it went');
  // Tab clean-up.
  const now=Date.now(),day=864e5;const make=(url,title,age)=>{const t=makeTab(url,false);t.title=title;t.lastUsed=now-age;return t;};
  const keep=make('https://example.com/work','Work',0);
  const dup1=make('https://example.org/a','A',3600000),dup2=make('https://example.org/a?utm_source=x','A',2*3600000);
  const old=make('https://example.net/old','Old article',8*day),finished=make('https://example.net/done','Reading done',2*day),fresh=make('https://example.net/new','Fresh',60000);
  selectTab(keep.id);await wait(300);
  const r=await action('tabs-cleanup');assert.ok(r.count>=3,'found tabs: '+JSON.stringify(snapshot().cleanup));
  const ids=snapshot().cleanup.map(x=>x.id);assert.ok(ids.includes(dup2.id)&&ids.includes(old.id)&&ids.includes(finished.id),'dup, old and AI-picked: '+JSON.stringify(snapshot().cleanup));
  assert.ok(!ids.includes(keep.id)&&!ids.includes(fresh.id)&&!ids.includes(dup1.id),'keeps the current, fresh and newer duplicate');
  await eventually(async()=>(await win.webContents.executeJavaScript(`document.querySelectorAll('#tabs [data-cleanup]').length`))===ids.length,'rows dimmed');
  await wait(300);if(process.env.PRISM_TEST_SHOTS)fs.writeFileSync(process.env.PRISM_TEST_SHOTS+'/tab-cleanup-page.png',(await win.webContents.capturePage()).toPNG());await shot('tab-cleanup');
  const before=snapshot().tabs.length;const closed=await action('tabs-cleanup-close');assert.equal(closed.closed,ids.length);assert.equal(snapshot().tabs.length,before-ids.length);
  assert.equal(snapshot().cleanup,null);
  await action('undo');await eventually(()=>snapshot().tabs.length===before,'undo reopens all');assert.equal(snapshot().activeId,keep.id,'back on the same tab');
  console.log('FOLDERS_CLEANUP_OK');app.exit(0);
 }catch(error){console.error(error);app.exit(1);}finally{server.close();}
};
