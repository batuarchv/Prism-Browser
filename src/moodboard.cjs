'use strict';
// Boards (0.70, collections since 0.71): inspiration boards. Each board is a set of pictures, links, colours, palettes,
// fonts and notes, seen as a calm grid (newest first) or as a free canvas arranged by hand; a space can have any number
// of them. Every saved picture also lives in the library ("Everything", references.cjs) with its credit. It opens only
// when asked: ⌥⌘B, Beam ("board"), the sidebar's right-click menu, a right-click on a picture or link, or ⌥-click on a
// picture (catch). Nothing about it shows in the toolbar or sidebar. inspo.cjs suggests groups, fits and vibes.
// The board window is a glass window with Prism's own page (moodboard.html, surface-preload.cjs: it only sends named
// commands and gets its own state). The page does the editing; this file keeps the boards on disk
// (<userData>/Moodboards/<board>.json, with boards.json listing them), brings pictures into the reference archive (references.cjs) with their credit,
// and exports: PNG (drawn by the page), PDF and the one-file web page (collection-page.cjs), and a GitHub Pages link
// (github-share.cjs).
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const KINDS=['image','link','color','palette','font','note'],MAX_ITEMS=600;
const hex=v=>/^#[0-9a-f]{6}$/i.test(v||'')?String(v).toLowerCase():null;
const web=v=>{try{const u=new URL(String(v));return /^https?:$/.test(u.protocol)&&String(v).length<=8192?u.href:'';}catch{return '';}};
const text=(v,n)=>String(v??'').slice(0,n);
const clamp=(v,a,b,d)=>Number.isFinite(+v)?Math.max(a,Math.min(b,+v)):d;
const SPACE=/^[a-z0-9][a-z0-9-]{0,39}$/;
// The size a new card starts at.
function defaultSize(item){switch(item.kind){
 case 'image':{const w=+item.width||0,h=+item.height||0;if(w>0&&h>0){const s=Math.min(320/w,320/h,1.5);return {w:Math.max(80,Math.round(w*s)),h:Math.max(60,Math.round(h*s))};}return {w:280,h:210};}
 case 'link':return {w:260,h:88};case 'color':return {w:132,h:168};case 'palette':return {w:Math.min(560,64*Math.max(2,(item.colors||[]).length)),h:132};
 case 'font':return {w:320,h:150};default:return {w:220,h:150};}}
function normalizeItem(i){if(!i||!KINDS.includes(i.kind))return null;
 const out={id:/^[a-z0-9-]{4,40}$/.test(i.id||'')?i.id:newId(),kind:i.kind,x:clamp(i.x,-1e6,1e6,0),y:clamp(i.y,-1e6,1e6,0),w:clamp(i.w,24,6000,200),h:clamp(i.h,24,6000,150),z:clamp(i.z,-1e6,1e6,0)|0,at:Number.isFinite(i.at)?i.at:Date.now()};
 if(i.kind==='image'){if(!/^[a-z0-9]{6,20}-[a-z0-9]{4,8}$/.test(i.ref||''))return null;out.ref=i.ref;}
 if(i.kind==='link'){out.url=web(i.url);if(!out.url)return null;out.title=text(i.title,200);out.icon=/^(https:\/\/|data:image\/(png|jpeg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,)/.test(i.icon||'')&&String(i.icon).length<200000?i.icon:'';}
 if(i.kind==='color'){out.hex=hex(i.hex);if(!out.hex)return null;out.name=text(i.name,40);}
 if(i.kind==='palette'){out.colors=(Array.isArray(i.colors)?i.colors:[]).map(hex).filter(Boolean).slice(0,12);if(out.colors.length<1)return null;}
 if(i.kind==='font'){const f=i.font||i;out.font={family:text(f.family,80)||'Serif',weight:clamp(f.weight,100,1000,400)|0,size:clamp(f.size,6,400,32),lineHeight:clamp(f.lineHeight,0,10,0)||undefined,letterSpacing:text(f.letterSpacing,16),sample:text(f.sample,160)||'Aa Bb Cc 123'};}
 if(i.kind==='note'){out.text=text(i.text,4000);out.tint=hex(i.tint)||'';}
 for(const k of ['source','page'])if(web(i[k]))out[k]=web(i[k]);
 return out;}
function normalizeBoard(b,id=''){const items=(Array.isArray(b?.items)?b.items:[]).map(normalizeItem).filter(Boolean);const seen=new Set();
 return {version:2,id:SPACE.test(id||'')?id:SPACE.test(b?.id||'')?b.id:'',items:items.filter(i=>!seen.has(i.id)&&seen.add(i.id)).slice(0,MAX_ITEMS),
  view:{x:clamp(b?.view?.x,-1e6,1e6,0),y:clamp(b?.view?.y,-1e6,1e6,0),zoom:clamp(b?.view?.zoom,.1,4,1),w:clamp(b?.view?.w,200,10000,1100),h:clamp(b?.view?.h,200,10000,700)},
  shared:b?.shared&&web(b.shared.url)?{url:web(b.shared.url),slug:text(b.shared.slug,60),at:Number.isFinite(b.shared.at)?b.shared.at:0}:null,updated:Number.isFinite(b?.updated)?b.updated:0};}
function newId(){return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);}
// A free spot for a new card: the middle of what the board shows, then outwards on a grid until nothing overlaps.
function placeNew(board,size){const v=board.view,cx=v.x+v.w/2/v.zoom,cy=v.y+v.h/2/v.zoom,gap=16;
 const hits=(x,y)=>board.items.some(i=>x<i.x+i.w+gap&&x+size.w+gap>i.x&&y<i.y+i.h+gap&&y+size.h+gap>i.y);
 const step=40;for(let r=0;r<40;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;const x=Math.round(cx-size.w/2+dx*step),y=Math.round(cy-size.h/2+dy*step);if(!hits(x,y))return {x,y};}
 return {x:Math.round(cx-size.w/2),y:Math.round(cy-size.h/2)};}
