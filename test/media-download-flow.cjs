// 0.65: ⇧⌘M asks Video or MP3, ⇧⌘I (⇧⌘N before 0.1 Beta) picks a picture and saves its biggest version (PRISM_TEST_FLOW=media-download-flow.cjs).
const http=require('node:http'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,ms=8000){const end=Date.now()+ms;while(!await check()){if(Date.now()>end)return false;await delay(40);}return true;}
exports.run=async({app,win,makeTab})=>{const {Menu,dialog,nativeImage}=require('electron');
 const png=(w,h,rgb)=>{const b=Buffer.alloc(w*h*4);for(let i=0;i<b.length;i+=4){b[i]=rgb[2];b[i+1]=rgb[1];b[i+2]=rgb[0];b[i+3]=255;}return nativeImage.createFromBitmap(b,{width:w,height:h}).toPNG();};
 const files={'/small.png':png(400,300,[220,90,90]),'/big.png':png(1600,1200,[220,90,90]),'/other.png':png(500,300,[90,160,90])};
 const PAGE=`<title>Pictures</title><body style="margin:0;background:#f4f4f4"><h1 style="font:24px sans-serif;margin:16px">Gallery</h1>
  <a href="/page2" id=link><img id=a src="/small.png" srcset="/small.png 400w, /big.png 1600w" sizes="400px" style="width:400px;margin:16px;display:block"></a>
  <div style="position:relative;width:500px;height:300px;margin:16px"><img src="/other.png" style="width:100%;height:100%"><div style="position:absolute;inset:0" onclick="window.overlay=1"></div></div><div style="height:900px"></div></body>`;
 const VIDEO=`<title>Clip</title><body style="margin:0"><video src="/clip.mp4" width=480 height=270 style="display:block;background:#000"></video></body>`;
 const server=http.createServer((q,res)=>{const f=files[q.url];if(f){res.setHeader('Content-Type','image/png');return res.end(f);}if(q.url==='/clip.mp4'){res.setHeader('Content-Type','video/mp4');return res.end(Buffer.alloc(64));}res.setHeader('Content-Type','text/html');res.end(q.url==='/video'?VIDEO:PAGE);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const item=label=>{const find=items=>{for(const i of items){if(i.label===label)return i;if(i.submenu){const f=find(i.submenu.items);if(f)return f;}}return null;};return find(Menu.getApplicationMenu().items);};
 const showBox=dialog.showMessageBox;let asked=null;
 try{try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}await win.webContents.executeJavaScript("window.prism.action('set-setting',{key:'saveMedia',value:true})");// 0.1 Beta: Experimental, off by default
  const pickItem=item('Save Image…'),mediaItem=item('Download Video or MP3…');assert(pickItem&&pickItem.accelerator==='CmdOrCtrl+Shift+I','Save Image… is on ⇧⌘I');assert(mediaItem&&mediaItem.accelerator==='CmdOrCtrl+Shift+M','Download Video or MP3… is on ⇧⌘M');
  const tab=makeTab(base+'/');await until(()=>tab.view&&!tab.loading);await delay(800);const wc=tab.view.webContents;
  const picking=()=>wc.executeJavaScript('!!document.querySelector("prism-image-pick")');
  const downloads=[];wc.session.on('will-download',(e,d)=>{downloads.push(d.getURL());e.preventDefault();});
  // ⇧⌘I twice stops; Esc stops.
  pickItem.click();assert(await until(picking),'picker shown');pickItem.click();assert(await until(async()=>!await picking()),'⇧⌘I again stops');
  pickItem.click();assert(await until(picking));wc.focus();wc.sendInputEvent({type:'keyDown',keyCode:'Escape'});assert(await until(async()=>!await picking()),'Esc stops');console.log('ok - ⇧⌘N toggles, Esc stops');
  // Pointing frames the picture; a click saves the biggest version and the page doesn't follow the link.
  pickItem.click();assert(await until(picking));const r=await wc.executeJavaScript('(()=>{const b=document.getElementById("a").getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()');
  wc.sendInputEvent({type:'mouseMove',x:Math.round(r[0]),y:Math.round(r[1])});await delay(400);
  const shot=await win.capturePage();fs.writeFileSync(path.join(__dirname,'../../leftovers-work/media-download/pick-frame.png'),shot.toPNG());
  for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,button:'left',x:Math.round(r[0]),y:Math.round(r[1]),clickCount:1});
  assert(await until(()=>downloads.length>0,10000),'a download started');assert.equal(downloads.pop(),base+'/big.png','the 1600 px version, not the 400 px one shown');
  await delay(300);assert.equal(wc.getURL(),base+'/','the link around the picture was not followed');console.log('ok - click saves the biggest version');
  // Through an overlay a site puts on top.
  pickItem.click();assert(await until(picking));const o=await wc.executeJavaScript('(()=>{const b=document.querySelector("img[src=\\"/other.png\\"]").getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()');
  wc.sendInputEvent({type:'mouseMove',x:Math.round(o[0]),y:Math.round(o[1])});await delay(200);for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,button:'left',x:Math.round(o[0]),y:Math.round(o[1]),clickCount:1});
  assert(await until(()=>downloads.length>0,10000));assert.equal(downloads.pop(),base+'/other.png');assert.equal(await wc.executeJavaScript('window.overlay||0'),0,'the overlay did not get the click');console.log('ok - picks through overlays');
  // ⇧⌘M on a page with a video asks Video or MP3; Video saves the file.
  dialog.showMessageBox=async(_w,o)=>{asked=o;return {response:0};};
  await wc.loadURL(base+'/video');await delay(500);mediaItem.click();
  assert(await until(()=>downloads.length>0,10000),'video download started');assert.equal(downloads.pop(),base+'/clip.mp4');assert.deepEqual(asked.buttons,['Video','MP3','Cancel']);
  asked=null;dialog.showMessageBox=async(_w,o)=>{asked=o;return {response:2};};mediaItem.click();await until(()=>asked);await delay(500);assert.equal(downloads.length,0,'Cancel saves nothing');
  console.log('ok - ⇧⌘M asks Video / MP3 / Cancel');
  console.log('MEDIA_DOWNLOAD_OK');app.exit(0);
 }catch(error){console.error(error);app.exit(1);}finally{dialog.showMessageBox=showBox;server.close();}};
