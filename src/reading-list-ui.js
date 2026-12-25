// Reading List (0.70, reading-list.cjs): a "Reading List" row under the open tabs, above Archived. Closed, it shows only
// how many pages are unread; the list is fetched when you open it. Click a page to open it (it is marked read), ⌘-click
// opens it in the background. Read pages sit under "Read" until you clear them.
(()=>{if(typeof toolMode!=='undefined'&&toolMode)return;
 const t=key=>window.prismLocale?.t?.(key)||key;
 const box=document.createElement('div');box.id='reading-list';box.hidden=true;
 const toggle=document.createElement('button');toggle.type='button';toggle.className='archive-toggle reading-toggle';toggle.setAttribute('aria-expanded','false');
 const label=document.createElement('span');label.className='archive-label';const count=document.createElement('span');count.className='archive-count';const chevron=icon('chevron');chevron.classList.add('archive-chevron');
 toggle.append(icon('reader'),label,count,chevron);
 const list=document.createElement('div');list.className='archive-list reading-items';list.hidden=true;list.setAttribute('role','list');
 box.append(toggle,list);const archive=document.getElementById('archive');if(archive)archive.before(box);else $('tabs').after(box);
 let open=false,showRead=false,shown='';
 function setOpen(next){open=next;toggle.setAttribute('aria-expanded',String(open));list.hidden=!open;box.classList.toggle('open',open);if(open)draw();else list.replaceChildren();}
 function row(e){const item=document.createElement('div');item.className='tab archived reading-item';item.dataset.read=String(!!e.readAt);item.setAttribute('role','listitem');
  const main=document.createElement('button');main.className='tab-main';main.title=e.excerpt?e.title+'\n\n'+e.excerpt:e.url;main.onclick=event=>act('reading-open',{id:e.id,background:event.metaKey||event.ctrlKey});
  const badge=document.createElement('span');badge.className='tab-icon';badge.append(symbol(e.url,e.title));
  const text=document.createElement('span');text.className='reading-text';const title=document.createElement('span');title.className='tab-title';title.textContent=e.title;
  let site='';try{site=new URL(e.url).hostname.replace(/^www\./,'');}catch{}
  const meta=document.createElement('small');meta.className='reading-meta';meta.translate=false;meta.textContent=e.minutes?site+' · '+t('{n} min read').replace('{n}',e.minutes):site;
  text.append(title,meta);main.append(badge,text);
  const mark=document.createElement('button');mark.className='tab-close reading-mark';const markLabel=t(e.readAt?'Mark as unread':'Mark as read');mark.title=markLabel;mark.setAttribute('aria-label',markLabel);mark.append(icon(e.readAt?'history':'check'));mark.onclick=()=>act('reading-mark',{id:e.id,read:!e.readAt});
  const remove=document.createElement('button');remove.className='tab-close';remove.title=t('Remove from Reading List');remove.setAttribute('aria-label',t('Remove from Reading List'));remove.append(icon('close'));remove.onclick=()=>act('reading-remove',e.id);
  item.append(main,mark,remove);return item;}
 async function draw(){const view=await act('reading-list');if(!open||!view||!Array.isArray(view.unread))return;
  const parts=view.unread.slice(0,150).map(row);
  if(!view.unread.length){const empty=document.createElement('p');empty.className='reading-empty';empty.textContent=t('All caught up.');parts.push(empty);}
  if(view.read.length){const bar=document.createElement('div');bar.className='reading-read-bar';
   const more=document.createElement('button');more.type='button';more.className='archive-clear reading-show-read';more.textContent=(showRead?t('Hide read'):t('Show read'))+' ('+view.read.length+')';more.onclick=()=>{showRead=!showRead;draw();};
   const clear=document.createElement('button');clear.type='button';clear.className='archive-clear';clear.textContent=t('Clear read');clear.onclick=()=>act('reading-clear-read');
   bar.append(more,clear);parts.push(bar);if(showRead)parts.push(...view.read.slice(0,150).map(row));}
  list.replaceChildren(...parts);}
 toggle.onclick=()=>setOpen(!open);
 window.prism.onFeedback?.(({kind})=>{if(kind==='reading-show'&&!box.hidden){if(!open)setOpen(true);toggle.scrollIntoView({block:'nearest'});toggle.focus({focusVisible:true});}if((kind==='reading-added'||kind==='reading-again')&&!box.hidden){box.classList.remove('pulse');void box.offsetWidth;box.classList.add('pulse');}});
 window.prism.onState(s=>{const r=s.reading;box.hidden=!r||!r.total||s.space==='private';label.textContent=t('Reading List');count.textContent=r?.unread?String(r.unread):'';
  const key=r?r.unread+':'+r.total:'';if(key!==shown){shown=key;if(open&&!box.hidden)draw();}if(box.hidden&&open)setOpen(false);});
})();
