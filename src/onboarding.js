// First run (0.1 Beta). Setup is a small card in the middle (its own small window on a first launch, welcome-flow.cjs),
// never a full screen. It opens on the "prism." wordmark in Prism Sans with the glass logo above it (on the Mac the stage
// lands that logo here, welcome-stage.cjs) and a line that keeps changing: for designers, for students, for teachers.
// Continue carries that line to its own row on the next page, "What will you use Prism for?": five ready-made setups and
// a row for the person's own words, which Apple Intelligence turns into a setup on this Mac (setup-presets.js,
// setup-plan.cjs). Then the usual pages, one idea each: Bring your things (Arc first) → Make it yours → Pick your
// favorites (only when there are none yet) → You're all set. Everything is optional.
// The element ids (#onboarding, #setup-next/back/skip, #setup-step, #setup-title, #setup-language) are kept, so
// Settings → Imports, Help and the tests reach the same controls as before.
const setup=document.createElement('section');setup.id='onboarding';setup.className='first-run';setup.hidden=true;setup.setAttribute('role','dialog');setup.setAttribute('aria-modal','true');setup.setAttribute('aria-labelledby','setup-title');
setup.innerHTML=`<div class="setup-shell"><header class="fr-top"><span id="setup-step" hidden></span><select id="setup-language" aria-label="Language" translate="no"><option value="en">English</option><option value="tr">Türkçe</option><option value="es">Español</option><option value="pt">Português</option><option value="fr">Français</option><option value="uk">Українська</option></select></header><div class="fr-stage"><div id="setup-content"></div></div><footer class="setup-footer"><button id="setup-back" type="button">Back</button><div class="setup-steps fr-dots" aria-hidden="true"></div><span class="fr-footer-end"><button id="setup-skip" type="button" class="fr-quiet">Set Up Later</button><button id="setup-tour" type="button" class="fr-quiet" hidden>Show Me Around</button><button id="setup-next" type="button" class="primary">Get Started</button></span></footer></div>`;
document.body.append(setup);$('setup-language').onchange=e=>act('set-setting',{key:'language',value:e.target.value});
let setupLanguage=null,setupPage=0,setupShown=false,setupSteps=[],setupGlass=null,arcMoved=false;
// intro: '' (no intro), wait (the stage is still bringing the logo), play (the wordmark arrives), done.
let setupIntro='',introTimer=0;
const frT=key=>window.prismLocale?.t?.(key)??key;
const frEl=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};
const reducedMotion=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
const FR_SPRING=getComputedStyle(document.documentElement).getPropertyValue('--e-morph').trim()||'cubic-bezier(.2,.9,.3,1)';
// Arc's apps stop working on 22 December 2026 (The Browser Company). Arc's data stays on the Mac, so importing still
// works afterwards; only the sentence changes.
const ARC_END=new Date(2026,11,23);
// Everyday sites offered as favorites. Their icons come from the sites themselves (warm-icons), with a coloured
// monogram until they arrive. A chosen setup puts its own sites first (setup-presets.js SITES holds all of these).
const FAVORITE_SITES=[['YouTube','https://www.youtube.com/','#ff2a2a'],['Google','https://www.google.com/','#4285f4'],['Gmail','https://mail.google.com/','#ea4335'],['WhatsApp','https://web.whatsapp.com/','#25d366'],['Wikipedia','https://www.wikipedia.org/','#636466'],['Spotify','https://open.spotify.com/','#1db954'],['Instagram','https://www.instagram.com/','#d62976'],['Netflix','https://www.netflix.com/','#e50914'],['Maps','https://www.google.com/maps','#34a853'],['ChatGPT','https://chatgpt.com/','#10a37f'],['Claude','https://claude.ai/','#d97757'],['GitHub','https://github.com/','#24292f']];
const favoritePicks=new Set();
// What the chosen setup offers as favorites ([title,url,color]), and the plan those came from.
let setupSites=[],setupSitesFor='';

// ---- The wordmark and the changing line
// "prism." letter by letter, so the letters can arrive one after another. Shown as a picture: never translated.
function wordmark(tag,className){const el=frEl(tag,{className});el.setAttribute('translate','no');el.dataset.frShared='word';[...'prism'].forEach((ch,i)=>{const l=frEl('span',{className:'fr-l',textContent:ch});l.style.setProperty('--i',i);el.append(l);});const dot=frEl('span',{className:'fr-dot',textContent:'.'});dot.style.setProperty('--i',5);el.append(dot);return el;}
// The phrases of the ready-made setups in this language, split around the word that changes ("for {designers}").
// Some languages change more than that one word ("pour les designers", "pour tous les jours"): the line then keeps the
// whole words every phrase shares and rolls the rest, with the rest's own small words still quiet (lead, tail).
function purposePhrases(){const S=window.PrismSetup,list=S.ORDER.map(id=>({id,...S.split(frT(S.PURPOSES[id].phrase))}));
 const shared=(key,cut)=>{let s=list[0][key];while(s&&!list.every(p=>p[key]===s||cut(p[key],s)))s=key==='before'?s.slice(0,s.slice(0,-1).lastIndexOf(' ')+1):s.includes(' ',1)?s.slice(s.indexOf(' ',1)):'';return s;};
 const before=shared('before',(t,s)=>t.startsWith(s)),after=shared('after',(t,s)=>t.endsWith(s));
 return list.map(p=>({...p,roll:{before,lead:p.before.slice(before.length),tail:p.after.slice(0,p.after.length-after.length),after}}));}
