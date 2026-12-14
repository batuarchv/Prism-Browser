'use strict';
// Hybrid (caBLE v2) client: sign in with a passkey that lives on a phone (iPhone, iCloud Keychain, Android).
// Prism shows a FIDO:/ QR code, the phone scans it, sends a Bluetooth advert that only this QR's secret
// can read, and both meet on the phone maker's tunnel server (wss://cable.*). A Noise KNpsk0 handshake
// makes the tunnel end-to-end encrypted; CTAP2 commands then go to the phone.
// Written from Chromium's device/fido/cable (v2_handshake.cc, noise.cc, fido_tunnel_device.cc). 0.62.0.
const crypto=require('node:crypto');

// ---- CBOR (enough for CTAP2) ----
function cborEncode(v){
 const head=(major,n)=>{if(typeof n==='bigint')n=Number(n);
  if(n<24)return Buffer.from([major<<5|n]);if(n<256)return Buffer.from([major<<5|24,n]);
  if(n<65536){const b=Buffer.alloc(3);b[0]=major<<5|25;b.writeUInt16BE(n,1);return b;}
  if(n<4294967296){const b=Buffer.alloc(5);b[0]=major<<5|26;b.writeUInt32BE(n,1);return b;}
  const b=Buffer.alloc(9);b[0]=major<<5|27;b.writeBigUInt64BE(BigInt(n),1);return b;};
 if(v===false)return Buffer.from([0xf4]);if(v===true)return Buffer.from([0xf5]);if(v===null||v===undefined)return Buffer.from([0xf6]);
 if(typeof v==='number'){if(!Number.isInteger(v))throw TypeError('cbor: no floats');return v>=0?head(0,v):head(1,-1-v);}
 if(Buffer.isBuffer(v)||v instanceof Uint8Array)return Buffer.concat([head(2,v.length),Buffer.from(v)]);
 if(typeof v==='string'){const b=Buffer.from(v,'utf8');return Buffer.concat([head(3,b.length),b]);}
 if(Array.isArray(v))return Buffer.concat([head(4,v.length),...v.map(cborEncode)]);
 if(v instanceof Map)return Buffer.concat([head(5,v.size),...[...v].flatMap(([k,x])=>[cborEncode(k),cborEncode(x)])]);
 if(typeof v==='object')return cborEncode(new Map(Object.entries(v)));
 throw TypeError('cbor: unsupported value');}
function cborDecode(buf,{all=true}={}){let p=0;
 const need=n=>{if(p+n>buf.length)throw RangeError('cbor: truncated');};
 const arg=info=>{if(info<24)return info;if(info===24){need(1);return buf[p++];}if(info===25){need(2);const v=buf.readUInt16BE(p);p+=2;return v;}
  if(info===26){need(4);const v=buf.readUInt32BE(p);p+=4;return v;}if(info===27){need(8);const v=buf.readBigUInt64BE(p);p+=8;return v<=BigInt(Number.MAX_SAFE_INTEGER)?Number(v):v;}
  throw RangeError('cbor: indefinite lengths are not used in CTAP');};
 const item=(depth=0)=>{if(depth>16)throw RangeError('cbor: too deep');need(1);const b=buf[p++],major=b>>5,info=b&31;
  if(major===7){if(info===20)return false;if(info===21)return true;if(info===22||info===23)return null;
   if(info===25){need(2);p+=2;return 0;}if(info===26){need(4);const v=buf.readFloatBE(p);p+=4;return v;}if(info===27){need(8);const v=buf.readDoubleBE(p);p+=8;return v;}throw RangeError('cbor: bad simple');}
  const n=arg(info);
  if(major===0)return n;if(major===1)return typeof n==='bigint'?-1n-n:-1-n;
  if(major===2){need(n);const v=Buffer.from(buf.subarray(p,p+n));p+=n;return v;}
  if(major===3){need(n);const v=buf.subarray(p,p+n).toString('utf8');p+=n;return v;}
  if(major===4){const a=[];for(let i=0;i<n;i++)a.push(item(depth+1));return a;}
  if(major===5){const m=new Map();for(let i=0;i<n;i++){const k=item(depth+1);m.set(k,item(depth+1));}return m;}
  if(major===6)return item(depth+1);
  throw RangeError('cbor: bad major');};
 const v=item();if(all&&p!==buf.length)throw RangeError('cbor: trailing bytes');return v;}

