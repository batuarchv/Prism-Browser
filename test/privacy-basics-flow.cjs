// 0.70 privacy basics in the real app (PRISM_TEST_FLOW=privacy-basics-flow.cjs). Cloud only: it needs root (ports 80
// and 443 on 127.0.0.1/127.0.0.2), a throwaway certificate in PRISM_TEST_CERT (key.pem + cert.pem) and these switches:
//   --ignore-certificate-errors --host-resolver-rules="MAP *.site.com 127.0.0.1, MAP *.other.com 127.0.0.1, MAP plain-site.net 127.0.0.2"
// Checks: HTTPS first (upgrade, no-HTTPS fallback, HTTPS that sends you back), cookies from other sites (header,
// Set-Cookie and document.cookie in a frame; same company allowed; site menu exception; switch off), Clear browsing
// data for a time range, and the new Settings rows. PRISM_TEST_SHOTS=dir saves pictures of the panes.
const assert=require('node:assert/strict'),http=require('node:http'),https=require('node:https'),fs=require('node:fs'),path=require('node:path');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,makeTab,selectTab,tabs,action,settings,toolWindows})=>{const {session}=require('electron');
 try{await win.webContents.executeJavaScript('typeof finishSetup==="function"&&finishSetup()');}catch{}
 const seen=[];// what the tracker received
 const pages={
  'first.site.com':(q,r)=>{r.writeHead(200,{'content-type':'text/html','set-cookie':'own=1; Secure; SameSite=None; Path=/; Domain=site.com'});r.end(`<!doctype html><title>first</title><img src="https://pixel.other.com/px"><img src="https://static.site.com/px"><iframe src="https://frame.other.com/frame"></iframe><script>addEventListener('message',e=>{document.title='frame:'+e.data;});</script>`);},
  'pixel.other.com':(q,r)=>{seen.push({path:q.url,cookie:q.headers.cookie||''});if(q.url==='/set'){r.writeHead(200,{'content-type':'text/html','set-cookie':'track=42; Secure; SameSite=None; Path=/; Domain=other.com; Max-Age=9999'});r.end('<title>set</title>');return;}r.writeHead(200,{'content-type':'image/gif','set-cookie':'again=1; Secure; SameSite=None; Path=/; Domain=other.com'});r.end();},
  'frame.other.com':(q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(`<script>parent.postMessage(document.cookie||'none','*');</script>`);},
  'static.site.com':(q,r)=>{seen.push({path:'static',cookie:q.headers.cookie||''});r.writeHead(204);r.end();},
  'secure-site.com':(q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end('<title>secure ok</title>');},
  'loop-site.com':(q,r)=>{r.writeHead(301,{location:'http://loop-site.com/'});r.end();}
 };
 const dir=process.env.PRISM_TEST_CERT;const tls={key:fs.readFileSync(path.join(dir,'key.pem')),cert:fs.readFileSync(path.join(dir,'cert.pem'))};
 const route=(q,r)=>{const h=(q.headers.host||'').split(':')[0];(pages[h]||((q,r)=>{r.writeHead(404);r.end();}))(q,r);};
 const secure=https.createServer(tls,route);await new Promise(r=>secure.listen(443,'127.0.0.1',r));
 const plain=http.createServer((q,r)=>{const h=(q.headers.host||'').split(':')[0];r.writeHead(200,{'content-type':'text/html'});r.end(`<title>plain ${h}</title>`);});await new Promise(r=>plain.listen(80,'127.0.0.1',r));
 const plain2=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end('<title>plain only</title>');});await new Promise(r=>plain2.listen(80,'127.0.0.2',r));
 const open=async(url,until)=>{const t=makeTab(url,true);selectTab(t.id);for(let i=0;i<60;i++){await wait(200);const wc=t.view?.webContents;if(wc&&!wc.isLoading()&&until(wc))break;}await wait(400);return t;};
 const urlOf=t=>t.view.webContents.getURL(),titleOf=t=>t.view.webContents.getTitle();

 // ---- HTTPS first
 const s1=await open('http://secure-site.com/',wc=>wc.getURL().startsWith('https:'));
 console.log('UPGRADE',urlOf(s1));assert.equal(urlOf(s1),'https://secure-site.com/');
 const s2=await open('http://plain-site.net/',wc=>wc.getTitle()==='plain only');
 console.log('FALLBACK',urlOf(s2),titleOf(s2));assert.equal(urlOf(s2),'http://plain-site.net/');assert.equal(titleOf(s2),'plain only');
 const s3=await open('http://loop-site.com/',wc=>/^plain/.test(wc.getTitle()));
 console.log('LOOP',urlOf(s3),titleOf(s3));assert.equal(urlOf(s3),'http://loop-site.com/');
 await action('set-setting',{key:'httpsFirst',value:false});
 const s4=await open('http://secure-site.com/',wc=>/plain/.test(wc.getTitle()));assert.equal(urlOf(s4),'http://secure-site.com/','switch off');
 await action('set-setting',{key:'httpsFirst',value:true});

 // ---- Cookies from other sites
 await open('https://pixel.other.com/set',wc=>wc.getTitle()==='set');// first party: the cookie is kept
 const jar=session.fromPartition('persist:prism-smoke');void jar;
 seen.length=0;let page=await open('https://first.site.com/',wc=>wc.getTitle().startsWith('frame:'));
 const blocked={tracker:seen.find(x=>x.path==='/px')?.cookie,frame:titleOf(page),own:seen.find(x=>x.path==='static')?.cookie};console.log('BLOCKED',JSON.stringify(blocked));
 assert.equal(blocked.tracker,'','no cookie to the tracker');assert.equal(blocked.frame,'frame:none','frame sees no cookie');assert.match(blocked.own,/own=1/,'same site keeps cookies');
 const cookies=await page.view.webContents.session.cookies.get({domain:'other.com'});assert.ok(!cookies.some(c=>c.name==='again'),'Set-Cookie from the tracker dropped');assert.ok(cookies.some(c=>c.name==='track'),'first-party cookie kept');
 // The site menu lets this site off.
 const info=await action('site-info');console.log('SITE',JSON.stringify(info.othersCookies));assert.deepEqual(info.othersCookies,{site:'site.com',allowed:false});
 await action('site-others-cookies',{allow:true});assert.deepEqual(settings.cookieSites,['site.com']);
 seen.length=0;page.view.webContents.reload();for(let i=0;i<40&&!seen.some(x=>x.path==='/px');i++)await wait(200);await wait(800);
 const allowed={tracker:seen.find(x=>x.path==='/px')?.cookie,frame:titleOf(page)};console.log('ALLOWED',JSON.stringify(allowed));assert.match(allowed.tracker,/track=42/);assert.match(allowed.frame,/track=42/);
 await action('site-others-cookies',{allow:false});assert.deepEqual(settings.cookieSites,[]);

 // ---- Settings rows
 // The Settings surface (its own web contents) shows the new rows.
 const tool=async(section,js)=>{await action('open-tool',{section});await wait(900);return toolWindows.get().webContents.executeJavaScript(js);};
 const g=await tool('general',`(()=>{const row=document.querySelector('.default-browser-row');return {row:!!row,text:row?.innerText.replace(/\\s+/g,' ')};})()`);
 const sw=await tool('blocking',`[...document.querySelectorAll('section[data-pane=blocking] input[data-setting]')].map(i=>i.dataset.setting+':'+i.checked)`);
 await action('clear-data-open');await wait(900);
 const card=await toolWindows.get().webContents.executeJavaScript(`(()=>{const card=document.getElementById('clear-data');return {open:card?.open,visible:!document.querySelector('section[data-pane=history]').hidden,rows:card?.querySelectorAll('.setting-row').length,oldButton:[...document.querySelectorAll('section[data-pane=history] button')].some(b=>b.textContent==='Clear history')};})()`);
 console.log('UI',JSON.stringify({g,sw,card}));assert.ok(g.row);assert.equal(g.text,'Default browser Move Prism to Applications first','not packaged in tests: no button');assert.deepEqual(sw,['httpsFirst:true','blockThirdPartyCookies:true']);
 assert.equal(card.open,true);assert.equal(card.visible,true);assert.equal(card.rows,4);assert.equal(card.oldButton,false);
 if(process.env.PRISM_TEST_SHOTS){const out=process.env.PRISM_TEST_SHOTS;fs.mkdirSync(out,{recursive:true});
  for(const theme of (process.env.PRISM_TEST_THEMES||'light').split(',')){await action('set-setting',{key:'theme',value:theme});await wait(900);
   for(const pane of ['history','general','blocking']){if(pane==='history'){await action('clear-data-open');}else await action('open-tool',{section:pane});await wait(900);const wc=toolWindows.get().webContents;
    if(pane==='blocking')await wc.executeJavaScript(`document.querySelector('section[data-pane=blocking] input[data-setting=httpsFirst]')?.closest('.settings-group')?.scrollIntoView({block:'center'})`);await wait(400);
    fs.writeFileSync(path.join(out,`${pane}-${theme}.png`),(await win.webContents.capturePage()).toPNG());fs.writeFileSync(path.join(out,`${pane}-${theme}-tool.png`),(await wc.capturePage()).toPNG());}}
  await action('set-setting',{key:'theme',value:'light'});}
 // The site menu's new row.
 await action('open-tool',{section:'quick-site'});await wait(900);
 const siteRow=await toolWindows.get().webContents.executeJavaScript(`[...document.querySelectorAll('.site-row .site-name')].map(n=>n.textContent)`);console.log('SITE_ROWS',JSON.stringify(siteRow));assert.ok(siteRow.includes('Allow cookies from other sites'));
 if(process.env.PRISM_TEST_SHOTS)fs.writeFileSync(path.join(process.env.PRISM_TEST_SHOTS,'site-menu.png'),(await toolWindows.get().webContents.capturePage()).toPNG());
 // ---- Clear browsing data, last hour
 const ses=s1.view.webContents.session;await ses.cookies.set({url:'https://keep-site.com/',name:'stay',value:'1',expirationDate:Date.now()/1000+9999});
 const before=(await ses.cookies.get({})).map(c=>c.domain+':'+c.name).sort();
 const result=await action('clear-browsing-data',{range:'hour',history:true,cookies:true,cache:true});console.log('CLEAR',JSON.stringify(result));
 const after=(await ses.cookies.get({})).map(c=>c.domain+':'+c.name).sort();console.log('COOKIES',JSON.stringify({before,after}));
 assert.ok(after.includes('keep-site.com:stay'),'a site not visited in the range keeps its cookie');assert.ok(!after.some(c=>/other\.com:track|site\.com:own/.test(c)),'visited sites signed out');
 const hist=await action('history-list','');assert.ok(!hist.some(h=>/first\.site\.com|secure-site/.test(h.url)),'history from the hour gone');
 // ---- Firefox import (a synthetic profile in a stand-in home folder)
 {const os=require('node:os'),{dialog}=require('electron');const home=fs.mkdtempSync(path.join(os.tmpdir(),'prism-ff-flow-'));require('./firefox-fixture.cjs').makeProfile(path.join(home,'Library','Application Support','Firefox'));process.env.PRISM_IMPORT_HOME=home;
  const sources=await action('import-sources');const ff=sources.find(b=>b.id==='firefox');console.log('FIREFOX_SOURCE',JSON.stringify(ff&&{name:ff.name,profiles:ff.profiles.map(p=>p.id)}));assert.ok(ff?.gecko);
  const box=dialog.showMessageBox,prompts=[];dialog.showMessageBox=async(_w,o)=>{prompts.push(o);return {response:1};};
  try{const r=await action('import-browser',{browser:'firefox',profile:ff.profiles[0].id});console.log('FIREFOX_IMPORT',JSON.stringify(r),JSON.stringify(prompts[0]?.detail));
   assert.deepEqual(r.imported,{bookmarks:3,passwords:1,cards:0,contacts:0,history:3});assert.ok(!/macOS will ask/.test(prompts[0].detail),'no Keychain prompt for Firefox');}
  finally{dialog.showMessageBox=box;}
  if(process.env.PRISM_TEST_SHOTS){await action('open-tool',{section:'imports'});await wait(1500);fs.writeFileSync(path.join(process.env.PRISM_TEST_SHOTS,'imports.png'),(await toolWindows.get().webContents.capturePage()).toPNG());}
  fs.rmSync(home,{recursive:true,force:true});}
 console.log('PRIVACY_BASICS_FLOW_OK');secure.close();plain.close();plain2.close();if(process.env.PRISM_TEST_FLOW?.includes('privacy-basics-flow'))app.exit(0);};
