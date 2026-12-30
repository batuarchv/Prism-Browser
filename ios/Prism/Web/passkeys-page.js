// What pages see of passkeys, word for word the Mac's (src/page-preload.cjs; a test keeps the two the same): Prism is the
// authenticator itself, because iOS lets only browsers with Apple's permission use its own. Answers come from
// passkeys-bridge.js.
(()=>{const c=navigator.credentials,P=window.PublicKeyCredential;if(!c||!P)return;let next=0;const pending=new Map();
  // Electron says "no passkeys here", so sites never offered one. Prism is the authenticator, so it says yes.
  const own=(target,name,value)=>{try{Object.defineProperty(target,name,{configurable:true,writable:true,value});}catch{}};
  own(P,'isUserVerifyingPlatformAuthenticatorAvailable',function isUserVerifyingPlatformAuthenticatorAvailable(){return Promise.resolve(true);});
  own(P,'isConditionalMediationAvailable',function isConditionalMediationAvailable(){return Promise.resolve(true);});
  {const caps=P.getClientCapabilities?P.getClientCapabilities.bind(P):null;own(P,'getClientCapabilities',async function getClientCapabilities(){let base={};try{base=caps?await caps():{};}catch{}
   return {...base,conditionalGet:true,conditionalCreate:false,hybridTransport:false,passkeyPlatformAuthenticator:true,userVerifyingPlatformAuthenticator:true,relatedOrigins:false,'extension:credProps':true};});}
  const enc=v=>{if(v instanceof ArrayBuffer)v=new Uint8Array(v);else if(ArrayBuffer.isView(v))v=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);else if(Array.isArray(v))return v.map(enc);else if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v))if(k!=='signal')o[k]=enc(v[k]);return o;}else return v;
   let s='';for(let i=0;i<v.length;i++)s+=String.fromCharCode(v[i]);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
  const buf=s=>{const b=atob(String(s).replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((String(s).length+3)%4));const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;};
  const fixed=(o,props)=>{for(const [k,v] of Object.entries(props))Object.defineProperty(o,k,{value:v,enumerable:true,configurable:true});return o;};
  function credential(r){const create=r.kind==='create',R=create?window.AuthenticatorAttestationResponse:window.AuthenticatorAssertionResponse;
   const response=Object.create(R?R.prototype:Object.prototype);
   const json={clientDataJSON:r.clientDataJSON,authenticatorData:r.authenticatorData};
   if(create){fixed(response,{clientDataJSON:buf(r.clientDataJSON),attestationObject:buf(r.attestationObject)});Object.assign(json,{attestationObject:r.attestationObject,publicKey:r.publicKey,publicKeyAlgorithm:r.publicKeyAlgorithm,transports:r.transports});
    for(const [k,f] of Object.entries({getTransports:()=>r.transports.slice(),getAuthenticatorData:()=>buf(r.authenticatorData),getPublicKey:()=>buf(r.publicKey),getPublicKeyAlgorithm:()=>r.publicKeyAlgorithm}))own(response,k,f);}
   else{fixed(response,{clientDataJSON:buf(r.clientDataJSON),authenticatorData:buf(r.authenticatorData),signature:buf(r.signature),userHandle:r.userHandle?buf(r.userHandle):null});Object.assign(json,{signature:r.signature,userHandle:r.userHandle||undefined});}
   const ext=r.credProps?{credProps:r.credProps}:{};
   const cred=fixed(Object.create(P.prototype),{id:r.id,rawId:buf(r.id),type:'public-key',response,authenticatorAttachment:r.attachment==='cross-platform'?'cross-platform':'platform'});
   own(cred,'getClientExtensionResults',function getClientExtensionResults(){return JSON.parse(JSON.stringify(ext));});
   own(cred,'toJSON',function toJSON(){return {id:r.id,rawId:r.id,type:'public-key',authenticatorAttachment:r.attachment==='cross-platform'?'cross-platform':'platform',clientExtensionResults:JSON.parse(JSON.stringify(ext)),response:{...json}};});
   return cred;}
  addEventListener('prism-passkey-result',event=>{const raw=String(event.detail),cut=raw.indexOf('\n'),entry=pending.get(raw.slice(0,cut));if(!entry)return;pending.delete(raw.slice(0,cut));entry(raw.slice(cut+1));});
  const ask=data=>new Promise(resolve=>{const id=String(++next);pending.set(id,resolve);dispatchEvent(new CustomEvent('prism-passkey',{detail:id+'\n'+JSON.stringify(data)}));});
  const fail=name=>name==='TypeError'?new TypeError('Invalid passkey options.'):new DOMException(name==='InvalidStateError'?'The authenticator already holds a passkey for this account.':name==='NotSupportedError'?'No supported algorithm.':name==='AbortError'?'The operation was aborted.':'The operation either timed out or was not allowed.',name);
  for(const kind of ['create','get']){const original=c[kind].bind(c);
   own(c,kind,async function(options){
    if(!options||!options.publicKey)return original(options);
    const pk=options.publicKey,signal=options.signal,rpId=String((kind==='create'?pk.rp&&pk.rp.id:pk.rpId)||location.hostname),mediation=String(options.mediation||'');
    if(signal&&signal.aborted)throw fail('AbortError');
    const answer=ask({kind,rpId,mediation,publicKey:enc(pk)});
    const aborted=signal?new Promise(resolve=>signal.addEventListener('abort',()=>resolve('{"error":"AbortError"}'),{once:true})):new Promise(()=>{});
    let out;try{out=JSON.parse(await Promise.race([answer,aborted]));}catch{out={error:'NotAllowedError'};}
    if(out&&out.result)return credential(out.result);throw fail(out&&out.error||'NotAllowedError');});}})()
