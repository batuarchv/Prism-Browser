// Browser basics in the window (0.1 Beta, essentials.cjs). Loaded last, after everything else has built its part.
//  · A tab that plays sound shows a speaker between its name and its close button; a click mutes or unmutes it
//    without choosing the tab. A page whose sound Prism is holding back shows the crossed speaker.
//  · A page on this Mac shows a file icon and its name in the address field (the full path while you edit it), and a
//    source view shows "Source of example.com/page".
//  · A file dropped on Prism's own parts of the window opens in a new tab.
//  · Settings → Privacy → Site permissions gets the two switches (pop-ups, sound), and Settings → General gets the
//    Bookmarks tab: every bookmark by group, with search, edit in place, remove and export.
(() => {
 if(!window.prism?.onState)return;
 {const link=document.createElement('link');link.rel='stylesheet';link.href='essentials.css';document.head.append(link);}
 const tool=new URLSearchParams(location.search).has('tool'),t=key=>window.prismLocale?.t?.(key)||key,$=id=>document.getElementById(id);
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 let s=null;const activeTab=()=>s?.tabs.find(x=>x.id===s.activeId)||null;
 const sourceOf=url=>{try{const u=new URL(String(url).replace(/^view-source:/i,''));const rest=(u.pathname+u.search).replace(/\/$/,'');return u.host.replace(/^www\./,'')+(rest.length>1?rest.slice(0,80):'');}catch{return '';}};
 const isSource=url=>/^view-source:/i.test(String(url||''));
 // What the site popover says about the connection when it is not simply secure (site-controls-ui.js asks).
 window.prismConnection=info=>{const tab=activeTab();if(tab?.unverified)return 'Connection isn’t verified';if(info?.secure)return '';return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(info?.host||'')?'Local page':'Connection isn’t secure';};

 if(!tool){
  // ---- Tabs: the speaker
  const heard=new Map();let later=0;
  function speaker(row,tab){
   let b=row.querySelector(':scope>.tab-sound');const now=Date.now();if(tab.sound)heard.set(tab.id,now);
   const quiet=!!(tab.muted||tab.held&&tab.sound),wanted=tab.sound||tab.muted||now-(heard.get(tab.id)||0)<2000;
   if(!wanted){b?.remove();heard.delete(tab.id);return;}
   if(!tab.sound&&!tab.muted){clearTimeout(later);later=setTimeout(decorate,2100);}
   if(!b){b=el('button','tab-sound');b.type='button';b.onpointerdown=e=>e.stopPropagation();b.onclick=e=>{e.stopPropagation();window.prism.action('tab-mute',Number(row.dataset.tabId)).catch(()=>{});};(row.querySelector(':scope>.tab-close')||row.lastChild).before(b);}
   const key=(quiet?'muted':'on')+'|'+s.settings.language+'|'+tab.title;if(b.dataset.key===key)return;b.dataset.key=key;b.dataset.state=quiet?'muted':'on';
   b.replaceChildren(icon(quiet?'speakerMuted':'speaker'));b.title=t(quiet?'Unmute tab':'Mute tab');b.setAttribute('aria-label',b.title+' · '+tab.title);b.setAttribute('aria-pressed',String(quiet));}
  // A favorite's page that plays shows a small sign on its tile; it is muted from the tile's menu like any tab.
  function sign(tile,tab){let mark=tile.querySelector(':scope>.favorite-sound');const on=!!tab&&(tab.sound||tab.muted);if(!on){mark?.remove();return;}
   const quiet=!!(tab.muted||tab.held);if(!mark){mark=el('span','favorite-sound');mark.setAttribute('aria-hidden','true');tile.append(mark);}
   if(mark.dataset.state!==(quiet?'muted':'on')){mark.dataset.state=quiet?'muted':'on';mark.replaceChildren(icon(quiet?'speakerMuted':'speaker'));}}
  function decorate(){if(!s)return;const byId=new Map(s.tabs.map(x=>[String(x.id),x]));
   for(const row of document.querySelectorAll('#tabs .tab[data-tab-id]')){const tab=byId.get(row.dataset.tabId);if(!tab)continue;speaker(row,tab);
    // A page on this Mac and a source view carry their own sign where a site's icon would be.
    const kind=tab.file?'file':isSource(tab.url)?'source':'',badge=kind&&!tab.loading&&row.querySelector('.tab-icon');if(badge&&badge.dataset.basics!==kind){badge.dataset.basics=kind;badge.replaceChildren(icon(kind));}}
   for(const tile of document.querySelectorAll('.favorite[data-favorite-id]'))sign(tile,s.tabs.find(x=>x.favoriteId===tile.dataset.favoriteId));}
  const tabs=$('tabs');if(tabs)new MutationObserver(()=>requestAnimationFrame(decorate)).observe(tabs,{childList:true});

  // ---- Address field and site button for pages that are not web pages
  const field=$('address'),site=$('protocol');
  const special=()=>{const tab=activeTab();return tab?.file?{kind:'file',tab}:isSource(tab?.url)?{kind:'source',tab}:tab?.unverified?{kind:'unverified',tab}:null;};
  function address(){if(!field||!site||!s)return;const now=special();document.documentElement.toggleAttribute('data-local-page',!!now&&now.kind!=='unverified');
   // Back on an ordinary page, the button is what site-controls-ui.js would have drawn (it only redraws on a change it knows).
   if(!now){if(site.dataset.basics){delete site.dataset.basics;const tab=activeTab(),url=tab?.url||'',web=/^https?:/.test(url);site.disabled=!web;site.replaceChildren(icon(web&&tab?.failed?'globe':web&&url.startsWith('https:')?'lock':'search'));site.title=web?t('Site settings'):'';}return;}
   const {kind,tab}=now,want=kind+'|'+s.settings.language;
   if(kind==='unverified'){if(!tab.failed){site.replaceChildren(icon('globe'));site.dataset.basics=want;}return;}
   site.replaceChildren(icon(kind==='file'?'file':'source'));site.dataset.basics=want;site.disabled=kind!=='file';site.title=kind==='file'?t('Page on this Mac'):'';
   if(document.activeElement===field)return;const shown=kind==='file'?tab.file.name:t('Source of {page}').replace('{page}',sourceOf(tab.url));
   if(field.value!==shown)field.value=shown;field.title=kind==='file'?tab.file.path:tab.url;}
  if(field){field.addEventListener('focus',()=>{const now=special();if(!now||now.kind==='unverified')return;const full=now.kind==='file'?now.tab.file.path:now.tab.url;setTimeout(()=>{if(document.activeElement!==field)return;field.value=full;field.select();},0);});
   field.addEventListener('blur',()=>setTimeout(address,10));}

  // ---- A file dropped on the sidebar or the toolbar opens in a new tab. (A page takes its own drops.)
  const hasFiles=e=>[...(e.dataTransfer?.types||[])].includes('Files');
  addEventListener('dragover',e=>{if(hasFiles(e)){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
  addEventListener('drop',e=>{if(!hasFiles(e))return;e.preventDefault();const paths=[...e.dataTransfer.files].map(f=>window.prism.filePath?.(f)||'').filter(Boolean);if(paths.length)act('open-dropped',{paths});});

  window.prism.onState(next=>{s=next;requestAnimationFrame(()=>{decorate();address();});});
  return;
 }

 // ================= Settings =================
 const content=document.querySelector('#prefs-content');if(!content)return;
 const paneOf=id=>content.querySelector(`:scope>section[data-pane="${id}"]`);

 // ---- Privacy → Site permissions: the two switches, above the device switch.
 {const pane=paneOf('permissions');if(pane){
  const row=(name,help,key)=>{const label=el('label','setting-row'),text=el('span',null,name),input=el('input');text.append(el('small',null,help));input.type='checkbox';input.setAttribute('role','switch');input.dataset.setting=key;input.setAttribute('aria-label',name);
   input.onchange=()=>act('set-setting',{key,value:input.checked});label.append(text,input);label.dataset.search=name.toLowerCase();return label;};
  const group=el('div','settings-group');
  group.append(row('Block pop-ups','Stops windows that open without a click. You can allow a site from its site settings.','blockPopups'),row('Block auto-play sound','Videos can play silently until you click. Video sites such as YouTube are allowed.','blockAutoplay'));
  const first=pane.querySelector(':scope>.settings-group');if(first)first.before(group);else pane.append(group);}}

 // ---- Settings → General → Bookmarks
 const pane=paneOf('bookmarks');if(!pane)return;
 pane.classList.add('bookmarks-pane');
 const search=el('input');search.type='search';search.id='bookmarks-search';
 const exportButton=el('button','secondary','Export…');exportButton.type='button';exportButton.onclick=()=>act('bookmarks-export');
 const bar=el('div','credential-toolbar history-toolbar');bar.append(search,exportButton);
 const list=el('div','bookmark-groups');pane.append(bar,list);
 let editing=null,key='',lib={bookmarks:[],folders:[]},asking=0;
 // Settings is not sent the bookmarks with every state, so the tab asks for them when it shows and when something changes.
 const load=()=>{clearTimeout(asking);asking=setTimeout(async()=>{if(pane.hidden)return;const got=await window.prism.action('bookmarks-list').catch(()=>null);if(got?.bookmarks){lib=got;refresh();}},60);};
 const place=b=>{try{const u=new URL(b.url);const rest=(u.pathname+u.search).replace(/\/$/,'');return u.host.replace(/^www\./,'')+(rest.length>1?rest:'');}catch{return b.url;}};
 const groupsOf=(bookmarks,folders)=>{const out=[],fav=bookmarks.filter(b=>b.favorite),pinned=bookmarks.filter(b=>!b.favorite&&!b.folder);if(fav.length)out.push(['Favorites',fav,true]);if(pinned.length)out.push(['Pinned',pinned,true]);
  for(const folder of [...new Set([...(folders||[]),...bookmarks.map(b=>b.folder).filter(Boolean)])]){const items=bookmarks.filter(b=>!b.favorite&&b.folder===folder);if(items.length)out.push([folder,items,false]);}return out;};
 function iconButton(name,label,run){const b=el('button','bookmark-tool');b.type='button';b.append(icon(name));b.title=t(label);b.setAttribute('aria-label',t(label));b.onclick=e=>{e.stopPropagation();run();};return b;}
 function form(b){
  const box=el('form','bookmark-edit'),field=(label,input)=>{const l=el('label','setting-row'),name=el('span',null,t(label));input.setAttribute('aria-label',t(label));l.append(name,input);return l;};
  const title=el('input');title.value=b.title||'';title.maxLength=200;title.required=true;const url=el('input');url.type='url';url.value=b.url;url.required=true;url.spellcheck=false;
  const where=el('select');for(const [value,text] of [['favorites',t('Favorites')],['pinned',t('Pinned')],...(lib.folders||[]).map(f=>['folder:'+f,f])]){const o=el('option',null,text);o.value=value;o.selected=value===(b.favorite?'favorites':b.folder?'folder:'+b.folder:'pinned');where.append(o);}
  const save=el('button','primary',t('Save'));save.type='submit';const actions=el('div','setting-row bookmark-edit-actions');actions.append(save);
  box.append(field('Name',title),field('Address',url),field('Folder',where),actions);
  box.onsubmit=async e=>{e.preventDefault();const to=where.value,address=url.value.trim();if(!/^https?:\/\//i.test(address)){url.focus();return;}editing=null;
   await act('save-bookmark',{...b,title:title.value.trim()||address,url:address,favorite:to==='favorites',folder:to.startsWith('folder:')?to.slice(7):''});key='';load();};
  box.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();editing=null;key='';refresh();}};
  requestAnimationFrame(()=>{title.focus();title.select();});return box;}
 function rowOf(b){
  if(editing===b.id)return form(b);
  const row=el('article','list-row bookmark-item'),mark=el('span','list-mark bookmark-mark'),text=el('div','list-text openable'),open=()=>{closePanel();act('open-bookmark',b.id);};
  mark.setAttribute('aria-hidden','true');try{mark.append((window.prismBookmarkSymbol||(x=>symbol(x.url,x.title)))(b));}catch{mark.textContent=(place(b)[0]||'?').toUpperCase();}
  const name=el('strong',null,b.title||place(b)),where=el('p',null,place(b));name.title=b.url;text.append(name,where);text.tabIndex=0;text.setAttribute('role','link');
  row.onclick=open;text.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();open();}};
  const tools=el('div','list-actions bookmark-tools');tools.append(iconButton('edit','Edit bookmark',()=>{editing=b.id;key='';refresh();}),iconButton('trash','Remove bookmark',()=>act('bookmark-remove',b.id)));
  row.append(mark,text,tools);return row;}
 function refresh(){if(!s||pane.hidden)return;const isPrivate=s.space==='private',query=search.value.trim().toLowerCase(),all=(lib.bookmarks||[]).filter(b=>/^https?:/i.test(b.url||''));
  const next=JSON.stringify([isPrivate,query,editing,s.settings.language,lib.folders,all.map(b=>[b.id,b.title,b.url,b.folder,b.favorite,b.icon])]);if(next===key)return;key=next;
  bar.hidden=isPrivate||!all.length;search.placeholder=t('Search bookmarks');search.setAttribute('aria-label',search.placeholder);
  // The same quiet note the other lists show when they are empty.
  if(isPrivate){list.replaceChildren(emptyState('lock',t('Private does not show bookmarks'),''));return;}
  if(!all.length){const box=emptyState('star',t('No bookmarks yet'),t('Bookmarks you save appear here.')),bring=el('button','secondary',t('Import…'));bring.type='button';bring.onclick=()=>openPanel('imports');box.append(bring);list.replaceChildren(box);return;}
  const found=query?all.filter(b=>(b.title||'').toLowerCase().includes(query)||b.url.toLowerCase().includes(query)||(b.folder||'').toLowerCase().includes(query)):all;
  if(!found.length){list.replaceChildren(emptyState('search',t('No matches'),''));return;}
  list.replaceChildren(...groupsOf(found,lib.folders).flatMap(([name,items,own])=>{const box=el('div','settings-group bookmark-group');box.append(...items.map(rowOf));return [el('h3',null,own?t(name):name),box];}));}
 search.oninput=()=>refresh();window.prism.onState(next=>{s=next;if(!pane.hidden){refresh();load();}});
 new MutationObserver(()=>{if(pane.hidden){editing=null;key='';}else{refresh();load();}}).observe(pane,{attributes:true,attributeFilter:['hidden']});
})();
