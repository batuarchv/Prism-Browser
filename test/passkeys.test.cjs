const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {validRp,clean,createPasskeys}=require('../src/passkeys.cjs');
test('a site may only use passkeys for its own domain or a parent domain, over HTTPS',()=>{
 assert.ok(validRp('apple.com','https://idmsa.apple.com/signin'));assert.ok(validRp('webauthn.io','https://webauthn.io/'));assert.ok(validRp('localhost','http://localhost:8080/'));
 assert.ok(!validRp('apple.com','https://apple.com.evil.test/'));assert.ok(!validRp('com','https://apple.com/'),'no bare public suffix');assert.ok(!validRp('example.com','http://example.com/'),'no plain HTTP');
 assert.ok(!validRp('other.test','https://example.com/'));assert.ok(!validRp('','https://example.com/'));
 // A name other people register under is nobody's site: only the site itself or a domain of its own above it.
 for(const [rp,page] of [['co.uk','https://bank.co.uk/'],['com.tr','https://banka.com.tr/'],['github.io','https://ada.github.io/'],['vercel.app','https://one.vercel.app/']])assert.ok(!validRp(rp,page),rp);
 assert.ok(validRp('bank.co.uk','https://login.bank.co.uk/'));assert.ok(validRp('ada.github.io','https://ada.github.io/'));assert.ok(validRp('github.io','https://github.io/'),'the name itself, on its own page');
});
test('stored passkeys are validated, listings never include private keys, and removal works',()=>{
 assert.equal(clean({rpId:'a.test'}),null);let rows=[{credentialId:'id1',rpId:'a.test',privateKey:'secret',userName:'me'}];
 const p=createPasskeys({read:()=>rows,write:r=>rows=r,confirmOwner:async()=>true,tabFor:()=>null});
 assert.deepEqual(p.list().map(r=>Object.keys(r).includes('privateKey')),[false]);p.remove('id1');assert.equal(rows.length,0);
});
const site=(url='https://login.site.test/signin')=>{const mainFrame={url};const wc={mainFrame,isDestroyed:()=>false,tab:{space:'personal'}};return {sender:wc,senderFrame:mainFrame};};
test('requests from Private, frames of another site or the wrong site are denied without asking',async()=>{let asked=0;const rows=[];
 const p=createPasskeys({read:()=>rows,write:()=>{},confirmOwner:async()=>{asked++;return true;},tabFor:wc=>wc.tab});
 const e=site('https://site.test/'),D={error:'NotAllowedError'};
 assert.deepEqual(await p.request({sender:{...e.sender,tab:{space:'private'}},senderFrame:e.senderFrame},{kind:'create',rpId:'site.test'}),D);
 assert.deepEqual(await p.request({sender:e.sender,senderFrame:{url:'https://ads.other.test/frame'}},{kind:'create',rpId:'site.test'}),D);
 assert.deepEqual(await p.request(e,{kind:'create',rpId:'other.test'}),D);
 assert.deepEqual(await p.request(e,{kind:'get',rpId:'site.test'}),D,'no saved passkey: fail fast');
 assert.deepEqual(await p.request(e,{kind:'get',rpId:'site.test',mediation:'conditional'}),D);
 assert.equal(asked,0,'Touch ID is never shown for refused requests');
});
// A relying party's own checks (as a server library would do them) on what Prism hands the page.
function parseCbor(buf){let i=0;const read=()=>{const b=buf[i++],major=b>>5,info=b&31;let n=info;
  if(info===24)n=buf[i++];else if(info===25){n=buf.readUInt16BE(i);i+=2;}else if(info===26){n=buf.readUInt32BE(i);i+=4;}
  if(major===0)return n;if(major===1)return -1-n;if(major===2){const v=buf.subarray(i,i+n);i+=n;return v;}if(major===3){const v=buf.subarray(i,i+n).toString();i+=n;return v;}
  if(major===5){const m=new Map();for(let k=0;k<n;k++){const key=read();m.set(key,read());}return m;}throw Error('cbor '+major);};const v=read();return {value:v,length:i};}
