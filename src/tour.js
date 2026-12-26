// "Show me around" (0.46): a short guided tour that points at the real controls, one at a time, with a glass card
// beside each. It follows the welcome guide the first time, and Help → Show Me Around, Beam or Settings bring it back.
// Steps whose control is hidden right now (a collapsed sidebar, no extensions) are skipped. Esc ends it, ← → move.
(() => {
 if(typeof toolMode!=='undefined'&&toolMode)return;
 const t=key=>window.prismLocale?.t?.(key)||key;
 // [target selector or '' for the page, title, text, keys: shortcut ids (shown as the person's own key) or labels]
 const steps=[
  ['#address-form','Address bar','Type an address or a search. On an article, Reader shows just the story.',['address','reader']],
  ['#protocol','Site controls and Prism Shield','See what Prism Shield blocked on this site, and set its permissions, zoom and more.',[]],
  ['.space-switcher','Spaces','Work and life apart, each with its own tabs, colours and sign-ins. Swipe with two fingers in the sidebar to switch.',['⌃ 1–9']],
  ['#favorites','Favorites','Your everyday sites, one click away. Drag a tab here to add it.',[]],
  ['#section-new-tab','New tab and Beam','Beam opens a page, finds any tab or setting, does sums and converts money.',['new-tab','beam']],
  ['#tabs','Tabs','Idle tabs sleep to save memory. Tidy puts the quiet ones away, and Undo brings them back.',['tidy','⌘ Z']],
  ['','Lens','Shift-click a link to peek at it without leaving the page. Keep open turns it into a small quick browser.',['⇧ click','lens-window']],
  ['','Keep what you find','Save a song or video from YouTube and SoundCloud, or the biggest version of any image.',['save-media','save-image']],
  ['','Boards','Right-click an image → Add to Board. Each space has its own moodboard, with every source kept.',['board']],
  ['#spectrum','Spectrum','Your day as a band of light. Click it to see where the time went; Focus keeps you making.',['focus']],
  ['#extensions','Extensions','Add Chrome extensions and reach them here.',[]],
  ['#downloads','Downloads','Files you download appear here. Drag one straight into another app.',['downloads']],
  ['#settings','Settings','Make Prism yours. Help → Show Me Around brings this tour back.',['settings']],
  // The last card hands over to Discover Prism, the page with what only Prism does (discover.cjs).
  ['','There’s more','A few things only Prism does, in one place.',[]]];
 const layer=document.createElement('div');layer.id='tour';layer.hidden=true;layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-labelledby','tour-title');
 layer.innerHTML='<div class="tour-spot"></div><section class="tour-card"><p class="tour-count"></p><h2 id="tour-title"></h2><p class="tour-text"></p><div class="tour-keys"></div><footer><button type="button" class="tour-skip">Skip</button><button type="button" class="tour-back">Back</button><button type="button" class="tour-next primary">Next</button></footer></section>';
 document.body.append(layer);
 const spot=layer.querySelector('.tour-spot'),card=layer.querySelector('.tour-card');let index=0,shown=[];
 const visible=sel=>{if(!sel)return true;const el=document.querySelector(sel);if(!el||el.closest('[hidden]'))return false;const r=el.getBoundingClientRect();return r.width>4&&r.height>4&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight;};
 function place(){const [sel]=shown[index];const el=sel&&document.querySelector(sel);const pad=6;
  if(!el){spot.classList.add('page');spot.style.borderRadius='';const main=document.querySelector('main')?.getBoundingClientRect()||{left:0,top:0,width:innerWidth,height:innerHeight};Object.assign(spot.style,{left:main.left+40+'px',top:main.top+60+'px',width:Math.max(0,main.width-80)+'px',height:Math.max(0,main.height-120)+'px'});
   const w=card.offsetWidth,h=card.offsetHeight;Object.assign(card.style,{left:Math.round(main.left+(main.width-w)/2)+'px',top:Math.round(main.top+(main.height-h)/2)+'px'});return;}
  // The ring sits the same distance from the control on every side, on whole pixels, with the control's own corner
  // radius. Near a window edge it comes in closer on all sides rather than being cut off at one (the download button
  // at the foot of the sidebar used to sit low in a ring clipped at the bottom).
  spot.classList.remove('page');const r=el.getBoundingClientRect(),ring=Math.max(2,Math.min(pad,r.top-2,r.left-2,innerWidth-r.right-2,innerHeight-r.bottom-2));
  const left=Math.round(r.left-ring),top=Math.round(r.top-ring),box={left,top,width:Math.round(r.right+ring)-left,height:Math.round(r.bottom+ring)-top};
  const own=parseFloat(getComputedStyle(el).borderTopLeftRadius)||0;
  Object.assign(spot.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px',borderRadius:Math.round(Math.min(box.height/2,Math.max(10,own+ring)))+'px'});
  // Controls in the sidebar get the card on their right; toolbar controls get it underneath.
  const w=card.offsetWidth,h=card.offsetHeight,gap=14,side=document.getElementById('sidebar')?.contains(el)&&box.left+box.width+gap+w<innerWidth-12;
  let x=side?box.left+box.width+gap:box.left+box.width/2-w/2,y=side?box.top+Math.min(box.height,80)/2-h/2+10:box.top+box.height+gap;
  if(!side&&y+h>innerHeight-12)y=box.top-h-gap;x=Math.max(12,Math.min(innerWidth-w-12,x));y=Math.max(12,Math.min(innerHeight-h-12,y));
  Object.assign(card.style,{left:Math.round(x)+'px',top:Math.round(y)+'px'});}
 function draw(){const [,title,text,keys]=shown[index];layer.querySelector('.tour-count').textContent=t('{n} of {total}').replace('{n}',index+1).replace('{total}',shown.length);
  layer.querySelector('#tour-title').textContent=t(title);layer.querySelector('.tour-text').textContent=t(text);
  const mac=document.documentElement.dataset.platform!=='win'&&document.documentElement.dataset.platform!=='linux',label=k=>window.prismShortcutKeys?.label(typeof state!=='undefined'?state?.settings?.shortcuts:undefined,k,mac)??k;
  layer.querySelector('.tour-keys').replaceChildren(...keys.map(label).filter(Boolean).map(k=>Object.assign(document.createElement('kbd'),{textContent:k})));
  layer.querySelector('.tour-back').hidden=index===0;layer.querySelector('.tour-skip').hidden=index===shown.length-1;layer.querySelector('.tour-next').textContent=t(index===shown.length-1?(shown[index][1]==='There’s more'?'Discover Prism':'Done'):'Next');
  card.classList.remove('arrive');void card.offsetWidth;card.classList.add('arrive');place();layer.querySelector('.tour-next').focus({focusVisible:false});}
 function start(){if(typeof onboardingOpen!=='undefined'&&onboardingOpen)return;if(typeof panel!=='undefined'&&panel&&typeof closePanel==='function')closePanel();if(typeof suggestionsOpen!=='undefined'&&suggestionsOpen&&typeof dismissSuggestions==='function')dismissSuggestions();
  shown=steps.filter(([sel])=>visible(sel));index=0;if(!shown.length)return;window.tourOpen=true;layer.hidden=false;
  for(const el of [document.querySelector('main'),document.getElementById('sidebar')])if(el)el.inert=true;if(typeof overlay==='function')overlay();draw();}
 function end(){if(layer.hidden)return;layer.hidden=true;window.tourOpen=false;for(const el of [document.querySelector('main'),document.getElementById('sidebar')])if(el)el.inert=false;if(typeof overlay==='function')overlay();act('set-setting',{key:'tourDone',value:true});}
 function move(delta){const next=index+delta;if(next<0)return;if(next>=shown.length){const more=shown[index]?.[1]==='There’s more';end();if(more)act('discover');return;}index=next;draw();}
 layer.querySelector('.tour-next').onclick=()=>move(1);layer.querySelector('.tour-back').onclick=()=>move(-1);layer.querySelector('.tour-skip').onclick=end;
 layer.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();end();}else if(event.key==='ArrowRight'){event.preventDefault();move(1);}else if(event.key==='ArrowLeft'){event.preventDefault();move(-1);}
  else if(event.key==='Tab'){const els=[...card.querySelectorAll('button')].filter(b=>!b.hidden);const i=els.indexOf(document.activeElement);event.preventDefault();els[(i+(event.shiftKey?-1:1)+els.length)%els.length]?.focus();}});
 addEventListener('resize',()=>{if(!layer.hidden)place();});
 window.prism.onFeedback(({kind})=>{if(kind==='tour')start();});
 window.prismTour={start,end,isOpen:()=>!layer.hidden,steps:()=>shown.map(([sel,title])=>sel||title)};
})();