const letters=(p,className)=>{const box=frEl('span',{className}),lead=[...p.roll.lead],word=[...p.word];[...lead,...word,...p.roll.tail].forEach((ch,i)=>{const c=frEl('span',{className:i<lead.length||i>=lead.length+word.length?'fr-ch fr-ch-rest':'fr-ch',textContent:ch});c.style.setProperty('--i',i);box.append(c);});return box;};
let cycleIndex=0,cycleTimer=0;
function forLine(){const phrases=purposePhrases(),roll=frEl('span',{className:'fr-roll'}),line=frEl('p',{className:'fr-for'},frEl('span',{className:'fr-for-rest',textContent:phrases[0].roll.before}),roll,frEl('span',{className:'fr-for-rest',textContent:phrases[0].roll.after}));
 line.dataset.frShared='phrase';line.setAttribute('aria-live','off');cycleIndex=Math.min(cycleIndex,phrases.length-1);
 const put=(i,first)=>{const next=letters(phrases[i],'fr-roll-word');for(const old of roll.children){old.classList.remove('on');old.classList.add('out');setTimeout(()=>old.remove(),600);}roll.append(next);roll.style.width=next.getBoundingClientRect().width+'px';
  if(first||reducedMotion())next.classList.add('on');else requestAnimationFrame(()=>requestAnimationFrame(()=>next.classList.add('on')));};
 put(cycleIndex,true);document.fonts?.ready?.then(()=>{const w=roll.querySelector('.fr-roll-word.on');if(w&&line.isConnected)roll.style.width=w.getBoundingClientRect().width+'px';});
 clearInterval(cycleTimer);cycleTimer=setInterval(()=>{if(!line.isConnected)return clearInterval(cycleTimer);if(setupIntro==='wait'||document.visibilityState!=='visible')return;cycleIndex=(cycleIndex+1)%phrases.length;put(cycleIndex,false);},2200);
 return line;}

function stepHello(){return {id:'hello',next:'Get Started',morph:true,draw(box){
 const logo=frEl('div',{className:'fr-logo'},frEl('img',{src:'../assets/prism-glass-256.png',alt:''}));logo.dataset.frShared='logo';logo.querySelector('img').dataset.glassLogo='large';
 const title=wordmark('h1','fr-word');title.id='setup-title';title.tabIndex=-1;title.setAttribute('aria-label','Prism');
 box.append(logo,title,forLine());return logo.querySelector('img');}};}

