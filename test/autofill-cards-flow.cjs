// AutoFill cards and contacts (0.56): fill a heuristic checkout form, split payment frames (same origin only), the
// dropdown under a card field, Touch ID refusal, contact fill, and the Save card? panel after a checkout that goes
// through (and none after one that stays on the form). Run: PRISM_TEST_FLOW=autofill-cards-flow.cjs.
const fs=require('node:fs'),path=require('node:path'),https=require('node:https'),{execFileSync}=require('node:child_process');
const {session}=require('electron');const wait=ms=>new Promise(r=>setTimeout(r,ms));
const page=body=>`<!doctype html><meta charset=utf-8><title>Checkout</title><style>body{font:16px sans-serif;padding:30px}input,select,button{display:block;margin:8px 0;font-size:16px;height:32px;width:260px}iframe{border:0;width:300px;height:60px}</style>${body}`;
exports.run=async({app,win,makeTab,action,snapshot,settings,savePrompt,autofill,wallet,fillCard,fillContact})=>{
 const ok=(c,m)=>{if(!c)throw Error('FAILED: '+m);console.log('ok -',m);};
 const shots=process.env.PRISM_SHOTS||path.resolve(__dirname,'../reports/autofill-cards');fs.mkdirSync(shots,{recursive:true});
 const dir=app.getPath('userData');fs.mkdirSync(dir,{recursive:true});const cert=path.join(dir,'af-cert.pem'),key=path.join(dir,'af-key.pem');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=localhost'],{stdio:'ignore'});
 let other='';
 const pages={
  '/checkout':()=>page(`<form id=f><label>Kart üzerindeki isim<input id=name></label><label>Kart numarası<input id=number></label><select id=m name=expMonth><option value="">Ay</option>${Array.from({length:12},(_,i)=>`<option value="${i+1}">${String(i+1).padStart(2,'0')}</option>`).join('')}</select><select id=y name=expYear><option value="">Yıl</option><option>2029</option><option>2030</option><option>2031</option></select><input id=cvc name=cvv placeholder=CVC><input id=bait autocomplete=cc-number style="opacity:0;position:absolute;left:0;top:0"></form><iframe id=same src="/field"></iframe><iframe id=other src="${other}/field"></iframe>`),
  '/field':()=>page('<input id=num autocomplete=cc-number placeholder="Card number">'),
  '/address':()=>page('<form><input id=first name=firstName><input id=last name=lastName><input id=email type=email><input id=tel type=tel><input id=street name=address1><input id=city name=city><input id=zip name=postalCode><select id=country name=country><option value="US">United States</option><option value="TR">Türkiye</option></select></form>'),
  '/pay':()=>page(`<form onsubmit="event.preventDefault();setTimeout(()=>location.href='/done',300)"><input id=name autocomplete=cc-name><input id=number autocomplete=cc-number><input id=exp autocomplete=cc-exp placeholder="MM / YY"><input id=cvc autocomplete=cc-csc><button id=go>Pay now</button></form>`),
  '/declined':()=>page(`<form onsubmit="event.preventDefault();document.title='Declined'"><input id=name autocomplete=cc-name><input id=number autocomplete=cc-number><input id=exp autocomplete=cc-exp><button id=go>Pay</button></form>`),
  '/done':()=>page('<h1>Thanks</h1>')};
 const handler=(req,res)=>{res.setHeader('Content-Type','text/html');res.end((pages[req.url.split('?')[0]]||pages['/done'])());};
 const opts={key:fs.readFileSync(key),cert:fs.readFileSync(cert)};const server=https.createServer(opts,handler),server2=https.createServer(opts,handler);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));await new Promise(r=>server2.listen(0,'127.0.0.1',r));
 const origin=`https://127.0.0.1:${server.address().port}`;other=`https://127.0.0.1:${server2.address().port}`;
 session.fromPartition(snapshot().browserPartition).setCertificateVerifyProc((request,callback)=>callback(request.hostname==='127.0.0.1'?0:-3));
 const open=async url=>{const tab=makeTab(origin+url);for(let i=0;i<100&&!(tab.view?.webContents.getURL().endsWith(url)&&!tab.view.webContents.isLoading());i++)await wait(100);await wait(600);return tab;};
 const click=async(wc,sel)=>{const r=await wc.executeJavaScript(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}})()`);for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,x:r.x,y:r.y,button:'left',clickCount:1});await wait(120);};
 const type=async(wc,sel,text)=>{await click(wc,sel);wc.insertText(text);await wait(80);};
 const val=(f,sel)=>f.executeJavaScript(`document.querySelector(${JSON.stringify(sel)})?.value`);
 const until=async(f,ms=6000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await f())return true;await wait(150);}return false;};
 const prompt=()=>savePrompt().window();
 try{
  await wait(1200);
  let r=await action('wallet-save',{name:'Ada Lovelace',number:'4111 1111 1111 1111',month:8,year:2030,nickname:'Travel'});ok(!r?.error,'a card saves');
  const list=await action('wallet-list');ok(list.length===1&&list[0].last4==='1111'&&list[0].brand==='visa'&&!JSON.stringify(list).includes('4111111111111111'),'the list is masked: '+JSON.stringify(list[0]));
  ok(!fs.readFileSync(path.join(dir,'cards.enc')).includes(Buffer.from('4111111111111111')),'cards.enc holds no readable number');
  const id=list[0].id;
  // 1. Heuristic form in the page, selects included; the hidden bait field and the security code stay empty.
  let tab=await open('/checkout');let wc=tab.view.webContents;await click(wc,'#name');
  r=await fillCard(tab,wc.mainFrame,id);ok(r?.message,'fillCard reports: '+JSON.stringify(r));
  ok(await val(wc,'#name')==='Ada Lovelace'&&await val(wc,'#number')==='4111111111111111'&&await val(wc,'#m')==='8'&&await val(wc,'#y')==='2030','name, number, month and year are filled');
  ok(await val(wc,'#cvc')===''&&await val(wc,'#bait')==='','security code and invisible bait field stay empty');
  const frames=wc.mainFrame.frames;const same=frames.find(f=>f.url.startsWith(origin)),cross=frames.find(f=>f.url.startsWith(other));
  ok(await val(same,'#num')==='4111111111111111','a same-origin card frame is filled too');
  ok(await val(cross,'#num')==='','a frame from another origin is not filled');
  // 2. Right-clicking inside the other origin's frame fills that frame only.
  await cross.executeJavaScript(`document.getElementById('num').focus()`);r=await fillCard(tab,cross,id);ok(await val(cross,'#num')==='4111111111111111','the clicked payment frame is filled');
  // 3. Touch ID refused: nothing is filled.
  tab=await open('/checkout');wc=tab.view.webContents;await click(wc,'#number');process.env.PRISM_TEST_DENY_TOUCH_ID='1';r=await fillCard(tab,wc.mainFrame,id);delete process.env.PRISM_TEST_DENY_TOUCH_ID;
  ok(await val(wc,'#number')==='','no Touch ID, no fill');
  // 4. The dropdown under a card field shows the masked card and fills after the (test) Touch ID.
  await click(wc,'#number');ok(await until(()=>autofill.status().visible&&autofill.status().rows[0]?.label.includes('1111')),'the dropdown offers the card: '+JSON.stringify(autofill.status().rows));
  ok(!JSON.stringify(autofill.status()).includes('4111111111111111'),'the dropdown never holds the number');
  try{fs.writeFileSync(path.join(shots,'dropdown.png'),(await win.webContents.capturePage()).toPNG());}catch{}
  await autofill.view().webContents.executeJavaScript("document.querySelector('#rows button').click()");ok(await until(async()=>await val(wc,'#number')==='4111111111111111'),'choosing it fills the form');
  // 5. Contact.
  r=await action('contact-save',{name:'Ada Lovelace',email:'ada@example.com',phone:'+90 555 000 0000',street:'1 Analytical St',city:'London',postalCode:'N1 9GU',country:'TR'});ok(!r?.error,'a contact saves');
  const contacts=await action('contact-list');tab=await open('/address');wc=tab.view.webContents;await click(wc,'#first');
  r=await fillContact(tab,wc.mainFrame,contacts[0].id);
  ok(await val(wc,'#first')==='Ada'&&await val(wc,'#last')==='Lovelace'&&await val(wc,'#email')==='ada@example.com'&&await val(wc,'#street')==='1 Analytical St'&&await val(wc,'#zip')==='N1 9GU'&&await val(wc,'#country')==='TR','a contact fills names, email, street, postcode and country');
  // 6. Save card? after a payment that goes through, with a typed number.
  tab=await open('/pay');wc=tab.view.webContents;await type(wc,'#name','Grace Hopper');await type(wc,'#number','5555 5555 5555 4444');await type(wc,'#exp','09/31');await type(wc,'#cvc','123');await click(wc,'#go');
  ok(await until(()=>savePrompt().visible(),9000),'a finished checkout offers to save the card');await wait(500);
  const st=await prompt().webContents.executeJavaScript(`({title:document.getElementById('title').textContent,name:document.getElementById('username').value,summary:document.getElementById('card-summary').textContent,payment:document.getElementById('card').classList.contains('payment'),body:document.body.innerText})`);
  ok(st.title==='Save card?'&&st.name==='Grace Hopper'&&st.summary.includes('4444')&&st.payment,'the panel shows name and masked card: '+st.summary);
  ok(!st.body.includes('5555555555554444')&&!st.body.includes('123'),'the panel never shows the full number or security code');
  try{fs.writeFileSync(path.join(shots,'save-card.png'),(await prompt().webContents.capturePage()).toPNG());}catch{}
  await prompt().webContents.executeJavaScript(`document.getElementById('save').click()`);
  ok(await until(async()=>(await action('wallet-list')).some(c=>c.last4==='4444'&&c.name==='Grace Hopper'&&c.month===9&&c.year===2031)),'Save stores the card with its expiry');
  ok(!(wallet.get((await action('wallet-list')).find(c=>c.last4==='4444').id).cvc),'no security code is stored');
  await until(()=>!prompt().isVisible(),3000);
  // 7. Declined: the form stays, nothing is offered. Same card again: nothing is offered.
  tab=await open('/declined');wc=tab.view.webContents;await type(wc,'#name','Grace Hopper');await type(wc,'#number','378282246310005');await type(wc,'#exp','10/32');await click(wc,'#go');await wait(14000);
  ok(!savePrompt().visible(),'a payment that stays on the form is not offered');
  tab=await open('/pay');wc=tab.view.webContents;await type(wc,'#name','Grace Hopper');await type(wc,'#number','5555555555554444');await type(wc,'#exp','09/31');await click(wc,'#go');await wait(4000);
  ok(!savePrompt().visible(),'an already saved card is not offered again');
  // 8. Reveal needs the owner; remove works.
  r=await action('wallet-reveal',id);ok(r?.number==='4111 1111 1111 1111','Show returns the number in groups after Touch ID');
  process.env.PRISM_TEST_DENY_TOUCH_ID='1';r=await action('wallet-reveal',id);delete process.env.PRISM_TEST_DENY_TOUCH_ID;ok(!r?.number,'Show without Touch ID returns nothing');
  await action('wallet-remove',id);ok(!(await action('wallet-list')).some(c=>c.id===id),'Remove deletes the card');
  console.log('FLOW AUTOFILL-CARDS OK');server.close();server2.close();app.exit(0);
 }catch(error){console.error(error);try{fs.writeFileSync(path.join(shots,'failure.png'),(await win.webContents.capturePage()).toPNG());}catch{}server.close();server2.close();app.exit(1);}
};
