// Spectrum (0.32, spectrum.cjs): your day as a band of light at the bottom of the sidebar.
// 0.69 redesign: the band is a real spectrum. Each kind of activity has its own hue, in the order light splits in a
// prism (watching red, social orange, shopping yellow, travel green, mail sky, work blue, code indigo, AI violet), and
// each site a shade of it, so the band reads at a glance: a long blue stretch is work, a red one was video. At rest it
// is a thin ribbon with a soft glow under it; hovering lifts it and shows a glass glance (time, chapter, the tabs open
// then, today's total). Clicking opens Spectrum in its own glass panel above the band, wider than the sidebar: today's
// total against your usual day, the day's light hour by hour, what the time went to, a few plain notes, chapters on a
// timeline (choose one to bring its tabs back), what you usually open now and the last seven days.
// Long pauses still shrink to a short break, so the band is about the time you actually spent.
// 0.70 focus: while a focus session runs, a soft light fills the band from the left as the time passes (nothing else
// is added to the sidebar). The panel starts, extends and ends focus, and splits today into making and browsing;
// the week shows each day's making as the lit part of its bar.
(()=>{
 const t=key=>window.prismLocale?.t?.(key)||key;
 const KIND={mail:'Mail',ai:'Asking AI',code:'Coding',work:'Working',video:'Watching',music:'Listening',social:'Social',news:'Catching up on news',shopping:'Shopping',learning:'Learning',travel:'Planning travel',money:'Money matters',web:'Browsing'};
 // Hues in spectral order; 'web' is a quiet grey. Lightness and chroma come from CSS (--sp-l, --sp-c) per theme.
 const HUE={video:22,music:356,social:52,news:76,shopping:96,money:122,travel:152,learning:186,mail:226,work:254,code:278,ai:304,web:250};
 const hash=host=>{let h=2166136261;for(const c of String(host)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
 const kindColour=(kind,shade=0)=>kind==='web'?`oklch(calc(var(--sp-l) + ${shade}) .02 250)`:`oklch(calc(var(--sp-l) + ${shade}) var(--sp-c) ${HUE[kind]??250})`;
 // A site is its kind's hue, a little lighter or darker, so neighbouring sites of one kind stay apart.
 const SHADES=[0,.05,-.04,.025];const siteColour=(host,kind)=>kindColour(kind||'web',SHADES[hash(host)%SHADES.length]);
 const name=kind=>t(KIND[kind]||'Browsing');
 let language='en';
 const clock=time=>new Intl.DateTimeFormat(language,{hour:'numeric',minute:'2-digit'}).format(time);
 const duration=ms=>{const m=Math.max(1,Math.round(ms/60000)),h=Math.floor(m/60);return h?t('{h} h {m} min').replace('{h}',h).replace('{m}',m%60):t('{m} min').replace('{m}',m);};
 const title=c=>c.title||name(c.kind);
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 const badge=(url,label)=>{const b=el('span','tab-icon');b.append(symbol(url,label));return b;};
 const pace=(view,diff)=>{const soFar=view.glance?.typical?.soFar||0;return Math.abs(diff)<Math.max(600000,soFar*.15)?{text:t('about usual'),tone:'even'}:{text:(diff>0?'+':'−')+duration(Math.abs(diff))+' '+t('vs usual'),tone:diff>0?'up':'down'};};
 const AT_KEY='prism.spectrum.at';
 const left=f=>Math.max(0,f.until-Date.now()),minutesLeft=f=>Math.max(1,Math.ceil(left(f)/60000));
 // Focus times on this page's clock, from the time left when the state arrived (main and this page may differ).
 const localFocus=f=>f?{from:Date.now()-Math.max(0,f.length-f.left),until:Date.now()+f.left,key:f.from+':'+f.until}:null;

 if(!toolMode){
 // ───────── The band in the sidebar ─────────
 const root=el('div');root.id='spectrum';root.hidden=true;
 root.innerHTML='<div class="sp-glance" aria-hidden="true" hidden><div class="sp-glance-head"><i class="sp-glance-dot"></i><strong></strong><small></small></div><div class="sp-glance-tabs"></div><div class="sp-glance-foot"></div></div>'
  +'<div class="sp-strip" role="slider" tabindex="0" aria-label="Spectrum" aria-valuemin="0" aria-valuemax="100"><div class="sp-glow"></div><div class="sp-track"></div><i class="sp-focus" aria-hidden="true"></i><i class="sp-now"></i><div class="sp-cursor"></div></div>';
 document.querySelector('#sidebar .sidebar-bottom').prepend(root);
 const $s=sel=>root.querySelector(sel),strip=$s('.sp-strip'),track=$s('.sp-track'),glow=$s('.sp-glow'),cursor=$s('.sp-cursor'),glance=$s('.sp-glance');
 let shownSpace=null,view=null,revision=null,cursorTime=null,fetching=false,map=null,focus=null,focusTick=null;const moments=new Map();
 // Focus light: how much of the session has passed, refreshed every ten seconds while it runs.
 function showFocus(){root.classList.toggle('focusing',!!focus);clearInterval(focusTick);focusTick=null;if(!focus){strip.style.removeProperty('--focus');if(view)draw();else root.hidden=true;return;}
  const paint=()=>{if(!focus)return;strip.style.setProperty('--focus',Math.min(1,Math.max(.012,(Date.now()-focus.from)/Math.max(1,focus.until-focus.from))).toFixed(4));strip.title=t('Focus · {m} min left').replace('{m}',minutesLeft(focus));};
  paint();focusTick=setInterval(paint,10000);root.hidden=false;}
 const chapterAt=time=>view?.chapters.find(c=>time>=c.from-60000&&time<=c.to+60000)||null;
 // Time to band position. Pauses of ten minutes or more become a fixed short break; everything else is to scale.
 const BREAK=600000,BREAK_SHARE=.022;
 function buildMap(){const s=view.segments;if(!s.length)return null;const pieces=[];let from=s[0].from,to=s[0].to;
  for(const seg of s.slice(1)){if(seg.from-to>=BREAK){pieces.push([from,to]);from=seg.from;}to=Math.max(to,seg.to);}
  pieces.push([from,view.now-to>=BREAK?to:view.now]);
  const breaks=pieces.length-1+(view.now-to>=BREAK?1:0),live=pieces.reduce((n,[a,b])=>n+Math.max(1,b-a),0),scale=(1-breaks*BREAK_SHARE)/live;
  let x=0;const parts=[];pieces.forEach(([a,b],i)=>{if(i){parts.push({gap:true,x0:x,x1:x+BREAK_SHARE,t0:pieces[i-1][1],t1:a});x+=BREAK_SHARE;}const w=Math.max(1,b-a)*scale;parts.push({x0:x,x1:x+w,t0:a,t1:b});x+=w;});
  if(view.now-to>=BREAK)parts.push({gap:true,x0:x,x1:1,t0:to,t1:view.now});return parts;}
 const xOf=time=>{for(const p of map)if(time<=p.t1)return p.gap?p.x0:p.x0+(p.x1-p.x0)*Math.max(0,(time-p.t0)/Math.max(1,p.t1-p.t0));return 1;};
 const timeOf=x=>{for(const p of map)if(x<=p.x1)return p.gap?p.t0:p.t0+(p.t1-p.t0)*Math.max(0,(x-p.x0)/Math.max(1e-9,p.x1-p.x0));return view.now;};
 // Sites are colour stops that melt into each other over a short blend; a break is see-through.
 function draw(){if(!view)return;root.hidden=!view.segments.length&&!focus;if(!view.segments.length){track.style.backgroundImage='';glow.style.backgroundImage='';map=null;return;}map=buildMap();const pct=v=>(v*100).toFixed(3)+'%',BLEND=.004;
  const marks=[...view.segments.map(s=>{const a=xOf(s.from),b=Math.max(xOf(s.to),a+.006),c=siteColour(s.host,s.kind);return {x:a,stops:[`${c} ${pct(a+BLEND)}`,`${c} ${pct(Math.max(a+BLEND,b-BLEND))}`]};}),...map.filter(p=>p.gap).map(p=>({x:p.x0,stops:[`transparent ${pct(p.x0)}`,`transparent ${pct(p.x1)}`]}))].sort((a,b)=>a.x-b.x);
  const image=`linear-gradient(90deg,${marks.flatMap(m=>m.stops).join(',')})`;track.style.backgroundImage=image;glow.style.backgroundImage=image;
  const live=view.now-(view.segments.at(-1)?.to||0)<BREAK;$s('.sp-now').hidden=!live;
  track.replaceChildren(...map.filter(p=>p.gap).map(p=>{const gap=el('i','sp-break');gap.style.left=pct(p.x0);gap.style.width=pct(p.x1-p.x0);return gap;}));}
 async function refresh(){if(fetching||document.hidden||state?.space==='private')return;fetching=true;try{const next=await window.prism.action('spectrum-view',{});if(next){if(next.moments.length!==view?.moments.length||next.space!==view?.space)moments.clear();view=next;draw();}}finally{fetching=false;}}
 const xAt=clientX=>{const r=strip.getBoundingClientRect();return Math.max(0,Math.min(1,(clientX-r.left)/r.width));};
 function momentAt(time){const list=view.moments.filter(m=>m.at<=time);const m=list.at(-1)||view.moments[0];if(!m)return Promise.resolve(null);if(!moments.has(m.at))moments.set(m.at,window.prism.action('spectrum-at',{time:m.at}).catch(()=>null));return moments.get(m.at);}
 let glanceFor=0;
 async function point(x){if(!view||!map)return;const time=timeOf(x);cursorTime=time;cursor.style.transform=`translateX(${(x*strip.clientWidth).toFixed(1)}px)`;const seg=view.segments.find(s=>time>=s.from&&time<=s.to),chapter=chapterAt(time);
  strip.setAttribute('aria-valuenow',String(Math.round(x*100)));strip.setAttribute('aria-valuetext',clock(time)+' · '+(seg?seg.host:t('Away')));
  glance.hidden=false;{const typical=view.glance?.typical;$s('.sp-glance-foot').textContent=t('Today {time}').replace('{time}',duration(view.active))+(focus?' · '+t('Focus · {m} min left').replace('{m}',minutesLeft(focus)):typical&&typical.soFar>=600000?' · '+pace(view,view.active-typical.soFar).text:'');}
  glance.style.setProperty('--x',(x*100)+'%');$s('.sp-glance-head strong').textContent=clock(time);$s('.sp-glance-head small').textContent=chapter?title(chapter):seg?seg.host:t('Away');
  $s('.sp-glance-dot').style.background=seg?siteColour(seg.host,seg.kind):'transparent';$s('.sp-glance-dot').classList.toggle('away',!seg);
  const ticket=++glanceFor,moment=await momentAt(time);if(ticket!==glanceFor)return;const tabs=moment?.tabs||[],row=$s('.sp-glance-tabs');
  row.replaceChildren(...tabs.slice(0,7).map(x=>{const b=badge(x.url,x.title);b.title=x.title||x.url;return b;}),...(tabs.length>7?[el('small','','+'+(tabs.length-7))]:[]));row.hidden=!tabs.length;}
 const leave=()=>{glanceFor++;glance.hidden=true;root.classList.remove('hover');};
 // The panel lives in Prism's glass popover above the band; the moment you clicked is handed over so its chapter opens.
 function openPanel(time){if(!view)return;leave();try{localStorage.setItem(AT_KEY,JSON.stringify({time,at:Date.now()}));}catch{}const r=strip.getBoundingClientRect();
  act('open-tool',{section:'quick-spectrum',anchor:{x:Math.round(r.right),y:Math.round(r.top),left:Math.round(r.left)}});}
 let warmed=0;
 strip.addEventListener('pointerenter',()=>{if(Date.now()-warmed>20000){warmed=Date.now();act('prewarm-tool');}});
 strip.addEventListener('pointermove',e=>{root.classList.add('hover');point(xAt(e.clientX));});
 strip.addEventListener('pointerleave',leave);
 strip.addEventListener('click',e=>{if(view)openPanel(map?timeOf(xAt(e.clientX)):Date.now());});
 strip.addEventListener('focus',()=>{root.classList.add('hover');if(view&&map)point(cursorTime!=null?xOf(cursorTime):1);});strip.addEventListener('blur',leave);
 strip.addEventListener('keydown',e=>{if(!view||!map)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const x=xOf(cursorTime??view.now)+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.1:.02);point(Math.max(0,Math.min(1,x)));}else if(e.key==='Enter'||e.key===' '){e.preventDefault();openPanel(cursorTime??view.now);}else if(e.key==='Escape')leave();});
 window.prism.onState(s=>{language=s.settings.language||'en';if(s.space==='private'||s.spectrum==null){root.hidden=true;leave();return;}
  const nextKey=s.focus?s.focus.from+':'+s.focus.until:'';if(nextKey!==(focus?.key||'')){focus=localFocus(s.focus);showFocus();}
  if(s.spectrum!==revision||s.space!==shownSpace){revision=s.spectrum;shownSpace=s.space;refresh();}});
 setInterval(()=>{if(!document.hidden&&!root.hidden)refresh();},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
 window.spectrumBand={refresh,view:()=>view,openPanel};
 return;}

 // ───────── The panel (Prism's glass popover, section quick-spectrum) ─────────
 const content=$('prefs-content');if(!content)return;
 const pane=el('section','sp-panel');pane.dataset.pane='spectrum';pane.hidden=true;pane.setAttribute('aria-label','Spectrum');content.append(pane);
 pane.innerHTML='<header class="sp-head"><span class="sp-mark" aria-hidden="true"></span><strong class="sp-day"></strong><div class="sp-scope" role="radiogroup" aria-label="Usage"><button type="button" role="radio" data-all="0"></button><button type="button" role="radio" data-all="1"></button></div></header>'
  +'<div class="sp-hero"><span class="sp-total"></span><span class="sp-pace" hidden></span></div><p class="sp-summary"></p>'
  +'<div class="sp-focusbox"><div class="sp-focus-row"><span class="sp-focus-mark" aria-hidden="true"></span><span class="sp-focus-words"><strong></strong><small></small></span><span class="sp-focus-actions"></span></div>'
  +'<div class="sp-make" hidden><div class="sp-make-bar"><i class="mk"></i><i class="br"></i></div><div class="sp-make-legend"></div></div></div>'
  +'<div class="sp-hours" role="img"><div class="sp-hour-bars"></div><div class="sp-hour-axis"></div></div>'
  +'<div class="sp-mix"><div class="sp-mix-bar"></div><div class="sp-mix-legend"></div></div>'
  +'<div class="sp-sites" role="list"></div>'
  +'<div class="sp-notes" role="list"></div>'
  +'<div class="sp-section sp-chapters-box"><div class="sp-label sp-chapters-label"></div><div class="sp-chapters" role="list"></div></div>'
  +'<div class="sp-section sp-usual" hidden><div class="sp-label"></div><div class="sp-chips"></div></div>'
  +'<div class="sp-section sp-week" hidden><div class="sp-week-head"><span class="sp-label"></span><small></small></div><div class="sp-week-bars"></div></div>';
 const $p=sel=>pane.querySelector(sel);
 // Blurred edges instead of a scrollbar: the top once you've scrolled down, the bottom while there's more below. Each
 // grows in over the first 24 px of scrolling, so nothing is covered at either end.
 const sheet=$('preferences');for(const side of ['top','top near','bottom','bottom near']){const edge=el('i','sp-edge '+side);edge.setAttribute('aria-hidden','true');sheet.append(edge);}
 const edges=()=>{if(pane.hidden)return;const share=px=>Math.max(0,Math.min(1,px/24)).toFixed(3);sheet.style.setProperty('--edge-top',share(content.scrollTop));sheet.style.setProperty('--edge-bottom',share(content.scrollHeight-content.clientHeight-content.scrollTop-1));};
 content.addEventListener('scroll',edges,{passive:true});new ResizeObserver(edges).observe(pane);
 let all=false,view=null,chosen=null,open=false,fetching=false,revision=null,focusKey='',focusTimer=null,focusNow=null;const moments=new Map();
 const lower=text=>text.toLocaleLowerCase(language);
 const hourName=h=>{const d=new Date();d.setHours(h,0,0,0);return new Intl.DateTimeFormat(language,{hour:'numeric'}).format(d);};
 const range=(a,b)=>{const f=new Intl.DateTimeFormat(language,{hour:'numeric',minute:'2-digit'});try{return f.formatRange(a,b);}catch{return clock(a)+'–'+clock(b);}};
 const chapterAt=time=>view?.chapters.find(c=>time>=c.from-60000&&time<=c.to+60000)||null;
 function momentAt(time){const list=view.moments.filter(m=>m.at<=time);const m=list.at(-1)||view.moments[0];if(!m)return Promise.resolve(null);const key=m.at+'|'+all;if(!moments.has(key))moments.set(key,window.prism.action('spectrum-at',{time:m.at,all}).catch(()=>null));return moments.get(key);}
 function fit(){requestAnimationFrame(()=>act('panel-fit',pane.scrollHeight+12));}
 async function refresh(){if(fetching)return;fetching=true;try{const next=await window.prism.action('spectrum-view',{insights:true,all});if(next){if(next.space!==view?.space||next.moments.length!==view?.moments.length)moments.clear();view=next;fill();}}finally{fetching=false;}}
 // The minutes of each hour and the kind that had most of them, from the day's segments.
 function hourKinds(){const out=Array.from({length:24},()=>({}));for(const s of view.segments){let a=s.from;while(a<s.to){const d=new Date(a),h=d.getHours();d.setMinutes(60,0,0);const b=Math.min(s.to,d.getTime());out[h][s.kind||'web']=(out[h][s.kind||'web']||0)+(b-a);a=b;}}
  return out.map(k=>Object.entries(k).sort((x,y)=>y[1]-x[1]).map(([kind,ms])=>({kind,ms})));}
 const NOTE_MARK={pace:{up:'↑',down:'↓',even:'≈'},focus:'◎',kind:'▲',switching:'⇄',peak:'◆'};
 function noteOf(n){const row=el('div','sp-note '+n.type+(n.tone?' '+n.tone:''));row.setAttribute('role','listitem');const mark=el('span','sp-note-mark');mark.setAttribute('aria-hidden','true');let text='',sub='';
  mark.textContent=n.type==='pace'?NOTE_MARK.pace[n.tone]||'≈':NOTE_MARK[n.type]||'•';
  if(n.type==='pace'){text=n.tone==='even'?t('Right at your usual pace'):(n.tone==='up'?t('{time} more than usual'):t('{time} less than usual')).replace('{time}',duration(n.time));sub=t('By this time on your last {count} days').replace('{count}',view.glance?.typical?.days||0);}
  else if(n.type==='focus'){text=t('{time} focused on {activity}').replace('{time}',duration(n.time)).replace('{activity}',lower(name(n.kind)));sub=(n.record?t('Longest in a while')+' · ':'')+n.host+' · '+range(n.from,n.to);mark.style.setProperty('--tone',kindColour(n.kind||'web'));}
  else if(n.type==='kind'){text=t('More {activity} than usual').replace('{activity}',lower(name(n.kind)));sub=(n.usual>=60000?t('{time} so far, usually {usual}'):t('{time} so far')).replace('{time}',duration(n.time)).replace('{usual}',duration(n.usual));mark.style.setProperty('--tone',kindColour(n.kind||'web'));}
  else if(n.type==='switching'){text=t('{count} site switches in the last hour').replace('{count}',n.count);sub=t('A scattered hour');}
  else if(n.type==='peak'){text=t('Busiest hour: {hour}').replace('{hour}',hourName(n.hour));sub=t('{time} that hour').replace('{time}',duration(n.minutes*60000));}
  const words=el('span','sp-note-text');words.append(el('strong','',text));if(sub)words.append(el('small','',sub));row.append(mark,words);return row;}
 function fill(){if(!view||!open)return;
  {const sp=state?.settings?.spaces?.find?.(x=>x.id===state.space)?.name||'';$p('.sp-day').textContent=all?t('Today · all spaces'):sp?t('Today')+' · '+t(sp):t('Today');
   for(const b of pane.querySelectorAll('.sp-scope button')){const on=(b.dataset.all==='1')===all;b.textContent=b.dataset.all==='1'?t('All usage'):t('This space');b.setAttribute('aria-checked',String(on));b.title=b.dataset.all==='1'?t('Show every space together'):t('Show only this space');}}
  const g=view.glance||{hours:Array(24).fill(0),kinds:[],typical:null},typical=g.typical;
  $p('.sp-total').textContent=duration(view.active);
  {const p=$p('.sp-pace');p.hidden=!(typical&&typical.soFar>=600000);if(!p.hidden){const r=pace(view,view.active-typical.soFar);p.textContent=r.text;p.className='sp-pace '+r.tone;p.title=t('Your usual day by now: {time}').replace('{time}',duration(typical.soFar));}}
  const top=[...view.chapters].sort((a,b)=>b.active-a.active)[0],summary=$p('.sp-summary');
  summary.textContent=view.summary||(top?(view.chapters.length>1?t('Mostly {activity}, across {count} chapters').replace('{count}',view.chapters.length):t('Mostly {activity}')).replace('{activity}',lower(title(top))):'');summary.classList.toggle('ai',!!view.summary);
  // The day's light, hour by hour: each hour's minutes in the colours of what it went to, your usual hour as a glass
  // outline behind it, the hour now marked. Hours with nothing in them are a faint dot.
  {const now=new Date(view.now).getHours(),usualHours=typical?.hours||[],kinds=hourKinds();
   $p('.sp-hour-bars').replaceChildren(...g.hours.map((m,h)=>{const bar=el('i','sp-hour'+(h===now?' now':'')+(h>now?' later':'')+(m<1?' empty':''));bar.style.setProperty('--h',Math.min(1,m/60).toFixed(3));bar.style.setProperty('--u',Math.min(1,(usualHours[h]||0)/60).toFixed(3));
    const parts=kinds[h],sum=parts.reduce((n,p)=>n+p.ms,0)||1;let acc=0;const stops=parts.flatMap(p=>{const a=acc/sum*100;acc+=p.ms;const b=acc/sum*100,c=kindColour(p.kind);return [`${c} ${a.toFixed(1)}%`,`${c} ${b.toFixed(1)}%`];});
    if(stops.length)bar.style.setProperty('--fill',`linear-gradient(0deg,${stops.join(',')})`);
    bar.title=hourName(h)+' · '+(m>=1?duration(m*60000):t('Away'))+(usualHours[h]>=1?' · '+t('usually {time}').replace('{time}',duration(usualHours[h]*60000)):'');return bar;}));
   $p('.sp-hour-axis').replaceChildren(...[0,6,12,18].map(h=>{const x=el('span','',hourName(h));x.style.left=(h/24*100)+'%';return x;}));
   $p('.sp-hours').setAttribute('aria-label',t('Minutes per hour today'));}
  // What the time went to: the spectrum split into its kinds, the largest named with their time and share.
  {const total=g.kinds.reduce((n,k)=>n+k.ms,0)||1,mix=$p('.sp-mix');mix.hidden=!g.kinds.length;
   $p('.sp-mix-bar').replaceChildren(...g.kinds.map(k=>{const part=el('i');part.style.flexGrow=String(k.ms/total);part.style.background=kindColour(k.kind);part.title=name(k.kind)+' · '+duration(k.ms);return part;}));
   $p('.sp-mix-legend').replaceChildren(...g.kinds.slice(0,4).map(k=>{const item=el('span','sp-mix-item');const dot=el('i');dot.style.background=kindColour(k.kind);item.title=Math.round(k.ms/total*100)+'%';item.append(dot,el('span','sp-mix-name',name(k.kind)),el('small','',duration(k.ms)));return item;}));}
  fillSites(g);fillFocus(g);
  {const notes=$p('.sp-notes'),list=(view.notes||[]).filter(n=>n.type!=='pace'||$p('.sp-pace').hidden);notes.hidden=!list.length;notes.replaceChildren(...list.map(noteOf));}
  // Chapters, newest first, each with the same coloured dot as its kind above.
  $p('.sp-chapters-label').textContent=view.chapters.length>4?t('Latest chapters'):t('Chapters');
  $p('.sp-chapters').replaceChildren(...[...view.chapters].reverse().slice(0,4).map(c=>{const item=el('div','sp-chapter'+(chosen===c.from?' chosen':''));item.setAttribute('role','listitem');
   item.style.setProperty('--tone',kindColour(c.kind));
   const row=el('button','sp-chapter-row');row.type='button';row.setAttribute('aria-expanded',String(chosen===c.from));
   const words=el('span','sp-chapter-words');words.append(el('strong','',title(c)),el('small','',range(c.from,c.to)+' · '+c.sites.slice(0,3).map(s=>s.host.replace(/^www\./,'')).join(', ')));
   row.append(el('i','sp-dot'),words,el('small','sp-chapter-time',duration(c.active)));
   row.onclick=()=>{chosen=chosen===c.from?null:c.from;fill();};item.append(row);if(chosen===c.from)item.append(chapterTabs(c));return item;}));
  {const usual=$p('.sp-usual');usual.hidden=!view.usual?.length;usual.querySelector('.sp-label').textContent=t('Usually around now');usual.querySelector('.sp-chips').replaceChildren(...(view.usual||[]).map(u=>{const chip=el('button','sp-chip');chip.type='button';chip.append(badge(u.url,u.host),el('span','',u.host.replace(/^www\./,'')));chip.title=t('You usually open around now');chip.onclick=async()=>{await window.prism.action('spectrum-open',{url:u.url});closePanel();};return chip;}));}
  // The last seven days; today is lit with the whole spectrum.
  {const week=$p('.sp-week'),days=view.week||[],past=days.filter(d=>!d.today&&d.active>0);week.hidden=!past.length;if(!week.hidden){const most=Math.max(60,...days.map(d=>d.active)),day=new Intl.DateTimeFormat(language,{weekday:'narrow'}),avg=past.reduce((n,d)=>n+d.active,0)/past.length;
   week.querySelector('.sp-label').textContent=t('Last 7 days');week.querySelector('small').textContent=t('Average {time}').replace('{time}',duration(avg*60000));week.style.setProperty('--avg',(avg/most).toFixed(3));
   week.querySelector('.sp-week-bars').replaceChildren(...days.map(d=>{const col=el('span','sp-day-col'+(d.today?' today':''));const bar=el('i');bar.style.setProperty('--h',(d.active/most).toFixed(3));if(d.making>0){const lit=el('b');lit.style.setProperty('--m',Math.min(1,d.making/Math.max(1,d.active)).toFixed(3));bar.append(lit);}const [y,m,dd]=d.day.split('-').map(Number);col.title=new Intl.DateTimeFormat(language,{weekday:'long'}).format(new Date(y,m-1,dd))+' · '+(d.active?duration(d.active*60000):t('Away'))+(d.making>0?' · '+t('making {time}').replace('{time}',duration(d.making*60000)):'');col.append(bar,el('small','',day.format(new Date(y,m-1,dd))));return col;}));}}
  fit();}
 // The day's top sites, and any site you gave a daily time (0.71, site-limits.cjs), with the time next to it.
 async function fillSites(g){if(!g)return;const got=await window.prism.action('site-limits').catch(()=>null);if(!open||!got)return;const box=$p('.sp-sites'),limited=new Map(got.rows.map(r=>[r.host,r]));
  const top=(g.top||[]).filter(s=>s.ms>=60000&&!got.rows.some(r=>s.host.endsWith('.'+r.host))).slice(0,3),list=[...got.rows.map(r=>({host:r.host,ms:r.used})),...top.filter(s=>!limited.has(s.host))].sort((a,b)=>b.ms-a.ms);
  box.hidden=!list.length;if(document.activeElement?.closest('.sp-sites'))return;
  box.replaceChildren(...list.map(s=>{const r=limited.get(s.host),row=el('div','sp-site'+(r?' limited':''));row.setAttribute('role','listitem');row.style.setProperty('--tone',siteColour(s.host,view.segments.find(x=>x.host===s.host)?.kind));if(r)row.style.setProperty('--used',Math.min(1,r.used/60000/r.minutes).toFixed(3));
   const words=el('span','sp-site-words');words.append(el('strong','',s.host),el('small','',s.ms>=60000?duration(s.ms):'0'));
   const pick=el('select');pick.setAttribute('aria-label',t('Daily time for {site}').replace('{site}',s.host));const label=m=>duration(m*60000)+' '+t('a day');
   for(const m of [0,...new Set([...got.choices,...(r?[r.limit]:[])])].sort((a,b)=>a-b)){const o=el('option','',m?label(m):t('No limit'));o.value=m;pick.append(o);}pick.value=String(r?.limit||0);
   pick.onchange=async()=>{await window.prism.action('site-limit',{host:s.host,minutes:Number(pick.value)});pick.blur();fillSites(view?.glance);};
   row.append(badge('https://'+s.host+'/',s.host),words,pick);return row;}));fit();}
 // Focus: start one (25, 50 or 90 minutes), or see the time left with +10 min and End; under it, today's making and
 // browsing side by side.
 function fillFocus(g){if((state?.focus?state.focus.from+':'+state.focus.until:'')!==(focusNow?.key||''))focusNow=localFocus(state?.focus);const f=focusNow,box=$p('.sp-focusbox'),button=(label,cls,go,title)=>{const b=el('button','sp-chip sp-focus-chip'+(cls?' '+cls:''),label);b.type='button';if(title)b.title=title;b.onclick=async()=>{await go();refresh();};return b;};
  box.classList.toggle('on',!!f);box.style.setProperty('--focus',f?Math.min(1,(Date.now()-f.from)/Math.max(1,f.until-f.from)).toFixed(4):'0');
  $p('.sp-focus-words strong').textContent=f?t('Focus · {m} min left').replace('{m}',minutesLeft(f)):t('Focus');
  $p('.sp-focus-words small').textContent=f?t('Since {time} · ends {end}').replace('{time}',clock(f.from)).replace('{end}',clock(f.until)):'';$p('.sp-focus-words small').hidden=!f;
  $p('.sp-focus-actions').replaceChildren(...(f?[button(t('+10 min'),'',()=>act('focus-extend',10)),button(t('End'),'end',()=>act('focus-stop'))]:[25,50,90].map(m=>button(t('{m} min').replace('{m}',m),'',()=>act('focus-start',{minutes:m}),t('Start focus · {n} min').replace('{n}',m)))));
  const making=g.making||0,browsing=Math.max(0,g.browsing??(view.active-making)),make=$p('.sp-make');make.hidden=!(making>=60000||f);
  if(!make.hidden){const total=making+browsing||1;make.querySelector('.mk').style.flexGrow=String(making/total);make.querySelector('.br').style.flexGrow=String(browsing/total);
   const item=(cls,label,ms)=>{const x=el('span','sp-make-item '+cls);x.append(el('i'),el('span','',label),el('small','',ms>=60000?duration(ms):'0'));return x;};
   $p('.sp-make-legend').replaceChildren(item('mk',t('Making'),making),item('br',t('Browsing'),browsing));}
  clearTimeout(focusTimer);if(f&&open)focusTimer=setTimeout(()=>{if(open)fillFocus(view?.glance||g);},20000);}
 // A chapter's tabs, as they were at its end, with one button to bring them back.
 function chapterTabs(c){const box=el('div','sp-chapter-tabs');momentAt(Math.min(c.to,view.now)).then(moment=>{const tabs=moment?.tabs||[];if(!tabs.length){box.remove();fit();return;}
  const icons=el('div','sp-chapter-icons');icons.append(...tabs.slice(0,8).map(x=>{const b=badge(x.url,x.title);b.title=x.title||x.url;return b;}));
  const restore=el('button','sp-restore',tabs.length===1?t('Bring it back'):t('Bring back {count} tabs').replace('{count}',tabs.length));restore.type='button';restore.onclick=async()=>{await window.prism.action('spectrum-restore',{time:moment.at,all});closePanel();};box.append(icons,restore);fit();});return box;}
 pane.querySelector('.sp-scope').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const next=b.dataset.all==='1';if(next===all)return;all=next;chosen=null;moments.clear();await refresh();});
 window.prism.onPanel(async section=>{open=section==='quick-spectrum';document.documentElement.toggleAttribute('data-spectrum-panel',open);if(!open)return;
  // The moment clicked on the band, if it was just now.
  let at=null;try{const v=JSON.parse(localStorage.getItem(AT_KEY)||'null');if(v&&Date.now()-v.at<5000)at=v.time;localStorage.removeItem(AT_KEY);}catch{}
  all=false;chosen=null;view=null;moments.clear();await refresh();chosen=at!=null?chapterAt(at)?.from??null:null;fill();$('prefs-content').scrollTop=0;
  requestAnimationFrame(()=>(pane.querySelector('.sp-chapter.chosen .sp-chapter-row')||pane.querySelector('.sp-scope [aria-checked=true]'))?.focus({focusVisible:false}));});
 window.prism.onPanelHidden?.(()=>{open=false;document.documentElement.removeAttribute('data-spectrum-panel');});
 window.prism.onState(s=>{language=s.settings?.language||'en';const key=s.focus?s.focus.from+':'+s.focus.until:'';if(key!==focusKey){focusKey=key;focusNow=localFocus(s.focus);if(open){revision=s.spectrum;refresh();return;}}if(open&&s.spectrum!==revision){revision=s.spectrum;refresh();}});
})();
