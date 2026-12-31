// Settings keeps its explanations behind an (i) button (0.63): each setting shows only its name and control, like
// Safari's settings, and the sentence that said what it does opens in a small bubble from the (i) next to the name.
// The sentence stays in the page (hidden), so Settings search still finds settings by what they do. Status lines
// (a <small> with an id, such as the password or memory status) stay visible because they change.
(() => {
 const content=document.querySelector('#prefs-content');if(!content)return;
 const t=key=>(window.prismLocale?.t||(k=>k))(key);
 let bubble=null,owner=null;
 function close(){bubble?.remove();bubble=null;owner?.setAttribute('aria-expanded','false');owner=null;}
 function open(button,text){if(owner===button){close();return;}close();if(!text)return;
  bubble=document.createElement('div');bubble.className='info-bubble';bubble.setAttribute('role','tooltip');bubble.id='info-bubble';bubble.textContent=text;document.body.append(bubble);
  owner=button;button.setAttribute('aria-expanded','true');button.setAttribute('aria-describedby','info-bubble');
  const r=button.getBoundingClientRect(),w=Math.min(280,innerWidth-24);bubble.style.width='max-content';bubble.style.maxWidth=w+'px';
  const b=bubble.getBoundingClientRect(),left=Math.max(12,Math.min(innerWidth-b.width-12,r.left+r.width/2-b.width/2)),below=r.bottom+8+b.height<innerHeight-8;
  bubble.style.left=left+'px';bubble.style.top=(below?r.bottom+8:r.top-8-b.height)+'px';bubble.dataset.side=below?'below':'above';
  bubble.style.setProperty('--arrow',(r.left+r.width/2-left)+'px');}
 function button(source){const b=document.createElement('button');b.type='button';b.className='info-button';b.setAttribute('aria-label',t('More info'));b.setAttribute('aria-expanded','false');
  // Read when clicked: some explanations change with the setting.
  b.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();open(b,source.textContent.replace(/\s+/g,' ').trim());});
  b.addEventListener('keydown',event=>{if(event.key==='Escape'&&owner===b){event.stopPropagation();close();}});return b;}
 // The name's own text node: the (i) goes right after it, before the hidden explanation. A paragraph with links
 // (Imports' fine print) stays as it is.
 function titleNode(box){for(const node of box.childNodes)if(node.nodeType===3&&node.nodeValue.trim())return node;const strong=box.querySelector(':scope>strong,:scope>b,:scope>span:not(.info-button)');return strong||null;}
 // The (i) sits inside the row's <label>, and a label names its first control, so VoiceOver read every switch and menu
 // as just "switch" (and a click on the name opened the bubble). The control is named by the setting's name alone and
 // described by the hidden explanation; the label points at it again.
 let ids=0;
 function name(row,box,title,small){const control=row.querySelector('input:not([type=hidden]),select,textarea');if(!control||control.closest('.info-button'))return;
  let label=title;if(title.nodeType===3){label=document.createElement('span');label.className='info-name';title.replaceWith(label);label.append(title);}
  label.id||=`setting-name-${++ids}`;small.id||=`setting-info-${ids}`;control.id||=`setting-control-${ids}`;
  if(!control.hasAttribute('aria-label'))control.setAttribute('aria-labelledby',label.id);control.setAttribute('aria-describedby',small.id);if(row.tagName==='LABEL')row.htmlFor=control.id;
  // A select shown as a segmented control (prefs-ui.js) is hidden; its choices are read under the same name.
  const seg=control.nextElementSibling;if(seg?.matches('.segmented')){seg.removeAttribute('aria-label');seg.setAttribute('aria-labelledby',label.id);seg.setAttribute('aria-describedby',small.id);}}
 function rows(root){
  for(const row of root.querySelectorAll('.setting-row:not([data-info])')){row.dataset.info='';
   const small=row.querySelector(':scope>*>small:not([id]),:scope>summary>*>small:not([id])');if(!small)continue;const box=small.parentElement;
   if(!small.textContent.trim()||small.querySelector('a,button,input'))continue;const title=titleNode(box);if(!title)continue;
   small.classList.add('info-text');title.after(button(small));row.classList.add('has-info');name(row,box,title,small);}
  // A pane's own sentence (the header under its name) and section sentences move behind an (i) by the heading.
  for(const hero of root.querySelectorAll('.pane-hero:not([data-info])')){const p=hero.querySelector('p'),h=hero.querySelector('h2');if(!p||!h)continue;hero.dataset.info='';p.classList.add('info-text');h.after(button(p));}
  for(const p of root.querySelectorAll('p.section-description:not(.moved-to-hero):not([data-info])')){p.dataset.info='';if(p.querySelector('a,button,input'))continue;
   let heading=p.previousElementSibling;while(heading&&!/^H[23]$/.test(heading.tagName))heading=heading.previousElementSibling;
   heading??=p.parentElement?.querySelector(':scope>h2,:scope>h3,:scope>div>h2,:scope>div>h3');if(!heading||heading.classList.contains('moved-to-hero')||heading.querySelector('.info-button'))continue;
   p.classList.add('info-text');heading.append(button(p));}}
 let queued=false;const run=()=>{queued=false;rows(content);};
 run();new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(run);}}).observe(content,{childList:true,subtree:true});
 document.addEventListener('pointerdown',event=>{if(bubble&&!event.target.closest?.('.info-bubble,.info-button'))close();},true);
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&bubble){event.stopPropagation();close();}},true);
 content.addEventListener('scroll',close,{passive:true});addEventListener('blur',close);window.prismCloseInfo=close;
})();
