'use strict';
// Inspo (0.71): the thinking behind Boards. It works out, on this Mac only:
//  • groups among saved pictures ("Prism sees…" suggestions), named by Apple Intelligence from what Vision saw,
//  • which saved pictures fit a board ("Fits this board"), and which board a newly caught picture fits best,
//  • a board's spectrum (its colours) and vibe words,
//  • pictures with the same vibe on the open tabs (Find this vibe) and on the page under the pointer (the ⌥ lens).
// Pictures from tabs are read with the tab's own session, shrunk at once with nativeImage, compared, and forgotten;
// nothing is stored unless the person saves it, and nothing leaves the Mac. vibe-core.js holds the maths.
const V=require('./vibe-core.js');
const crypto=require('node:crypto');
const sig=ids=>crypto.createHash('sha1').update(ids.slice().sort().join(',')).digest('hex').slice(0,16);
const web=v=>{try{const u=new URL(String(v));return /^https?:$/.test(u.protocol)&&String(v).length<=4096?u.href:'';}catch{return '';}};
// Run in a tab's isolated world: the pictures a person can see on the page, biggest first, at most `max`.
const GATHER=`(max=>{const out=[],seen=new Set();const vw=innerWidth,vh=innerHeight;
 for(const img of document.images){const r=img.getBoundingClientRect();const src=img.currentSrc||img.src;if(!src||seen.has(src)||!/^https?:/.test(src))continue;
  const w=img.naturalWidth||r.width,h=img.naturalHeight||r.height;if(w<180||h<140||r.width<90||r.height<70)continue;if(getComputedStyle(img).visibility==='hidden')continue;
  seen.add(src);out.push({src,alt:(img.alt||'').slice(0,200),w,h,area:r.width*r.height,near:r.bottom>-vh&&r.top<vh*2&&r.right>0&&r.left<vw});}
 return out.sort((a,b)=>(b.near-a.near)||(b.area-a.area)).slice(0,max).map(({area,near,...x})=>x);})`;
const LENS_WORLD=1067;

