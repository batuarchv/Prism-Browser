'use strict';
// What agent-access.cjs does inside a page. Scripts run in their own isolated world, so the page's scripts can't see or
// change them, and the numbers (refs) they hand out live there too: nothing is written into the page's DOM.
// Secrets stay in the page: password, card number, security code and one-time code fields report "(hidden)". A
// password field stays one after the site's "show password" button has turned it into plain text: every script here
// notes the password fields it sees (S.pw, and their names), and a picture covers such a field with dots (picture()).
const WORLD=1977,TIMEOUT=10000;
const delay=ms=>new Promise(r=>setTimeout(r,ms));

const PRELUDE=`const S=(window.__prismAgent||={n:0,refs:new Map(),ids:new WeakMap()});S.pw||=new WeakSet();S.names||=new Set();
for(const el of document.querySelectorAll('input[type=password]')){S.pw.add(el);for(const k of [el.name,el.id])if(k)S.names.add(k);}
const hints=el=>[(el.autocomplete||el.getAttribute?.('autocomplete')||'').toLowerCase(),((el.name||'')+' '+(el.id||'')).toLowerCase()];
const passwordish=el=>{const [a,n]=hints(el);return S.pw.has(el)||!!(el.name&&S.names.has(el.name))||!!(el.id&&S.names.has(el.id))||/(^|\\s)(current-password|new-password)(\\s|$)/.test(a)||/passw|pwd|passphrase|passcode|parola|sifre|şifre|(^|[^a-z])pass([^a-z]|$)/.test(n);};
const secret=el=>{const t=(el.type||'').toLowerCase(),[a,n]=hints(el);
 return t==='password'||passwordish(el)||/(^|\\s)(one-time-code|cc-number|cc-csc|cc-exp|cc-exp-month|cc-exp-year)(\\s|$)/.test(a)||/(cvv|cvc|csc|card.?number|cardnum|ccnum|otp)/.test(n);};
const element=ref=>{const el=S.refs.get(ref)?.deref();if(!el||!el.isConnected)throw new Error('Element '+ref+' is gone. Call read_page again.');return el;};`;

const READ=max=>`(()=>{${PRELUDE}
 const shown=el=>{const r=el.getBoundingClientRect();if(r.width<1||r.height<1)return false;const c=getComputedStyle(el);return c.visibility!=='hidden'&&c.display!=='none'&&Number(c.opacity)>0;};
 const sel='a[href],button,input:not([type=hidden]),textarea,select,summary,[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=tab],[role=menuitem],[role=option],[role=combobox],[role=textbox],[role=searchbox],[contenteditable=""],[contenteditable=true]';
 const label=el=>{const l=el.getAttribute('aria-label')||el.labels?.[0]?.innerText||el.getAttribute('placeholder')||el.getAttribute('title')||el.getAttribute('alt')||(el.tagName==='INPUT'?'':el.innerText)||'';return l.replace(/\\s+/g,' ').trim().slice(0,120);};
 const out=[];for(const el of document.querySelectorAll(sel)){if(out.length>=300)break;if(!shown(el))continue;
  let ref=S.ids.get(el);if(!ref){ref=++S.n;S.ids.set(el,ref);S.refs.set(ref,new WeakRef(el));}
  const tag=el.tagName.toLowerCase(),role=el.getAttribute('role')||(tag==='a'?'link':tag==='input'?(el.type||'text'):tag),row={ref,role,name:label(el)};
  if(tag==='input'||tag==='textarea'||tag==='select'){if(secret(el))row.value=el.value?'(hidden)':'';else if(el.type==='checkbox'||el.type==='radio')row.checked=el.checked;else row.value=String(el.value||'').slice(0,200);}
  else if(el.isContentEditable)row.value=secret(el)?'(hidden)':String(el.innerText||'').slice(0,200);
  if(tag==='select')row.options=[...el.options].slice(0,50).map(o=>o.text.trim().slice(0,60));
  if(tag==='a')row.href=String(el.href).slice(0,300);if(el.disabled)row.disabled=true;out.push(row);}
 for(const [k,w] of S.refs)if(!w.deref()?.isConnected)S.refs.delete(k);
 const text=(document.body?.innerText||'').replace(/\\n{3,}/g,'\\n\\n');
 return {title:document.title,url:location.href,text:text.slice(0,${max}),truncated:text.length>${max},elements:out,scroll:{y:Math.round(scrollY),height:document.documentElement.scrollHeight,viewport:innerHeight}};})()`;

const AT=ref=>`(()=>{${PRELUDE}const el=element(${ref});el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});const r=el.getBoundingClientRect();
 const x=r.left+r.width/2,y=r.top+r.height/2,top=document.elementFromPoint(x,y);
 return {x,y,inside:x>=0&&y>=0&&x<=innerWidth&&y<=innerHeight,covered:!!top&&top!==el&&!el.contains(top)&&!top.contains(el),tag:el.tagName.toLowerCase(),editable:el.matches('input,textarea,select,[contenteditable=""],[contenteditable=true]')};})()`;
