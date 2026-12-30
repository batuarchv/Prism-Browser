// The start page (0.63, redrawn 0.1.1): the glass pyramid, "prism.", the search field and one grid of sites: your
// favorites first, then the ones you visit most. Only the browser window has one, never a popover.
// - Light: a soft pool of the space's colour lies behind the pyramid and leans a little toward the pointer; the tile
//   under the pointer catches it on its edge. Both move only while the pointer does.
// - Opening a site: its tile grows into the page (arrival.cjs keeps the real page back until it has drawn itself), so
//   there is no blank white in between. A site that is already awake in a tab comes up at once instead.
// - A page that stopped shows a quiet sheet with the pyramid unlit; Try Again lets the light through and loads it again.
(()=>{
 if(typeof toolMode!=='undefined'&&toolMode)return;
 const root=document.documentElement,welcome=document.getElementById('welcome'),favorites=document.getElementById('home-favorites');if(!welcome||!favorites)return;
 const t=key=>window.prismLocale?.t?.(key)||key;
 const reduced=()=>root.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const make=(tag,cls)=>{const el=document.createElement(tag);if(cls)el.className=cls;return el;};

 // ---- The grid
 const wrap=make('div','start-grid'),grid=make('div','start-sites');grid.id='start-sites';grid.setAttribute('role','group');
 favorites.before(wrap);wrap.append(favorites,grid);
 // news.ycombinator.com → ycombinator.com, en.wikipedia.org → wikipedia.org: short enough to read under an icon.
 const shortHost=host=>{const h=String(host).replace(/^(www|m|mobile|[a-z]{2})\./,'');const parts=h.split('.');return h.length>15&&parts.length>2?parts.slice(-2).join('.'):h;};
 const known=new Map();let shownKey='',lastActive=null,busy=false,live=null;
 // Six to a row. The visited sites fill what the favorites leave free of two rows, and a second row is never a leftover:
 // eight sites stand four and four.
 const ROW=6,columns=n=>n<=ROW?n:n<ROW*2?Math.ceil(n/2):ROW;
 function draw(){const cards=favorites.classList.contains('cards'),mine=cards?0:favorites.children.length,room=cards?ROW:mine>=ROW*2?0:ROW*2-mine,sites=(known.get(live?.space)||[]).slice(0,Math.min(8,room));
  wrap.style.setProperty('--columns',String(Math.max(1,columns(mine+sites.length))));
  const key=JSON.stringify([sites,live?.imageRevision,live?.settings.language]);if(key!==shownKey){shownKey=key;grid.setAttribute('aria-label',t('Frequently Visited'));
   grid.replaceChildren(...sites.map(site=>{const b=make('button','start-site');b.type='button';b.title=site.url;b.dataset.url=site.url;
    const art=make('span','start-site-icon');art.append(symbol(site.url,site.host));const label=make('span','start-site-title');label.textContent=shortHost(site.host);b.append(art,label);return b;}));}
  tint();}
 // Each tile takes the colour of its own icon, for the faint light it stands in.
 function tint(){for(const tile of wrap.querySelectorAll('.home-favorite,.start-site')){const img=tile.querySelector('img.site-icon');if(!img||tile.dataset.tinted===img.src)continue;
   const set=()=>{const c=window.prismIconColor?.(img)||'';tile.dataset.tinted=img.src;if(c)tile.style.setProperty('--tile',c);else tile.style.removeProperty('--tile');};
   if(img.complete&&img.naturalWidth)set();else img.addEventListener('load',set,{once:true});}}
 // The list is drawn from the last answer at once, so the grid never jumps; a fresh one is asked for each time an empty
 // tab comes to the front.
 async function refresh(){if(busy)return;busy=true;const space=live?.space;try{const sites=await window.prism.action('top-sites',8).catch(()=>[]);const priv=live?.space==='private'||!!live?.settings?.privacyEverywhere;if(priv||live?.space!==space)return;known.set(space,Array.isArray(sites)?sites:[]);draw();}finally{busy=false;}}

 // ---- Light
 const light=make('div','start-light');light.setAttribute('aria-hidden','true');light.append(make('i'));welcome.prepend(light);
 let px=0,py=0,frame=0,tile=null;
 const follow=()=>{frame=0;const r=welcome.getBoundingClientRect();if(!r.width)return;light.style.setProperty('--lean-x',((px-r.left)/r.width-.5).toFixed(3));light.style.setProperty('--lean-y',((py-r.top)/r.height-.5).toFixed(3));
  if(tile){const b=tile.getBoundingClientRect();tile.style.setProperty('--mx',(px-b.left).toFixed(1)+'px');tile.style.setProperty('--my',(py-b.top).toFixed(1)+'px');}};
 welcome.addEventListener('pointermove',e=>{px=e.clientX;py=e.clientY;tile=e.target.closest?.('.home-favorite,.start-site,.search')||null;if(!frame&&!reduced())frame=requestAnimationFrame(follow);},{passive:true});
 welcome.addEventListener('pointerleave',()=>{light.style.setProperty('--lean-x','0');light.style.setProperty('--lean-y','0');tile=null;});

 // ---- The sheet a page arrives on
 const sheet=make('section','arrival');sheet.id='arrival';sheet.hidden=true;sheet.setAttribute('aria-hidden','true');
 const seal=make('span','arrival-icon'),ray=make('i','arrival-ray');sheet.append(seal,ray);welcome.after(sheet);
 let coming=null;
 function open(from,go){
  // Without motion, over a split view or from a hidden field there is nothing to grow from: the page simply opens.
  const r=from?.getBoundingClientRect(),area=welcome.getBoundingClientRect();
  if(!r?.width||!area.width||reduced()||live?.split){go();return;}
  const art=from.querySelector('.bookmark-icon,.start-site-icon'),pic=art?.firstElementChild,a=(art||from).getBoundingClientRect();
  act('arrive-next');go();
  sheet.dataset.state='coming';sheet.hidden=false;root.dataset.arriving='';seal.replaceChildren(...(pic?[pic.cloneNode(true)]:[]));seal.hidden=!pic;
  sheet.style.setProperty('--tile',from.style.getPropertyValue('--tile')||'var(--accent)');
  const round=getComputedStyle(root).getPropertyValue('--page-radius').trim()||'13px',css=getComputedStyle(root),time=parseFloat(css.getPropertyValue('--t-morph'))||497,ease=css.getPropertyValue('--e-morph').trim()||'ease-out';
  const box=`inset(${a.top-area.top}px ${area.right-a.right}px ${area.bottom-a.bottom}px ${a.left-area.left}px round ${Math.min(30,a.height*.27)}px)`;
  sheet.animate([{clipPath:box},{clipPath:`inset(0px 0px 0px 0px round ${round})`}],{duration:time,easing:ease});
  if(pic){const s=seal.getBoundingClientRect(),dx=a.left+a.width/2-s.left-s.width/2,dy=a.top+a.height/2-s.top-s.height/2;seal.animate([{transform:`translate(${dx}px,${dy}px) scale(${a.width/s.width})`},{transform:'none'}],{duration:time,easing:ease});}
  welcome.querySelector('.welcome-content')?.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.985)'}],{duration:170,easing:'ease-in',fill:'forwards'});
  const id=coming={tab:null,at:performance.now()};
  // The springs are within a hair of the full page here; from now on the real page may take over.
  setTimeout(()=>{if(coming===id&&id.tab!==null)act('arrive-landed',id.tab);id.grown=true;},Math.min(260,time*.55));
  setTimeout(()=>{if(coming===id&&id.tab===null)away();},1200);}
 function away(){coming=null;delete root.dataset.arriving;sheet.hidden=true;for(const a of [...sheet.getAnimations({subtree:true}),...(welcome.querySelector('.welcome-content')?.getAnimations()||[])])a.cancel();}

 // ---- A page that stopped
 const stopped=make('section','arrival');stopped.id='page-stopped';stopped.hidden=true;stopped.setAttribute('role','status');
 {const art=make('span','unlit'),off=make('img'),on=make('img','unlit-light');off.alt=on.alt='';art.append(off,on);const h=make('h1'),again=make('button','arrival-again');again.type='button';stopped.append(art,h,again);sheet.after(stopped);
  again.onclick=()=>{if(stopped.dataset.lit!==undefined)return;stopped.dataset.lit='';setTimeout(()=>act('reload'),reduced()?0:360);};}
 function showStopped(on){if(on){const dark=root.dataset.theme==='dark'?'-dark':'',[off,lit]=stopped.querySelectorAll('img'),a=`../assets/prism-glass-unlit${dark}-256.png`,b=`../assets/prism-glass${dark}-256.png`;if(off.getAttribute('src')!==a){off.src=a;lit.src=b;}
   stopped.querySelector('h1').textContent=t('This page stopped');stopped.querySelector('button').textContent=t('Try Again');}
  if(stopped.hidden===!on)return;stopped.hidden=!on;delete stopped.dataset.lit;}

 // The favorites' own handler (renderer.js) opens a site plainly; here its tile opens it.
 wrap.addEventListener('click',e=>{const b=e.target.closest?.('.home-favorite,.start-site');if(!b||!wrap.contains(b))return;e.preventDefault();e.stopImmediatePropagation();if(typeof panel!=='undefined'&&panel)closePanel();
  const id=b.dataset.favoriteId;if(!id){open(b,()=>act('navigate',b.dataset.url));return;}
  const awake=live?.tabs.some(x=>x.favoriteId===id&&!x.sleeping&&x.url),go=()=>act('open-bookmark',id);if(awake||favorites.classList.contains('cards'))go();else open(b,go);},true);
 const form=document.getElementById('search-form');form?.addEventListener('submit',e=>{const text=document.getElementById('search').value.trim();if(!text)return;e.preventDefault();e.stopImmediatePropagation();document.getElementById('search').value='';open(form,()=>act('navigate',text));},true);

 window.prism.onState(next=>{const before=live;live=next;const tab=next.tabs?.find(x=>x.id===next.activeId),empty=!tab||!tab.url;
  if(coming){if(tab?.arriving){if(coming.tab===null){coming.tab=tab.id;if(coming.grown)act('arrive-landed',tab.id);}else if(coming.tab!==tab.id)away();}else if(coming.tab!==null||tab?.url&&!tab.sleeping&&performance.now()-coming.at>250)away();}
  showStopped(!!tab?.crashed&&!!tab.sleeping);
  // Private never shows visited sites (and drops any it had); a late answer for another space or mode is ignored.
  const priv=next.space==='private'||!!next.settings?.privacyEverywhere;if(priv&&known.get(next.space)?.length){known.set(next.space,[]);draw();}
  const front=empty?String(next.activeId)+'|'+next.space+'|'+priv:null;if(front&&front!==lastActive){draw();if(!priv)refresh();}lastActive=front;
  if(empty&&before&&(before.imageRevision!==next.imageRevision||before.bookmarks!==next.bookmarks))queueMicrotask(draw);});
})();