function createInspo({references,ai=null,image=null,members=()=>[],boards=()=>[],language=()=>'en',log=()=>{},now=()=>Date.now()}){
 const prepared=new Map(),names=new Map(),pixels=new Map();
 // A saved picture ready for comparing (cached until its analysis changes).
 function prep(r){const print=references.print?references.print(r.id):null;const key=(r.colors||[]).map(c=>c.hex).join()+'|'+(r.labels||[]).length+'|'+(r.fp?.hash||'')+'|'+(print?print.length:0);
  const hit=prepared.get(r.id);if(hit&&hit.key===key)return hit.p;const p=V.prepare({...r,print});prepared.set(r.id,{key,p});return p;}
 const analysed=r=>(r.colors||[]).length>0;
 const byId=()=>{const m=new Map();for(const r of references.load())m.set(r.id,r);return m;};

 // ---- names ----
 // Apple Intelligence names a group from the facts Vision found (labels, colours, mood, text); the answer is kept per
 // set of pictures, so reopening a board never asks twice. When it isn't there, the page builds a name from the facts.
 async function nameGroups(list){const lang=language(),todo=[];
  for(const g of list){const k=lang+':'+sig(g.ids);if(names.has(k)){Object.assign(g,names.get(k));}else todo.push([k,g]);}
  if(!todo.length||!ai?.boardNames)return list;
  try{const res=await Promise.race([ai.boardNames(todo.map(([k,g])=>({key:k,...g.facts}))),new Promise((_,no)=>setTimeout(()=>no(Error('slow')),9000))]);
   for(const x of res||[]){const hit=todo.find(([k])=>k===x.key);if(!hit)continue;const v={name:String(x.name||'').slice(0,40),words:(x.words||[]).map(w=>String(w).slice(0,24)).slice(0,3)};if(v.name){names.set(hit[0],v);Object.assign(hit[1],v);}}}
  catch(e){log('inspo names '+e.message);}
  return list;}

 // ---- groups ----
 // Suggestions: among pictures on no board (or, for "Sort this board", among one board's pictures). Groups that are
 // mostly an existing board already are left out.
 async function suggest({board=null,minSize=4,max=6}={}){const all=references.load().filter(analysed);const on=new Map();for(const b of boards())for(const id of members(b.id))on.set(id,b.id);
  let pool=board?all.filter(r=>on.get(r.id)===board||members(board).includes(r.id)):all.filter(r=>!on.has(r.id));
  if(!board&&pool.length<minSize*2)pool=all;pool=pool.sort((a,b)=>b.at-a.at).slice(0,360);
  const found=V.groups(pool.map(prep),{minSize,max:max+3});const map=byId();const out=[];
  for(const g of found){if(!board){const counts=new Map();for(const id of g.ids){const b=on.get(id);if(b)counts.set(b,(counts.get(b)||0)+1);}if([...counts.values()].some(c=>c>=g.ids.length*.6))continue;}
   const rs=g.ids.map(id=>map.get(id)).filter(Boolean);out.push({key:sig(g.ids),ids:g.ids,cohesion:g.cohesion,palette:V.palette(rs.map(r=>r.colors),5),facts:V.facts(rs)});if(out.length>=max)break;}
  return nameGroups(out);}

 // ---- a board ----
 function memberRefs(id){const map=byId();return members(id).map(x=>map.get(x)).filter(Boolean);}
 async function spectrum(id){const rs=memberRefs(id).filter(analysed);if(!rs.length)return {palette:[],words:[],name:''};const pal=V.palette(rs.map(r=>r.colors),6);
  if(rs.length<3)return {palette:pal,words:[],name:'',facts:V.facts(rs)};const [g]=await nameGroups([{ids:rs.map(r=>r.id),facts:V.facts(rs)}]);return {palette:pal,words:g.words||[],name:g.name||'',facts:g.facts};}
 // Saved pictures that fit the board, best first.
 function fitsFor(id,{max=18,limit=.34}={}){const mine=memberRefs(id).filter(analysed);if(mine.length<2)return [];const have=new Set(members(id));
  const cands=references.load().filter(r=>analysed(r)&&!have.has(r.id)&&!r.utility);return V.fits(cands.map(prep),mine.map(prep),{max,limit});}
 // The board a picture fits best (for "fits Botanicals better" after a catch). Boards need three analysed pictures.
 function bestBoard(refId,{exclude=null}={}){const r=references.get(refId);if(!r||!analysed(r))return null;const p=prep(r);let best=null;
  for(const b of boards()){if(b.id===exclude)continue;const mine=memberRefs(b.id).filter(x=>analysed(x)&&x.id!==refId);if(mine.length<3)continue;const s=V.fit(p,mine.map(prep));if(!best||s<best.score)best={id:b.id,name:b.name,score:+s.toFixed(3)};}
  return best;}
 // Order a board's pictures so that like sits by like: groups in turn, each from its centre outwards.
 function vibeOrder(ids){const map=byId();const rs=ids.map(id=>map.get(id)).filter(r=>r&&analysed(r));if(rs.length<4)return {order:ids,groups:[]};
  const gs=V.groups(rs.map(prep),{minSize:2,max:12});const seen=new Set();const order=[];for(const g of gs)for(const id of g.ids){seen.add(id);order.push(id);}for(const id of ids)if(!seen.has(id))order.push(id);
  return {order,groups:gs.map(g=>({ids:g.ids,facts:V.facts(g.ids.map(id=>map.get(id)))}))};}

 // ---- pictures on pages ----
 // Reads a picture from a tab with its session (so signed-in and hotlink-protected pictures work), shrinks it and
 // returns its vibe plus a small preview. Cached by address for a while.
 async function readRemote(src,{ses=null,referer=''}={}){const hit=pixels.get(src);if(hit&&now()-hit.at<20*60*1000)return hit.v;
  if(!image)return null;const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),6000);let v=null;
  try{const res=await (ses?ses.fetch(src,{signal:ctl.signal,headers:referer?{Referer:referer}:{}}):fetch(src,{signal:ctl.signal}));if(!res?.ok)throw Error('status');
   const len=+res.headers.get('content-length')||0;if(len>8*1024*1024)throw Error('big');const buf=Buffer.from(await res.arrayBuffer());if(buf.length>8*1024*1024)throw Error('big');
   const img=image.createFromBuffer(buf);if(img.isEmpty())throw Error('empty');const size=img.getSize();if(size.width<120||size.height<100)throw Error('small');
   const a=V.analysePixels(img.resize({width:48,height:48,quality:'good'}).toBitmap(),{small:img.resize({width:9,height:8,quality:'good'}).toBitmap(),bgra:true});
   const s=Math.min(1,360/Math.max(size.width,size.height));const thumb='data:image/jpeg;base64,'+img.resize({width:Math.round(size.width*s),height:Math.round(size.height*s),quality:'good'}).toJPEG(78).toString('base64');
   v={...a,width:size.width,height:size.height,thumb};}
  catch{v=null;}finally{clearTimeout(timer);}
  pixels.set(src,{v,at:now()});if(pixels.size>500)pixels.delete(pixels.keys().next().value);return v;}
 async function pool(list,n,fn){const out=new Array(list.length);let i=0;await Promise.all(Array.from({length:Math.min(n,list.length)},async()=>{while(i<list.length){const k=i++;out[k]=await fn(list[k],k).catch(()=>null);}}));return out;}
 const savedUrls=()=>new Set(references.load().flatMap(r=>[r.url].filter(Boolean)));
 // Find this vibe: every open tab's visible pictures against a board. tabs: [{id,wc,url,title}].
 async function scan({board,tabs=[],max=30,limit=.38,onProgress=()=>{}}){const mine=memberRefs(board).filter(analysed).map(prep);if(mine.length<2)return {found:[],reason:'few'};
  const saved=savedUrls(),jobs=[];
  for(const t of tabs.slice(0,24)){if(!t.wc||t.wc.isDestroyed())continue;let list=[];try{list=await Promise.race([t.wc.executeJavaScriptInIsolatedWorld(LENS_WORLD,[{code:`(${GATHER})(24)`}]),new Promise(r=>setTimeout(()=>r([]),2500))])||[];}catch{list=[];}
   for(const x of list){const src=web(x.src);if(src&&!saved.has(src)&&!jobs.some(j=>j.src===src))jobs.push({src,alt:x.alt,tab:t});}}
  let done=0;const read=await pool(jobs.slice(0,120),6,async j=>{const v=await readRemote(j.src,{ses:j.tab.wc.isDestroyed()?null:j.tab.wc.session,referer:j.tab.url});done++;if(done%8===0)onProgress(done,Math.min(120,jobs.length));return v;});
  const found=[];read.forEach((v,k)=>{if(!v)return;const j=jobs[k];const score=V.fit(V.prepare({id:j.src,...v}),mine);if(score<=limit)found.push({src:j.src,page:j.tab.url,title:String(j.tab.title||'').slice(0,120),tab:j.tab.id,alt:j.alt,thumb:v.thumb,width:v.width,height:v.height,colors:v.colors,score:+score.toFixed(3)});});
  return {found:found.sort((a,b)=>a.score-b.score).slice(0,max),looked:read.filter(Boolean).length};}
 // The ⌥ lens: which of these pictures on one page fit the board. Quick: at most 24, cached.
 async function lens({board,srcs=[],wc=null,limit=.34}){const mine=memberRefs(board).filter(analysed).map(prep);if(mine.length<2)return [];
  const list=[...new Set(srcs.map(web).filter(Boolean))].slice(0,24);const ses=wc&&!wc.isDestroyed()?wc.session:null,referer=wc&&!wc.isDestroyed()?wc.getURL():'';
  const read=await pool(list,6,src=>readRemote(src,{ses,referer}));const out=[];read.forEach((v,k)=>{if(!v)return;const score=V.fit(V.prepare({id:list[k],...v}),mine);if(score<=limit)out.push({src:list[k],score:+score.toFixed(3)});});
  return out.sort((a,b)=>a.score-b.score);}
 return {suggest,spectrum,fitsFor,bestBoard,vibeOrder,scan,lens,readRemote,forget:id=>prepared.delete(id)};}
module.exports={createInspo,GATHER,LENS_WORLD,sig};
