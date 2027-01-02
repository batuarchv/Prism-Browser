// Settings → General → Keyboard (0.70, shortcut-keys.js): every menu command a person can rebind, grouped as in the
// menu bar. Click a key to change it, then press the new keys; Delete clears it, Escape keeps the old one. A key that
// another command had moves here (that one is left without a key, and the row says so). While a row listens, main.cjs
// sends the keys here instead of to the menu.
(()=>{if(!new URLSearchParams(location.search).has('tool'))return;
 const keys=window.prismShortcutKeys,content=$('prefs-content'),nav=$('prefs-nav');if(!keys||!content||!nav)return;
 const t=k=>window.prismLocale?.t?.(k)||k,mac=navigator.platform.startsWith('Mac');
 const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;};
 const pane=el('section');pane.dataset.pane='keyboard';pane.hidden=true;content.append(pane);
 const button=el('button',null,'Keyboard');button.type='button';button.dataset.section='keyboard';button.onclick=()=>openPanel('keyboard');button.prepend(icon('keyboard'));nav.append(button);
 const intro=el('p','section-description','Change the keys for Prism’s commands. Click a shortcut, then press the new keys.');
 const list=el('div','shortcut-groups'),note=el('p','shortcut-note');note.setAttribute('role','status');note.hidden=true;
 const restore=el('button','shortcut-restore','Restore All Defaults');restore.type='button';restore.onclick=()=>{stop();act('shortcuts-reset');};
 pane.append(intro,note,list,restore);
 const MENUS=['File','View','History','Window','Edit','Bookmarks','Downloads','Prism'];
 let saved={},listening=null,lastKey='';
 const label=id=>t(keys.COMMANDS.find(c=>c.id===id)?.label||id);
 function say(text){note.textContent=text;note.hidden=!text;}
 function stop(){if(!listening)return;listening.classList.remove('listening');listening.textContent=listening.dataset.shown||t('None');listening=null;act('shortcut-record',false);}
 function listen(chip){if(listening===chip){stop();return;}stop();listening=chip;chip.classList.add('listening');chip.textContent=t('Type shortcut…');say('');act('shortcut-record',true);}
 // Keys arrive from main.cjs while a row listens (and from the page itself as a fallback off macOS).
 window.prismShortcutKey=async({accelerator,key,plain})=>{if(!listening)return;const chip=listening,id=chip.dataset.id;
  if(key==='Escape'&&plain){stop();return;}
  if((key==='Backspace'||key==='Delete')&&plain){stop();const r=await act('shortcut-set',{id,accelerator:''});saved=r?.shortcuts||saved;draw();say(t('{command} has no shortcut now.').replace('{command}',label(id)));return;}
  if(!accelerator){say(t('Use ⌘ or ⌃ with a letter, number or symbol, or a function key.'));chip.animate?.([{translate:'-3px 0'},{translate:'3px 0'},{translate:'0 0'}],{duration:180});return;}
  const other=keys.conflict(saved,id,accelerator);
  if(other==='reserved'){say(t('{key} stays with macOS and text editing. Choose another.').replace('{key}',keys.display(accelerator,mac)));return;}
  stop();const r=await act('shortcut-set',{id,accelerator});saved=r?.shortcuts||saved;draw();
  say(other?t('{key} moved from {other} to {command}.').replace('{key}',keys.display(accelerator,mac)).replace('{other}',label(other)).replace('{command}',label(id)):'');};
 // Off macOS (and in tests) the pane's own key events are the fallback.
 pane.addEventListener('keydown',e=>{if(!listening||/^(Meta|Control|Alt|Shift)$/.test(e.key))return;e.preventDefault();e.stopPropagation();window.prismShortcutKey({accelerator:keys.fromEvent(e,mac),key:e.key,plain:!e.metaKey&&!e.ctrlKey&&!e.altKey});},true);
 function draw(){const now=keys.current(saved);intro.textContent=t('Change the keys for Prism’s commands. Click a shortcut, then press the new keys.');restore.textContent=t('Restore All Defaults');list.replaceChildren(...MENUS.map(menu=>{const rows=keys.COMMANDS.filter(c=>c.menu===menu);if(!rows.length)return null;
  const box=el('div','settings-group shortcut-group');
  for(const c of rows){const row=el('div','setting-row shortcut-row'),name=el('span',null,t(c.label)),chip=el('button','shortcut-key'),changed=Object.prototype.hasOwnProperty.call(saved,c.id);
   const plain=window.PrismSettingsWords?.GLOSS[c.id];if(plain)name.append(el('em','gloss',t(plain)));
   chip.type='button';chip.dataset.id=c.id;chip.dataset.shown=now[c.id]?keys.display(now[c.id],mac):t('None');chip.textContent=chip.dataset.shown;chip.classList.toggle('empty',!now[c.id]);chip.setAttribute('aria-label',t(c.label)+': '+chip.dataset.shown+'. '+t('Click to change'));chip.onclick=()=>listen(chip);
   const back=el('button','shortcut-reset');back.type='button';back.append(icon('reload'));back.title=t('Use the default')+(c.key?' ('+keys.display(c.key,mac)+')':'');back.setAttribute('aria-label',back.title);back.hidden=!changed;back.onclick=async()=>{stop();const r=await act('shortcut-set',{id:c.id,reset:true});saved=r?.shortcuts||saved;draw();say('');};
   const end=el('span','shortcut-end');end.append(back,chip);row.append(name,end);row.classList.toggle('changed',changed);box.append(row);}
  return [el('h3',null,t(menu==='Prism'?'Prism':menu)),box];}).flat().filter(Boolean));restore.disabled=!Object.keys(saved).length;}
 window.prism.onState(s=>{const next=s.settings?.shortcuts||{};const key=JSON.stringify(next);if(key===lastKey)return;lastKey=key;saved=next;if(!listening)draw();});
 window.addEventListener('prism-keyboard-layout',()=>{if(!listening)draw();});
 window.prism.onPanelHidden?.(stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 window.prism.onPanel?.(section=>{if(section!=='keyboard')stop();});
 draw();
})();
