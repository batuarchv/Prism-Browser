// Site controls (src/site-controls.cjs): the site icon at the left of the address bar opens a small popover with the
// permissions this site has asked for (camera and microphone always, 0.58), page zoom, its cookies and data, its cache, Erase elements and hidden elements.
(()=>{
 const tool=new URLSearchParams(location.search).has('tool'),t=key=>window.prismLocale?.t?.(key)||key;
 if(!tool){
  // The site icon: a lock on HTTPS pages, the search glyph elsewhere; it opens the popover for web pages only.
  const button=$('protocol');if(!button)return;let key='';
  // On one of Prism's own pages the icon is the Prism pyramid: the page is the browser's, and there is nothing to set.
  const ownMark=()=>{const img=document.createElement('img');img.alt='';img.draggable=false;img.dataset.glassLogo='';img.src=window.prismGlassLogo.src();return img;};
  window.prism.onState(s=>{const active=s.tabs.find(x=>x.id===s.activeId),url=active?.url||'',web=/^https?:/.test(url),own=PrismUI.ownPage(url),failed=!!active?.failed,next=[web,own,url.startsWith('https:'),failed,s.settings.language].join('|');if(next===key)return;key=next;
   // A page that couldn't be reached shows a globe, not the lock: nothing secure was loaded.
   button.disabled=!web;button.toggleAttribute('data-own',own);button.replaceChildren(own?ownMark():web&&failed?icon('globe'):web&&url.startsWith('https:')?icon('lock'):icon('search'));button.title=web?t('Site settings'):'';button.setAttribute('aria-label',own?'Prism':t('Site settings'));});
  button.onclick=()=>{if(!button.disabled)openPanel('quick-site');};
  return;}
 const pane=document.querySelector('[data-pane=site]');if(!pane)return;
 // 0.69.2, in the language of the spaces menu: the site itself is the lit row at the top, then one line per setting with a
 // round badge. A permission's badge shows its state: filled when allowed, tinted when it asks, grey when blocked.
 const NAMES={camera:'Camera',microphone:'Microphone',geolocation:'Location',pip:'Picture in Picture',notifications:'Notifications',clipboard:'Clipboard',midi:'MIDI devices',popups:'Pop-ups',autoplay:'Auto-play sound'};
 const TILES={camera:['camera','#34c759'],microphone:['mic','#ff9500'],geolocation:['location','#007aff'],pip:['pip','#5856d6'],notifications:['bell','#ff3b30'],clipboard:['clipboard','#8e8e93'],midi:['music','#af52de'],popups:['popup','#5e5ce6'],autoplay:['speaker','#32ade6'],file:['file','#8e8e93'],finder:['folder','#8e8e93'],
  hid:['keyboard','#30b0c7'],usb:['usb','#30b0c7'],serial:['chip','#30b0c7'],bluetooth:['bluetooth','#0a84ff'],zoom:['zoom','#8e8e93'],cookies:['cookie','#a2845e'],cache:['archive','#8e8e93'],erase:['eraser','#ff2d55'],keep:['key','#9275b5'],reload:['reload','#007aff'],dark:['moon','#3a3a3c'],font:['edit','#ff9f0a'],tint:['brush','#bf5af2'],css:['command','#636366']};
 const DEVICE_KIND={hid:'Input device',usb:'USB device',serial:'Serial port',bluetooth:'Bluetooth device'};
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 function tile(kind){const [name,color]=TILES[kind]||['star','#8e8e93'],box=el('span','site-tile');box.style.setProperty('--tile',color);box.append(icon(name));return box;}
 function row(kind,label,detail,...controls){const r=el('div','site-row');r.dataset.row=kind;const text=el('span','site-label');text.append(el('span','site-name',label));if(detail)text.append(el('small','site-detail',detail));r.append(tile(kind),text,...controls);return r;}
 function actionRow(kind,label,detail,run){const r=row(kind,label,detail);r.classList.add('site-action');r.tabIndex=0;r.setAttribute('role','button');r.onclick=run;r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();run();}};return r;}
 function named(b,label){b.setAttribute('aria-label',label);return b;}
 function button(text,run,cls='site-button'){const b=el('button',cls,text);b.type='button';b.onclick=run;return b;}
 function group(title,rows){const box=el('section','site-group');if(title)box.setAttribute('aria-label',title);const list=el('div','site-list');list.append(...rows);box.append(list);return box;}
 // The site: its icon, address and connection. Answers to a change carry no icon, so the last one is kept.
 let siteIcon={site:'',src:''};
 function header(info){if(info.icon!==undefined||siteIcon.site!==info.site)siteIcon={site:info.site,src:info.icon||''};
  const box=el('header','site-hero'),badge=el('span','site-tile'),text=el('span','site-label'),fallback=()=>badge.replaceChildren(icon(info.private?'lock':'globe'));
  if(siteIcon.src&&!info.private){const img=el('img');img.alt='';img.draggable=false;img.onerror=fallback;img.src=siteIcon.src;badge.append(img);}else fallback();
  const line=el('small','site-detail'),said=info.private?'':window.prismConnection?.(info)||'';if(!info.private&&info.secure&&!said)line.append(icon('lock'));line.append(t(info.private?'Private':said||(info.secure?'Connection is secure':'Local page')));const name=el('strong','site-name',info.host||'');name.title=info.host||'';text.append(name,line);box.append(badge,text);return box;}
 // After a permission changes, a Reload row appears: pages such as Google Meet only read camera access once.
 let changed=null;
 async function run(name,value){if(name==='site-permission'||name==='site-permissions-reset')changed=value?.permission||'all';const info=await act(name,value);if(info&&info.site!==undefined)render(info);else refresh();}
 // A change redraws the popover; the control that had the keyboard gets it back (same row, same place in it).
 const focusables=root=>[...root.querySelectorAll('button,select,input,textarea,[tabindex]')];
 function focusKey(){const a=document.activeElement,r=a?.closest?.('.site-row');if(!r||!pane.contains(r))return null;return {row:r.dataset.row,at:focusables(r).indexOf(a)};}
 function render(info){const had=focusKey();try{draw(info);}finally{if(had){const r=pane.querySelector(`.site-row[data-row="${had.row}"]`),c=r&&focusables(r)[had.at];(c||r?.querySelector('button,select,input,[tabindex]'))?.focus({preventScroll:true});}}}
 function draw(info){clearTimeout(timer);cssArea=null;
  const h1=document.querySelector('.prefs-heading h1');if(h1)h1.textContent=info.host||'';
  // A page on this Mac (0.1 Beta): its name, then zoom and where it is. No permissions, cookies or look.
  if(info.file){const box=el('header','site-hero'),badge=tile('file'),text=el('span','site-label'),name=el('strong','site-name',info.file.name);name.title=info.file.path;text.append(name,el('small','site-detail',t('Local page')));box.append(badge,text);
   const zoom=el('div','site-segmented'),pct=button(info.zoom+'%',()=>run('site-zoom',{direction:0}),'site-zoom-value'),out=button('',()=>run('site-zoom',{direction:-1})),inn=button('',()=>run('site-zoom',{direction:1}));pct.title=t('Reset zoom');out.append(icon('minus'));out.setAttribute('aria-label',t('Zoom out'));inn.append(icon('plus'));inn.setAttribute('aria-label',t('Zoom in'));zoom.append(out,pct,inn);
   const show=actionRow('finder',t('Show in Finder'),'',()=>{act('file-show');act('close-tool');});show.append(icon('chevron'));pane.replaceChildren(box,group(t('This site'),[row('zoom',t('Zoom'),'',zoom),show]));fit();return;}
  if(!info.site){pane.replaceChildren(el('p','site-empty',t('Site settings are unavailable here.')));fit();return;}
  // Private (0.63): only "Stay signed in", so a site such as Discord stops asking for the password every time.
  if(info.private){const sw=el('input');sw.type='checkbox';sw.setAttribute('role','switch');sw.checked=!!info.keep;sw.setAttribute('aria-label',t('Stay signed in'));sw.onchange=()=>run('site-private-keep',{on:sw.checked});
   const keep=row('keep',t('Stay signed in'),t('Keep your sign-in to {site} after Private ends. Other Private sites are still erased.').replace('{site}',info.keepSite||info.host),sw),detail=keep.querySelector('.site-detail');if(detail)detail.style.whiteSpace='normal';
   pane.replaceChildren(header(info),group(t('Private'),[keep]));fit();return;}
  const parts=[];
  parts.push(header(info));
  if(info.permissions.length)parts.push(group(t('Permissions'),info.permissions.map(p=>{const select=el('select','site-popup');select.setAttribute('aria-label',t(NAMES[p.permission]||p.permission));
    // Picture in Picture has no prompt: it is either allowed or blocked. Pop-ups and sound that starts by itself are
    // blocked unless allowed (0.1 Beta); with no choice made, the switch in Settings decides.
    const two=p.permission==='pip'?'allow':['popups','autoplay'].includes(p.permission)?'block':'';
    for(const d of two==='allow'?['allow','block']:two?['block','allow']:['allow','ask','block']){const o=el('option',null,t(d==='allow'?'Allow':d==='ask'?'Ask':'Block'));o.value=d;o.selected=p.decision===d||(d===two&&p.decision==='ask');select.append(o);}
    // Blocked is the ordinary state of those two, so it is drawn plainly; only Allow stands out.
    const look=two==='block'&&select.value==='block'?'ask':select.value;select.dataset.decision=look;select.onchange=()=>run('site-permission',{permission:p.permission,decision:select.value});const r=row(p.permission,t(NAMES[p.permission]||p.permission),'',select);r.dataset.decision=look;return r;}).concat(changed?[(()=>{const r=row('reload',t('Reload the page to use the new setting.'),'',button(t('Reload'),()=>{changed=null;act('reload');act('close-tool');}));r.classList.add('site-reload');return r;})()]:[])));
  if(info.devices?.length)parts.push(group(t('Devices'),info.devices.map(d=>{const remove=button('',()=>run('device-remove',{origin:info.site,key:d.key}),'site-remove');remove.append(icon('close'));remove.title=t('Remove');remove.setAttribute('aria-label',t('Remove')+' · '+d.name);return row(d.type,d.name,t(DEVICE_KIND[d.type]||'Device'),remove);})));
  const zoom=el('div','site-segmented');const pct=button(info.zoom+'%',()=>run('site-zoom',{direction:0}),'site-zoom-value');pct.title=t('Reset zoom');
  const out=button('',()=>run('site-zoom',{direction:-1}));out.append(icon('minus'));out.setAttribute('aria-label',t('Zoom out'));const inn=button('',()=>run('site-zoom',{direction:1}));inn.append(icon('plus'));inn.setAttribute('aria-label',t('Zoom in'));zoom.append(out,pct,inn);
  const cookies=info.cookies===1?t('1 cookie'):t('{n} cookies').replace('{n}',info.cookies);
  // "Clear" alone is the glass slider's clear, as in transparent.
  const clear=t('Clear (action)').replace(' (action)','');
  const rows=[row('zoom',t('Zoom'),'',zoom),row('cookies',t('Cookies and site data'),info.cookies?cookies:'',named(button(clear,()=>run('site-data-clear')),clear+' · '+t('Cookies and site data'))),row('cache',t('Cache'),'',named(button(clear,()=>run('site-cache-clear')),clear+' · '+t('Cache')))];
  // 0.70: while cookies from other sites are blocked, this site can be let off (a sign-in or a shop that needs them).
  if(info.othersCookies){const sw=el('input');sw.type='checkbox';sw.setAttribute('role','switch');sw.checked=!!info.othersCookies.allowed;sw.setAttribute('aria-label',t('Allow cookies from other sites'));sw.onchange=()=>{changed='cookies';run('site-others-cookies',{allow:sw.checked});};rows.splice(2,0,row('cookies',t('Allow cookies from other sites'),'',sw));if(changed==='cookies'){const r=row('reload',t('Reload the page to use the new setting.'),'',button(t('Reload'),()=>{changed=null;act('reload');act('close-tool');}));r.classList.add('site-reload');rows.splice(3,0,r);}}
  if(info.hidden)rows.push(row('erase',t('Hidden elements'),String(info.hidden),button(t('Restore'),()=>run('site-erase-restore'))));
  const erase=actionRow('erase',t('Erase elements'),t('Click parts of the page to hide them'),()=>{act('site-erase');act('close-tool');});erase.append(icon('chevron'));rows.push(erase);
  parts.push(group(t('This site'),rows));
  parts.push(group(t('Look'),lookRows(info)));
  if(info.permissions.some(p=>p.decision!=='ask'||!['camera','microphone'].includes(p.permission))||info.devices?.length){const reset=actionRow('reload',t('Reset permissions'),'',async()=>{changed='all';await act('site-permissions-reset');for(const d of info.devices||[])await act('device-remove',{origin:info.site,key:d.key});const fresh=await act('site-info');if(fresh)render(fresh);});reset.classList.add('site-reset');parts.push(group(t('Reset permissions'),[reset]));}
  pane.replaceChildren(...parts);fit();}

 // Look (0.71, site-look.cjs): dark mode, a typeface, a tint and the person's own CSS for this site. Each change is
 // applied to the site's open pages at once and remembered for the site.
 const FONT_CHOICES=[['','Site’s own'],['system','System'],['serif','Serif'],['rounded','Rounded'],['mono','Monospaced'],['readable','Easy to read']];
 const TINTS=['#ff6482','#ff9f0a','#ffd60a','#30d158','#64d2ff','#5e5ce6','#bf5af2'];const TINT_NAMES={'#ff6482':'Pink','#ff9f0a':'Orange','#ffd60a':'Yellow','#30d158':'Green','#64d2ff':'Light blue','#5e5ce6':'Indigo','#bf5af2':'Violet'};
 let cssOpen=false,timer,cssArea;
 function select(label,choices,value,onchange){const box=el('select','site-popup');box.setAttribute('aria-label',label);for(const [v,text] of choices){const o=el('option',null,t(text));o.value=v;o.selected=v===value;box.append(o);}box.onchange=()=>onchange(box.value);return box;}
 function lookRows(info){const look=info.look||{},set=(key,value)=>run('site-look',{key,value});
  const dark=row('dark',t('Dark mode'),'',select(t('Dark mode'),[['','Off'],['auto','Match the Mac'],['on','Always']],look.dark||'',v=>set('dark',v)));
  const fonts=FONT_CHOICES.some(([v])=>v===(look.font||''))?FONT_CHOICES:[...FONT_CHOICES,[look.font,look.font.replace(/^family:/,'')]];
  const font=row('font',t('Typeface'),'',select(t('Typeface'),fonts,look.font||'',v=>set('font',v)));
  const swatches=el('div','site-swatches');swatches.setAttribute('role','radiogroup');swatches.setAttribute('aria-label',t('Tint'));
  for(const c of ['',...TINTS]){const b=button('',()=>set('tint',c),'site-swatch'+(c?'':' none'));b.setAttribute('role','radio');b.setAttribute('aria-checked',String((look.tint||'')===c));const named=t(TINT_NAMES[c]||'No tint');b.setAttribute('aria-label',named);b.title=named;if(c)b.style.setProperty('--swatch',c);b.tabIndex=(look.tint||'')===c?0:-1;swatches.append(b);}
  // One Tab stop; the arrows pick the next tint, as in any radio group.
  swatches.onkeydown=e=>{const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!step)return;e.preventDefault();const all=[...swatches.children],n=all[(all.indexOf(document.activeElement)+step+all.length)%all.length];n.focus();n.click();};
  const tint=row('tint',t('Tint'),'');tint.classList.add('site-tint-row');tint.append(swatches);
  const css=actionRow('css',t('Custom CSS'),look.css?t('On'):'',()=>{cssOpen=!cssOpen;render(info);});css.append(icon('chevron'));css.setAttribute('aria-expanded',String(cssOpen));
  const rows=[dark,font,tint,css];
  if(cssOpen){const area=el('textarea','site-css');area.spellcheck=false;area.value=look.css||'';area.placeholder='body { letter-spacing: .01em }';area.setAttribute('aria-label',t('Custom CSS'));area.maxLength=20000;
   cssArea=area;const save=()=>{if(area!==cssArea)return;clearTimeout(timer);if(area.value!==(look.css||''))act('site-look',{site:info.site,key:'css',value:area.value});};area.oninput=()=>{if(area!==cssArea)return;clearTimeout(timer);timer=setTimeout(save,500);};area.onblur=save;
   area.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();save();}};const wrap=el('div','site-css-row');wrap.append(area);rows.push(wrap);requestAnimationFrame(()=>area.focus());}
  if(Object.keys(look).length){const reset=actionRow('reload',t('Reset look'),'',()=>{cssOpen=false;run('site-look-reset');});reset.classList.add('site-reset');rows.push(reset);}
  return rows;}
 // The popover takes the height of its content.
 function fit(){requestAnimationFrame(()=>{const prefs=$('preferences'),head=document.querySelector('.prefs-heading');act('panel-fit',(head?.offsetHeight||0)+pane.scrollHeight+14);});}
 async function refresh(){const info=await act('site-info');if(info)render(info);}
 window.refreshSiteControls=()=>{changed=null;return refresh();};
})();