// ---- What will you use Prism for?
// purposeId: a ready-made setup's id or 'custom'. purposeTouched: the person chose here (a later visit from Settings
// applies only an explicit choice). customPlan: the plan made for customFor, the words it was made from.
let purposeId='',purposeTouched=false,customText='',customPlan=null,customFor='',planTicket=0,planBusy=false,planTimer=0;
const planCache=new Map();
const ownWords=()=>customText.replace(/\s+/g,' ').trim();
async function readyPlan(id){if(!planCache.has(id+':'+state.settings.language))planCache.set(id+':'+state.settings.language,await act('setup-plan',{purpose:id}).catch(()=>null));return planCache.get(id+':'+state.settings.language);}
function planColor(value,accentName){const dark=document.documentElement.dataset.theme==='dark',of=name=>{const p=prismPresets.find(x=>x.name===name);return p?(dark?p.dark[6]:p.light[6]):'';};
 if(/^#[0-9a-f]{6}$/i.test(value||''))return value;const m=/^preset:(.+)$/.exec(value||'');return (m?of(m[1]):of(accentName))||'';}
// A small picture of the Prism this setup makes: its spaces and favorites in the sidebar, three things to try in the page.
function drawPlan(card,plan,mode){card.dataset.mode=mode||'plan';const S=window.PrismSetup;
 if(!plan){const ai=state?.ai?.local?.available===true;card.replaceChildren(frEl('div',{className:'fr-plan-side'},...[0,1,2].map(()=>frEl('i',{className:'fr-plan-ghost'}))),frEl('div',{className:'fr-plan-page'},frEl('p',{className:'fr-plan-hint',textContent:mode==='busy'?frT(ai?'Apple Intelligence is setting Prism up…':'Setting Prism up…'):frT(ai?'Say what you do. Apple Intelligence sets Prism up for it, on this Mac.':'Say what you do, and Prism sets itself up for it.')})));card.style.removeProperty('--plan');return;}
 const accent=planColor('',plan.accent);if(accent)card.style.setProperty('--plan',accent);
 const sites=frEl('div',{className:'fr-plan-sites'});for(const key of plan.sites.slice(0,8)){const s=S.SITES[key];if(!s)continue;const tile=frEl('span',{className:'fr-plan-site',textContent:s.title[0],title:s.title});tile.dataset.url=s.url;tile.style.setProperty('--c',s.color);sites.append(tile);}
 const spaces=frEl('div',{className:'fr-plan-spaces'});plan.spaces.forEach((s,i)=>{const row=frEl('span',{className:'fr-plan-space'+(i?'':' on')},frEl('span',{className:'fr-plan-space-icon'},spaceIcon(s.icon)),frEl('span',{textContent:s.name}));row.style.setProperty('--c',planColor(s.color,plan.accent)||'var(--accent)');spaces.append(row);});
 const mac=document.documentElement.dataset.platform!=='win'&&document.documentElement.dataset.platform!=='linux';
 const tries=frEl('ul',{className:'fr-plan-tries'});for(const line of plan.highlights.slice(0,3)){const f=S.featureOf(line),key=f?(f.command?prismShortcutKeys.label(state.settings.shortcuts,f.command,mac):f.accel?prismShortcutKeys.display(f.accel,mac):''):'';tries.append(frEl('li',{},frEl('span',{textContent:frT(line)}),...(key&&key!==f.command?[frEl('kbd',{textContent:key})]:[])));}
 card.replaceChildren(frEl('div',{className:'fr-plan-side'},sites,spaces),frEl('div',{className:'fr-plan-page'},frEl('p',{className:'fr-plan-label',textContent:frT('To try first')}),tries,...(plan.source==='ai'?[frEl('p',{className:'fr-plan-by',textContent:frT('Set up by Apple Intelligence, on this Mac.')})]:[])));
 syncPlanIcons();act('warm-icons',plan.sites.map(k=>S.SITES[k]?.url).filter(Boolean)).catch(()=>{});
 if(!reducedMotion())[...card.querySelectorAll('.fr-plan-site,.fr-plan-space,.fr-plan-tries li')].forEach((el,i)=>el.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:360,delay:i*22,easing:FR_SPRING,fill:'backwards'}));}
function syncPlanIcons(){for(const tile of setup.querySelectorAll('.fr-plan-site')){const src=siteImage(tile.dataset.url).icon;if(src&&tile.dataset.src!==src){tile.dataset.src=src;tile.replaceChildren(frEl('img',{src,alt:''}));tile.classList.add('has-icon');}}}
async function askPlan(text){const ticket=++planTicket,card=setup.querySelector('.fr-plan');planBusy=true;if(card&&purposeId==='custom')drawPlan(card,null,'busy');syncFooter();let plan=null;try{plan=await act('setup-plan',{text});}catch{}
 if(ticket!==planTicket)return;planBusy=false;customPlan=plan&&!plan.error?plan:null;customFor=text;if(card&&card.isConnected&&purposeId==='custom')drawPlan(card,customPlan);syncFooter();}
