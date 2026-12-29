'use strict';
// iPhone sync over the home network (0.72). A code in Settings links a phone once; after that Prism on the phone finds
// this Mac by its .local name and trades bookmarks and open tabs with it. Nothing goes through a server, and no Apple
// Developer account or iCloud permission is needed. The phone's half is ios/Prism/Continuity/MacLink.swift.
//
// One plain TCP connection per sync, AES-256-GCM on top:
//   Mac → phone   "PRSM1" + 16 random bytes (the challenge)
//   phone → Mac   u32 length, 16-byte link id, sealed JSON
//   Mac → phone   u32 length, sealed JSON      (length 0: this Mac doesn't know that link id)
// sealed = 12-byte nonce + ciphertext + 16-byte tag. The phone's seal covers "phone" + challenge, so an old message can't
// be sent again; the Mac's covers "mac" + challenge + the phone's tag, so an answer belongs to one question.
// The code in Settings holds a key that works once, for five minutes; linking swaps it for one that was never on screen.
// Messages: link (the code), sync, picture and unlink. sync carries two things. `doc`, bookmarks and tabs, is
// icloud-sync.cjs's own document and goes on into the sync folder. `more` is everything else (direct-sync.cjs):
// history, spaces, Reading List, notes, boards, Spectrum and the secrets below, straight between the two devices and
// never in that folder. Private is in neither. Passwords, cards, passkeys and site sign-ins also need this Mac's owner to
// say yes once (Touch ID), because the link alone would otherwise hand all of them to anyone who got to scan a code.
const net=require('node:net'),os=require('node:os'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {cleanBookmark,cleanTabs,VERSION}=require('./icloud-sync.cjs'),{SECRETS,secret}=require('./direct-sync.cjs');
const MAGIC=Buffer.from('PRSM1'),MAX=32*1024*1024,CODE_MINUTES=5,DEVICE=/^[0-9a-f-]{36}$/,RETRY=30000;
const b64=b=>Buffer.from(b).toString('base64url'),raw=s=>Buffer.from(String(s||''),'base64url');
function seal(key,aad,value){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);c.setAAD(aad);return Buffer.concat([iv,c.update(JSON.stringify(value),'utf8'),c.final(),c.getAuthTag()]);}
function open(key,aad,body){if(body.length<28)throw Error('Sealed message is too short');const d=crypto.createDecipheriv('aes-256-gcm',key,body.subarray(0,12));d.setAAD(aad);d.setAuthTag(body.subarray(-16));return JSON.parse(Buffer.concat([d.update(body.subarray(12,-16)),d.final()]).toString('utf8'));}
const frame=body=>{const head=Buffer.alloc(4);head.writeUInt32BE(body.length);return Buffer.concat([head,body]);};
// Home and office addresses only, Wi-Fi and Ethernet before virtual ones. The phone uses them when .local isn't answered.
const isPrivate=a=>/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a);
function addresses(interfaces=os.networkInterfaces()){return Object.entries(interfaces).flatMap(([name,list])=>(list||[]).filter(a=>a.family==='IPv4'&&!a.internal&&isPrivate(a.address)).map(a=>({name,address:a.address}))).sort((a,b)=>/^en/.test(b.name)-/^en/.test(a.name)).slice(0,3).map(a=>a.address);}
// What a phone sends is checked before it reaches the sync folder: known shape, real bookmarks, no passwords.
function cleanDoc(doc,device){
 if(!doc||doc.v!==VERSION||typeof doc!=='object')return null;
 const index=(value,keep)=>Object.fromEntries(Object.entries(value&&typeof value==='object'?value:{}).filter(([k,r])=>r&&Number.isFinite(r.t)&&(r.deleted===true||typeof r.h==='string'&&keep(k,r.data))));
 return {v:VERSION,device,bookmarks:index(doc.bookmarks,(k,b)=>cleanBookmark(b)?.id===k),folders:index(doc.folders,(k,f)=>f===k&&k.length<=200),passwords:{},tabs:cleanTabs(doc.tabs),at:Number(doc.at)||0};}

