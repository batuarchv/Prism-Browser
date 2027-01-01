// First run (0.1 Beta). Setup is a small card in the middle (its own small window on a first launch, welcome-flow.cjs),
// never a full screen. It opens on the "prism." wordmark in Prism Sans with the glass logo above it (on the Mac the stage
// lands that logo here, welcome-stage.cjs) and a line that keeps changing: for designers, for students, for teachers.
// Continue carries that line to its own row on the next page, "What will you use Prism for?": five ready-made setups and
// a row for the person's own words, which Apple Intelligence turns into a setup on this Mac (setup-presets.js,
// setup-plan.cjs). Then the usual pages, one idea each: Bring your things (Arc first) → Make it yours → Pick your
// favorites (only when there are none yet) → A few basics → You're all set. Everything is optional.
// From the second page on, a small Prism stands on the right (the live plan) and becomes the one being set up: its
// spaces, favorites and colour follow every choice, and its page plays what the setup points out (setup-scenes.js).
// The element ids (#onboarding, #setup-next/back/skip, #setup-step, #setup-title, #setup-language) are kept, so
// Settings → Imports, Help and the tests reach the same controls as before.
const setup=document.createElement('section');setup.id='onboarding';setup.className='first-run';setup.hidden=true;setup.setAttribute('role','dialog');setup.setAttribute('aria-modal','true');setup.setAttribute('aria-labelledby','setup-title');
setup.innerHTML=`<div class="setup-shell"><header class="fr-top"><span id="setup-step" hidden></span><select id="setup-language" aria-label="Language" translate="no"><option value="en">English</option><option value="tr">Türkçe</option><option value="es">Español</option><option value="pt">Português</option><option value="fr">Français</option><option value="uk">Українська</option></select></header><div class="fr-stage"><div class="fr-left"><div class="fr-brand" aria-hidden="true"></div><div id="setup-content"></div></div><aside class="fr-plan"></aside></div><footer class="setup-footer"><button id="setup-back" type="button">Back</button><div class="setup-steps fr-dots" aria-hidden="true"></div><span class="fr-footer-end"><button id="setup-skip" type="button" class="fr-quiet">Set Up Later</button><button id="setup-tour" type="button" class="fr-quiet" hidden>Show Me Around</button><button id="setup-next" type="button" class="primary">Get Started</button></span></footer></div>`;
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
// Everyday sites offered as favorites, each with its own drawn icon (setup-icons.js). A chosen setup puts its own sites first (setup-presets.js SITES holds all of these).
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
 const put=(i,first)=>{const next=letters(phrases[i],'fr-roll-word');for(const old of roll.children){old.classList.remove('on');old.classList.add('out');setTimeout(()=>old.remove(),600);}roll.append(next);next.classList.add('on','still');roll.style.width=next.getBoundingClientRect().width+'px';next.classList.remove('on');void next.offsetWidth;next.classList.remove('still');
  if(first||reducedMotion())next.classList.add('on');else requestAnimationFrame(()=>requestAnimationFrame(()=>next.classList.add('on')));};
 put(cycleIndex,true);document.fonts?.ready?.then(()=>{const w=roll.querySelector('.fr-roll-word.on');if(w&&line.isConnected){w.classList.add('still');roll.style.width=w.getBoundingClientRect().width+'px';w.classList.remove('still');}});
 clearInterval(cycleTimer);cycleTimer=setInterval(()=>{if(!line.isConnected)return clearInterval(cycleTimer);if(setupIntro==='wait'||document.visibilityState!=='visible')return;cycleIndex=(cycleIndex+1)%phrases.length;put(cycleIndex,false);},2200);
 return line;}

function stepHello(){return {id:'hello',next:'Get Started',morph:true,draw(box){
 const logo=frEl('div',{className:'fr-logo'},frEl('img',{src:'../assets/prism-glass-256.png',alt:''}));logo.dataset.frShared='logo';logo.querySelector('img').dataset.glassLogo='large';
 const title=wordmark('h1','fr-word');title.id='setup-title';title.tabIndex=-1;title.setAttribute('aria-label','Prism');
 box.append(logo,title,forLine());return logo.querySelector('img');}};}