test('create and sign-in give data a relying party accepts, and Touch ID is asked each time',async()=>{let rows=[],asked=0;
 const p=createPasskeys({read:()=>rows,write:r=>rows=r,confirmOwner:async()=>{asked++;return true;},tabFor:wc=>wc.tab});
 const e=site(),b=s=>Buffer.from(s,'base64url'),challenge=crypto.randomBytes(32).toString('base64url');
 const made=await p.request(e,{kind:'create',rpId:'site.test',publicKey:{challenge,rp:{id:'site.test',name:'Site'},user:{id:Buffer.from('user-7').toString('base64url'),name:'me@site.test',displayName:'Me'},pubKeyCredParams:[{type:'public-key',alg:-7}],extensions:{credProps:true}}});
 const r=made.result;assert.equal(r.kind,'create');assert.deepEqual(r.credProps,{rk:true});
 const cd=JSON.parse(b(r.clientDataJSON));assert.deepEqual(cd,{type:'webauthn.create',challenge,origin:'https://login.site.test',crossOrigin:false});
 const att=parseCbor(b(r.attestationObject)).value;assert.equal(att.get('fmt'),'none');const auth=att.get('authData');
 assert.ok(auth.subarray(0,32).equals(crypto.createHash('sha256').update('site.test').digest()));assert.equal(auth[32],0x45);
 const idLen=auth.readUInt16BE(53),credId=auth.subarray(55,55+idLen);assert.equal(credId.toString('base64url'),r.id);
 const cose=parseCbor(auth.subarray(55+idLen)).value;assert.equal(cose.get(3),-7);
 const jwk=crypto.createPublicKey({key:b(r.publicKey),format:'der',type:'spki'}).export({format:'jwk'});assert.equal(Buffer.from(jwk.x,'base64url').toString('hex'),cose.get(-2).toString('hex'));
 assert.equal(rows.length,1);assert.equal(p.list()[0].userName,'me@site.test');
 const ch2=crypto.randomBytes(32).toString('base64url');
 const got=(await p.request(e,{kind:'get',rpId:'site.test',publicKey:{challenge:ch2,rpId:'site.test',allowCredentials:[{type:'public-key',id:r.id}]}})).result;
 assert.equal(got.id,r.id);assert.equal(b(got.userHandle).toString(),'user-7');
 const ad=b(got.authenticatorData),cdj=b(got.clientDataJSON);assert.equal(JSON.parse(cdj).challenge,ch2);assert.equal(ad[32],0x05);
 assert.ok(crypto.verify('sha256',Buffer.concat([ad,crypto.createHash('sha256').update(cdj).digest()]),crypto.createPublicKey({key:b(r.publicKey),format:'der',type:'spki'}),b(got.signature)),'signature verifies');
 assert.equal(asked,2);
 assert.deepEqual(await p.request(e,{kind:'create',rpId:'site.test',publicKey:{challenge,user:{id:'eA'},excludeCredentials:[{id:r.id}]}}),{error:'InvalidStateError'});
 assert.equal(await p.request(e,{kind:'get',rpId:'site.test',mediation:'conditional',publicKey:{challenge}}),'conditional');
});
test('a passkey saved by 0.28–0.60 (Chromium PKCS#8, base64 ids) still signs in',async()=>{
 const {privateKey,publicKey}=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'});
 let rows=[{credentialId:Buffer.from('legacy-id-123456').toString('base64'),rpId:'site.test',privateKey:privateKey.export({format:'der',type:'pkcs8'}).toString('base64'),userHandle:Buffer.from('u').toString('base64'),userName:'old'}];
 const p=createPasskeys({read:()=>rows,write:r=>rows=r,confirmOwner:async()=>true,tabFor:wc=>wc.tab});
 const got=(await p.request(site(),{kind:'get',rpId:'site.test',publicKey:{challenge:'AAAA'}})).result;const b=s=>Buffer.from(s,'base64url');
 assert.equal(b(got.id).toString(),'legacy-id-123456');
 assert.ok(crypto.verify('sha256',Buffer.concat([b(got.authenticatorData),crypto.createHash('sha256').update(b(got.clientDataJSON)).digest()]),publicKey,b(got.signature)));
});
test('denied Touch ID or an unsupported algorithm returns the WebAuthn error',async()=>{let rows=[];
 const p=createPasskeys({read:()=>rows,write:r=>rows=r,confirmOwner:async()=>false,tabFor:wc=>wc.tab});
 assert.deepEqual(await p.request(site(),{kind:'create',rpId:'site.test',publicKey:{challenge:'AA',user:{id:'eA'}}}),{error:'NotAllowedError'});
 const q=createPasskeys({read:()=>rows,write:r=>rows=r,confirmOwner:async()=>true,tabFor:wc=>wc.tab});
 assert.deepEqual(await q.request(site(),{kind:'create',rpId:'site.test',publicKey:{challenge:'AA',user:{id:'eA'},pubKeyCredParams:[{type:'public-key',alg:-257}]}}),{error:'NotSupportedError'});
 assert.equal(rows.length,0);
});
test('a sign-in frame of the relying party can create a passkey; clientData says it is cross-origin',async()=>{let rows=[];
 const p=createPasskeys({read:()=>rows,write:r=>rows=r,confirmOwner:async()=>true,tabFor:wc=>wc.tab});
 const top={url:'https://www.meta.test/settings'},frame={url:'https://accounts.meta.test/passkey'},wc={mainFrame:top,isDestroyed:()=>false,tab:{space:'personal'}};
 const r=(await p.request({sender:wc,senderFrame:frame},{kind:'create',rpId:'meta.test',publicKey:{challenge:'AQID',user:{id:'eA'},pubKeyCredParams:[{type:'public-key',alg:-7}]}})).result;
 assert.deepEqual(JSON.parse(Buffer.from(r.clientDataJSON,'base64url')),{type:'webauthn.create',challenge:'AQID',origin:'https://accounts.meta.test',crossOrigin:true,topOrigin:'https://www.meta.test'});
});
test('related origins: instagram.com may use accounts.meta.com passkeys only when Meta lists it',async()=>{let rows=[],fetched=0;
 const fetchJSON=async url=>{fetched++;assert.equal(url,'https://accounts.meta.test/.well-known/webauthn');return {origins:['https://www.instagram.test']};};
 const p=createPasskeys({read:()=>rows,write:r=>rows=r,confirmOwner:async()=>true,tabFor:wc=>wc.tab,fetchJSON});
 const ev=url=>{const f={url};return {sender:{mainFrame:f,isDestroyed:()=>false,tab:{space:'personal'}},senderFrame:f};};
 const made=await p.request(ev('https://www.instagram.test/accounts/'),{kind:'create',rpId:'accounts.meta.test',publicKey:{challenge:'AQ',user:{id:'eA'},pubKeyCredParams:[{type:'public-key',alg:-7}]}});
 assert.ok(made.result,'created through the related origin');assert.equal(JSON.parse(Buffer.from(made.result.clientDataJSON,'base64url')).origin,'https://www.instagram.test');
 assert.deepEqual(await p.request(ev('https://evil.test/'),{kind:'get',rpId:'accounts.meta.test',publicKey:{challenge:'AQ'}}),{error:'NotAllowedError'});
 assert.ok((await p.request(ev('https://www.instagram.test/'),{kind:'get',rpId:'accounts.meta.test',publicKey:{challenge:'AQ'}})).result);
 assert.equal(fetched,1,'the list is cached');
});
test('without a Prism passkey, sign-in goes to the phone (hybrid) and returns its assertion (0.62)',async()=>{
 const H=require('../src/hybrid.cjs');const phoneKey=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'});const credId=crypto.randomBytes(16);let asked=null;
 const p=createPasskeys({read:()=>[],write:()=>{},confirmOwner:async()=>{throw Error('no Touch ID for phone sign-in');},tabFor:wc=>wc.tab,
  phone:async({kind,rpId,command})=>{asked={kind,rpId};const req=H.cborDecode(command.subarray(1));
   const authData=Buffer.concat([crypto.createHash('sha256').update(rpId).digest(),Buffer.from([5]),Buffer.alloc(4)]);
   return Buffer.concat([Buffer.from([0]),H.cborEncode(new Map([[1,new Map([['id',credId],['type','public-key']])],[2,authData],[3,crypto.sign('sha256',Buffer.concat([authData,req.get(2)]),phoneKey.privateKey)],[4,new Map([['id',Buffer.from('u1')]])]]))]);}});
 const e=site('https://www.instagram.com/accounts/login/');
 const {result}=await p.request({...e},{kind:'get',rpId:'instagram.com',publicKey:{challenge:'Y2hhbGxlbmdl'}});
 assert.deepEqual(asked,{kind:'ga',rpId:'instagram.com'});assert.equal(result.attachment,'cross-platform');assert.equal(result.id,credId.toString('base64url'));
 const cd=Buffer.from(result.clientDataJSON,'base64url');assert.equal(JSON.parse(cd).type,'webauthn.get');
 assert.ok(crypto.verify('sha256',Buffer.concat([Buffer.from(result.authenticatorData,'base64url'),crypto.createHash('sha256').update(cd).digest()]),phoneKey.publicKey,Buffer.from(result.signature,'base64url')));
 const cancelled=createPasskeys({read:()=>[],write:()=>{},confirmOwner:async()=>true,tabFor:wc=>wc.tab,phone:async()=>null});
 assert.deepEqual(await cancelled.request(e,{kind:'get',rpId:'instagram.com',publicKey:{}}),{error:'NotAllowedError'});
 assert.deepEqual(await cancelled.request(e,{kind:'get',rpId:'instagram.com',mediation:'conditional',publicKey:{}}),{error:'NotAllowedError'},'autofill requests never open the QR code');
});
