// Address bar in the sidebar (0.32, Settings → Appearance → Address bar). The toolbar's own buttons move into the
// sidebar, so their handlers and state stay as they are: back, forward and reload beside the window buttons and the
// address field where New tab was. The page tools (protection, bookmark, passwords, keep awake, extensions, split)
// move behind the Settings button at the foot of the sidebar (0.32.1): it opens a small glass menu with those tools
// and Settings at the bottom (0.69: named rows with their shortcut, not bare icons). Switching modes shows the tools flying down to it once. The page then
// reaches the top of the window (main.cjs toolbarTop()). A collapsed sidebar puts everything back in the toolbar.
(()=>{if(toolMode)return;
 const header=document.querySelector('main>header'),root=document.documentElement,t=key=>window.prismLocale?.t?.(key)||key;
 const dock=cls=>{const el=document.createElement('div');el.className='toolbar-dock '+cls;return el;};
 const nav=dock('dock-nav'),field=dock('dock-address'),tools=dock('dock-tools');tools.setAttribute('role','group');tools.setAttribute('aria-label','Page tools');
 // The Settings menu: the site it is about, the page tools, then Settings itself.
 const menu=document.createElement('div');menu.id='tools-menu';menu.hidden=true;menu.setAttribute('role','dialog');menu.setAttribute('aria-label','Page tools');
 const settingsRow=document.createElement('button');settingsRow.type='button';settingsRow.className='tools-settings';settingsRow.append(icon('settings'),Object.assign(document.createElement('span'),{textContent:'Settings'}),Object.assign(document.createElement('kbd'),{textContent:'⌘,'}));
 const site=Object.assign(document.createElement('div'),{className:'tools-site'});site.setAttribute('aria-hidden','true');menu.append(site,tools,Object.assign(document.createElement('div'),{className:'tools-separator'}),settingsRow);
 const gear=$('settings');gear.closest('.sidebar-bottom').append(menu);
 let order=[],placed=false,ready=false;
 function toSidebar(){order=[...header.children];const from=[...header.children].filter(el=>!el.matches('.nav,#sidebar-toggle,#address-form')&&el.matches('button')&&el.getClientRects().length).map(el=>({el,rect:el.getBoundingClientRect()}));
  nav.append($('sidebar-toggle'),header.querySelector('.nav'));field.append($('address-form'));tools.append(...header.children);
  document.querySelector('#sidebar .window-drag').append(nav);$('new').after(field);placed=true;gear.setAttribute('aria-haspopup','dialog');gear.setAttribute('aria-expanded','false');
  if(ready)requestAnimationFrame(()=>flyToGear(from));}
 function toToolbar(){closeMenu(false);header.append(...order);for(const el of [...tools.children])header.append(el);nav.remove();field.remove();placed=false;gear.removeAttribute('aria-haspopup');gear.removeAttribute('aria-expanded');}
 // Once, when the mode is switched on: copies of the toolbar icons glide from the top of the sidebar down into the
 // Settings button, which then glows briefly, and a short note says where they went.
 function flyToGear(from){const still=state?.settings.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;const g=gear.getBoundingClientRect(),side=$('sidebar').getBoundingClientRect();
  if(!still)from.forEach(({el,rect},i)=>{const ghost=el.cloneNode(true);ghost.removeAttribute('id');ghost.classList.add('tool-ghost');ghost.setAttribute('aria-hidden','true');const x=Math.min(side.right-36,side.left+40+i*30),y=14;
   Object.assign(ghost.style,{left:x+'px',top:y+'px',width:rect.width+'px',height:rect.height+'px'});document.body.append(ghost);
   const dx=g.left+g.width/2-(x+rect.width/2),dy=g.top+g.height/2-(y+rect.height/2);
   ghost.animate([{transform:'translate(0,0) scale(1)',opacity:0},{transform:'translate(0,0) scale(1)',opacity:1,offset:.12},{transform:`translate(${dx*.35}px,${dy*.55}px) scale(.9)`,opacity:1,offset:.5},{transform:`translate(${dx}px,${dy}px) scale(.35)`,opacity:0}],{duration:900,delay:i*55,easing:'cubic-bezier(.45,.05,.25,1)',fill:'forwards'}).finished.finally(()=>ghost.remove());});
  setTimeout(()=>{gear.classList.add('tools-arrived');setTimeout(()=>gear.classList.remove('tools-arrived'),1400);},still?0:900+from.length*55-200);
  const note=document.createElement('div');note.className='tools-note';note.setAttribute('role','status');note.textContent=t('Page tools are in Settings now');gear.closest('.sidebar-bottom').append(note);
  setTimeout(()=>note.classList.add('leaving'),still?3200:4200);setTimeout(()=>note.remove(),still?3500:4600);}
 // The tools are the toolbar's own icon buttons; in the menu each shows its name and, at the end, its shortcut (style.css).
 const NAMES={'blocker-shield':'Prism Shield','bookmark-current':'Add bookmark','fill-password':'Fill password',protect:'Keep awake',extensions:'Extensions','workspace-tools':'Split view'};
 // Each row shows the key the person has for it now (Settings → Keyboard), the same way the menu bar does.
 const KEYS={'bookmark-current':'bookmark',protect:'keep-awake'},mac=()=>!/^(win|linux)$/.test(root.dataset.platform||'');
 const keyOf=id=>id&&window.prismShortcutKeys?window.prismShortcutKeys.label(typeof state==='undefined'?null:state?.settings?.shortcuts,id,mac()):'';
 function nameTools(){const s=typeof state==='undefined'?null:state;let where='';try{const u=new URL(activeURL());if(/^https?:$/.test(u.protocol))where=u.hostname.replace(/^www\./,'');}catch{}site.textContent=where;site.hidden=!where;
  for(const b of tools.children){const name=NAMES[b.id];if(!name)continue;const on=b.id==='bookmark-current'&&b.classList.contains('is-bookmarked');b.dataset.name=t(on?'Bookmarked':name);
   const n=b.id==='blocker-shield'&&s?.blocking?.active?s.blocking.blocked:0;b.dataset.end=b.id==='blocker-shield'?(n?t('{n} blocked').replace('{n}',n):''):keyOf(KEYS[b.id])||b.title.match(/\(([^()]{2,5})\)$/)?.[1]||'';}
  settingsRow.querySelector('kbd').textContent=keyOf('settings');}
 let closing=null;
 function openMenu(){closing?.cancel();closing=null;nameTools();menu.hidden=false;gear.setAttribute('aria-expanded','true');gear.classList.add('selected');settingsRow.querySelector('span').textContent=t('Settings');menu.querySelector('button:not([disabled])')?.focus({focusVisible:false});}
 function closeMenu(focus=true){if(menu.hidden)return;if(closing)return;gear.setAttribute('aria-expanded','false');gear.classList.remove('selected');if(focus)gear.focus({focusVisible:false});
  if(document.documentElement.dataset.motion==='reduced'||document.hidden){menu.hidden=true;return;}
  const leave=closing=menu.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(4px) scale(.94)'}],{duration:110,easing:window.prismMotion?.close||'ease-in',fill:'forwards'});leave.finished.then(()=>{if(closing!==leave)return;closing=null;menu.hidden=true;leave.cancel();},()=>{});}
 // In this mode the Settings button opens the menu instead of Settings; it runs before the button's own handler.
 gear.parentElement.addEventListener('click',e=>{if(!placed||!e.target.closest('#settings'))return;e.stopPropagation();e.preventDefault();menu.hidden||closing?openMenu():closeMenu();},true);
 settingsRow.onclick=()=>{closeMenu(false);openPanel('general');};
 // Tools that open something close the menu; bookmark and keep awake stay so you can see them change.
 tools.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!['bookmark-current','protect'].includes(b.id))setTimeout(()=>closeMenu(false),0);});
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!e.target.closest('#settings'))closeMenu(false);});
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();closeMenu();return;}if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  const rows=[...menu.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length),i=rows.indexOf(document.activeElement);e.preventDefault();rows[(i+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length]?.focus();});
 window.addEventListener('blur',()=>closeMenu(false));
 // The narrow field shows the site; the full address comes back while you edit it. With Simple addresses (0.35,
 // Settings → Appearance) the field shows only the site's name, above the page too.
 const simple=()=>state?.settings?.simpleAddress!==false;
 function host(url,bare=simple()){if(PrismUI.ownPage(url))return PrismUI.addressText(url);try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.hostname.replace(/^www\./,'')+(!bare&&u.pathname.length>1?u.pathname:''):url;}catch{return url||'';}}
 const activeURL=()=>state?.tabs.find(t=>t.id===state.activeId)?.url||'';
 function show(){const input=$('address');if(!(placed||simple())||document.activeElement===input)return;input.value=host(activeURL());input.title=PrismUI.ownPage(activeURL())?'':activeURL();}
 $('address').addEventListener('focus',()=>{const url=activeURL();if((placed||simple())&&url&&!PrismUI.ownPage(url)&&$('address').value===host(url)){$('address').value=url;requestAnimationFrame(()=>$('address').select());}},true);
 $('address').addEventListener('blur',()=>setTimeout(show,0));
 // Right-click in the address field (0.37): Paste and Go first, then the usual editing commands.
 $('address').addEventListener('contextmenu',e=>{e.preventDefault();$('address').focus();act('address-menu');});
 window.prism.onState(s=>{const want=s.settings.compactMode||s.settings.addressBar==='sidebar'&&!s.settings.sidebarCollapsed;if(want!==placed){if(suggestionsOpen)dismissSuggestions();if(want)toSidebar();else toToolbar();}root.dataset.address=placed?'sidebar':'top';show();if(!menu.hidden&&!closing)nameTools();ready=true;});
 window.addressInSidebar=()=>placed;
})();
