// Passwords 0.60: the saved-account picker shows by itself when a sign-in form is on screen, the fill menu opens on
// username and email fields (not only password fields), filling needs no Touch ID, sign-up and unrelated fields get no
// picker, and FedCM is off so Google's One Tap can fall back to its own prompt. Run: PRISM_TEST_FLOW=passwords-060-flow.cjs.
const fs=require('node:fs'),path=require('node:path'),https=require('node:https'),{execFileSync}=require('node:child_process');
const {session,safeStorage}=require('electron');const wait=ms=>new Promise(r=>setTimeout(r,ms));
const page=(title,body)=>`<!doctype html><meta charset=utf-8><title>${title}</title><style>body{font:16px sans-serif;padding:40px}input,button{display:block;margin:10px 0;font-size:16px;height:34px;width:280px}</style>${body}`;
exports.run=async({app,makeTab,action,snapshot,autofill,secureFile})=>{
 const ok=(c,m)=>{if(!c)throw Error('FAILED: '+m);console.log('ok -',m);};
 const shots=process.env.PRISM_SHOTS||path.resolve(__dirname,'../reports/0.60.0');fs.mkdirSync(shots,{recursive:true});
 const shot=name=>{try{execFileSync('import',['-window','root',path.join(shots,name+'.png')],{stdio:'ignore'});}catch{}};
 const dir=app.getPath('userData');fs.mkdirSync(dir,{recursive:true});const cert=path.join(dir,'pw-cert.pem'),key=path.join(dir,'pw-key.pem');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=localhost'],{stdio:'ignore'});
 const pages={
  '/login':()=>page('Log in','<h2>Welcome back</h2><form><input id=user name=login placeholder="Email or username"><input id=pass type=password placeholder=Password><button>Log in</button></form>'),
  '/below':()=>page('Log in','<div style="height:2400px">Scroll down</div><form><input id=user name=login placeholder="Email or username"><input id=pass type=password></form>'),
  '/signin':()=>page('Sign in','<form><input id=user type=text name=identifier placeholder="Email or phone"><button>Next</button></form>'),
  '/signup':()=>page('Create account','<form><input id=user name=email placeholder="Email"><input id=p1 type=password><input id=p2 type=password><button>Create</button></form>'),
  '/search':()=>page('Shop','<form><input id=q name=q placeholder="Search products"><input id=city name=city placeholder="City"></form>')};
 const server=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},(req,res)=>{res.setHeader('Content-Type','text/html');res.end((pages[req.url.split('?')[0]]||pages['/login'])());});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`https://127.0.0.1:${server.address().port}`;
 session.fromPartition(snapshot().browserPartition).setCertificateVerifyProc((request,callback)=>callback(request.hostname==='127.0.0.1'?0:-3));
 const entries=[{origin,username:'ada@example.com',password:'fixture-one'},{origin,username:'grace',password:'fixture-two'}];
 const vault=path.join(dir,'passwords.enc');fs.writeFileSync(vault,await safeStorage.encryptStringAsync(JSON.stringify(entries)));await secureFile(vault).reload();
 const until=async(f,ms=6000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await f())return true;await wait(120);}return false;};
 const open=async url=>{const tab=makeTab(origin+url);await until(()=>tab.view?.webContents.getURL().endsWith(url)&&!tab.view.webContents.isLoading(),10000);return tab;};
 const click=async(wc,sel)=>{const r=await wc.executeJavaScript(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}})()`);for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,x:r.x,y:r.y,button:'left',clickCount:1});await wait(150);};
 const val=(wc,sel)=>wc.executeJavaScript(`document.querySelector(${JSON.stringify(sel)}).value`);
 const pick=async i=>{await wait(650);await autofill.view().webContents.executeJavaScript(`document.querySelectorAll('#rows button')[${i}].click()`);};
 try{
  await wait(1200);
  // 1. A sign-in form on screen: the picker shows by itself, saved account first, the other under "Other accounts".
  let tab=await open('/login'),wc=tab.view.webContents;
  ok(await until(()=>autofill.status().visible),'the account picker shows without clicking anything');
  const rows=autofill.status().rows;ok(rows.length===2&&rows[0].detail==='Fill this account'&&rows[1].detail==='Saved password','rows: '+JSON.stringify(rows.map(r=>[r.label,r.detail])));
  ok(!JSON.stringify(autofill.status()).includes('fixture-'),'the picker never holds a password');
  ok(await autofill.view().webContents.executeJavaScript(`document.querySelector('.section')?.textContent`)==='Other accounts','"Other accounts" heads the second account');
  shot('auto-picker');
  // A click in its first half second is ignored (a click meant for the page can't land on it).
  await autofill.view().webContents.executeJavaScript(`document.querySelectorAll('#rows button')[0].click()`);await wait(200);ok(await val(wc,'#pass')==='','an instant click does nothing');
  process.env.PRISM_TEST_DENY_TOUCH_ID='1';
  await pick(1);ok(await until(async()=>await val(wc,'#pass')==='fixture-two'&&await val(wc,'#user')==='grace'),'choosing the other account fills it, with no Touch ID');
  ok(!autofill.status().visible,'the picker closes after filling');
  // 2. It shows once per page: closing it keeps it closed; clicking the username field (a plain text field) opens it.
  tab=await open('/login');wc=tab.view.webContents;await until(()=>autofill.status().visible);autofill.dismiss();await wait(1200);ok(!autofill.status().visible,'closed stays closed');
  await click(wc,'#user');ok(await until(()=>autofill.status().visible),'clicking the username field opens the fill menu');
  ok(autofill.status().rows[0].detail==='Saved password','that is the ordinary fill menu');shot('username-click');
  await pick(0);ok(await until(async()=>await val(wc,'#pass')==='fixture-one'&&await val(wc,'#user')==='ada@example.com'),'the username field\'s menu fills username and password');
  // 3. Right-click → Fill Password / key button fill without Touch ID too.
  tab=await open('/login');wc=tab.view.webContents;autofill.dismiss();await click(wc,'#user');autofill.dismiss();
  let r=await action('fill-password',{origin,username:'grace'});ok(await val(wc,'#pass')==='fixture-two','Fill Password fills without Touch ID: '+JSON.stringify(r));
  delete process.env.PRISM_TEST_DENY_TOUCH_ID;
  // 4. A username-only sign-in step (Google style) gets the picker; a form below the fold doesn't until it's on screen.
  tab=await open('/signin');ok(await until(()=>autofill.status().visible),'a username-only sign-in step shows the picker');autofill.dismiss();
  tab=await open('/below');await wait(1500);ok(!autofill.status().visible,'a form below the fold shows nothing');
  // 5. Sign-up forms and unrelated fields: nothing.
  tab=await open('/signup');await wait(1500);ok(!autofill.status().visible,'a sign-up form shows no picker');
  tab=await open('/search');wc=tab.view.webContents;await wait(800);await click(wc,'#q');await wait(600);ok(!autofill.status().visible,'a search field opens no fill menu');
  await click(wc,'#city');await wait(600);ok(!autofill.status().visible,'a city field opens no fill menu');
  // 6. FedCM is off, so Google One Tap uses its own prompt instead of failing silently.
  ok(await wc.executeJavaScript(`typeof IdentityCredential`)==='undefined','FedCM is turned off in pages');
  console.log('FLOW PASSWORDS-060 OK');server.close();app.exit(0);
 }catch(error){console.error(error);server.close();app.exit(1);}
};