// ---- The Prism being made
// One small Prism window stays on the right from the second page to the last. Its colour, spaces and favorites follow the
// choices, and its page plays the scenes of the page that is open (setup-scenes.js).
const livePlan=setup.querySelector('.fr-plan');let livePlayer=null,liveEngine='google',liveSites='',liveKeys='';
livePlan.append(frEl('div',{className:'fr-plan-side'},frEl('div',{className:'fr-plan-lights'},frEl('i'),frEl('i'),frEl('i')),frEl('div',{className:'fr-plan-spaces'}),frEl('div',{className:'fr-plan-sites'})),frEl('div',{className:'fr-plan-page'},frEl('div',{className:'fr-scene',ariaHidden:'true'}),frEl('ul',{className:'fr-plan-tries'}),frEl('p',{className:'fr-plan-hint'})));
const liveEl=name=>livePlan.querySelector('.fr-'+name);
const siteKeys=new Map(window.PrismSetup?Object.entries(PrismSetup.SITES).map(([key,s])=>[s.url,key]):[]);
// Sites of someone's own field (setup-catalog.cjs in the main process knows some 1,800; a plan made from the person's
// words brings the few it chose): name, address, colour and, where there is one, a drawn icon.
const fieldSites=new Map(),fieldIcons=new Map();
function learnSites(extras){for(const [key,s] of Object.entries(extras&&typeof extras==='object'?extras:{})){if(!s||typeof s.url!=='string'||!/^https:\/\//.test(s.url)||typeof s.title!=='string')continue;
  fieldSites.set(key,{title:s.title,url:s.url,color:/^#[0-9a-f]{6}$/i.test(s.color||'')?s.color:'#7a8190'});siteKeys.set(s.url,key);if(typeof s.icon==='string'&&s.icon.startsWith('data:image/svg+xml,'))fieldIcons.set(key,s.icon);}}
const drawnIcon=key=>window.PrismSetupIcons?.src(key)||fieldIcons.get(key)||'';
// Until a site's own icon has come, its drawn one stands in for the letter in the sidebar and on the start page too.
window.prismDrawnIcon=url=>drawnIcon(siteKeys.get(url));
// Prism keeps one icon per address (www.google.com), so sites that share one, like Google and Maps, always wear their drawn icons.
const sharedSites=new Set(window.PrismSetup?PrismSetup.sharedSites():[]);
window.prismOwnIcon=url=>sharedSites.has(url)?window.prismDrawnIcon(url):'';
function siteArt(url,title,color,className){const src=drawnIcon(siteKeys.get(url))||siteImage(url).icon,box=frEl('span',{className});if(src)box.append(frEl('img',{src,alt:'',draggable:false}));else{box.textContent=title[0];box.style.background=color;box.dataset.waits=url;}return box;}
// A site that had only its letter gets its own icon the moment it arrives.
function freshSiteArt(){for(const box of setup.querySelectorAll('[data-waits]')){const src=siteImage(box.dataset.waits).icon;if(!src)continue;delete box.dataset.waits;box.textContent='';box.style.background='';box.append(frEl('img',{src,alt:'',draggable:false}));}}
// A site with no icon yet, as a picture for the scenes: its letter on its colour.
function siteTile(s){const letter=String(s.title||'').slice(0,1).toUpperCase().replace(/[<>&'"]/g,'');return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' fill='${s.color}'/><text x='32' y='43' text-anchor='middle' font-family='-apple-system,system-ui,sans-serif' font-size='30' font-weight='600' fill='#fff'>${letter}</text></svg>`);}
// The title's words, so they can arrive one after another.
function kinetic(text){const h=frEl('h1',{id:'setup-title',tabIndex:-1});text.split(' ').forEach((w,i)=>{if(i)h.append(' ');const s=frEl('span',{className:'fr-w',textContent:w});s.dataset.frIn='';h.append(s);});return h;}
function drawBrand(on){const brand=setup.querySelector('.fr-brand');brand.hidden=!on;livePlan.hidden=!on;if(!on||brand.firstChild)return;
 const logo=frEl('span',{className:'fr-brand-logo'},frEl('img',{src:'../assets/prism-glass-64.png',alt:''}));logo.dataset.frShared='logo';logo.firstChild.dataset.glassLogo='';brand.append(logo,wordmark('div','fr-brand-word'));}
// The light of the spaces box, on whatever is chosen in a list: a glass lens glides to it and its colour runs in from the right.
function lightLens(host,target,color){if(!host||!target)return;let lens=host.querySelector(':scope>.fr-lens');const slot=(cls,inner)=>frEl('i',{className:cls},...(inner?[frEl('span',{className:'frame-ring'})]:[]));
 if(!lens){lens=frEl('span',{className:'fr-lens space-frame',ariaHidden:'true'},slot('frame-base'),slot('frame-halo',true),slot('frame-fill'),slot('frame-ring'));host.prepend(lens);new ResizeObserver(()=>{if(lens.target?.isConnected)place(false);}).observe(host);}
 const fresh=lens.target!==target||lens.color!==color,first=!lens.target;lens.target=target;lens.color=color;
 function place(move){const t=lens.target,next={left:t.offsetLeft+'px',top:t.offsetTop+'px',width:t.offsetWidth+'px',height:t.offsetHeight+'px'},was=lens.box;Object.assign(lens.style,next);lens.box=next;if(move&&was&&!reducedMotion())lens.animate([was,next],{duration:480,easing:FR_SPRING});}
 place(!first);if(!fresh)return;
 for(const s of [lens.querySelector('.frame-halo .frame-ring'),lens.querySelector('.frame-fill'),lens.querySelector(':scope>.frame-ring')]){const old=[...s.children],b=frEl('b');b.style.setProperty('--c',color);s.append(b);
  if(reducedMotion()){old.forEach(o=>o.remove());continue;}
  b.animate([{transform:'translateX(103%)',opacity:0},{transform:'translateX(86%)',opacity:1,offset:.16},{transform:'none',opacity:1}],{duration:820,easing:'cubic-bezier(.3,.55,.15,1)'});for(const o of old)o.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX(-45%)'}],{duration:380,easing:'ease-in-out',fill:'forwards'}).onfinish=()=>o.remove();}}
async function currentPlan(){return (purposeId==='custom'?customPlan:null)||await readyPlan(purposeId&&purposeId!=='custom'?purposeId:'everyday');}
const planSites=plan=>(plan?.sites||[]).map(k=>PrismSetup.SITES[k]||fieldSites.get(k)).filter(Boolean).slice(0,8);
const pickedSites=()=>favoriteSites().filter(([,url])=>favoritePicks.has(url)).map(([title,url,color])=>({title,url,color})).slice(0,8);
// Eight places; only the ones that change turn over. A favorite just picked flies in from its tile.
function drawSites(sites,flying){const box=liveEl('plan-sites'),key=sites.map(s=>s.url).join(' ');if(key===liveSites)return;liveSites=key;while(box.children.length<8)box.append(frEl('span',{className:'fr-plan-slot'}));
 [...box.children].forEach((slot,i)=>{const s=sites[i],url=s?.url||'';if((slot.dataset.url||'')===url)return;slot.dataset.url=url;const art=s?siteArt(s.url,s.title,s.color,'fr-plan-site'):null,old=slot.firstChild;slot.replaceChildren(...(art?[art]:[]));if(!art||reducedMotion())return;
  if(flying?.url===url&&flying.from){const a=flying.from.getBoundingClientRect(),b=slot.getBoundingClientRect(),fly=flying.from.cloneNode(true);fly.className='fr-fly';Object.assign(fly.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'});setup.append(fly);
   fly.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px) scale(${a.width/b.width})`},{transform:`translate(${(a.left-b.left)*.45}px,${(a.top-b.top)*.45-34}px) scale(1.25)`,offset:.5},{transform:'none'}],{duration:560,easing:'cubic-bezier(.4,.1,.2,1)'}).onfinish=()=>fly.remove();art.animate([{opacity:0},{opacity:0,offset:.98},{opacity:1}],{duration:560});}
  else art.animate([{opacity:0,transform:`scale(${old?.8:.5})`},{opacity:1,transform:'none'}],{duration:420,delay:i*34,easing:FR_SPRING,fill:'backwards'});});}
function drawSpaces(plan,live){const box=liveEl('plan-spaces'),rows=plan.spaces.map(s=>{const row=frEl('span',{className:'fr-plan-space'},frEl('span',{className:'fr-plan-space-icon'},spaceIcon(s.icon)),frEl('span',{textContent:s.name}));row.style.setProperty('--c',(s.color||!live)&&planColor(s.color,plan.accent)||'var(--accent)');return row;});
 const lens=box.querySelector('.fr-lens'),same=[...box.querySelectorAll('.fr-plan-space')].map(r=>r.textContent).join()===rows.map(r=>r.textContent).join();box.replaceChildren(...(lens?[lens]:[]),...rows);
 if(!same&&!reducedMotion())rows.forEach((r,i)=>r.animate([{opacity:0,transform:'translateX(-10px)',filter:'blur(3px)'},{opacity:1,transform:'none',filter:'none'}],{duration:420,delay:i*60,easing:FR_SPRING,fill:'backwards'}));litSpace(0);}
function litSpace(i){const rows=[...livePlan.querySelectorAll('.fr-plan-space')],row=rows[i%rows.length];if(!row)return;rows.forEach(r=>r.classList.toggle('on',r===row));lightLens(liveEl('plan-spaces'),row,row.style.getPropertyValue('--c'));}
// A feature's keys, one cap each on the last page.
function keysOf(line){const f=window.PrismSetup?.featureOf(line),mac=!['win','linux'].includes(document.documentElement.dataset.platform),key=f?(f.command?prismShortcutKeys.label(state.settings.shortcuts,f.command,mac):f.accel?prismShortcutKeys.display(f.accel,mac):''):'';if(!key||key===f.command)return [];return mac?[...key.matchAll(/[⌘⌥⌃⇧]|[^⌘⌥⌃⇧]+/g)].map(m=>m[0]):key.split('+');}
function liveMark(i){for(const list of [liveEl('plan-tries'),setup.querySelector('.fr-tries')]){const rows=[...list?.querySelectorAll('li,.fr-try')||[]];rows.forEach((r,j)=>r.classList.toggle('on',j===i));if(list&&rows[i])lightLens(list,rows[i],'var(--plan)');}}
const SPEECH={en:['Hello','world','Welcome'],tr:['Merhaba','dünya','Hoş geldin'],es:['Hola','mundo','Bienvenida'],pt:['Olá','mundo','Boas-vindas'],fr:['Bonjour','le monde','Bienvenue'],uk:['Привіт','світ','Вітаємо']};
function playLive(keys,plan,lines=[]){const id=keys.join()+'|'+(plan?.label||plan?.purpose||'')+'|'+state.settings.language+'|'+setup.dataset.step;if(id===liveKeys&&livePlayer)return;liveKeys=id;livePlayer?.stop();const urls=planSites(plan),to=SPEECH[state.settings.language]||SPEECH.en,from=to===SPEECH.fr?SPEECH.en:SPEECH.fr;
 const ctx={icon,site:i=>{const s=urls[i%Math.max(1,urls.length)];return s?drawnIcon(siteKeys.get(s.url))||siteImage(s.url).icon||siteTile(s):'';},word:urls[0]?.title,words:from.map((w,i)=>[w,to[i]]),engine:()=>PrismSetupIcons.src(liveEngine)||PrismSetupIcons.src('google')};
 livePlayer=PrismScenes.play(liveEl('scene'),keys,ctx,{reduced:reducedMotion(),onScene:i=>{liveMark(i);if(lines.length)litSpace(i);}});}
function drawPlan(plan,mode){const tries=liveEl('plan-tries'),hint=liveEl('plan-hint');livePlan.dataset.mode=mode||'plan';
 if(!plan){const ai=state?.ai?.local?.available===true;livePlayer?.stop();livePlayer=null;liveKeys='';tries.replaceChildren();drawSites([]);liveEl('plan-spaces').replaceChildren(...[0,1,2].map(()=>frEl('i',{className:'fr-plan-ghost'})));setup.style.removeProperty('--plan');
  hint.textContent=mode==='busy'?frT(ai?'Apple Intelligence is setting Prism up…':'Setting Prism up…'):frT(ai?'Say what you do. Apple Intelligence sets Prism up for it, on this Mac.':'Say what you do, and Prism sets itself up for it.');return;}
 const accent=planColor('',plan.accent);if(accent)setup.style.setProperty('--plan',accent);if(purposeId==='custom')lightLens(setup.querySelector('.fr-uses'),setup.querySelector('.fr-use-own'),accent||'var(--accent)');
 hint.textContent=plan.source==='ai'?frT('Set up by Apple Intelligence, on this Mac.'):'';drawSites(planSites(plan));drawSpaces(plan,false);
 const lines=plan.highlights.slice(0,3);tries.replaceChildren(...lines.map((line,i)=>{const li=frEl('li',{},frEl('span',{textContent:frT(line)}));li.onclick=()=>livePlayer?.show(i);return li;}));playLive(lines.map(l=>PrismSetup.featureOf(l)?.key).filter(Boolean),plan,lines);}
// The same Prism on the later pages, now in the colour that is really set.
async function showLive(step){if(step.id==='hello'){livePlayer?.stop();livePlayer=null;liveKeys='';return;}const plan=await currentPlan();if(!plan||setupSteps[setupPage]?.id!==step.id||!window.PrismScenes)return;
 livePlan.dataset.mode='page';setup.style.removeProperty('--plan');liveEl('plan-tries').replaceChildren();liveEl('plan-hint').textContent='';drawSpaces(plan,true);drawSites(step.id==='favorites'||favoritePicks.size?pickedSites():planSites(plan));
 const lines=step.scenes?[]:plan.highlights.slice(0,3);playLive(step.scenes||lines.map(l=>PrismSetup.featureOf(l)?.key).filter(Boolean),plan,lines);}

// ---- What will you use Prism for?
// purposeId: a ready-made setup's id or 'custom'. purposeTouched: the person chose here (a later visit from Settings
// applies only an explicit choice). customPlan: the plan made for customFor, the words it was made from.
let purposeId='',purposeTouched=false,customText='',customPlan=null,customFor='',planTicket=0,planBusy=false,planTimer=0,exampleTimer=0;
const planCache=new Map();
const ownWords=()=>customText.replace(/\s+/g,' ').trim();
async function readyPlan(id){if(!planCache.has(id+':'+state.settings.language))planCache.set(id+':'+state.settings.language,await act('setup-plan',{purpose:id}).catch(()=>null));return planCache.get(id+':'+state.settings.language);}
function planColor(value,accentName){const dark=document.documentElement.dataset.theme==='dark',of=name=>{const p=prismPresets.find(x=>x.name===name);return p?(dark?p.dark[6]:p.light[6]):'';};
 if(/^#[0-9a-f]{6}$/i.test(value||''))return value;const m=/^preset:(.+)$/.exec(value||'');return (m?of(m[1]):of(accentName))||'';}
// The setup for the person's own words. What Prism reads off them by itself comes back at once: when they name a
// field it knows, that field's setup shows right away. Apple Intelligence takes several seconds, so it is asked only
// once the typing has stopped (now: they pressed Return or Continue), and nobody waits for it when there is a setup
// already: its answer is swapped in only if the person is still looking at this one.
async function askPlan(text,now=false){const ticket=++planTicket,here=()=>setup.dataset.step==='purpose'&&purposeId==='custom',fresh=()=>ticket===planTicket;planBusy=true;syncFooter();
 const take=plan=>{planBusy=false;customPlan=plan&&!plan.error?plan:null;customFor=text;learnSites(customPlan?.extras);if(here())drawPlan(customPlan);syncFooter();};
 const full=async()=>{if(!now)await new Promise(done=>setTimeout(done,550));if(!fresh())return undefined;try{return await act('setup-plan',{text});}catch{return null;}};
 let quick=null;try{quick=await act('setup-plan',{text,quick:true});}catch{}
 if(!fresh())return;
 if(quick&&!quick.error&&quick.known){take(quick);if(quick.more)full().then(plan=>{if(fresh()&&here()&&customFor===text&&plan&&!plan.error&&plan.source==='ai')take(plan);});return;}
 if(here())drawPlan(null,'busy');const plan=await full();if(fresh())take(plan);}
function stepPurpose(){return {id:'purpose',morph:true,draw(box){const S=window.PrismSetup,phrases=purposePhrases();
 if(!purposeId)purposeId=S.ORDER.includes(state.settings.setupPurpose)?state.settings.setupPurpose:state.settings.setupPurpose==='custom'&&state.settings.setupLabel?'custom':phrases[cycleIndex]?.id||S.ORDER[0];
 if(purposeId==='custom'&&!customText)customText=state.settings.setupLabel||'';
 const ask=kinetic(frT('What will you use Prism for?'));ask.classList.add('fr-ask');
 const list=frEl('div',{className:'fr-uses'});list.setAttribute('role','radiogroup');list.setAttribute('aria-labelledby','setup-title');
 const rows=()=>[...list.querySelectorAll('.fr-use')];
 const choose=async(id,touched=true)=>{purposeId=id;if(touched)purposeTouched=true;for(const b of rows()){const on=b.dataset.use===id;b.setAttribute('aria-checked',String(on));b.tabIndex=on&&b.dataset.use!=='custom'?0:-1;}const own=list.querySelector('#setup-own');if(own)own.tabIndex=id==='custom'?0:-1;
  const lit=S.PURPOSES[id]?.accent||customPlan?.accent;lightLens(list,rows().find(b=>b.dataset.use===id),planColor('',lit)||'var(--accent)');
  if(id==='custom'){const text=ownWords();drawPlan(customPlan&&customFor===text?customPlan:null,planBusy?'busy':'hint');}else{const plan=await readyPlan(id);if(purposeId===id&&list.isConnected)drawPlan(plan);}syncFooter();};
 for(const p of phrases){const text=frEl('span',{className:'fr-use-text'},frEl('span',{className:'fr-for-rest',textContent:p.before}),frEl('span',{textContent:p.word}),frEl('span',{className:'fr-for-rest',textContent:p.after}));
  const row=frEl('button',{type:'button',className:'fr-use'},text);row.dataset.use=p.id;row.setAttribute('role','radio');if(p.id===purposeId)text.dataset.frShared='phrase';else row.dataset.frIn='';row.onclick=()=>choose(p.id);list.append(row);}
 // The last row is the person's own words: "for" and a field.
 const own=S.split(frT(S.CUSTOM_PHRASE)),field=frEl('input',{type:'text',id:'setup-own',className:'fr-own',maxLength:40,value:customText,placeholder:frT('something else'),autocomplete:'off',spellcheck:false});field.setAttribute('aria-label',frT('Something else'));
 const ownRow=frEl('label',{className:'fr-use fr-use-own'},frEl('span',{className:'fr-use-text'},frEl('span',{className:'fr-for-rest',textContent:own.before}),field,frEl('span',{className:'fr-for-rest',textContent:own.after})));ownRow.dataset.use='custom';ownRow.setAttribute('role','radio');if(purposeId==='custom')ownRow.querySelector('.fr-use-text').dataset.frShared='phrase';else ownRow.dataset.frIn='';
 field.onfocus=()=>{if(purposeId!=='custom')choose('custom');};
 // While the field is empty it says what could go there: "something else", then a few of the roles Prism knows, each
 // fading out for the next while the line under it glides to the new length. Typing stops it; with Reduce Motion the
 // first one stays. The width is set only for the glide, so a typed word sizes the field by itself again.
 const examples=[frT('something else'),...S.EXAMPLES.map(p=>S.split(frT(p)).word)],meter=frEl('span',{className:'fr-own-meter',ariaHidden:'true'});let example=0;ownRow.firstChild.append(meter);
 clearInterval(exampleTimer);exampleTimer=setInterval(()=>{if(!field.isConnected){clearInterval(exampleTimer);return;}if(field.value||document.hidden||reducedMotion())return;
  field.style.width=field.getBoundingClientRect().width+'px';field.classList.add('fr-own-out');
  setTimeout(()=>{if(!field.isConnected)return;example=(example+1)%examples.length;field.placeholder=examples[example];meter.textContent=examples[example];if(field.value)field.style.width='';else field.style.width=Math.ceil(meter.getBoundingClientRect().width)+2+'px';field.classList.remove('fr-own-out');},420);},2800);
 field.oninput=()=>{field.style.width='';customText=field.value;purposeTouched=true;if(purposeId!=='custom')choose('custom');clearTimeout(planTimer);const text=ownWords();if(text!==customFor){planTicket++;planBusy=false;drawPlan(null,'hint');}syncFooter();if(text.length>=2)planTimer=setTimeout(()=>{if(field.isConnected&&ownWords()===text&&text!==customFor)askPlan(text);},350);};
 field.onkeydown=event=>{if(event.key!=='Enter')return;event.preventDefault();event.stopPropagation();clearTimeout(planTimer);const text=ownWords();if(!text)return;if(customPlan&&customFor===text&&!planBusy)$('setup-next').click();else if(!planBusy)askPlan(text,true);};
 list.append(ownRow);
 list.onkeydown=event=>{if(!['ArrowDown','ArrowUp'].includes(event.key))return;event.preventDefault();const all=rows(),i=all.findIndex(r=>r.dataset.use===purposeId),next=all[(i+(event.key==='ArrowDown'?1:-1)+all.length)%all.length];if(next.dataset.use==='custom')field.focus();else{next.focus();choose(next.dataset.use);}};
 box.append(ask,list);choose(purposeId,false);},
 // Leaving forward makes the setup real: spaces, accent and a few settings. "Set Up Later" keeps only an explicit choice.
 async leave(skipping){if((skipping||state.settings.onboardingComplete)&&!purposeTouched)return;let plan=null;
  if(purposeId==='custom'){const text=ownWords();if(!text)return;clearTimeout(planTimer);if(!customPlan||customFor!==text||planBusy)await askPlan(text,true);plan=customPlan;if(plan)plan={...plan,label:text};}else plan=await readyPlan(purposeId);
  if(!plan)return;const result=await act('setup-apply',{plan}).catch(()=>null);if(!result||result.error)return;
  const key=plan.purpose+':'+plan.label;if(setupSitesFor!==key){setupSitesFor=key;setupSites=(result.favorites||[]).map(f=>[f.title,f.url,f.color||'#7a8190']);favoritePicks.clear();for(const [,url] of setupSites.slice(0,8))favoritePicks.add(url);}}};}

function stepImport(){return {id:'import',scenes:['import'],title:'Bring your things',sub:'Nothing changes in the other browser.',draw(box){
 const arc=frEl('div',{className:'fr-arc',hidden:true});
 const list=frEl('div',{className:'import-sources fr-imports'});list.dataset.importSources='';
 const status=frEl('p',{id:'setup-password-status',className:'fr-status'});status.setAttribute('role','status');
 const progress=frEl('progress',{id:'setup-password-progress',max:4,value:0,hidden:true});progress.setAttribute('aria-label',frT('Password import progress'));
 const apple=frEl('button',{type:'button',className:'fr-link',textContent:frT('Apple Passwords…')}),file=frEl('button',{type:'button',className:'fr-link',textContent:frT('Password file…')});
 apple.id='setup-open-passwords';file.id='setup-password-import';apple.onclick=()=>act('import-apple-passwords');file.onclick=()=>act('import-passwords');
 for(const el of [arc,list])el.dataset.frIn='';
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

function stepLook(){return {id:'look',scenes:['start'],title:'Make it yours',sub:'You can change this later in Settings.',draw(box){
 const modes=frEl('div',{className:'fr-modes'});modes.setAttribute('role','radiogroup');modes.setAttribute('aria-label',frT('Appearance'));
 for(const [value,label] of [['system','Auto'],['light','Light'],['dark','Dark']]){const b=frEl('button',{type:'button',className:'fr-mode'},frEl('span',{className:'fr-mini '+value},frEl('i'),frEl('b')),frEl('span',{textContent:frT(label)}));b.dataset.mode=value;b.setAttribute('role','radio');b.onclick=()=>act('set-setting',{key:'theme',value});modes.append(b);}
 const colors=frEl('div',{className:'fr-colors',id:'setup-themes'});colors.setAttribute('role','radiogroup');colors.setAttribute('aria-label',frT('Color'));
 for(const preset of prismPresets.slice(0,6)){const b=frEl('button',{type:'button',className:'fr-color theme-preset'},frEl('span',{className:'fr-swatch'}),frEl('span',{textContent:preset.name}));b.setAttribute('role','radio');b.dataset.accent=preset.light[6];b.firstChild.style.setProperty('--a',preset.light[6]);b.firstChild.style.setProperty('--b',preset.dark[6]);b.firstChild.style.setProperty('--s',preset.light[1]);
  b.onclick=()=>act('apply-design-preset',{...presetTheme(preset),radius:state.designTheme.radius,rowHeight:state.designTheme.rowHeight});colors.append(b);}
 box.append(frEl('h2',{className:'fr-label',textContent:frT('Appearance')}),modes,frEl('h2',{className:'fr-label',textContent:frT('Color')}),colors);
 // How clear the glass is, only where there is glass; the setup window is the same glass, so it answers at once.
 if(document.documentElement.hasAttribute('data-prizma')){const range=frEl('input',{type:'range',min:0,max:1,step:.05,value:state.settings.liquidGlass??.5,className:'fr-glass'});range.setAttribute('aria-label',frT('Liquid Glass'));range.oninput=()=>{document.documentElement.style.setProperty('--glass-tint',range.value);act('set-setting',{key:'liquidGlass',value:Number(range.value)});};
  box.append(frEl('h2',{className:'fr-label',textContent:frT('Liquid Glass')}),frEl('div',{className:'fr-glass-row'},frEl('span',{textContent:frT('Clear')}),range,frEl('span',{textContent:frT('Tinted')})));}
 for(const el of box.children)el.dataset.frIn='';syncLook();}};}
function syncLook(){if(!state)return;for(const b of setup.querySelectorAll('.fr-mode'))b.setAttribute('aria-checked',String(b.dataset.mode===state.settings.theme));{const modes=setup.querySelector('.fr-modes');if(modes)lightLens(modes,modes.querySelector('[aria-checked=true]'),'var(--accent)');}const accent=String(state.designTheme?.light?.accent||'').toLowerCase();for(const b of setup.querySelectorAll('.fr-color'))b.setAttribute('aria-checked',String(b.dataset.accent===accent));}

// The sites offered: the chosen setup's own first, then the everyday ones, twelve in all.
function favoriteSites(){const seen=new Set(),out=[];for(const site of [...setupSites,...FAVORITE_SITES]){if(seen.has(site[1]))continue;seen.add(site[1]);out.push(site);if(out.length===12)break;}return out;}
function stepFavorites(){return {id:'favorites',scenes:['start'],title:'Pick your favorites',sub:'They stay one click away at the top of the sidebar.',draw(box){
 const grid=frEl('div',{className:'fr-favorites'}),sites=favoriteSites();
 for(const [name,url,color] of sites){const tile=frEl('button',{type:'button',className:'fr-site'},siteArt(url,name,color,'fr-site-icon'),frEl('span',{className:'fr-site-name',textContent:name}),frEl('span',{className:'fr-site-check'},icon('check')));tile.dataset.url=url;tile.dataset.frIn='';tile.setAttribute('aria-pressed',String(favoritePicks.has(url)));
  tile.onclick=()=>{const added=!favoritePicks.has(url);added?favoritePicks.add(url):favoritePicks.delete(url);tile.setAttribute('aria-pressed',String(added));drawSites(pickedSites(),added?{url,from:tile.firstChild}:null);syncFooter();};grid.append(tile);}
 // The sidebar and the start page show the sites' own icons: fetched now, they are there when setup ends.
 box.append(grid);act('warm-icons',sites.map(([,url])=>url)).catch(()=>{});},
 async leave(){const have=new Set((state?.bookmarks||[]).map(b=>b.url));for(const [title,url] of favoriteSites())if(favoritePicks.has(url)&&!have.has(url))await act('save-bookmark',{title,url,favorite:true});}};}

// ---- A few basics: the search engine, the default browser, and what is already on.
const SEARCH_WITH=[['google','Google'],['duckduckgo','DuckDuckGo'],['brave','Brave'],['ecosia','Ecosia'],['bing','Bing']];
function stepBasics(){return {id:'basics',scenes:['search','shield'],title:'A few basics',draw(box){
 const list=frEl('div',{className:'fr-engines'});list.setAttribute('role','radiogroup');list.setAttribute('aria-label',frT('Search engine'));
 const pick=(id,save)=>{for(const b of list.querySelectorAll('.fr-engine')){const on=b.dataset.engine===id;b.setAttribute('aria-checked',String(on));if(on)lightLens(list,b,'var(--accent)');}if(save){act('set-setting',{key:'searchEngine',value:id});liveEngine=id;livePlayer?.show(0);}};
 liveEngine=state.settings.searchEngine||'google';
 for(const [id,name] of SEARCH_WITH){const b=frEl('button',{type:'button',className:'fr-engine'},frEl('img',{src:PrismSetupIcons.src(id),alt:''}),frEl('span',{textContent:name}));b.dataset.engine=id;b.setAttribute('role','radio');b.onclick=()=>pick(id,true);list.append(b);}
 const row=(name,title,text,...extra)=>frEl('div',{className:'fr-row'},frEl('span',{className:'fr-row-icon'},icon(name)),frEl('div',{},frEl('strong',{textContent:frT(title)}),...(text?[frEl('span',{textContent:frT(text)})]:[])),...extra);
 const make=frEl('button',{type:'button',id:'setup-make-default',textContent:frT('Make Default')}),status=frEl('p',{id:'setup-default-status',className:'fr-row-status'});status.setAttribute('role','status');
 const on=frEl('span',{className:'fr-on'},icon('check'));
 box.append(frEl('h2',{className:'fr-label',textContent:frT('Search with')}),list,frEl('div',{className:'fr-rows'},
  row('globe','Open links from other apps in Prism','',make,status),row('shield','Ads and trackers blocked from the start','',on)));
 for(const el of [...box.children].flatMap(e=>e.className==='fr-rows'?[...e.children]:[e]))el.dataset.frIn='';pick(liveEngine,false);
 const refresh=async()=>{const result=await act('default-browser-status');if(!status.isConnected)return;status.textContent=result.isDefault?frT('Prism is your default browser.'):result.available?'':frT('Move Prism to Applications to make it your default.');make.hidden=!result.available&&!result.isDefault;make.disabled=!result.available||result.isDefault;if(result.isDefault)make.replaceChildren(icon('check'),frT('Default'));};
 make.onclick=async()=>{make.disabled=true;const result=await act('make-default-browser');if(status.isConnected){status.textContent=result.message||result.error||frT('Check System Settings to finish.');make.disabled=!!result.isDefault;}};refresh();}};}

// ---- You're all set: the three features this setup points out, each with its keys, playing on the right in turn.
function stepDone(){return {id:'done',title:'You’re all set',sub:'Three things to try first.',next:'Start Browsing',draw(box){const list=frEl('div',{className:'fr-tries'});box.append(list);
 const fill=plan=>{if(!list.isConnected||!plan)return;for(const line of plan.highlights.slice(0,3)){const row=frEl('button',{type:'button',className:'fr-try'},frEl('span',{textContent:frT(line)}),...keysOf(line).map(k=>frEl('kbd',{textContent:k})));row.dataset.frIn='';row.onclick=()=>livePlayer?.show([...list.querySelectorAll('.fr-try')].indexOf(row));list.append(row);}liveMark(0);};
 currentPlan().then(fill);}};}

function buildSteps(){const hasFavorites=(state?.bookmarks||[]).some(b=>b.favorite);return [stepHello(),...(window.PrismSetup?[stepPurpose()]:[]),stepImport(),stepLook(),...(hasFavorites?[]:[stepFavorites()]),stepBasics(),stepDone()];}
function updateSetupProgress(next){const p=next.passwords?.progress;const busy=!!next.passwords?.importBusy;for(const id of ['setup-back','setup-next','setup-skip','setup-password-import','setup-open-passwords']){const el=$(id);if(el)el.disabled=busy;}const label=$('setup-password-status'),bar=$('setup-password-progress');if(!label)return;label.textContent=busy||(p?.stage&&p.stage!=='idle')?p?.message||'':'';if(bar){bar.hidden=!p||!['choosing','validating','saving','review'].includes(p.stage);if(['choosing','validating','saving'].includes(p?.stage))bar.removeAttribute('value');else bar.value=p?.stage==='review'?2:0;}}
function syncFooter(){const step=setupSteps[setupPage],last=setupPage===setupSteps.length-1;if(!step)return;$('setup-back').hidden=setupPage===0;$('setup-skip').hidden=setupPage===0||last;$('setup-tour').hidden=!last;
 // On the favorites step Continue says what it will do; while a setup is being made it waits.
 $('setup-next').textContent=step.id==='favorites'&&favoritePicks.size?frT(favoritePicks.size===1?'Add 1 Favorite':'Add {n} Favorites').replace('{n}',favoritePicks.size):frT(step.next||'Continue');
 if(!state?.passwords?.importBusy)$('setup-next').disabled=step.id==='purpose'&&purposeId==='custom'&&(planBusy||!ownWords());}
function drawSetup(){const step=setupSteps[setupPage],content=$('setup-content');clearInterval(cycleTimer);content.replaceChildren();setup.dataset.step=step.id;setupGlass?.destroy();setupGlass=null;
 let mark=null;if(step.title)content.append(kinetic(frT(step.title)),...(step.sub?[frEl('p',{className:'fr-sub',textContent:frT(step.sub)})]:[]));
 const body=frEl('div',{className:'fr-body'});content.append(body);drawBrand(step.id!=='hello');mark=step.draw(body)||null;if(step.id!=='purpose')showLive(step);
 setup.querySelector('.setup-steps').replaceChildren(...setupSteps.map((_,i)=>{const dot=document.createElement('i');if(i===setupPage)dot.className='current';else if(i<setupPage)dot.className='done';return dot;}));
 $('setup-step').textContent=`${setupPage+1} / ${setupSteps.length}`;syncFooter();updateSetupProgress(state);window.prismGlassLogo?.apply();
 // The logo is live glass. While the stage is still bringing it, it stays out of sight; with no stage it turns in by itself.
 if(mark&&setupIntro!=='wait')setupGlass=window.PrismLive?.attach(mark,{frame:'large',light:true,drag:true,intro:setupIntro==='play'})||null;if(setupIntro!=='wait')$('setup-title').focus({focusVisible:false});}

// ---- The arrival
// play: the wordmark's letters fade in, open wide and close again, the line follows, then the button. Once.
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
async function finishSetup(tour=false,skipping=false){if(state?.passwords?.importBusy)return;const step=setupSteps[setupPage];if(step?.leave)await step.leave(skipping);const grows=document.documentElement.dataset.welcome==='window';const result=await act('finish-onboarding');if(result?.error)return;onboardingOpen=false;setupGlass?.destroy();setupGlass=null;clearInterval(cycleTimer);clearTimeout(introTimer);for(const el of [document.querySelector('main'),$('sidebar'),$('sidebar-resize')])el.inert=false;
 // The small window grows into the browser (welcome-flow.cjs) while the small Prism opens up over the real one.
 delete document.documentElement.dataset.welcome;setup.dataset.leaving='';
 if(!reducedMotion()){for(const el of [document.querySelector('main'),$('sidebar')])el.animate([{opacity:0},{opacity:1}],{duration:520,easing:'ease-out'});setup.querySelector('.fr-left').animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX(-24px)'}],{duration:260,easing:'ease-out',fill:'forwards'});livePlan.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(1.5)'}],{duration:460,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'});
  try{await setup.animate([{opacity:1},{opacity:0}],{duration:460,easing:'cubic-bezier(.5,0,.8,.6)'}).finished;}catch{}for(const el of [setup.querySelector('.fr-left'),livePlan])for(const a of el.getAnimations())a.cancel();}
 delete setup.dataset.leaving;setup.hidden=true;livePlayer?.stop();livePlayer=null;overlay();
 if(arcMoved)act('moving-from-arc');
 if(tour&&window.prismTour){window.prismTour.start();return;}
 // The first look is the start page itself: focusing the address here would cover it with suggestions.
 if(!grows)$('address').focus();}
// Steps slide sideways: forward brings the next one in from the right, back from the left. Between the first two pages
// the logo, the wordmark and the line that was showing travel to their new places instead. Reduce Motion crossfades.
let setupMoving=false;
const sharedBoxes=()=>new Map([...setup.querySelectorAll('[data-fr-shared]')].map(el=>[el.dataset.frShared,el.getBoundingClientRect()]));
let morphTimer=0;
function morphSetup(from,ghost){let i=0;
 setup.dataset.morph='';clearTimeout(morphTimer);morphTimer=setTimeout(()=>delete setup.dataset.morph,620);
 for(const el of setup.querySelectorAll('[data-fr-shared]')){const a=from.get(el.dataset.frShared),b=el.getBoundingClientRect();if(!a||!a.height||!b.height)continue;const s=a.height/b.height,logo=el.dataset.frShared==='logo';
  el.animate([{transformOrigin:logo?'50% 50%':'0 0',transform:logo?`translate(${a.left+a.width/2-b.left-b.width/2}px,${a.top+a.height/2-b.top-b.height/2}px) scale(${s*.62})`:`translate(${a.left-b.left}px,${a.top-b.top}px) scale(${s})`},{transformOrigin:logo?'50% 50%':'0 0',transform:'none'}],{duration:620,easing:FR_SPRING});}
 // The light stays behind: the big logo fades where it stood while the plain glass goes on to its corner.
 if(ghost){setup.append(ghost);ghost.animate([{opacity:.9},{opacity:0}],{duration:240,easing:'ease-out',fill:'forwards'}).onfinish=()=>ghost.remove();}
 for(const el of $('setup-content').querySelectorAll('[data-fr-in]'))el.animate([{opacity:0,transform:'translateY(12px)',filter:'blur(4px)'},{opacity:1,transform:'none',filter:'none'}],{duration:460,delay:80+(i++)*42,easing:FR_SPRING,fill:'backwards'});}
// A page's parts come in one after another from the side the page came from.
function arriveSetup(dir){let i=0;for(const el of $('setup-content').querySelectorAll('.fr-w,.fr-sub,[data-fr-in]'))el.animate([{opacity:0,transform:`translateX(${dir*26}px)`,filter:'blur(5px)'},{opacity:1,transform:'none',filter:'none'}],{duration:480,delay:Math.min(420,(i++)*32),easing:FR_SPRING,fill:'backwards'});}
async function swipeSetup(delta){const next=setupPage+delta;if(setupMoving||next<0||next>=setupSteps.length)return;if(setupIntro==='wait')return;
 const leaving=setupSteps[setupPage];if(delta>0&&leaving.leave){setupMoving=true;$('setup-next').disabled=true;try{await leaving.leave(false);}finally{setupMoving=false;$('setup-next').disabled=false;}}
 const dir=Math.sign(delta),content=$('setup-content'),morph=leaving.morph&&setupSteps[next].morph&&!reducedMotion(),from=morph?sharedBoxes():null;let ghost=null;
 if(morph&&dir>0){const img=setup.querySelector('.fr-logo img'),r=img?.getBoundingClientRect();if(r?.width){ghost=frEl('img',{src:img.src,alt:'',className:'fr-ghost'});Object.assign(ghost.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});}}
 if(!morph&&!reducedMotion()){setupMoving=true;try{await content.animate([{opacity:1,transform:'none'},{opacity:0,transform:`translateX(${-dir*18}px)`}],{duration:130,easing:'ease-in'}).finished;}catch{}setupMoving=false;}
 for(const a of content.getAnimations({subtree:true}))a.cancel();
 if(setupIntro==='play'){clearTimeout(introTimer);setupIntro='done';setup.dataset.intro='done';}setupPage=next;drawSetup();
 if(morph)morphSetup(from,ghost);else if(reducedMotion())content.animate([{opacity:0},{opacity:1}],{duration:160});else arriveSetup(dir);}
$('setup-next').onclick=()=>{if(setupPage===setupSteps.length-1)finishSetup(false);else swipeSetup(1);};$('setup-back').onclick=()=>swipeSetup(-1);$('setup-skip').onclick=()=>finishSetup(false,true);$('setup-tour').onclick=()=>finishSetup(true);
// Two-finger trackpad swipes move between steps; Return continues and ← → move when no field has focus.
{let total=0,locked=false,idle=0;setup.addEventListener('wheel',event=>{if(Math.abs(event.deltaX)<Math.abs(event.deltaY)*1.2)return;event.preventDefault();clearTimeout(idle);idle=setTimeout(()=>{total=0;locked=false;},180);if(locked)return;total+=event.deltaX;if(Math.abs(total)>60){locked=true;if(total<0){if(!$('setup-next').disabled&&setupPage<setupSteps.length-1)swipeSetup(1);}else swipeSetup(-1);}},{passive:false});}
setup.addEventListener('keydown',event=>{const field=event.target.closest?.('select,input,textarea');
 if(!field&&event.key==='Enter'&&!event.target.closest?.('button:not(.fr-use)')){event.preventDefault();$('setup-next').click();return;}
 if(!field&&(event.key==='ArrowRight'||event.key==='ArrowLeft')&&!event.target.closest?.('.fr-modes,.fr-colors')){event.preventDefault();if(event.key==='ArrowRight'){if(setupPage<setupSteps.length-1&&!$('setup-next').disabled)swipeSetup(1);}else swipeSetup(-1);return;}
 if(event.key==='Tab'){const elements=[...setup.querySelectorAll('button,select,input,a[href]')].filter(el=>!el.hidden&&!el.disabled&&el.tabIndex>=0&&el.getClientRects().length);const first=elements[0],last=elements.at(-1);if(event.shiftKey&&(document.activeElement===first||document.activeElement===$('setup-title'))){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}});
$('reopen-setup').onclick=showSetup;if($('show-tour'))$('show-tour').onclick=()=>act('tour');
window.prism.onState(next=>{$('setup-language').value=next.settings.language;$('setup-language').setAttribute('aria-label',globalThis.PrismLanguages?.translate(next.settings.language,'Language')||'Language');if(!setupShown&&!next.settings.onboardingComplete)showSetup();if(onboardingOpen){updateSetupProgress(next);syncLook();setTimeout(freshSiteArt);
 // A new language redraws the step, so the words follow at once.
 if(setupLanguage!==next.settings.language){setupLanguage=next.settings.language;planCache.clear();setTimeout(()=>{if(onboardingOpen&&setupIntro!=='wait')drawSetup();});}}else setupLanguage=next.settings.language;});
act('state');
window.addEventListener('focus',async()=>{const label=$('setup-default-status');if(!onboardingOpen||!label)return;const result=await act('default-browser-status');if(!label.isConnected)return;if(result.isDefault){label.textContent=frT('Prism is your default browser.');$('setup-make-default').disabled=true;}});
