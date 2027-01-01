(() => {
 const nav=document.querySelector('#prefs-nav'),content=document.querySelector('#prefs-content'),search=document.querySelector('#prefs-search'),results=document.querySelector('#prefs-search-results');
 if(!nav||!content||!search||!results)return;
 const groups=[
  {name:'Personal',sections:['profile','appearance','design','workspace']},
  {name:'Browsing',sections:['downloads','extensions','history']},
  {name:'Privacy & security',sections:['passwords','autofill','permissions','blocking','private','imports']},
  {name:'Intelligence',sections:['ai','page-assistant']},
  {name:'System',sections:['performance','updates']}
 ];
 const buttons=[...nav.querySelectorAll(':scope > button[data-section]')],groupFor=new Map();
 for(const group of groups){const wrapper=document.createElement('div');wrapper.className='prefs-nav-group';wrapper.dataset.group=group.name.toLowerCase().replace(/[^a-z]+/g,'-');const heading=document.createElement('div');heading.className='prefs-nav-heading';heading.textContent=group.name;wrapper.append(heading);group.wrapper=wrapper;group.sections.forEach(section=>groupFor.set(section,group));}
 for(const button of buttons){const group=groupFor.get(button.dataset.section)||groups.at(-1);group.wrapper.append(button);}
 for(const group of groups)if(group.wrapper.querySelector('button'))nav.append(group.wrapper);
 const searchIcon=document.createElement('span');searchIcon.setAttribute('aria-hidden','true');searchIcon.append(icon('search'));nav.querySelector('.prefs-search').replaceChildren(searchIcon,search);

 // Hidden panes have no layout, so innerText collapses labels and option lists together; read text nodes individually instead.
 function textParts(root){const parts=[],walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);for(let node;(node=walker.nextNode());){const text=node.nodeValue.replace(/\s+/g,' ').trim(),parent=node.parentElement;if(!text||parent.closest('script,style,textarea,.pane-hero'))continue;parts.push({text,option:!!parent.closest('select,option'),small:!!parent.closest('small,.gloss')});}return parts;}
 const t=key=>(window.prismLocale?.t||(k=>k))(key);
 // Other names for a setting, and how a typed word matches (settings-words.js).
 const words=window.PrismSettingsWords,fold=words.fold;
 const navButton=pane=>nav.querySelector(`button[data-section="${pane}"]`);
 const paneLabel=pane=>navButton(pane.dataset.pane)?.textContent.trim()||pane.querySelector('h2')?.textContent.trim()||pane.dataset.pane;

 // Each pane opens with a header in the macOS System Settings manner (0.51): the pane's own icon and name, as in the
 // sidebar, and what it is for. A pane's old catchy heading ("Room for two") stays as the heading of its first group.
 function hero(pane){if(pane.querySelector(':scope>.pane-hero'))return;const button=navButton(pane.dataset.pane);if(!button)return;
  const box=document.createElement('div');box.className='pane-hero';const tile=document.createElement('span');tile.className='pane-hero-tile';tile.style.setProperty('--tile',getComputedStyle(button).getPropertyValue('--tile')||'#8e8e93');const glyph=button.querySelector('svg');if(glyph)tile.append(glyph.cloneNode(true));
  const text=document.createElement('div');const title=document.createElement('h2');title.className='pane-hero-title';title.textContent=button.textContent.trim();text.append(title);
  // The pane's first heading and description may sit in a toolbar with buttons; only those two move.
  const old=[...pane.querySelectorAll('h2:not(.pane-hero-title)')].find(h=>!h.closest('details,.settings-group,.info-card'))||null,about=pane.querySelector(':scope>.section-description,:scope>.section-toolbar .section-description,:scope>.section-toolbar>div>.section-description,:scope>.section-toolbar>div>p');
  if(about){const p=document.createElement('p');p.textContent=about.textContent;text.append(p);about.classList.add('moved-to-hero');}
  if(old){const a=fold(old.textContent.trim()),b=fold(title.textContent);if(a.includes(b)||b.includes(a))old.classList.add('moved-to-hero');else old.classList.add('pane-subtitle');}
  box.append(tile,text);pane.prepend(box);}
 function heroes(){for(const pane of content.querySelectorAll(':scope>section[data-pane]'))hero(pane);}
 heroes();setTimeout(heroes,0);
 new MutationObserver(records=>{for(const r of records){const pane=r.target;if(pane.matches?.('section[data-pane]')&&!pane.hidden)hero(pane);}}).observe(content,{attributes:true,attributeFilter:['hidden'],subtree:true});
 // Nav labels change with the language; keep the headers in step.
 new MutationObserver(()=>{for(const box of content.querySelectorAll('.pane-hero')){const pane=box.parentElement,label=navButton(pane.dataset.pane)?.textContent.trim();const h=box.querySelector('h2');if(label&&h.textContent!==label)h.textContent=label;}}).observe(nav,{subtree:true,characterData:true,childList:true});

 // Search (0.51): words in any order, accents and Turkish letters folded; results are grouped by pane in cards like
 // the panes themselves, with the setting's description under its name; the sidebar stays and shows only the panes
 // with results. ↑ ↓ move through results, Return opens one, Esc clears.
 function settingTargets(){return [...content.querySelectorAll(':scope>section[data-pane]')].flatMap(pane=>{
  const paneName=paneLabel(pane);
  return [...pane.querySelectorAll('.setting-row,.info-card,.manager-card,h2:not(.moved-to-hero):not(.pane-hero-title),h3,[data-settings-search]')].map(target=>{const parts=textParts(target),label=parts.find(w=>!w.option&&!w.small)?.text||'',detail=parts.find(w=>w.small)?.text||'';
   return {pane:pane.dataset.pane,target,paneName,title:label,detail,text:parts.map(w=>w.text).join(' ')};}).filter(x=>x.text.length>1&&x.title);
 });}
 function mark(el,text,tokens){const f=fold(text);let ranges=[];for(const k of tokens){let i=f.indexOf(k);if(k.length<=3)while(i>0&&/[\p{L}\p{N}]/u.test(f[i-1]))i=f.indexOf(k,i+1);if(i>=0)ranges.push([i,i+k.length]);}ranges.sort((a,b)=>a[0]-b[0]);let at=0;
  for(const [x,y] of ranges){if(x<at)continue;el.append(document.createTextNode(text.slice(at,x)));const m=document.createElement('mark');m.textContent=text.slice(x,y);el.append(m);at=y;}el.append(document.createTextNode(text.slice(at)));}
 const clear=document.createElement('button');clear.type='button';clear.className='prefs-search-clear';clear.setAttribute('aria-label',t('Clear search'));clear.tabIndex=-1;clear.hidden=true;clear.append(icon('close'));
 clear.addEventListener('mousedown',event=>event.preventDefault());clear.onclick=()=>{search.value='';updateSearch();search.focus();};nav.querySelector('.prefs-search').append(clear);
 function updateSearch(){
  const raw=search.value.trim(),query=fold(raw),tokens=query.split(/\s+/).filter(Boolean);clear.hidden=!raw;
  for(const el of [nav,content]){if(query)el.dataset.searching='true';else delete el.dataset.searching;}
  for(const b of nav.querySelectorAll('button[data-section]'))b.classList.remove('search-hit');
  results.replaceChildren();results.hidden=!query;
  if(!query)return;content.scrollTop=0;
  // A setting matches on its own words; a pane whose name matches appears once, as the pane, not as every row in it.
  const score=item=>{const title=fold(item.title);if(!tokens.every(k=>words.has(item.text,k)))return words.target(item.target,tokens)?42:0;
   return (title.startsWith(query)?60:title.split(/[\s&·,/-]+/).some(w=>w.startsWith(tokens[0]))?45:tokens.every(k=>words.has(title,k))?35:10)+(item.title.length<=60?2:0);};
  const panes=[...content.querySelectorAll(':scope>section[data-pane]')].filter(pane=>navButton(pane.dataset.pane)&&(tokens.every(k=>words.has(paneLabel(pane),k))||words.pane(pane.dataset.pane,tokens))).map((pane,index)=>({pane:pane.dataset.pane,target:pane,paneName:paneLabel(pane),title:paneLabel(pane),detail:pane.querySelector('.pane-hero p')?.textContent||'',index:-1-index,score:fold(paneLabel(pane)).startsWith(query)?70:tokens.every(k=>words.has(paneLabel(pane),k))?55:40,whole:true}));
  const matches=[...panes,...settingTargets().map((item,index)=>({...item,index,score:score(item)})).filter(x=>x.score>0)].sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,50);
  if(!matches.length){const empty=document.createElement('div');empty.className='settings-search-empty';const glyph=icon('search');const strong=document.createElement('strong');strong.textContent=t('No Results');const small=document.createElement('p');small.textContent=`${t('No matching settings')} · “${raw}”`;empty.append(glyph,strong,small);results.append(empty);return;}
  // Group by pane, panes in order of their best result.
  const order=[],byPane=new Map();for(const m of matches){if(!byPane.has(m.pane)){byPane.set(m.pane,[]);order.push(m.pane);}byPane.get(m.pane).push(m);}
  for(const pane of order){navButton(pane)?.classList.add('search-hit');const group=document.createElement('section');group.className='settings-search-group';
   const head=document.createElement('h3');const button=navButton(pane),tile=document.createElement('span');tile.className='pane-hero-tile small';if(button){tile.style.setProperty('--tile',getComputedStyle(button).getPropertyValue('--tile')||'#8e8e93');const g=button.querySelector('svg');if(g)tile.append(g.cloneNode(true));}
   head.append(tile,document.createTextNode(window.prismPrefsPath?.(pane,byPane.get(pane)[0].paneName)||byPane.get(pane)[0].paneName));group.append(head);const card=document.createElement('div');card.className='settings-search-card';
   const seen=new Set();for(const match of byPane.get(pane)){const key=match.title+'\n'+match.detail;if(seen.has(key))continue;seen.add(key);
    const row=document.createElement('button');row.type='button';row.className='settings-search-result';const text=document.createElement('span');const title=document.createElement('strong');const words=match.title.split(' ');mark(title,words.length>14?words.slice(0,14).join(' ')+'…':match.title,tokens);text.append(title);
    if(match.detail&&match.detail!==match.title){const small=document.createElement('small');mark(small,match.detail.length>140?match.detail.slice(0,140)+'…':match.detail,tokens);text.append(small);}
    const chevron=document.createElement('span');chevron.className='settings-search-chevron';chevron.setAttribute('aria-hidden','true');chevron.append(icon('forward'));row.append(text,chevron);
    row.onclick=()=>{const target=match.target;search.value='';updateSearch();openPanel(match.pane);if(match.whole)return;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!target.isConnected)return;const fold=target.closest('details.prefs-advanced');if(fold)fold.open=true;target.scrollIntoView({block:'center',behavior:state?.settings?.reduceMotion?'auto':'smooth'});target.classList.remove('search-flash');void target.offsetWidth;target.classList.add('search-flash');(target.matches('input,select,textarea')?target:target.querySelector('.segmented [aria-checked=true],input:not([type=hidden]):not([aria-hidden=true]),select:not([aria-hidden=true]),textarea,button:not(.info-button)'))?.focus({preventScroll:true});setTimeout(()=>target.classList.remove('search-flash'),1600);}));};
    row.addEventListener('keydown',event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();move(row,event.key==='ArrowDown'?1:-1);}else if(event.key==='Escape'){event.stopPropagation();search.value='';updateSearch();search.focus();}});
    card.append(row);}
   group.append(card);results.append(group);}
 }
 function move(from,step){const rows=[...results.querySelectorAll('.settings-search-result')];const i=rows.indexOf(from)+step;if(i<0){search.focus();return;}rows[Math.min(rows.length-1,i)]?.focus();}
 nav.addEventListener('click',event=>{if(event.target.closest('button[data-section]')&&search.value){search.value='';updateSearch();}},true);
 search.addEventListener('input',updateSearch);
 search.addEventListener('keydown',event=>{if(event.key==='Escape'){if(search.value){search.value='';updateSearch();}else search.blur();event.stopPropagation();}else if(event.key==='Enter'){results.querySelector('.settings-search-result')?.click();}else if(event.key==='ArrowDown'){event.preventDefault();results.querySelector('.settings-search-result')?.focus();}});
 // ⌘F, or just starting to type while nothing editable has focus, goes to the search field, as in System Settings.
 document.addEventListener('keydown',event=>{const prefs=document.getElementById('preferences');if(!prefs||prefs.hidden||prefs.dataset.mode!=='settings')return;const el=document.activeElement,editable=el&&(el.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  if((event.metaKey||event.ctrlKey)&&!event.altKey&&event.key.toLowerCase()==='f'){event.preventDefault();search.focus();search.select();return;}
  if(!editable&&!event.metaKey&&!event.ctrlKey&&!event.altKey&&event.key.length===1&&/\S/.test(event.key)){search.focus();}},true);
 // Font warm-up (0.51): on macOS the first frame of a fresh Settings page spent about 2 s finding system fonts (each
 // size, weight and fallback symbol is looked up once per page process). While the page is still unseen, every pane
 // is laid out once, invisibly, so those lookups happen before Settings is shown.
 function warmFonts(){const prefs=document.getElementById('preferences');if(!prefs||!prefs.hidden)return;const t0=performance.now();
  const panes=[...content.querySelectorAll(':scope>section[data-pane]')],was=panes.map(p=>p.hidden),mode=prefs.dataset.mode,style=prefs.getAttribute('style');
  prefs.dataset.mode='settings';prefs.style.cssText+=';visibility:hidden;position:fixed;left:0;top:0;width:900px;height:640px;pointer-events:none';prefs.hidden=false;panes.forEach(p=>p.hidden=false);
  try{void prefs.offsetHeight;for(const pane of panes)void pane.getBoundingClientRect();}finally{panes.forEach((p,i)=>p.hidden=was[i]);prefs.hidden=true;if(mode===undefined)delete prefs.dataset.mode;else prefs.dataset.mode=mode;if(style===null)prefs.removeAttribute('style');else prefs.setAttribute('style',style);}
  window.prismFontWarmMs=Math.round(performance.now()-t0);}
 if(document.documentElement.dataset.tool==='panel'){if(document.readyState==='complete')setTimeout(warmFonts,0);else window.addEventListener('load',()=>setTimeout(warmFonts,0),{once:true});}
 document.querySelector('#appearance-design-link')?.addEventListener('click',event=>{event.preventDefault();openPanel('design');});
})();
