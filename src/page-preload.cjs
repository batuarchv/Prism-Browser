const {ipcRenderer}=require('electron');
// Apple Account: Apple's sign-in pages (music.apple.com's sign-in frame from idmsa.apple.com, appleid, account,
// iforgot) get neither Prism's passkey answer nor the automatic saved-account picker. With the passkey shim Apple chose
// its passkey / iPhone route, which Prism can't finish, and repeated failed attempts locked the Apple Account. Without
// it Apple uses its own password + two-factor sign-in. The key button still fills a saved login when asked.
const appleSignIn=/(^|\.)(apple\.com|icloud\.com)$/i.test(location.hostname);
// Apple still offered "Sign in with passkey" there (it only needs PublicKeyCredential to exist), and Electron's own
// WebAuthn never answers on the Mac, so the button did nothing. Apple's pages see no PublicKeyCredential: no passkey
// button, only Apple's password + two-factor sign-in. Only the interface is removed; no built-in function is replaced.
if(appleSignIn)require('electron').webFrame.executeJavaScript('try{delete window.PublicKeyCredential}catch{}').catch(()=>{});
// Apple's sign-in frames themselves get nothing else from Prism, like Cider (an Electron Apple Music app whose sign-in
// works) does it: no main-world shims (share, Picture in Picture, permissions, speech), no form watching. Apple's fraud
// check looks at the page it runs in, and a browser with replaced built-ins looks tampered with; the account kept
// locking after a correct password in Prism while Safari signed in fine.
const appleSignInFrame=/^(idmsa|appleid|account|iforgot|authorize\.music)\.apple\.com$/i.test(location.hostname);
if(!appleSignInFrame){
// No bridge is exposed to websites. Only user-submitted HTTPS forms qualify, on the page or in a sign-in frame (Apple
// Account's form lives in a frame from idmsa.apple.com); the login is saved for that frame's own origin.
{const visible=el=>!!el.getClientRects().length&&!el.disabled&&getComputedStyle(el).visibility!=='hidden';
 // A sign-in counts when the form is submitted, or (0.50) when Return is pressed in it or its sign-in button is clicked:
 // many sites sign in with script and never fire submit. A step that only asks for the username (Google, Apple) is
 // remembered by Prism for the password step that follows.
 const scopeOf=el=>el?.closest?.('form')||document;let last='',lastAt=0;
 function capture(scope,trusted){if(!trusted||location.protocol!=='https:')return;
  if(scope instanceof HTMLFormElement&&new URL(scope.action||location.href,location.href).origin!==location.origin)return;
  const passwords=[...scope.querySelectorAll('input[type="password"]')].filter(visible);
  const preferred=[...scope.querySelectorAll('input[autocomplete~="username"],input[autocomplete~="email"],input[type="email"]')].filter(visible);
  const users=preferred.length?preferred:[...scope.querySelectorAll('input[type="text"],input:not([type])')].filter(visible).filter(e=>!/search|query|code|otp/i.test(e.name+' '+e.id+' '+e.placeholder));
  if(!passwords.length){if(preferred.length===1&&preferred[0].value&&preferred[0].value.length<=320)ipcRenderer.send('prism-login-username',{origin:location.origin,username:preferred[0].value});return;}
  // 0.72: sign-up and change-password forms count too. The new password is the one in a new-password field, the pair
  // typed twice (password + confirm), or the last pair after the current password. One-time codes never count.
  const ac=e=>String(e.autocomplete||'').toLowerCase().split(/\s+/);let password=null,signup=false;
  if(passwords.some(e=>ac(e).includes('one-time-code')))return;
  if(passwords.length===1){password=passwords[0];signup=ac(password).includes('new-password');}
  else if(passwords.length===2&&passwords[0].value&&passwords[0].value===passwords[1].value&&!ac(passwords[0]).includes('current-password')){password=passwords[1];signup=true;}
  else if(passwords.length===2&&ac(passwords[0]).includes('current-password')&&ac(passwords[1]).includes('new-password')){password=passwords[1];signup=true;}
  else if(passwords.length===3&&passwords[1].value&&passwords[1].value===passwords[2].value&&passwords[0].value!==passwords[1].value){password=passwords[2];signup=true;}
  if(!password?.value)return;
  // A sign-up form often asks for a name too: then only a username or email field names the account.
  let username=users.length===1?users[0]:null;if(!username&&signup&&preferred.length===1)username=preferred[0];if(!username&&users.length>1&&!signup)return;
  const key=(username?.value||'')+'\n'+password.value;if(key===last&&Date.now()-lastAt<3000)return;last=key;lastAt=Date.now();
  ipcRenderer.send('prism-login-submitted',{origin:location.origin,username:username?.value||'',password:password.value,signup});}
 addEventListener('submit',event=>{if(event.target instanceof HTMLFormElement)capture(event.target,event.isTrusted);},true);
 addEventListener('keydown',event=>{if(event.key!=='Enter'||!(event.target instanceof HTMLInputElement))return;const t=event.target;if(t.type==='password'||/email|text|^$/.test(t.type)&&scopeOf(t).querySelector('input[type="password"],input[autocomplete~="username"],input[type="email"]'))capture(scopeOf(t),event.isTrusted);},true);
 addEventListener('click',event=>{const b=event.target?.closest?.('button,input[type="submit"],input[type="button"],[role="button"]');if(!b||b.type==='reset')return;const scope=scopeOf(b);if(!scope.querySelector('input[type="password"],input[autocomplete~="username"],input[type="email"]'))return;
  // Outside a form, only a button that reads like signing in or going on counts (not "show password" and such).
  if(scope===document&&!/sign|log|continue|next|submit|giriş|devam|ileri|oturum|connex|entrar|iniciar|weiter|увійти|далі/i.test((b.textContent||b.value||b.getAttribute('aria-label')||'').trim()))return;capture(scope,event.isTrusted);},true);}
// 0.56 save card: when a checkout form with a card number the person typed is submitted (or its pay button pressed),
// main is told once; it waits for the page to move on before offering to save. Numbers Prism filled, numbers a script
// set, security codes, frames and plain HTTP pages never count.
if(process.isMainFrame){
 // The value each field had after the person's own last keystroke or paste; a value a script swaps in later doesn't count.
 const typed=new WeakMap();let sentKey='',sentAt=0;
 const mark=event=>{if(event.isTrusted&&event.target instanceof HTMLInputElement)setTimeout(()=>typed.set(event.target,event.target.value),0);};
 addEventListener('input',mark,true);addEventListener('paste',mark,true);
 const words=el=>[el.name,el.id,el.placeholder,el.getAttribute('aria-label'),el.autocomplete,...[...(el.labels||[])].map(l=>l.textContent)].join(' ');
 const luhn=n=>{let sum=0,odd=false;for(let i=n.length-1;i>=0;i--){let d=+n[i];if(odd){d*=2;if(d>9)d-=9;}sum+=d;odd=!odd;}return sum%10===0;};
 const seen=el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
 function capture(scope,trusted){if(!trusted||location.protocol!=='https:')return;
  const fields=[...scope.querySelectorAll('input,select')].filter(seen);
  const numberField=fields.find(el=>el instanceof HTMLInputElement&&typed.get(el)===el.value&&/^\d{13,19}$/.test(el.value.replace(/[\s-]/g,''))&&luhn(el.value.replace(/[\s-]/g,''))&&!/(cvv|cvc|csc|security|güvenlik|phone|tel)/i.test(words(el)));
  if(!numberField)return;const number=numberField.value.replace(/[\s-]/g,'');
  let month=0,year=0,name='';
  for(const el of fields){if(el===numberField)continue;const w=words(el),hint=String(el.autocomplete||'').toLowerCase().split(/\s+/).at(-1),ac=['off','on'].includes(hint)?'':hint,v=String(el.value||'').trim();if(!v)continue;
   if(ac==='cc-exp'||el.type==='month'||!ac&&/(expir|exp\b|son kullanma|\bskt\b|vencimiento|validade|mm ?\/ ?yy)/i.test(w)&&/\d/.test(v)&&!/(month|year|ay\b|yıl)/i.test(w)){const m=v.match(/^(\d{4})-(\d{2})$/)||null;if(m){year=+m[1];month=+m[2];}else{const p=v.replace(/\s/g,'').match(/^(\d{1,2})\/?(\d{2}|\d{4})$/);if(p){month=+p[1];year=+p[2];}}}
   else if(ac==='cc-exp-month'||!ac&&/(exp\w*.?(month|mm)|\bmonth\b|^mm$|son kullanma.*ay|\bay\b)/i.test(w))month=+v;
   else if(ac==='cc-exp-year'||!ac&&/(exp\w*.?(year|yy)|\byear\b|^yy(yy)?$|yıl)/i.test(w))year=+v;
   else if(ac==='cc-name'||!ac&&/(name.?on.?card|card.?holder|cardholder|holder.?name|kart.?(sahib|üzerindeki)|titular|nom.*carte|karteninhaber)/i.test(w))name=v;}
  if(year&&year<100)year+=2000;if(!(month>=1&&month<=12&&year>=2000))return;
  const key=number+month+year;if(key===sentKey&&Date.now()-sentAt<10000)return;sentKey=key;sentAt=Date.now();
  ipcRenderer.send('prism-card-submitted',{number,month,year,name:name.slice(0,150)});}
 const scopeOf=el=>el?.closest?.('form')||document;
 addEventListener('submit',event=>{if(event.target instanceof HTMLFormElement)capture(event.target,event.isTrusted);},true);
 addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target instanceof HTMLInputElement)capture(scopeOf(event.target),event.isTrusted);},true);
 addEventListener('click',event=>{const b=event.target?.closest?.('button,input[type="submit"],[role="button"]');if(!b)return;const text=(b.textContent||b.value||b.getAttribute('aria-label')||'').trim();
  if(!(b.type==='submit'&&b.form)&&!/(pay|order|checkout|purchase|buy|place|confirm|complete|submit|save|add card|öde|satın|sipariş|onayla|tamamla|kaydet|pagar|comprar|finalizar|payer|commander|valider|bezahlen|kaufen|bestellen|сплат|оплат|замов)/i.test(text))return;capture(scopeOf(b),event.isTrusted);},true);
}
// 0.72 save contact: when a form with a street the person typed is sent (or its continue button pressed), its contact
// fields go to Prism, which asks "Save contact?" once the page has moved on. Prism puts the reader (autofill-fields.cjs)
// here, out of the page's reach, the first time a contact field is typed in. HTTPS main frames only.
if(process.isMainFrame){let ready=false,typed=false,last='',lastAt=0;
 const contactField=e=>(e instanceof HTMLInputElement&&['text','tel','email',''].includes(e.type)||e instanceof HTMLTextAreaElement)&&(contactAuto.test(String(e.autocomplete).toLowerCase().trim().split(/\s+/).at(-1))||contactWords.test([e.name,e.id,e.placeholder,e.getAttribute('aria-label'),...[...(e.labels||[])].map(l=>l.textContent)].join(' ')));
 addEventListener('input',event=>{if(typed||!event.isTrusted||location.protocol!=='https:'||!contactField(event.target))return;typed=true;if(!ready){ready=true;ipcRenderer.send('prism-contact-typing');}},true);
 const capture=(scope,trusted)=>{if(!trusted||!typed||location.protocol!=='https:'||!globalThis.__prismReadContact)return;let value=null;try{value=globalThis.__prismReadContact(scope);}catch{}
  if(!value?.street||!value.name||!(value.city||value.postalCode))return;const key=JSON.stringify(value);if(key===last&&Date.now()-lastAt<10000)return;last=key;lastAt=Date.now();ipcRenderer.send('prism-contact-submitted',value);};
 const scopeOf=el=>el?.closest?.('form')||document;
 addEventListener('submit',event=>{if(event.target instanceof HTMLFormElement)capture(event.target,event.isTrusted);},true);
 addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target instanceof HTMLInputElement)capture(scopeOf(event.target),event.isTrusted);},true);
 addEventListener('click',event=>{const b=event.target?.closest?.('button,input[type="submit"],[role="button"]');if(!b)return;const text=(b.textContent||b.value||b.getAttribute('aria-label')||'').trim();
  if(!(b.type==='submit'&&b.form)&&!/(continue|next|save|submit|ship|deliver|order|checkout|pay|confirm|complete|devam|ileri|kaydet|onayla|öde|sipariş|tamamla|continuar|siguiente|guardar|avançar|salvar|continuer|suivant|enregistrer|valider|weiter|speichern|далі|зберегти|продовжити)/i.test(text))return;capture(scopeOf(b),event.isTrusted);},true);
}
// Focus suggestions are requested only following a real pointer/keyboard interaction.
// Websites receive no account metadata and have no IPC bridge.
// 0.56: card fields without autocomplete=cc-* are recognised by their words; main checks the field again.
const cardWords=/(card|kart|tarjeta|cart[aã]o|carte|karte|карт|expir|son kullanma|vencimiento|validade|mm ?\/ ?yy)/i;
// 0.72: contact fields (name, address, phone, company) ask too; main decides with autofill-fields.cjs whether it is one.
const contactAuto=/^(name|given-name|family-name|organization|tel|tel-national|street-address|address-line[123]|address-level[123]|postal-code|country|country-name)$/;
const contactWords=/(name|address|street|city|town|zip|postal|post.?code|phone|mobile|company|ad[ıi]n?\b|soyad|adres|şehir|ilçe|mahalle|posta.?kod|telefon|firma|nombre|apellido|direcci|ciudad|teléfono|prénom|adresse|ville|vorname|nachname|stadt|plz)/i;
// 0.60: username and email fields count too (same test as src/autofill-scripts.cjs userField; keep them in step).
const userField=e=>{if(!(e instanceof HTMLInputElement)||!['text','email','tel'].includes(e.type))return false;const ac=e.autocomplete.toLowerCase().trim().split(/[ ]+/).at(-1);if(ac==='username'||ac==='email'||e.type==='email')return true;if(/^(cc-|one-time-code|new-password|tel|street|address|postal)/.test(ac))return false;const words=[e.name,e.id,e.placeholder,e.getAttribute('aria-label'),...[...(e.labels||[])].map(l=>l.textContent)].join(' ');if(/(search|query|otp|code|verif|captcha|coupon|promo)/i.test(words)||e.getAttribute('role')==='searchbox')return false;return /(user|login|log.?in|sign.?in|e-?mail|identifier|kullan[ıi]c[ıi]|e-?posta|usuario|correo|utilisateur|identifiant|courriel|benutzer|anmelde|utente|логін|логин|пошт|почт|користувач|пользовател)/i.test(words)||!!e.form?.querySelector('input[type=password]');};
if(process.isMainFrame){
 let gesture=0,open=false,selected=false,timer;
 // 0.60: when a sign-in form is on screen, ask once per address for the saved-account picker. Prism decides whether to
 // show it (saved logins for this site, tab in front); the page learns nothing either way.
 {let asked='',watch=null,wait;const look=()=>{if(appleSignIn||location.protocol!=='https:'||asked===location.href||document.visibilityState!=='visible')return;
   const shown=e=>!e.disabled&&!e.readOnly&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
   const p=[...document.querySelectorAll('input[type=password]')].some(e=>shown(e)&&!/new-password|one-time-code/.test(e.autocomplete));
   const u=!p&&[...document.querySelectorAll('input')].some(e=>shown(e)&&userField(e)&&(e.autocomplete.includes('username')||/(sign.?in|log.?in|login|signin|giri[sş]|oturum|anmelden|connexion|iniciar|entrar|accedi|вход|увійти)/i.test(location.pathname+' '+document.title)));
   if(!p&&!u)return;asked=location.href;ipcRenderer.send('prism-autofill-login');};
  const soon=()=>{clearTimeout(wait);wait=setTimeout(look,350);};
  addEventListener('DOMContentLoaded',()=>{soon();watch=new MutationObserver(soon);watch.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['type','style','class','hidden']});setTimeout(()=>watch?.disconnect(),20000);});
  addEventListener('load',soon);document.addEventListener('visibilitychange',soon);}
 const request=()=>{if(Date.now()-gesture>1000||location.protocol!=='https:')return;const e=document.activeElement;if(!(e instanceof HTMLInputElement||e instanceof HTMLTextAreaElement&&contactAuto.test(e.autocomplete)))return;const ac=e.autocomplete.toLowerCase().trim().split(/\s+/).at(-1);const words=[e.name,e.id,e.placeholder,e.getAttribute('aria-label'),...[...(e.labels||[])].map(l=>l.textContent)].join(' ');if(!['username','new-password','cc-name','cc-number','cc-exp','cc-exp-month','cc-exp-year'].includes(ac)&&!['password','email','tel'].includes(e.type)&&!userField(e)&&!cardWords.test(words)&&!contactAuto.test(ac)&&!contactWords.test(words))return;if(['one-time-code','cc-csc'].includes(ac)||/(cvv|cvc|security.?code|otp|verification|search|query|coupon|promo)/i.test(e.name+' '+e.id))return;ipcRenderer.send('prism-autofill-focus');};
 ipcRenderer.on('prism-autofill-filled',()=>{gesture=0;clearTimeout(timer);open=false;selected=false;});
 ipcRenderer.on('prism-autofill-visibility',(_event,value)=>{open=!!value;selected=false;});
 addEventListener('pointerdown',event=>{if(!event.isTrusted)return;gesture=Date.now();clearTimeout(timer);if(open)ipcRenderer.send('prism-autofill-dismiss');timer=setTimeout(request,0);},true);
 addEventListener('focusin',()=>{clearTimeout(timer);timer=setTimeout(request,0);},true);
 addEventListener('keydown',event=>{if(!event.isTrusted)return;gesture=Date.now();if(open&&['ArrowDown','ArrowUp','Escape'].includes(event.key)){event.preventDefault();event.stopImmediatePropagation();if(event.key==='Escape')ipcRenderer.send('prism-autofill-dismiss');else{selected=true;ipcRenderer.send('prism-autofill-key',event.key);}return;}if(open&&event.key==='Enter'&&selected){event.preventDefault();event.stopImmediatePropagation();ipcRenderer.send('prism-autofill-key','Enter');}else if(open&&event.key!=='Shift'){ipcRenderer.send('prism-autofill-dismiss');}},true);
 addEventListener('scroll',()=>{if(open)ipcRenderer.send('prism-autofill-dismiss');},true);
 addEventListener('pagehide',()=>{clearTimeout(timer);open=false;});
}
// Web Share: navigator.share hands a title, text and URL (never files) to the macOS share menu, only during a user gesture.
// Chromium 156 has its own navigator.share, but Electron never answers it (the promise hangs), so Prism's always wins (0.63).
// The page-facing shim lives in the main world; this isolated world re-checks the gesture before asking the browser.
if(process.isMainFrame){
 require('electron').webFrame.executeJavaScript(`(()=>{let next=0;const pending=new Map();
  addEventListener('prism-share-result',event=>{const [id,ok]=String(event.detail).split(':'),entry=pending.get(id);if(!entry)return;pending.delete(id);ok==='1'?entry[0]():entry[1](new DOMException('Share canceled','AbortError'));});
  const clean=data=>({title:typeof data?.title==='string'?data.title.slice(0,500):'',text:typeof data?.text==='string'?data.text.slice(0,5000):'',url:data?.url==null?'':new URL(String(data.url),location.href).href});
  const valid=data=>{const d=clean(data);if(!/^(https?|mailto):/.test(d.url||'https:'))throw new TypeError('Only web and mail links can be shared.');return d;};
  Object.defineProperty(Navigator.prototype,'canShare',{configurable:true,writable:true,value:function canShare(data){try{const d=valid(data);return !data?.files?.length&&!!(d.title||d.text||d.url);}catch{return false;}}});
  Object.defineProperty(Navigator.prototype,'share',{configurable:true,writable:true,value:function share(data){
   if(!navigator.userActivation?.isActive)return Promise.reject(new DOMException('Must be handling a user gesture to perform a share request.','NotAllowedError'));
   if(data?.files?.length)return Promise.reject(new DOMException('Sharing files is not supported.','NotAllowedError'));
   let d;try{d=valid(data);}catch(error){return Promise.reject(error);}if(!d.title&&!d.text&&!d.url)return Promise.reject(new TypeError('Nothing to share.'));
   const id=String(++next);return new Promise((resolve,reject)=>{pending.set(id,[resolve,reject]);dispatchEvent(new CustomEvent('prism-share',{detail:id+'\\n'+JSON.stringify(d)}));});}});})()`).catch(()=>{});
 addEventListener('prism-share',event=>{const raw=String(event.detail||''),cut=raw.indexOf('\n'),id=raw.slice(0,cut);let data;try{data=JSON.parse(raw.slice(cut+1));}catch{return;}
  const reply=ok=>dispatchEvent(new CustomEvent('prism-share-result',{detail:id+':'+(ok?1:0)}));
  if(!navigator.userActivation?.isActive)return reply(false);ipcRenderer.invoke('prism-share',data).then(reply,()=>reply(false));});
}
// Passkeys (src/passkeys.cjs, 0.61): navigator.credentials.create/get for a passkey never reach Chromium's own WebAuthn
// (which can't finish in Electron on the Mac). The main-world shim hands the request to this isolated world, which
// checks a recent user gesture (or, for autofill-style requests, focus on a "webauthn" field) and asks the browser;
// Prism then asks for Touch ID and answers with real WebAuthn data, rebuilt here as PublicKeyCredential objects.
if(!appleSignIn){ // every frame (0.61.1): Meta and others ask from a sign-in frame

 require('electron').webFrame.executeJavaScript(`(()=>{const c=navigator.credentials,P=window.PublicKeyCredential;if(!c||!P)return;let next=0;const pending=new Map();
  // Electron says "no passkeys here", so sites never offered one. Prism is the authenticator, so it says yes.
  const own=(target,name,value)=>{try{Object.defineProperty(target,name,{configurable:true,writable:true,value});}catch{}};
  own(P,'isUserVerifyingPlatformAuthenticatorAvailable',function isUserVerifyingPlatformAuthenticatorAvailable(){return Promise.resolve(true);});
  own(P,'isConditionalMediationAvailable',function isConditionalMediationAvailable(){return Promise.resolve(true);});
  {const caps=P.getClientCapabilities?P.getClientCapabilities.bind(P):null;own(P,'getClientCapabilities',async function getClientCapabilities(){let base={};try{base=caps?await caps():{};}catch{}
   return {...base,conditionalGet:true,conditionalCreate:false,hybridTransport:false,passkeyPlatformAuthenticator:true,userVerifyingPlatformAuthenticator:true,relatedOrigins:false,'extension:credProps':true};});}
  const enc=v=>{if(v instanceof ArrayBuffer)v=new Uint8Array(v);else if(ArrayBuffer.isView(v))v=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);else if(Array.isArray(v))return v.map(enc);else if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v))if(k!=='signal')o[k]=enc(v[k]);return o;}else return v;
   let s='';for(let i=0;i<v.length;i++)s+=String.fromCharCode(v[i]);return btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');};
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
  addEventListener('prism-passkey-result',event=>{const raw=String(event.detail),cut=raw.indexOf('\\n'),entry=pending.get(raw.slice(0,cut));if(!entry)return;pending.delete(raw.slice(0,cut));entry(raw.slice(cut+1));});
  const ask=data=>new Promise(resolve=>{const id=String(++next);pending.set(id,resolve);dispatchEvent(new CustomEvent('prism-passkey',{detail:id+'\\n'+JSON.stringify(data)}));});
  const fail=name=>name==='TypeError'?new TypeError('Invalid passkey options.'):new DOMException(name==='InvalidStateError'?'The authenticator already holds a passkey for this account.':name==='NotSupportedError'?'No supported algorithm.':name==='AbortError'?'The operation was aborted.':'The operation either timed out or was not allowed.',name);
  for(const kind of ['create','get']){const original=c[kind].bind(c);
   own(c,kind,async function(options){
    if(!options||!options.publicKey)return original(options);
    const pk=options.publicKey,signal=options.signal,rpId=String((kind==='create'?pk.rp&&pk.rp.id:pk.rpId)||location.hostname),mediation=String(options.mediation||'');
    if(signal&&signal.aborted)throw fail('AbortError');
    const answer=ask({kind,rpId,mediation,publicKey:enc(pk)});
    const aborted=signal?new Promise(resolve=>signal.addEventListener('abort',()=>resolve('{"error":"AbortError"}'),{once:true})):new Promise(()=>{});
    let out;try{out=JSON.parse(await Promise.race([answer,aborted]));}catch{out={error:'NotAllowedError'};}
    if(out&&out.result)return credential(out.result);throw fail(out&&out.error||'NotAllowedError');});}})()`).catch(()=>{});
 let lastGesture=0,conditional=null;const reply=(id,answer)=>dispatchEvent(new CustomEvent('prism-passkey-result',{detail:id+'\n'+JSON.stringify(answer&&typeof answer==='object'?answer:{error:'NotAllowedError'})}));
 for(const type of ['pointerdown','keydown'])addEventListener(type,event=>{if(event.isTrusted)lastGesture=Date.now();},true);
 addEventListener('prism-passkey',event=>{const raw=String(event.detail||''),cut=raw.indexOf('\n'),id=raw.slice(0,cut);let data;try{data=JSON.parse(raw.slice(cut+1));}catch{return;}
  const ask=extra=>ipcRenderer.invoke('prism-passkey',{...data,...extra}).catch(()=>null);
  if(data.kind==='get'&&data.mediation==='conditional'){ask({}).then(answer=>{if(answer==='conditional')conditional={id,data};else reply(id,answer);});return;}
  if(Date.now()-lastGesture>30000&&!navigator.userActivation?.isActive)return reply(id,null);
  ask({}).then(answer=>reply(id,answer));});
 // Autofill-style sign-in: focusing a field marked "webauthn" offers the saved passkey (with Touch ID).
 addEventListener('focusin',event=>{const el=event.target;if(!conditional||!(el instanceof HTMLInputElement)||!/\bwebauthn\b/i.test(el.autocomplete)||Date.now()-lastGesture>2000)return;
  const {id,data}=conditional;conditional=null;ipcRenderer.invoke('prism-passkey',{...data,activate:true}).catch(()=>null).then(answer=>{if(answer&&answer.result)reply(id,answer);else conditional={id,data};});},true);
}
// Picture in Picture: a page entering it asks the browser first, so the site controls can show and block it.
{require('electron').webFrame.executeJavaScript(`(()=>{const proto=window.HTMLVideoElement&&HTMLVideoElement.prototype,original=proto&&proto.requestPictureInPicture;if(!original)return;let next=0;const pending=new Map();
  addEventListener('prism-pip-result',event=>{const [id,ok]=String(event.detail).split(':'),done=pending.get(id);if(done){pending.delete(id);done(ok==='1');}});
  Object.defineProperty(proto,'requestPictureInPicture',{configurable:true,writable:true,value:async function requestPictureInPicture(){const id=String(++next);
   const ok=await new Promise(resolve=>{pending.set(id,resolve);dispatchEvent(new CustomEvent('prism-pip',{detail:id}));});
   if(!ok)throw new DOMException('Picture in Picture is turned off for this site.','NotAllowedError');return original.call(this);}});})()`).catch(()=>{});
 addEventListener('prism-pip',event=>{const id=String(event.detail||'');ipcRenderer.invoke('prism-pip').catch(()=>true).then(ok=>dispatchEvent(new CustomEvent('prism-pip-result',{detail:id+':'+(ok?1:0)})));});}
