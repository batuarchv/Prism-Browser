// Your own filter lists (0.71, Settings → Privacy → Shield): the address of any EasyList or uBlock-style list, checked
// for a new version once a day and compiled next to Prism's built-in engine (blocker.cjs asks both). A list can hide,
// block and unblock; code a list wants to run on pages is left out, because only the built-in lists are vetted for that.
// The texts and the compiled engine stay on this Mac; a list is fetched without cookies, like any anonymous visitor.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {FiltersEngine}=require('@ghostery/adblocker');
const MAX_LISTS=20,MAX_BYTES=12*1024*1024,DAY=24*3600000;
const CONFIG={enableCompression:false,enableInMemoryCache:true,loadCosmeticFilters:true,loadGenericCosmeticsFilters:true,loadExtendedSelectors:false,loadCSPFilters:true,enableHtmlFiltering:false,enableMutationObserver:false};
const sha=text=>crypto.createHash('sha256').update(text).digest('hex');
// https only. A GitHub page of a file becomes the file itself, which is what people usually paste.
function listURL(value){try{const text=String(value||'').trim(),u=new URL(/^[a-z][a-z0-9+.-]*:/i.test(text)?text:'https://'+text);if(u.protocol==='abp:'||u.protocol==='ubo:'){return listURL(u.searchParams.get('location'));}
 if(u.protocol!=='https:'||u.username||u.password||!u.hostname.includes('.')||u.href.length>2000)return '';u.hash='';const m=u.hostname==='github.com'&&/^\/([^/]+\/[^/]+)\/(?:blob|raw)\/(.+)$/.exec(u.pathname);return m?'https://raw.githubusercontent.com/'+m[1]+'/'+m[2]:u.href;}catch{return '';}}