// Listens for the real click on the element, so a click that landed elsewhere (an animation, an overlay) is noticed.
const ARM=ref=>`(()=>{${PRELUDE}const el=element(${ref});S.hit=0;el.addEventListener('click',e=>{if(e.isTrusted)S.hit=${ref};},{once:true,capture:true});return true;})()`;
const HIT=ref=>`(window.__prismAgent?.hit===${ref})`;
const JS_CLICK=ref=>`(()=>{${PRELUDE}const el=element(${ref});el.focus?.();el.click();return true;})()`;
const FOCUS=(ref,clear)=>`(()=>{${PRELUDE}const el=element(${ref});if(!el.matches('input,textarea,[contenteditable=""],[contenteditable=true]'))throw new Error('Element ${ref} is not a text field.');if(el.disabled||el.readOnly)throw new Error('That field can’t be changed.');
 el.focus();${clear?`if(el.select)el.select();else{const s=getSelection();s.removeAllRanges();const r=document.createRange();r.selectNodeContents(el);s.addRange(r);}`:`if(el.setSelectionRange&&typeof el.value==='string'){try{el.setSelectionRange(el.value.length,el.value.length);}catch{}}`}
 return {before:el.isContentEditable?el.innerText:el.value,focused:document.activeElement===el};})()`;
const VALUE=ref=>`(()=>{${PRELUDE}const el=element(${ref});return el.isContentEditable?el.innerText:el.value;})()`;
// Fallback when the page didn't take typed text (a background tab): set the value the way React and others notice.
const SET=(ref,text,clear)=>`(()=>{${PRELUDE}const el=element(${ref}),t=${JSON.stringify(text)};
 if(el.isContentEditable){el.focus();document.execCommand('insertText',false,t);return true;}
 const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,set=Object.getOwnPropertyDescriptor(proto,'value').set;
 set.call(el,${clear?'t':'el.value+t'});el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:t}));el.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`;
const SUBMIT=ref=>`(()=>{${PRELUDE}const el=element(${ref});const o={key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true};const go=el.dispatchEvent(new KeyboardEvent('keydown',o));el.dispatchEvent(new KeyboardEvent('keyup',o));if(go&&el.form){el.form.requestSubmit?el.form.requestSubmit():el.form.submit();}return true;})()`;
const CHOOSE=(ref,option)=>`(()=>{${PRELUDE}const el=element(${ref});if(el.tagName!=='SELECT')throw new Error('Element ${ref} is not a select menu.');const want=${JSON.stringify(option)}.trim().toLowerCase();
 const o=[...el.options].find(o=>o.text.trim().toLowerCase()===want||o.value.toLowerCase()===want)||[...el.options].find(o=>o.text.trim().toLowerCase().includes(want));
 if(!o)throw new Error('No option matches “'+${JSON.stringify(option)}.slice(0,60)+'”.');el.value=o.value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return {chosen:o.text.trim()};})()`;
const SCROLL=to=>`(()=>{const h=innerHeight*0.85;${to==='top'?'scrollTo(0,0)':to==='bottom'?'scrollTo(0,document.documentElement.scrollHeight)':`scrollBy(0,${to==='up'?'-h':'h'})`};return {y:Math.round(scrollY),height:document.documentElement.scrollHeight,viewport:innerHeight};})()`;
// For a picture: a password that is showing as plain text gets dots (the way a password field draws), and gets its
// own look back afterwards. Answers how many fields were covered.
const COVER=`(()=>{${PRELUDE}S.covered=[];for(const el of document.querySelectorAll('input:not([type=password]):not([type=hidden]),textarea')){if(!el.value||!passwordish(el))continue;
  S.covered.push([el,el.style.getPropertyValue('-webkit-text-security'),el.style.getPropertyPriority('-webkit-text-security')]);el.style.setProperty('-webkit-text-security','disc','important');}
 return S.covered.length;})()`;
const UNCOVER=`(()=>{const S=window.__prismAgent;for(const [el,value,priority] of S?.covered||[]){if(value)el.style.setProperty('-webkit-text-security',value,priority);else el.style.removeProperty('-webkit-text-security');}if(S)S.covered=[];return true;})()`;
const HAS=text=>`(document.body?.innerText||'').toLowerCase().includes(${JSON.stringify(text.toLowerCase())})`;

// Electron 45 can stall a script in a hidden view on macOS (main.cjs, load-ready.cjs); never hang the agent on it.
async function run(wc,code){let timer;
 try{const wrapped=`(()=>{try{return {ok:(${code})};}catch(e){return {failed:String(e&&e.message||e)};}})()`;
 const out=await Promise.race([wc.executeJavaScriptInIsolatedWorld(WORLD,[{code:wrapped}],true),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('The page didn’t answer. Call select_tab to bring it forward, then try again.')),TIMEOUT);})]);
 if(out&&typeof out==='object'&&'failed' in out)throw Error(out.failed);return out?.ok;}
 catch(error){throw Error(String(error?.message||error).replace(/^Error:\s*/,'').replace(/^Uncaught Error:\s*/,'').slice(0,300));}finally{clearTimeout(timer);}}