// Peek (0.32): Shift-click a link to open it in Peek; plain link clicks are reported so a pinned tab's link to another
// site can open in Peek (main.cjs peekLink). Only the link's address is sent, and only after a real click.
if(process.isMainFrame){addEventListener('click',event=>{
 if(!event.isTrusted||event.button!==0)return;const a=event.composedPath().find(el=>el instanceof HTMLAnchorElement&&el.href);if(!a||a.hasAttribute('download'))return;
 let url;try{url=new URL(a.href,location.href).href;}catch{return;}if(!/^https?:/.test(url))return;
 if(event.shiftKey&&!event.metaKey&&!event.altKey&&!event.ctrlKey){event.preventDefault();ipcRenderer.send('prism-peek',url);return;}
 if(!event.metaKey&&!event.altKey&&!event.ctrlKey&&!event.shiftKey)ipcRenderer.send('prism-link',url);},true);}
// Scroll position for session restore (0.40): sent when the page stops scrolling, at most once a second, instead of
// the browser asking every 5 s. Only the top frame's own scroll counts; the browser checks the address it belongs to.
if(process.isMainFrame){let last=0,timer=null;
 const report=()=>{timer=null;last=Date.now();ipcRenderer.send('prism-scrolled',{url:location.href,x:scrollX,y:scrollY});};
 addEventListener('scrollend',event=>{if(event.target!==document||timer)return;timer=setTimeout(report,Math.max(0,1000-(Date.now()-last)));},{passive:true});
 addEventListener('pagehide',()=>{clearTimeout(timer);timer=null;});}

