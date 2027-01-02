// Command bar page (command-bar.cjs): a field and a ranked list. ↑ ↓ choose, Return runs, ⌥Return opens a page in
// the current tab instead of a new one, Esc closes. Results come from the browser as you type.
(()=>{const $=id=>document.getElementById(id),input=$('command-input'),list=$('command-list');let items=[],index=0,request=0,language='en';
 const glyphBox=$('command-glyph');glyphBox.append(icon('search'));
 // While the assistant thinks and answers, the field's magnifier becomes the spectral sparkle.
 function lead(spark){if(spark===glyphBox.classList.contains('spark'))return;glyphBox.classList.toggle('spark',spark);glyphBox.replaceChildren(spark?prismSpark():icon('search'));}
 // The assistant's sparkle in the spectrum (0.70.1): Beam's only colour, light split by the prism.
 let sparks=0;function prismSpark(){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),id='prism-spark-'+(++sparks);svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','prism-spark');svg.setAttribute('aria-hidden','true');
  const defs=document.createElementNS(ns,'defs'),g=document.createElementNS(ns,'linearGradient');g.id=id;g.setAttribute('x1','0');g.setAttribute('y1','0');g.setAttribute('x2','1');g.setAttribute('y2','1');
  for(const [o,c] of [[0,'#ff5f6d'],[.25,'#ffb347'],[.45,'#6ee7a8'],[.7,'#4fc3f7'],[1,'#c77dff']]){const st=document.createElementNS(ns,'stop');st.setAttribute('offset',String(o));st.setAttribute('stop-color',c);g.append(st);}defs.append(g);
  const big=document.createElementNS(ns,'path');big.setAttribute('d','M10 1.5c.8 5 3.3 7.6 8.3 8.4-5 .8-7.5 3.3-8.3 8.3-.8-5-3.4-7.5-8.4-8.3 5-.8 7.6-3.4 8.4-8.4Z');big.setAttribute('fill','url(#'+id+')');
  const small=document.createElementNS(ns,'path');small.setAttribute('d','M18.6 14.2c.4 2.4 1.5 3.6 3.9 4-2.4.4-3.5 1.5-3.9 3.9-.4-2.4-1.6-3.5-4-3.9 2.4-.4 3.6-1.6 4-4Z');small.setAttribute('fill','url(#'+id+')');small.setAttribute('opacity','.85');
  svg.append(defs,big,small);return svg;}
 const t=key=>globalThis.PrismLanguages?PrismLanguages.translate(language,key):key;
 const ROWS=8;
 const HINT={site:'Open',convert:'Copy',calc:'Copy',suggest:'Search',go:'Open',tab:'Switch to tab',favorite:'Favorite',bookmark:'Bookmark',history:'History',archive:'Archived',action:'Action'};
 // The window is as tall as what shows (0.70.2): the body fills the window, so its scrollHeight never let Beam shrink
 // back when results went away and empty glass stayed under the rows; the bottom of the last shown part is measured.
 // Beam grows at once and shrinks once typing pauses: a resize costs a frame, and fewer rows come and go with nearly
 // every letter.
 const parts=[$('command-form'),$('command-egg'),$('command-answer'),list];let tall=0,shrink=null;
 function fit(){requestAnimationFrame(()=>{const page=document.scrollingElement;if(page&&page.scrollTop)page.scrollTop=0;let bottom=0;for(const el of parts){if(el.hidden)continue;const r=el.getBoundingClientRect();if(!r.height)continue;bottom=Math.max(bottom,r.bottom+(parseFloat(getComputedStyle(el).marginBottom)||0));}
  const height=Math.ceil(bottom);clearTimeout(shrink);if(height>=tall){tall=height;surface.send('size',{height});}else shrink=setTimeout(()=>{tall=height;surface.send('size',{height});},140);});}
 // Only the list scrolls to the chosen row. scrollIntoView also scrolled the page itself while the window was still the
 // field's height, which pushed the field up out of sight once Beam grew.
 function reveal(row){if(!row)return;const r=row.getBoundingClientRect(),l=list.getBoundingClientRect();if(r.top<l.top)list.scrollTop-=l.top-r.top;else if(r.bottom>l.bottom)list.scrollTop+=r.bottom-l.bottom;}
 function select(i){index=Math.max(0,Math.min(items.length-1,i));input.setAttribute('aria-expanded',String(!!items.length));if(!items.length){input.removeAttribute('aria-activedescendant');return;}[...list.children].forEach((row,n)=>row.setAttribute('aria-selected',String(n===index)));reveal(list.children[index]);input.setAttribute('aria-activedescendant','command-'+index);}
 function glyph(item){if(item.kind==='ai')return prismSpark();if(item.image){const img=document.createElement('img');img.src=item.image;img.alt='';img.onerror=()=>img.replaceWith(glyphFallback(item));return img;}return glyphFallback(item);}
 function glyphFallback(item){if(item.icon)return icon(item.icon);const span=document.createElement('span');span.className='monogram';span.setAttribute('aria-hidden','true');try{span.textContent=new URL(item.detail).hostname.replace(/^www\./,'')[0].toUpperCase();}catch{span.textContent=(item.title||'·')[0].toUpperCase();}return span;}
 // Only a real mouse move picks a row: when rows appear or shift under a resting pointer, the choice stays put (0.70.2).
 let lastPoint='';function moved(e){const p=e.screenX+','+e.screenY;if(p===lastPoint)return false;const first=!lastPoint;lastPoint=p;return !first;}
 // At most ROWS rows, so the list never scrolls and no row is cut off at the bottom (batu's screenshot showed eleven).
 function draw(next){items=(next||[]).slice(0,ROWS);list.replaceChildren(...items.map((item,i)=>{const row=document.createElement('div');row.className='command-row'+(item.kind==='ai'?' ai':'');row.id='command-'+i;row.setAttribute('role','option');
   const badge=document.createElement('span');badge.className='command-icon';badge.append(glyph(item));const text=document.createElement('span');text.className='command-text';const title=document.createElement('strong');title.textContent=item.kind==='action'||item.kind==='go'?t(item.title):item.title;if(item.kind==='suggest'){const typed=input.value.trim().toLowerCase();if(typed&&item.title.toLowerCase().startsWith(typed)){const lead=document.createElement('span');lead.className='typed';lead.textContent=item.title.slice(0,typed.length);title.replaceChildren(lead,document.createTextNode(item.title.slice(typed.length)));}}text.append(title);
   if(item.detail&&item.kind!=='action'){const small=document.createElement('small');small.textContent=item.detail.replace(/^https?:\/\/(www\.)?/,'');text.append(small);}
   const hint=document.createElement('span');hint.className='command-hint';hint.textContent=t(item.hint||HINT[item.kind]||'');
   row.append(badge,text,hint);row.onpointermove=e=>{if(!moved(e))return;if(index!==i)select(i);};row.onclick=e=>run(i,e.altKey);return row;}));
  list.hidden=!items.length;document.body.classList.toggle('has-results',!!items.length);select(0);greet();fit();}
 // Type "hi" (or hello, merhaba, selam, hola, olá, salut, bonjour, привіт) and a surprised cat looks up at you (0.56.1).
 // Only the whole text counts, it shows above the list without becoming a row, so Return still searches.
 const egg=$('command-egg'),HI=/^(hi+|hey|hello|merhaba|selam|hola|ol[aá]|oi|salut|bonjour|привіт)$/;new Image().src='beam-hi.webp';
 function greet(){const on=HI.test(input.value.trim().toLowerCase().replace(/[!.?\s]+$/,''));if(on===!egg.hidden)return;egg.hidden=!on;egg.classList.remove('pop');if(on){void egg.offsetWidth;egg.classList.add('pop');}}
 // Return pressed while the results for the last keystroke are still on their way runs the result for what was typed,
 // not the list for the shorter text before it (0.44).
 let pending=null;async function query(){const gen=++request,q=input.value;const ask=surface.ask('query',q);pending=ask;const rows=await ask;if(pending===ask)pending=null;if(gen!==request)return;draw(rows);suggest(gen,q);}
 // Google's suggestions (0.39) join under the top results once they arrive, without moving what you have selected.
 let suggestTimer;function suggest(gen,q){clearTimeout(suggestTimer);if(q.trim().length<2)return;suggestTimer=setTimeout(async()=>{if(gen!==request)return;const rows=await surface.ask('suggest',q).catch(()=>null);if(gen!==request||!rows?.length)return;
  const typed=q.trim().toLowerCase(),have=new Set(items.map(i=>String(i.title).toLowerCase())),extra=rows.filter(r=>r.title.toLowerCase()!==typed&&!have.has(r.title.toLowerCase())).slice(0,3);if(!extra.length)return;
  const chosen=items[index]?.id,lead=i=>i.completion||i.kind==='site'||i.kind==='go'||i.kind==='ai'||i.kind==='convert'||i.kind==='calc',head=items.filter(lead),rest=items.filter(i=>!lead(i));draw([...head,...rest.slice(0,3),...extra,...rest.slice(3,6)]);const keep=items.findIndex(i=>i.id===chosen);if(keep>0)select(keep);},80);}
 // Ask Claude or Apple Intelligence (0.37/0.38): Beam stays open while the assistant either runs the right item (Beam then closes) or answers here.
 const answer=$('command-answer');let asking=0,shown='',settle;
 // The answer grows as Apple Intelligence writes it (0.70.1): new words fade in after the ones already there.
 function words(text){const body=answer.querySelector('.command-answer-text');if(!body)return;
  if(shown&&text.startsWith(shown)){const more=text.slice(shown.length);if(more){const span=document.createElement('span');span.className='fresh';span.textContent=more;body.append(span);}}
  else body.textContent=text;
  shown=text;answer.classList.remove('thinking');fit();}
 function calm(){clearTimeout(settle);document.body.classList.remove('thinking','answered');}
 function quiet(){calm();lead(false);document.body.classList.remove('has-answer');}
 async function ask(){const gen=++asking,q=input.value,who=items.find(i=>i.kind==='ai')?.hint||'';calm();shown='';
  const label=document.createElement('span');label.className='command-answer-label';label.append(prismSpark(),document.createTextNode(who));
  const body=document.createElement('div');body.className='command-answer-text';body.textContent=t('Thinking…');
  answer.replaceChildren(label,body);lead(true);answer.hidden=false;answer.classList.add('thinking');document.body.classList.add('thinking','has-answer');fit();
  const result=await surface.ask('ai',q).catch(()=>null);if(gen!==asking)return;
  document.body.classList.remove('thinking');document.body.classList.add('answered');settle=setTimeout(calm,900);
  if(result?.ran){answer.hidden=true;quiet();surface.send('close');return;}
  words(result?.answer||t('No answer came back.'));sources(result?.sources);fit();}
 // Smarter Beam (0.64): the tabs and pages the answer came from; clicking one opens it.
 function sources(list){if(!Array.isArray(list)||!list.length)return;const box=document.createElement('div');box.className='command-sources';for(const s of list.slice(0,4)){const b=document.createElement('button');b.type='button';b.className='command-source';b.title=s.url||'';b.append(icon(s.kind==='tab'?'sidebar':'history'));const label=document.createElement('span');label.textContent=s.title||s.url;b.append(label);b.onclick=()=>surface.send('run',{id:s.id,query:'',alt:false});box.append(b);}answer.append(box);}
 function run(i,alt){const item=items[i];if(!item)return;if(item.kind==='ai'){ask();return;}surface.send('run',{id:item.id,query:input.value,alt});}
 // The glass and the page's light behind Beam (0.70.1, beam.css).
 function beamLook(s){const root=document.documentElement;if(s.glass)root.dataset.glass='';else delete root.dataset.glass;
  if(s.pageLight)root.style.setProperty('--page-light',s.pageLight);else root.style.removeProperty('--page-light');root.style.setProperty('--page-light-level',String(Number.isFinite(s.pageLightLevel)?s.pageLightLevel:.6));if(s.spaceColor)root.style.setProperty('--accent',s.spaceColor);wash(s.wash,false,s.light);}
 // How much wash the glass wears (2027-01-02, beam-glass.cjs): only what the text needs over the page behind Beam, so
 // the page shows through wherever it can. Set at once when Beam opens; eased when what is behind it changes while it
 // is open. Not known yet: the full wash of beam.css.
 const veil=$('beam-veil');
 function wash(value,ease,light){const root=document.documentElement,known=Number.isFinite(value);veil.classList.toggle('still',!ease);if(known)root.style.setProperty('--b-wash-a',String(Math.max(0,Math.min(1,value))));else root.style.removeProperty('--b-wash-a');
  // Less wash leaves less room for the page light in the corner (beam-glass.cjs light()).
  if(known&&Number.isFinite(light))root.style.setProperty('--b-light-most',String(Math.max(0,Math.min(1,light))));else root.style.removeProperty('--b-light-most');}
 // Paste an image into Beam to search with it (Google Lens).
 input.addEventListener('paste',async e=>{const item=[...(e.clipboardData?.items||[])].find(x=>x.kind==='file'&&x.type.startsWith('image/'));if(!item)return;e.preventDefault();const file=item.getAsFile();if(file)surface.send('image',new Uint8Array(await file.arrayBuffer()));});
 // Like Spotlight (0.70.2): with nothing typed Beam is only the field; ↓ shows recent tabs and pages.
 function empty(){request++;pending=null;clearTimeout(suggestTimer);draw([]);}
 // The first letter used to wait for the ranking caches to fill; now a throwaway query fills them while you start typing.
 function warm(){const gen=request;setTimeout(()=>{if(gen===request&&!input.value)surface.ask('query','e').catch(()=>{});},30);}
 input.addEventListener('input',()=>{asking++;answer.hidden=true;quiet();if(input.value)query();else empty();});
 input.addEventListener('keydown',e=>{if(e.isComposing)return;if(e.key==='ArrowDown'){e.preventDefault();if(!items.length&&!input.value)query();else select(index+1);}else if(e.key==='ArrowUp'){e.preventDefault();select(index-1);}else if(e.key==='Enter'){e.preventDefault();const alt=e.altKey;if(pending)pending.then(()=>setTimeout(()=>run(index,alt))).catch(()=>run(index,alt));else run(index,alt);}else if(e.key==='Escape'){e.preventDefault();surface.send('close');}});
 $('command-form').onsubmit=e=>e.preventDefault();
 surface.on(s=>{if(s.type==='answer-partial'){if(document.body.classList.contains('thinking')&&typeof s.text==='string')words(s.text);return;}if(s.type==='wash'){wash(s.wash,true,s.light);return;}if(s.type==='refresh'){if(input.value.trim())query();return;}if(s.type==='reset'){input.value='';empty();asking++;answer.hidden=true;quiet();egg.hidden=true;return;}if(s.type!=='open')return;clearTimeout(shrink);tall=0;language=s.language||'en';document.documentElement.lang=language;list.setAttribute('aria-label',t('Results'));applySurfaceTheme(s);beamLook(s);input.placeholder=t('Search, type an address, ask, or paste an image');input.value=s.query||'';document.body.classList.remove('enter');void document.body.offsetWidth;document.body.classList.add('enter');input.focus();input.select();if(input.value)query();else{empty();warm();}});
})();
// 0.47: the selected row's highlight glides between rows on a spring (hitbox.js).
window.PrismHitbox?.attach(document.getElementById('command-list'),'.command-row',{mode:'selected'});
