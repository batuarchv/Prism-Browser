// Settings for 0.71's extras: recent tabs with ⌃Tab, tab previews, trackpad ticks, pages Prism watches for you (Tabs)
// and your own filter lists (Shield). Loaded after prefs-ui.js, which arranges the panes.
(()=>{
 const content=document.getElementById('prefs-content');if(!content)return;
 const make=(tag,props={},...children)=>{const e=Object.assign(document.createElement(tag),props);e.append(...children);return e;};
 const t=key=>window.prismLocale?.t?.(key)||key;
 const rowOf=key=>content.querySelector(`[data-setting="${key}"]`)?.closest('.setting-row');
 const switches=[];
 function toggle(name,help,key){const input=make('input',{type:'checkbox'});input.setAttribute('role','switch');input.dataset.setting=key;input.onchange=()=>act('set-setting',{key,value:input.checked});switches.push(input);return make('label',{className:'setting-row'},make('span',{},name,make('small',{textContent:help})),input);}
 const mac=/Mac/.test(navigator.platform)||document.documentElement.dataset.platform==='darwin';
 rowOf('compactMode')?.before(toggle('Recent tabs with ⌃Tab','Hold ⌃ and press Tab to see your last tabs as pictures. Off, ⌃Tab goes down the sidebar.','tabSwitcher'),toggle('Preview tabs in the sidebar','Rest the pointer on a tab to see its page.','tabPreviews'));
 if(mac)rowOf('trackpadGestures')?.after(toggle('Trackpad taps','A light tap under your finger when a tab, a space or the video window falls into place.','haptics'));
 (rowOf('haptics')||rowOf('trackpadGestures'))?.after(toggle('Prism sound','A small glass tick when you turn the prism on the start page.','tickSound'));
 const remove=(label,go)=>{const b=make('button',{type:'button',className:'extra-remove',title:t(label)});b.setAttribute('aria-label',t(label));b.append(icon('close'));b.onclick=go;return b;};
 const ago=at=>{if(!at)return '';const lang=state?.settings?.language||'en',f=new Intl.RelativeTimeFormat(lang,{numeric:'auto'}),m=Math.round((Date.now()-at)/60000);return m<60?f.format(-m,'minute'):m<48*60?f.format(-Math.round(m/60),'hour'):f.format(-Math.round(m/1440),'day');};

 // ── Watched pages ──
 const watchTitle=make('h3',{textContent:'Watched pages',hidden:true}),watchBox=make('div',{className:'settings-group extra-list',hidden:true});rowOf('compactMode')?.closest('.settings-group').after(watchTitle,watchBox);
 function watchRow(w){const name=make('strong',{textContent:w.title||w.url}),info=make('small',{id:'watch-'+w.id});name.setAttribute('translate','no');info.setAttribute('translate','no');
  info.textContent=[w.kind==='page'?t('Whole page'):w.value,w.lost?t('Can’t be read right now'):w.changedAt?t('Changed {when}').replace('{when}',ago(w.changedAt)):t('Checked {when}').replace('{when}',ago(w.at))].filter(Boolean).join(' · ');
  const open=make('button',{type:'button',className:'extra-open'},symbol(w.url,w.title),make('span',{},name,info));open.onclick=()=>{act('page-watch-open',w.id);closePanel?.();};
  const row=make('div',{className:'setting-row extra-row'+(w.seen?'':' fresh')},open,remove('Stop watching this page',()=>act('page-watch-remove',w.id)));return row;}

 // ── Your filter lists ──
 const shield=content.querySelector('section[data-pane=blocking]'),listBox=make('div',{className:'settings-group extra-list'}),field=make('input',{type:'url',placeholder:'https://…',spellcheck:false}),addButton=make('button',{type:'submit',textContent:'Add'}),status=make('p',{className:'extra-status',hidden:true});
 field.setAttribute('aria-label','Address of a filter list');status.setAttribute('role','status');status.setAttribute('translate','no');
 const form=make('form',{className:'setting-row extra-add'},field,addButton);listBox.append(form);
 const lists=[make('h3',{},'Your filter lists'),make('p',{className:'section-description',textContent:'Add any EasyList or uBlock-style list by its address. Prism checks for a new version once a day. Lists can hide and block, but not run code on pages.'}),listBox,status];shield?.append(...(window.prismPrefsAdvanced?[window.prismPrefsAdvanced(...lists)]:lists));
 let adding=false;form.onsubmit=async event=>{event.preventDefault();if(adding||!field.value.trim())return;adding=true;form.classList.add('busy');addButton.disabled=true;status.hidden=true;
  const r=await window.prism.action('filter-list',{command:'add',url:field.value}).catch(error=>({error:error.message}));adding=false;form.classList.remove('busy');addButton.disabled=false;if(r?.error){status.textContent=r.error;status.hidden=false;field.focus();}else field.value='';};
 function listRow(l){const name=make('strong',{textContent:l.name}),info=make('small',{id:'list-'+l.url});name.setAttribute('translate','no');info.setAttribute('translate','no');name.title=l.url;
  info.textContent=l.loading?t('Loading…'):l.error?t(l.error):[t('{n} rules').replace('{n}',l.rules.toLocaleString(state?.settings?.language||'en')),t('updated {when}').replace('{when}',ago(l.at))].join(' · ');
  const box=make('input',{type:'checkbox',checked:l.enabled});box.setAttribute('role','switch');box.setAttribute('aria-label',l.name);box.onchange=()=>act('filter-list',{command:'toggle',url:l.url,on:box.checked});
  return make('div',{className:'setting-row extra-row'},make('span',{},name,info),remove('Remove list',()=>act('filter-list',{command:'remove',url:l.url})),box);}
 let listKey='',watchKey='';
 window.prism.onState(s=>{for(const input of switches)input.checked=s.settings[input.dataset.setting]!==false;const x=s.extras||{filterLists:[],watches:[]},lang=s.settings.language;
  const a=JSON.stringify([x.filterLists,lang]);if(a!==listKey){listKey=a;for(const r of listBox.querySelectorAll('.extra-row'))r.remove();form.before(...x.filterLists.map(listRow));}
  const b=JSON.stringify([x.watches,lang]);if(b!==watchKey){watchKey=b;watchTitle.hidden=watchBox.hidden=!x.watches.length;watchBox.replaceChildren(...x.watches.map(watchRow));}});
})();
