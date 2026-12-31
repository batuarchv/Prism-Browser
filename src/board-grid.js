// Board grid (0.71, moodboard.html). The calm way to look at a board, and at Everything saved: a masonry wall of
// pictures (newest first) with the board's spectrum and vibe words on top, pictures that fit the board waiting at the
// bottom, groups Prism sees among loose pictures, pictures with the same vibe found on open tabs, and a big lightbox
// with the credit beside the picture. moodboard.js owns the board's items (and the canvas); this file draws and asks.
// The browser does the thinking (inspo.cjs) and never sends pictures anywhere.
(()=>{
function BoardGrid(ctx){
 const {$,t,fmt,el,surface,toast,showMenu,under,refs,imgs,thumbs,showDetail,copyCredit,build}=ctx;
 const view=$('mb-gridview'),wall=$('mb-wall'),fitsWall=$('mb-fits-wall'),foundWall=$('mb-found-wall'),groupsRow=$('mb-group-row');
 const GAP=14,TARGET=232;let mode='board',query='',filter=null,shown=[],selected=new Set(),lightList=[],lightAt=-1,allTotal=0,allLoaded=0,loading=false,spectrumFor='',fitsFor='',lastGroups=[];
 const reduce=()=>document.documentElement.dataset.motion==='reduced';
 const hostOf=u=>{try{return new URL(u).hostname.replace(/^www\./,'');}catch{return '';}};
 const isOpen=()=>!view.hidden;

 // ---- masonry ----
 // Columns as wide as fit around TARGET px; each tile goes to the shortest column. Tiles move with a short spring when
 // the wall reflows (only transform), never while at rest.
 function columns(w){const n=Math.max(2,Math.floor((w+GAP)/(TARGET+GAP)));return {n,w:Math.floor((w-GAP*(n-1))/n)};}
 function heightOf(e,w){if(e.kind==='image'||e.kind==='found'){const r=e.ref||{};const ratio=r.width&&r.height?r.height/r.width:.8;return Math.round(w*Math.max(.55,Math.min(1.9,ratio)));}
  const i=e.item;switch(i.kind){case 'note':return Math.max(96,Math.min(320,60+Math.ceil(String(i.text||'').length/Math.max(18,w/8.6))*20));case 'color':return Math.round(w*1.05);case 'palette':return 104;case 'link':return 78;case 'font':return 132;default:return 120;}}
 function layout(box,entries,animate=true){const W=box.clientWidth;if(!W)return;const c=columns(W),hs=new Array(c.n).fill(0);
  for(const e of entries){const node=e.node;const h=heightOf(e,c.w);const k=hs.indexOf(Math.min(...hs));const x=k*(c.w+GAP),y=hs[k];hs[k]+=h+GAP;
   const was=node._pos;node._pos={x,y};node.style.width=c.w+'px';node.style.height=h+'px';
   if(was&&animate&&!reduce()&&(was.x!==x||was.y!==y)){node.style.transition='none';node.style.transform=`translate(${was.x}px,${was.y}px)`;void node.offsetWidth;node.style.transition='';}
   node.style.transform=`translate(${x}px,${y}px)`;}
  box.style.height=Math.max(0,Math.max(...hs)-GAP)+'px';}

 // ---- tiles ----
 function tile(e){const n=el('div',{className:'mb-gt mb-gt-'+e.kind+(e.ghost?' ghost':''),tabIndex:-1});n.dataset.key=e.key;e.node=n;
  if(e.kind==='image'||e.kind==='found'){const img=el('img',{alt:e.ref?.alt||e.ref?.title||'',draggable:e.kind==='image',decoding:'async'});n.append(img);
   const f=e.ref?.focus;if(f)img.style.objectPosition=`${Math.round(f.x*100)}% ${Math.round(f.y*100)}%`;
   const set=()=>{const v=e.kind==='found'?{src:e.found.thumb}:imgs.get(e.ref.id);if(v?.src&&img.src!==v.src){img.src=v.src;img.onload=()=>n.classList.add('ready');}};n._set=set;set();
   const host=e.kind==='found'?hostOf(e.found.page):e.ref?.site||hostOf(e.ref?.page||e.ref?.url||'');if(host)n.append(el('span',{className:'mb-gt-src'},host));
   if(e.kind==='image')img.addEventListener('dragstart',ev=>{ev.preventDefault();surface.send('drag-out',e.ref.id);});}
  else{const card=build(e.item);card.querySelector('.mb-handle')?.remove();n.append(card);}
  if(e.ghost){const plus=el('button',{className:'mb-gt-add',title:t(e.kind==='found'?'Save to this board':'Add to this board')});plus.append(icon('plus'));n.append(plus);}
  else{const more=el('button',{className:'mb-gt-more',title:t('More')});more.append(icon('more'));n.append(more);}
  if(selected.has(e.key))n.classList.add('sel');return n;}
 function draw(box,entries,animate=true){const old=new Map([...box.children].map(c=>[c.dataset.key,c]));const keep=new Set();
  for(const e of entries){let n=old.get(e.key);if(n&&n._sig===e.sig){e.node=n;n._entry=e;n._set?.();}else{const fresh=tile(e);fresh._sig=e.sig;fresh._entry=e;if(n){fresh._pos=n._pos;n.replaceWith(fresh);}else{box.append(fresh);if(!reduce()&&animate)fresh.classList.add('entering');}n=fresh;}keep.add(e.key);}
  for(const [k,n] of old)if(!keep.has(k))n.remove();
  // DOM order follows the entries so Tab and the arrow keys walk the wall in reading order.
  for(const e of entries)box.append(e.node);layout(box,entries,animate);}

 // ---- what the wall shows ----
 const sigOf=(i,r)=>JSON.stringify([i?.kind,i?.text,i?.hex,i?.colors,i?.title,i?.url,i?.font,i?.tint,r?.width,r?.height,r?.focus,r?.site]);
 function boardEntries(){const items=ctx.items().slice().sort((a,b)=>(b.at||0)-(a.at||0));const out=[];
  for(const i of items){if(i.kind==='image'){const r=refs.get(i.ref);out.push({key:'i:'+i.id,kind:'image',item:i,ref:r||{id:i.ref},sig:sigOf(i,r)});}else out.push({key:'i:'+i.id,kind:i.kind,item:i,sig:sigOf(i)});}
  return out;}
 const refEntry=(r,ghost=false)=>({key:(ghost?'f:':'r:')+r.id,kind:'image',ref:r,ghost,sig:sigOf(null,r)});
 function match(e){if(!query)return true;if(e.kind==='image')return filterIds?.has(e.ref.id);const i=e.item;return [i.text,i.title,i.url,i.hex,(i.colors||[]).join(' '),i.font?.family].filter(Boolean).join(' ').toLowerCase().includes(query.toLowerCase());}
 let filterIds=null;
 // A colour from the spectrum: pictures with a colour near it (ΔE under 20) that makes up a fair share of them.
 function nearColour(r,hex){const V=globalThis.VibeCore;if(!V||!r.colors)return false;const L=V.lab(V.rgbOf(hex));return r.colors.some(c=>c.w>=.08&&V.deltaE(V.lab(V.rgbOf(c.hex)),L)<20);}

 async function render(animate=true){if(!isOpen())return;const board=ctx.board();
  const h=$('mb-gtitle');if(!h.classList.contains('suggested')||mode==='all'||board?.name!=='Untitled'){h.classList.remove('suggested');h.textContent=mode==='all'?t('Everything'):(board?.name==='Untitled'?t('Untitled'):board?.name||t('Board'));}
  view.classList.toggle('all',mode==='all');
  let entries;
  if(filter?.kind==='group'||filter?.kind==='similar'){entries=filter.refs.map(r=>refEntry(r));}
  else if(mode==='all'){entries=allRefs.map(r=>refEntry(r));}
  else{entries=boardEntries().filter(match);if(filter?.kind==='colour')entries=entries.filter(e=>e.kind==='image'&&nearColour(e.ref,filter.hex));}
  shown=entries;const missing=entries.filter(e=>e.kind==='image'&&!imgs.has(e.ref.id)).map(e=>e.ref.id);
  draw(wall,entries,animate);$('mb-gempty').hidden=entries.length>0||!!filter;
  const count=mode==='all'?allTotal:ctx.items().length;$('mb-count').textContent=count?fmt(count===1?'1 item':'{n} items',{n:count}):'';
  filterBar();
  if(missing.length){await thumbs(missing);for(const e of entries)e.node?._set?.();}}

 // ---- Everything ----
 let allRefs=[],generation=0;
 async function loadAll(more=false){if(more&&loading)return;const seq=++generation;loading=true;try{const res=await surface.ask('refs',{query,offset:more?allLoaded:0})||{items:[],total:0};
   if(seq!==generation)return;for(const r of res.items)refs.set(r.id,r);allRefs=more?[...allRefs,...res.items]:res.items;allLoaded=allRefs.length;allTotal=res.total;}finally{if(seq===generation)loading=false;}render(more);}
 async function loadBoardRefs(){const need=ctx.items().filter(i=>i.kind==='image'&&!refs.has(i.ref));if(need.length){let off=0;for(;;){const res=await surface.ask('refs',{filter:'board',offset:off})||{items:[]};for(const r of res.items)refs.set(r.id,r);off+=res.items.length;if(!res.items.length||off>=res.total)break;}}
  if(query){const res=await surface.ask('refs',{query,filter:'board'})||{items:[]};filterIds=new Set(res.items.map(r=>r.id));}else filterIds=null;}

 // ---- groups Prism sees (Everything) ----
 // A group's name comes from Apple Intelligence; without it, from its mood and main colour ("Muted greens").
 function groupName(g){if(g.name)return g.name;const f=g.facts||{};const colour=f.colors?.[0],mood=f.mood?.find(m=>m!=='light'&&m!=='dark')||f.mood?.[0];
  const noun=colour?word(COLOUR_WORD[colour]):'',adj=mood?word(MOOD_WORD[mood]):'';return cap(noun&&adj?fmt('{mood} {colour}',{mood:adj,colour:noun}):noun||adj||f.labels?.[0]||t('Group'));}
 const MOOD_WORD={light:'airy',dark:'dark',muted:'muted',vivid:'vivid',warm:'warm',cool:'cool'};
 const COLOUR_WORD={black:'blacks',white:'whites',gray:'greys',beige:'neutrals',pink:'pinks',red:'reds',orange:'oranges',brown:'browns',yellow:'yellows',green:'greens',teal:'teals',navy:'navies',blue:'blues',purple:'purples'};
 // Keys carry a "vibe." prefix so they never collide with menu words like "Dark"; English shows the plain word.
 function word(w){if(!w)return '';const v=t('vibe.'+w);return v==='vibe.'+w?w:v;}
 function cap(s){return s?s[0].toLocaleUpperCase()+s.slice(1):s;}
 async function loadGroups(){groupsRow.replaceChildren();$('mb-groups').hidden=true;const gs=await surface.ask('groups')||[];if(mode!=='all'||!isOpen())return;lastGroups=gs;if(!gs.length)return;
  for(const g of gs){for(const r of g.refs)refs.set(r.id,r);const card=el('button',{className:'mb-group'});const cover=el('div',{className:'mb-group-cover'});const ids=g.refs.slice(0,4).map(r=>r.id);
   for(const id of ids)cover.append(el('img',{alt:'',draggable:false}));const pal=el('div',{className:'mb-group-pal'},...(g.palette||[]).slice(0,5).map(c=>el('i',{style:'background:'+c.hex})));
   card.append(cover,el('b',{},groupName(g)),el('span',{},[fmt(g.ids.length===1?'1 picture':'{n} pictures',{n:g.ids.length}),...(g.words||[])].join(' · ')),pal);
   card.onclick=()=>{filter={kind:'group',group:g,refs:g.refs};render();view.scrollTo({top:0,behavior:reduce()?'auto':'smooth'});};
   groupsRow.append(card);thumbs(ids).then(()=>{[...cover.children].forEach((im,k)=>{const v=imgs.get(ids[k]);if(v?.src)im.src=v.src;});});}
  $('mb-groups').hidden=false;}

 // ---- the board's spectrum and vibe ----
 async function loadSpectrum(force=false){const b=ctx.board();if(!b||mode!=='board')return;const key=b.id+':'+ctx.items().filter(i=>i.kind==='image').map(i=>i.ref).join(',');if(!force&&key===spectrumFor)return;spectrumFor=key;
  const sp=await surface.ask('spectrum')||{};if(mode!=='board'||ctx.board()?.id!==b.id)return;const box=$('mb-spectrum');
  box.replaceChildren(...(sp.palette||[]).map(c=>{const d=el('button',{className:'mb-dot'+(filter?.kind==='colour'&&filter.hex===c.hex?' on':''),title:c.hex.toUpperCase(),style:'--c:'+c.hex});
   d.onclick=()=>{if(filter?.kind==='colour'&&filter.hex===c.hex)filter=null;else filter={kind:'colour',hex:c.hex};for(const o of box.children)o.classList.toggle('on',filter?.hex===o.title.toLowerCase());render();};
   d.oncontextmenu=ev=>{ev.preventDefault();surface.send('copy',c.hex.toUpperCase());toast(fmt('{hex} copied',{hex:c.hex.toUpperCase()}));};return d;}));
  $('mb-words').textContent=(sp.words||[]).join(' · ');
  // A board still called Untitled shows the name its pictures suggest, faded, until it is given one.
  const h=$('mb-gtitle');h.classList.remove('suggested');if(ctx.board()?.name==='Untitled'&&sp.facts&&!sp.name){const guess=groupName({facts:sp.facts});if(guess){h.textContent=guess;h.classList.add('suggested');h.dataset.guess=guess;}}}

 // ---- fits this board ----
 async function loadFits(force=false){const b=ctx.board();if(!b||mode!=='board'||filter){$('mb-fits').hidden=true;return;}const key=b.id+':'+ctx.items().length;if(!force&&key===fitsFor)return;fitsFor=key;
  const list=await surface.ask('fits',{max:12})||[];if(mode!=='board'||ctx.board()?.id!==b.id)return;for(const r of list)refs.set(r.id,r);
  const entries=list.map(r=>refEntry(r,true));$('mb-fits').hidden=!entries.length;draw(fitsWall,entries,false);await thumbs(list.map(r=>r.id));for(const e of entries)e.node?._set?.();}

 // ---- find this vibe on open tabs ----
 let found=[];
 async function scan(){const b=ctx.board();if(!b)return;if(ctx.items().filter(i=>i.kind==='image').length<2){toast(t('Add a few pictures first, so Prism knows the vibe.'));return;}
  $('mb-found').hidden=false;$('mb-found-note').textContent=t('Looking at your open tabs…');draw(foundWall,[],false);view.scrollTo({top:0,behavior:reduce()?'auto':'smooth'});
  const res=await surface.ask('scan')||{found:[]};if(ctx.board()?.id!==b.id)return;found=res.found||[];
  $('mb-found-note').textContent=found.length?fmt(found.length===1?'1 picture with this vibe':'{n} pictures with this vibe',{n:found.length}):t('Nothing on your open tabs has this vibe yet.');
  draw(foundWall,foundEntries(),true);}
 const foundEntries=()=>found.map(f=>({key:'t:'+f.src,kind:'found',found:f,ref:{width:f.width,height:f.height},ghost:true,sig:f.src}));
 function progress(done,total){const n=$('mb-found-note');if(!$('mb-found').hidden&&total)n.textContent=fmt('Looking at your open tabs… {done} of {total}',{done,total});}

 // ---- filter bar (a group, a colour, "more like this") ----
 function filterBar(){const bar=$('mb-filter');if(!filter){bar.hidden=true;return;}bar.hidden=false;const close=el('button',{className:'glass-icon',title:t('Show all'),onclick:()=>{filter=null;for(const o of $('mb-spectrum').children)o.classList.remove('on');render();loadFits(true);}});close.append(icon('close'));
  if(filter.kind==='group'){const g=filter.group;const make=el('button',{className:'glass-pill primary',onclick:async()=>{make.disabled=true;ctx.flush();await surface.ask('board-new',{name:g.name||groupName(g),refs:g.ids});filter=null;}},t('Make a Board'));
   bar.replaceChildren(el('i',{className:'mb-filter-pal'},...(g.palette||[]).slice(0,5).map(c=>el('b',{style:'background:'+c.hex}))),el('strong',{},groupName(g)),el('span',{},fmt(g.ids.length===1?'1 picture':'{n} pictures',{n:g.ids.length})),el('span',{className:'mb-spacer'}),make,close);}
  else if(filter.kind==='colour')bar.replaceChildren(el('i',{className:'mb-filter-pal'},el('b',{style:'background:'+filter.hex})),el('strong',{},filter.hex.toUpperCase()),el('span',{className:'mb-spacer'}),close);
  else if(filter.kind==='similar')bar.replaceChildren(el('strong',{},t('More like this')),el('span',{},fmt(filter.refs.length===1?'1 picture':'{n} pictures',{n:filter.refs.length})),el('span',{className:'mb-spacer'}),close);}
 async function similar(id){const list=await surface.ask('similar',{id})||[];const me=refs.get(id);for(const r of list)refs.set(r.id,r);filter={kind:'similar',refs:[...(me?[me]:[]),...list]};render();view.scrollTo({top:0,behavior:reduce()?'auto':'smooth'});}

 // ---- lightbox ----
 const light=$('mb-light'),lightImg=$('mb-light-img'),side=$('mb-light-side'),detail=$('mb-detail'),detailHome=detail.parentNode;
 async function openLight(list,at){lightList=list;lightAt=at;light.hidden=false;side.append(detail);detail.hidden=false;document.body.classList.add('lit');await showLight();light.focus({preventScroll:true});}
 async function showLight(){const e=lightList[lightAt];if(!e)return closeLight();const id=e.ref.id;lightImg.classList.remove('ready');const v=imgs.get(id);if(v?.src)lightImg.src=v.src;
  $('mb-light-prev').disabled=lightAt<=0;$('mb-light-next').disabled=lightAt>=lightList.length-1;showDetail(id);
  const full=await surface.ask('images',{ids:[id],full:true})||{};if(lightList[lightAt]===e&&full[id]?.src)lightImg.src=full[id].src;lightImg.onload=()=>lightImg.classList.add('ready');if(lightImg.complete)lightImg.classList.add('ready');}
 function closeLight(){if(light.hidden)return false;light.hidden=true;detail.hidden=true;detailHome.append(detail);document.body.classList.remove('lit');lightList[lightAt]?.node?.focus({preventScroll:true});return true;}
 $('mb-light-prev').onclick=()=>{if(lightAt>0){lightAt--;showLight();}};$('mb-light-next').onclick=()=>{if(lightAt<lightList.length-1){lightAt++;showLight();}};$('mb-light-close').onclick=closeLight;
 light.addEventListener('click',e=>{if(e.target===light||e.target.classList.contains('mb-light-stage'))closeLight();});
 light.addEventListener('keydown',e=>{if(e.target.closest('input,select,textarea'))return;if(e.key==='Escape'||e.key===' '){e.preventDefault();closeLight();}else if(e.key==='ArrowLeft'){e.preventDefault();$('mb-light-prev').click();}else if(e.key==='ArrowRight'){e.preventDefault();$('mb-light-next').click();}e.stopPropagation();});
 lightImg.addEventListener('dragstart',e=>{const x=lightList[lightAt];if(!x)return;e.preventDefault();surface.send('drag-out',x.ref.id);});

 // ---- acting on tiles ----
 const entryOf=n=>n?._entry;
 async function addGhost(e){if(e.kind==='found'){e.node.classList.add('taking');const r=await surface.ask('save-found',{src:e.found.src,page:e.found.page,tab:e.found.tab});if(r?.error){toast(t(r.error));e.node.classList.remove('taking');return;}
   found=found.filter(f=>f!==e.found);draw(foundWall,foundEntries(),true);if(!found.length)$('mb-found').hidden=true;return;}
  e.node.classList.add('taking');const r=await surface.ask('board-add',{id:ctx.board()?.id,refs:[e.ref.id]});if(r?.error){toast(t(r.error));return;}e.node.remove();}
 function removeEntries(list){const boardOnes=list.filter(e=>e.item);if(mode==='board'&&boardOnes.length){ctx.removeItems(boardOnes.map(e=>e.item.id));toast(fmt(boardOnes.length===1?'Removed from the board':'{n} removed from the board',{n:boardOnes.length}));}
  else if(mode==='all'||filter)for(const e of list.filter(e=>e.kind==='image'))ctx.removeRef(e.ref.id,()=>{allRefs=allRefs.filter(r=>r.id!==e.ref.id);allTotal=Math.max(0,allTotal-1);if(filter?.refs)filter.refs=filter.refs.filter(r=>r.id!==e.ref.id);render();});
  selected.clear();}
 function menuFor(e,at){const r=e.ref,entries=[];
  if(e.kind==='image'){entries.push({label:'Open Source Page',icon:'globe',run:()=>surface.send('open',{url:r.page||r.url})},{label:'Copy Image',icon:'copy',run:()=>{surface.send('copy-image',r.id);toast(t('Picture copied'));}},{label:'Copy Credit',icon:'copy',run:()=>copyCredit(r.id)},{label:'More Like This',icon:'sparkles',run:()=>similar(r.id)});
   const others=ctx.boards().filter(b=>b.id!==ctx.board()?.id||mode==='all').slice(0,8);if(others.length){entries.push('hr');for(const b of others)entries.push({label:fmt('Add to {board}',{board:b.name==='Untitled'?t('Untitled'):b.name}),raw:true,dot:b.color||'var(--accent)',run:async()=>{const x=await surface.ask('board-add',{id:b.id,refs:[r.id]});if(x?.added!==undefined)toast(fmt('Added to {board}',{board:x.name}));}});}
   entries.push('hr',{label:'Show in Finder',icon:'folder',run:()=>surface.send('reveal',r.id)});}
  else if(e.item?.kind==='link')entries.push({label:'Open Link',icon:'globe',run:()=>surface.send('open',{url:e.item.url})},'hr');
  if(e.item||mode==='all'||filter)entries.push(...(entries.length&&entries[entries.length-1]!=='hr'?['hr']:[]),{label:e.item&&mode==='board'?'Remove from Board':'Remove from Everything',icon:'trash',run:()=>removeEntries(selected.has(e.key)&&selected.size>1?shown.filter(x=>selected.has(x.key)):[e])});
  showMenu(at,entries);}
 function select(n,toggle){const e=entryOf(n);if(!e)return;if(!toggle)selected.clear();if(selected.has(e.key))selected.delete(e.key);else selected.add(e.key);for(const c of wall.children)c.classList.toggle('sel',selected.has(c.dataset.key));}
 view.addEventListener('click',e=>{const n=e.target.closest('.mb-gt');if(!n)return;const en=entryOf(n);if(!en)return;
  if(e.target.closest('.mb-gt-add')||(en.ghost&&!e.target.closest('.mb-gt-more'))){if(en.ghost&&e.target.closest('.mb-gt-add'))addGhost(en);else if(en.kind==='found')surface.send('open',{url:en.found.page});else if(en.ghost)openLight([en],0);return;}
  if(e.target.closest('.mb-gt-more')){const r=e.target.closest('.mb-gt-more').getBoundingClientRect();menuFor(en,{right:r.right,bottom:r.bottom});return;}
  if(e.metaKey||e.shiftKey){select(n,true);return;}
  if(en.kind==='image'){const list=shown.filter(x=>x.kind==='image');openLight(list,list.indexOf(en));}
  else if(en.item?.kind==='link')surface.send('open',{url:en.item.url});
  else if(en.item?.kind==='color'){surface.send('copy',en.item.hex.toUpperCase());toast(fmt('{hex} copied',{hex:en.item.hex.toUpperCase()}));}
  else if(en.item?.kind==='note')ctx.editInCanvas(en.item.id);});
 view.addEventListener('contextmenu',e=>{const n=e.target.closest('.mb-gt');if(!n)return;e.preventDefault();const en=entryOf(n);if(!en||en.ghost)return;menuFor(en,{x:e.clientX,y:e.clientY});});
 view.addEventListener('scroll',()=>{if(mode==='all'&&!filter&&allLoaded<allTotal&&view.scrollTop+view.clientHeight>view.scrollHeight-600)loadAll(true);},{passive:true});
 // Keys: arrows walk the wall, Space or Return opens the lightbox, Backspace removes, ⌘A selects all, ⌘F searches.
 function key(e){if(!light.hidden)return false;const cmd=e.metaKey||e.ctrlKey,k=e.key.toLowerCase();if(e.target.closest?.('input,textarea,select,[contenteditable=true]'))return false;
  const nodes=[...wall.children],at=nodes.indexOf(document.activeElement);
  if(cmd&&k==='a'){for(const n of nodes)selected.add(n.dataset.key);for(const n of nodes)n.classList.add('sel');return true;}
  if(cmd&&k==='f'){$('mb-gsearch').focus();return true;}
  if(e.key==='Escape'){if(selected.size){selected.clear();for(const n of nodes)n.classList.remove('sel');}else if(filter){filter=null;render();}else return false;return true;}
  if(!cmd&&(e.key==='Backspace'||e.key==='Delete')){const list=selected.size?shown.filter(x=>selected.has(x.key)):at>=0?[entryOf(nodes[at])]:[];if(list.length)removeEntries(list);return true;}
  if((e.key===' '||e.key==='Enter')&&at>=0){nodes[at].click();return true;}
  if(e.key.startsWith('Arrow')&&nodes.length){const pos=nodes.map(n=>n._pos);let best=-1,bd=Infinity;const me=pos[at]||{x:-1,y:-1};
   if(at<0)best=0;else for(let i=0;i<nodes.length;i++){if(i===at)continue;const p=pos[i],dx=p.x-me.x,dy=p.y-me.y;const ok={ArrowRight:dx>4,ArrowLeft:dx<-4,ArrowDown:dy>4&&Math.abs(dx)<20,ArrowUp:dy<-4&&Math.abs(dx)<20}[e.key];if(!ok)continue;const d=Math.abs(dx)+Math.abs(dy)*(e.key==='ArrowLeft'||e.key==='ArrowRight'?3:1);if(d<bd){bd=d;best=i;}}
   if(best>=0){nodes[best].focus({preventScroll:false});if(e.shiftKey)select(nodes[best],true);}return true;}
  return false;}

 // ---- search ----
 let qTimer=0;$('mb-gsearch').addEventListener('input',e=>{clearTimeout(qTimer);if(mode==='all'){generation++;loading=false;allTotal=0;}qTimer=setTimeout(async()=>{query=e.target.value.trim();if(mode==='all')loadAll();else{await loadBoardRefs();render();}},180);});
 $('mb-gsearch').addEventListener('keydown',e=>{if(e.key==='Escape'){clearTimeout(qTimer);e.target.value='';query='';if(mode==='all')loadAll();else{filterIds=null;render();}e.target.blur();e.preventDefault();}e.stopPropagation();});

 $('mb-gtitle').addEventListener('click',()=>{if(mode==='board')ctx.rename($('mb-gtitle').classList.contains('suggested')?$('mb-gtitle').dataset.guess:'');});
 let rz=0;new ResizeObserver(()=>{cancelAnimationFrame(rz);rz=requestAnimationFrame(()=>{if(!isOpen())return;layout(wall,shown,false);for(const box of [fitsWall,foundWall])layout(box,[...box.children].map(c=>c._entry).filter(Boolean),false);});}).observe(view);

 return {
  // mode: 'board' (the board in front) or 'all' (Everything).
  async show(next='board',{keepFilter=false}={}){const changed=next!==mode;mode=next;if(!keepFilter||changed)filter=null;view.hidden=false;if(changed){wall.replaceChildren();view.scrollTop=0;$('mb-found').hidden=true;$('mb-fits').hidden=true;$('mb-groups').hidden=true;}
   $('mb-spectrum').hidden=$('mb-words').hidden=mode!=='board';
   if(mode==='all'){await loadAll();loadGroups();}else{await loadBoardRefs();render(false);loadSpectrum();loadFits();}},
  hide(){view.hidden=true;closeLight();},
  isOpen,mode:()=>mode,key,closeLight,scan,progress,similar,
  // The board's items changed (added, removed, another board).
  async refresh({board=false}={}){if(!isOpen()||mode!=='board')return;if(board){filter=null;found=[];$('mb-found').hidden=true;spectrumFor='';fitsFor='';view.scrollTop=0;$('mb-gtitle').classList.remove('suggested');}await loadBoardRefs();render(!board);loadSpectrum();loadFits();},
  refreshAll(){if(isOpen()&&mode==='all')loadAll();},
  groups:()=>lastGroups};}
globalThis.BoardGrid=BoardGrid;
})();
