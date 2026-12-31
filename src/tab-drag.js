// Sidebar tabs: drag to reorder (the row lifts and follows the pointer, the others slide aside to show the slot, and on
// release it settles there), or drag it over the page to open it in split view: the page shows drop zones for the left,
// right, top and bottom; the middle just switches to the tab. Dropped outside the window it becomes a Lens window, with its
// picture on the pointer until then (0.71). Esc cancels. ⌥↑ and ⌥↓ move the focused tab.
(() => {
 if(typeof toolMode!=='undefined'&&toolMode)return;
 const list=document.getElementById('tabs');if(!list)return;
 const tr=key=>window.prismLocale?.t?.(key)||key;
 const reduced=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;

 // Split drop zones, drawn over a picture of the page (the page itself is hidden while dragging).
 const zone=document.createElement('div');zone.id='split-drop';zone.hidden=true;zone.setAttribute('aria-hidden','true');
 const picture=document.createElement('img');picture.alt='';picture.draggable=false;
 const hint=document.createElement('div');hint.className='split-drop-zone';const hintLabel=document.createElement('span');hint.append(hintLabel);
 // With a split, every page has its own picture, and the zones are worked out inside the page under the pointer.
 const pictures=document.createElement('div');pictures.className='split-drop-pictures';const box=document.createElement('div');box.className='split-drop-box';box.append(hint);
 zone.append(picture,pictures,box);document.body.append(zone);
 const LABELS={left:'Open on the left',right:'Open on the right',top:'Open on top',bottom:'Open below',center:'Open tab'},HERE='Show here';
 let split=null;
 async function begin(id){if(split)return;const s=split={id,side:null,ready:false,last:null};const r=await act('drag-split-begin');
  if(split!==s){act('drag-split-end');return;}if(!r?.area){cancel();return;}
  s.area=r.area;Object.assign(zone.style,{left:r.area.x+'px',top:r.area.y+'px',width:r.area.width+'px',height:r.area.height+'px'});
  s.panes=Array.isArray(r.panes)&&r.panes.length?r.panes:null;s.full=!!r.full;picture.hidden=!!s.panes;
  pictures.replaceChildren(...(s.panes||[]).map(p=>{const img=document.createElement('img');img.alt='';img.draggable=false;if(p.image)img.src=p.image;Object.assign(img.style,{left:p.rect.x-r.area.x+'px',top:p.rect.y-r.area.y+'px',width:p.rect.width+'px',height:p.rect.height+'px'});return img;}));
  if(r.image)picture.src=r.image;else picture.removeAttribute('src');place(null);zone.hidden=false;s.ready=true;if(s.last)over(s.last.x,s.last.y);}
 function place(p){const a=split.area,r=p?.rect||a;Object.assign(box.style,{left:r.x-a.x+'px',top:r.y-a.y+'px',width:r.width+'px',height:r.height+'px'});}
 function sideAt(x,y,a=split.area){const rx=(x-a.x)/a.width,ry=(y-a.y)/a.height;if(rx<0||ry<0||rx>1||ry>1)return null;
  return rx<.3?'left':rx>.7?'right':ry<.3?'top':ry>.7?'bottom':'center';}
 const paneAt=(x,y)=>split.panes?.find(p=>x>=p.rect.x-4&&x<=p.rect.x+p.rect.width+4&&y>=p.rect.y-40&&y<=p.rect.y+p.rect.height+4)||null;
 function over(x,y){if(!split)return;split.last={x,y};if(!split.ready)return;const pane=split.panes?paneAt(x,y):null;let side=split.panes?pane&&sideAt(x,Math.max(y,pane.rect.y),pane.rect):sideAt(x,y);
  // Four pages is the most: then any part of a page means the tab takes that page's place.
  if(side&&split.full&&pane&&pane.id!==split.id)side='center';
  const key=(pane?.id??'')+':'+side;if(key===split.key)return;split.key=key;split.side=side;split.target=pane?.id??null;place(pane);
  hint.dataset.side=side||'';hintLabel.textContent=side?tr(pane&&side==='center'?HERE:LABELS[side]):'';}
 async function drop(){const s=split;split=null;zone.hidden=true;hint.dataset.side='';if(!s)return false;
  if(!s.ready||!s.side){act('drag-split-end');return false;}await act('split-drop',{id:s.id,side:s.side,target:s.target});return true;}
 function cancel(){const s=split;split=null;zone.hidden=true;hint.dataset.side='';if(s)act('drag-split-end');}
 // 0.39.2: dragging a tab up onto Favorites makes it a favorite. While a tab is lifted the grid shows a drop target
 // (also when there are no favorites yet); over it, the row shrinks to a tile and the grid lights up.
 const favorites=document.getElementById('favorites');
 const overFavorites=(x,y)=>{const r=favorites?.getBoundingClientRect();return !!r&&r.height>0&&x>=r.left-6&&x<=r.right+6&&y>=r.top-8&&y<=r.bottom+8;};
 const favoriteIndex=x=>{const tiles=[...favorites.querySelectorAll(':scope > .favorite')];const i=tiles.findIndex(t=>{const r=t.getBoundingClientRect();return x<r.left+r.width/2;});return i<0?tiles.length:i;};
 const outside=x=>{const r=document.getElementById('sidebar')?.getBoundingClientRect();return !!r&&x>r.right+4;};
 window.prismSplitDrag={begin,over,drop,cancel,outside};

 // Reordering.
 let drag=null,suppressClick=false;
 const rows=()=>[...list.querySelectorAll(':scope > .tab:not(.group-folded)')];
 // 0.50: hold a dragged tab over the middle of another tab (or over a group's header) and it joins that tab's group.
 let groupTimer=0;
 function clearGroupTarget(){clearTimeout(groupTimer);groupTimer=0;if(!drag)return;drag.pendingGroup=null;if(drag.groupTarget){drag.groupTarget.classList.remove('group-target');drag.groupTarget=null;}}
 function groupHover(x,y){if(!drag||drag.row.closest('.tab')?.classList.contains('pinned'))return false;
  const head=[...list.querySelectorAll(':scope > .tab-group-head')].find(h=>{const r=h.getBoundingClientRect();return y>=r.top&&y<=r.bottom;});
  if(head){const members=rows().filter(r=>r.classList.contains('in-group')&&state.tabs.find(t=>t.id===Number(r.dataset.tabId))?.group===head.dataset.group);const last=[...list.querySelectorAll(':scope > .tab.in-group')].filter(r=>state.tabs.find(t=>t.id===Number(r.dataset.tabId))?.group===head.dataset.group).at(-1);
   if(last&&last!==drag.row){if(drag.groupTarget!==head){clearGroupTarget();resetOthers();head.classList.add('group-target');drag.groupTarget=head;drag.groupId=Number(last.dataset.tabId);}return true;}}
  const over=rows().find(r=>{if(r===drag.row||r.classList.contains('pinned'))return false;const b=r.getBoundingClientRect();return y>=b.top+b.height*.28&&y<=b.bottom-b.height*.28;});
  if(!over){clearGroupTarget();return false;}
  if(drag.groupTarget===over)return true;
  if(drag.pendingGroup!==over){clearGroupTarget();drag.pendingGroup=over;groupTimer=setTimeout(()=>{if(!drag||drag.pendingGroup!==over)return;resetOthers();over.classList.add('group-target');act('haptic');drag.groupTarget=over;drag.groupId=Number(over.dataset.tabId);},380);}
  return !!drag.groupTarget;}
 function slotFor(y){let best=0,dist=Infinity;drag.rects.forEach((r,i)=>{const d=Math.abs(r.top+r.height/2-y);if(d<dist){dist=d;best=i;}});return best;}
 function layout(target){const order=drag.items.filter(el=>el!==drag.row);order.splice(target,0,drag.row);
  order.forEach((el,i)=>{if(el===drag.row)return;el.style.transform=`translateY(${drag.rects[i].top-drag.rects[drag.items.indexOf(el)].top}px)`;});drag.target=target;drag.order=order;}
 function resetOthers(){for(const el of drag.items)if(el!==drag.row)el.style.transform='';drag.target=drag.start;drag.order=drag.items;}
 // Pressing a tab opens it, which draws the rows again; the drag goes on with the new row, not the one that is gone (0.71:
 // dragging a tab that wasn't open often did nothing).
 function start(){drag.items=rows();if(!drag.items.includes(drag.row))drag.row=drag.items.find(r=>r.dataset.tabId===drag.row.dataset.tabId);if(!drag.row){drag=null;return false;}drag.start=drag.items.findIndex(el=>el.dataset.tabId===drag.row.dataset.tabId);if(drag.start<0){drag=null;return;}
  drag.row=drag.items[drag.start];list.setPointerCapture(drag.pointer);drag.rects=drag.items.map(el=>el.getBoundingClientRect());drag.target=drag.start;drag.order=drag.items;drag.started=true;
  window.tabsDragging=true;document.documentElement.classList.add('tab-dragging');favorites?.classList.add('tab-drop-ready');list.classList.add('reordering');drag.row.classList.add('lifted');window.addEventListener('keydown',onKey,true);return true;}
 const beyond=(x,y)=>x<-8||y<-8||x>innerWidth+8||y>innerHeight+8;
 function pull(on){drag.pulling=on;drag.row.classList.toggle('to-lens',on);act('tab-carry',on?{id:Number(drag.row.dataset.tabId)}:null);
  if(!on)return;if(drag.splitting){drag.splitting=false;drag.row.classList.remove('to-split');cancel();}if(drag.favorite){drag.favorite=false;favorites.classList.remove('tab-drop-over');drag.row.classList.remove('to-favorite');}clearGroupTarget();resetOthers();drag.row.style.setProperty('--lift','none');}
 function clear(d){window.removeEventListener('keydown',onKey,true);favorites?.classList.remove('tab-drop-ready','tab-drop-over');list.classList.remove('reordering');for(const el of d.items){el.style.transform='';el.classList.remove('lifted','settling','to-split','to-lens');el.style.removeProperty('--lift');}
  window.tabsDragging=false;document.documentElement.classList.remove('tab-dragging');tabKey='';renderTabs();}
 async function finish(commit){const d=drag;drag=null;if(!d)return;try{
  if(d.pulling){act('tab-carry',null);if(commit)await act('tab-to-lens',{id:Number(d.row.dataset.tabId)});clear(d);return;}
  if(d.splitting){const opened=commit&&await drop();if(!opened)cancel();return;}
  if(d.favorite){if(commit)await act('tab-to-favorite',{id:Number(d.row.dataset.tabId),index:d.favoriteIndex});return;}
  if(d.groupTarget){const target=d.groupId;d.groupTarget.classList.remove('group-target');clearTimeout(groupTimer);if(commit)await act('tab-group',{id:Number(d.row.dataset.tabId),target});return;}
  const slot=commit?d.rects[d.target]:d.rects[d.start],from=d.rects[d.start];if(!commit)for(const el of d.items)if(el!==d.row)el.style.transform='';
  d.row.classList.remove('lifted');d.row.classList.add('settling');d.row.style.setProperty('--lift',`translate(0px,${slot.top-from.top}px)`);
  if(!reduced())await new Promise(resolve=>setTimeout(resolve,180));
  if(commit&&d.target!==d.start){const next=d.order[d.target+1];for(const el of d.order)list.append(el);act('tab-reorder',{id:Number(d.row.dataset.tabId),beforeId:next?Number(next.dataset.tabId):null});}}finally{clear(d);}}
 function onKey(event){if(event.key==='Escape'&&drag){event.preventDefault();event.stopPropagation();if(drag.splitting){cancel();drag.splitting=false;}finish(false);}}
 list.addEventListener('pointerdown',event=>{const row=event.target.closest('.tab');if(!row||!list.contains(row)||event.button!==0||!row.dataset.tabId||event.target.closest('.tab-close,input'))return;
  drag={row,pointer:event.pointerId,x:event.clientX,y:event.clientY,started:false,splitting:false};});
 window.addEventListener('pointermove',event=>{if(!drag||event.pointerId!==drag.pointer)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(!drag.started){if(Math.hypot(dx,dy)<5||!start())return;}
  if(beyond(event.clientX,event.clientY)){if(!drag.pulling)pull(true);return;}
  if(drag.pulling)pull(false);
  if(outside(event.clientX)){if(!drag.splitting){drag.splitting=true;resetOthers();drag.row.classList.add('to-split');begin(Number(drag.row.dataset.tabId));}
   over(event.clientX,event.clientY);drag.row.style.setProperty('--lift',`translate(${dx}px,${dy}px) scale(.96)`);return;}
  if(drag.splitting){drag.splitting=false;drag.row.classList.remove('to-split');cancel();}
  if(overFavorites(event.clientX,event.clientY)){if(!drag.favorite){drag.favorite=true;resetOthers();favorites.classList.add('tab-drop-over');drag.row.classList.add('to-favorite');}drag.favoriteIndex=favoriteIndex(event.clientX);drag.row.style.setProperty('--lift',`translate(${dx}px,${dy}px) scale(.9)`);return;}
  if(drag.favorite){drag.favorite=false;favorites.classList.remove('tab-drop-over');drag.row.classList.remove('to-favorite');}
  drag.row.style.setProperty('--lift',`translate(${Math.max(-12,Math.min(12,dx))}px,${dy}px)`);if(groupHover(event.clientX,event.clientY)&&drag.groupTarget)return;const target=slotFor(event.clientY);if(target!==drag.target&&!drag.pendingGroup){layout(target);act('haptic');}});
 const end=event=>{if(!drag||event.pointerId!==drag.pointer)return;if(drag.started){suppressClick=true;finish(event.type==='pointerup');}else drag=null;};
 // Window-level, because hiding the page for the drop zones can take the pointer capture away mid-drag.
 window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);window.addEventListener('blur',()=>{if(drag?.started)finish(false);});
 // The click that ends a drag must not select or close the tab.
 list.addEventListener('click',event=>{if(suppressClick){suppressClick=false;event.preventDefault();event.stopImmediatePropagation();}},true);
 // Keyboard: ↑ ↓ Home End move between tabs, Delete closes the focused one, ⇧F10 or the menu key opens the tab menu, ⌥↑ / ⌥↓ move the focused tab.
 list.addEventListener('keydown',event=>{const main=event.target.closest?.('.tab-main');if(!main||event.altKey)return;const all=rows().map(row=>row.querySelector('.tab-main')),i=all.indexOf(main);
  if(event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10')){event.preventDefault();act('tab-menu',Number(main.closest('.tab').dataset.tabId));return;}
  // Held down, Delete closes one tab, not a run of them; the next tab takes the keyboard only once this one is gone.
  if((event.key==='Delete'||event.key==='Backspace')&&!event.metaKey&&!event.ctrlKey){event.preventDefault();if(event.repeat)return;const stay=all[i+1]||all[i-1],id=Number(main.closest('.tab').dataset.tabId);
   window.prismCloseFocus=stay?{closing:id,stay:Number(stay.closest('.tab').dataset.tabId),at:performance.now()}:null;main.closest('.tab').querySelector('.tab-close')?.click();return;}
  const next={ArrowUp:all[i-1],ArrowDown:all[i+1],Home:all[0],End:all.at(-1)}[event.key];if(next){event.preventDefault();main.tabIndex=-1;next.tabIndex=0;next.focus();}});
 list.addEventListener('keydown',event=>{if(!event.altKey||!['ArrowUp','ArrowDown'].includes(event.key))return;const row=event.target.closest('.tab');if(!row)return;
  const all=rows(),i=all.indexOf(row),up=event.key==='ArrowUp';const target=up?all[i-1]:all[i+2];if(up&&!target)return;if(!up&&i>=all.length-1)return;
  event.preventDefault();const id=Number(row.dataset.tabId);window.prismRefocusTab=id;act('tab-reorder',{id,beforeId:target?Number(target.dataset.tabId):null});});
})();
