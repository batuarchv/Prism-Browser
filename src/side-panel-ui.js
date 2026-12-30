// Docked extension side panel chrome: header (icon, name, close) and the resize edge. The extension's page itself is a
// separate view main.cjs places under the header.
(()=>{if(new URLSearchParams(location.search).has('tool'))return;
 const box=$('side-panel'),edge=$('side-panel-resize'),root=document.documentElement;let current=null,dragging=null,opened=0,pull=0,going=null,least=280;
 setIcon($('side-panel-close'),'close');$('side-panel-close').onclick=()=>act('side-panel-close');
 function draw(s){const sp=s.sidePanel;root.classList.toggle('has-side-panel',!!sp);
  // The page inside slides in main.cjs (view-slide.cjs); this is the strip above it, on the same curve and time.
  const still=root.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!sp){if(!box.hidden&&!going){const done=()=>{going=null;box.hidden=true;pull=0;box.style.transform='';};if(still)done();else{going=box.animate([{transform:`translateX(${pull}px)`},{transform:`translateX(${box.offsetWidth+6}px)`}],{duration:190,easing:'cubic-bezier(.33,0,.67,.33)',fill:'forwards'});act('panel-moving');going.onfinish=()=>{const a=going;done();a?.cancel();};}}current=null;return;}
  if(going){going.onfinish=null;going.cancel();going=null;}const was=box.hidden;box.hidden=false;if(!dragging)box.style.transform='';
  if(sp.opened!==opened){if((was||pull)&&!still){box.animate([{transform:`translateX(${pull||sp.width+6}px)`},{transform:'none'}],{duration:380,easing:getComputedStyle(root).getPropertyValue('--e-slide')||'ease-out'});act('panel-moving');}opened=sp.opened;}if(!dragging)pull=0;least=sp.least||280;
  if(!dragging)root.style.setProperty('--side-panel-width',sp.width+'px');root.style.setProperty('--side-panel-top',sp.top+'px');root.style.setProperty('--side-panel-header',sp.header+'px');
  // 0.70: a web panel (web-panels.cjs) uses this header too, with its own name and mark.
  const web=sp.kind==='web',ext=web?{name:sp.name,icon:''}:(s.extensions||[]).find(e=>e.id===sp.id),t=window.prismLocale?.t||(k=>k);if(current===(web?'web:':'')+sp.id+(ext?.icon||'')+(ext?.name||''))return;current=(web?'web:':'')+sp.id+(ext?.icon||'')+(ext?.name||'');
  const art=box.querySelector('.side-panel-art');art.replaceChildren();if(web&&window.prismWebPanelArt)art.append(window.prismWebPanelArt({id:sp.id,name:sp.name,url:sp.url}));else if(ext?.icon){const img=document.createElement('img');img.src=ext.icon;img.alt='';art.append(img);}else art.append(icon('extension'));
  box.querySelector('.side-panel-title').textContent=ext?.name||t('Extension');$('side-panel-close').setAttribute('aria-label',t(web?'Close panel':'Close side panel')+(ext?' · '+ext.name:''));$('side-panel-close').title=t(web?'Close panel':'Close side panel');box.setAttribute('aria-label',web?sp.name:t('Extension side panel'));}
 window.prism.onState(draw);
 // Dragging the left edge resizes live; the extension's view returns at the new width when the pointer is released.
 // Past its smallest width the panel follows the finger out; let go there and it closes.
 const widthAt=x=>Math.round(window.innerWidth-6-x);
 edgeDrag(edge,{start:event=>{dragging={start:event.clientX};document.body.classList.add('resizing','side-panel-resizing');},
  move:event=>{const at=Math.min(640,widthAt(event.clientX)),width=Math.max(least,at);pull=Math.max(0,width-Math.max(0,at));root.style.setProperty('--side-panel-width',width+'px');box.style.transform=pull?`translateX(${pull}px)`:'';act('side-panel-resize',Math.max(0,at));},
  end:async()=>{document.body.classList.remove('resizing','side-panel-resizing');const mine=dragging,width=parseInt(getComputedStyle(root).getPropertyValue('--side-panel-width'))||360;await act('side-panel-resize',Math.max(0,width-pull));if(dragging===mine)dragging=null;await act('side-panel-finish-resize');}});
 edge.addEventListener('dblclick',async()=>{await act('side-panel-resize',360);act('side-panel-finish-resize');});
 edge.addEventListener('keydown',async event=>{if(!['ArrowLeft','ArrowRight'].includes(event.key))return;event.preventDefault();const now=parseInt(getComputedStyle(root).getPropertyValue('--side-panel-width'))||360;await act('side-panel-resize',now+(event.key==='ArrowLeft'?16:-16));act('side-panel-finish-resize');});
})();