// Waits until the page stops loading (or 15 s), then a beat for scripts that draw after load.
async function settle(wc,ms=15000){if(!wc||wc.isDestroyed())return;
 if(wc.isLoading()||wc.getURL()===''){await new Promise(resolve=>{const end=()=>{clearTimeout(t);wc.removeListener('did-stop-loading',end);resolve();};const t=setTimeout(end,ms);wc.once('did-stop-loading',end);if(!wc.isLoading()&&wc.getURL())end();});}
 await delay(250);}

const read=(wc,{maxText}={})=>run(wc,READ(Math.max(500,Math.min(Number(maxText)||20000,100000))));
// What the tab shows, as an image. A page that can't be asked about its passwords gives no picture.
async function picture(wc){let covered=0;try{covered=await run(wc,COVER);if(covered)await delay(120);return await wc.capturePage();}finally{if(covered)await run(wc,UNCOVER).catch(()=>{});}}

async function mouseClick(wc,x,y){const z=wc.getZoomFactor?.()||1,px=Math.round(x*z),py=Math.round(y*z);wc.focus?.();
 wc.sendInputEvent({type:'mouseMove',x:px,y:py});wc.sendInputEvent({type:'mouseDown',x:px,y:py,button:'left',clickCount:1});wc.sendInputEvent({type:'mouseUp',x:px,y:py,button:'left',clickCount:1});}

async function click(wc,ref,{visible}={}){if(!Number.isInteger(ref))throw Error('Give the ref number from read_page.');
 const at=await run(wc,AT(ref));
 // A real click where the person can see it (sites check for trusted events); otherwise a script click.
 // A page that starts loading took the click, even before the check below can ask it.
 const before=wc.getURL(),left=()=>wc.isLoading()||wc.getURL()!==before;let real=false;
 if(visible&&at.inside&&!at.covered)for(let attempt=0;attempt<2&&!real;attempt++){
  await run(wc,ARM(ref));await mouseClick(wc,at.x,at.y);
  for(let i=0;i<6&&!real;i++){await delay(50);real=left()||await run(wc,HIT(ref)).catch(()=>false);}
  if(!real)await delay(250);}
 if(!real)await run(wc,JS_CLICK(ref));
 await delay(150);if(wc.isLoading())await settle(wc);return {clicked:ref,real,url:wc.getURL(),title:wc.getTitle()};}

async function type(wc,ref,text,{clear,submit,visible}={}){if(!Number.isInteger(ref))throw Error('Give the ref number from read_page.');if(text.length>20000)throw Error('That text is too long.');
 const f=await run(wc,FOCUS(ref,clear));let typed=false;
 if(visible&&f.focused&&text){wc.focus?.();wc.insertText(text);await delay(60);const now=await run(wc,VALUE(ref));typed=clear?now===text||now.includes(text):now!==f.before;}
 if(!typed&&(text||clear))await run(wc,SET(ref,text,clear));
 if(submit){await run(wc,SUBMIT(ref));await delay(200);if(wc.isLoading())await settle(wc);}
 return {typed:ref,submitted:!!submit};}

const choose=(wc,ref,option)=>run(wc,CHOOSE(ref,option));
const KEYS={enter:'Enter',return:'Enter',tab:'Tab',escape:'Escape',esc:'Escape',backspace:'Backspace',delete:'Delete',arrowup:'Up',arrowdown:'Down',arrowleft:'Left',arrowright:'Right',up:'Up',down:'Down',left:'Left',right:'Right',pageup:'PageUp',pagedown:'PageDown',home:'Home',end:'End',space:'Space'};
async function press(wc,key){const k=KEYS[key.toLowerCase()]||(key.length===1?key:null);if(!k)throw Error('Prism doesn’t know the key “'+key.slice(0,20)+'”.');
 wc.sendInputEvent({type:'keyDown',keyCode:k});if(k.length===1||k==='Enter'||k==='Space')wc.sendInputEvent({type:'char',keyCode:k==='Enter'?'\r':k==='Space'?' ':k});wc.sendInputEvent({type:'keyUp',keyCode:k});
 await delay(150);if(wc.isLoading())await settle(wc);return {pressed:k};}
const scroll=(wc,to)=>run(wc,SCROLL(['up','down','top','bottom'].includes(to)?to:'down'));
async function waitFor(wc,text,seconds){if(!text.trim())throw Error('Say what text to wait for.');const end=Date.now()+Math.min(Math.max(seconds,1),15)*1000;
 for(;;){if(await run(wc,HAS(text.trim())))return {found:true};if(Date.now()>end)return {found:false};await delay(300);}}
module.exports={WORLD,settle,read,picture,click,type,choose,press,scroll,waitFor,_scripts:{READ,AT,FOCUS,SET,CHOOSE,COVER,UNCOVER}};
