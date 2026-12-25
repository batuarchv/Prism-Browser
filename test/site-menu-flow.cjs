// 0.65: ⌥ + right-click opens Prism's page menu on sites that draw their own (PRISM_TEST_FLOW=site-menu-flow.cjs).
const http=require('node:http'),assert=require('node:assert/strict');const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,ms=8000){const end=Date.now()+ms;while(!await check()){if(Date.now()>end)return false;await delay(40);}return true;}
const PAGE=`<title>Own menu</title><body style="margin:0;height:100vh"><p id="p" style="font:20px sans-serif">Right-click me</p><script>
window.seen=0;const own=e=>{e.preventDefault();window.seen++;};document.addEventListener('contextmenu',own);window.addEventListener('contextmenu',own);document.oncontextmenu=()=>false;
document.addEventListener('mousedown',e=>{if(e.button===2)window.downs=(window.downs||0)+1;});</script></body>`;
exports.run=async({app,win,makeTab})=>{const {Menu}=require('electron');const popup=Menu.prototype.popup;let menu=null;Menu.prototype.popup=function(){menu=this;};
 const server=http.createServer((q,res)=>{res.setHeader('Content-Type','text/html');res.end(PAGE);});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
  const tab=makeTab('http://127.0.0.1:'+server.address().port+'/');await until(()=>tab.view&&!tab.loading);await delay(800);const wc=tab.view.webContents;
  const click=modifiers=>{for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,button:'right',x:40,y:30,clickCount:1,modifiers});};
  // A plain right-click goes to the site's own menu; Prism shows nothing.
  click([]);await until(()=>wc.executeJavaScript('window.seen>0'));await delay(600);
  assert.equal(menu,null,'plain right-click leaves the site menu alone');assert(await wc.executeJavaScript('window.seen>0&&window.downs===1'),'site saw the plain click');console.log('ok - plain right-click goes to the site');
  // ⌥ + right-click: the page never sees it, Prism's own menu opens.
  const seen=await wc.executeJavaScript('window.seen');click(['alt']);
  assert(await until(()=>menu&&menu.items.length>0),'Option + right-click opens the Prism menu');
  assert.equal(await wc.executeJavaScript('window.seen'),seen,'the site did not get the click');assert.equal(await wc.executeJavaScript('window.downs'),1,'nor the mousedown');
  console.log('ok - option + right-click opens Prism menu:',menu.items.filter(i=>i.label).slice(0,6).map(i=>i.label).join(', '));
  console.log('SITE_MENU_OK');app.exit(0);
 }catch(error){console.error(error);app.exit(1);}finally{Menu.prototype.popup=popup;server.close();}};