function stepPurpose(){return {id:'purpose',morph:true,draw(box){const S=window.PrismSetup,phrases=purposePhrases();
 if(!purposeId)purposeId=S.ORDER.includes(state.settings.setupPurpose)?state.settings.setupPurpose:state.settings.setupPurpose==='custom'&&state.settings.setupLabel?'custom':phrases[cycleIndex]?.id||S.ORDER[0];
 if(purposeId==='custom'&&!customText)customText=state.settings.setupLabel||'';
 const logo=frEl('span',{className:'fr-brand-logo'},frEl('img',{src:'../assets/prism-glass-256.png',alt:''}));logo.dataset.frShared='logo';logo.querySelector('img').dataset.glassLogo='large';
 const brand=frEl('div',{className:'fr-brand'},logo,wordmark('div','fr-brand-word'));brand.setAttribute('aria-hidden','true');
 const ask=frEl('h1',{id:'setup-title',tabIndex:-1,className:'fr-ask',textContent:frT('What will you use Prism for?')});ask.dataset.frIn='';
 const list=frEl('div',{className:'fr-uses'});list.setAttribute('role','radiogroup');list.setAttribute('aria-labelledby','setup-title');
 const card=frEl('aside',{className:'fr-plan'});card.dataset.frIn='';card.setAttribute('aria-live','polite');
 const choose=async(id,touched=true)=>{purposeId=id;if(touched)purposeTouched=true;for(const b of list.children){const on=b.dataset.use===id;b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1;}
  if(id==='custom'){const text=ownWords();drawPlan(card,customPlan&&customFor===text?customPlan:null,planBusy?'busy':'hint');}else{const plan=await readyPlan(id);if(purposeId===id&&card.isConnected)drawPlan(card,plan);}syncFooter();};
 for(const p of phrases){const text=frEl('span',{className:'fr-use-text'},frEl('span',{className:'fr-for-rest',textContent:p.before}),frEl('span',{textContent:p.word}),frEl('span',{className:'fr-for-rest',textContent:p.after}));
  const row=frEl('button',{type:'button',className:'fr-use'},text);row.dataset.use=p.id;row.setAttribute('role','radio');if(p.id===purposeId)text.dataset.frShared='phrase';else row.dataset.frIn='';row.onclick=()=>choose(p.id);list.append(row);}
 // The last row is the person's own words: "for" and a field.
 const own=S.split(frT(S.CUSTOM_PHRASE)),field=frEl('input',{type:'text',id:'setup-own',className:'fr-own',maxLength:40,value:customText,placeholder:frT('something else'),autocomplete:'off',spellcheck:false});field.setAttribute('aria-label',frT('Something else'));
 const ownRow=frEl('label',{className:'fr-use fr-use-own'},frEl('span',{className:'fr-use-text'},frEl('span',{className:'fr-for-rest',textContent:own.before}),field,frEl('span',{className:'fr-for-rest',textContent:own.after})));ownRow.dataset.use='custom';ownRow.setAttribute('role','radio');if(purposeId==='custom')ownRow.querySelector('.fr-use-text').dataset.frShared='phrase';else ownRow.dataset.frIn='';
 field.onfocus=()=>{if(purposeId!=='custom')choose('custom');};
 field.oninput=()=>{customText=field.value;purposeTouched=true;if(purposeId!=='custom')choose('custom');clearTimeout(planTimer);const text=ownWords();if(text!==customFor){planTicket++;planBusy=false;drawPlan(card,null,'hint');}syncFooter();if(text.length>=3)planTimer=setTimeout(()=>{if(field.isConnected&&ownWords()===text&&text!==customFor)askPlan(text);},900);};
 field.onkeydown=event=>{if(event.key!=='Enter')return;event.preventDefault();event.stopPropagation();clearTimeout(planTimer);const text=ownWords();if(!text)return;if(customPlan&&customFor===text&&!planBusy)$('setup-next').click();else if(!planBusy)askPlan(text);};
 list.append(ownRow);
 list.onkeydown=event=>{if(event.target===field||!['ArrowDown','ArrowUp'].includes(event.key))return;event.preventDefault();const rows=[...list.children],i=rows.findIndex(r=>r.dataset.use===purposeId),next=rows[(i+(event.key==='ArrowDown'?1:-1)+rows.length)%rows.length];if(next.dataset.use==='custom')field.focus();else{next.focus();choose(next.dataset.use);}};
 box.append(frEl('div',{className:'fr-purpose'},frEl('div',{className:'fr-purpose-main'},brand,ask,list),card));choose(purposeId,false);
 return logo.querySelector('img');},
 // Leaving forward makes the setup real: spaces, accent and a few settings. "Set Up Later" keeps only an explicit choice.
 async leave(skipping){if((skipping||state.settings.onboardingComplete)&&!purposeTouched)return;let plan=null;
  if(purposeId==='custom'){const text=ownWords();if(!text)return;clearTimeout(planTimer);if(!customPlan||customFor!==text||planBusy)await askPlan(text);plan=customPlan;if(plan)plan={...plan,label:text};}else plan=await readyPlan(purposeId);
  if(!plan)return;const result=await act('setup-apply',{plan}).catch(()=>null);if(!result||result.error)return;
  const key=plan.purpose+':'+plan.label;if(setupSitesFor!==key){setupSitesFor=key;setupSites=(result.favorites||[]).map(f=>[f.title,f.url,f.color||'#7a8190']);favoritePicks.clear();for(const [,url] of setupSites.slice(0,8))favoritePicks.add(url);}}};}

function stepImport(){return {id:'import',title:'Bring your things',sub:'Nothing changes in the other browser.',draw(box){
 const arc=frEl('div',{className:'fr-arc',hidden:true});
 const list=frEl('div',{className:'import-sources fr-imports'});list.dataset.importSources='';
 const status=frEl('p',{id:'setup-password-status',className:'fr-status'});status.setAttribute('role','status');
 const progress=frEl('progress',{id:'setup-password-progress',max:4,value:0,hidden:true});progress.setAttribute('aria-label',frT('Password import progress'));
 const apple=frEl('button',{type:'button',className:'fr-link',textContent:frT('Apple Passwords…')}),file=frEl('button',{type:'button',className:'fr-link',textContent:frT('Password file…')});
 apple.id='setup-open-passwords';file.id='setup-password-import';apple.onclick=()=>act('import-apple-passwords');file.onclick=()=>act('import-passwords');
 box.append(arc,list,frEl('div',{className:'fr-more'},frEl('span',{textContent:frT('Passwords from somewhere else?')}),apple,file),progress,status);
 drawArc(arc,list);}};}

