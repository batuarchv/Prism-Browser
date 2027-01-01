// Settings, second generation (0.68). Nine places instead of nineteen: a profile card and nine categories on the left,
// and tabs at the top of the page where a category holds more than one pane. Panes keep their ids and their own
// buttons (hidden), so openPanel, search, Beam and links from other panes work as before; the categories and tabs here
// only point at them. The Look page shows every choice as a picture that follows the settings while they change.
(() => {
 const nav=document.querySelector('#prefs-nav'),content=document.querySelector('#prefs-content'),prefs=document.querySelector('#preferences');if(!nav||!content||!prefs)return;
 const make=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};
 const still=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const paneOf=id=>content.querySelector(`:scope>section[data-pane="${id}"]`);
 const rowOf=key=>content.querySelector(`[data-setting="${key}"]`)?.closest('.setting-row');
 iconPaths.tune??='M4 7h10 M18 7h2 M4 17h2 M10 17h10 M16 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5 M8 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5';
 iconPaths.gauge??='M4.5 18a9 9 0 1 1 15 0 M12 14l4-5';

 const categories=[
  {id:'look',name:'Look',icon:'brush',tabs:[['appearance','Theme'],['design','Colors']]},
  {id:'general',name:'General',icon:'tune',tabs:[['general','General'],['keyboard','Keyboard'],['downloads','Downloads'],['bookmarks','Favorites'],['history','History'],['imports','Imports']]},
  {id:'tabs',name:'Tabs',icon:'split',tabs:[['workspace','Tabs']]},
  {id:'privacy',name:'Privacy',icon:'shield',tabs:[['blocking','Shield'],['permissions','Site permissions'],['private','Private network']]},
  {id:'passwords',name:'Passwords',icon:'key',tabs:[['passwords','Passwords'],['autofill','AutoFill']]},
  {id:'extensions',name:'Extensions',icon:'extension',tabs:[['extensions','Extensions']]},
  {id:'intelligence',name:'Intelligence',icon:'sparkles',tabs:[['ai','AI & assistants'],['page-assistant','Page assistant']]},
  {id:'accessibility',name:'Accessibility',icon:'accessibility',tabs:[['accessibility','Accessibility']]},
  {id:'system',name:'System',icon:'gauge',tabs:[['performance','Performance'],['updates','Updates']]}
 ];
 const profile={id:'profile',name:'Profile',tabs:[['profile','Profile']]};
 const categoryOf=pane=>pane==='profile'?profile:categories.find(c=>c.tabs.some(([id])=>id===pane));
 // Search results say where a setting lives: "Privacy › Shield".
 window.prismPrefsPath=(pane,label)=>{const c=categoryOf(pane);return !c?label:c.tabs.length>1?translated(c.name)+' › '+translated(c.tabs.find(([id])=>id===pane)[1]):translated(c.name);};
 const translated=key=>window.prismLocale?.t?.(key)||key;

 // ---- Panes: the General page is new; it takes the settings that had piled up under Appearance.
 function group(title,...rows){const box=make('div',{className:'settings-group'},...rows.filter(Boolean));return title?[make('h3',{textContent:title}),box]:[box];}
 const general=make('section',{hidden:true});general.dataset.pane='general';
 const generalButton=make('button',{type:'button',textContent:'General',onclick:()=>openPanel('general')});generalButton.dataset.section='general';generalButton.prepend(icon('tune'));nav.append(generalButton);
 const look=paneOf('appearance'),tabsPane=paneOf('workspace'),design=paneOf('design');
 const lookRows=look.querySelector('.settings-group'),lookDescription=look.querySelector('.section-description');
 const clearImages=look.querySelector('[data-command=clear-previews]')?.closest('.setting-row'),icons=look.querySelector('.bookmark-icons-row'),sleepNow=content.querySelector('[data-command=sleep]')?.closest('.setting-row');
 const gmailButton=[...look.querySelectorAll(':scope>button')].find(b=>/Gmail/.test(b.textContent)),gmailRow=gmailButton&&make('div',{className:'setting-row'},make('span',{textContent:'Gmail in Favorites'}),gmailButton);if(gmailButton){gmailButton.replaceChildren('Add');gmailButton.setAttribute('aria-label','Add Gmail to Favorites');}
 for(const box of content.querySelectorAll('.setting-row>input[type=checkbox]:not([role])'))box.setAttribute('role','switch');
 general.append(...group('',rowOf('language')),...group('Address bar & search',rowOf('searchEngine'),rowOf('addressBar'),rowOf('simpleAddress'),rowOf('searchSuggestions')),...group('Help',rowOf('tips')));
 look.after(general);
 // Everything about favorites is on one page (Favorites, once Bookmarks): how they look, what they show on hover, and the
 // list itself under them (essentials-ui.js adds it after this).
 const kept=paneOf('bookmarks');kept?.prepend(...group('Start page & icons',rowOf('favoriteStyle'),rowOf('classicIcons'),icons,clearImages),...group('Previews',...['#gmail-enabled','#gmail-keep-unread','#glance-enabled'].map(id=>document.querySelector(id)?.closest('.setting-row')),gmailRow));
 const keptButton=make('button',{type:'button',textContent:'Favorites',onclick:()=>openPanel('bookmarks')});keptButton.dataset.section='bookmarks';keptButton.prepend(icon('star'));nav.append(keptButton);
 // What few people need is folded away, in two places only; search opens the fold.
 const advanced=(...nodes)=>{const box=make('details',{className:'prefs-advanced'},make('summary',{textContent:'Advanced'}),...nodes.filter(Boolean));return box;};
 window.prismPrefsAdvanced=advanced;
 const splitHeading=[...tabsPane.children].find(n=>n.tagName==='H2'&&!n.classList.contains('pane-hero-title'));
 const tabGroups=[...group('Idle tabs',rowOf('sleepMinutes'),rowOf('archiveAfter'),sleepNow),...group('Links & video',rowOf('linksInLens'),rowOf('forceClickLens'),rowOf('autoPip')),...group('Window',rowOf('compactMode'),rowOf('trackpadGestures'))];
 (tabsPane.querySelector(':scope>.pane-hero')||tabsPane.firstChild).before(...tabGroups);
 if(splitHeading)splitHeading.replaceWith(make('h3',{textContent:splitHeading.firstChild?.nodeValue||'Split view'}));

 const tidy=[...tabsPane.querySelectorAll('h3')].find(h=>/tidier/.test(h.textContent));if(tidy)tidy.firstChild.nodeValue='Arrange tabs';
 // History: the search field and its button share a line.
 const past=paneOf('history'),pastSearch=past?.querySelector('#history-search');if(pastSearch){const clear=pastSearch.nextElementSibling;pastSearch.type='search';const bar=make('div',{className:'credential-toolbar history-toolbar'});pastSearch.before(bar);bar.append(pastSearch,clear);}
 // Memory: the switch, the balance and the GPU as rows of one card; what Prism uses right now in the next one.
 const speed=paneOf('performance'),live=speed.querySelector('.resource-card'),budget=live?.querySelector('.memory-budget');if(budget){const [balance]=live.querySelectorAll('h3');const gpu=rowOf('hardwareAcceleration').parentElement;const about=balance.nextElementSibling;const row=make('div',{className:'setting-row'},make('span',{},'Memory balance',make('small',{textContent:about.textContent})),budget);balance.remove();about.remove();const [,box]=group('Memory',live.querySelector(':scope>.setting-row'),row);const [,hardware]=group('Memory');hardware.append(...gpu.children);gpu.remove();live.before(box);const heading=live.querySelector('h3');const fold=advanced(hardware,heading);live.before(fold);fold.append(live);
  const free=[...live.children].find(n=>n.tagName==='BUTTON');if(free)box.after(make('div',{className:'manager-actions'},free));}

 // ---- Settings bound here (the ones made in this file; renderer.js binds and refreshes all others)
 function bind(input){input.addEventListener(input.type==='range'?'input':'change',()=>{const value=input.type==='checkbox'?input.checked:input.type==='range'?Number(input.value):input.value;if(input.type==='range')fill(input);
   if(input.dataset.setting==='pageLight')document.documentElement.style.setProperty('--page-light-level',String(value));act('set-setting',{key:input.dataset.setting,value});});return input;}
 const fill=input=>input.style.setProperty('--fill',(input.value-input.min)/(input.max-input.min)*100+'%');
 function slider(name,help,key,min,max,step,ends){const input=make('input',{type:'range',min,max,step});input.dataset.setting=key;input.setAttribute('aria-label',name);bind(input);
  return make('label',{className:'setting-row glass-setting'},make('span',{},name,make('small',{textContent:help})),make('span',{className:'glass-slider'},input,make('span',{className:'range-ends'},make('span',{textContent:ends[0]}),make('span',{textContent:ends[1]}))));}
 function toggle(name,help,key){const input=make('input',{type:'checkbox'});input.dataset.setting=key;input.setAttribute('role','switch');bind(input);return make('label',{className:'setting-row'},make('span',{},name,make('small',{textContent:help})),input);}
 // A short list of choices as a segmented control. The select stays (hidden) and keeps the value, so everything that
 // reads or sets it still works.
 const segments=[];
 function segmented(select){if(!select)return;const box=make('span',{className:'segmented'});box.setAttribute('role','radiogroup');{const row=select.closest('.setting-row'),named=select.getAttribute('aria-labelledby');if(named){box.setAttribute('aria-labelledby',named);box.setAttribute('aria-describedby',select.getAttribute('aria-describedby')||'');}else box.setAttribute('aria-label',(row?.querySelector('.info-name')?.textContent||row?.firstElementChild?.firstChild?.nodeValue||'').trim());}const lens=make('span',{className:'segment-lens'});lens.setAttribute('aria-hidden','true');box.append(lens);
  const buttons=[...select.options].filter(o=>!o.hidden).map(o=>{const b=make('button',{type:'button',textContent:o.textContent});b.setAttribute('role','radio');b.dataset.value=o.value;const pick=()=>{if(select.value===o.value)return;select.value=o.value;select.dispatchEvent(new Event('change',{bubbles:true}));sync();};b.addEventListener('pointerdown',e=>{if(e.button===0)pick();});b.addEventListener('click',e=>{e.preventDefault();pick();});return b;});
  box.append(...buttons);select.classList.add('segmented-source');select.tabIndex=-1;select.setAttribute('aria-hidden','true');select.after(box);const row=select.closest('label.setting-row');if(row)row.addEventListener('click',e=>{if(!e.target.closest('.info-button'))e.preventDefault();});
  box.addEventListener('keydown',e=>{const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!step)return;e.preventDefault();const i=buttons.findIndex(b=>b.dataset.value===select.value),n=buttons[(i+step+buttons.length)%buttons.length];n.click();n.focus();});
  function sync(){for(const b of buttons){const on=b.dataset.value===select.value;b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1;if(on)glide(lens,b);}}
  segments.push(sync);new ResizeObserver(sync).observe(box);return sync;}
 // Moves a lens onto a button with the spring the rest of Prism uses. Position and size are read from layout; only the
 // way there is animated.
 function glide(lens,to){if(!to.offsetWidth)return;const next={x:to.offsetLeft,y:to.offsetTop,w:to.offsetWidth,h:to.offsetHeight},was=lens.at;if(was&&was.x===next.x&&was.y===next.y&&was.w===next.w&&was.h===next.h)return;lens.at=next;
  lens.style.cssText=`width:${next.w}px;height:${next.h}px;transform:translate(${next.x}px,${next.y}px)`;
  if(was&&was.w&&!still())lens.animate([{transform:`translate(${was.x}px,${was.y}px)`,width:was.w+'px',height:was.h+'px'},{transform:`translate(${next.x}px,${next.y}px)`,width:next.w+'px',height:next.h+'px'}],{duration:360,easing:window.prismMotion?.lens||'cubic-bezier(.2,.9,.3,1)'});}

 // ---- Look
 // Three small windows drawn from the current theme, glass and light. They use the same colours and formulas as the
 // real one (--w-* below, prefs.css), so a slider shows its effect here while it moves.
 function mini(tone){const side=make('span',{className:'mini-side'},make('img',{src:'../assets/prism-glass-64.png',alt:'',draggable:false}),make('i',{className:'mini-ray'}),make('i',{className:'mini-field'}),make('i',{className:'mini-row on'}),make('i',{className:'mini-row'}),make('i',{className:'mini-row'}),make('i',{className:'mini-row short'}));
  const page=make('span',{className:'mini-page'},make('i',{className:'mini-photo'}),make('i',{className:'mini-line wide'}),make('i',{className:'mini-line'}),make('i',{className:'mini-line short'}));const w=make('span',{className:'mini-window'},side,page);w.dataset.tone=tone;return w;}
 const modes=make('div',{className:'mode-cards'});modes.setAttribute('role','radiogroup');modes.setAttribute('aria-label','Appearance');
 const themeRow=rowOf('theme'),themeSelect=themeRow.querySelector('select');
 for(const [value,name,tones] of [['system','Match macOS',['light','dark']],['light','Light',['light']],['dark','Dark',['dark']]]){const b=make('button',{type:'button',className:'mode-card'},make('span',{className:'mode-picture'},...tones.map(mini)),make('strong',{textContent:name}));b.dataset.mode=value;b.setAttribute('role','radio');
  const pick=()=>{if(themeSelect.value===value)return;themeSelect.value=value;themeSelect.dispatchEvent(new Event('change',{bubbles:true}));mark();};b.addEventListener('pointerdown',e=>{if(e.button===0)pick();});b.onclick=pick;modes.append(b);}
 modes.addEventListener('keydown',e=>{const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!step)return;e.preventDefault();const all=[...modes.children],i=all.findIndex(b=>b.dataset.mode===themeSelect.value),n=all[(i+step+all.length)%all.length];n.click();n.focus();});
 function mark(){for(const b of modes.children){const on=b.dataset.mode===themeSelect.value;b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1;}}
 // Accent: a colour on top of any theme. Dark mode gets a lighter version of it, so it stays readable.
 const ACCENTS=[['Blue','#2f7de1'],['Indigo','#5b5bd6'],['Violet','#8e4ec6'],['Pink','#d6409f'],['Red','#dc3e42'],['Orange','#d9660b'],['Green','#2b9a66'],['Teal','#0d8f8c'],['Graphite','#5f6670']];
 const lift=hex=>'#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*.62+255*.38).toString(16).padStart(2,'0')).join('');
 function setAccent(hex){const theme=structuredClone(state.designTheme);theme.light.accent=hex;theme.dark.accent=lift(hex);act('set-design-theme',theme);}
 const dots=make('span',{className:'accent-dots'});dots.setAttribute('role','radiogroup');dots.setAttribute('aria-label','Accent color');
 for(const [name,hex] of ACCENTS){const b=make('button',{type:'button',title:name});b.setAttribute('role','radio');b.setAttribute('aria-label',name);b.dataset.accent=hex;b.style.setProperty('--dot',hex);b.onclick=()=>setAccent(hex);dots.append(b);}
 const custom=make('input',{type:'color',title:'Custom color'});custom.setAttribute('aria-label','Custom color');custom.onchange=()=>setAccent(custom.value);dots.append(make('span',{className:'accent-custom'},custom));
 const accentRow=make('div',{className:'setting-row'},make('span',{textContent:'Accent color'}),dots);
 const presets=design.querySelector('#theme-presets');
 // Prism's own colours, first among the themes.
 const own=make('button',{type:'button',className:'theme-preset theme-default',title:'Prism’s own colors',onclick:()=>act('reset-design-theme')},make('span',{className:'theme-swatch'},make('span'),make('span')),make('strong',{textContent:'Prism'}));for(const [k,l,d] of [['canvas','#f4f5f7','#17191e'],['side','#e9ecf0','#20242b'],['accent','#507fad','#8bb6e0']]){own.firstChild.style.setProperty('--l-'+k,l);own.firstChild.style.setProperty('--d-'+k,d);}presets.prepend(own);
 const material=rowOf('material'),glass=rowOf('liquidGlass'),spacing=rowOf('density');
 const light=slider('Page light','The page’s own color shines softly into the sidebar.','pageLight',0,1,.05,['Off','Bright']);
 const logo=toggle('Live Prism logo','The glass pyramid turns, bends light and follows your pointer. It draws only while it moves.','liveLogo');
 const width=slider('Sidebar width','You can also drag the sidebar’s edge.','sidebarWidth',220,420,5,['Narrow','Wide']);
 lookRows.replaceChildren();lookRows.remove();look.append(modes,themeRow,...group('Theme'),);look.lastChild.replaceWith(presets,...group('',accentRow));
 const glassGroup=group('Glass',material,glass);for(const n of glassGroup)n.classList.add('mac-only');
 look.append(...glassGroup,...group('Light & motion',light,logo),...group('Layout',spacing,width));themeRow.classList.add('segmented-source');
 if(lookDescription)lookDescription.remove();
 for(const h of [...design.querySelectorAll('h3')])if(/palette/.test(h.textContent))h.remove();
 for(const key of ['material','density','favoriteStyle'])segmented(content.querySelector(`[data-setting=${key}]`));segmented(document.querySelector('#design-mode'));

 // The colour rows get their value in words of colour: the hex next to the well.
 const colors=document.querySelector('#design-colors');function hexes(){for(const input of colors.querySelectorAll('input[type=color]')){if(input.previousElementSibling?.classList.contains('hex'))continue;const code=make('code',{className:'hex',textContent:input.value.toUpperCase()});input.before(code);input.addEventListener('input',()=>code.textContent=input.value.toUpperCase());}}
 new MutationObserver(hexes).observe(colors,{childList:true});hexes();

 // Every slider in Settings is the same glass one, also the older one for text size.
 const plain=[...content.querySelectorAll('.range-control>input[type=range]')];for(const input of plain){const box=make('span',{className:'glass-slider'});input.before(box);box.append(input);fill(input);input.addEventListener('input',()=>fill(input));}

 // ---- Navigation
 const list=make('div',{className:'prefs-cats'}),lens=make('span',{className:'prefs-lens'});lens.setAttribute('aria-hidden','true');list.append(lens);
 function press(button,run){button.addEventListener('pointerdown',e=>{if(e.button!==0)return;button.dataset.pressed='';run();});button.addEventListener('click',()=>{if('pressed' in button.dataset){delete button.dataset.pressed;return;}run();});}
 const go=pane=>{const search=document.querySelector('#prefs-search');if(search.value){search.value='';search.dispatchEvent(new Event('input'));}if(paneOf(pane)?.hidden!==false||prefs.dataset.mode!=='settings')openPanel(pane);};
 const me=make('button',{type:'button',className:'prefs-me'},make('span',{className:'prefs-avatar'}),make('span',{},make('strong',{textContent:'Profile'})));me.dataset.cat='profile';press(me,()=>go('profile'));list.append(me);
 for(const c of categories){const b=make('button',{type:'button',className:'prefs-cat'},icon(c.icon),make('span',{textContent:c.name}));b.dataset.cat=c.id;press(b,()=>go(c.tabs[0][0]));list.append(b);}
 nav.append(list);nav.dataset.cats='';
 // In a short window the places scroll between the search field and the version (prefs.css). An end of the list fades
 // only while something is hidden past it, and the place you are in is always brought into view.
 const ends=()=>{list.toggleAttribute('data-above',list.scrollTop>1);list.toggleAttribute('data-below',list.scrollHeight-list.clientHeight-list.scrollTop>1);};
 list.addEventListener('scroll',ends,{passive:true});new ResizeObserver(ends).observe(list);
 new MutationObserver(()=>{list.querySelector('[aria-current=page]')?.scrollIntoView({block:'nearest'});ends();}).observe(list,{attributes:true,attributeFilter:['aria-current'],subtree:true});
 list.addEventListener('keydown',e=>{const step={ArrowDown:1,ArrowUp:-1}[e.key];if(!step)return;e.preventDefault();const all=[...list.querySelectorAll('button')],n=all[all.indexOf(document.activeElement)+step];n?.focus();n?.click();});
 const title=make('h2',{className:'prefs-title-text'}),top=make('div',{className:'prefs-top'},title),tabs=make('div',{className:'prefs-tabs segmented'}),tabLens=make('span',{className:'segment-lens'});tabs.setAttribute('role','tablist');title.id='prefs-title-text';tabs.setAttribute('aria-labelledby',title.id);
 content.prepend(top,tabs);let shown='',category=null;
 // The scroll edge under the tabs shows only while something is under them.
 const edge=()=>content.toggleAttribute('data-scrolled',content.scrollTop>6);content.addEventListener('scroll',edge,{passive:true});
 // Changing pane: a neighbour tab comes in from its own side, another category rises a little. Only the new pane moves;
 // it is laid out and usable from the first frame.
 function arrive(pane,from,dx){if(still())return;pane.getAnimations().forEach(a=>a.id==='pane'&&a.cancel());const a=pane.animate([{opacity:from,transform:dx?`translateX(${dx}px)`:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:dx?340:260,easing:window.prismMotion?.snap||'cubic-bezier(.2,.8,.2,1)'});a.id='pane';}
 function sync(){if(prefs.hidden||prefs.dataset.mode!=='settings')return;const pane=[...content.children].find(n=>n.matches('section[data-pane]')&&!n.hidden);if(!pane)return;const id=pane.dataset.pane,c=categoryOf(id);if(!c)return;
  const sameCategory=c===category,before=shown;if(!sameCategory){category=c;title.textContent=c.name;tabs.hidden=c.tabs.length<2;tabLens.at=null;tabs.replaceChildren(tabLens,...c.tabs.map(([target,name])=>{const b=make('button',{type:'button',textContent:name});b.dataset.target=target;b.setAttribute('role','tab');press(b,()=>go(target));return b;}));
   for(const b of list.querySelectorAll('button')){const on=b.dataset.cat===c.id;b.setAttribute('aria-current',on?'page':'false');if(on)glide(lens,b);}}
  for(const b of tabs.querySelectorAll('button')){const on=b.dataset.target===id;b.setAttribute('aria-selected',String(on));if(on)glide(tabLens,b);}
  if(shown!==id){shown=id;content.scrollTop=0;edge();for(const s of segments)s();if(before){const at=i=>c.tabs.findIndex(([target])=>target===i);arrive(pane,swiped?.55:.35,sameCategory?(at(id)>at(before)?1:-1)*(swiped?46:18):0);}swiped=false;}}
 // Two fingers sideways on the trackpad go to the tab beside this one, as spaces do in the sidebar. The page follows the
 // fingers; past the first or last tab it only gives a little and comes back.
 let pull=0,rest,locked=false,swiped=false;
 const drop=()=>{const pane=paneOf(shown);if(pull&&pane&&!still()){const a=pane.animate([{transform:`translateX(${pane.dataset.pull||0}px)`},{transform:'none'}],{duration:380,easing:window.prismMotion?.snap||'ease-out'});a.id='pane';}if(pane){pane.style.transform='';delete pane.dataset.pull;}pull=0;};
 content.addEventListener('wheel',e=>{clearTimeout(rest);rest=setTimeout(()=>{if(!locked)drop();locked=false;pull=0;},140);
  if(prefs.dataset.mode!=='settings'||tabs.hidden||e.ctrlKey||state?.settings?.trackpadGestures===false||content.dataset.searching==='true')return;if(!pull&&Math.abs(e.deltaX)<Math.abs(e.deltaY)*1.6)return;if(e.target.closest?.('input[type=range],textarea,#theme-presets'))return;
  e.preventDefault();if(locked)return;pull+=e.deltaX;const at=category.tabs.findIndex(([target])=>target===shown),next=category.tabs[at+Math.sign(pull)],pane=paneOf(shown);if(!pane)return;
  if(next&&Math.abs(pull)>90){locked=true;swiped=true;pane.style.transform='';delete pane.dataset.pull;pull=0;go(next[0]);return;}
  if(!still()){const x=next?-pull*.42:-Math.sign(pull)*22*(1-Math.exp(-Math.abs(pull)/160));pane.dataset.pull=x.toFixed(1);pane.style.transform=`translateX(${x.toFixed(1)}px)`;}},{passive:false});
 tabs.addEventListener('keydown',e=>{const step={ArrowRight:1,ArrowLeft:-1}[e.key];if(!step)return;e.preventDefault();const all=[...tabs.querySelectorAll('button')],n=all[(all.indexOf(document.activeElement)+step+all.length)%all.length];n.click();n.focus();});
 new MutationObserver(sync).observe(content,{attributes:true,attributeFilter:['hidden'],subtree:true});new MutationObserver(sync).observe(prefs,{attributes:true,attributeFilter:['hidden','data-mode']});
 new ResizeObserver(()=>{for(const b of tabs.querySelectorAll('[aria-selected=true]'))glide(tabLens,b);for(const b of list.querySelectorAll('[aria-current=page]'))glide(lens,b);}).observe(tabs);
 // While searching, categories without a result step back.
 document.querySelector('#prefs-search').addEventListener('input',()=>{const hits=new Set([...nav.querySelectorAll('button[data-section].search-hit')].map(b=>categoryOf(b.dataset.section)?.id));for(const b of list.querySelectorAll('button'))b.classList.toggle('no-hit',nav.dataset.searching==='true'&&!hits.has(b.dataset.cat));});

 // ---- State
 // Colors opens on the look you are using; after that it stays where you put it.
 const designMode=document.querySelector('#design-mode');let chosen=false,following=false;designMode?.addEventListener('change',()=>{if(!following)chosen=true;});
 const follow=()=>{const now=document.documentElement.dataset.theme==='dark'?'dark':'light';if(!designMode||chosen||designMode.value===now)return;following=true;designMode.value=now;designMode.dispatchEvent(new Event('change',{bubbles:true}));following=false;};
 let key='';window.prism.onState(s=>{follow();for(const f of segments)f();mark();for(const input of [...[light,width].map(r=>r.querySelector('input')),...plain])fill(input);
  const next=JSON.stringify([s.designTheme,s.settings.material,s.system.reduceTransparency,s.profile?.name,s.settings.language]);if(next===key)return;key=next;
  for(const w of modes.querySelectorAll('.mini-window'))for(const [k,v] of Object.entries(s.designTheme[w.dataset.tone]))w.style.setProperty('--w-'+k,v);
  modes.dataset.solid=String(s.settings.material==='solid'||!!s.system.reduceTransparency);
  own.setAttribute('aria-pressed',String(s.designTheme.light.canvas==='#f4f5f7'&&s.designTheme.light.sidebar==='#e9ecf0'&&s.designTheme.dark.canvas==='#17191e'));
  const accent=s.designTheme.light.accent.toLowerCase();let known=false;for(const b of dots.querySelectorAll('button')){const on=b.dataset.accent===accent;known||=on;b.setAttribute('aria-checked',String(on));}custom.value=accent;custom.parentElement.dataset.on=String(!known);custom.parentElement.style.setProperty('--dot',accent);
  const name=(s.profile?.name||'').trim();me.querySelector('strong').textContent=name||'Profile';if(name)me.querySelector('strong').setAttribute('translate','no');else me.querySelector('strong').removeAttribute('translate');me.querySelector('.prefs-avatar').replaceChildren(name?[...name][0].toLocaleUpperCase(s.settings.language):icon('person'));});
 sync();
})();
