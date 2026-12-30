// The sidebar's half of 0.71's tab pictures and link drop (tab-pictures.cjs, action tab-drop in main.cjs).
// - Rest the pointer on a tab: after half a second its picture appears beside it; from then on the next tab's comes at once.
// - Drag a link or a picture from a page onto the tabs: a line shows where it will open.
(()=>{
 if(typeof toolMode!=='undefined'&&toolMode)return;
 const list=document.getElementById('tabs'),area=document.querySelector('.sidebar-scroll');if(!list||!area)return;
 // ── Preview ──
 const REST=480,WARM=350;let over=null,timer=0,shown=false,hiddenAt=0;
 const on=()=>state?.settings?.tabPreviews!==false&&!window.tabsDragging&&!window.favoritesDragging&&!window.prismSwiping;
 function hide(){clearTimeout(timer);timer=0;over=null;if(shown){shown=false;hiddenAt=Date.now();act('tab-preview',null);}}
 function show(row){if(over!==row||!row.isConnected||!on())return;const r=row.getBoundingClientRect(),side=document.getElementById('sidebar').getBoundingClientRect();shown=true;
  act('tab-preview',{id:Number(row.dataset.tabId),anchor:{right:side.right,y:r.top,height:r.height}});}
 list.addEventListener('pointerenter',()=>{if(on())act('tab-preview',{});});
 list.addEventListener('pointerover',event=>{if(event.pointerType==='touch'||event.buttons)return;const row=event.target.closest('.tab');if(!row||row===over)return;if(!on()){hide();return;}
  clearTimeout(timer);over=row;const id=Number(row.dataset.tabId),tab=state.tabs.find(t=>t.id===id);
  // The picture says what the tooltip would, so both never show.
  row.querySelector('.tab-main')?.removeAttribute('title');
  if(!tab||id===state.activeId||!tab.url){if(shown){shown=false;hiddenAt=Date.now();act('tab-preview',null);}return;}
  timer=setTimeout(()=>show(row),shown||Date.now()-hiddenAt<WARM?40:REST);});
 list.addEventListener('pointerleave',hide);
 for(const type of ['pointerdown','contextmenu','keydown'])list.addEventListener(type,hide,true);
 area.addEventListener('scroll',hide,{passive:true});area.addEventListener('wheel',hide,{passive:true});addEventListener('blur',hide);
 // ── Links dropped on the tabs ──
 const line=document.createElement('i');line.className='tab-drop-line';line.hidden=true;line.setAttribute('aria-hidden','true');document.body.append(line);
 let before=undefined;
 const isLink=event=>{const types=[...event.dataTransfer.types];return types.includes('text/uri-list')&&!types.some(t=>t.startsWith('application/x-prism'));};
 const rows=()=>[...list.querySelectorAll(':scope > .tab:not(.pinned):not(.group-folded)')].filter(r=>r.dataset.tabId);
 function place(y){const all=rows(),next=all.find(r=>{const b=r.getBoundingClientRect();return y<b.top+b.height/2;})||null,last=all.at(-1),box=list.getBoundingClientRect(),area=(next||last)?.getBoundingClientRect();
  const id=next?Number(next.dataset.tabId):null;if(id!==before){if(before!==undefined)act('haptic');before=id;}
  const top=area?(next?area.top:area.bottom):box.top+4;line.style.transform=`translate(${Math.round((area||box).left+8)}px,${Math.round(top)}px)`;line.style.width=Math.max(40,(area||box).width-16)+'px';line.hidden=false;}
 function end(){line.hidden=true;before=undefined;}
 area.addEventListener('dragover',event=>{if(!isLink(event)||event.target.closest?.('#favorites'))return;event.preventDefault();event.dataTransfer.dropEffect=/copy/i.test(event.dataTransfer.effectAllowed)||event.dataTransfer.effectAllowed==='all'||event.dataTransfer.effectAllowed==='uninitialized'?'copy':'link';hide();place(event.clientY);});
 area.addEventListener('dragleave',event=>{if(!area.contains(event.relatedTarget))end();});
 area.addEventListener('drop',event=>{if(!isLink(event)||event.target.closest?.('#favorites'))return;event.preventDefault();const url=event.dataTransfer.getData('text/uri-list').split(/\r?\n/).find(l=>l&&!l.startsWith('#')),at=before;end();if(/^https?:/i.test(url||''))act('tab-drop',{url,beforeId:at??null});});
 addEventListener('dragend',end);
 window.prismTabExtras={hide,place,end};
})();
