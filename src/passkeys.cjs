// Prism passkeys. Electron has no platform authenticator (no Touch ID, no iCloud Keychain: those need Apple's browser
// passkey entitlement, which an ad-hoc signed app cannot have). Up to 0.60 Prism attached Chromium's DevTools virtual
// authenticator per request, but under Electron 45 on the Mac that request never finished. Since 0.61 Prism is the
// authenticator itself: when a page asks to create or use a passkey (page-preload.cjs), Prism asks for Touch ID, then
// makes or uses a P-256 (ES256) key here in the main process and hands back standard WebAuthn data (attestation
// "none", the same format Chrome and Safari passkeys use). Keys are saved encrypted with macOS Keychain (safeStorage);
// pages only ever see public keys and signatures. Passkeys saved by 0.28–0.60 (Chromium's PKCS#8 format) keep working.
const crypto=require('node:crypto');

const {publicSuffix}=require('./site-key.cjs');
// The relying party must be the page's host or a parent domain of it that is a site of its own: never a name other
// people register under, like co.uk or github.io (as WebAuthn itself requires).
function validRp(rpId,url){try{const u=new URL(url),host=u.hostname;if(u.protocol!=='https:'&&!(u.protocol==='http:'&&host==='localhost'))return false;
 return typeof rpId==='string'&&rpId.length>0&&rpId.length<=253&&(host===rpId||host.endsWith('.'+rpId)&&!publicSuffix(rpId))&&rpId.includes('.')===host.includes('.');}catch{return false;}}
// A stored passkey (private key PKCS#8, ids base64), plus when it was created.
function clean(c){if(!c||typeof c.credentialId!=='string'||typeof c.rpId!=='string'||typeof c.privateKey!=='string')return null;
 return {credentialId:c.credentialId,rpId:c.rpId,privateKey:c.privateKey,userHandle:typeof c.userHandle==='string'?c.userHandle:undefined,userName:String(c.userName||'').slice(0,256),
  userDisplayName:String(c.userDisplayName||'').slice(0,256),signCount:Number.isSafeInteger(c.signCount)?c.signCount:0,created:c.created||new Date().toISOString(),lastUsed:c.lastUsed||undefined};}

const b64u=buf=>Buffer.from(buf).toString('base64url');
const fromB64=s=>Buffer.from(String(s||'').replace(/-/g,'+').replace(/_/g,'/'),'base64');
const sameId=(a,b)=>{try{return fromB64(a).equals(fromB64(b));}catch{return false;}};
// Minimal CBOR (RFC 8949) for what WebAuthn needs: integers, byte and text strings, maps.
function cbor(v){const head=(major,n)=>n<24?Buffer.from([major<<5|n]):n<256?Buffer.from([major<<5|24,n]):n<65536?Buffer.from([major<<5|25,n>>8,n&255]):Buffer.concat([Buffer.from([major<<5|26]),u32(n)]);
 if(Number.isInteger(v))return v>=0?head(0,v):head(1,-1-v);
 if(Buffer.isBuffer(v))return Buffer.concat([head(2,v.length),v]);
 if(typeof v==='string'){const b=Buffer.from(v,'utf8');return Buffer.concat([head(3,b.length),b]);}
 if(v instanceof Map)return Buffer.concat([head(5,v.size),...[...v].flatMap(([k,x])=>[cbor(k),cbor(x)])]);
 throw TypeError('cbor: unsupported value');}
function u32(n){const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b;}
// Flags: user present + user verified (Touch ID). No backup flags: these passkeys stay on this Mac.
const UP=0x01,UV=0x04,AT=0x40;
function coseKey(publicKey){const jwk=publicKey.export({format:'jwk'});
 return cbor(new Map([[1,2],[3,-7],[-1,1],[-2,Buffer.from(jwk.x,'base64url')],[-3,Buffer.from(jwk.y,'base64url')]]));}
