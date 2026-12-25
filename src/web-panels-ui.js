// Web panels (0.70, web-panels.cjs): round icons at the foot of the sidebar, one per panel, shown only once a panel has
// been added (sidebar right-click → Web Panels). A click opens the panel beside the page, a second click closes it;
// right-click has Reload, Open as Tab, Keep Loaded and Remove. The docked panel uses the side panel's header
// (side-panel-ui.js), which gets a ⋯ button here for the same menu.
(()=>{if(new URLSearchParams(location.search).has('tool'))return;
 const bottom=document.querySelector('#sidebar .sidebar-bottom'),utilities=bottom?.querySelector('.utilities');if(!bottom||!utilities)return;
 const t=key=>window.prismLocale?.t?.(key)||key;
 iconPaths.more??='M5 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0 M10.8 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0 M16.6 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0';
 const strip=document.createElement('div');strip.className='web-panel-strip';strip.setAttribute('role','toolbar');strip.setAttribute('aria-label','Web panels');strip.hidden=true;utilities.before(strip);
 const add=document.createElement('button');add.type='button';add.className='web-panel-add';add.append(icon('plus'));add.onclick=()=>act('web-panel',{command:'add-menu'});
 // Drawn marks for the suggested panels; other panels show the site's own icon, or its first letter.
 const svg=s=>{const box=document.createElement('span');box.className='web-panel-art';box.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+s+'</svg>';return box;};
 const ART={
  whatsapp:()=>svg('<circle cx="12" cy="12" r="11" fill="#25d366"/><path d="M12 5.6a6.4 6.4 0 0 0-5.5 9.7l-.9 3.1 3.2-.8A6.4 6.4 0 1 0 12 5.6Z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M9.6 9.3c.3 1.9 1.9 3.6 3.9 4.3l.9-.9 1.2.6-.4 1.2c-2.8.1-5.6-2.6-5.7-5.4l1.1-.5.6 1.2Z" fill="#fff"/>'),
  spotify:()=>svg('<circle cx="12" cy="12" r="11" fill="#1db954"/><path d="M6.6 9.4c3.7-1.1 7.6-.8 10.9 1M7.2 12.4c3-.8 6.1-.5 8.7.9M7.8 15.2c2.4-.6 4.6-.4 6.6.7" fill="none" stroke="#111" stroke-width="1.6" stroke-linecap="round"/>'),
  calendar:()=>svg('<rect x="2.5" y="3" width="19" height="18.5" rx="4.5" fill="#fff" stroke="rgb(0 0 0/.12)" stroke-width=".6"/><path d="M2.5 7.5a4.5 4.5 0 0 1 4.5-4.5h10a4.5 4.5 0 0 1 4.5 4.5v1H2.5Z" fill="#ea4335"/><text x="12" y="18.2" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,sans-serif" font-size="9" font-weight="600" fill="#1c1c1e">'+new Date().getDate()+'</text>')};
 function art(p){if(ART[p.id]&&p.preset)return ART[p.id]();const box=document.createElement('span');box.className='web-panel-art';const src=typeof siteImage==='function'?siteImage(p.url).icon:'';
  const letter=()=>{box.replaceChildren(Object.assign(document.createElement('b'),{textContent:(p.name||'?').slice(0,1).toUpperCase()}));};
  if(src){const img=document.createElement('img');img.alt='';img.draggable=false;img.onerror=letter;img.src=src;box.append(img);}else letter();return box;}
 window.prismWebPanelArt=p=>art({...p,preset:!!ART[p.id]});
 let key='';
 window.prism.onState(s=>{const list=s.webPanels||[];const next=JSON.stringify([list,s.settings.language,list.map(p=>ART[p.id]&&p.preset?'':typeof siteImage==='function'?siteImage(p.url).icon||'':''),new Date().getDate()]);if(next===key)return;key=next;
  strip.hidden=!list.length;if(!list.length){strip.replaceChildren();return;}
  strip.replaceChildren(...list.map(p=>{const b=document.createElement('button');b.type='button';b.className='web-panel-button';b.dataset.panel=p.id;b.append(art(p));
   b.title=p.name;b.setAttribute('aria-label',p.name);b.setAttribute('aria-pressed',String(p.open));b.classList.toggle('loaded',p.loaded&&!p.open);b.classList.toggle('audible',!!p.audible);
   b.onclick=()=>act('web-panel',{command:'toggle',id:p.id});b.oncontextmenu=e=>{e.preventDefault();act('web-panel',{command:'menu',id:p.id});};
   // Drag an icon onto another to put it before that one.
   b.draggable=true;b.ondragstart=e=>{e.dataTransfer.setData('application/x-prism-panel',p.id);e.dataTransfer.effectAllowed='move';};
   b.ondragover=e=>{if(e.dataTransfer.types.includes('application/x-prism-panel')){e.preventDefault();b.classList.add('drop');}};b.ondragleave=()=>b.classList.remove('drop');
   b.ondrop=e=>{b.classList.remove('drop');const id=e.dataTransfer.getData('application/x-prism-panel');if(id&&id!==p.id){e.preventDefault();act('web-panel',{command:'move',id,beforeId:p.id});}};
   return b;}),add);
  add.title=t('Add a web panel');add.setAttribute('aria-label',add.title);});
 // The docked panel's header: ⋯ for the panel's menu (only for web panels; extensions keep their header as it was).
 const head=document.querySelector('#side-panel .side-panel-head'),close=$('side-panel-close');
 if(head&&close){const more=document.createElement('button');more.type='button';more.id='side-panel-more';more.className='icon-button';more.hidden=true;more.append(icon('more'));close.before(more);let id='';
  more.onclick=()=>{if(id)act('web-panel',{command:'menu',id});};
  window.prism.onState(s=>{const sp=s.sidePanel;id=sp?.kind==='web'?sp.id:'';more.hidden=!id;more.title=t('Panel options');more.setAttribute('aria-label',more.title);document.getElementById('side-panel')?.classList.toggle('is-web-panel',!!id);});}
})();