// Moving from Arc gets its own card at the top while Arc is installed: one button brings every profile over.
async function drawArc(card,list){let sources=[];try{sources=await act('import-sources');}catch{}const source=(Array.isArray(sources)?sources:[]).find(s=>s.id==='arc');if(!source||!card.isConnected)return;
 list.classList.add('without-arc');const ended=new Date()>=ARC_END;
 const art=source.icon?frEl('img',{className:'fr-arc-icon',src:source.icon,alt:''}):frEl('span',{className:'fr-arc-icon generic'},icon('globe'));
 const go=frEl('button',{type:'button',className:'primary',textContent:frT(arcMoved?'Brought Over':'Bring Everything')}),note=frEl('p',{className:'fr-arc-status'});note.setAttribute('role','status');go.disabled=arcMoved;if(arcMoved){go.prepend(icon('check'));go.classList.add('done');}
 card.replaceChildren(art,frEl('div',{className:'fr-arc-text'},frEl('strong',{textContent:frT('Moving from Arc?')}),frEl('span',{textContent:frT(ended?'Arc no longer works, but your things are still on this Mac. Bring them over.':'Arc stops working on December 22. Bring your bookmarks, passwords and history over now.')})),go,note);card.hidden=false;
 go.onclick=async()=>{go.disabled=true;note.textContent=frT('Importing…');const messages=[];
  try{for(const p of source.profiles){const result=await act('import-browser',{browser:'arc',profile:p.id,bookmarks:!!p.bookmarks,passwords:!!p.passwords,history:!!p.history,cards:!!p.cards});if(result?.error)messages.push(result.error);}}catch(error){messages.push(String(error?.message||error));}
  if(!card.isConnected)return;if(messages.length){note.textContent=messages.join(' · ');go.disabled=false;return;}
  arcMoved=true;go.textContent=frT('Brought Over');go.prepend(icon('check'));go.classList.add('done');note.textContent=frT('Done. After setup, Prism shows where each Arc feature lives.');};}

function stepLook(){return {id:'look',title:'Make it yours',sub:'You can change this later in Settings.',draw(box){
 const modes=frEl('div',{className:'fr-modes'});modes.setAttribute('role','radiogroup');modes.setAttribute('aria-label',frT('Appearance'));
 for(const [value,label] of [['system','Auto'],['light','Light'],['dark','Dark']]){const b=frEl('button',{type:'button',className:'fr-mode'},frEl('span',{className:'fr-mini '+value},frEl('i'),frEl('b')),frEl('span',{textContent:frT(label)}));b.dataset.mode=value;b.setAttribute('role','radio');b.onclick=()=>act('set-setting',{key:'theme',value});modes.append(b);}
 const colors=frEl('div',{className:'fr-colors',id:'setup-themes'});colors.setAttribute('role','radiogroup');colors.setAttribute('aria-label',frT('Color'));
 for(const preset of prismPresets.slice(0,6)){const b=frEl('button',{type:'button',className:'fr-color theme-preset'},frEl('span',{className:'fr-swatch'}),frEl('span',{textContent:preset.name}));b.setAttribute('role','radio');b.dataset.accent=preset.light[6];b.firstChild.style.setProperty('--a',preset.light[6]);b.firstChild.style.setProperty('--b',preset.dark[6]);b.firstChild.style.setProperty('--s',preset.light[1]);
  b.onclick=()=>act('apply-design-preset',{...presetTheme(preset),radius:state.designTheme.radius,rowHeight:state.designTheme.rowHeight});colors.append(b);}
 box.append(frEl('h2',{className:'fr-label',textContent:frT('Appearance')}),modes,frEl('h2',{className:'fr-label',textContent:frT('Color')}),colors);syncLook();}};}
function syncLook(){if(!state)return;for(const b of setup.querySelectorAll('.fr-mode'))b.setAttribute('aria-checked',String(b.dataset.mode===state.settings.theme));const accent=String(state.designTheme?.light?.accent||'').toLowerCase();for(const b of setup.querySelectorAll('.fr-color'))b.setAttribute('aria-checked',String(b.dataset.accent===accent));}

// The sites offered: the chosen setup's own first, then the everyday ones, twelve in all.
function favoriteSites(){const seen=new Set(),out=[];for(const site of [...setupSites,...FAVORITE_SITES]){if(seen.has(site[1]))continue;seen.add(site[1]);out.push(site);if(out.length===12)break;}return out;}
function stepFavorites(){return {id:'favorites',title:'Pick your favorites',sub:'They stay one click away at the top of the sidebar.',draw(box){
 const grid=frEl('div',{className:'fr-favorites'}),sites=favoriteSites();
 for(const [name,url,color] of sites){const tile=frEl('button',{type:'button',className:'fr-site'},frEl('span',{className:'fr-site-icon'}),frEl('span',{className:'fr-site-name',textContent:name}),frEl('span',{className:'fr-site-check'},icon('check')));tile.dataset.url=url;tile.firstChild.style.setProperty('--c',color);tile.setAttribute('aria-pressed',String(favoritePicks.has(url)));
  tile.onclick=()=>{favoritePicks.has(url)?favoritePicks.delete(url):favoritePicks.add(url);tile.setAttribute('aria-pressed',String(favoritePicks.has(url)));syncFooter();};grid.append(tile);}
 box.append(grid);act('warm-icons',sites.map(([,url])=>url)).catch(()=>{});syncFavoriteIcons();},
 async leave(){const have=new Set((state?.bookmarks||[]).map(b=>b.url));for(const [title,url] of favoriteSites())if(favoritePicks.has(url)&&!have.has(url))await act('save-bookmark',{title,url,favorite:true});}};}
