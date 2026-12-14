// Reader page (reader.cjs), shown in Lens as a book: draws the article tree with DOM calls only (no HTML parsing), cuts it
// into pages like Apple Books (two side by side when the Lens is wide enough), turns pages with the arrow keys, Space,
// a swipe or a click in the margin, and sends the reader's choices back. When Apple Intelligence has tidied the
// article, the leftovers it found are hidden and its summary opens the chapter; "Show original" brings them back.
// Links never navigate this page: they open in a tab (⌘: in the background).
(()=>{const $=id=>document.getElementById(id),root=document.documentElement,scroller=$('reader-scroll'),article=$('reader-article');
 let prefs={font:'newyork',size:19,theme:'auto',width:'normal',layout:'pages',ai:true},dark=false,language='en',current=null,tidy=null,original=false,working=false,page=0,pages=1,view=0,still=false;
 const t=key=>globalThis.PrismLanguages?PrismLanguages.translate(language,key):key;
 const TAGS=new Set(['p','h1','h2','h3','h4','h5','h6','ul','ol','li','blockquote','pre','code','em','i','strong','b','u','s','sub','sup','small','mark','br','hr','a','img','figure','figcaption','table','thead','tbody','tr','td','th','caption','dl','dt','dd','q','cite','time','abbr','kbd','var','samp','del','ins']);
 function build(node,depth=0){if(typeof node==='string')return document.createTextNode(node);if(!Array.isArray(node)||depth>60||!TAGS.has(node[0]))return document.createTextNode('');
  const [tag,attrs={},...kids]=node,el=document.createElement(tag);
  if(tag==='a'&&/^(https?:|mailto:)/.test(attrs.href||'')){el.href=attrs.href;el.rel='noreferrer';}
  if(tag==='img'&&/^https?:\/\//.test(attrs.src||'')){el.src=attrs.src;el.alt=String(attrs.alt||'');el.decoding='async';el.referrerPolicy='no-referrer';el.onerror=()=>{el.remove();relayout();};el.onload=()=>relayout();}
  if(tag==='ol'&&attrs.start)el.start=+attrs.start||1;if((tag==='td'||tag==='th')&&attrs.colspan)el.colSpan=+attrs.colspan||1;
  for(const k of kids)el.append(build(k,depth+1));return el;}
 function when(value){const d=new Date(value);return isNaN(d)?'':d.toLocaleDateString(language,{year:'numeric',month:'long',day:'numeric'});}
 const paged=()=>prefs.layout!=='scroll';
 // ---- Pages ----
 // A view is the scroller's width; columns are cut so that one view holds one page, or two on a wide Lens. The gap
 // between columns is twice the page margin, so moving by a view's width lands exactly on the next page(s).
 function measure(){const W=scroller.clientWidth,scale=prefs.size/19,col=Math.round(({narrow:440,normal:540,wide:660}[prefs.width]||540)*scale);
  const cols=paged()&&W>=Math.min(900,col*2+140)?2:1;const margin=Math.max(paged()?40:24,Math.floor((W-cols*col)/(2*cols)));
  root.style.setProperty('--margin',margin+'px');root.style.setProperty('--gap',margin*2+'px');root.style.setProperty('--cols',String(cols));root.style.setProperty('--col',col+'px');root.dataset.cols=String(cols);
  view=W;return cols;}
 // The block nearest the top of what is on screen, so a relayout (new size, face or theme) keeps the place.
 function anchor(){const box=scroller.getBoundingClientRect();for(const el of $('reader-body').children){const r=el.getBoundingClientRect();if(paged()?r.right>box.left+4&&r.left<box.right:r.bottom>box.top+4)return el;}return null;}
 function relayout(keep=anchor()){if(!current)return;const cols=measure();
  if(!paged()){count();return;}
  pages=Math.max(1,Math.ceil((scroller.scrollWidth-4)/view));let to=page;
  if(keep){const left=keep.getBoundingClientRect().left-scroller.getBoundingClientRect().left+scroller.scrollLeft;to=Math.floor((left+4)/view);}
  go(Math.min(to,pages-1),true);void cols;}
 function go(n,instant=false){if(!paged())return;page=Math.max(0,Math.min(pages-1,n));scroller.scrollTo({left:page*view,behavior:instant||still?'auto':'smooth'});count();}
 function turn(step){if(!paged()){scroller.scrollBy({top:step*(scroller.clientHeight-60),behavior:still?'auto':'smooth'});return;}
  const before=page;go(page+step);if(page!==before)reading();}
 function count(){const cols=+root.dataset.cols||1;
  if(!paged()){const max=scroller.scrollHeight-scroller.clientHeight;const pct=max>0?Math.round(scroller.scrollTop/max*100):100;$('reader-left').textContent=pct+'%';return;}
  // Page numbers count columns: a spread shows two of them.
  const total=Math.max(1,Math.ceil((scroller.scrollWidth-4)/(view/cols))),first=page*cols+1;
  $('reader-page-a').textContent=String(Math.min(first,total));$('reader-page-b').textContent=first+1<=total?String(first+1):'';
  const left=Math.max(0,total-(first+cols-1));$('reader-left').textContent=left?t(left===1?'1 page left':'{n} pages left').replace('{n}',left):t('Last page');}
 function reading(){document.body.classList.add('reading');}
 // ---- The article ----
 function render(next,keepPlace=false){current=next;const keep=keepPlace?anchor():null;document.title=next.title||t('Reader');root.lang=next.lang||'';root.dir=next.dir||'ltr';
  $('reader-site').textContent=next.site||'';$('reader-title').textContent=next.title||'';
  const meta=[next.byline,when(next.published),t('{n} min read').replace('{n}',next.minutes||1)].filter(Boolean);$('reader-meta').textContent=meta.join(' · ');
  const body=$('reader-body'),hide=new Set(tidy&&!original?tidy.remove:[]);body.replaceChildren();if(next.lead)body.append(build(['img',{src:next.lead,alt:''}]));
  (next.tree||[]).forEach((node,i)=>{const el=build(node);if(hide.has(i)&&el.nodeType===1)el.classList.add('gone');body.append(el);});
  const first=[...body.children].find(el=>el.tagName==='P'&&!el.classList.contains('gone')&&/^[\p{L}\p{N}“"‘']/u.test(el.textContent.trim())&&el.textContent.trim().length>120);if(first)first.classList.add('first');
  summary();chip();
  if(!keepPlace){page=0;scroller.scrollLeft=0;scroller.scrollTop=0;document.body.classList.remove('reading');}
  document.fonts?.ready.then(()=>relayout(keep));requestAnimationFrame(()=>{relayout(keep);document.body.classList.add('ready');});}
 function summary(){const s=tidy&&!original?tidy.summary:'';$('reader-summary').hidden=!s;$('reader-summary-text').textContent=s||'';}
 // The Apple Intelligence chip: working, then "Tidied by …" with a way back to the original.
 function chip(){const c=$('reader-ai'),label=$('reader-ai-label');c.classList.toggle('working',working);
  if(working){c.hidden=false;label.textContent=t('Tidying with Apple Intelligence…');c.title='';c.disabled=true;return;}
  c.disabled=false;const useful=tidy&&(tidy.remove.length||tidy.summary);c.hidden=!useful;if(!useful)return;
  label.textContent=original?t('Show tidied'):t('Tidied by Apple Intelligence');c.title=original?'':t('Show original');}
 $('reader-ai').onclick=()=>{if(!tidy)return;original=!original;render(current,true);};
 // ---- Appearance ----
 function apply(relay=true){const theme=prefs.theme==='auto'?(dark?'dark':'light'):prefs.theme;const keep=relay?anchor():null;root.dataset.reader=theme;root.dataset.font=prefs.font;root.dataset.width=prefs.width;root.dataset.layout=prefs.layout;root.style.setProperty('--size',prefs.size+'px');
  for(const b of document.querySelectorAll('[data-pref]'))b.setAttribute('aria-pressed',String(String(prefs[b.dataset.pref])===b.dataset.value));$('reader-ai-switch').checked=prefs.ai!==false;
  if(relay)requestAnimationFrame(()=>relayout(keep));}
 function set(key,value){prefs={...prefs,[key]:value};apply();surface.send('prefs',{[key]:value});}
 const themes=[['auto','Auto'],['light','Original'],['paper','Paper'],['sepia','Calm'],['focus','Focus'],['bold','Bold'],['gray','Quiet'],['dark','Night']];
 const fonts=[['newyork','New York','"New York",ui-serif,Georgia,serif'],['system','San Francisco','-apple-system,system-ui,sans-serif'],['athelas','Athelas','Athelas,Georgia,serif'],['charter','Charter','Charter,Georgia,serif'],['georgia','Georgia','Georgia,serif'],['iowan','Iowan','"Iowan Old Style",Palatino,serif'],['palatino','Palatino','Palatino,"Palatino Linotype",serif'],['seravek','Seravek','Seravek,"Gill Sans",sans-serif']];
 const layouts=[['pages','Pages'],['scroll','Scrolling']],widths=[['narrow','Narrow'],['normal','Normal'],['wide','Wide']];
 const button=(cls,key,value,label,extra)=>{const b=document.createElement('button');b.className=cls;b.dataset.pref=key;b.dataset.value=value;b.onclick=()=>set(key,value);extra?.(b,label);return b;};
 function menu(){$('reader-themes').replaceChildren(...themes.map(([v,label])=>button('theme '+v,'theme',v,label,b=>{b.title=t(label);b.setAttribute('aria-label',t(label));const big=document.createElement('span');big.textContent='Aa';const small=document.createElement('small');small.textContent=t(label);b.append(big,small);})));
  $('reader-fonts').replaceChildren(...fonts.map(([v,label,face])=>button('font','font',v,label,b=>{b.textContent=label;b.style.fontFamily=face;})));
  $('reader-layouts').replaceChildren(...layouts.map(([v,label])=>button('seg','layout',v,label,b=>{b.textContent=t(label);})));
  $('reader-widths').replaceChildren(...widths.map(([v,label])=>button('seg','width',v,label,b=>{b.textContent=t(label);})));apply(false);}
 const toggleMenu=open=>{const m=$('reader-menu');m.hidden=!(open??m.hidden);$('reader-style').setAttribute('aria-expanded',String(!m.hidden));if(!m.hidden)document.body.classList.remove('reading');};
 $('reader-style').onclick=e=>{e.stopPropagation();toggleMenu();};document.addEventListener('click',e=>{if(!$('reader-menu').hidden&&!e.target.closest('#reader-menu'))toggleMenu(false);});
 $('reader-smaller').onclick=()=>set('size',Math.max(14,prefs.size-1));$('reader-larger').onclick=()=>set('size',Math.min(30,prefs.size+1));
 $('reader-ai-switch').onchange=e=>{const on=e.target.checked;if(!on){tidy=null;working=false;original=false;render(current,true);}set('ai',on);};
 // ---- Turning pages ----
 $('reader-turn-left').onclick=()=>turn(root.dir==='rtl'?1:-1);$('reader-turn-right').onclick=()=>turn(root.dir==='rtl'?-1:1);
 document.addEventListener('keydown',e=>{if(e.target.closest?.('#reader-menu')&&e.key!=='Escape')return;
  if(e.metaKey&&(e.key==='+'||e.key==='=')){e.preventDefault();$('reader-larger').click();}else if(e.metaKey&&e.key==='-'){e.preventDefault();$('reader-smaller').click();}else if(e.metaKey&&e.key==='0'){e.preventDefault();set('size',19);}
  else if(e.key==='Escape'&&!$('reader-menu').hidden){e.stopPropagation();toggleMenu(false);}
  else if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '&&!e.shiftKey||paged()&&e.key==='ArrowDown')){e.preventDefault();turn(root.dir==='rtl'&&e.key==='ArrowRight'?-1:1);}
  else if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&(e.key==='ArrowLeft'||e.key==='PageUp'||e.key===' '&&e.shiftKey||paged()&&e.key==='ArrowUp')){e.preventDefault();turn(root.dir==='rtl'&&e.key==='ArrowLeft'?1:-1);}
  else if(paged()&&e.key==='Home'){e.preventDefault();go(0);}else if(paged()&&e.key==='End'){e.preventDefault();go(pages-1);}});
 // A swipe or a scroll turns one page per gesture: the trackpad's long tail after a swipe never turns a second one.
 let sum=0,locked=false,quiet=0;
 scroller.addEventListener('wheel',e=>{if(!paged())return;e.preventDefault();clearTimeout(quiet);quiet=setTimeout(()=>{locked=false;sum=0;},160);if(locked)return;
  sum+=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;if(Math.abs(sum)>42){locked=true;turn(sum>0?1:-1);sum=0;}},{passive:false});
 scroller.addEventListener('scroll',()=>{if(!paged())count();},{passive:true});
 document.addEventListener('mousemove',e=>{if(e.clientY<60)document.body.classList.remove('reading');});
 addEventListener('resize',()=>{clearTimeout(relayout.timer);relayout.timer=setTimeout(()=>relayout(),60);});
 // ---- Links ----
 document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a)return;e.preventDefault();surface.send('open',{url:a.href,newTab:e.metaKey||e.button===1});});
 document.addEventListener('auxclick',e=>{const a=e.target.closest('a[href]');if(a&&e.button===1){e.preventDefault();surface.send('open',{url:a.href,newTab:true});}});
 // ---- From Prism ----
 function look(s){if(typeof s.dark==='boolean')dark=s.dark;if(typeof s.reduceMotion==='boolean')still=s.reduceMotion;
  if(s.language&&s.language!==language){language=s.language;menu();for(const b of document.querySelectorAll('#reader-bar [title],#reader-menu [title]')){b.dataset.key??=b.title;b.title=t(b.dataset.key);b.setAttribute('aria-label',b.title);}}
  if(s.prefs)prefs={...prefs,...s.prefs};applySurfaceTheme({language:s.language,reduceMotion:s.reduceMotion});root.removeAttribute('data-theme');apply(!!current);chip();}
 surface.on(s=>{if(!s)return;look(s);
  if(s.type==='article'&&s.article){tidy=s.tidy||null;original=false;working=false;render(s.article);scroller.focus();}
  else if(s.type==='tidying'){working=true;chip();}
  else if(s.type==='tidy'){working=false;tidy=s.tidy||null;if(current)render(current,true);else chip();}});
 menu();surface.ask('article').then(s=>{if(s&&!current){look(s);if(s.article){tidy=s.tidy||null;render(s.article);scroller.focus();}}}).catch(()=>{});
 window.PrismBook={state:()=>({page,pages,cols:+root.dataset.cols||1,view,layout:prefs.layout,working,tidy,original}),turn,go};
})();