// ---- caBLE v2 pieces ----
const DERIVED={eidKey:1,tunnelId:2,psk:3};
function derive(secret,salt,type,len){const info=Buffer.alloc(4);info.writeUInt32LE(type);return Buffer.from(crypto.hkdfSync('sha256',secret,salt||Buffer.alloc(0),info,len));}
const WIDTHS=[0,3,5,8,10,13,15,17];
function bytesToDigits(b){let s='';for(let i=0;i<b.length;i+=7){const chunk=b.subarray(i,i+7);const tmp=Buffer.alloc(8);chunk.copy(tmp);s+=tmp.readBigUInt64LE().toString().padStart(WIDTHS[chunk.length],'0');}return s;}
function digitsToBytes(s){const out=[];for(let i=0;i<s.length;i+=17){const part=s.slice(i,i+17);const n=WIDTHS.indexOf(part.length);if(n<0)throw RangeError('bad digits');const tmp=Buffer.alloc(8);tmp.writeBigUInt64LE(BigInt(part));out.push(tmp.subarray(0,n));}return Buffer.concat(out);}
const ASSIGNED=['cable.ua5v.com','cable.auth.com'];
function knownDomain(id){return id>=256||id<ASSIGNED.length;}
function decodeDomain(id){if(id<256){if(id>=ASSIGNED.length)throw RangeError('unknown tunnel domain');return ASSIGNED[id];}
 const t=Buffer.alloc(31);t.write('caBLEv2 tunnel server domain',0,'latin1');t.writeUInt16LE(id,28);
 let r=crypto.createHash('sha256').update(t).digest().readBigUInt64LE(0);const tld=['com','org','net','info'][Number(r&3n)];r>>=2n;
 let s='cable.';const chars='abcdefghijklmnopqrstuvwxyz234567';while(r!==0n){s+=chars[Number(r&31n)];r>>=5n;}return s+'.'+tld;}
function hex(b){return Buffer.from(b).toString('hex').toUpperCase();}
function connectURL(domainId,routingId,tunnelId){return `wss://${decodeDomain(domainId)}/cable/connect/${hex(routingId)}/${hex(tunnelId)}`;}

// A fresh QR code. kind: 'ga' (get assertion) or 'mc' (make credential).
function newQR(kind='ga',{now=Date.now()}={}){
 const identity=crypto.createECDH('prime256v1');identity.generateKeys();const secret=crypto.randomBytes(16);
 const map=new Map([[0,identity.getPublicKey(null,'compressed')],[1,secret],[2,ASSIGNED.length],[3,Math.floor(now/1000)],[4,false],[5,kind==='mc'?'mc':'ga']]);
 return {text:'FIDO:/'+bytesToDigits(cborEncode(map)),identity,secret,eidKey:derive(secret,null,DERIVED.eidKey,64),tunnelId:derive(secret,null,DERIVED.tunnelId,16)};}
// Reads a Bluetooth advert (20 bytes of service data) with this QR's keys. null when it isn't ours.
function readAdvert(qr,advert){advert=Buffer.from(advert);if(advert.length!==20)return null;
 const mac=crypto.createHmac('sha256',qr.eidKey.subarray(32)).update(advert.subarray(0,16)).digest().subarray(0,4);
 if(!crypto.timingSafeEqual(mac,advert.subarray(16)))return null;
 const d=crypto.createDecipheriv('aes-256-ecb',qr.eidKey.subarray(0,32),null);d.setAutoPadding(false);
 const plain=Buffer.concat([d.update(advert.subarray(0,16)),d.final()]);if(plain[0]!==0)return null;
 const domainId=plain.readUInt16LE(14);if(!knownDomain(domainId))return null;
 return {plain,nonce:plain.subarray(1,11),routingId:plain.subarray(11,14),domainId,psk:derive(qr.secret,plain,DERIVED.psk,32),url:connectURL(domainId,plain.subarray(11,14),qr.tunnelId)};}