// Permission state (0.63). Electron can only report a permission as granted or denied, never "ask", so a site that has
// not asked yet read Notification.permission as "denied" and Discord, Slack, WhatsApp and calendars never offered to
// turn notifications on. The main frame learns which permissions this site has blocked, and only those stay denied;
// the rest read as "default" / "prompt" until the site asks, exactly as in Chrome and Safari.
if(process.isMainFrame&&/^https?:$/.test(location.protocol)){
 let states=null;try{states=ipcRenderer.sendSync('prism-permission-state');}catch{}
 if(states&&typeof states==='object')require('electron').webFrame.executeJavaScript(`((states)=>{
  const names={notifications:'notifications',geolocation:'geolocation','clipboard-read':'clipboard',midi:'midi'};
  const N=window.Notification,own=N&&Object.getOwnPropertyDescriptor(N,'permission');
  if(own&&own.get){const get=own.get;Object.defineProperty(N,'permission',{configurable:true,enumerable:true,get:{permission(){const v=get.call(this);return v==='denied'&&states.notifications!=='block'?'default':v;}}.permission});
   const ask=N.requestPermission;N.requestPermission={requestPermission(callback){return ask.call(N).then(v=>{if(v==='granted')states.notifications='allow';const shown=v==='denied'&&states.notifications!=='block'?'default':v;if(typeof callback==='function')try{callback(shown);}catch{}return shown;});}}.requestPermission;}
  // Camera and microphone names (0.1 Beta). Prism answers "granted" for both until a site is blocked, or Meet never asks,
  // and Chromium then hands every site the names and ids of the devices. Until this site is really allowed, it gets what
  // Chrome gives: one nameless entry for each kind.
  const M=window.MediaDevices&&MediaDevices.prototype;if(M&&M.enumerateDevices){
   const of={videoinput:'camera',audioinput:'microphone',audiooutput:'microphone'},list=M.enumerateDevices,open=M.getUserMedia;
   const note=stream=>{for(const track of stream.getTracks())states[track.kind==='video'?'camera':'microphone']='allow';return stream;};
   const blank=d=>{const data={deviceId:'',kind:d.kind,label:'',groupId:''},o=Object.create(Object.getPrototypeOf(d));for(const k of Object.keys(data))Object.defineProperty(o,k,{value:data[k],enumerable:true});Object.defineProperty(o,'toJSON',{value:()=>({...data})});if(d.getCapabilities)Object.defineProperty(o,'getCapabilities',{value:()=>({})});return o;};
   M.enumerateDevices={enumerateDevices(){return list.call(this).then(all=>{const seen=new Set();return all.flatMap(d=>{if(states[of[d.kind]]==='allow')return [d];if(seen.has(d.kind))return [];seen.add(d.kind);return [blank(d)];});});}}.enumerateDevices;
   M.getUserMedia={getUserMedia(constraints){return open.call(this,constraints).then(note);}}.getUserMedia;
   const old=Navigator.prototype.webkitGetUserMedia;if(old)Navigator.prototype.webkitGetUserMedia={webkitGetUserMedia(constraints,ok,fail){return old.call(this,constraints,stream=>ok(note(stream)),fail);}}.webkitGetUserMedia;}
  const P=navigator.permissions;if(P&&P.query){const query=P.query;P.query={query(descriptor){return query.call(this,descriptor).then(status=>{const key=names[descriptor&&descriptor.name];
   if(key&&status.state==='denied'&&states[key]!=='block')try{Object.defineProperty(status,'state',{configurable:true,get(){return 'prompt';}});}catch{}return status;});}}.query;}
 })(${JSON.stringify(states)})`).catch(()=>{});
}
// Speech recognition (0.63): Chromium lists webkitSpeechRecognition, but Electron has no speech service behind it, so
// a site's microphone button started listening and then failed with a "network" error. Without it, sites hide the
// button or offer typing instead, as they do in Firefox. Dictation (Fn Fn) still works in any field.
if(process.isMainFrame)require('electron').webFrame.executeJavaScript(`(()=>{for(const name of ['SpeechRecognition','webkitSpeechRecognition','SpeechRecognitionEvent','webkitSpeechRecognitionEvent'])try{delete window[name];}catch{}})()`).catch(()=>{});
// Option + right-click (0.65): Google Docs, Figma, video players and many other sites draw their own right-click menu
// in place of the browser's. Holding ⌥ while right-clicking keeps that click away from the page (this listener runs
// before any of the page's own), so Prism's page menu opens as usual: Copy Link, Save Image, Inspect and the rest.
{const mine=e=>e.isTrusted&&e.altKey&&(e.type==='contextmenu'||e.button===2||(e.button===0&&e.ctrlKey));
 const pass=e=>{if(mine(e))e.stopImmediatePropagation();};
 for(const type of ['contextmenu','pointerdown','pointerup','mousedown','mouseup','auxclick'])window.addEventListener(type,pass,true);}
