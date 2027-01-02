// The start page (0.63, redrawn 0.1.1): one line of light. What you type stands on the white light coming in from the left;
// the prism splits it, and every colour that leaves it ends at a place: your favorites first, then the sites you visit
// most. Only the browser window has a start page, never a popover.
// - Typing turns the same rays into answers. The one Enter opens lies straight ahead; the arrow keys turn the fan.
// - The prism turns by hand (prism-turn.js): each quarter turn moves the sites one place along, so the ones that did not
//   fit come round too. Only this page's order changes; the favorites keep theirs.
// - Anywhere along a ray opens its site. Pointing at one leaves the others in half light.
// - Opening a site: its icon grows into the page (arrival.cjs keeps the real page back until it has drawn itself), so
//   there is no blank white in between. A site that is already awake in a tab comes up at once instead.
// - A window too narrow for the fan, and favorites shown as cards, keep the pyramid, "prism.", the field and one grid.
// - A page that stopped shows a quiet sheet with the pyramid unlit; Try Again lets the light through and loads it again.
(()=>{
 if(typeof toolMode!=='undefined'&&toolMode)return;
 const root=document.documentElement,welcome=document.getElementById('welcome'),favorites=document.getElementById('home-favorites');if(!welcome||!favorites)return;
 const t=key=>window.prismLocale?.t?.(key)||key;
 const reduced=()=>root.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const make=(tag,cls)=>{const el=document.createElement(tag);if(cls)el.className=cls;return el;};

 // ---- The grid
 const wrap=make('div','start-grid'),grid=make('div','start-sites');grid.id='start-sites';grid.setAttribute('role','group');
 favorites.before(wrap);wrap.append(favorites,grid);
 // news.ycombinator.com → ycombinator.com, en.wikipedia.org → wikipedia.org: short enough to read under an icon.
 const shortHost=host=>{const h=String(host).replace(/^(www|m|mobile|[a-z]{2})\./,'');const parts=h.split('.');return h.length>15&&parts.length>2?parts.slice(-2).join('.'):h;};
 const known=new Map();let shownKey='',lastActive=null,sitesTurn=0,live=null;
 // Six to a row. The visited sites fill what the favorites leave free of two rows, and a second row is never a leftover:
 // eight sites stand four and four.
 const ROW=6,columns=n=>n<=ROW?n:n<ROW*2?Math.ceil(n/2):ROW;
 function draw(){const cards=favorites.classList.contains('cards'),mine=cards?0:favorites.children.length,room=cards?ROW:mine>=ROW*2?0:ROW*2-mine,mineToo=new Set((live?.bookmarks||[]).filter(b=>b.favorite).map(b=>{try{return new URL(b.url).hostname.replace(/^www\./,'');}catch{return '';}})),sites=(live?.space==='private'||live?.settings?.privacyEverywhere?[]:known.get(live?.space)||[]).filter(s=>!mineToo.has(s.host)).slice(0,Math.min(8,room));
  wrap.style.setProperty('--columns',String(Math.max(1,columns(mine+sites.length))));queueMicrotask(place);
  const key=JSON.stringify([sites,live?.imageRevision,live?.settings.language]);if(key!==shownKey){shownKey=key;grid.setAttribute('aria-label',t('Frequently Visited'));
   grid.replaceChildren(...sites.map(site=>{const b=make('button','start-site');b.type='button';b.title=site.url;b.dataset.url=site.url;
    const art=make('span','start-site-icon');art.append(symbol(site.url,site.host));const label=make('span','start-site-title');label.textContent=shortHost(site.host);b.append(art,label);return b;}));}
  tint();}
 // Each tile takes the colour of its own icon, for the faint light it stands in.
 function tint(){for(const tile of wrap.querySelectorAll('.home-favorite,.start-site')){const img=tile.querySelector('img.site-icon');if(!img||tile.dataset.tinted===img.src)continue;
   const set=()=>{const c=window.prismIconColor?.(img)||'';tile.dataset.tinted=img.src;if(c)tile.style.setProperty('--tile',c);else tile.style.removeProperty('--tile');};
   if(img.complete&&img.naturalWidth)set();else img.addEventListener('load',set,{once:true});}}
 // The list is drawn from the last answer at once, so the grid never jumps; a fresh one is asked for each time an empty
 // tab comes to the front.
 async function refresh(){const turn=++sitesTurn,space=live?.space,sites=await window.prism.action('top-sites',8).catch(()=>[]);const priv=live?.space==='private'||!!live?.settings?.privacyEverywhere;if(turn!==sitesTurn||priv||live?.space!==space)return;known.set(space,Array.isArray(sites)?sites:[]);draw();}

 // ---- Light
 const light=make('div','start-light');light.setAttribute('aria-hidden','true');light.append(make('i'));welcome.prepend(light);
 let px=0,py=0,frame=0,tile=null;
 const follow=()=>{frame=0;const r=welcome.getBoundingClientRect();if(!r.width)return;light.style.setProperty('--lean-x',((px-r.left)/r.width-.5).toFixed(3));light.style.setProperty('--lean-y',((py-r.top)/r.height-.5).toFixed(3));
  if(tile){const b=tile.getBoundingClientRect();tile.style.setProperty('--mx',(px-b.left).toFixed(1)+'px');tile.style.setProperty('--my',(py-b.top).toFixed(1)+'px');}};
 welcome.addEventListener('pointermove',e=>{px=e.clientX;py=e.clientY;tile=e.target.closest?.('.home-favorite,.start-site,.search')||null;if(!frame&&!reduced())frame=requestAnimationFrame(follow);},{passive:true});
 welcome.addEventListener('pointerleave',()=>{light.style.setProperty('--lean-x','0');light.style.setProperty('--lean-y','0');tile=null;});

 // ---- The fan
 const field=document.getElementById('search'),form=document.getElementById('search-form');
 const fan=make('div','fan'),rays=make('div','fan-rays'),beam=make('i','fan-beam'),glass=make('img','fan-glass'),inside=make('i','fan-inside'),grip=make('div','fan-grip'),answers=make('div','fan-answers');
 fan.setAttribute('aria-hidden','true');glass.alt='';glass.draggable=false;fan.append(beam,rays,inside,glass,grip);welcome.prepend(fan);answers.id='start-answers';answers.setAttribute('role','listbox');field.setAttribute('role','combobox');field.setAttribute('aria-controls','start-answers');field.setAttribute('aria-autocomplete','list');field.setAttribute('aria-expanded','false');wrap.append(answers);
 // The colours light really leaves a prism in, all equally bright, from the top ray to the bottom one.
 const HUES=[24,48,86,148,205,252,304],hue=k=>{const x=Math.max(0,Math.min(1,k))*(HUES.length-1),i=Math.min(HUES.length-2,Math.floor(x));return Math.round(HUES[i]+(HUES[i+1]-HUES[i])*(x-i));};
 let geo=null,ends=[],pool=[],count=0,gap=0,skew=0,handed='sites',picked=0,hot=-1,found=[],asked=0,askTimer=0;
 const typing=()=>!!field.value.trim();
 function measure(){const w=welcome.clientWidth,h=welcome.clientHeight;if(!w||!h)return geo;const wide=w>=680&&h>=420&&!favorites.classList.contains('cards');
  const size=Math.min(300,w*.3,h*.42),y=Math.round(h*.5),out=Math.round(w*.445),reach=Math.min(400,Math.round(w*.31));geo={w,h,wide,size,y,out,reach,step:Math.max(44,Math.min(62,(h*.76)/8))};return geo;}
 function place(){const g=measure();if(!g)return;welcome.toggleAttribute('data-fan',g.wide);if(!g.wide){for(const el of wrap.querySelectorAll('.off'))el.classList.remove('off');return;}
  const dark=root.dataset.theme==='dark'?'-dark':'',src=`../assets/prism-glass-unlit${dark}-512.png`;if(glass.getAttribute('src')!==src)glass.src=src;
  const all=[...favorites.children,...grid.children],asking=typing(),room=Math.max(3,Math.min(9,Math.floor(g.h*.8/g.step)+1));
  // Favorites always come first; the visited sites only fill a fan of seven. Whoever is left over waits for a turn of the prism.
  pool=all;count=Math.min(all.length,Math.max(Math.min(room,7),Math.min(room,favorites.children.length)));
  wrap.toggleAttribute('data-asking',asking);fan.toggleAttribute('data-asking',asking);answers.hidden=!asking;
  for(const [k,v]of Object.entries({'--fan-y':g.y+'px','--fan-out':g.out+'px','--fan-size':g.size+'px','--reach':g.reach+'px'}))welcome.style.setProperty(k,v);
  if(!asking){lay(turner?.stats().q||0);lit();join();return;}
  ends=[...answers.children];for(const el of all)el.classList.add('off');const n=ends.length;gap=Math.min(n>5?46:56,g.step);rayCount(Math.max(n,1));rays.toggleAttribute('data-whole',!n);for(const ray of rays.children)ray.style.removeProperty('opacity');
  ends.forEach((el,i)=>{const dy=(i-picked)*gap;stand(el,i,dy,[232,290,24,70,148,205,304][i%7],i);const out=Math.abs(dy)>g.reach*.92;el.classList.toggle('far',out);rays.children[i].classList.toggle('far',out);});
  lit();}
 // A site drawn anew while the page is open (its icon came, a favorite was added) belongs to the light that is already
 // there: it takes the time of this page's own entrance instead of fading in a second time.
 function join(){const t=beam.getAnimations().find(a=>a.animationName==='beam-in')?.startTime;if(typeof t!=='number')return;
  for(const list of [favorites,grid])for(const a of list.getAnimations({subtree:true}))if(a.animationName==='light-on'&&a.startTime!==t)a.startTime=t;}
 function rayCount(n){while(rays.children.length>n)rays.lastChild.remove();while(rays.children.length<n)rays.append(make('i'));}
 // Puts one place and its ray dy below the light.
 function stand(el,at,dy,h,i){const g=geo,a=Math.asin(Math.max(-.92,Math.min(.92,dy/g.reach))),ray=rays.children[at];
  for(const [k,v]of [['--x',Math.round(g.out+Math.cos(a)*g.reach)+'px'],['--y',(turning?dy+g.y:Math.round(dy+g.y)).toFixed(turning?2:0)+'px'],['--hue',h],['--i',i]])el.style.setProperty(k,v);
  for(const [k,v]of [['--a',(a*180/Math.PI).toFixed(2)+'deg'],['--half',(Math.max(3,Math.min(9,gap/g.reach*36))).toFixed(2)+'deg'],['--hue',h],['--i',i]])ray.style.setProperty(k,v);}
 // The places for a turn of q rests: whole numbers are rests, anything between is on the way from one to the next.
 let turning=false,turner=null;
 function lay(q){const g=geo;if(!g?.wide)return;const n=count,spots=window.PrismTurn?PrismTurn.places(q-skew,n,pool.length):pool.slice(0,n).map((_,i)=>({item:i,slot:i,seen:1,from:i})),on=new Set(),used=new Set();
  gap=n>1?Math.min(n<5?78:g.step,g.h*.76/(n-1)):0;rayCount(Math.max(n,1)+(spots.some(s=>s.from<0)?1:0));
  // With nowhere to go yet, the light still leaves as one soft spectrum.
  rays.toggleAttribute('data-whole',!n);ends=[];if(!n)rays.children[0].style.removeProperty('opacity');
  for(const s of spots){const el=pool[s.item],at=s.from<0?n:s.from,ray=rays.children[at];on.add(el);used.add(ray);if(s.from<0)ray.style.animation='none';ends.push(el);
   stand(el,at,(s.slot-(n-1)/2)*gap,hue(n>1?s.slot/(n-1):.5),Math.max(0,s.from));el.classList.remove('far');ray.classList.remove('far');
   for(const e of [el,ray])if(s.seen<1)e.style.opacity=e===el?s.seen.toFixed(3):`calc(var(--ray-a)*${s.seen.toFixed(3)})`;else e.style.removeProperty('opacity');}
  if(n)for(const ray of rays.children)if(!used.has(ray))ray.style.opacity='0';
  for(const el of pool)el.classList.toggle('off',!on.has(el));
  // A new site stands in its place from the first picture on; only from there does it glide (polish.css).
  const anew=pool.filter(el=>!el.hasAttribute('data-stands'));for(const el of anew)void getComputedStyle(el).transform;for(const el of anew)el.dataset.stands='';}
 // ---- The prism under the hand
 // While something is typed the same turn goes through the answers, as the arrow keys do.
 turner=window.PrismTurn?.create({surface:grip,glass:()=>glass,size:()=>geo?.size||300,
  ready(quiet){handed=typing()?'answers':'sites';if(!quiet)window.PrismTick?.ready();},
  blocked:dir=>handed==='answers'&&typing()&&!(found[picked-dir]),
  step(dir,{plain}){if(handed==='answers'||plain){skew+=dir;if(plain||!typing())return true;if(!found[picked-dir]){skew-=dir;return false;}picked-=dir;place();speak();}return true;},
  tick:how=>window.PrismTick?.play(how),
  move(q,going){if(going&&!turning){turning=true;heat(-1);welcome.dataset.turned=welcome.dataset.turning='';}
   // Between two rests the light has nowhere to settle; it is back in full as the glass falls into place.
   if(!typing()){rays.style.opacity=turning?String(1-.34*Math.sin(Math.PI*q)**2):'';lay(q);}},
  rest(){if(!turning)return;turning=false;rays.style.removeProperty('opacity');if(!typing())lay(turner.stats().q);void welcome.offsetWidth;delete welcome.dataset.turning;lit();}})||null;window.prismTurner=turner;
 // At the end of setup the prism itself comes flying in (setup-handoff.js): where it lands, what it looks like, and the
 // light, which waits for it. Without the fan it lands on the page's small mark.
 const mark=()=>welcome.querySelector('.welcome-logo');
 window.prismStartPrism=()=>welcome.hidden||!root.hasAttribute('data-start')?null:{
  box(){const g=measure(),r=welcome.getBoundingClientRect();if(!r.width)return null;if(g?.wide)return {x:r.left+g.out-g.size*.66,y:r.top+g.y-g.size*.55,size:g.size};const m=mark()?.getBoundingClientRect();return m?.width?{x:m.left,y:m.top+(m.height-m.width)/2,size:m.width}:null;},
  picture:()=>glass.src||`../assets/prism-glass-unlit${root.dataset.theme==='dark'?'-dark':''}-512.png`,
  wait(){welcome.dataset.landing='wait';},light(){welcome.dataset.landing='light';},land(){delete welcome.dataset.landing;}};
 // Waking the glass and the sound takes a moment the first time, so both are asked for when the pointer comes near.
 fan.addEventListener('pointerenter',e=>{if(e.pointerType==='touch'||!turner)return;if(!window.PrismLive?.still())window.PrismLive?.warm();requestIdleCallback(()=>window.PrismTick?.warm(),{timeout:400});});
 // Two fingers over the glass or the sites; anywhere else on the page they do nothing, as before.
 welcome.addEventListener('wheel',e=>{if(!turner||!geo?.wide)return;const r=welcome.getBoundingClientRect(),x=e.clientX-r.left;if(x<geo.out-geo.size*.46||e.target.closest?.('.start-resume'))return;if(turner.wheel(e))e.preventDefault();},{passive:false});
 // The ray in full light: the answer Enter opens, or the one under the pointer or the keyboard.
 function lit(){const at=typing()?picked:hot;fan.toggleAttribute('data-hot',at>=0);wrap.toggleAttribute('data-hot',at>=0);ends.forEach((el,i)=>{el.classList.toggle('lit',i===at);rays.children[i]?.classList.toggle('lit',i===at);if(el.classList.contains('fan-answer'))el.setAttribute('aria-selected',String(i===at));});}
 function heat(i){if(i===hot)return;hot=i;lit();welcome.style.cursor=i>=0?'pointer':'';}
 // Which ray the pointer is in: its angle, once it is past the glass.
 function rayAt(e){if(!geo?.wide)return -1;const r=welcome.getBoundingClientRect(),x=e.clientX-r.left-geo.out,y=e.clientY-r.top-geo.y,d=Math.hypot(x,y);if(x<46||d>geo.reach+18)return -1;
  let best=-1,near=1e9;ends.forEach((el,i)=>{if(el.classList.contains('far'))return;const gap=Math.abs(parseFloat(el.style.getPropertyValue('--y'))-geo.y-y/d*geo.reach);if(gap<near){near=gap;best=i;}});return near<30?best:-1;}
 welcome.addEventListener('pointermove',e=>{if(!geo?.wide||turning)return;const over=ends.indexOf(e.target.closest?.('.home-favorite,.start-site,.fan-answer'));const i=over>=0?over:rayAt(e);if(typing()){if(over>=0&&over!==picked){/* the fan turns by key; the pointer only presses */}welcome.style.cursor=i>=0?'pointer':'';return;}heat(i);},{passive:true});
 welcome.addEventListener('pointerleave',()=>heat(-1));
 wrap.addEventListener('focusin',e=>heat(ends.indexOf(e.target.closest('.home-favorite,.start-site'))));wrap.addEventListener('focusout',()=>heat(-1));
 // A turn of the prism often ends over the light: letting go there is the end of the turn, not a press on a site.
 let gripped=false;fan.addEventListener('pointerdown',e=>{gripped=e.target===grip;},true);
 fan.addEventListener('click',e=>{const el=gripped?null:ends[rayAt(e)];if(el)el.click();else field.focus();});
 // Answers, ranked like Beam's: open tabs, favorites, history, sums and conversions, Prism's own actions, and a search.
 // Under them come the chosen search engine's own suggestions, as in Beam: only with Settings → Search suggestions on,
 // never in Private or with Privacy everywhere, and never for an address (main.cjs, startSuggests).
 const names={google:'Google',duckduckgo:'DuckDuckGo',bing:'Bing',brave:'Brave Search',ecosia:'Ecosia',kagi:'Kagi',perplexity:'Perplexity',startpage:'Startpage',yandex:'Yandex'},host=url=>{try{return shortHost(new URL(url).hostname);}catch{return '';}},HINT={tab:'Switch to tab',calc:'Copy',convert:'Copy',archive:'Archived',action:'Action'};
 // An answer that stays while you go on typing keeps its button and slides to its new ray; a new one appears on its ray.
 function answer(items){found=items;const old=new Map([...answers.children].map(b=>[b.dataset.row,b]));answers.replaceChildren(...items.map(item=>{const kept=item.id!=='go'&&old.get(item.id);if(kept&&kept.dataset.title===item.title){kept.classList.remove('fresh');return kept;}const b=make('button','fan-answer');if(item.id!=='go'||!old.has('go'))b.classList.add('fresh');else b.style.cssText=old.get('go').style.cssText;b.dataset.title=item.title;b.type='button';b.tabIndex=-1;b.setAttribute('role','option');const art=make('span','start-site-icon');art.append(item.icon?icon(item.icon):symbol(item.detail,item.title));
   const label=make('span','start-site-title');const search=item.kind==='go'&&item.icon==='search';label.textContent=search?field.value.trim():item.kind==='action'?t(item.title):item.title;const from=search?names[live?.settings.searchEngine]||'':HINT[item.kind]||item.kind==='go'?t(HINT[item.kind]||'Open'):host(item.detail);if(from&&from.toLowerCase()!==item.title.toLowerCase()){const s=make('small');s.textContent=from;b.append(s);}b.prepend(art,label);b.dataset.row=item.id;b.dataset.key=item.key||'';b.dataset.kind=item.kind;b.dataset.url=item.kind==='go'?field.value.trim():item.kind==='suggest'?item.title:item.detail||'';return b;}));place();speak();}
 // VoiceOver: the field is a combobox over the answers, and the answer the keys light is its active one.
 function speak(){const kids=[...answers.children],open=!!geo?.wide&&typing()&&kids.length>0;field.setAttribute('aria-expanded',String(open));kids.forEach((b,i)=>{b.id='start-answer-'+i;b.setAttribute('aria-selected',String(open&&i===picked));});if(open)field.setAttribute('aria-activedescendant','start-answer-'+Math.min(picked,kids.length-1));else field.removeAttribute('aria-activedescendant');}
 function ask(){const q=field.value.trim(),turn=++asked;clearTimeout(askTimer);picked=0;hot=-1;if(!geo?.wide)return;if(!q){answer([]);return;}
  const first={id:'go',kind:'go',title:q,icon:'search'};if(!found.length)answer([first]);
  const low=q.toLocaleLowerCase();
  // Suggestions that still fit stay in place while the next ones are on their way, so the fan does not flicker.
  const under=(own,more)=>{const have=new Set([low,...own.map(r=>String(r.title).toLocaleLowerCase())]);return [...own,...more.filter(r=>{const k=r.title.toLocaleLowerCase();return !have.has(k)&&have.add(k);}).slice(0,Math.max(0,7-own.length))];};
  askTimer=setTimeout(async()=>{const rows=await window.prism.action('start-query',q).catch(()=>null);if(turn!==asked)return;const own=Array.isArray(rows)&&rows.length?rows:[first];answer(under(own,found.filter(r=>r.kind==='suggest'&&r.title.toLocaleLowerCase().startsWith(low))));
   askTimer=setTimeout(async()=>{const more=await window.prism.action('start-suggest',q).catch(()=>null);if(turn===asked&&typing())answer(under(own,Array.isArray(more)?more:[]));},60);},found.length?30:0);}
 field.addEventListener('input',ask);
 field.addEventListener('keydown',e=>{if(e.isComposing||!geo?.wide)return;if(e.key==='Escape'&&field.value){e.preventDefault();e.stopPropagation();field.value='';ask();return;}
  // In the empty field the arrows turn the prism; over answers they turn the fan, and the glass goes along.
  if(!field.value&&!e.metaKey&&!e.altKey&&!e.ctrlKey&&!e.shiftKey&&['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key)){if(count&&turner?.nudge(['ArrowRight','ArrowUp'].includes(e.key)?1:-1))e.preventDefault();return;}
  if(!['ArrowDown','ArrowUp'].includes(e.key)||!typing()||!found.length)return;e.preventDefault();const to=Math.max(0,Math.min(found.length-1,picked+(e.key==='ArrowDown'?1:-1)));if(to===picked)return;picked=to;place();speak();turner?.nudge(e.key==='ArrowDown'?-1:1,true);});
 // Under the light: up to three pages left half way (the tabs closed last, the Reading List, the latest pages). They
 // stand aside while something is typed.
 const left=make('div','start-resume'),leftTitle=make('span','start-resume-title');left.hidden=true;left.setAttribute('role','group');wrap.append(left);const leftRows=new Map();
 function drawLeft(){const rows=leftRows.get(live?.space)||[];left.hidden=!rows.length;if(!rows.length)return;leftTitle.textContent=t('Pick up where you left off');left.setAttribute('aria-label',leftTitle.textContent);
  left.replaceChildren(leftTitle,...rows.map(row=>{const b=make('button','start-left');b.type='button';b.title=row.title+'\n'+row.url;b.dataset.url=row.url;if(row.from==='reading')b.dataset.reading=row.id;const art=make('span','start-site-icon');art.append(symbol(row.url,row.title));const label=make('span','start-left-title');label.textContent=row.title;b.append(art,label);
   if(row.minutes){const s=make('small');s.textContent=t('{n} min read').replace('{n}',row.minutes);b.append(s);}return b;}));}
 async function resume(){const space=live?.space,rows=await window.prism.action('start-resume').catch(()=>[]);leftRows.set(space,Array.isArray(rows)?rows:[]);if(live?.space===space)drawLeft();}
 new ResizeObserver(()=>place()).observe(welcome);
 window.prismStartField=()=>root.hasAttribute('data-start')&&welcome.hasAttribute('data-fan')?field:null;

 // ---- The sheet a page arrives on
 const sheet=make('section','arrival');sheet.id='arrival';sheet.hidden=true;sheet.setAttribute('aria-hidden','true');
 const seal=make('span','arrival-icon'),ray=make('i','arrival-ray');sheet.append(seal,ray);welcome.after(sheet);
 let coming=null;
 function open(from,go){
  // Without motion, over a split view or from a hidden field there is nothing to grow from: the page simply opens.
  const r=from?.getBoundingClientRect(),area=welcome.getBoundingClientRect();
  if(!r?.width||!area.width||reduced()||live?.split){go();return;}
  const art=from.querySelector('.bookmark-icon,.start-site-icon'),pic=art?.firstElementChild,a=(art||from).getBoundingClientRect();
  act('arrive-next');go();
  sheet.dataset.state='coming';sheet.hidden=false;root.dataset.arriving='';seal.replaceChildren(...(pic?[pic.cloneNode(true)]:[]));seal.hidden=!pic;
  sheet.style.setProperty('--tile',from.style.getPropertyValue('--tile')||'var(--accent)');
  const round=getComputedStyle(root).getPropertyValue('--page-radius').trim()||'13px',css=getComputedStyle(root),time=parseFloat(css.getPropertyValue('--t-morph'))||497,ease=css.getPropertyValue('--e-morph').trim()||'ease-out';
  const box=`inset(${a.top-area.top}px ${area.right-a.right}px ${area.bottom-a.bottom}px ${a.left-area.left}px round ${Math.min(30,a.height*.27)}px)`;
  sheet.animate([{clipPath:box},{clipPath:`inset(0px 0px 0px 0px round ${round})`}],{duration:time,easing:ease});
  if(pic){const s=seal.getBoundingClientRect(),dx=a.left+a.width/2-s.left-s.width/2,dy=a.top+a.height/2-s.top-s.height/2;seal.animate([{transform:`translate(${dx}px,${dy}px) scale(${a.width/s.width})`},{transform:'none'}],{duration:time,easing:ease});}
  welcome.querySelector('.welcome-content')?.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.985)'}],{duration:170,easing:'ease-in',fill:'forwards'});
  const id=coming={tab:null,at:performance.now()};
  // The springs are within a hair of the full page here; from now on the real page may take over.
  setTimeout(()=>{if(coming===id&&id.tab!==null)act('arrive-landed',id.tab);id.grown=true;},Math.min(260,time*.55));
  setTimeout(()=>{if(coming===id&&id.tab===null)away();},1200);}
 function away(){coming=null;delete root.dataset.arriving;sheet.hidden=true;for(const a of [...sheet.getAnimations({subtree:true}),...(welcome.querySelector('.welcome-content')?.getAnimations()||[])])a.cancel();}

 // ---- A page that stopped
 const stopped=make('section','arrival');stopped.id='page-stopped';stopped.hidden=true;stopped.setAttribute('role','status');
 {const art=make('span','unlit'),off=make('img'),on=make('img','unlit-light');off.alt=on.alt='';art.append(off,on);const h=make('h1'),again=make('button','arrival-again');again.type='button';stopped.append(art,h,again);sheet.after(stopped);
  again.onclick=()=>{if(stopped.dataset.lit!==undefined)return;stopped.dataset.lit='';setTimeout(()=>act('reload'),reduced()?0:360);};}
 function showStopped(on){if(on){const dark=root.dataset.theme==='dark'?'-dark':'',[off,lit]=stopped.querySelectorAll('img'),a=`../assets/prism-glass-unlit${dark}-256.png`,b=`../assets/prism-glass${dark}-256.png`;if(off.getAttribute('src')!==a){off.src=a;lit.src=b;}
   stopped.querySelector('h1').textContent=t('This page stopped');stopped.querySelector('button').textContent=t('Try Again');}
  if(stopped.hidden===!on)return;stopped.hidden=!on;delete stopped.dataset.lit;}

 // The favorites' own handler (renderer.js) opens a site plainly; here its tile opens it.
 wrap.addEventListener('click',e=>{const b=e.target.closest?.('.home-favorite,.start-site,.fan-answer,.start-left');if(!b||!wrap.contains(b))return;e.preventDefault();e.stopImmediatePropagation();if(typeof panel!=='undefined'&&panel)closePanel();
  const id=b.dataset.favoriteId;
  if(b.dataset.row){const kind=b.dataset.kind,q=field.value,web=['go','site','history','bookmark','favorite','archive','suggest'].includes(kind)&&b.dataset.url&&!(kind==='go'&&!b.dataset.url);++asked;clearTimeout(askTimer);if(b.dataset.key&&kind!=='go')act('start-picked',{query:q,key:b.dataset.key});
   if(web){const favorite=kind==='favorite'&&live?.tabs.some(x=>x.favoriteId===b.dataset.row.slice(9)&&x.url);if(favorite)act('open-bookmark',b.dataset.row.slice(9));else open(b,()=>act('navigate',kind==='site'?b.dataset.row.slice(5):b.dataset.url));}else act('start-run',{id:b.dataset.row,query:q});
   if(['calc','convert'].includes(kind))field.select();else{field.value='';found=[];}return;}
  if(!id){open(b,()=>{act('navigate',b.dataset.url);if(b.dataset.reading)act('reading-mark',{id:b.dataset.reading});});return;}
  const awake=live?.tabs.some(x=>x.favoriteId===id&&!x.sleeping&&x.url),go=()=>act('open-bookmark',id);if(awake||favorites.classList.contains('cards'))go();else open(b,go);},true);
 form?.addEventListener('submit',e=>{const text=field.value.trim();if(!text)return;e.preventDefault();e.stopImmediatePropagation();const end=geo?.wide&&found.length&&ends[picked];if(end){
   // Enter pressed before the rays caught up with the last key: go by what was typed, not by the older answers.
   if(end.dataset.kind==='go'&&end.dataset.url!==text){field.value='';open(end,()=>act('navigate',text));return;}end.click();return;}field.value='';open(form,()=>act('navigate',text));},true);

 window.prism.onState(next=>{const before=live;live=next;const tab=next.tabs?.find(x=>x.id===next.activeId),empty=!tab||!tab.url;
  if(coming){if(tab?.arriving){if(coming.tab===null){coming.tab=tab.id;if(coming.grown)act('arrive-landed',tab.id);}else if(coming.tab!==tab.id)away();}else if(coming.tab!==null||tab?.url&&!tab.sleeping&&performance.now()-coming.at>250)away();}
  showStopped(!!tab?.crashed&&!!tab.sleeping);
  const front=empty?String(next.activeId)+'|'+next.space:null;if(front&&front!==lastActive){turner?.reset();skew=0;turning=false;rays.style.removeProperty('opacity');delete welcome.dataset.turned;delete welcome.dataset.turning;++asked;clearTimeout(askTimer);picked=0;hot=-1;found=[];queueMicrotask(()=>answer([]));draw();if(!(next.space==='private'||next.settings?.privacyEverywhere))refresh();drawLeft();resume();
   // A new tab's caret stands on the light, not in the field beside it.
   queueMicrotask(()=>{place();const address=document.getElementById('address');if(document.activeElement===address&&!address.value)window.prismStartField?.()?.focus();});}lastActive=front;if(empty)queueMicrotask(place);
  if(empty&&before&&(before.imageRevision!==next.imageRevision||before.bookmarks!==next.bookmarks))queueMicrotask(draw);});
})();