// ---- Noise (KNpsk0 initiator, P-256, AES-GCM, SHA-256) ----
function hkdf(ikm,salt,len){return Buffer.from(crypto.hkdfSync('sha256',ikm,salt,Buffer.alloc(0),len));}
class Noise{
 constructor(name){this.ck=Buffer.alloc(32);Buffer.from(name,'latin1').copy(this.ck);this.h=Buffer.from(this.ck);this.k=null;this.n=0;}
 mixHash(d){this.h=crypto.createHash('sha256').update(this.h).update(d).digest();}
 mixKey(ikm){const o=hkdf(ikm,this.ck,64);this.ck=o.subarray(0,32);this.k=o.subarray(32,64);this.n=0;}
 mixKeyAndHash(ikm){const o=hkdf(ikm,this.ck,96);this.ck=o.subarray(0,32);this.mixHash(o.subarray(32,64));this.k=o.subarray(64,96);this.n=0;}
 nonce(){const b=Buffer.alloc(12);b.writeUInt32BE(this.n++,0);return b;}
 encryptAndHash(pt){const c=crypto.createCipheriv('aes-256-gcm',this.k,this.nonce());c.setAAD(this.h);const ct=Buffer.concat([c.update(pt),c.final(),c.getAuthTag()]);this.mixHash(ct);return ct;}
 decryptAndHash(ct){if(ct.length<16)return null;const d=crypto.createDecipheriv('aes-256-gcm',this.k,this.nonce());d.setAAD(this.h);d.setAuthTag(ct.subarray(ct.length-16));
  try{const pt=Buffer.concat([d.update(ct.subarray(0,ct.length-16)),d.final()]);this.mixHash(ct);return pt;}catch{return null;}}
 split(){const o=hkdf(Buffer.alloc(0),this.ck,64);return [o.subarray(0,32),o.subarray(32,64)];}
}
const KN='Noise_KNpsk0_P256_AESGCM_SHA256';
function handshakeStart(identity,psk){const noise=new Noise(KN);noise.mixHash(Buffer.from([1]));noise.mixHash(identity.getPublicKey());noise.mixKeyAndHash(psk);
 const e=crypto.createECDH('prime256v1');e.generateKeys();const ep=e.getPublicKey();noise.mixHash(ep);noise.mixKey(ep);
 const msg=Buffer.concat([ep,noise.encryptAndHash(Buffer.alloc(0))]);return {noise,e,identity,msg};}
function handshakeFinish(st,resp){resp=Buffer.from(resp);if(resp.length!==65+16)return null;const pe=resp.subarray(0,65);let ee,se;
 try{ee=st.e.computeSecret(pe);se=st.identity.computeSecret(pe);}catch{return null;}
 st.noise.mixHash(pe);st.noise.mixKey(pe);st.noise.mixKey(ee);st.noise.mixKey(se);
 const pt=st.noise.decryptAndHash(resp.subarray(65));if(!pt||pt.length)return null;const [write,read]=st.noise.split();return new Crypter(read,write);}