function syncFavoriteIcons(){for(const tile of setup.querySelectorAll('.fr-site')){const box=tile.firstChild,src=siteImage(tile.dataset.url).icon;if(src&&box.dataset.src!==src){box.dataset.src=src;box.replaceChildren(frEl('img',{src,alt:''}));box.classList.add('has-icon');}else if(!src&&!box.childNodes.length)box.textContent=tile.querySelector('.fr-site-name').textContent[0];}}

function stepDone(){return {id:'done',title:'You’re all set',sub:'Prism already blocks ads and trackers.',next:'Start Browsing',draw(box){
 const row=(name,title,text,...extra)=>frEl('div',{className:'fr-row'},frEl('span',{className:'fr-row-icon'},icon(name)),frEl('div',{},frEl('strong',{textContent:frT(title)}),frEl('span',{textContent:frT(text)})),...extra);
 const make=frEl('button',{type:'button',id:'setup-make-default',textContent:frT('Make Default')}),status=frEl('p',{id:'setup-default-status',className:'fr-row-status'});status.setAttribute('role','status');
 box.append(frEl('div',{className:'fr-rows'},
  row('globe','Open links from other apps in Prism','Make Prism your default browser. macOS asks you to confirm.',make,status)));
 const refresh=async()=>{const result=await act('default-browser-status');if(!status.isConnected)return;status.textContent=result.isDefault?frT('Prism is your default browser.'):result.available?'':frT('Move Prism to Applications to make it your default.');make.disabled=!result.available||result.isDefault;if(result.isDefault)make.replaceChildren(icon('check'),frT('Default'));};
 make.onclick=async()=>{make.disabled=true;const result=await act('make-default-browser');if(status.isConnected){status.textContent=result.message||result.error||frT('Check System Settings to finish.');make.disabled=!!result.isDefault;}};refresh();}};}

function buildSteps(){const hasFavorites=(state?.bookmarks||[]).some(b=>b.favorite);return [stepHello(),...(window.PrismSetup?[stepPurpose()]:[]),stepImport(),stepLook(),...(hasFavorites?[]:[stepFavorites()]),stepDone()];}
function updateSetupProgress(next){const p=next.passwords?.progress;const busy=!!next.passwords?.importBusy;for(const id of ['setup-back','setup-next','setup-skip','setup-password-import','setup-open-passwords']){const el=$(id);if(el)el.disabled=busy;}const label=$('setup-password-status'),bar=$('setup-password-progress');if(!label)return;label.textContent=busy||(p?.stage&&p.stage!=='idle')?p?.message||'':'';if(bar){bar.hidden=!p||!['choosing','validating','saving','review'].includes(p.stage);if(['choosing','validating','saving'].includes(p?.stage))bar.removeAttribute('value');else bar.value=p?.stage==='review'?2:0;}}
function syncFooter(){const step=setupSteps[setupPage],last=setupPage===setupSteps.length-1;if(!step)return;$('setup-back').hidden=setupPage===0;$('setup-skip').hidden=setupPage===0||last;$('setup-tour').hidden=!last;
 // On the favorites step Continue says what it will do; while a setup is being made it waits.
 $('setup-next').textContent=step.id==='favorites'&&favoritePicks.size?frT(favoritePicks.size===1?'Add 1 Favorite':'Add {n} Favorites').replace('{n}',favoritePicks.size):frT(step.next||'Continue');
 if(!state?.passwords?.importBusy)$('setup-next').disabled=step.id==='purpose'&&purposeId==='custom'&&(planBusy||!ownWords());}
function drawSetup(){const step=setupSteps[setupPage],content=$('setup-content');clearInterval(cycleTimer);content.replaceChildren();setup.dataset.step=step.id;setupGlass?.destroy();setupGlass=null;
 let mark=null;if(step.title){const title=frEl('h1',{id:'setup-title',tabIndex:-1,textContent:frT(step.title)});content.append(title,frEl('p',{className:'fr-sub',textContent:frT(step.sub)}));}
 const body=frEl('div',{className:'fr-body'});content.append(body);mark=step.draw(body)||null;
 setup.querySelector('.setup-steps').replaceChildren(...setupSteps.map((_,i)=>{const dot=document.createElement('i');if(i===setupPage)dot.className='current';else if(i<setupPage)dot.className='done';return dot;}));
 $('setup-step').textContent=`${setupPage+1} / ${setupSteps.length}`;syncFooter();updateSetupProgress(state);window.prismGlassLogo?.apply();
 // The logo is live glass. While the stage is still bringing it, it stays out of sight; with no stage it turns in by itself.
 if(mark&&setupIntro!=='wait')setupGlass=window.PrismLive?.attach(mark,{frame:'large',light:true,drag:true,intro:setupIntro==='play'})||null;if(setupIntro!=='wait')$('setup-title').focus({focusVisible:false});}

