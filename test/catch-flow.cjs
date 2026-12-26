// ⌥-click catch in the real app (PRISM_TEST_FLOW=catch-flow.cjs). The page copies how image-heavy sites build their
// grids: Cosmos-style tiles whose picture ignores the pointer under a hover overlay, a tile that is a <button>, a
// Pinterest-style transparent link laid over the picture, an Are.na-style picture in a link, a CSS background, a lazy
// picture still showing its placeholder, a blob: picture, a video with a poster, and a site that handles the pointer
// itself on window. Each ⌥-click must save that picture (and the page must not act on the click).
const http=require('node:http'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,ms=8000){const end=Date.now()+ms;while(!await check()){if(Date.now()>end)return false;await delay(60);}return true;}
exports.run=async({app,win,makeTab})=>{const {nativeImage}=require('electron');
 const png=(w,h,rgb)=>{const b=Buffer.alloc(w*h*4);for(let i=0;i<b.length;i+=4){const x=(i/4)%w;b[i]=rgb[2];b[i+1]=(rgb[1]+x)%256;b[i+2]=rgb[0];b[i+3]=255;}return nativeImage.createFromBitmap(b,{width:w,height:h}).toPNG();};
 const colours={a:[220,90,60],b:[40,160,120],c:[60,80,200],d:[200,180,60],e:[150,60,160],f:[30,30,30],g:[240,140,170],h:[90,200,220],i:[120,100,80]};
 const files={};for(const [k,c] of Object.entries(colours))files['/'+k+'.png']=png(480,360,c);
 const T='width:240px;height:180px;margin:10px;display:inline-block;position:relative;vertical-align:top';
 const PAGE=`<!doctype html><title>Grid</title><style>body{margin:0;font:14px system-ui}.tile{${T}}.ov{position:absolute;inset:0;background:linear-gradient(transparent,rgba(0,0,0,.4));opacity:0;transition:opacity .2s}.tile:hover .ov{opacity:1}
  .ov button{position:absolute;right:8px;top:8px}img{display:block;width:100%;height:100%;object-fit:cover}</style>
  <div class=tile id=cosmos role=button tabindex=0><img src="/a.png" style="pointer-events:none" draggable=false><div class=ov><button>Save</button></div></div>
  <button class=tile id=btn style="padding:0;border:0"><img src="/b.png"></button>
  <div class=tile id=pin><img src="/c.png"><a href="/pin/1" style="position:absolute;inset:0" aria-label="Pin"></a></div>
  <a class=tile id=arena href="/block/1"><img src="/d.png"></a>
  <div class=tile id=bg style="background:url(/e.png) center/cover"></div>
  <div class=tile id=lazy><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" data-src="/f.png" srcset="/f.png 480w" sizes="240px" loading=lazy></div>
  <div class=tile id=blob><img id=blobimg></div>
  <div class=tile id=vid><video poster="/h.png" muted playsinline style="width:100%;height:100%;object-fit:cover"></video><div class=ov></div></div>
  <div class=tile id=own><img src="/i.png" style="pointer-events:none"><div style="position:absolute;inset:0;z-index:2"></div></div>
  <script>window.acted=[];fetch('/g.png').then(r=>r.blob()).then(b=>{document.getElementById('blobimg').src=URL.createObjectURL(b);});
  for(const t of document.querySelectorAll('.tile'))t.addEventListener('click',e=>{window.acted.push(t.id);e.preventDefault();});
  addEventListener('pointerdown',e=>{if(e.target.closest('#own'))window.acted.push('own-down');},true);</script>`;
 const server=http.createServer((q,res)=>{const f=files[q.url];if(f){res.setHeader('Content-Type','image/png');return res.end(f);}res.setHeader('Content-Type','text/html');res.end(PAGE);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const dir=path.join(app.getPath('userData'),'Moodboards');
 const saved=()=>{let n=0;try{for(const f of fs.readdirSync(dir))if(/\.json$/.test(f)&&f!=='boards.json')n+=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')).items.filter(i=>i.kind==='image').length;}catch{}return n;};
 const results={};
 try{try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
  const tab=makeTab(base+'/');await until(()=>tab.view&&!tab.loading);await delay(1200);const wc=tab.view.webContents;wc.focus();
  await until(()=>wc.executeJavaScript('!!document.getElementById("blobimg").currentSrc'));
  const centre=id=>wc.executeJavaScript(`(()=>{const b=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return [Math.round(b.left+b.width/2),Math.round(b.top+b.height/2)]})()`);
  for(const id of ['cosmos','btn','pin','arena','bg','lazy','blob','vid','own']){const [x,y]=await centre(id);const before=saved();
   wc.sendInputEvent({type:'mouseMove',x,y});await delay(60);wc.sendInputEvent({type:'keyDown',keyCode:'Alt',modifiers:['alt']});await delay(80);
   wc.sendInputEvent({type:'mouseMove',x:x+1,y,modifiers:['alt']});await delay(120);
   for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,button:'left',x:x+1,y,clickCount:1,modifiers:['alt']});
   results[id]=await until(()=>saved()>before,6000);wc.sendInputEvent({type:'keyUp',keyCode:'Alt'});await delay(150);}
  const acted=await wc.executeJavaScript('window.acted');const url=wc.getURL();
  console.log('CATCH_RESULTS '+JSON.stringify({results,acted,url}));
  for(const [id,ok] of Object.entries(results))assert.ok(ok,id+' was not saved');
  assert.deepEqual(acted,[],'the page never sees a catch');
  await delay(1500);const refs=JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'References','index.json'),'utf8'));const list=Array.isArray(refs)?refs:refs.refs||refs.items||[];
  console.log('CATCH_SIZES '+JSON.stringify(list.map(r=>[r.width,r.height])));assert.equal(list.length,9,'nine different pictures');for(const r of list)assert.equal(r.width,480,'the real picture, not a placeholder or a thumbnail');assert.equal(url,base+'/');
  console.log('CATCH_OK');app.exit(0);
 }catch(error){console.error(error);app.exit(1);}finally{server.close();}};