class Crypter{
 constructor(read,write){this.read=read;this.write=write;this.rn=0;this.wn=0;}
 static nonce(n){const b=Buffer.alloc(12);b.writeUInt32BE(n,8);return b;}
 encrypt(msg){const size=Math.ceil((msg.length+1)/32)*32,p=Buffer.alloc(size);Buffer.from(msg).copy(p);p[size-1]=size-msg.length-1;
  const c=crypto.createCipheriv('aes-256-gcm',this.write,Crypter.nonce(this.wn++));return Buffer.concat([c.update(p),c.final(),c.getAuthTag()]);}
 decrypt(ct){ct=Buffer.from(ct);if(ct.length<16)return null;const d=crypto.createDecipheriv('aes-256-gcm',this.read,Crypter.nonce(this.rn));d.setAuthTag(ct.subarray(ct.length-16));
  let p;try{p=Buffer.concat([d.update(ct.subarray(0,ct.length-16)),d.final()]);}catch{return null;}this.rn++;
  if(!p.length)return null;const pad=p[p.length-1];if(pad+1>p.length)return null;return p.subarray(0,p.length-pad-1);}
}
// The phone's first message after the handshake: {1: getInfo, 2: linking, 3: features}.
function readPostHandshake(plain){let rev=1,map=null;try{map=cborDecode(plain);}catch{rev=0;}
 if(!map&&plain.length>=2){const pad=plain.readUInt16LE(plain.length-2);if(pad+2<=plain.length){try{map=cborDecode(plain.subarray(0,plain.length-pad-2));}catch{}}}
 if(!map&&plain.length>=1){const pad=plain[plain.length-1];if(pad+1<=plain.length){try{map=cborDecode(plain.subarray(0,plain.length-pad-1));}catch{}}}
 if(!(map instanceof Map))return null;return {rev,getInfo:map.get(1)||null,features:Array.isArray(map.get(3))?map.get(3):['ctap']};}

// ---- CTAP2 requests ----
const b64u=b=>Buffer.from(b).toString('base64url');const fromB64u=s=>Buffer.from(String(s||''),'base64url');
function getAssertionRequest({rpId,clientDataHash,allow=[]}){const m=new Map([[1,rpId],[2,clientDataHash]]);
 if(allow.length)m.set(3,allow.map(id=>new Map([['id',fromB64u(id)],['type','public-key']])));m.set(5,new Map([['uv',true]]));
 return Buffer.concat([Buffer.from([0x02]),cborEncode(m)]);}
function makeCredentialRequest({clientDataHash,rp,user,algs,exclude=[]}){
 const rpMap=new Map([['id',rp.id]]);if(rp.name)rpMap.set('name',String(rp.name));
 const userMap=new Map([['id',fromB64u(user.id)]]);if(user.name)userMap.set('name',String(user.name));if(user.displayName)userMap.set('displayName',String(user.displayName));
 const m=new Map([[1,clientDataHash],[2,rpMap],[3,userMap],[4,(algs.length?algs:[-7,-257]).map(a=>new Map([['alg',a],['type','public-key']]))]]);
 if(exclude.length)m.set(5,exclude.map(id=>new Map([['id',fromB64u(id)],['type','public-key']])));
 m.set(7,new Map([['rk',true],['uv',true]]));return Buffer.concat([Buffer.from([0x01]),cborEncode(m)]);}
const CTAP_ERRORS={0x27:'NotAllowedError',0x19:'InvalidStateError',0x2e:'NotAllowedError',0x26:'NotSupportedError',0x2b:'NotAllowedError',0x3c:'NotAllowedError'};
function parseCtap(reply){if(!reply||!reply.length)return {error:'NotAllowedError',status:-1};const status=reply[0];
 if(status!==0)return {error:CTAP_ERRORS[status]||'NotAllowedError',status};return {map:cborDecode(reply.subarray(1))};}
// COSE EC2 key from authData's attested credential → SPKI DER, for getPublicKey().
function credentialFromAuthData(authData){if(authData.length<55||!(authData[32]&0x40))return null;const len=authData.readUInt16BE(53);
 const id=authData.subarray(55,55+len);let cose;try{cose=cborDecode(authData.subarray(55+len),{all:false});}catch{return {id};}
 let spki=null,alg=cose.get(3);try{if(cose.get(1)===2)spki=crypto.createPublicKey({key:{kty:'EC',crv:'P-256',x:b64u(cose.get(-2)),y:b64u(cose.get(-3))},format:'jwk'}).export({format:'der',type:'spki'});}catch{}
 return {id,spki,alg};}