// ---- The arrival
// play: the wordmark's letters come together out of their colours, the line follows, then the button. Once.
function playIntro(){if(setupIntro==='play'||setupIntro==='done')return;const waited=setupIntro==='wait';setupIntro='play';setup.dataset.intro='play';clearTimeout(introTimer);
 if(waited&&setupSteps[setupPage]?.id==='hello'){const mark=setup.querySelector('.fr-logo img');if(mark&&!setupGlass)setupGlass=window.PrismLive?.attach(mark,{frame:'large',light:true,drag:true})||null;$('setup-title')?.focus({focusVisible:false});}
 introTimer=setTimeout(()=>{setupIntro='done';setup.dataset.intro='done';},2600);}
// The stage lands the logo exactly on this page's logo, so it needs to know where that is, once fonts and layout are in.
async function reportLogo(){try{await document.fonts?.ready;}catch{}await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));if(setupIntro!=='wait')return;
 const img=setup.querySelector('.fr-logo img');if(!img){playIntro();return;}const r=img.getBoundingClientRect();act('welcome-ready',{x:r.left,y:r.top,size:r.width}).then(()=>playIntro()).catch(()=>playIntro());}
window.prism.onFeedback?.(({kind})=>{if(kind==='welcome-landed')playIntro();});
// While the stage plays, a key or a click on the window hurries it along.
for(const type of ['keydown','pointerdown'])setup.addEventListener(type,()=>{if(setupIntro==='wait')act('welcome-skip');},true);

function showSetup(){if(toolMode)return act('show-welcome');if(panel)closePanel();if(suggestionsOpen)dismissSuggestions();setupShown=true;setupPage=0;arcMoved=false;favoritePicks.clear();setupSites=[];setupSitesFor='';purposeId='';purposeTouched=false;customText='';customPlan=null;customFor='';cycleIndex=0;setupSteps=buildSteps();onboardingOpen=true;setup.hidden=false;for(const el of [document.querySelector('main'),$('sidebar'),$('sidebar-resize')])el.inert=true;overlay();
 // A first launch fills its small window and waits for the stage's logo; opened again from Settings it is a card over Prism.
 const welcome=state?.welcome,first=!state?.settings?.onboardingComplete;document.documentElement.dataset.welcome=welcome?.compact?'window':'card';clearTimeout(introTimer);
 const mode=reducedMotion()?'':first&&welcome?.stage==='pending'?'wait':'play';setupIntro=mode;setup.dataset.intro=mode;
 drawSetup();
 if(mode==='wait'){reportLogo();introTimer=setTimeout(playIntro,9000);}
 else if(mode==='play'){introTimer=setTimeout(()=>{setupIntro='done';setup.dataset.intro='done';},2600);if(!welcome?.compact)setup.querySelector('.setup-shell').animate([{opacity:0,transform:'scale(.97)'},{opacity:1,transform:'none'}],{duration:420,easing:FR_SPRING});}}
async function finishSetup(tour=false,skipping=false){if(state?.passwords?.importBusy)return;const step=setupSteps[setupPage];if(step?.leave)await step.leave(skipping);const grows=document.documentElement.dataset.welcome==='window';const result=await act('finish-onboarding');if(result?.error)return;setupGlass?.destroy();setupGlass=null;clearInterval(cycleTimer);clearTimeout(introTimer);onboardingOpen=false;for(const el of [document.querySelector('main'),$('sidebar'),$('sidebar-resize')])el.inert=false;
 // The small window grows into the browser (welcome-flow.cjs) while the card lets go.
 if(grows&&!reducedMotion()){try{await setup.animate([{opacity:1},{opacity:0}],{duration:360,easing:'ease-out'}).finished;}catch{}}setup.hidden=true;delete document.documentElement.dataset.welcome;overlay();
 if(arcMoved)act('moving-from-arc');
 if(tour&&window.prismTour){window.prismTour.start();return;}
 // The first look is the start page itself: focusing the address here would cover it with suggestions.
 if(!grows)$('address').focus();}
