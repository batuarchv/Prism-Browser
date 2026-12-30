// Page tools (0.70, page-tools.cjs): screenshots and notes on a page.
// Browser window: a note mark in the address field when the page has a note, two rows in the sidebar's Settings menu
// (Screenshot, Page note) and a toast with Show in Finder after a screenshot.
// Popover (quick-note): the note itself, saved as you type.
(()=>{const tool=new URLSearchParams(location.search).has('tool'),t=key=>window.prismLocale?.t?.(key)||key;
 iconPaths.note??='M6 3h9l4 4v14H6Z M14 3v5h5 M9 12h7 M9 16h5';
 const keys=window.prismShortcutKeys,mac=navigator.platform.startsWith('Mac');
 const keyFor=(s,id)=>keys?keys.display(keys.accelerator(s?.settings?.shortcuts,id),mac):'';
 if(!tool){
  const form=$('address-form');if(!form)return;
  const mark=document.createElement('button');mark.type='button';mark.id='page-note-button';mark.hidden=true;mark.append(icon('note'));
  ($('reader')||form.querySelector('kbd'))?.before(mark);mark.onclick=()=>openPanel('quick-note');
  // The Settings menu at the foot of the sidebar (address-dock.js): rows after the page tools, before Settings.
  const rows=document.createElement('div');rows.className='tools-page';
  const row=(id,label,glyph,run)=>{const b=document.createElement('button');b.type='button';b.className='tools-settings tools-page-row';b.dataset.command=id;b.append(icon(glyph),Object.assign(document.createElement('span'),{textContent:t(label)}),document.createElement('kbd'));
   b.onclick=()=>{document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));run();};return b;};
  rows.append(row('screenshot-full','Screenshot','camera',()=>act('screenshot',{full:true}).then(r=>{if(r?.error&&typeof toast==='function')toast(r.error);})),row('page-note','Page note','note',()=>act('page-note-open').then(r=>{if(r?.error&&typeof toast==='function')toast(r.error);})));
  const place=()=>{const menu=$('tools-menu');if(!menu||rows.parentElement===menu)return;menu.querySelector('.tools-separator')?.before(rows);};
  let key='';
  window.prism.onState(s=>{place();const active=s.tabs.find(x=>x.id===s.activeId),web=/^https?:/.test(active?.url||''),priv=s.space==='private';
   const next=[!!s.pageNote,web,priv,s.settings.language,JSON.stringify(s.settings.shortcuts||{})].join('|');if(next===key)return;key=next;
   mark.hidden=!s.pageNote;mark.title=t('Page note')+(keyFor(s,'page-note')?' ('+keyFor(s,'page-note')+')':'');mark.setAttribute('aria-label',t('Page note'));
   for(const b of rows.children){const id=b.dataset.command;b.disabled=!web||id==='page-note'&&priv;b.querySelector('span').textContent=t(id==='page-note'?(s.pageNote?'Page note':'Add page note'):'Screenshot');b.querySelector('kbd').textContent=keyFor(s,id);}});
  // After a screenshot: where it went, with a way to show it in Finder.
  const box=document.createElement('div');box.className='undo-toast screenshot-toast';box.setAttribute('role','status');box.hidden=true;
  const text=document.createElement('span'),show=document.createElement('button');show.type='button';show.className='undo-button';box.append(text,show);(document.querySelector('#sidebar .sidebar-bottom')||document.body).append(box);let timer,file='',hiddenSidebar=false;window.prism.onState(s=>{hiddenSidebar=!!(s.settings.sidebarCollapsed||s.settings.compactMode);});
  show.onclick=()=>{box.hidden=true;clearTimeout(timer);if(file)act('screenshot-show',file);};
  window.prism.onFeedback(({kind,detail})=>{if(kind==='undo'||kind==='offer')box.hidden=true;if(kind!=='screenshot')return;file=String(detail?.file||'');if(hiddenSidebar){if(typeof toast==='function')toast(t(String(detail?.message||'Screenshot saved · copied')));return;}text.textContent=t(String(detail?.message||'Screenshot saved · copied'));show.textContent=t('Show in Finder');box.hidden=false;box.classList.remove('show');void box.offsetWidth;box.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>{box.hidden=true;},6000);});
  return;}
 // ---- The note popover
 const content=$('prefs-content');if(!content)return;
 const pane=document.createElement('section');pane.dataset.pane='note';pane.hidden=true;pane.setAttribute('aria-label','Page note');content.append(pane);
 const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};
 const area=el('textarea','note-text');area.rows=5;area.spellcheck=true;area.maxLength=20000;
 const hero=el('header','site-hero note-hero'),tile=el('span','site-tile');tile.style.setProperty('--tile','#f5b400');tile.append(icon('note'));
 const label=el('span','site-label'),name=el('strong','site-name'),detail=el('small','site-detail');label.append(name,detail);hero.append(tile,label);
 const foot=el('div','note-foot'),remove=el('button','note-delete');remove.type='button';foot.append(el('small','note-hint'),remove);
 pane.append(hero,area,foot);
 let current=null,timer=null,saved='';
 const when=ms=>{if(!ms)return t('Not saved yet');const d=new Date(ms),now=new Date();return t('Saved')+' · '+(d.toDateString()===now.toDateString()?d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):d.toLocaleDateString([],{day:'numeric',month:'short',year:d.getFullYear()===now.getFullYear()?undefined:'numeric'}));};
 function fit(){area.style.height='auto';area.style.height=Math.min(320,Math.max(112,area.scrollHeight+2))+'px';requestAnimationFrame(()=>act('panel-fit',pane.scrollHeight+14));}
 async function save(){clearTimeout(timer);timer=null;if(!current||area.value===saved)return;const text=area.value;saved=text;const r=await act('page-note-save',{url:current.url,text});detail.textContent=text.trim()?when(r?.updated):t('Empty notes are not kept');remove.hidden=!text.trim();}
 area.addEventListener('input',()=>{fit();clearTimeout(timer);timer=setTimeout(save,350);});
 area.addEventListener('blur',save);window.prism.onPanelHidden?.(save);
 area.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();save().then(()=>closePanel());}});
 remove.onclick=async()=>{area.value='';await save();area.focus();fit();};
 window.refreshPageNote=async()=>{const info=await act('page-note-get');current=info;
  if(!info){pane.replaceChildren(el('p','site-empty',t('Notes can be added to web pages.')));requestAnimationFrame(()=>act('panel-fit',pane.scrollHeight+14));return;}
  if(!area.isConnected)pane.replaceChildren(hero,area,foot);
  name.textContent=info.site||info.title||'';name.title=info.title||info.url;area.value=info.text;saved=info.text;area.placeholder=t('Write anything you want to remember about this page…');
  detail.textContent=info.text?when(info.updated):t('Only on this Mac');remove.textContent=t('Delete note');remove.hidden=!info.text;
  foot.querySelector('.note-hint').textContent=t('Saved as you type');
  fit();area.focus();area.setSelectionRange(area.value.length,area.value.length);};
})();
