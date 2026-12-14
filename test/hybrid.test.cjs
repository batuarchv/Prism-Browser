'use strict';
const test=require('node:test');const assert=require('node:assert');const crypto=require('node:crypto');
const H=require('../src/hybrid.cjs');const qr=require('../src/qr.cjs');

test('digits and tunnel domains match Chromium test vectors',()=>{
 assert.strictEqual(H.bytesToDigits(Buffer.from([0x61,0x62,255])),'16736865');
 for(let n=0;n<40;n++){const b=crypto.randomBytes(n);assert.deepStrictEqual(H.digitsToBytes(H.bytesToDigits(b)),b);}
 assert.strictEqual(H.decodeDomain(0),'cable.ua5v.com');assert.strictEqual(H.decodeDomain(1),'cable.auth.com');
 assert.strictEqual(H.decodeDomain(266),'cable.wufkweyy3uaxb.com');});

test('QR payload has the fields a phone reads',()=>{
 const q=H.newQR('ga',{now:1765700000000});assert.match(q.text,/^FIDO:\/\d+$/);
 const m=H.cborDecode(H.digitsToBytes(q.text.slice(6)));assert.strictEqual(m.get(0).length,33);assert.deepStrictEqual(m.get(1),q.secret);
 assert.strictEqual(m.get(2),2);assert.strictEqual(m.get(3),1765700000);assert.strictEqual(m.get(4),false);assert.strictEqual(m.get(5),'ga');
 assert.ok(qr.svg(q.text).startsWith('<svg'));const mat=qr.encode(q.text);assert.ok(mat.length>=21&&mat.length%4===1);});

// ---- a fake phone + tunnel server, written from the responder side of the protocol ----
function phoneFor(qrText,{domainId=0,rev=1,reply}){
 const m=H.cborDecode(H.digitsToBytes(qrText.slice(6)));const peerIdentity=crypto.ECDH.convertKey(m.get(0),'prime256v1',undefined,undefined,'uncompressed');
 const secret=m.get(1);const eidKey=H.derive(secret,null,1,64);const routing=crypto.randomBytes(3);
 const plain=Buffer.concat([Buffer.from([0]),crypto.randomBytes(10),routing,Buffer.from([domainId&255,domainId>>8])]);
 const c=crypto.createCipheriv('aes-256-ecb',eidKey.subarray(0,32),null);c.setAutoPadding(false);const ct=Buffer.concat([c.update(plain),c.final()]);
 const advert=Buffer.concat([ct,crypto.createHmac('sha256',eidKey.subarray(32)).update(ct).digest().subarray(0,4)]);
 const psk=H.derive(secret,plain,3,32);const expectURL=H.connectURL(domainId,routing,H.derive(secret,null,2,16));
 let crypter=null;const seen={};
 class FakeWS{constructor(url,protocols){seen.url=url;seen.protocols=protocols;this.readyState=0;setTimeout(()=>{this.readyState=1;this.onopen?.();},5);}
  send(data){data=Buffer.from(data);setTimeout(()=>this.handle(data),2);}
  close(){this.readyState=3;}
  push(b){setTimeout(()=>this.onmessage?.({data:new Uint8Array(b).buffer}),2);}
  handle(data){
   if(!crypter){// handshake
    const noise=new H.Noise(H.KN);noise.mixHash(Buffer.from([1]));noise.mixHash(peerIdentity);noise.mixKeyAndHash(psk);
    const pe=data.subarray(0,65);noise.mixHash(pe);noise.mixKey(pe);const pt=noise.decryptAndHash(data.subarray(65));assert.ok(pt&&pt.length===0,'initiator message');
    const e=crypto.createECDH('prime256v1');e.generateKeys();const ep=e.getPublicKey();noise.mixHash(ep);noise.mixKey(ep);
    noise.mixKey(e.computeSecret(pe));noise.mixKey(e.computeSecret(peerIdentity));const resp=Buffer.concat([ep,noise.encryptAndHash(Buffer.alloc(0))]);
    const [a,b]=noise.split();crypter=new H.Crypter(a,b);this.push(resp);
    const post=H.cborEncode(new Map([[1,H.cborEncode(new Map([[1,['FIDO_2_0']]]))],[3,['ctap']]]));
    let msg=post;if(rev===0){const size=Math.ceil((post.length+2)/512)*512;msg=Buffer.alloc(size);post.copy(msg);msg.writeUInt16LE(size-post.length-2,size-2);}
    this.push(crypter.encrypt(msg));return;}
   let p=crypter.decrypt(data);assert.ok(p,'phone decrypts');
   if(rev>=1){if(p[0]===0){seen.shutdown=true;return;}assert.strictEqual(p[0],1);p=p.subarray(1);}
   seen.command=Buffer.from(p);if(rev>=1)this.push(crypter.encrypt(Buffer.from([2,0xa0])));// an update first
   const out=reply(p);this.push(crypter.encrypt(rev>=1?Buffer.concat([Buffer.from([1]),out]):out));}}
 return {advert,FakeWS,seen,expectURL};}

