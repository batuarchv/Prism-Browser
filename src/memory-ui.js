// What Prism remembers (0.71): Settings → AI & assistants. Every item user-memory.cjs keeps, as plain rows: click a
// thing you told Prism to change it, × deletes, and learning from use can be switched off. Hidden in Private.
(()=>{
 const pane=document.querySelector('[data-pane=ai]');if(!pane)return;const T=k=>window.prismLocale?.t?.(k)||k;
 const SLOTS={'weekday-morning':'Weekday mornings','weekday-afternoon':'Weekday afternoons','weekday-evening':'Weekday evenings','weekday-night':'Weekday nights','weekend-morning':'Weekend mornings','weekend-afternoon':'Weekend afternoons','weekend-evening':'Weekend evenings','weekend-night':'Weekend nights'};
 const title=document.createElement('h3');title.textContent='What Prism remembers';
 const group=document.createElement('div');group.className='settings-group memory-group';
 group.innerHTML='<label class="setting-row"><span>Learn from how I use Prism<small>Prism notices which sites you open at which part of the day, the tab group names you type and how you change suggested file names and download folders, and uses that in Beam, Organize tabs and downloads. Kept encrypted on this Mac. Never from Private, sign-in, payment, bank or health pages.</small></span><input type="checkbox" id="memory-learn" role="switch"></label><div id="memory-rows"></div><form class="setting-row memory-add" id="memory-add"><input id="memory-text" maxlength="200" placeholder="Tell Prism something to remember" aria-label="Tell Prism something to remember" autocomplete="off"><button type="submit">Add</button></form>';
 const clear=document.createElement('div');clear.className='manager-actions';clear.innerHTML='<button type="button" id="memory-clear">Forget everything</button>';
 const anchor=pane.querySelector('h3');if(anchor)anchor.before(title,group,clear);else pane.append(title,group,clear);
 $('memory-learn').onchange=e=>act('set-setting',{key:'memoryLearn',value:e.target.checked});
 let data=null,editing=null;
 function row(text,id,{editable=false,detail=''}={}){const r=document.createElement('div');r.className='setting-row memory-row';r.dataset.id=id;
  const label=document.createElement('span');label.textContent=text;if(detail){const small=document.createElement('small');small.className='memory-detail';small.textContent=detail;label.append(small);}
  const remove=document.createElement('button');remove.type='button';remove.className='memory-remove';remove.textContent='×';remove.title=T('Forget');remove.setAttribute('aria-label',T('Forget')+': '+text);
  remove.onclick=async e=>{e.stopPropagation();draw(await act('memory-forget',id));};r.append(label,remove);
  if(editable){r.tabIndex=0;r.setAttribute('role','button');const start=()=>edit(r,id,text);r.onclick=start;r.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();start();}};}
  return r;}
 function edit(r,id,text){if(editing)return;editing=id;const form=document.createElement('form');form.className='setting-row memory-edit';const input=document.createElement('input');input.value=text;input.maxLength=200;input.setAttribute('aria-label',T('Change'));
  const save=document.createElement('button');save.type='submit';save.textContent=T('Save');form.append(input,save);r.replaceWith(form);input.focus();input.select();
  const done=async value=>{editing=null;draw(value===null?data:await act('memory-edit',{id,text:value}));};
  form.onsubmit=e=>{e.preventDefault();done(input.value.trim()||text);};input.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();done(null);}};}
 function draw(next){if(next&&typeof next==='object')data=next;const box=$('memory-rows');if(!box||editing)return;box.replaceChildren();if(!data)return;
  for(const f of data.facts)box.append(row(f.text,f.id,{editable:true}));
  for(const h of data.habits)box.append(row(T(SLOTS[h.slot]||h.slot)+' · '+h.sites.join(', '),h.ids[0],{detail:''}));
  if(data.renames.length){const last=data.renames.at(-1);box.append(row(T('How you name files')+' · '+last.to,'renames',{detail:last.from+' → '+last.to}));}
  if(data.groups.length)box.append(row(T('Group names you use')+' · '+data.groups.join(', '),'groups'));
  for(const f of data.folders||[])box.append(row(f.site+' · '+(f.folder||T('Kept in Downloads')),f.id));
  for(const c of data.shortcuts||[])box.append(row(T('Beam shortcut')+' · “'+c.typed+'” → '+(c.title||c.page),c.id,{detail:c.title?c.page:''}));
  const any=box.children.length>0;box.hidden=!any;clear.hidden=!any;}
 // A habit row forgets every site in it.
 $('memory-rows').addEventListener('click',async e=>{const b=e.target.closest('.memory-remove');if(!b)return;const id=b.parentElement.dataset.id;const h=data?.habits.find(x=>x.ids[0]===id);if(h&&h.ids.length>1){e.stopImmediatePropagation();let last;for(const one of h.ids)last=await act('memory-forget',one);draw(last);}},true);
 $('memory-add').onsubmit=async e=>{e.preventDefault();const input=$('memory-text'),text=input.value.trim();if(!text)return;input.value='';draw(await act('memory-add',text));};
 $('memory-clear').onclick=async()=>draw(await act('memory-clear'));
 // The list is read when the pane comes into view, and again when the window regains focus.
 const refresh=async()=>{if(!pane.hidden&&!group.hidden)draw(await act('memory-list'));};
 new MutationObserver(refresh).observe(pane,{attributes:true,attributeFilter:['hidden']});window.addEventListener('focus',refresh);
 window.prism.onState(s=>{const priv=s.space==='private';title.hidden=priv;group.hidden=priv;if(priv){clear.hidden=true;return;}$('memory-learn').checked=s.settings.memoryLearn!==false;if(!data)refresh();});
})();