// ---- the tunnel ----
// Runs one CTAP command on the phone. scan(onAdvert) starts Bluetooth and returns stop().
// status(text) reports progress. Returns the CTAP reply bytes (status byte + CBOR).
function run({qr,command,scan,status=()=>{},WebSocketImpl=globalThis.WebSocket,signal,timeoutMs=180000,log=()=>{}}){
 return new Promise((resolve,reject)=>{let done=false,stopScan=null,ws=null,timer=null;
  const finish=(err,val)=>{if(done)return;done=true;clearTimeout(timer);try{stopScan?.();}catch{}
   try{if(ws&&ws.readyState<=1){if(crypter&&rev>=1)try{ws.send(crypter.encrypt(Buffer.from([0])));}catch{}ws.close();}}catch{}
   signal?.removeEventListener?.('abort',onAbort);err?reject(err):resolve(val);};
  const onAbort=()=>finish(Object.assign(new Error('cancelled'),{code:'cancelled'}));
  if(signal?.aborted)return onAbort();signal?.addEventListener?.('abort',onAbort);
  timer=setTimeout(()=>finish(Object.assign(new Error('timed out'),{code:'timeout'})),timeoutMs);
  let crypter=null,rev=1,state='scan',hs=null;
  const onAdvert=bytes=>{if(state!=='scan'||done)return;const a=readAdvert(qr,bytes);if(!a)return;state='connect';try{stopScan?.();}catch{}stopScan=null;
   status('connecting');log({step:'advert',domain:decodeDomain(a.domainId)});
   try{ws=new WebSocketImpl(a.url,['fido.cable']);}catch(e){return finish(e);}ws.binaryType='arraybuffer';
   ws.onopen=()=>{hs=handshakeStart(qr.identity,a.psk);ws.send(hs.msg);state='handshake';log({step:'open'});};
   ws.onerror=e=>finish(Object.assign(new Error('tunnel error: '+(e?.message||'')),{code:'tunnel'}));
   ws.onclose=ev=>finish(Object.assign(new Error('tunnel closed '+(ev?.code||'')),{code:'tunnel'}));
   ws.onmessage=ev=>{if(done)return;const data=Buffer.from(ev.data);
    if(state==='handshake'){crypter=handshakeFinish(hs,data);if(!crypter)return finish(Object.assign(new Error('handshake failed'),{code:'handshake'}));state='post';log({step:'handshake'});return;}
    if(state==='post'){const p=crypter.decrypt(data);const info=p&&readPostHandshake(p);if(!info)return finish(Object.assign(new Error('bad first message'),{code:'protocol'}));
     rev=info.rev;log({step:'ready',rev,features:info.features});status('phone');state='reply';
     ws.send(crypter.encrypt(rev>=1?Buffer.concat([Buffer.from([1]),command]):command));return;}
    if(state==='reply'){let p=crypter.decrypt(data);if(!p)return finish(Object.assign(new Error('decrypt failed'),{code:'protocol'}));
     if(rev>=1){const type=p[0];p=p.subarray(1);if(type===2)return; // update (linking info): ignore
      if(type!==1)return finish(Object.assign(new Error('unexpected message '+type),{code:'protocol'}));}
     state='done';log({step:'reply',status:p[0]});finish(null,Buffer.from(p));}};};
  try{stopScan=scan(onAdvert,s=>{log({step:'bluetooth',state:s});if(['off','unauthorized','unsupported','helper'].includes(s))finish(Object.assign(new Error('bluetooth '+s),{code:s==='helper'?'helper':'bluetooth-'+s}));});}catch(e){finish(e);}
  status('waiting');});}

module.exports={cborEncode,cborDecode,derive,bytesToDigits,digitsToBytes,decodeDomain,connectURL,newQR,readAdvert,Noise,Crypter,handshakeStart,handshakeFinish,
 readPostHandshake,getAssertionRequest,makeCredentialRequest,parseCtap,credentialFromAuthData,run,KN};
