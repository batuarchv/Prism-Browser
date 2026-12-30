// Translate this page (0.70): one click shows a page in your language with Apple's on-device translation (the
// Translation framework, through prism-ai). Nothing leaves this Mac, so it also works in Private.
//
// When a page finishes loading in the tab on screen, Prism reads a little of its text and asks which language it is.
// If it isn't yours, the translate button appears in the address field. Clicking it translates the page in place:
// text on screen first, then the rest, then anything the page adds later (checked every 1.5 s while it stays
// translated). Clicking again puts the original text back. "Always translate <language>" and "Never translate this
// site" are remembered in settings (translateAlways, translateNever).
//
// The page side runs in its own isolated world, so the page's scripts never see it. It only changes text nodes' text,
// never the page's markup, and skips code, form fields, editable areas and anything marked translate="no".
const WORLD=1997;
const NAMES={en:'English',tr:'Türkçe',es:'Español',pt:'Português',fr:'Français',uk:'Українська',de:'Deutsch',it:'Italiano',nl:'Nederlands',pl:'Polski',ru:'Русский',ar:'العربية',ja:'日本語',ko:'한국어','zh-Hans':'中文（简体）','zh-Hant':'中文（繁體）',hi:'हिन्दी',id:'Bahasa Indonesia',th:'ไทย',vi:'Tiếng Việt'};
const base=code=>{const parts=String(code||'').split(/[-_]/);if(parts[0]==='zh')return parts.some(p=>/^(hant|tw|hk)$/i.test(p))?'zh-Hant':'zh-Hans';return (parts[0]||'').toLowerCase();};
const nameOf=code=>NAMES[base(code)]||NAMES[code]||String(code||'');
// Runs in the page (isolated world). Sets up window.__prismT once per document.
function pageSide(){
 if(window.__prismT)return true;
 const SKIP='script,style,noscript,template,code,pre,kbd,samp,var,textarea,input,select,option,svg,math,canvas,iframe,[translate="no"],.notranslate,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"]';
 const originals=new Map(),ours=new WeakMap(),seen=new WeakSet(),nodes=[];let queue=[],dirty=false,title=null;
 const letters=/\p{L}/u;
 const eligible=n=>{const v=n.nodeValue;if(!v||v.trim().length<2||!letters.test(v))return false;const el=n.parentElement;return !!el&&!el.closest(SKIP);};
 const near=n=>{const el=n.parentElement;if(!el)return false;const r=el.getBoundingClientRect();return r.width>0&&r.bottom>=-300&&r.top<=innerHeight+600;};
 function scan(){const walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT),found=[];let n;
  while((n=walker.nextNode())&&found.length<30000){if(!seen.has(n)&&eligible(n)){seen.add(n);found.push(n);}}
  const front=[],back=[];for(const f of found)(near(f)?front:back).push(f);queue=queue.concat(front,back);dirty=false;return queue.length;}
 function next(max,maxChars){const batch=[];let chars=0;
  if(title===null&&document.title&&letters.test(document.title)){title=document.title;batch.push({id:-1,text:title.slice(0,300)});chars+=title.length;}
  while(queue.length&&batch.length<max){const n=queue[0],text=n.nodeValue.trim();if(batch.length&&chars+text.length>maxChars)break;queue.shift();if(!n.isConnected)continue;
   batch.push({id:nodes.push(n)-1,text:text.slice(0,4000)});chars+=text.length;}
  return batch;}
 function apply(pairs){for(const [id,text] of pairs){if(typeof text!=='string')continue;
  if(id===-1){if(title!==null){ours.set(document,text);document.title=text;}continue;}
  const n=nodes[id];if(!n||!n.isConnected)continue;const v=n.nodeValue;if(!originals.has(n))originals.set(n,v);
  const value=v.match(/^\s*/)[0]+text+v.match(/\s*$/)[0];ours.set(n,value);n.nodeValue=value;}}
 // New text the page adds, or text it changes after it was translated, is picked up by the next scan.
 const observer=new MutationObserver(records=>{for(const r of records){
  if(r.type==='characterData'){const n=r.target;if(ours.get(n)!==n.nodeValue){originals.delete(n);seen.delete(n);dirty=true;}}
  else if(r.addedNodes.length)dirty=true;}});
 observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true});
 function restore(){observer.disconnect();for(const [n,v] of originals)if(n.isConnected&&ours.get(n)===n.nodeValue)n.nodeValue=v;originals.clear();if(title!==null&&ours.get(document)===document.title)document.title=title;delete window.__prismT;return true;}
 window.__prismT={scan,next,apply,restore,dirty:()=>dirty||queue.length>0};
 return true;
}
// Runs in the page: the declared language and some visible text to tell the language by.
function sample(){const root=document.querySelector('article,main,[role=main]')||document.body;let text='';
 try{text=(root?.innerText||'').replace(/\s+/g,' ').trim().slice(0,2500);}catch{}
 if(text.length<200)text=((document.title||'')+' '+(document.querySelector('meta[name=description]')?.content||'')+' '+text).trim();
 return {lang:document.documentElement.lang||'',text};}

