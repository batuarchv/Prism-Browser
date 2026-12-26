// The Downloads popover (0.69.2), in the language of the spaces menu: no title bar, one line per file with a round badge
// in the colour of its kind, its size on the right, and the actions in its place under the pointer. A running download is
// lit from its left end as far as it has come. Progress updates only touch that row, so a button never moves under a click.
(()=>{
 if(!new URLSearchParams(location.search).has('tool'))return;
 const t=key=>window.prismLocale?.t?.(key)||key,running=d=>d.state==='progressing'||d.state==='paused';
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 const KINDS=[[/^(png|jpe?g|gif|webp|heic|svg|avif|tiff?|psd)$/,'image','image'],[/^(mp3|m4a|wav|flac|aac|ogg)$/,'media','music'],[/^(mp4|mov|mkv|webm|m4v)$/,'media','play'],[/^(zip|gz|tgz|rar|7z|dmg|pkg|xz)$/,'archive','archive'],[/^(pdf|docx?|pages|txt|rtf|md|xlsx?|numbers|pptx?|key|csv|epub)$/,'document','reader']];
 function kind(name){const ext=(String(name).match(/\.([a-z0-9]{1,5})$/i)?.[1]||'').toLowerCase();return KINDS.find(k=>k[0].test(ext))||[null,'file','download'];}
 const percent=d=>d.total?Math.round(Math.min(d.received,d.total)/d.total*100):null;
 function detail(d){const size=bytes(d.received)+(d.total?' / '+bytes(d.total):'');
  if(d.state==='progressing'&&d.status)return [t(d.status),d.total?(d.status==='Converting to MP3'?percent(d)+'%':size):null].filter(Boolean).join(' · ');
  if(running(d))return [d.state==='paused'?t('Paused'):null,percent(d)!==null?percent(d)+'%':null,d.state==='paused'&&percent(d)!==null?null:size].filter(Boolean).join(' · ');
  return d.state==='completed'?'':t({cancelled:'Canceled',interrupted:'Failed'}[d.state]||d.state);}
 const actions=d=>d.state==='completed'?[['reveal','Show in Finder','folder']]:d.state==='paused'||(d.state==='interrupted'&&d.active&&d.canResume)?[['resume','Resume','play'],['cancel','Cancel','close']]:d.state==='progressing'?[...(d.noPause?[]:[['pause','Pause','pause']]),['cancel','Cancel','close']]:[['retry','Retry','reload']];
 // Progress alone: the light and the numbers. Without a known size the whole row is faintly lit.
 function progress(row,d){if(!running(d))return;const p=percent(d);row.style.setProperty('--done',p===null?1:p/100);const small=row.querySelector('.dl-detail'),text=detail(d);if(small&&small.textContent!==text)small.textContent=text;
  const bar=row.querySelector('[role=progressbar]');if(p===null)bar.removeAttribute('aria-valuenow');else bar.setAttribute('aria-valuenow',p);}
 function rowFor(d,landed){const [,family,glyph]=kind(d.name),done=d.state==='completed',row=el('article','dl-row'+(landed?' landed':''));row.dataset.id=d.id;row.dataset.state=d.state;row.dataset.kind=family;
  const main=el(done?'button':'div','dl-main'),badge=el('span','dl-badge'),text=el('span','dl-text'),name=el('strong','dl-name',d.name);if(done)main.type='button';badge.append(icon(glyph));name.title=d.name;inkDownload(name,d);text.append(name);
  if(!done)text.append(el('small','dl-detail',detail(d)));else if(d.folder)text.append(el('small','dl-detail dl-folder',d.folder));main.append(badge,text);if(done)main.append(el('span','dl-size',bytes(d.total||d.received)));row.append(main);
  if(running(d)){const bar=el('span','dl-light');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',d.name+' '+t('download progress'));bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');row.prepend(bar);progress(row,d);}
  else if(landed)row.prepend(el('span','dl-light'));
  // Click opens the file; Space previews it, as in Finder.
  if(done){main.title=d.name+'\n'+t('Press Space for Quick Look');main.setAttribute('aria-label',t('Open')+' · '+d.name);main.onclick=()=>act('download',{command:'open',id:d.id});main.onkeydown=e=>{if(e.key===' '){e.preventDefault();if(!e.repeat)act('download',{command:'quicklook',id:d.id});}};main.onkeyup=e=>{if(e.key===' ')e.preventDefault();};}
  const tail=el('span','dl-tail');for(const [command,label,glyph]of actions(d)){const b=el('button','dl-action');b.type='button';b.append(icon(glyph));b.title=t(label);b.setAttribute('aria-label',t(label)+' · '+d.name);b.onclick=()=>act('download',{command,id:d.id});tail.append(b);}
  row.append(tail);if(done)row.oncontextmenu=e=>{e.preventDefault();act('download',{command:'menu',id:d.id});};return row;}
 function footRow(glyph,label,run){const b=el('button','dl-foot');b.type='button';const badge=el('span','dl-badge');badge.append(icon(glyph));b.append(badge,el('span','dl-name',t(label)));b.onclick=run;return b;}
 function fit(list){requestAnimationFrame(()=>{if(panel==='quick-downloads')act('panel-fit',list.scrollHeight+14);});}
 let key='',before=new Map();
 window.prismDownloadsMenu=(list,s,fresh)=>{const files=s.downloads.slice(0,6);
  // What decides the rows; bytes alone do not.
  const next=JSON.stringify([files.map(d=>running(d)?[d.id,d.name,d.state,!!d.noPause,!!d.total]:d),s.downloads.length,s.settings.language]);
  if(next===key&&!fresh&&list.querySelector('.dl-foot')){for(const d of files){const row=list.querySelector(`.dl-row[data-id="${CSS.escape(String(d.id))}"]`);if(row)progress(row,d);}return;}
  key=next;const focused=list.contains(document.activeElement)?[document.activeElement.closest('.dl-row')?.dataset.id,document.activeElement.className]:null;
  const rows=files.map(d=>rowFor(d,d.state==='completed'&&/^(progressing|paused)$/.test(before.get(d.id)||'')));before=new Map(files.map(d=>[d.id,d.state]));
  if(!rows.length){const empty=el('div','dl-row dl-empty'),badge=el('span','dl-badge'),text=el('span','dl-text');badge.append(icon('download'));text.append(el('strong','dl-name',t('Nothing downloaded yet')),el('small','dl-detail',t('New downloads will appear here.')));const main=el('div','dl-main');main.append(badge,text);empty.append(main);rows.push(empty);}
  const foot=el('div','dl-feet');if(s.downloads.some(d=>!running(d)))foot.append(footRow('brush','Clear finished',()=>act('download',{command:'clear'})));foot.append(footRow('settings','Download settings',()=>openPanel('downloads')));
  list.replaceChildren(...rows,foot);if(focused?.[0])list.querySelector(`.dl-row[data-id="${CSS.escape(focused[0])}"] .${focused[1].split(' ')[0]}`)?.focus({preventScroll:true});fit(list);};
 // Up and Down move through the files and the two rows below them.
 $('download-list').addEventListener('keydown',e=>{if(panel!=='quick-downloads'||!['ArrowDown','ArrowUp'].includes(e.key))return;const all=[...$('download-list').querySelectorAll('button.dl-main,.dl-foot')],i=all.indexOf(document.activeElement.closest('.dl-row')?.querySelector('button.dl-main')||document.activeElement);if(!all.length)return;e.preventDefault();all[(i+(e.key==='ArrowDown'?1:-1)+all.length)%all.length].focus();});
})();