function clientData(type,challenge,origin,topOrigin){const cross=!!topOrigin&&topOrigin!==origin;return Buffer.from(JSON.stringify(cross?{type,challenge,origin,crossOrigin:true,topOrigin}:{type,challenge,origin,crossOrigin:false}),'utf8');}
const domErr=name=>({error:name});

function createPasskeys({read,write,confirmOwner,tabFor,choose=async()=>0,emit=()=>{},log=()=>{},fetchJSON=null,missing=()=>{},phone=null,now=()=>new Date().toISOString()}){
 const list=()=>read().map(clean).filter(Boolean);
 const relatedCache=new Map(); // rpId → {at, origins}
 async function related(rpId,url){let origin;try{const u=new URL(url);if(u.protocol!=='https:')return false;origin=u.origin;}catch{return false;}
  if(!fetchJSON||typeof rpId!=='string'||!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(rpId))return false;
  let hit=relatedCache.get(rpId);if(!hit||Date.now()-hit.at>3600000){let origins=[];try{const data=await fetchJSON(`https://${rpId}/.well-known/webauthn`);origins=Array.isArray(data?.origins)?data.origins.filter(o=>typeof o==='string').slice(0,2000):[];}catch{}
   hit={at:Date.now(),origins};relatedCache.set(rpId,hit);}
  return hit.origins.includes(origin);}
 function save(rows){write(rows);emit();}
 // Builds a new passkey. pk: the page's publicKey options with every buffer as base64url.
 function makeCredential(pk,rpId,origin,topOrigin){
  const algs=(Array.isArray(pk.pubKeyCredParams)?pk.pubKeyCredParams:[]).map(p=>p?.alg);
  if(algs.length&&!algs.includes(-7))return domErr('NotSupportedError');
  const userId=fromB64(pk.user?.id);if(!userId.length||userId.length>64)return domErr('TypeError');
  const {publicKey,privateKey}=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'});const id=crypto.randomBytes(16);
  const cd=clientData('webauthn.create',String(pk.challenge||''),origin,topOrigin);
  const len=Buffer.alloc(2);len.writeUInt16BE(id.length);const cose=coseKey(publicKey);
  const authData=Buffer.concat([crypto.createHash('sha256').update(rpId).digest(),Buffer.from([UP|UV|AT]),u32(0),Buffer.alloc(16),len,id,cose]);
  const attestationObject=cbor(new Map([['fmt','none'],['attStmt',new Map()],['authData',authData]]));
  const row={credentialId:id.toString('base64'),rpId,privateKey:privateKey.export({format:'der',type:'pkcs8'}).toString('base64'),userHandle:userId.toString('base64'),
   userName:String(pk.user?.name||''),userDisplayName:String(pk.user?.displayName||''),signCount:0,created:now()};
  const result={kind:'create',id:b64u(id),clientDataJSON:b64u(cd),attestationObject:b64u(attestationObject),authenticatorData:b64u(authData),
   publicKey:b64u(publicKey.export({format:'der',type:'spki'})),publicKeyAlgorithm:-7,transports:['internal','hybrid'],credProps:pk.extensions?.credProps?{rk:true}:undefined};
  return {row,result};}
 function assertion(row,pk,origin,topOrigin){
  const cd=clientData('webauthn.get',String(pk.challenge||''),origin,topOrigin);
  const authData=Buffer.concat([crypto.createHash('sha256').update(row.rpId).digest(),Buffer.from([UP|UV]),u32(0)]);
  const key=crypto.createPrivateKey({key:fromB64(row.privateKey),format:'der',type:'pkcs8'});
  const signature=crypto.sign('sha256',Buffer.concat([authData,crypto.createHash('sha256').update(cd).digest()]),key);
  return {kind:'get',id:b64u(fromB64(row.credentialId)),clientDataJSON:b64u(cd),authenticatorData:b64u(authData),signature:b64u(signature),userHandle:row.userHandle?b64u(fromB64(row.userHandle)):null};}
 // 0.62: passkeys on a phone (iPhone / iCloud Keychain, Android) over the hybrid QR + Bluetooth tunnel. phone(kind,rpId,command)
 // resolves with the phone's CTAP reply (status byte + CBOR) or null when cancelled.
 async function phoneGet(pk,rpId,origin,topOrigin){const H=require('./hybrid.cjs');
  const cd=clientData('webauthn.get',String(pk.challenge||''),origin,topOrigin);const allow=(pk.allowCredentials||[]).map(c=>c?.id).filter(id=>typeof id==='string');
  const reply=await phone({kind:'ga',rpId,command:H.getAssertionRequest({rpId,clientDataHash:crypto.createHash('sha256').update(cd).digest(),allow})});
  const r=H.parseCtap(reply);if(r.error||!(r.map instanceof Map))return domErr(r.error||'NotAllowedError');
  const credId=r.map.get(1)?.get?.('id')||(allow.length===1?fromB64(allow[0]):null),authData=r.map.get(2),sig=r.map.get(3);
  if(!credId||!Buffer.isBuffer(authData)||!Buffer.isBuffer(sig))return domErr('NotAllowedError');const uh=r.map.get(4)?.get?.('id');
  return {result:{kind:'get',id:b64u(credId),clientDataJSON:b64u(cd),authenticatorData:b64u(authData),signature:b64u(sig),userHandle:Buffer.isBuffer(uh)?b64u(uh):null,attachment:'cross-platform'}};}
 async function phoneCreate(pk,rpId,origin,topOrigin){const H=require('./hybrid.cjs');
  const cd=clientData('webauthn.create',String(pk.challenge||''),origin,topOrigin);
  const algs=(Array.isArray(pk.pubKeyCredParams)?pk.pubKeyCredParams:[]).map(p=>p?.alg).filter(Number.isInteger);
  const reply=await phone({kind:'mc',rpId,command:H.makeCredentialRequest({clientDataHash:crypto.createHash('sha256').update(cd).digest(),rp:{id:rpId,name:pk.rp?.name||rpId},
   user:pk.user||{},algs,exclude:(pk.excludeCredentials||[]).map(c=>c?.id).filter(id=>typeof id==='string')})});
  const r=H.parseCtap(reply);if(r.error||!(r.map instanceof Map))return domErr(r.error||'NotAllowedError');
  const fmt=r.map.get(1),authData=r.map.get(2),attStmt=r.map.get(3);if(typeof fmt!=='string'||!Buffer.isBuffer(authData))return domErr('NotAllowedError');
  const cred=H.credentialFromAuthData(authData);if(!cred?.id)return domErr('NotAllowedError');
  const attestationObject=H.cborEncode(new Map([['fmt',fmt],['attStmt',attStmt instanceof Map?attStmt:new Map()],['authData',authData]]));
  return {result:{kind:'create',id:b64u(cred.id),clientDataJSON:b64u(cd),attestationObject:b64u(attestationObject),authenticatorData:b64u(authData),
   publicKey:cred.spki?b64u(cred.spki):null,publicKeyAlgorithm:Number.isInteger(cred.alg)?cred.alg:-7,transports:['hybrid','internal'],attachment:'cross-platform',credProps:pk.extensions?.credProps?{rk:true}:undefined}};}
 // A page's request (from page-preload.cjs). value: {kind,rpId,mediation,activate,publicKey}. Returns {result} or
 // {error:'NotAllowedError'|...}, or 'conditional' to keep an autofill-style request waiting for the person.
 async function request(event,value){
  const wc=event.sender,tab=tabFor(wc),frame=event.senderFrame,url=frame?.url||'',denied=domErr('NotAllowedError');
  const out=answer=>{try{log({kind:value?.kind,rpId:value?.rpId,frame:(()=>{try{return new URL(url).origin;}catch{return '';}})(),top:frame===wc.mainFrame,mediation:value?.mediation||'',
   attachment:value?.publicKey?.authenticatorSelection?.authenticatorAttachment||'',residentKey:value?.publicKey?.authenticatorSelection?.residentKey||'',
   algs:(value?.publicKey?.pubKeyCredParams||[]).map(p=>p?.alg).join(','),allow:(value?.publicKey?.allowCredentials||[]).length,saved:list().filter(r=>r.rpId===value?.rpId).length,
   answer:typeof answer==='string'?answer:answer?.error||'ok'});}catch{}return answer;};
  // Sign-in frames count too (0.61.1, Meta): the frame's own origin must belong to the relying party, as WebAuthn requires.
  if(!tab||tab.space==='private'||!frame||frame.isDestroyed?.()||!['create','get'].includes(value?.kind))return out(denied);
  // Related origins (0.61.2): instagram.com signs in with accounts.meta.com's passkeys. Allowed when the relying party
  // lists this origin in https://<rpId>/.well-known/webauthn, the same check Chrome and Safari make.
  if(!validRp(value.rpId,url)&&!await related(value.rpId,url))return out(denied);
  const rpId=value.rpId,pk=value.publicKey||{},origin=new URL(url).origin;let topOrigin='';try{topOrigin=new URL(wc.mainFrame.url).origin;}catch{}
  if(value.kind==='create'){
   const excluded=(pk.excludeCredentials||[]).map(c=>c?.id).filter(Boolean);
   if(list().some(r=>r.rpId===rpId&&excluded.some(id=>sameId(id,r.credentialId))))return out(domErr('InvalidStateError'));
   // A site asking for a phone or security key gets the phone QR code (0.62).
   const sel=pk.authenticatorSelection||{};if(phone&&(sel.authenticatorAttachment==='cross-platform'||(Array.isArray(pk.hints)&&pk.hints[0]==='hybrid')))return out(await phoneCreate(pk,rpId,origin,topOrigin));
   if(!await confirmOwner(`save a passkey for ${rpId}`))return out(denied);if(wc.isDestroyed()||frame.url!==url)return out(denied);
   const made=makeCredential(pk,rpId,origin,topOrigin);if(made.error)return out(made);
   // One passkey per account and site: a new one for the same user replaces the old one.
   save([...list().filter(r=>!(r.rpId===rpId&&r.userHandle===made.row.userHandle)),made.row]);return out({result:made.result});}
  const allowed=(pk.allowCredentials||[]).map(c=>c?.id).filter(Boolean);
  const rows=list().filter(r=>r.rpId===rpId&&(!allowed.length||allowed.some(id=>sameId(id,r.credentialId))));
  if(value.mediation==='conditional'&&!value.activate)return out(rows.length?'conditional':denied);
  // Its passkey lives elsewhere (iPhone, iCloud): show the phone QR code (0.62), or say so once without it.
  if(!rows.length){if(phone&&value.mediation!=='conditional')return out(await phoneGet(pk,rpId,origin,topOrigin));missing(rpId);return out(denied);}
  let row=rows[0];if(rows.length>1){const i=await choose(rpId,rows.map(({privateKey,...r})=>r),!!phone);if(phone&&i===rows.length)return out(await phoneGet(pk,rpId,origin,topOrigin));if(!(i>=0&&i<rows.length))return out(denied);row=rows[i];}
  if(!await confirmOwner(`sign in to ${rpId} with your passkey`))return out(denied);if(wc.isDestroyed()||frame.url!==url)return out(denied);
  const result=assertion(row,pk,origin,topOrigin);save(list().map(r=>r.credentialId===row.credentialId?{...r,lastUsed:now()}:r));return out({result});
 }
 return {request,list:()=>list().map(({privateKey,...r})=>r),
  remove(credentialId){const rows=list();const next=rows.filter(r=>r.credentialId!==credentialId);if(next.length!==rows.length)save(next);},
  active:()=>0,close(){}};
}
module.exports={createPasskeys,validRp,clean,cbor,id:()=>crypto.randomUUID()};