for(const rev of [1,0])test(`get assertion over a fake tunnel (protocol revision ${rev})`,async()=>{
 const q=H.newQR('ga');const phoneKey=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'});const credId=crypto.randomBytes(16);
 const cdHash=crypto.createHash('sha256').update('{"type":"webauthn.get"}').digest();
 const phone=phoneFor(q.text,{domainId:266,rev,reply:cmd=>{assert.strictEqual(cmd[0],2);const req=H.cborDecode(cmd.subarray(1));
  assert.strictEqual(req.get(1),'accounts.meta.com');assert.deepStrictEqual(req.get(2),cdHash);assert.deepStrictEqual(req.get(3)[0].get('id'),credId);
  const authData=Buffer.concat([crypto.createHash('sha256').update('accounts.meta.com').digest(),Buffer.from([5]),Buffer.alloc(4)]);
  const sig=crypto.sign('sha256',Buffer.concat([authData,req.get(2)]),phoneKey.privateKey);
  return Buffer.concat([Buffer.from([0]),H.cborEncode(new Map([[1,new Map([['id',credId],['type','public-key']])],[2,authData],[3,sig],[4,new Map([['id',Buffer.from('user-1')]])]]))]);}});
 const statuses=[];
 const reply=await H.run({qr:q,command:H.getAssertionRequest({rpId:'accounts.meta.com',clientDataHash:cdHash,allow:[credId.toString('base64url')]}),WebSocketImpl:phone.FakeWS,status:s=>statuses.push(s),
  scan:(onAdvert)=>{const t1=setTimeout(()=>onAdvert(crypto.randomBytes(20)),5),t2=setTimeout(()=>onAdvert(phone.advert),15);return ()=>{clearTimeout(t1);clearTimeout(t2);};}});
 assert.strictEqual(phone.seen.url,phone.expectURL);assert.match(phone.seen.url,/^wss:\/\/cable\.wufkweyy3uaxb\.com\/cable\/connect\/[0-9A-F]{6}\/[0-9A-F]{32}$/);
 assert.deepStrictEqual(phone.seen.protocols,['fido.cable']);
 const r=H.parseCtap(reply);assert.ok(r.map);assert.deepStrictEqual(r.map.get(1).get('id'),credId);
 assert.ok(crypto.verify('sha256',Buffer.concat([r.map.get(2),cdHash]),phoneKey.publicKey,r.map.get(3)));
 assert.deepStrictEqual(statuses,['waiting','connecting','phone']);});

test('make credential request and attested key parsing',()=>{
 const req=H.makeCredentialRequest({clientDataHash:Buffer.alloc(32,1),rp:{id:'x.com',name:'X'},user:{id:Buffer.from('u1').toString('base64url'),name:'batu',displayName:'Batu'},algs:[-7,-257]});
 assert.strictEqual(req[0],1);const m=H.cborDecode(req.subarray(1));assert.strictEqual(m.get(2).get('id'),'x.com');assert.deepStrictEqual(m.get(3).get('id'),Buffer.from('u1'));
 assert.strictEqual(m.get(4)[0].get('alg'),-7);assert.strictEqual(m.get(7).get('rk'),true);
 const k=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'});const jwk=k.publicKey.export({format:'jwk'});const id=crypto.randomBytes(20);
 const cose=H.cborEncode(new Map([[1,2],[3,-7],[-1,1],[-2,Buffer.from(jwk.x,'base64url')],[-3,Buffer.from(jwk.y,'base64url')]]));const len=Buffer.alloc(2);len.writeUInt16BE(id.length);
 const ad=Buffer.concat([Buffer.alloc(32),Buffer.from([0x45]),Buffer.alloc(4),Buffer.alloc(16),len,id,cose]);const c=H.credentialFromAuthData(ad);
 assert.deepStrictEqual(c.id,id);assert.strictEqual(c.alg,-7);assert.deepStrictEqual(c.spki,k.publicKey.export({format:'der',type:'spki'}));});

test('cancel stops waiting',async()=>{const q=H.newQR('ga');const ac=new AbortController();let stopped=false;
 const p=H.run({qr:q,command:Buffer.from([2]),scan:()=>()=>{stopped=true;},signal:ac.signal,WebSocketImpl:class{}});setTimeout(()=>ac.abort(),10);
 await assert.rejects(p,e=>e.code==='cancelled');assert.ok(stopped);});
test('bluetooth off is reported',async()=>{const q=H.newQR('ga');
 await assert.rejects(H.run({qr:q,command:Buffer.from([2]),scan:(_,state)=>{setTimeout(()=>state('off'),5);return ()=>{};}}),e=>e.code==='bluetooth-off');});