function createPageTranslator({ai,settings,saveSettings,emit,activeTab,openSettings=()=>{},timers={setInterval,clearInterval}}){
 const polls=new Map();
 // “Never on this site” chosen in Private lasts until Prism quits; the site is not written anywhere.
 const privateNever=new Set(),isNever=(t,host)=>(settings.translateNever||[]).includes(host)||t.space==='private'&&privateNever.has(host);
 const target=()=>base(settings.translateTo&&settings.translateTo!=='auto'?settings.translateTo:settings.language||'en');
 const hostOf=t=>{try{const u=new URL(t.view?.webContents.getURL()||t.url);return /^https?:$/.test(u.protocol)?u.hostname.replace(/^www\./,''):'';}catch{return '';}};
 const alive=(t,wc,version)=>!!t.view&&t.view.webContents===wc&&!wc.isDestroyed()&&t.navigationVersion===version;
 const run=(wc,code)=>wc.executeJavaScriptInIsolatedWorld(WORLD,[{code}]);
 function stopPoll(t){const id=polls.get(t);if(id){timers.clearInterval(id);polls.delete(t);}}
 function reset(t){stopPoll(t);if(t.translation){t.translation=null;emit();}t.translationCheck=false;}
 // A page finished loading. Hidden tabs are checked when they come on screen (selected), since a hidden page can be
 // slow to answer scripts.
 function loaded(t){if(t!==activeTab())t.translationCheck=true;else check(t);}
 function selected(t){if(t?.translationCheck){t.translationCheck=false;check(t);}}
 async function check(t){const wc=t.view?.webContents;if(!wc||wc.isDestroyed()||settings.translateOffer===false)return;const host=hostOf(t);if(!host)return;
  const version=t.navigationVersion;let info;
  try{info=await run(wc,`(${sample.toString()})()`);}catch{return;}
  if(!alive(t,wc,version)||!info||String(info.text||'').length<20)return;
  let found;try{found=await ai.detectLanguage({text:info.text,lang:info.lang,target:target()});}catch{return;}
  if(!alive(t,wc,version)||!found?.source||['same','unknown','unsupported'].includes(found.status))return;
  t.translation={state:'offer',source:base(found.source),target:target(),status:found.status,sourceName:nameOf(found.source),targetName:nameOf(target()),never:isNever(t,host)};emit();
  if(found.status==='installed'&&!t.translation.never)ai.prepareTranslate?.({source:t.translation.source,target:t.translation.target,text:info.text});
  if(!t.translation.never&&found.status==='installed'&&(settings.translateAlways||[]).includes(base(found.source)))start(t,{auto:true}).catch(()=>{});}
 // Translates a batch at a time until nothing is left: first what's on screen.
 async function pump(t,wc,version){
  // The first batch is small (0.70.2), so the words on screen change about a second sooner; the rest go 90 at a time.
  for(let rounds=0;rounds<500;rounds++){if(!alive(t,wc,version)||t.translation?.state==='offer')throw Object.assign(Error('stopped'),{code:'stopped'});
   const batch=await run(wc,rounds?'window.__prismT?window.__prismT.next(90,5000):null':'window.__prismT?window.__prismT.next(24,1600):null');if(!Array.isArray(batch)||!batch.length)return;
   const result=await ai.translate({texts:batch.map(b=>b.text),source:t.translation.source,target:t.translation.target});
   if(!alive(t,wc,version)||t.translation?.state==='offer')throw Object.assign(Error('stopped'),{code:'stopped'});
   await run(wc,`window.__prismT&&window.__prismT.apply(${JSON.stringify(batch.map((b,i)=>[b.id,result.texts[i]]))})`);}}
 async function start(t,{auto=false}={}){const wc=t?.view?.webContents;if(!wc||wc.isDestroyed())return {error:'Open a page first.'};
  const version=t.navigationVersion;if(!t.translation)t.translation={source:'',target:target(),targetName:nameOf(target())};
  if(t.translation.status==='supported')return {error:'Download the languages in System Settings to translate on this Mac.',code:'download'};
  t.translation={...t.translation,state:'working',target:target(),targetName:nameOf(target()),error:''};emit();
  try{await run(wc,`(${pageSide.toString()})()`);await run(wc,'window.__prismT.scan()');await pump(t,wc,version);
   if(!alive(t,wc,version))return {};t.translation={...t.translation,state:'on',auto};emit();poll(t,wc,version);return {};}
  catch(error){if(error.code==='stopped')return {};if(alive(t,wc,version)){await run(wc,'window.__prismT&&window.__prismT.restore()').catch(()=>{});
    t.translation={...t.translation,state:'offer',error:error.message,...(error.code==='download'?{status:'supported'}:{})};emit();}
   return {error:error.message,code:error.code};}}
 function poll(t,wc,version){stopPoll(t);let busy=false;
  polls.set(t,timers.setInterval(async()=>{if(busy)return;if(!alive(t,wc,version)||t.translation?.state!=='on')return stopPoll(t);if(t!==activeTab())return;busy=true;
   try{const more=await run(wc,'window.__prismT?(window.__prismT.dirty()?window.__prismT.scan():0):-1');if(more===-1)return stopPoll(t);if(more>0)await pump(t,wc,version);}catch{}finally{busy=false;}},1500));}
 async function restore(t){const wc=t?.view?.webContents;stopPoll(t);if(!t?.translation)return {};t.translation={...t.translation,state:'offer',auto:false};emit();
  if(wc&&!wc.isDestroyed())await run(wc,'window.__prismT&&window.__prismT.restore()').catch(()=>{});return {};}
 // One click: translate, or show the original again.
 function toggle(t){if(!t?.translation||t.translation.state==='offer')return start(t);return restore(t);}
 function setAlways(language,on){const list=new Set(settings.translateAlways||[]);on?list.add(base(language)):list.delete(base(language));settings.translateAlways=[...list].slice(0,40);saveSettings();}
 function setNever(t,on){const host=hostOf(t);if(!host)return;if(t.space==='private')on?privateNever.add(host):privateNever.delete(host);
  else{const list=new Set(settings.translateNever||[]);on?list.add(host):list.delete(host);settings.translateNever=[...list].slice(-500);saveSettings();}if(t.translation){t.translation.never=on;emit();}if(on&&t.translation?.state!=='offer')restore(t);}
 // The menu behind the button (right-click or the page menu): what Safari offers, in Prism's words.
 function menu(t,T){const tr=t?.translation;if(!tr)return [];const always=(settings.translateAlways||[]).includes(tr.source),label=s=>T(s).replace('{language}',tr.targetName||nameOf(tr.target)).replace('{source}',tr.sourceName||nameOf(tr.source));
  const items=[];
  if(tr.status==='supported')items.push({label:label('Download {source} and {language}…'),click:()=>openSettings('languages')});
  else if(tr.state==='on')items.push({label:label('Show Original'),click:()=>restore(t)});
  else if(tr.state==='working')items.push({label:label('Stop Translating'),click:()=>restore(t)});
  else items.push({label:label('Translate to {language}'),click:()=>start(t)});
  items.push({type:'separator'},{label:label('Always Translate {source}'),type:'checkbox',checked:always,enabled:tr.status!=='supported',click:()=>{setAlways(tr.source,!always);if(!always&&tr.state==='offer')start(t);}},
   {label:label('Never Translate This Site'),type:'checkbox',checked:!!tr.never,click:()=>setNever(t,!tr.never)},{type:'separator'},{label:label('Translation Settings…'),click:()=>openSettings('ai')});
  return items;}
 return {loaded,selected,check,start,restore,toggle,reset,menu,setAlways,setNever,target,WORLD};
}
module.exports={createPageTranslator,pageSide,sample,nameOf,base,NAMES};