function createPhoneLink({stateFile,exchange,more=null,picture=null,approve=async()=>false,vault=null,drop=async()=>{},onChange=()=>{},macName=async()=>'Mac',hostName=async()=>os.hostname(),now=Date.now,listAddresses=addresses,createServer=net.createServer,timeout=20000,codeMinutes=CODE_MINUTES}={}){
 let state=null,server=null,wanted=false,retry=null,code=null,expiry=null,queue=Promise.resolve();const sockets=new Set();
 async function load(){if(state)return state;try{state=JSON.parse(await fs.promises.readFile(stateFile,'utf8'));}catch{state={};}
  if(!Number.isInteger(state.port)||state.port<1024||state.port>65535)state.port=20000+crypto.randomInt(25000);
  // The keys open the way to saved passwords, so they are encrypted like the passwords (secure-file.cjs). Before 0.72 they
  // were in this file.
  let phones=state.phones,moved=false;delete state.phones;
  if(vault){try{await vault.load();const kept=vault.read();moved=!kept?.length&&!!phones?.length;if(!moved)phones=kept;}catch(error){state=null;throw error;}}
  state.phones=(Array.isArray(phones)?phones:[]).filter(p=>p&&DEVICE.test(p.device)&&raw(p.id).length===16&&raw(p.key).length===32).map(({passwords,...p})=>passwords&&!p.secrets?{...p,secrets:{passwords}}:p);if(moved)await save();return state;}
 async function save(){if(vault)await vault.write(state.phones);await fs.promises.mkdir(path.dirname(stateFile),{recursive:true});const tmp=stateFile+'.'+process.pid+'.tmp';await fs.promises.writeFile(tmp,JSON.stringify(vault?{...state,phones:undefined}:state),{mode:0o600});await fs.promises.rename(tmp,stateFile);}
 const me=async()=>({name:String(await macName()).slice(0,80),host:String(await hostName()).replace(/\.local$/,'')+'.local',port:state.port,addresses:listAddresses()});

 // The port is chosen once and kept, because the phone remembers it. If another program has it, wait for it.
 function listen(){if(server||!wanted)return;const s=createServer(serve);server=s;
  s.on('error',()=>{if(server===s)server=null;clearTimeout(retry);retry=setTimeout(listen,RETRY);retry.unref?.();});
  s.maxConnections=8;s.listen(state.port);}
 function settle(){wanted=!!(state?.phones.length||code);if(wanted)return listen();clearTimeout(retry);for(const socket of sockets)socket.destroy();try{server?.close();}catch{}server=null;}

 function serve(socket){
  sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});socket.setTimeout(timeout,()=>socket.destroy());
  const challenge=crypto.randomBytes(16);let got=Buffer.alloc(0),parts=[],size=0,need=0,done=false;socket.write(Buffer.concat([MAGIC,challenge]));
  socket.on('data',chunk=>{if(done)return;parts.push(chunk);size+=chunk.length;
   if(!need){got=Buffer.concat(parts);parts=[got];if(got.length<20)return;need=got.readUInt32BE(0)+4;
    // Strangers are turned away on the link id, before anything they send is kept.
    if(need<48||need>MAX||!keyFor(got.subarray(4,20))){done=true;socket.end(Buffer.alloc(4));return;}}
   if(size<need)return;done=true;got=Buffer.concat(parts);
   // One phone at a time, so two answers never mix.
   queue=queue.then(()=>answer(got.subarray(4,20),got.subarray(20,need),challenge)).then(reply=>socket.end(reply),()=>socket.destroy());});}
 function keyFor(id){const text=b64(id),phone=state.phones.find(p=>p.id===text);if(phone)return {key:raw(phone.key),phone};return code&&code.id===text&&now()<code.until?{key:code.key,code}:null;}
 async function answer(id,body,challenge){
  const known=keyFor(id);if(!known)return Buffer.alloc(4);
  const message=open(known.key,Buffer.concat([Buffer.from('phone'),challenge]),body),reply=known.code?await link(message):await talk(known.phone,message);
  return frame(seal(known.key,Buffer.concat([Buffer.from('mac'),challenge,body.subarray(-16)]),reply));}

 // First contact with the code. If the answer gets lost the same phone may ask again; nobody else can.
 async function link(message){
  const device=message?.device?.id;if(message?.op!=='link'||!DEVICE.test(device||'')||code.device&&code.device!==device)throw Error('Not a link request');
  if(!code.device){code.device=device;code.phone={id:b64(crypto.randomBytes(16)),key:b64(crypto.randomBytes(32)),device,name:String(message.device.name||'iPhone').slice(0,80),at:0};
   state.phones=[...state.phones.filter(p=>p.device!==device),code.phone];await save();onChange();}
  return {id:code.phone.id,key:code.phone.key,mac:await me()};}
 async function talk(phone,message){
  if(code?.phone===phone)hideCode();
  if(message?.op==='unlink'){await unlink(phone.device);return {ok:true};}
  if(message?.op==='picture'&&picture)return picture(phone.device,message);
  if(message?.op!=='sync')throw Error('Unknown request');
  const doc=message.doc?cleanDoc(message.doc,{id:phone.device,name:phone.name}):null,{docs,known}=await exchange(phone.device,doc);
  const out=docs.map(d=>({...d,passwords:{}})),have=crypto.createHash('sha256').update(JSON.stringify(out.map(({at,...d})=>d))).digest('base64url').slice(0,22);
  const last=phone.at;phone.at=now();if(phone.at-last>10*60000)await save();onChange();
  // `want`: this Mac has no copy of the phone's list (sync moved to iCloud, or a file went missing).
  let extra;if(more&&message.more&&typeof message.more==='object'){const secrets=consent(phone,message.more);extra={...await more(phone,message.more,kind=>!secret(kind)||secrets[secret(kind)]==='on'),secrets,passwords:secrets.passwords};}
  return {have,docs:message.have===have?null:out,want:!known,mac:await me(),...(extra?{more:extra}:{})};}
 // Secrets: each time one is switched on over there (a new token), the owner is asked here once, for everything that is
 // waiting. The phone goes on syncing the rest meanwhile and hears the answer the next time it asks. Phones from before
 // `secrets` only know passwords.
 const questions=new Set();
 function consent(phone,message){const want=message.secrets&&typeof message.secrets==='object'?message.secrets:{passwords:message.passwords},mine=phone.secrets??={};let off=false;
  for(const kind of SECRETS){const token=want[kind];if(typeof token!=='string'||!/^[0-9a-f-]{8,40}$/i.test(token)){off||=!!mine[kind];delete mine[kind];}else if(mine[kind]?.token!==token)mine[kind]={token,answer:'ask'};}
  if(off){save().catch(()=>{});onChange();}question(phone);return Object.fromEntries(SECRETS.filter(k=>mine[k]).map(k=>[k,mine[k].answer]));}
 function question(phone){const open=Object.entries(phone.secrets||{}).filter(([,s])=>s.answer==='ask');if(!open.length||questions.has(phone.device)||!state?.phones.includes(phone))return;questions.add(phone.device);
  Promise.resolve(approve(phone,open.map(([kind])=>kind))).catch(()=>false).then(yes=>{questions.delete(phone.device);for(const [kind,s] of open)if(phone.secrets[kind]===s)s.answer=yes?'on':'no';question(phone);onChange();return save();}).catch(()=>{});}

 async function start(){await load();for(const p of state.phones)for(const [kind,s] of Object.entries(p.secrets||{}))if(s.answer==='ask')delete p.secrets[kind];settle();}
 function stop(){wanted=false;hideCode();clearTimeout(retry);for(const socket of sockets)socket.destroy();try{server?.close();}catch{}server=null;}
 async function showCode(){await load();hideCode();
  code={id:b64(crypto.randomBytes(16)),key:crypto.randomBytes(32),until:now()+codeMinutes*60000};expiry=setTimeout(()=>{hideCode();onChange();},codeMinutes*60000);expiry.unref?.();settle();await save();
  const mac=await me(),text='prism://link?'+new URLSearchParams({h:mac.host,p:String(mac.port),a:mac.addresses.join(','),i:code.id,k:b64(code.key),n:mac.name});onChange();
  return {text,until:code.until};}
 function hideCode(){clearTimeout(expiry);if(!code)return;code=null;if(wanted)settle();}
 async function unlink(device){await load();if(!state.phones.some(p=>p.device===device))return;state.phones=state.phones.filter(p=>p.device!==device);await save();await drop(device);
  // Let the answer to the phone's own request leave before the door closes.
  setTimeout(settle,1000).unref?.();onChange();}
 return {start,stop,showCode,hideCode:()=>{hideCode();onChange();},unlink,linked:()=>!!state?.phones.length,listening:()=>!!server?.listening,
  status:()=>({showing:!!code&&!code.device,phones:(state?.phones||[]).map(({device,name,at,secrets={}})=>({device,name,at,passwords:secrets.passwords?.answer==='on',secrets:SECRETS.filter(k=>secrets[k]?.answer==='on')}))})};}
module.exports={createPhoneLink,addresses,cleanDoc,seal,open,frame,MAGIC};