// Catch (0.71): hold ⌥ (Option) over a picture and it gets a thin ring with the board it would go to; ⌥-click saves it
// there with its credit (moodboard.cjs), and a small chip says so. Holding ⌥ a moment also turns on the vibe lens:
// pictures on the screen that fit that board get a soft spectrum ring (inspo.cjs decides, on this Mac). Nothing is
// drawn or sent until ⌥ is held, and it all goes when ⌥ is let go. Top frames of ordinary tabs only (main refuses
// Private and says so with off:true).
if(process.isMainFrame&&/^https?:$/.test(location.protocol)){let held=false,off=false,board='',host=null,layer=null,hover=null,hoverEl=null,lensTimer=0,lensFits=new Set(),raf=0,cursor=null,lastPoint=null;
 const big=(r)=>r.width>=90&&r.height>=70;
 const inside=(r,x,y)=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
 const bgOf=el=>{const bg=getComputedStyle(el).backgroundImage;if(!bg||bg==='none'||/gradient\(/.test(bg))return '';const m=/url\((['"]?)(.*?)\1\)/.exec(bg);if(!m)return '';try{return new URL(m[2],location.href).href;}catch{return '';}};
 // The picture's address. A lazy picture can still be showing a tiny placeholder: then its real address wins.
 const srcOf=el=>{if(el instanceof HTMLImageElement){const cur=el.currentSrc||el.src||'';if(!/^data:/.test(cur)||cur.length>600)return cur;
   const set=(el.getAttribute('srcset')||el.dataset.srcset||'').split(',').map(x=>x.trim().split(/\s+/)[0]).filter(Boolean).pop();const real=el.dataset.src||el.dataset.original||el.dataset.lazySrc||set;
   if(real)try{return new URL(real,location.href).href;}catch{}return cur;}
  if(el instanceof HTMLVideoElement)return el.poster||(el.readyState>=2?'frame:':'');if(el instanceof HTMLCanvasElement)return 'frame:';return bgOf(el);};
 const seen=el=>{const st=getComputedStyle(el);return st.visibility!=='hidden'&&st.display!=='none'&&+st.opacity>.05;};
 // The picture under the pointer. Image grids often lay a link, a hover overlay or a whole-tile button over the
 // picture, and Cosmos-style tiles turn the picture's own pointer events off, so the browser's hit test never names
 // it. So besides what is under the pointer, the tiles under it are searched for a picture that covers the point;
 // the smallest one wins (the tile's own picture, not a page-wide backdrop).
 function pictureAt(x,y){const stack=document.elementsFromPoint(x,y).filter(el=>!(host&&(el===host||host.contains(el))));const top=stack[0];
  if(!top||top.isContentEditable||/^(INPUT|TEXTAREA|SELECT|IFRAME|EMBED|OBJECT)$/.test(top.tagName))return null;
  const found=new Set(),add=el=>{if(found.has(el))return;const r=el.getBoundingClientRect();if(!big(r)||!inside(r,x,y)||r.width>=innerWidth*.98&&r.height>=innerHeight*.9)return;if(!seen(el)||!srcOf(el))return;found.add(el);};
  for(const el of stack){if(el===document.body||el===document.documentElement)break;if(el instanceof SVGElement)continue;add(el);}
  const hasMedia=()=>[...found].some(el=>/^(IMG|VIDEO|CANVAS)$/.test(el.tagName));
  for(const el of stack.slice(0,10)){if(hasMedia()||el===document.body||el===document.documentElement)break;let n=0;for(const c of el.querySelectorAll('img,video,canvas')){if(++n>150)break;add(c);}}
  const media=[...found].filter(el=>/^(IMG|VIDEO|CANVAS)$/.test(el.tagName)),pool=media.length?media:[...found];
  let best=null,area=Infinity;for(const el of pool){const r=el.getBoundingClientRect(),a=r.width*r.height;if(a<area){best=el;area=a;}}return best;}
 // What gets sent: an address main can fetch, or the picture itself as a data: URL when it only lives in the page
 // (blob: pictures, a video's current frame, a canvas). Frames are kept under 2048 px and as JPEG.
 async function sourceFor(el){let src=srcOf(el);if(/^blob:/.test(src)){try{const b=await (await fetch(src)).blob();if(/^image\//.test(b.type)&&b.size<3*1024*1024)return await new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(String(f.result));f.onerror=()=>ok('');f.readAsDataURL(b);});}catch{}src='frame:';}
  if(src!=='frame:')return src;
  try{const w=el.videoWidth||el.naturalWidth||el.width,h=el.videoHeight||el.naturalHeight||el.height;if(!w||!h)return '';const s=Math.min(1,2048/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);
   c.getContext('2d').drawImage(el,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.9);}catch{return '';}}
 function ensure(){if(host&&host.isConnected)return;host=document.createElement('prism-catch');host.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647;contain:strict;';const shadow=host.attachShadow({mode:'closed'});
  shadow.innerHTML=`<style>
  :host{all:initial}
  .r{position:fixed;box-sizing:border-box;border-radius:10px;pointer-events:none;transition:opacity .16s ease,transform .16s cubic-bezier(.2,.8,.2,1);opacity:0}
  .r.on{opacity:1}
  .hover{box-shadow:0 0 0 2px rgba(255,255,255,.95),0 0 0 3px rgba(0,0,0,.18),0 10px 28px rgba(0,0,0,.18)}
  .fit{padding:2px;background:conic-gradient(from 210deg,#ff6b6b,#ffb86b,#ffe66b,#7bf1a8,#6bc8ff,#9b8cff,#ff6bd6,#ff6b6b);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;filter:saturate(.9)}
  .chip{position:absolute;top:8px;right:8px;max-width:calc(100% - 16px);display:flex;align-items:center;gap:6px;padding:5px 10px 5px 8px;border-radius:999px;background:rgba(20,20,22,.78);color:#fff;font:600 12px/1.2 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;backdrop-filter:blur(14px) saturate(1.6);-webkit-backdrop-filter:blur(14px) saturate(1.6);box-shadow:0 4px 14px rgba(0,0,0,.2)}
  .chip i{width:14px;height:14px;flex:none;border-radius:50%;background:conic-gradient(from 210deg,#ff6b6b,#ffe66b,#7bf1a8,#6bc8ff,#ff6bd6,#ff6b6b)}
  .caught{animation:caught .62s cubic-bezier(.2,.8,.2,1) forwards}
  @keyframes caught{0%{transform:scale(1)}18%{transform:scale(.97)}100%{transform:scale(1);opacity:0}}
  @media (prefers-reduced-motion:reduce){.r{transition:none}.caught{animation:none;opacity:0}}
  </style><div id="l"></div>`;layer=shadow.getElementById('l');(document.documentElement||document.body).append(host);}
 function ringFor(el,cls){const r=el.getBoundingClientRect(),d=document.createElement('div');d.className='r '+cls;Object.assign(d.style,{left:r.left-3+'px',top:r.top-3+'px',width:r.width+6+'px',height:r.height+6+'px'});return d;}
 function place(d,el){const r=el.getBoundingClientRect();Object.assign(d.style,{left:r.left-3+'px',top:r.top-3+'px',width:r.width+6+'px',height:r.height+6+'px'});}
 function chipText(d,text){let c=d.querySelector('.chip');if(!c){c=document.createElement('span');c.className='chip';c.append(document.createElement('i'),document.createElement('b'));d.append(c);}c.lastChild.textContent=text;}
 function showHover(el){if(hoverEl===el)return;hoverEl=el;hover?.remove();hover=null;if(!el)return;ensure();hover=ringFor(el,'hover');if(board)chipText(hover,board);layer.append(hover);requestAnimationFrame(()=>hover?.classList.add('on'));}
 const fitRings=new Map();
 function follow(){raf=0;if(!held)return;if(hover&&hoverEl)place(hover,hoverEl);for(const [el,d] of fitRings)if(el.isConnected)place(d,el);else{d.remove();fitRings.delete(el);}raf=requestAnimationFrame(follow);}
 async function lens(){if(!held||off)return;const imgs=[...document.images].filter(i=>{const r=i.getBoundingClientRect();return big(r)&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth&&srcOf(i);}).slice(0,24);
  let res=null;try{res=await ipcRenderer.invoke('prism-lens',{srcs:imgs.map(srcOf)});}catch{}if(!held)return;if(res?.off){off=true;clear();return;}board=res?.board||board;if(hover&&board)chipText(hover,board);
  lensFits=new Set((res?.fits||[]).map(f=>f.src));ensure();for(const i of imgs){if(!lensFits.has(srcOf(i))||fitRings.has(i))continue;const d=ringFor(i,'fit');layer.append(d);fitRings.set(i,d);requestAnimationFrame(()=>d.classList.add('on'));}}
 function start(){if(held||off)return;held=true;cursor=document.documentElement.style.cursor;lensTimer=setTimeout(lens,320);if(!raf)raf=requestAnimationFrame(follow);if(lastPoint)showHover(pictureAt(lastPoint.x,lastPoint.y));}
 function clear(){held=false;clearTimeout(lensTimer);if(raf)cancelAnimationFrame(raf);raf=0;hoverEl=null;hover=null;fitRings.clear();if(layer)layer.replaceChildren();if(cursor!==null){document.documentElement.style.cursor=cursor;cursor=null;}}
 addEventListener('keydown',e=>{if(!e.isTrusted)return;if(e.key==='Alt'&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey)start();else if(held)clear();},true);
 addEventListener('keyup',e=>{if(e.key==='Alt')clear();},true);
 addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 addEventListener('pointermove',e=>{lastPoint={x:e.clientX,y:e.clientY};if(!held)return;if(!e.altKey){clear();return;}const el=pictureAt(e.clientX,e.clientY);showHover(el);document.documentElement.style.cursor=el?'copy':cursor||'';},{capture:true,passive:true});
 // The catch itself: the page never sees this press or click (so a picture inside a link doesn't download or open, and a
 // tile doesn't open its own viewer). The picture found at the press is kept, in case the page swaps its hover layer.
 let pressed=null;
 const swallow=e=>{if(!e.isTrusted||!e.altKey||e.button!==0||e.metaKey||e.ctrlKey||off)return false;const el=pictureAt(e.clientX,e.clientY)||(e.type!=='pointerdown'&&pressed?.isConnected?pressed:null);if(!el)return false;
  if(e.type==='pointerdown')pressed=el;e.preventDefault();e.stopImmediatePropagation();return el;};
 for(const type of ['pointerdown','mousedown','pointerup','mouseup','auxclick','dragstart'])addEventListener(type,swallow,true);
 addEventListener('click',async e=>{const el=swallow(e);pressed=null;if(!el)return;ensure();const d=ringFor(el,'hover on');layer.append(d);chipText(d,'…');
  const src=await sourceFor(el);let r=null;if(src)try{r=await ipcRenderer.invoke('prism-catch',{src,x:Math.round(e.clientX),y:Math.round(e.clientY)});}catch{}
  if(!r){d.remove();return;}chipText(d,r.board||'✓');d.classList.add('caught');setTimeout(()=>d.remove(),900);},true);}
// Gmail preview (0.69): the Gmail tab reports what its inbox list shows, so hovering the Gmail favorite answers at once,
// also while this tab is hidden or asleep (a hidden tab used to leave the preview empty on the Mac). It reads only the
// page's own list, at most about once a second after it changes, and never polls the network. Reading a message in the
// preview fetches Gmail's plain print view of that one conversation, keeps its text only (no images or tracking
// pixels load). If Gmail counts the fetch as a read the preview says so; only with "Keep previewed messages unread" on
// (off by default, it clicks Gmail's own button in the list) does Prism mark it unread again.
if(process.isMainFrame&&location.protocol==='https:'&&location.hostname==='mail.google.com'){
 const shown=el=>!!el&&el.getClientRects().length>0;
 const clip=(v,n)=>String(v||'').replace(/\s+/g,' ').trim().slice(0,n);
 const listView=()=>/^(?:#inbox(?:$|[?]|\/p\d+$)|#category\/\w+$|$)/.test(location.hash);
 const rows=()=>[...document.querySelectorAll('[role="main"] tr.zA')].filter(shown);
 const threadOf=row=>{const legacy=row.querySelector('[data-legacy-thread-id]')?.getAttribute('data-legacy-thread-id')||'';const t=(row.querySelector('[data-thread-id]')?.getAttribute('data-thread-id')||'').match(/(\d{6,25})/);return {legacy,thread:t?t[1]:''};};
 const findRow=(thread,legacy)=>[...document.querySelectorAll('[role="main"] tr.zA')].find(r=>{const id=threadOf(r);return (thread&&id.thread===thread)||(legacy&&id.legacy===legacy);});
 const rowData=row=>{const id=threadOf(row),people=row.querySelector('.yW'),first=people?.querySelector('[email]'),time=row.querySelector('td.xW span[title],td.xW span');
  return {...id,sender:clip(people?.textContent||first?.getAttribute('name'),120),email:clip(first?.getAttribute('email'),200),subject:clip(row.querySelector('.bog')?.textContent,200),snippet:clip(row.querySelector('.y2')?.textContent,240),time:clip(time?.textContent,40),date:clip(time?.getAttribute('title'),80),unread:row.classList.contains('zE'),attachment:!!row.querySelector('.brd,.aKS,[data-tooltip*="ttach"],[aria-label*="ttach"],img.yE'),starred:!!row.querySelector('.T-KT.byM,[aria-label="Starred"]')};};
 let last='',timer=null,loadedAt=Date.now();
 const report=force=>{timer=null;if(!listView())return;const list=rows();if(!list.length&&!(document.querySelector('[role="main"]')&&Date.now()-loadedAt>6000))return;
  const title=document.title||'',count=title.match(/\((\d[\d.,\s]*)\)/),account=(title.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)||[''])[0];
  const data={messages:list.slice(0,8).map(rowData),unread:count?Number(count[1].replace(/\D/g,'')):0,account,label:clip(document.querySelector('[role="navigation"] .TO.nZ .nU, [role="navigation"] .aim.ain .nU')?.textContent,60)||'Inbox'};
  const key=JSON.stringify(data);if(!force&&key===last)return;last=key;ipcRenderer.send('prism-gmail-inbox',data);};
 const soon=()=>{if(!timer)timer=setTimeout(report,900);};
 const start=()=>{new MutationObserver(soon).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class']});addEventListener('hashchange',soon);soon();};
 if(document.body)start();else addEventListener('DOMContentLoaded',start,{once:true});
 ipcRenderer.on('prism-gmail-refresh',()=>{clearTimeout(timer);report(true);});
 // Print view → plain text with paragraph breaks; quoted earlier replies are left out.
 const BLOCK=/^(P|DIV|TR|LI|UL|OL|H[1-6]|BLOCKQUOTE|TABLE|PRE|HR|SECTION|ARTICLE|HEADER|FOOTER)$/;
 const toText=node=>{let out='';const walk=n=>{if(n.nodeType===3){out+=n.nodeValue.replace(/\s+/g,' ');return;}if(n.nodeType!==1)return;const tag=n.tagName;if(/^(STYLE|SCRIPT|HEAD|TITLE|IMG|svg)$/i.test(tag)||n.classList.contains('gmail_quote')||n.classList.contains('gmail_signature_prefix'))return;if(tag==='BR'){out+='\n';return;}const block=BLOCK.test(tag),para=/^(P|BLOCKQUOTE|H[1-6]|UL|OL|TABLE|PRE)$/.test(tag);if(block)out+=para?'\n\n':'\n';if(tag==='TD')out+=' ';for(const c of n.childNodes)walk(c);if(block)out+=para?'\n\n':'\n';};walk(node);return out.replace(/[ \t]+\n/g,'\n').replace(/\n[ \t]+/g,'\n').replace(/\n{3,}/g,'\n\n').trim();};
 const click=el=>{for(const type of ['mousedown','mouseup','click'])el.dispatchEvent(new MouseEvent(type,{bubbles:true,cancelable:true,view:window}));};
 const UNREAD=/unread|okunmad|non lu|ungelesen|no le[ií]d|n[aã]o lid|non lett|ongelezen|nieprzeczytan|непрочитан/i;
 async function keepUnread(thread,legacy){for(const wait of [1200,2800]){await new Promise(r=>setTimeout(r,wait));const row=findRow(thread,legacy);if(!row)return {stillUnread:false,markedRead:false};if(row.classList.contains('zE'))continue;
   const box=row.querySelector('[role="checkbox"]');
   // Gmail's button acts on every ticked message, so with any ticked by hand this leaves the list alone.
   if(!box||document.querySelector('[role="main"] tr.zA [role="checkbox"][aria-checked="true"]'))return {markedRead:true};click(box);await new Promise(r=>setTimeout(r,250));
   const button=[...document.querySelectorAll('[role="button"][data-tooltip],[role="button"][aria-label]')].find(b=>shown(b)&&UNREAD.test((b.getAttribute('data-tooltip')||'')+' '+(b.getAttribute('aria-label')||'')));
   if(button)click(button);await new Promise(r=>setTimeout(r,400));if(box.getAttribute('aria-checked')==='true')click(box);soon();for(let i=0;i<10;i++){if(findRow(thread,legacy)?.classList.contains('zE'))return {stillUnread:true};await new Promise(r=>setTimeout(r,200));}return {markedRead:true};}
  return {stillUnread:true};}
 async function readState(thread,legacy){for(const wait of [1200,2800]){await new Promise(r=>setTimeout(r,wait));const row=findRow(thread,legacy);if(!row)return {stillUnread:false,markedRead:false};if(!row.classList.contains('zE'))return {markedRead:true};}return {stillUnread:true};}
 ipcRenderer.on('prism-gmail-read',async(_event,value)=>{const thread=String(value?.thread||''),legacy=String(value?.legacy||'');const answer=extra=>ipcRenderer.send('prism-gmail-message',{thread,legacy,...extra});
  try{const row=findRow(thread,legacy),wasUnread=!!row?.classList.contains('zE');
   const ik=await require('electron').webFrame.executeJavaScript('(()=>{try{return String(window.GLOBALS&&GLOBALS[9]||"")}catch{return ""}})()').catch(()=>'');
   const base=(location.pathname.match(/^\/mail\/u\/\d+/)||['/mail/u/0'])[0],q=new URLSearchParams({ik,view:'pt',search:'all'});if(thread)q.set('permthid','thread-f:'+thread);if(legacy)q.set('th',legacy);
   const response=await fetch(base+'/?'+q,{credentials:'same-origin',redirect:'follow'});if(!response.ok)throw new Error('status '+response.status);
   const doc=new DOMParser().parseFromString(await response.text(),'text/html'),tables=[...doc.querySelectorAll('table.message')];if(!tables.length)throw new Error('no message');
   const messages=tables.map(t=>{const head=t.querySelector('tr');const who=head?.querySelector('b')?.textContent||'',line=head?.querySelector('td')?.textContent||'',email=(line.match(/<([^>]+@[^>]+)>/)||['',''])[1],date=head?.querySelector('td[align="right"]')?.textContent||'';const body=t.querySelector('div[style*="overflow"]')||t.querySelector('table table')||t;return {from:clip(who,160),email:clip(email,200),date:clip(date,80),text:toText(body).slice(0,20000)};});
   const subject=clip(doc.querySelector('.maincontent font b, .maincontent b')?.textContent||doc.title,300);
   answer({subject,messages,count:messages.length});if(wasUnread)answer({subject,messages,count:messages.length,...await(value?.keepUnread===true?keepUnread:readState)(thread,legacy)});}
  catch{answer({error:'This message could not be loaded here. Open it in Gmail instead.'});}});
}
// Glance (0.71, site-glance.cjs): Google Calendar, Notion, Figma and GitHub tell Prism what their page lists, so
// pointing at their favorite shows it at once. Only what the page already shows is read, at most about once a second
// after it changes; nothing is fetched. Selectors lean on stable things (links' addresses, data attributes, aria
// labels) because these sites rename their CSS classes often.
{const host=location.hostname,kind=location.protocol!=='https:'||!process.isMainFrame?null:host==='calendar.google.com'?'calendar':host==='notion.so'||host==='www.notion.so'?'notion':host==='figma.com'||host==='www.figma.com'?'figma':host==='github.com'?'github':null;
 if(kind){const clip=(v,n)=>String(v||'').replace(/\s+/g,' ').trim().slice(0,n),shown=el=>!!el&&el.getClientRects().length>0;
  const links=(pattern,root=document)=>[...root.querySelectorAll('a[href]')].filter(a=>shown(a)&&pattern.test(new URL(a.href,location.href).pathname));
  const read={
   // Event chips carry data-eventid and a screen-reader line such as "10:00am to 11:00am, Standup, Batu, Accepted, …".
   calendar:()=>({items:[...document.querySelectorAll('[data-eventid]')].filter(shown).map(el=>{const line=clip(el.querySelector('.XuJrye')?.textContent||el.getAttribute('aria-label')||el.textContent,300),parts=line.split(/,\s*/);
     const timed=/\d/.test(parts[0]||'')&&parts.length>1;return {title:timed?parts[1]:parts[0],time:timed?parts[0]:'',detail:parts.slice(timed?2:1).filter(p=>/\d{4}|\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(p)).slice(0,1).join('')};})}),
   // Pages in the sidebar end in a 32-digit id.
   notion:()=>({items:links(/[0-9a-f]{32}$/i,document.querySelector('.notion-sidebar,nav,[role="navigation"]')||document).map(a=>({title:clip(a.textContent,200),url:a.href}))}),
   figma:()=>({items:links(/^\/(?:file|design|board|slides|proto|make|site|deck)\/[A-Za-z0-9]{10,}/).map(a=>({title:clip(a.getAttribute('aria-label')||a.querySelector('[class*="name" i],[class*="title" i]')?.textContent||a.textContent,200),detail:clip(a.querySelector('[class*="edited" i],time')?.textContent,80),url:a.href}))}),
   // Issue and pull request links (dashboard, Notifications, a repository's lists), and the unread dot.
   github:()=>{const items=links(/^\/[^/]+\/[^/]+\/(?:pull|issues)\/\d+$/).map(a=>{const m=new URL(a.href).pathname.match(/^\/([^/]+\/[^/]+)\/(pull|issues)\/(\d+)$/),row=a.closest('li,[role="listitem"],.notifications-list-item,div');
     const icon=row?.querySelector('svg[class*="octicon-git-merge"],svg[class*="octicon-git-pull-request-closed"],svg[class*="octicon-git-pull-request-draft"],svg[class*="octicon-issue-closed"]')?.getAttribute('class')||'';
     return {title:clip(a.textContent,200),detail:m?m[1]+' #'+m[3]:'',url:a.href,state:/merge/.test(icon)?'merged':/draft/.test(icon)?'draft':/closed/.test(icon)?'closed':row?.classList?.contains('notification-unread')?'unread':'open'};}).filter(x=>x.title&&!/^#?\d+$/.test(x.title));
     const badge=document.querySelector('[data-target="notification-indicator.badge"],.notification-indicator .mail-status');return {items,count:badge&&!badge.hidden?(Number(badge.textContent.replace(/\D/g,''))||0):null,account:clip(document.querySelector('meta[name="user-login"]')?.content,60)};}};
  let last='',timer=null;
  const report=force=>{timer=null;let data;try{data=read[kind]();}catch{return;}data.items=(data.items||[]).filter(x=>x.title).slice(0,12);const key=JSON.stringify(data);if(!force&&key===last)return;last=key;ipcRenderer.send('prism-glance',{kind,...data});};
  const soon=()=>{if(!timer)timer=setTimeout(report,1200);};
  const start=()=>{new MutationObserver(soon).observe(document.body,{subtree:true,childList:true});addEventListener('popstate',soon);soon();};
  if(document.body)start();else addEventListener('DOMContentLoaded',start,{once:true});
  ipcRenderer.on('prism-glance-refresh',()=>{clearTimeout(timer);report(true);});}}
} // !appleSignInFrame
