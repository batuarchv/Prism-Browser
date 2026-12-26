// Popovers close with any press outside them (PRISM_TEST_FLOW=popover-dismiss-flow.cjs, with and without
// PRISM_TEST_PANEL_HOST=1): on the page, on the sidebar, or when the browser window takes the focus. A press inside
// keeps them, and Settings stays open.
const assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,makeTab,toolWindows})=>{const {session}=require('electron');let failed=0;
 const check=(name,fn)=>{try{fn();console.log('ok',name);}catch(e){failed++;console.log('FAIL',name,e.message);}};
 session.fromPartition('persist:smoke').protocol.handle('https',()=>new Response('<!doctype html><title>Page</title><body style="height:3000px">Page</body>',{headers:{'content-type':'text/html'}}));
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 const page=makeTab('https://example.com/',true).view.webContents;await wait(1800);
 const press=(wc,x,y)=>{for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,x,y,button:'left',clickCount:1});};
 const outside={page:()=>press(page,600,200),sidebar:()=>press(win.webContents,120,Math.round(win.getContentSize()[1]*.6)),window:()=>{win.focus();if(!process.env.PRISM_TEST_PANEL_HOST)press(win.webContents,120,300);}};
 for(const section of ['quick-spectrum','quick-downloads'])for(const [where,go] of Object.entries(outside)){
  await action('open-tool',{section,anchor:{x:240,y:700,left:12}});await wait(500);
  press(toolWindows.get().webContents,60,40);await wait(250);check(section+' stays open for a press inside',()=>assert.ok(toolWindows.visible()));
  go();await wait(350);check(section+' closes for a press on the '+where,()=>assert.equal(toolWindows.visible(),false));if(toolWindows.visible())toolWindows.closeAll();await wait(350);}
 await action('open-tool',{section:'appearance'});await wait(600);press(page,600,200);await wait(300);check('Settings stays open',()=>assert.ok(toolWindows.visible()));toolWindows.closeAll();
 check('no listener is left behind',()=>assert.equal(win.webContents.listenerCount('before-mouse-event')+page.listenerCount('before-mouse-event'),0));
 console.log(failed?'POPOVER DISMISS FLOW FAILED':'POPOVER DISMISS FLOW PASSED');app.exit(failed?1:0);};
