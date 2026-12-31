// Settings → Imports → iPhone in the real app: show the code, link a stand-in phone, trade lists, disconnect.
// PRISM_TEST_FLOW=phone-link-flow.cjs PRISM_TEST_INTEGRATIONS=1 PRISM_TEST_SYNC_ROOT=<empty folder>/Prism/Sync
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');const {ask,readCode,raw}=require('./phone-client.cjs');const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,action,toolWindows})=>{
 const dir=process.env.PRISM_SHOTS||path.resolve(__dirname,'../reports/phone-link');fs.mkdirSync(dir,{recursive:true});
 await action('open-tool',{section:'imports'});await wait(2500);const wc=toolWindows.get().webContents,js=code=>wc.executeJavaScript(code);
 const shot=async name=>{await js(`document.querySelector('#phone-card').scrollIntoView({block:'center'})`);await wait(500);fs.writeFileSync(path.join(dir,name+'.png'),(await wc.capturePage()).toPNG());};
 const card=()=>js(`(()=>{const c=document.querySelector('#phone-card');return {hidden:c.hidden,code:!c.querySelector('.phone-code').hidden,picture:c.querySelector('img').naturalWidth,rows:[...c.querySelectorAll('.setting-row')].map(r=>r.innerText)};})()`);
 assert.equal((await card()).hidden,false);await shot('1-start');
 const c=await readCode(async()=>{let svg='';const qr=require('../src/qr.cjs'),make=qr.svg;qr.svg=(t,o)=>svg=make(t,o);await js(`[...document.querySelectorAll('#phone-card button')].find(b=>b.textContent==='Show Code').click()`);for(let i=0;i<40&&!svg;i++)await wait(50);qr.svg=make;return {svg};});await wait(400);
 let now=await card();assert.equal(now.code,true);assert.ok(now.picture>0,'the picture loads');await shot('2-code');
 const device={id:crypto.randomUUID(),name:'iPhone'},r=await ask(+c.p,raw(c.i),raw(c.k),{op:'link',device});await wait(400);now=await card();assert.equal(now.code,false,'the code closes once it is read');
 const sent={v:1,device,bookmarks:{},folders:{},passwords:{},tabs:[{title:'Open on the phone',url:'https://phone.example/'}],at:Date.now()},reply=await ask(+c.p,raw(r.id),raw(r.key),{op:'sync',doc:sent});assert.equal(reply.docs.length,1);
 // Everything else, over the same line and through the app's own encrypted files: a login and a board from the phone, and the login back.
 const say=m=>ask(+c.p,raw(r.id),raw(r.key),m),{createPhone}=require('./direct-phone.cjs'),phone=createPhone(say,{device:device.id,kinds:['passwords','history','reading','notes','boards','items','spectrum']});
 phone.token=crypto.randomUUID();phone.data.passwords=[{origin:'https://phone.example',username:'ada',password:'from-the-phone'}];phone.data.history=[{url:'https://phone.example/',title:'Phone page',at:Date.now(),visits:2}];phone.data.boards=[{id:'b-phone',name:'Phone board'}];phone.data.items=[{board:'b-phone',id:'tile-1',kind:'color',hex:'#336699',at:Date.now()}];
 await phone.sync();await wait(500);await phone.sync();assert.equal(phone.last.passwords,'on');assert.deepEqual(Object.keys(phone.last.kinds).length,7);
 const list=JSON.stringify(await action('password-list'));assert.ok(list.includes('phone.example')&&!list.includes('from-the-phone'),list);
 assert.ok((await action('history-list','phone')).some(h=>h.title==='Phone page'));
 // Cards, contacts, passkeys, spaces with their profile and site sign-ins, through the app's own files and cookie jars.
 const all=createPhone(say,{device:device.id,kinds:['profiles','spaces','cards','contacts','passkeys','signins','history']}),session=require('electron').session;
 all.secrets={passwords:phone.token,cards:crypto.randomUUID(),passkeys:crypto.randomUUID(),signins:crypto.randomUUID()};const key=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'}).privateKey.export({type:'pkcs8',format:'der'}).toString('base64');
 const cookie=(name,domain)=>({name,value:'v-'+name,domain,path:'/',expires:Date.now()+864e5,secure:true,http:true,same:'lax'});
 all.data.cards=[{number:'4111111111111111',name:'Ada Test',month:9,year:2031}];all.data.contacts=[{name:'Ada Test',email:'ada@phone.example',city:'Istanbul'}];
 all.data.passkeys=[{credentialId:crypto.randomBytes(16).toString('base64'),rpId:'phone.example',privateKey:key,userHandle:'AQID',userName:'ada',created:new Date().toISOString()}];
 all.data.profiles=[{id:'p-phone1',name:'From the phone'}];all.data.spaces=[{id:'s-phone',name:'Phone space',icon:'camera',color:'#336699',profile:'p-phone1'}];
 all.data.signins=[{profile:'',site:'phone.example',cookies:[cookie('main','.phone.example')]},{profile:'p-phone1',site:'phone.example',cookies:[cookie('own','phone.example')]}];
 await all.sync();await wait(500);await all.sync();assert.deepEqual(all.last.secrets,{passwords:'on',cards:'on',passkeys:'on',signins:'on'});
 assert.ok(JSON.stringify(await action('wallet-list')).includes('1111'));assert.ok(JSON.stringify(await action('contact-list')).includes('ada@phone.example'));
 assert.ok((await action('passkey-list')).entries.some(p=>p.rpId==='phone.example'));assert.ok(!JSON.stringify(await action('passkey-list')).includes(key));
 assert.ok(all.data.spaces.length>1,'the spaces of the Mac came back');
 const {app:electronApp}=require('electron');
 const jars=[];for(const dir of fs.readdirSync(path.join(electronApp.getPath('userData'),'Partitions')).map(decodeURIComponent)){for(const c of await session.fromPartition('persist:'+dir).cookies.get({}))if(/phone\.example/.test(c.domain))jars.push([dir,c.name,c.httpOnly,c.hostOnly]);}
 assert.equal(jars.length,2,JSON.stringify(jars));assert.notEqual(jars[0][0],jars[1][0]);assert.ok(jars.every(j=>j[2]));assert.deepEqual(jars.map(j=>j[1]+j[3]).sort(),['mainfalse','owntrue']);
 // A space deleted on the Mac goes from the phone, and one the phone deletes goes here.
 all.remove('spaces',s=>s.id==='s-phone');await all.sync();assert.ok(!JSON.stringify(await action('space-sites')).includes('s-phone'));
 // No code and no key in the clear in what the app wrote.
 for(const f of fs.readdirSync(electronApp.getPath('userData'))){const file=path.join(electronApp.getPath('userData'),f);if(fs.statSync(file).isFile()){const text=fs.readFileSync(file,'latin1');assert.ok(!text.includes('4111111111111111')&&!text.includes(key),f);}}
 await wait(400);await shot('3-linked');
 now=await card();assert.match(now.rows[1],/Passwords too/);assert.equal(now.rows.length,2);await js(`[...document.querySelectorAll('#phone-card button')].at(-1).click()`);await wait(600);assert.equal((await card()).rows.length,1);
 console.log('PHONE LINK OK',JSON.stringify(now.rows));app.exit(0);};