// What a list calls itself, else its file name.
function titleOf(text,url){const t=/^\s*[!#]\s*Title:\s*(.+)$/im.exec(text.slice(0,4000))?.[1]?.trim();if(t)return t.slice(0,80);try{const u=new URL(url);return decodeURIComponent(u.pathname.split('/').filter(Boolean).at(-1)||u.hostname).slice(0,80);}catch{return 'List';}}
// Lines that would run code (scriptlets, both spellings) or need the page's own scripts to work.
const clean=text=>text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(line=>!/#@?#\+js\(|#@?%#|#@?\$\?#/.test(line)).join('\n');
// Hosts files are the other common kind: "0.0.0.0 ads.example" becomes a rule for that host.
const hosts=text=>text.replace(/^(?:0\.0\.0\.0|127\.0\.0\.1|::1?)[ \t]+([a-z0-9][a-z0-9.-]*\.[a-z0-9-]{2,})[ \t]*(?:#.*)?$/gim,(line,host)=>/^(localhost|local|broadcasthost)/i.test(host)?'':'||'+host+'^');
function parse(texts){return FiltersEngine.parse(texts.map(t=>clean(hosts(t))).join('\n'),CONFIG);}
function countRules(text){let n=0;for(const line of clean(text).split('\n')){const l=line.trim();if(l&&!/^(!|\[|# |#$)/.test(l))n++;}return n;}
function createFilterLists({dir,fetch,changed=()=>{},now=Date.now}){
 const file=path.join(dir,'lists.json'),binary=path.join(dir,'own.bin'),textFile=l=>path.join(dir,sha(l.url).slice(0,24)+'.txt');
 let lists=[],engine=null,busy=new Set(),work=Promise.resolve();
 try{const saved=JSON.parse(fs.readFileSync(file,'utf8'));lists=(Array.isArray(saved?.lists)?saved.lists:[]).filter(l=>l&&listURL(l.url)===l.url).slice(0,MAX_LISTS).map(l=>({url:l.url,name:String(l.name||'').slice(0,80)||titleOf('',l.url),enabled:l.enabled!==false,rules:Number(l.rules)||0,at:Number(l.at)||0,sha:String(l.sha||''),error:''}));
  const key=keyOf();if(key&&saved.key===key)try{engine=FiltersEngine.deserialize(fs.readFileSync(binary));}catch{}if(key&&!engine)rebuild();}catch{}
 function keyOf(){const on=lists.filter(l=>l.enabled&&l.sha);return on.length?sha(JSON.stringify(on.map(l=>[l.url,l.sha]))+require('@ghostery/adblocker/package.json').version):'';}
 function write(name,data){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(name+'.tmp',data,{mode:0o600});fs.renameSync(name+'.tmp',name);}
 function store(){write(file,JSON.stringify({key:keyOf(),lists:lists.map(({url,name,enabled,rules,at,sha})=>({url,name,enabled,rules,at,sha}))}));}
 function rebuild(){const texts=[];for(const l of lists)if(l.enabled&&l.sha)try{texts.push(fs.readFileSync(textFile(l),'utf8'));}catch{l.sha='';l.at=0;}
  engine=texts.length?parse(texts):null;if(engine)write(binary,engine.serialize());else fs.rmSync(binary,{force:true});store();}
 async function read(url){let r;try{r=await fetch(url,{method:'GET',credentials:'omit',redirect:'follow',cache:'no-cache',signal:AbortSignal.timeout(25000)});}catch{throw Error('The list can’t be reached.');}
  if(!r.ok)throw Error('The list can’t be reached.');if(Number(r.headers?.get?.('content-length'))>MAX_BYTES)throw Error('This list is too large.');const text=await r.text();if(Buffer.byteLength(text)>MAX_BYTES)throw Error('This list is too large.');
  if(/^\s*<(!doctype|html|\?xml)/i.test(text))throw Error('This address is a web page, not a filter list.');const f=parse([text]).getFilters();if(!f.networkFilters.length&&!f.cosmeticFilters.length)throw Error('There are no filters at this address.');return text;}
 async function load(l){busy.add(l.url);changed();try{const text=await read(l.url);if(!lists.includes(l))return false;const hash=sha(text),fresh=hash!==l.sha;l.at=now();l.error='';l.rules=countRules(text);l.name=titleOf(text,l.url);if(fresh){write(textFile(l),text);l.sha=hash;}return fresh;}finally{busy.delete(l.url);}}
 // One change at a time, so two lists never rebuild the engine over each other.
 const queue=job=>{const run=work.then(job,job);work=run.catch(()=>{});return run;};
 const add=value=>queue(async()=>{const url=listURL(value);if(!url)throw Error('Enter the https address of a filter list.');if(lists.some(l=>l.url===url))throw Error('This list is already here.');if(lists.length>=MAX_LISTS)throw Error('Prism keeps up to 20 lists.');
  const l={url,name:titleOf('',url),enabled:true,rules:0,at:0,sha:'',error:''};lists.push(l);try{await load(l);}catch(error){lists=lists.filter(x=>x!==l);changed();throw error;}rebuild();changed();return {name:l.name,rules:l.rules};});
 const remove=url=>queue(()=>{const l=lists.find(x=>x.url===url);if(!l)return;lists=lists.filter(x=>x!==l);fs.rmSync(textFile(l),{force:true});rebuild();changed();});
 const toggle=(url,on)=>queue(async()=>{const l=lists.find(x=>x.url===url);if(!l||typeof on!=='boolean'||l.enabled===on)return;l.enabled=on;if(on&&!l.sha)await load(l).catch(error=>{l.error=error.message;});rebuild();changed();});
 // Lists a day old are fetched again; one that can't be reached keeps its last version.
 const refresh=({force=false}={})=>queue(async()=>{let fresh=false;for(const l of [...lists]){if(!l.enabled||!force&&now()-l.at<DAY)continue;try{fresh=await load(l)||fresh;}catch(error){l.error=error.message;}}if(fresh)rebuild();else if(lists.length)store();changed();return fresh;});
 return {add,remove,toggle,refresh,engine:()=>engine,list:()=>lists.map(l=>({url:l.url,name:l.name,enabled:l.enabled,rules:l.rules,at:l.at,error:l.error,loading:busy.has(l.url)}))};
}
module.exports={createFilterLists,listURL,titleOf,clean,hosts,countRules,parse,MAX_LISTS};
