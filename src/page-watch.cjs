// Tell me when a page changes (0.71): a price, "in stock", an application's status, or any words you selected on a page.
// Prism opens the page again out of sight about once an hour, signed in as you are, reads the same place on it and sends
// a macOS notification when it says something else. Everything stays on this Mac; nothing is watched from Private.
// The place is read by watch-read.js, the same way when you ask and at every later look (watch-preload.cjs).
const crypto=require('node:crypto');
const HOUR=3600000,MAX=30;
const text=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
const pageURL=v=>{try{const u=new URL(v);if(!/^https?:$/.test(u.protocol))return '';u.username='';u.password='';return u.href.slice(0,8192);}catch{return '';}};
function normalizeSpec(s){if(!s||typeof s!=='object')return null;if(s.kind==='offer'||s.kind==='page')return {kind:s.kind};if(s.kind==='part'&&typeof s.path==='string'&&s.path.length<=1500)return {kind:'part',path:s.path,tag:text(s.tag,30)};return null;}
function normalizeWatches(raw){const out=[];for(const w of Array.isArray(raw)?raw.slice(0,MAX*2):[]){const url=pageURL(w?.url),spec=normalizeSpec(w?.spec);if(!url||!spec||out.length>=MAX||w.space==='private')continue;
  out.push({id:/^[\w-]{6,40}$/.test(w.id||'')?w.id:crypto.randomUUID(),url,title:text(w.title,200),space:/^[a-z0-9][a-z0-9-]{0,39}$/.test(w.space||'')?w.space:'personal',spec,value:String(w.value||'').slice(0,20000),at:Number(w.at)||0,changedAt:Number(w.changedAt)||0,was:text(w.was,200),seen:w.seen!==false,misses:Number(w.misses)||0});}return out;}
// Lines that only count or tell the time ("3 minutes ago", "1,204 views") are no news on a whole page.
const lineKey=l=>l.toLowerCase().replace(/[\d.,:/%+−–-]+/g,'#').replace(/\s+/g,' ').trim();
function pageDiff(before,after){const old=new Set(before.split('\n').map(lineKey)),fresh=after.split('\n').filter(l=>{const k=lineKey(l);return k.replace(/[#\W_]/g,'').length>=4&&!old.has(k);});return fresh;}
// What to say, or null when nothing a person would call a change happened.
function changeOf(spec,before,after){if(!after||before===after)return null;
 if(spec.kind==='page'){const fresh=pageDiff(before,after);return fresh.length?{from:'',to:text(fresh[0],140)}:null;}
 return {from:text(before,80),to:text(after,140)};}
function createPageWatches({load,save,read,notify,changed=()=>{},now=Date.now,every=()=>HOUR,random=Math.random}){
 let list=normalizeWatches(load()),running=false;const keep=()=>{save(list);changed();};
 const due=t=>list.filter(w=>t-w.at>=every()*(1+Math.min(3,w.misses))).sort((a,b)=>a.at-b.at);
 function add({url,title,space,spec,value}){const at=pageURL(url),how=normalizeSpec(spec);if(!at||!how||space==='private')throw Error('This page can’t be watched.');if(!value)throw Error('There is nothing to read on this page.');if(list.length>=MAX)throw Error('Prism watches up to 30 pages.');
  list=list.filter(w=>!(w.url===at&&JSON.stringify(w.spec)===JSON.stringify(how)));const w=normalizeWatches([{url:at,title,space,spec:how,value,at:now()}])[0];list.push(w);keep();return w;}
 function remove(id){const w=list.find(x=>x.id===id);if(!w)return null;list=list.filter(x=>x!==w);keep();return w;}
 function restore(w){if(w&&list.length<MAX){list.push(...normalizeWatches([w]));keep();}}
 function seen(url){let any=false;for(const w of list)if(!w.seen&&w.url===pageURL(url)){w.seen=true;any=true;}if(any)keep();}
 async function look(w){let got=null;try{got=await read(w);}catch{}if(!list.includes(w))return;w.at=now()-Math.round(random()*5*60000);
  // A page that did not load, or lost the place (a sign-in wall, a redesign), is tried again later and never called a change.
  if(!got?.value){w.misses=Math.min(9,w.misses+1);keep();return;}w.misses=0;if(got.title)w.title=text(got.title,200);
  const change=changeOf(w.spec,w.value,got.value);w.value=String(got.value).slice(0,20000);if(change){w.was=change.from;w.changedAt=now();w.seen=false;keep();notify(w,change);return;}keep();}
 // One page at a time; called every few minutes.
 async function tick({force=false}={}){if(running)return;running=true;try{for(const w of force?[...list]:due(now()))if(list.includes(w))await look(w);}finally{running=false;}}
 return {add,remove,restore,seen,tick,find:url=>{const at=pageURL(url);return at?list.filter(w=>w.url===at):[];},list:()=>list.map(w=>({id:w.id,url:w.url,title:w.title,space:w.space,kind:w.spec.kind,value:w.spec.kind==='page'?'':text(w.value,80),was:w.was,at:w.at,changedAt:w.changedAt,seen:w.seen,lost:w.misses>2})),raw:()=>list};
}
module.exports={createPageWatches,normalizeWatches,normalizeSpec,changeOf,pageDiff,pageURL,MAX,HOUR};