// Steps slide sideways: forward brings the next one in from the right, back from the left. Between the first two pages
// the logo, the wordmark and the line that was showing travel to their new places instead. Reduce Motion crossfades.
let setupMoving=false;
const sharedBoxes=()=>new Map([...setup.querySelectorAll('[data-fr-shared]')].map(el=>[el.dataset.frShared,el.getBoundingClientRect()]));
let morphTimer=0;
function morphSetup(from){const content=$('setup-content');let i=0;
 setup.dataset.morph='';clearTimeout(morphTimer);morphTimer=setTimeout(()=>delete setup.dataset.morph,620);
 const picked=content.querySelector('.fr-use[aria-checked=true]');if(picked)picked.animate([{backgroundColor:'transparent'},{}],{duration:300,delay:260,fill:'backwards'});
 for(const el of content.querySelectorAll('[data-fr-shared]')){const a=from.get(el.dataset.frShared),b=el.getBoundingClientRect();if(!a||!a.height||!b.height)continue;const s=a.height/b.height;
  el.animate([{transformOrigin:'0 0',transform:`translate(${a.left-b.left}px,${a.top-b.top}px) scale(${s})`},{transformOrigin:'0 0',transform:'none'}],{duration:560,easing:FR_SPRING});}
 for(const el of content.querySelectorAll('[data-fr-in]'))el.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:420,delay:90+(i++)*36,easing:FR_SPRING,fill:'backwards'});}
async function swipeSetup(delta){const next=setupPage+delta;if(setupMoving||next<0||next>=setupSteps.length)return;if(setupIntro==='wait')return;
 const leaving=setupSteps[setupPage];if(delta>0&&leaving.leave){setupMoving=true;$('setup-next').disabled=true;try{await leaving.leave(false);}finally{setupMoving=false;$('setup-next').disabled=false;}}
 const dir=Math.sign(delta),content=$('setup-content'),morph=leaving.morph&&setupSteps[next].morph&&!reducedMotion(),from=morph?sharedBoxes():null;for(const a of content.getAnimations({subtree:true}))a.cancel();
 if(setupIntro==='play'){clearTimeout(introTimer);setupIntro='done';setup.dataset.intro='done';}setupPage=next;drawSetup();
 if(morph){morphSetup(from);return;}
 content.animate(reducedMotion()?[{opacity:0},{opacity:1}]:[{opacity:0,transform:`translateX(${dir*36}px)`,filter:'blur(3px)'},{opacity:1,transform:'none',filter:'none'}],{duration:reducedMotion()?160:380,easing:'cubic-bezier(.2,.9,.3,1)'});}
$('setup-next').onclick=()=>{if(setupPage===setupSteps.length-1)finishSetup(false);else swipeSetup(1);};$('setup-back').onclick=()=>swipeSetup(-1);$('setup-skip').onclick=()=>finishSetup(false,true);$('setup-tour').onclick=()=>finishSetup(true);
// Two-finger trackpad swipes move between steps; Return continues and ← → move when no field has focus.
{let total=0,locked=false,idle=0;setup.addEventListener('wheel',event=>{if(Math.abs(event.deltaX)<Math.abs(event.deltaY)*1.2)return;event.preventDefault();clearTimeout(idle);idle=setTimeout(()=>{total=0;locked=false;},180);if(locked)return;total+=event.deltaX;if(Math.abs(total)>60){locked=true;if(total<0){if(!$('setup-next').disabled&&setupPage<setupSteps.length-1)swipeSetup(1);}else swipeSetup(-1);}},{passive:false});}
setup.addEventListener('keydown',event=>{const field=event.target.closest?.('select,input,textarea');
 if(!field&&event.key==='Enter'&&!event.target.closest?.('button:not(.fr-use)')){event.preventDefault();$('setup-next').click();return;}
 if(!field&&(event.key==='ArrowRight'||event.key==='ArrowLeft')&&!event.target.closest?.('.fr-modes,.fr-colors')){event.preventDefault();if(event.key==='ArrowRight'){if(setupPage<setupSteps.length-1&&!$('setup-next').disabled)swipeSetup(1);}else swipeSetup(-1);return;}
 if(event.key==='Tab'){const elements=[...setup.querySelectorAll('button,select,input,a[href]')].filter(el=>!el.hidden&&!el.disabled&&el.tabIndex>=0&&el.getClientRects().length);const first=elements[0],last=elements.at(-1);if(event.shiftKey&&(document.activeElement===first||document.activeElement===$('setup-title'))){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}});
$('reopen-setup').onclick=showSetup;if($('show-tour'))$('show-tour').onclick=()=>act('tour');
window.prism.onState(next=>{$('setup-language').value=next.settings.language;if(!setupShown&&!next.settings.onboardingComplete)showSetup();if(onboardingOpen){updateSetupProgress(next);syncLook();syncFavoriteIcons();syncPlanIcons();
 // A new language redraws the step, so the words follow at once.
 if(setupLanguage!==next.settings.language){setupLanguage=next.settings.language;planCache.clear();setTimeout(()=>{if(onboardingOpen&&setupIntro!=='wait')drawSetup();});}}else setupLanguage=next.settings.language;});
act('state');
window.addEventListener('focus',async()=>{const label=$('setup-default-status');if(!onboardingOpen||!label)return;const result=await act('default-browser-status');if(!label.isConnected)return;if(result.isDefault){label.textContent=frT('Prism is your default browser.');$('setup-make-default').disabled=true;}});