// Cards from other parts of Prism (the colour and font tools, right-click): their shapes become board items.
function itemFrom(input){if(!input||typeof input!=='object')return null;const k=input.kind;
 if(k==='color')return {kind:'color',hex:input.hex,name:input.name,source:input.source?.url};
 if(k==='palette')return {kind:'palette',colors:input.colors,source:input.source?.url};
 if(k==='font')return {kind:'font',font:input,source:input.source?.url};
 if(k==='note'||k==='text')return {kind:'note',text:input.text};
 if(k==='link')return {kind:'link',url:input.url,title:input.title,icon:input.icon};
 return null;}

function createMoodboard({dir,app=process.versions.electron?require('electron').app:null,BrowserWindow,dialog,clipboard,shell,surfaces,references,vision=null,share=null,ai=null,glass=()=>{},look=()=>({dark:false,language:'en',reduceMotion:false}),
 spaces=()=>[],currentSpace=()=>'personal',openTab=()=>{},image=null,inspo=null,tabs=()=>[],windowLook=()=>({}),savedBounds=()=>null,saveBounds=()=>{},screen=null,isMac=process.platform==='darwin',log=()=>{}}){
 let win=null,active='',ready=false,drawer=false,finishClose=null;const cache=new Map();
 const fileOf=id=>path.join(dir,id+'.json'),indexFile=path.join(dir,'boards.json');
 // ---- the list of boards (boards.json) ----
 // {version:2,last,boards:[{id,name,space,created,updated,view}]}. Boards made before 0.71 (one per space, file named
 // after the space) are taken in as they are, named after their space.
 let index=null;
 const spaceName=id=>{const sp=spaces().find(x=>x.id===id);return sp?String(sp.name||sp.id).slice(0,60):'';};
 const cleanEntry=e=>SPACE.test(e?.id||'')&&e.id!=='boards'?{id:e.id,name:text(e.name,60).trim()||spaceName(e.space)||'Board',space:SPACE.test(e.space||'')?e.space:'',created:Number.isFinite(e.created)?e.created:Date.now(),updated:Number.isFinite(e.updated)?e.updated:0,view:e.view==='canvas'?'canvas':'grid'}:null;
 function boardsIndex(){if(index)return index;let v=null;try{v=JSON.parse(fs.readFileSync(indexFile,'utf8'));}catch{}
  index={version:2,last:SPACE.test(v?.last||'')?v.last:'',boards:(Array.isArray(v?.boards)?v.boards:[]).map(cleanEntry).filter(Boolean)};
  if(!v){let files=[];try{files=fs.readdirSync(dir);}catch{}for(const f of files){const m=/^([a-z0-9][a-z0-9-]{0,39})\.json$/.exec(f);if(!m||m[1]==='boards'||m[1]==='private')continue;
   let st=0;try{st=fs.statSync(path.join(dir,f)).mtimeMs;}catch{}index.boards.push(cleanEntry({id:m[1],name:spaceName(m[1])||m[1],space:m[1],created:st,updated:st,view:'canvas'}));}
   if(index.boards.length)writeIndex();}
  return index;}
 function writeIndex(){try{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(indexFile+'.tmp',JSON.stringify(index));fs.renameSync(indexFile+'.tmp',indexFile);}catch(e){log('boards save '+e.message);}}
 const entry=id=>boardsIndex().boards.find(b=>b.id===id);
 function touch(id,patch={}){const e=entry(id);if(!e)return;Object.assign(e,patch,{updated:Date.now()});writeIndex();}
 function createBoard({name='',space=currentSpace(),id=''}={}){const sp=SPACE.test(space||'')&&space!=='private'?space:'';let bid=SPACE.test(id||'')&&!entry(id)&&id!=='boards'?id:'';
  while(!bid||entry(bid))bid='b-'+Math.random().toString(36).slice(2,8);const e=cleanEntry({id:bid,name:text(name,60).trim()||'Untitled',space:sp,created:Date.now(),updated:Date.now(),view:'grid'});
  boardsIndex().boards.push(e);writeIndex();return e;}
 // A board id, or a space id from callers that know only the space (the colour and font tools, right-click): that
 // space's most recent board, made the first time.
 function resolve(target,{make=true}={}){if(!SPACE.test(target||'')||target==='private')return '';if(entry(target))return target;
  if(!spaces().some(x=>x.id===target))return '';const mine=boardsIndex().boards.filter(b=>b.space===target).sort((a,b)=>b.updated-a.updated)[0];if(mine)return mine.id;
  return make?createBoard({id:target,name:spaceName(target),space:target}).id:'';}
 function load(id){if(cache.has(id))return cache.get(id);let b;try{b=normalizeBoard(JSON.parse(fs.readFileSync(fileOf(id),'utf8')),id);}catch{b=normalizeBoard({},id);}b.id=id;cache.set(id,b);return b;}
 function store(id,b){const board=normalizeBoard({...b,id},id);board.id=id;board.updated=Date.now();cache.set(id,board);if(!entry(id)&&SPACE.test(id))boardsIndex().boards.push(cleanEntry({id,name:spaceName(id)||'Untitled',space:spaces().some(x=>x.id===id)?id:currentSpace()}));
  try{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(fileOf(id)+'.tmp',JSON.stringify(board));fs.renameSync(fileOf(id)+'.tmp',fileOf(id));}catch(e){log('board save '+e.message);}touch(id);return board;}
 const spaceColor=id=>hex(spaces().find(x=>x.id===id)?.color)||'';
 // Boards for the switcher and other parts of Prism: most recently changed first. With none yet, the current space's
 // board stands ready (made on first use).
 function boardList(){const cur=currentSpace()==='private'?'':currentSpace();const list=boardsIndex().boards.filter(b=>b.space!=='private').sort((a,b)=>b.updated-a.updated)
   .map(b=>({id:b.id,name:b.name,space:b.space,color:spaceColor(b.space),view:b.view,count:load(b.id).items.length,covers:load(b.id).items.filter(i=>i.kind==='image').sort((x,y)=>y.at-x.at).slice(0,4).map(i=>i.ref)}));
  if(!list.length){const sp=cur||spaces().find(x=>x.id!=='private')?.id||'personal';list.push({id:sp,name:spaceName(sp)||'Board',space:sp,color:spaceColor(sp),view:'grid',count:0,covers:[],ready:true});}
  return list;}
 const nameOf=id=>entry(id)?.name||spaceName(id)||'Board';
 const members=id=>load(id).items.filter(i=>i.kind==='image').map(i=>i.ref);
 const lastBoard=()=>{const l=boardsIndex().last;return l&&entry(l)?l:'';};
 const send=value=>{if(win&&!win.isDestroyed()&&ready)surfaces.send(win.webContents,value);};
 function refSummary(r){const {creditLine,usage}=require('./references.cjs');const language=look().language;
  return {id:r.id,title:r.title,artist:r.artist,artistUrl:r.artistUrl,site:r.site,page:r.page,url:r.url,license:r.license,usage:usage(r.license),rights:r.rights,credit:r.credit,creditLine:creditLine(r,{language}),creditHtml:creditLine(r,{language,format:'html'}),creditMd:creditLine(r,{language,format:'markdown'}),alt:r.alt,width:r.width,height:r.height,mime:r.mime,labels:r.labels.slice(0,10),text:r.text.slice(0,160),colors:r.colors,tags:r.tags,at:r.at,analysed:!!(r.colors.length&&r.fp),vision:r.vision};}
 function state(){const b=load(active),e=entry(active);return {type:'board',board:{...b,id:active,name:nameOf(active),space:e?.space||'',color:spaceColor(e?.space||active),shape:e?.view||'grid'},boards:boardList(),last:lastBoard(),...look(),share:{available:!!share?.available()},vision:!!vision?.available(),inspo:!!inspo};}
 // A picture as a data: URL, made smaller when it is big (max px on the long side) so pages and exports stay light.
 function dataUrl(r,{max=0,thumb=false}={}){if(thumb&&r.thumb){const b=references.read(r,'thumb');if(b)return 'data:image/jpeg;base64,'+b.toString('base64');}
  const buf=references.read(r);if(!buf)return '';
  if(max&&image&&/jpeg|png/.test(r.mime)&&Math.max(r.width,r.height)>max){try{const img=image.createFromBuffer(buf);if(!img.isEmpty()){const s=max/Math.max(r.width,r.height);return 'data:image/jpeg;base64,'+img.resize({width:Math.round(r.width*s),height:Math.round(r.height*s),quality:'best'}).toJPEG(86).toString('base64');}}catch{}}
  if(thumb&&buf.length>4*1024*1024)return '';return 'data:'+r.mime+';base64,'+buf.toString('base64');}

 // ---- bringing pictures in ----
 // From a page (right-click, the colour/image tools) or a drop: fetch the biggest version with the tab's session, read
 // what the page and the file say about its author and licence, and keep it in References.
 async function importImage({url='',page='',wc=null,point=null,bytes=null,name='',space=currentSpace(),fetchWith=null}={}){
  const R=require('./references.cjs');let buf=bytes?Buffer.from(bytes):null,src=web(url);
  const ses=wc&&!wc.isDestroyed()?wc.session:null,referer=web(page)||(wc&&!wc.isDestroyed()?web(wc.getURL()):'');
  const get=fetchWith||((u,o={})=>(ses?ses.fetch(u,{...o,headers:referer?{Referer:referer}:{}}):fetch(u,o)));
  if(!buf&&src){const got=await R.fetchBest([src],{fetch:get}).catch(()=>null);if(got){buf=got.buf;src=got.url;}}
  if(!buf&&/^data:image\//.test(url)){try{buf=Buffer.from(String(url).split(',')[1]||'','base64');}catch{}}
  if(!buf)throw Error('Couldn’t get this picture.');
  let scanned={};if(wc&&!wc.isDestroyed()){const C=require('./credit-scan.cjs');try{scanned=await wc.executeJavaScriptInIsolatedWorld(C.WORLD,[{code:`(${C.SCRIPT})(${JSON.stringify({src:url,x:point?.x,y:point?.y})})`}])||{};}catch{scanned={};}}
  let commons=null;const cf=R.commonsFile(src)||R.commonsFile(referer);if(cf){try{const res=await get(R.commonsApi(cf));if(res?.ok)commons=R.commonsMeta(await res.json());}catch{}}
  const facts=R.mergeCredit({page:scanned,file:R.fileMeta(buf),commons,imageUrl:src,pageUrl:scanned.pageUrl||referer});
  if(!facts.title&&name)facts.title=String(name).replace(/\.[a-z0-9]{2,5}$/i,'').slice(0,200);
  return references.add(buf,{...facts,url:src,pageTitle:scanned.page?.title||'',space});}
 // Adds a card to a board (its window shows it at once when open). board: a board id, a space id (that space's latest
 // board), 'new' (a new board, named later from what is on it), 'library' (pictures only: kept in Everything, on no
 // board) or nothing (the board in front, else the last board something was saved to). Returns {ok,id,board,ref}.
 async function add(input,{board,wc=null,point=null,space=null}={}){if(board==='private'||space==='private')throw Error('Boards aren’t kept in Private.');
  const library=board==='library';let target='';
  if(!library){if(board==='new')target=createBoard({space:space||currentSpace()}).id;else target=resolve(board)||(win&&active&&entry(active)?active:'')||lastBoard()||resolve(currentSpace()==='private'?(boardList()[0]?.space||'personal'):currentSpace());
   if(!target)target=createBoard({name:spaceName(currentSpace())}).id;}
  let item,ref=null;
  if(input?.kind==='image'){ref=input.ref&&references.get(input.ref);
   if(!ref){const file=typeof input.file==='string'&&path.isAbsolute(input.file)?input.file:'';let bytes=null;if(file)try{if(fs.statSync(file).size<=require('./references.cjs').MAX_BYTES)bytes=fs.readFileSync(file);}catch{}
    ref=(await importImage({url:input.url||'',page:input.pageURL||input.page||'',wc,point,bytes,name:file?path.basename(file):'',space:entry(target)?.space||currentSpace()})).ref;}
   item={kind:'image',ref:ref.id,width:ref.width,height:ref.height,page:ref.page};}
  else item=itemFrom(input);
  if(!item)throw Error('This can’t go on a board.');
  if(library){if(win)send({type:'library'});return {ok:true,board:'library',ref:ref?.id};}
  const b=load(target);if(item.kind==='image'){const had=b.items.find(i=>i.kind==='image'&&i.ref===item.ref);if(had){boardsIndex().last=target;writeIndex();return {ok:true,id:had.id,board:target,ref:item.ref,existed:true};}}
  const size=defaultSize(item),at=placeNew(b,size);
  const made=normalizeItem({...item,...size,...at,z:b.items.reduce((m,i)=>Math.max(m,i.z),0)+1});if(!made)throw Error('This can’t go on a board.');
  if(win&&active===target&&ready)send({type:'added',item:made,ref:item.ref?refSummary(references.get(item.ref)):null});else{store(target,{...b,items:[...b.items,made]});if(win)send({type:'boards',boards:boardList()});}
  boardsIndex().last=target;writeIndex();
  return {ok:true,id:made.id,board:target,name:nameOf(target),ref:item.ref};}
 // Several saved pictures onto a board at once (a suggested group, "Fits this board", a picture found on a tab).
 function addRefs(id,ids){const b=load(id);const have=new Set(b.items.filter(i=>i.kind==='image').map(i=>i.ref));let z=b.items.reduce((m,i)=>Math.max(m,i.z),0);const next=[...b.items],made=[];
  for(const rid of ids){const r=references.get(rid);if(!r||have.has(rid))continue;have.add(rid);const item={kind:'image',ref:r.id,width:r.width,height:r.height,page:r.page};const size=defaultSize(item);
   const it=normalizeItem({...item,...size,...placeNew({...b,items:next},size),z:++z});if(it){next.push(it);made.push(it);}}
  if(!made.length)return made;if(win&&ready&&id===active)send({type:'added-many',items:made,refs:made.map(i=>refSummary(references.get(i.ref)))});else store(id,{...b,items:next});return made;}
 // ---- exports ----
 function imagesFor(board,max){const out={};for(const i of board.items)if(i.kind==='image'&&!out[i.ref]){const r=references.get(i.ref);if(r)out[i.ref]={...refSummary(r),src:dataUrl(r,{max})};}return out;}
 const pageHtml=(board,mode,max)=>require('./collection-page.cjs').renderCollection({board:{...board,name:nameOf(board.id)},images:imagesFor(board,max),language:look().language,mode});
 async function saveAs(defaultName,filters,data){if(!win||win.isDestroyed())return {cancelled:true};const r=await dialog.showSaveDialog(win,{defaultPath:path.join(os.homedir(),'Downloads',defaultName),filters});if(r.canceled||!r.filePath)return {cancelled:true};await fs.promises.writeFile(r.filePath,data);return {saved:r.filePath};}
 async function pdf(board){const html=pageHtml(board,'print',2400),tmp=path.join(os.tmpdir(),'prism-board-'+process.pid+'-'+Date.now()+'.html');await fs.promises.writeFile(tmp,html);
  const w=new BrowserWindow({show:false,width:1200,height:900,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false}});
  try{await w.loadFile(tmp);const size=require('./collection-page.cjs').printSize(board);return await w.webContents.printToPDF({pageSize:size,printBackground:true,margins:{marginType:'none'},preferCSSPageSize:false});}
  finally{if(!w.isDestroyed())w.destroy();fs.rm(tmp,{force:true},()=>{});}}
 const fileName=(ext)=>require('./github-share.cjs').slugify(nameOf(active)+'-board')+'.'+ext;

 // ---- the page's commands ----
 async function ask(name,v,bytes){const R=require('./references.cjs');
  if(v&&['export-pdf','export-page','share-publish'].includes(name)){if(v.id!==active)return {error:'Couldn’t export this board.'};command('save',v);}
  switch(name){
  case 'paste':{if(!Array.isArray(v)||!v.length||v.length>MAX_ITEMS)return null;
   for(const i of v){if(!i||![i.x,i.y,i.w,i.h].every(Number.isFinite)||i.w<=0||i.h<=0)return null;
    if(i.kind==='note'&&typeof i.text!=='string'||i.kind==='font'&&typeof i.font?.family!=='string'||i.kind==='image'&&typeof i.ref!=='string'||i.kind==='link'&&typeof i.url!=='string')return null;
    if(i.kind==='palette'&&(!Array.isArray(i.colors)||i.colors.length>12||!i.colors.every(c=>typeof c==='string'&&hex(c)))||i.kind==='color'&&typeof i.hex!=='string')return null;}
   const list=v.map(normalizeItem);return list.every(Boolean)?list:null;}
  case 'images':{const out={};for(const id of (Array.isArray(v?.ids)?v.ids:[]).slice(0,80)){const r=references.get(id);if(!r)continue;const src=dataUrl(r,{thumb:!v?.full,max:v?.full?2400:0});out[id]={src,needsThumb:!r.thumb&&r.mime!=='image/svg+xml',needsAnalysis:!(r.colors.length&&r.fp),width:r.width,height:r.height};}return out;}
  case 'refs':{const q=text(v?.query,200).trim();let list=q?references.search(q):references.load();
   if(q&&list.length<3&&ai?.visionLabels){try{const extra=(await Promise.race([ai.visionLabels(q),new Promise((_,j)=>setTimeout(()=>j(Error('slow')),3000))]))?.labels||[];if(extra.length)list=references.search(q,{extra});}catch{}}
   if(v?.filter==='board'){const ids=new Set(load(active).items.filter(i=>i.kind==='image').map(i=>i.ref));list=list.filter(r=>ids.has(r.id));}
   if(v?.filter==='check')list=list.filter(r=>!r.license||!r.artist);
   const offset=Math.max(0,v?.offset|0);return {total:list.length,items:list.slice(offset,offset+120).map(refSummary)};}
  case 'ref':{const r=references.get(v?.id);return r?refSummary(r):null;}
  case 'similar':return references.similar(v?.id,12).map(refSummary);
  case 'ref-update':{const r=references.update(v?.id,v?.patch||{});return refSummary(r);}
  case 'ref-remove':{const used=boardsIndex().boards.some(b=>load(b.id).items.some(i=>i.ref===v?.id));if(used&&!v?.force)return {used:true};references.remove(v?.id);inspo?.forget(v?.id);
   for(const b of boardsIndex().boards){const board=load(b.id);if(board.items.some(i=>i.ref===v?.id))store(b.id,{...board,items:board.items.filter(i=>i.ref!==v?.id)});}send(state());return {removed:true};}
  case 'thumb':{if(bytes&&R.sniff(Buffer.from(bytes))?.ext==='jpg')references.setThumb(v?.id,bytes);return true;}
  case 'analysis':{const r=references.get(v?.id);if(!r)return false;const patch={colors:v.colors,fp:v.fp};if(!r.labels.length&&Array.isArray(v.labels))patch.labels=v.labels;if(!r.vision)patch.vision='basic';if(!r.width&&v.width){patch.width=v.width;patch.height=v.height;}references.update(r.id,patch,{analysis:true});return true;}
  case 'drop':{// Files from Finder (bytes) or a picture/link dragged from a page.
   if(bytes){const res=await importImage({bytes,name:text(v?.name,200)});return {ref:refSummary(res.ref),existed:res.existed};}
   const url=web(v?.url);if(!url&&!/^data:image\//.test(v?.url||''))throw Error('Nothing to add.');
   if(v?.as==='link')return {link:{url,title:text(v?.title,200)}};
   const res=await importImage({url:v.url,page:web(v?.page)});return {ref:refSummary(res.ref),existed:res.existed};}
  case 'export-png':{if(!bytes)return {error:'Nothing to export.'};return saveAs(fileName('png'),[{name:'PNG',extensions:['png']}],Buffer.from(bytes));}
  case 'export-pdf':{const b=load(active);if(!b.items.length)return {error:'This board is empty.'};return saveAs(fileName('pdf'),[{name:'PDF',extensions:['pdf']}],await pdf(b));}
  case 'export-page':{const b=load(active);if(!b.items.length)return {error:'This board is empty.'};return saveAs(fileName('html'),[{name:'Web page',extensions:['html']}],pageHtml(b,'page',1800));}
  case 'share-status':{if(!share?.available())return {available:false};const acct=await share.account().catch(()=>null);return {available:true,login:acct?.login||'',shared:load(active).shared};}
  case 'share-signin':{const s=await share.startSignIn();clipboard.writeText(s.code);openTab(s.url,currentSpace());share.finishSignIn().then(r=>send({type:'share-signed-in',login:r.login}),e=>send({type:'share-error',message:e.message}));return s;}
  case 'share-cancel':share?.cancelSignIn();return true;
  case 'share-signout':await share.signOut();return true;
  case 'share-publish':{const b=load(active);if(!b.items.length)return {error:'This board is empty.'};const slug=b.shared?.slug||require('./github-share.cjs').slugify(nameOf(active)+'-'+Date.now().toString(36).slice(-4));
   const r=await share.publish({slug,html:pageHtml(b,'page',1600)});store(active,{...load(active),shared:{url:r.url,slug:r.slug,at:Date.now()}});clipboard.writeText(r.url);return r;}
  // ---- boards and inspo (0.71) ----
  case 'boards':return boardList();
  case 'board-new':{const e=createBoard({name:text(v?.name,60),space:entry(active)?.space||currentSpace()});const ids=Array.isArray(v?.refs)?v.refs.slice(0,400):[];if(ids.length)addRefs(e.id,ids);
   if(v?.open!==false){arrived=[];active=e.id;send(state());}else send({type:'boards',boards:boardList()});return {id:e.id};}
  case 'board-rename':{const e=entry(v?.id);if(!e)return null;e.name=text(v?.name,60).trim()||e.name;touch(e.id);send({type:'boards',boards:boardList(),renamed:{id:e.id,name:e.name}});return {name:e.name};}
  case 'board-delete':{if(!removeBoard(v?.id))return null;send(state());return true;}
  case 'board-add':{const id=entry(v?.id)||v?.drop?v.id:resolve(v?.id)||active;
   if(v?.drop&&!entry(id)&&!(SPACE.test(id)&&id!=='private'&&id!=='boards'&&spaces().some(s=>s.id===id)))return null;
   const made=addRefs(id,Array.isArray(v?.refs)?v.refs.slice(0,400):[]);if(id!==active)send({type:'boards',boards:boardList()});boardsIndex().last=id;writeIndex();return {added:made.length,board:id,name:nameOf(id)};}
  case 'groups':{if(!inspo)return [];const gs=await inspo.suggest({board:v?.board?active:null});return gs.map(g=>({...g,refs:g.ids.slice(0,60).map(id=>references.get(id)).filter(Boolean).map(refSummary)}));}
  case 'spectrum':{if(!inspo)return {palette:[],words:[]};const sp=await inspo.spectrum(active);const e=entry(active);
   // A board still called Untitled takes the name Apple Intelligence gives it once it has a few pictures.
   if(e&&e.name==='Untitled'&&sp.name&&members(active).length>=3){e.name=sp.name;touch(e.id);send({type:'boards',boards:boardList(),renamed:{id:e.id,name:e.name}});}return sp;}
  case 'fits':{if(!inspo)return [];return inspo.fitsFor(active,{max:v?.max|0||18}).map(x=>({...refSummary(references.get(x.id)),score:x.score}));}
  case 'vibe-order':{if(!inspo)return null;return inspo.vibeOrder(members(active));}
  case 'scan':{if(!inspo)return {found:[]};return inspo.scan({board:active,tabs:tabs(),onProgress:(d,n)=>send({type:'scan-progress',done:d,total:n})});}
  case 'save-found':{const tab=tabs().find(t=>t.id===v?.tab);const r=await add({kind:'image',url:web(v?.src),pageURL:web(v?.page)},{board:active,wc:tab?.wc||null});return {ref:refSummary(references.get(r.ref)),existed:!!r.existed};}
  case 'share-stop':{const b=load(active);if(b.shared)await share.unpublish({slug:b.shared.slug});store(active,{...load(active),shared:null});return true;}
  }
  return null;}
 function command(name,v){
  if(name==='ready'){ready=true;arrived=[];send(state());if(drawer){drawer=false;send({type:'drawer'});}return;}
  if(name==='save'&&v&&(v.id||v.space)===active){store(active,{...load(active),items:caughtUp(v.items,v.rev|0),view:v.view});return;}
  if(name==='board'&&SPACE.test(v||'')&&v!=='private'){arrived=[];active=entry(v)?v:resolve(v,{make:false})||v;send(state());return;}
  if(name==='view'&&entry(active)&&['grid','canvas'].includes(v)){touch(active,{view:v});return;}
  if(name==='open'&&web(v?.url)){openTab(web(v.url),active);return;}
  if(name==='copy'&&typeof v==='string'){clipboard.writeText(v.slice(0,20000));return;}
  if(name==='copy-image'&&references.get(v)){require('./copy-image.cjs').copyImage(image.createFromPath(references.filePath(references.get(v))),clipboard);return;}
  if(name==='reveal'&&references.get(v)){shell.showItemInFolder(references.filePath(references.get(v)));return;}
  // Drag a reference out to Finder, Figma, Photoshop…: macOS gets the file itself.
  if(name==='drag-out'&&references.get(v)&&win){const r=references.get(v);let icon;try{icon=image.createFromPath(references.thumbPath(r)).resize({width:96});}catch{}try{win.webContents.startDrag({file:references.filePath(r),icon:icon&&!icon.isEmpty()?icon:image.createEmpty()});}catch{}return;}
  if(name==='flushed'){finishClose?.();return;}
  if(name==='close'&&win){win.close();}}

 // ---- the window ----
// opts.references opens the References drawer too (Beam: References).
 function open(target,opts={}){const pick=SPACE.test(target||'')&&target!=='private'?(entry(target)?target:resolve(target,{make:false})||target):'';
  const cur=currentSpace()==='private'?'':currentSpace(),next=pick||(win&&active?active:'')||lastBoard()||(cur&&resolve(cur,{make:false}))||boardList()[0].id;
  if(win&&!win.isDestroyed()){if(ready&&next!==active)send({type:'switch',id:next});else{active=next;send(state());}if(opts.references)send({type:'drawer'});win.show();win.focus();return win;}
  active=next;
  drawer=!!opts.references;
  ready=false;const work=screen?.getPrimaryDisplay().workArea||{x:0,y:0,width:1440,height:900},saved=savedBounds();
  const fits=b=>b&&[b.x,b.y,b.width,b.height].every(Number.isFinite)&&b.width>=640&&b.height>=420;
  const bounds=fits(saved)?saved:{width:Math.min(1280,work.width-80),height:Math.min(820,work.height-80),x:Math.round(work.x+(work.width-Math.min(1280,work.width-80))/2),y:Math.round(work.y+(work.height-Math.min(820,work.height-80))/2)};
  win=new BrowserWindow({...bounds,show:false,minWidth:640,minHeight:420,...(isMac?{titleBarStyle:'hidden',trafficLightPosition:{x:16,y:17},vibrancy:'under-window',visualEffectState:'active'}:{frame:false}),...windowLook({dark:look().dark}),
   title:'Board',fullscreenable:true,webPreferences:{preload:surfaces.preload,sandbox:true,contextIsolation:true,nodeIntegration:false,spellcheck:true}});
  const w=win;glass(w);require('./window-look.cjs').clearCanvas(w);surfaces.register(w.webContents,{command,ask:(n,v,b)=>ask(n,v,b).catch(e=>({error:e.message||'Something went wrong.'}))});
  let quitting=false,closeTimer;
  const close=e=>{if(!ready)return;e.preventDefault();if(finishClose)return;
   finishClose=()=>{clearTimeout(closeTimer);finishClose=null;ready=false;w.close();};
   closeTimer=setTimeout(finishClose,2000);send({type:'flush'});};
  const quit=e=>{if(ready){quitting=true;close(e);}};
  w.on('close',close);app?.on('before-quit',quit);
  w.webContents.on('will-attach-webview',e=>e.preventDefault());
  let timer;const remember=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(!w.isDestroyed()&&!w.isFullScreen())saveBounds(w.getBounds());},400);};w.on('resize',remember);w.on('move',remember);
  w.once('ready-to-show',()=>{w.show();w.focus();});w.on('closed',()=>{app?.off('before-quit',quit);clearTimeout(closeTimer);finishClose=null;if(win===w){win=null;ready=false;}if(quitting)setImmediate(()=>app.quit());});
  w.loadFile(surfaces.page('moodboard.html')).catch(()=>{});return w;}
 function restyle(){send({type:'look',...look()});}
 // Keys the app menu would otherwise take while the board window is in front (⌘Z is Prism's "reopen closed tab").
 const owns=w=>!!win&&!win.isDestroyed()&&w===win;
 function key(name){send({type:'key',name});}
 function analysed(id){if(!win)return;const r=references.get(id);if(r)send({type:'ref',ref:refSummary(r)});}
 // ---- catching from pages (0.71) ----
 // ⌥-click on a picture (page-preload.cjs) or right-click → Save to Board: into the board being collected for (the
 // last one something went to), with the page's credit. Returns {name, board}.
 async function catchImage({url,page,wc,point,board=null}){const r=await add({kind:'image',url,pageURL:page},{board:board||lastBoard()||undefined,wc,point});return {...r,name:r.board==='library'?'':nameOf(r.board)};}
 // The ⌥ lens: which pictures on this page fit the board being collected for.
 async function lens({srcs,wc}){const id=lastBoard();if(!inspo||!id||members(id).length<2)return {board:'',fits:[]};return {board:nameOf(id),fits:await inspo.lens({board:id,srcs,wc})};}
 // ---- with a linked iPhone (0.72, direct-sync.cjs) ----
 // What goes over: names, and items without their place on the canvas, which only this Mac has. A picture goes as its
 // fingerprint; the phone asks for the file. An open board's page keeps its own copy of the items, so what arrives is
 // handed to it too, and a save it sent before it saw that (an older rev) gets it added again.
 let arrived=[],rev=0;
 function caughtUp(items,seen){let next=Array.isArray(items)?items:[];for(const a of arrived)if(a.rev>seen){const ids=new Set([...a.gone,...a.put.map(i=>i.id)]);next=[...next.filter(i=>!ids.has(i?.id)),...a.put];}arrived=arrived.filter(a=>a.rev>seen);return next;}
 const syncItem=(id,i)=>{const r=i.kind==='image'?references.get(i.ref):null;if(i.kind==='image'&&!r?.sha)return null;
  return {board:id,id:i.id,kind:i.kind,at:i.at,page:i.page||i.source||'',...(r?{pic:r.sha,w:r.width,h:r.height,title:r.title||r.alt||''}:{}),...(i.kind==='link'?{url:i.url,title:i.title}:{}),...(i.kind==='color'?{hex:i.hex,name:i.name}:{}),...(i.kind==='palette'?{colors:i.colors}:{}),...(i.kind==='font'?{font:i.font}:{}),...(i.kind==='note'?{text:i.text,tint:i.tint}:{})};};
 const synced={
  boards:()=>boardsIndex().boards.filter(b=>b.space!=='private').sort((a,b)=>b.updated-a.updated).map(b=>({id:b.id,name:b.name})),
  items:()=>boardsIndex().boards.filter(b=>b.space!=='private').flatMap(b=>load(b.id).items.map(i=>syncItem(b.id,i)).filter(Boolean)),
  writeBoards({put,gone}){for(const b of put){const e=entry(b.id);if(!e){createBoard({id:b.id,name:b.name});continue;}if(e.name!==b.name){e.name=b.name;touch(e.id);send({type:'boards',boards:boardList(),renamed:{id:e.id,name:e.name}});}}
   for(const id of gone)removeBoard(id);if(win)send({type:'boards',boards:boardList()});},
  // Only pictures that are here already can be placed; the phone sends the files first.
  writeItems({put,gone}){const by=new Map(),of=id=>by.get(id)||by.set(id,{put:[],gone:[]}).get(id);for(const v of put)of(v.board).put.push(v);for(const key of gone){const [id,item]=key.split('/');of(id).gone.push(item);}
   for(const [id,change] of by){if(!entry(id))continue;const b=load(id),dropped=new Set(change.gone);let items=b.items.filter(i=>!dropped.has(i.id));const made=[];let z=items.reduce((m,i)=>Math.max(m,i.z),0);
    for(const v of change.put){const ref=v.kind==='image'?references.bySha(v.pic):null;if(v.kind==='image'&&!ref)continue;const old=items.find(i=>i.id===v.id);
     const facts={id:v.id,kind:v.kind,at:v.at||Date.now(),url:v.url,title:v.title||'',hex:v.hex,name:v.name||'',colors:v.colors,font:v.font,text:v.text,tint:v.tint||'',page:v.page,...(ref?{ref:ref.id}:{})},size=old||defaultSize({...facts,...(ref?{width:ref.width,height:ref.height}:{})});
     const next=normalizeItem({...old,...facts,...(old?{}:{w:size.w,h:size.h,...placeNew({...b,items},size),z:++z})});if(!next)continue;items=old?items.map(i=>i===old?next:i):[...items,next];made.push(next);}
    store(id,{...b,items});if(win&&ready&&id===active){arrived.push({rev:++rev,put:made,gone:change.gone});send({type:'synced',rev,put:made,gone:change.gone,refs:made.map(i=>i.ref&&references.get(i.ref)).filter(Boolean).map(refSummary)});}}
   if(win)send({type:'boards',boards:boardList()});},
  // Only pictures on a board can be asked for, not the whole archive. Big ones and formats iOS can't show go smaller.
  picture(sha){const r=references.bySha(sha);if(!r||!boardsIndex().boards.some(b=>load(b.id).items.some(i=>i.ref===r.id)))return null;const buf=references.read(r);if(!buf)return null;
   if(image&&/jpeg|png/.test(r.mime)&&(buf.length>4e6||Math.max(r.width,r.height)>3000)){try{const img=image.createFromBuffer(buf),s=Math.min(1,2400/Math.max(r.width,r.height));if(!img.isEmpty())return {ext:'jpg',data:img.resize({width:Math.max(1,Math.round(r.width*s)),quality:'best'}).toJPEG(86)};}catch{}}
   return buf.length>20e6?null:{ext:r.file.split('.').pop(),data:buf};},
  keepPicture:(buf,facts)=>references.add(buf,facts).ref.sha,hasPicture:sha=>!!references.bySha(sha)};
 function removeBoard(id){const e=entry(id);if(!e)return false;boardsIndex().boards=boardsIndex().boards.filter(b=>b.id!==id);if(index.last===id)index.last='';writeIndex();cache.delete(id);fs.rm(fileOf(id),{force:true},()=>{});
  if(active===id){active=boardList()[0].id;arrived=[];if(win)send(state());}return true;}
 // Boards for the right-click menu: the one being collected for first, then the most recent (at most eight).
 function menuBoards(){const list=boardsIndex().boards.filter(b=>b.space!=='private').sort((a,b)=>b.updated-a.updated);const l=lastBoard();const first=list.find(b=>b.id===l);
  return [...(first?[first]:[]),...list.filter(b=>b.id!==l)].slice(0,8).map(b=>({id:b.id,name:b.name,last:b.id===l}));}
 return {open,add,addRefs,importImage,catchImage,lens,menuBoards,lastBoard,boards:boardList,restyle,analysed,owns,key,isOpen:()=>!!win&&!win.isDestroyed(),window:()=>win,load,store,ask,command,members,synced};}
module.exports={createMoodboard,normalizeBoard,normalizeItem,placeNew,defaultSize,itemFrom,KINDS};
