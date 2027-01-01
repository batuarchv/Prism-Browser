// Bookmark icons (0.59): any bookmark or favorite can wear another icon. Right-click it → Change Icon…, the Icon row in
// Edit Bookmark, or Settings → Appearance → Bookmark icons. The choices are the site's own icon, a classic icon drawn
// for Prism (the bird for x.com, the retro camera for Instagram and so on), a symbol from the spaces' set, or any
// image file. "Classic icons for popular sites" (settings.classicIcons) puts the classic icon on matching bookmarks
// and tabs that have no choice of their own.
// A bookmark's icon value (src/library.cjs bookmarkIcon keeps only these):
//   ''            automatic: the site's icon, or its classic icon when Classic icons is on
//   'site'        always the site's own icon
//   'alt:<id>'    one of CLASSIC below
//   'sym:<name>'  a symbol from src/space-icons.js
//   'data:image/png;base64,…'  an image the person chose (resized to 64 px by the main process)
(function(root){
 // The originals (0.59.1): each site's own classic logo, downloaded once from Wikimedia Commons into
 // src/classic-icons/ (scripts/fetch-classic-icons.cjs; sources and licenses in THIRD-PARTY-NOTICES.md). The 2010
 // Instagram camera is not freely licensed anywhere, so that one stays a drawing.
 const file=(id,name,sites)=>({id,name,sites,file:'classic-icons/'+id+'.png'});
 const CLASSIC=[
  file('bird','Classic bird',['x.com','twitter.com']),
  file('instagram-2016','Instagram 2016',['instagram.com']),
  {id:'retro-camera',name:'Retro camera',sites:['instagram.com'],svg:`<defs><clipPath id="c"><rect width="64" height="64" rx="14"/></clipPath></defs><g clip-path="url(#c)"><rect width="64" height="64" fill="#7A4E33"/><rect width="64" height="25" fill="#E9DCC4"/><rect x="8" y="0" width="3.5" height="25" fill="#E8453C"/><rect x="11.5" y="0" width="3.5" height="25" fill="#F5B638"/><rect x="15" y="0" width="3.5" height="25" fill="#5DB05A"/><rect x="18.5" y="0" width="3.5" height="25" fill="#3D8BD4"/><rect x="44" y="8" width="11" height="8" rx="2" fill="#3A2A20"/><rect y="25" width="64" height="2" fill="#5B3823"/></g><circle cx="32" cy="38" r="15" fill="#2A211C" stroke="#CFC5B6" stroke-width="3"/><circle cx="32" cy="38" r="8.5" fill="#3E6C9E"/><circle cx="32" cy="38" r="4" fill="#1C2F45"/><circle cx="28.5" cy="34.5" r="2.4" fill="#fff" opacity=".75"/>`},
  file('youtube-2013','YouTube 2013',['youtube.com','youtu.be']),
  file('facebook-f','Classic f',['facebook.com']),
  file('google-2010','Google 2010',['google.com']),
  file('gmail-2013','Gmail 2013',['mail.google.com','gmail.com']),
  file('snoo','Snoo',['reddit.com']),
  file('rainbow-apple','Rainbow apple',['apple.com','icloud.com']),
  file('wikipedia-w','Wikipedia W',['wikipedia.org']),
  file('amazon','Amazon smile',['amazon.*']),
  file('github','Octocat',['github.com']),
  file('discord-2015','Discord 2015',['discord.com','discord.gg']),
  file('twitch-glitch','Glitch',['twitch.tv']),
  file('tumblr','Tumblr t',['tumblr.com']),
  file('yahoo-2009','Yahoo! 2009',['yahoo.com']),
 ];
 const byId=new Map(CLASSIC.map(c=>[c.id,c]));
 const urls=new Map();
 function svgURL(id){if(urls.has(id))return urls.get(id);const c=byId.get(id);if(!c)return null;const url=c.file||'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">${c.svg}</svg>`);urls.set(id,url);return url;}
 function host(url){try{return new URL(url).hostname.toLowerCase().replace(/^(www|m|mobile)\./,'');}catch{return '';}}
 // A pattern matches the host or any of its subdomains; 'amazon.*' matches amazon.com, amazon.de, amazon.com.tr…
 // The most specific match wins, so mail.google.com gets the envelope and not the Google g.
 function matches(h,pattern){if(pattern.endsWith('.*')){const base=pattern.slice(0,-2);return new RegExp('(^|\\.)'+base.replace(/\./g,'\\.')+'\\.(com|[a-z]{2})(\\.[a-z]{2})?$').test(h);}return h===pattern||h.endsWith('.'+pattern);}
 function forSite(url){const h=host(url);if(!h)return [];let best=0;const found=[];for(const c of CLASSIC)for(const p of c.sites)if(matches(h,p)){const score=p.length;if(score>best){best=score;found.length=0;}if(score===best&&!found.includes(c))found.push(c);}return found;}
 function valid(value){return typeof value==='string'&&(value===''||value==='site'||/^alt:[a-z0-9-]{1,40}$/.test(value)&&byId.has(value.slice(4))||/^sym:[a-z0-9-]{1,40}$/.test(value)||/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(value)&&value.length<=120000);}
 // What a bookmark (or a tab, which has no choice of its own) shows: {kind:'image',src} | {kind:'symbol',name} | null
 // (null = the site's own icon).
 function resolve(choice,url,classic){
  if(typeof choice==='string'&&choice.startsWith('alt:')){const src=svgURL(choice.slice(4));if(src)return {kind:'image',src,classic:true};}
  if(typeof choice==='string'&&choice.startsWith('sym:'))return {kind:'symbol',name:choice.slice(4)};
  if(typeof choice==='string'&&choice.startsWith('data:image/png;base64,'))return {kind:'image',src:choice};
  if(choice==='site')return null;
  if(classic){const c=forSite(url)[0];if(c)return {kind:'image',src:svgURL(c.id),classic:true};}
  return null;}
 const api={CLASSIC,svgURL,forSite,resolve,valid,host};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PrismBookmarkIcons=api;
 if(typeof document==='undefined'||typeof module!=='undefined')return;

 // ---- The picker: a small glass panel under the bookmark (sidebar) or the row that opened it (Settings, dialog). ----
 const t=s=>window.prismLocale?.t(s)||s;
 let open=null;
 function close(){if(!open)return;const was=open;open=null;was.panel.remove();document.removeEventListener('pointerdown',was.outside,true);window.removeEventListener('blur',was.blur);if(was.overlay){window.bookmarkIconPickerOpen=false;window.prismOverlay?.();}was.restore?.focus?.();}
 function option(label,content,selected,onPick){const b=document.createElement('button');b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',String(!!selected));b.title=label;b.setAttribute('aria-label',label);b.append(content);b.onclick=()=>{close();onPick();};return b;}
 function img(src){const i=document.createElement('img');i.alt='';i.draggable=false;i.src=src;return i;}
 function section(panel,title,items){if(!items.length)return;const h=document.createElement('div');h.className='bip-heading';h.textContent=t(title);const grid=document.createElement('div');grid.className='bip-grid';grid.append(...items);panel.append(h,grid);}
 window.prismBookmarkIconPicker=(id,anchor)=>{close();const b=state?.bookmarks?.find(x=>x.id===id);if(!b)return;
  anchor=anchor||document.querySelector(`[data-favorite-id="${CSS.escape(id)}"]`);
  const current=b.icon||'',classic=!!state.settings?.classicIcons,pick=icon=>act('bookmark-icon',{id,icon});
  const panel=document.createElement('div');panel.className='bookmark-icon-picker';panel.setAttribute('role','listbox');panel.setAttribute('aria-label',t('Bookmark icon')+' · '+b.title);
  const head=document.createElement('div');head.className='bip-title';head.textContent=t('Icon for')+' '+b.title;panel.append(head);
  const siteData=window.prismSiteImage?.(b.url)||{};const own=siteData.icon?img(siteData.icon):(()=>{const m=document.createElement('span');m.className='monogram';m.setAttribute('aria-hidden','true');m.textContent=(host(b.url)[0]||'P').toUpperCase();return m;})();
  const mine=forSite(b.url);
  section(panel,'This site',[option(t('Site icon'),own,current==='site'||current===''&&!(classic&&mine.length),()=>pick(classic?'site':'')),...mine.map(c=>option(t(c.name),img(svgURL(c.id)),current==='alt:'+c.id||current===''&&classic&&mine[0]===c,()=>pick('alt:'+c.id)))]);
  section(panel,'Classic icons',CLASSIC.filter(c=>!mine.includes(c)).map(c=>option(t(c.name),img(svgURL(c.id)),current==='alt:'+c.id,()=>pick('alt:'+c.id))));
  const symbols=(window.PRISM_FOLDER_SYMBOLS||[]).filter(n=>n!=='folder');
  if(window.spaceIcon)section(panel,'Symbols',symbols.map(n=>option(n,window.spaceIcon(n),current==='sym:'+n,()=>pick('sym:'+n))));
  const foot=document.createElement('div');foot.className='bip-actions';
  const file=document.createElement('button');file.type='button';file.className='secondary';file.textContent=t('Choose image…');file.onclick=()=>{close();act('bookmark-icon-file',id);};
  foot.append(file);if(current&&current!=='site'||current==='site'&&!classic){const reset=document.createElement('button');reset.type='button';reset.className='secondary';reset.textContent=t('Use site icon');reset.onclick=()=>{close();pick(classic?'site':'');};foot.append(reset);}
  panel.append(foot);
  panel.addEventListener('keydown',e=>{const items=[...panel.querySelectorAll('.bip-grid button')],i=items.indexOf(document.activeElement);
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
   else if(['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key)&&i>=0){e.preventDefault();const cols=getComputedStyle(document.activeElement.parentElement).gridTemplateColumns.split(' ').length||6,step={ArrowRight:1,ArrowLeft:-1,ArrowDown:cols,ArrowUp:-cols}[e.key];items[Math.max(0,Math.min(items.length-1,i+step))]?.focus();}});
  // In Edit Bookmark (a modal dialog) the panel opens inline under the Icon row; elsewhere it floats.
  const dialog=anchor?.closest?.('dialog[open]');if(dialog){panel.classList.add('inline');(anchor.closest('.dialog-icon-row')||anchor).after(panel);}else document.body.append(panel);
  // Placement: under the anchor, inside the window; in the main window it stays within the sidebar's width.
  if(!dialog){const r=anchor?.getBoundingClientRect?.()||{left:16,right:16,top:16,bottom:16,width:0},side=document.getElementById('sidebar')?.getBoundingClientRect?.();
  const inSidebar=!!(side&&anchor&&anchor.closest?.('#sidebar'));const width=Math.min(inSidebar?Math.max(220,side.width-16):280,innerWidth-16);
  panel.style.width=width+'px';const left=inSidebar?side.left+8:Math.max(8,Math.min(r.left,innerWidth-width-8));panel.style.left=left+'px';
  const h=panel.offsetHeight,below=innerHeight-r.bottom-8,top=below>=Math.min(h,320)?r.bottom+6:Math.max(8,r.top-6-h);panel.style.top=top+'px';panel.style.maxHeight=Math.max(200,innerHeight-top-8)+'px';}
  const inSidebar=!dialog&&!!anchor?.closest?.('#sidebar');
  const outside=e=>{if(!panel.contains(e.target))close();},blur=()=>close();
  open={panel,outside,blur,restore:document.activeElement,overlay:inSidebar};if(inSidebar){window.bookmarkIconPickerOpen=true;window.prismOverlay?.();}
  setTimeout(()=>{if(open?.panel===panel){document.addEventListener('pointerdown',outside,true);window.addEventListener('blur',blur);}});
  (panel.querySelector('[aria-selected=true]')||panel.querySelector('.bip-grid button'))?.focus();};
 window.prismCloseBookmarkIconPicker=close;
 window.prism?.onState?.(()=>{if(open&&!document.body.contains(open.panel))close();});

 // ---- Settings → Appearance → Bookmark icons: every Favorite and pinned bookmark with its icon, click to change. ----
 let listKey='';
 function renderList(){const host=document.querySelector('[data-bookmark-icons]');if(!host||!state)return;
  const items=[...state.bookmarks.filter(b=>b.favorite),...state.bookmarks.filter(b=>!b.favorite)].slice(0,200);
  const key=JSON.stringify([items.map(b=>[b.id,b.title,b.url,b.icon]),state.imageRevision,state.settings?.classicIcons,state.settings?.language]);if(key===listKey)return;listKey=key;
  host.replaceChildren();if(!items.length){const empty=document.createElement('p');empty.className='bip-empty';empty.textContent=t('Bookmarks you save appear here.');host.append(empty);return;}
  for(const b of items){const row=document.createElement('button');row.type='button';row.className='bip-row';row.dataset.bookmarkIcon=b.id;
   const badge=document.createElement('span');badge.className='bookmark-icon';badge.append(window.prismBookmarkSymbol?window.prismBookmarkSymbol(b):document.createTextNode(''));
   const name=document.createElement('span');name.className='bip-name';name.textContent=b.title;const where=document.createElement('small');where.textContent=(b.favorite?t('Favorites'):b.folder||t('Pinned'))+' · '+host_(b.url);name.append(where);
   const change=document.createElement('span');change.className='bip-change';change.textContent=t('Change');
   row.append(badge,name,change);row.onclick=()=>window.prismBookmarkIconPicker(b.id,row);host.append(row);}}
 const host_=url=>host(url);
 window.prism?.onState?.(()=>queueMicrotask(renderList));
 window.prismRenderBookmarkIcons=renderList;
})(typeof window!=='undefined'?window:globalThis);
