// AutoFill 0.72: contacts in the list under the field, "Use Strong Password" on a sign-up form (filled into both boxes,
// saved at once, then named by the sign-up), the save offer after a sign-up form, and saved passwords from the same
// site's other subdomains. Run: PRISM_TEST_FLOW=autofill-072-flow.cjs, with --no-proxy-server and
// --host-resolver-rules="MAP *.prism.test 127.0.0.1" for the subdomain check.
const fs=require('node:fs'),path=require('node:path'),https=require('node:https'),{execFileSync}=require('node:child_process');
const {session}=require('electron');const wait=ms=>new Promise(r=>setTimeout(r,ms));
const page=body=>`<!doctype html><meta charset=utf-8><title>Form</title><style>body{font:16px sans-serif;padding:30px}input,select,button{display:block;margin:8px 0;font-size:16px;height:32px;width:260px}</style>${body}`;
exports.run=async({app,win,makeTab,action,snapshot,settings,savePrompt,autofill,passwords,secureFile})=>{
 const ok=(c,m)=>{if(!c)throw Error('FAILED: '+m);console.log('ok -',m);};
 const shots=process.env.PRISM_SHOTS||path.resolve(__dirname,'../reports/autofill-072');fs.mkdirSync(shots,{recursive:true});
 const dir=app.getPath('userData');fs.mkdirSync(dir,{recursive:true});const cert=path.join(dir,'af-cert.pem'),key=path.join(dir,'af-key.pem');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=localhost'],{stdio:'ignore'});
 const pages={
  '/shipping':()=>page('<form><input id=name autocomplete=name placeholder="Full name"><input id=email type=email placeholder=Email><input id=tel name=phone placeholder=Phone><input id=street name=address1 placeholder="Street address"><input id=city name=city placeholder=City><input id=zip name=postalCode placeholder="Postal code"></form>'),
  '/comment':()=>page('<form><input id=q name=title placeholder="Title"><textarea id=body></textarea></form>'),
  '/signup':()=>page(`<form onsubmit="event.preventDefault();setTimeout(()=>location.href='/welcome',300)"><input id=email type=email autocomplete=email placeholder=Email><input id=p1 type=password autocomplete=new-password placeholder=Password><input id=p2 type=password autocomplete=new-password placeholder="Confirm password"><button id=go>Create account</button></form>`),
  '/signup2':()=>page(`<form onsubmit="event.preventDefault();setTimeout(()=>location.href='/welcome',300)"><input id=user name=username placeholder=Username><input id=p1 type=password placeholder=Password><input id=p2 type=password placeholder="Repeat password"><button id=go>Sign up</button></form>`),
  '/login':()=>page('<form><input id=user autocomplete=username placeholder=Username><input id=pw type=password autocomplete=current-password placeholder=Password><button>Sign in</button></form>'),
  '/deliver':()=>page(`<form onsubmit="event.preventDefault();setTimeout(()=>location.href='/welcome',300)"><input id=first name=firstName placeholder="First name"><input id=last name=lastName placeholder="Last name"><input id=street name=address1 placeholder="Street address"><input id=city name=city placeholder=City><input id=zip name=postalCode placeholder="Postal code"><input id=tel name=phone placeholder=Phone><input id=card autocomplete=cc-number><button id=go>Continue</button></form>`),
  '/welcome':()=>page('<h1>Welcome</h1>')};
 const handler=(req,res)=>{res.setHeader('Content-Type','text/html');res.end((pages[req.url.split('?')[0]]||pages['/welcome'])());};
 const server=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},handler);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const port=server.address().port,origin=`https://127.0.0.1:${port}`;
 session.fromPartition(snapshot().browserPartition).setCertificateVerifyProc((request,callback)=>callback(['127.0.0.1','www.prism.test','login.prism.test'].includes(request.hostname)?0:-3));
 const open=async(url,base=origin)=>{const tab=makeTab(base+url);for(let i=0;i<100&&!(tab.view?.webContents.getURL().endsWith(url)&&!tab.view.webContents.isLoading());i++)await wait(100);await wait(700);return tab;};
 const click=async(wc,sel)=>{const r=await wc.executeJavaScript(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}})()`);for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,x:r.x,y:r.y,button:'left',clickCount:1});await wait(150);};
 const type=async(wc,sel,text)=>{await click(wc,sel);wc.insertText(text);await wait(80);};
 const val=(f,sel)=>f.executeJavaScript(`document.querySelector(${JSON.stringify(sel)})?.value`);
 const until=async(f,ms=6000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await f())return true;await wait(150);}return false;};
 const vault=()=>secureFile(path.join(dir,'passwords.enc')).read();
 const pick=()=>autofill.view().webContents.executeJavaScript("document.querySelector('#rows button').click()");
 const panel=()=>autofill.view().webContents.executeJavaScript("({title:document.getElementById('title').textContent,footer:document.querySelector('footer').textContent,rows:[...document.querySelectorAll('#rows button')].map(b=>b.innerText)})");
 settings.autofillSuggestions=true;settings.offerSavePasswords=true;
 try{
  await wait(1200);
  // 1. Contacts in the list under the field.
  let r=await action('contact-save',{name:'Ada Lovelace',email:'ada@example.com',phone:'+90 555 000 0000',street:'1 Analytical St',city:'London',postalCode:'N1 9GU'});ok(!r?.error,'a contact saves');
  let tab=await open('/shipping'),wc=tab.view.webContents;await click(wc,'#name');
  ok(await until(()=>autofill.status().visible&&autofill.status().rows[0]?.label==='Ada Lovelace'),'clicking a name field offers the saved contact: '+JSON.stringify(autofill.status().rows));
  let p=await panel();ok(p.title==='Contacts','the list is titled Contacts');
  try{fs.writeFileSync(path.join(shots,'contact-list.png'),(await autofill.view().webContents.capturePage()).toPNG());}catch{}
  await pick();ok(await until(async()=>await val(wc,'#email')==='ada@example.com'),'choosing it fills the form');
  ok(await val(wc,'#name')==='Ada Lovelace'&&await val(wc,'#street')==='1 Analytical St'&&await val(wc,'#zip')==='N1 9GU'&&await val(wc,'#city')==='London','name, street, city and postcode are filled');
  // A plain form (title + text) offers nothing.
  tab=await open('/comment');wc=tab.view.webContents;await click(wc,'#q');await wait(900);ok(!autofill.status().visible,'a lone title box offers no contact');
  // 2. Use Strong Password on a sign-up form with an email typed first: both boxes get it, it is saved at once.
  tab=await open('/signup');wc=tab.view.webContents;await type(wc,'#email','grace@example.com');await click(wc,'#p1');
  ok(await until(()=>autofill.status().visible&&autofill.status().rows[0]?.label==='Use Strong Password'),'a new-password field offers a strong password: '+JSON.stringify(autofill.status().rows));
  const shown=autofill.status().rows[0].detail;ok(/^[A-Za-z0-9]{6}-[A-Za-z0-9]{6}-[A-Za-z0-9]{6}$/.test(shown),'the suggestion shows the password: '+shown);
  try{fs.writeFileSync(path.join(shots,'strong-password.png'),(await autofill.view().webContents.capturePage()).toPNG());}catch{}
  await pick();ok(await until(async()=>await val(wc,'#p1')===shown&&await val(wc,'#p2')===shown),'both password boxes get it');
  ok(await until(()=>vault().some(e=>e.origin===origin&&e.username==='grace@example.com'&&e.password===shown)),'it is saved in Prism right away, with the email');
  await click(wc,'#go');await until(()=>wc.getURL().endsWith('/welcome'),4000);await wait(1500);
  ok(!savePrompt().visible(),'the sign-up asks nothing more (already saved)');
  ok(vault().filter(e=>e.origin===origin).length===1,'one login, not two');
  // 3. Strong password before a username: saved without a name, then the sign-up names it (no second row).
  tab=await open('/signup2');wc=tab.view.webContents;await click(wc,'#p1');await until(()=>autofill.status().visible);const second=autofill.status().rows[0].detail;await pick();
  ok(await until(()=>vault().some(e=>e.origin===origin&&!e.username&&e.password===second)),'saved at once without a username');
  await type(wc,'#user','alan');await click(wc,'#go');
  ok(await until(()=>vault().some(e=>e.origin===origin&&e.username==='alan'&&e.password===second)&&!vault().some(e=>e.origin===origin&&!e.username),9000),'the sign-up names the saved row: '+JSON.stringify(vault().map(e=>e.username)));
  // 4. A typed sign-up password (two boxes) gets the Save password? offer.
  tab=await open('/signup2');wc=tab.view.webContents;await type(wc,'#user','hopper');await type(wc,'#p1','Typed-pass-123');await type(wc,'#p2','Typed-pass-123');await click(wc,'#go');
  ok(await until(()=>savePrompt().visible(),9000),'a typed sign-up offers to save the password');
  const st=await savePrompt().window().webContents.executeJavaScript(`({title:document.getElementById('title').textContent,user:document.getElementById('username').value,pass:document.getElementById('password').value})`);
  ok(st.user==='hopper'&&st.pass==='Typed-pass-123','the offer holds the new account: '+st.title);
  await savePrompt().window().webContents.executeJavaScript(`document.getElementById('save').click()`);ok(await until(()=>vault().some(e=>e.username==='hopper')),'Save stores it');
  await until(()=>!savePrompt().visible(),3000);
  // 5. Passwords from the same site's other subdomains (login.prism.test → www.prism.test; run with --host-resolver-rules="MAP *.prism.test 127.0.0.1").
  await passwords.saveGenerated({origin:`https://login.prism.test:${port}`,username:'sub-user',password:'Sub-pass-456'});
  tab=await open('/login',`https://www.prism.test:${port}`);wc=tab.view.webContents;await click(wc,'#user');
  ok(await until(()=>autofill.status().visible&&autofill.status().rows.some(x=>x.label==='sub-user')),'a login saved on another subdomain is offered: '+JSON.stringify(autofill.status().rows));
  ok(autofill.status().rows.find(x=>x.label==='sub-user').detail.includes('login.prism.test'),'and says where it was saved');
  await autofill.view().webContents.executeJavaScript("[...document.querySelectorAll('#rows button')].find(b=>b.innerText.includes('sub-user')).click()");
  ok(await until(async()=>await val(wc,'#pw')==='Sub-pass-456'&&await val(wc,'#user')==='sub-user'),'choosing it fills the page');
  // 6. Save contact? after an address form the person typed; nothing the second time; a new phone updates it.
  const contacts=()=>action('contact-list'),send=async phone=>{tab=await open('/deliver');wc=tab.view.webContents;await type(wc,'#first','Grace');await type(wc,'#last','Hopper');await type(wc,'#street','5 Navy Yard');await type(wc,'#city','Arlington');await type(wc,'#zip','22202');await type(wc,'#tel',phone);await click(wc,'#go');};
  const contactPanel=()=>savePrompt().window().webContents.executeJavaScript(`({title:document.getElementById('title').textContent,name:document.getElementById('username').value,summary:document.getElementById('card-summary').textContent})`);
  const answer=id=>savePrompt().window().webContents.executeJavaScript(`document.getElementById('${id}').click()`);
  const before=(await contacts()).length;await send('555 0100');ok(await until(()=>savePrompt().visible(),9000),'a typed address form offers to save a contact');await wait(500);
  let cp=await contactPanel();ok(cp.title==='Save contact?'&&cp.name==='Grace Hopper'&&cp.summary==='5 Navy Yard, Arlington, 22202','the panel shows name and address: '+JSON.stringify(cp));
  try{fs.writeFileSync(path.join(shots,'save-contact.png'),(await savePrompt().window().webContents.capturePage()).toPNG());}catch{}
  await answer('save');ok(await until(async()=>(await contacts()).some(a=>a.name==='Grace Hopper'&&a.given==='Grace'&&a.phone==='555 0100'&&a.postalCode==='22202')),'Save stores it');await until(()=>!savePrompt().window().isVisible(),3000);
  await send('555 0100');await wait(5000);ok(!savePrompt().visible(),'the same address is not offered again');
  const kept=(await contacts()).find(a=>a.name==='Grace Hopper').id;await send('555 0199');ok(await until(()=>savePrompt().visible(),9000),'a new phone number is offered');await wait(500);cp=await contactPanel();ok(cp.title==='Update contact?','as an update');
  await answer('save');ok(await until(async()=>(await contacts()).some(a=>a.id===kept&&a.phone==='555 0199'))&&(await contacts()).length===before+1,'the saved contact is updated, not doubled');await until(()=>!savePrompt().window().isVisible(),3000);
  await action('set-setting',{key:'offerSaveContacts',value:false});await send('555 0300');await wait(5000);ok(!savePrompt().visible(),'turned off in Settings: no offer');
  console.log('AUTOFILL 072 OK');
 }catch(error){console.error(error);server.close();app.exit(1);return;}
 server.close();app.exit(0);
};
