// First run (0.64). A short, calm setup in the spirit of a Mac's Setup Assistant: one idea per screen, a big title,
// one line underneath, and Continue in the same place every time. Hello → Bring your things (Arc first, while Arc is
// still around) → Make it yours → Pick your favorites (only when there are none yet) → You're all set.
// Everything here is optional. The tour is no longer forced afterwards; "Show Me Around" on the last screen starts it.
// The element ids (#onboarding, #setup-next/back/skip, #setup-step, #setup-title, #setup-language) are kept, so
// Settings → Imports, Help and the tests reach the same controls as before.
const setup=document.createElement('section');setup.id='onboarding';setup.className='first-run';setup.hidden=true;setup.setAttribute('role','dialog');setup.setAttribute('aria-modal','true');setup.setAttribute('aria-labelledby','setup-title');
setup.innerHTML=`<div class="fr-aurora" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="setup-shell"><header class="fr-top"><select id="setup-language" aria-label="Language" translate="no"><option value="en">English</option><option value="tr">Türkçe</option><option value="es">Español</option><option value="pt">Português</option><option value="fr">Français</option><option value="uk">Українська</option></select><span id="setup-step" class="fr-count"></span></header><div class="fr-stage"><div id="setup-content"></div></div><footer class="setup-footer"><button id="setup-back" type="button">Back</button><div class="setup-steps fr-dots" aria-hidden="true"></div><span class="fr-footer-end"><button id="setup-skip" type="button" class="fr-quiet">Set Up Later</button><button id="setup-tour" type="button" class="fr-quiet" hidden>Show Me Around</button><button id="setup-next" type="button" class="primary">Get Started</button></span></footer></div>`;
document.body.append(setup);$('setup-language').onchange=e=>act('set-setting',{key:'language',value:e.target.value});
let setupLanguage=null,setupPage=0,setupShown=false,setupSteps=[],setupGlass=null,arcMoved=false;
const frT=key=>window.prismLocale?.t?.(key)??key;
const frEl=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};
const reducedMotion=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
// "hello" in the languages Prism speaks, like the greeting on a new Mac. Shown as a picture, so it isn't translated.
const HELLOS=[['en','hello'],['tr','merhaba'],['es','hola'],['pt','olá'],['fr','bonjour'],['uk','привіт']];
// Arc's apps stop working on 22 December 2026 (The Browser Company). Arc's data stays on the Mac, so importing still
// works afterwards; only the sentence changes.
const ARC_END=new Date(2026,11,23);
// Everyday sites offered as favorites. Their icons come from the sites themselves (warm-icons), with a coloured
// monogram until they arrive.
const FAVORITE_SITES=[['YouTube','https://www.youtube.com/','#ff2a2a'],['Google','https://www.google.com/','#4285f4'],['Gmail','https://mail.google.com/','#ea4335'],['WhatsApp','https://web.whatsapp.com/','#25d366'],['Wikipedia','https://www.wikipedia.org/','#636466'],['Spotify','https://open.spotify.com/','#1db954'],['Instagram','https://www.instagram.com/','#d62976'],['Netflix','https://www.netflix.com/','#e50914'],['Maps','https://www.google.com/maps','#34a853'],['ChatGPT','https://chatgpt.com/','#10a37f'],['Claude','https://claude.ai/','#d97757'],['GitHub','https://github.com/','#24292f']];
const favoritePicks=new Set();

function stepHello(){return {id:'hello',next:'Get Started',draw(box){
 const logo=frEl('div',{className:'fr-logo'},frEl('img',{src:'../assets/prism-glass-256.png',alt:''}));logo.querySelector('img').dataset.glassLogo='large';
 const words=frEl('span',{className:'fr-hello-words'});const lang=state?.settings?.language||'en';const order=[...HELLOS.filter(([l])=>l===lang),...HELLOS.filter(([l])=>l!==lang)];
 for(const [l,w] of order)words.append(frEl('span',{lang:l,textContent:w}));words.firstChild.classList.add('on');
 const title=frEl('h1',{id:'setup-title',tabIndex:-1,className:'fr-hello'},words);title.setAttribute('translate','no');title.setAttribute('aria-label',order[0][1]);
 box.append(logo,title,frEl('p',{className:'fr-lead',textContent:frT('Welcome to Prism.')}),frEl('p',{className:'fr-sub',textContent:frT('A calm, private browser. Setting up takes about a minute.')}));
 if(!reducedMotion()){let i=0;const timer=setInterval(()=>{if(!words.isConnected)return clearInterval(timer);words.children[i].classList.remove('on');i=(i+1)%words.children.length;words.children[i].classList.add('on');},2300);}
 return logo.querySelector('img');}};}

function stepImport(){return {id:'import',title:'Bring your things',sub:'Bookmarks, passwords and history come over in one click. Nothing changes in the other browser.',draw(box){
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

function stepLook(){return {id:'look',title:'Make it yours',sub:'Pick a look. You can change it anytime in Settings.',draw(box){
 const modes=frEl('div',{className:'fr-modes'});modes.setAttribute('role','radiogroup');modes.setAttribute('aria-label',frT('Appearance'));
 for(const [value,label] of [['system','Auto'],['light','Light'],['dark','Dark']]){const b=frEl('button',{type:'button',className:'fr-mode'},frEl('span',{className:'fr-mini '+value},frEl('i'),frEl('b')),frEl('span',{textContent:frT(label)}));b.dataset.mode=value;b.setAttribute('role','radio');b.onclick=()=>act('set-setting',{key:'theme',value});modes.append(b);}
 const colors=frEl('div',{className:'fr-colors',id:'setup-themes'});colors.setAttribute('role','radiogroup');colors.setAttribute('aria-label',frT('Color'));
 for(const preset of prismPresets.slice(0,6)){const b=frEl('button',{type:'button',className:'fr-color theme-preset'},frEl('span',{className:'fr-swatch'}),frEl('span',{textContent:preset.name}));b.setAttribute('role','radio');b.dataset.accent=preset.light[6];b.firstChild.style.setProperty('--a',preset.light[6]);b.firstChild.style.setProperty('--b',preset.dark[6]);b.firstChild.style.setProperty('--s',preset.light[1]);
  b.onclick=()=>act('apply-design-preset',{...presetTheme(preset),radius:state.designTheme.radius,rowHeight:state.designTheme.rowHeight});colors.append(b);}
 box.append(frEl('h2',{className:'fr-label',textContent:frT('Appearance')}),modes,frEl('h2',{className:'fr-label',textContent:frT('Color')}),colors);syncLook();}};}
function syncLook(){if(!state)return;for(const b of setup.querySelectorAll('.fr-mode'))b.setAttribute('aria-checked',String(b.dataset.mode===state.settings.theme));const accent=String(state.designTheme?.light?.accent||'').toLowerCase();for(const b of setup.querySelectorAll('.fr-color'))b.setAttribute('aria-checked',String(b.dataset.accent===accent));}

function stepFavorites(){return {id:'favorites',title:'Pick your favorites',sub:'They stay one click away at the top of the sidebar.',draw(box){
 const grid=frEl('div',{className:'fr-favorites'});
 for(const [name,url,color] of FAVORITE_SITES){const tile=frEl('button',{type:'button',className:'fr-site'},frEl('span',{className:'fr-site-icon'}),frEl('span',{className:'fr-site-name',textContent:name}),frEl('span',{className:'fr-site-check'},icon('check')));tile.dataset.url=url;tile.firstChild.style.setProperty('--c',color);tile.setAttribute('aria-pressed',String(favoritePicks.has(url)));
  tile.onclick=()=>{favoritePicks.has(url)?favoritePicks.delete(url):favoritePicks.add(url);tile.setAttribute('aria-pressed',String(favoritePicks.has(url)));syncFooter();};grid.append(tile);}
 box.append(grid);act('warm-icons',FAVORITE_SITES.map(([,url])=>url)).catch(()=>{});syncFavoriteIcons();},
 async leave(){const have=new Set((state?.bookmarks||[]).map(b=>b.url));for(const [title,url] of FAVORITE_SITES)if(favoritePicks.has(url)&&!have.has(url))await act('save-bookmark',{title,url,favorite:true});}};}
function syncFavoriteIcons(){for(const tile of setup.querySelectorAll('.fr-site')){const box=tile.firstChild,src=siteImage(tile.dataset.url).icon;if(src&&box.dataset.src!==src){box.dataset.src=src;box.replaceChildren(frEl('img',{src,alt:''}));box.classList.add('has-icon');}else if(!src&&!box.childNodes.length)box.textContent=tile.querySelector('.fr-site-name').textContent[0];}}

function stepDone(){return {id:'done',title:'You’re all set',sub:'Prism is ready. A few things already work for you.',next:'Start Browsing',draw(box){
 const row=(name,title,text,...extra)=>frEl('div',{className:'fr-row'},frEl('span',{className:'fr-row-icon'},icon(name)),frEl('div',{},frEl('strong',{textContent:frT(title)}),frEl('span',{textContent:frT(text)})),...extra);
 const make=frEl('button',{type:'button',id:'setup-make-default',textContent:frT('Make Default')}),status=frEl('p',{id:'setup-default-status',className:'fr-row-status'});status.setAttribute('role','status');
 box.append(frEl('div',{className:'fr-rows'},
  row('shield','Ads and trackers are blocked','Prism Shield works on every site. The lock icon in the address bar turns it off for one site.'),
  row('key','Your passwords stay on this Mac','Encrypted, and filled in only when you choose.'),
  row('moon','Tabs rest when you’re away','Idle tabs sleep to save memory and battery. Choose one to wake it.'),
  row('globe','Open links from other apps in Prism','Make Prism your default browser. macOS asks you to confirm.',make,status)));
 const refresh=async()=>{const result=await act('default-browser-status');if(!status.isConnected)return;status.textContent=result.isDefault?frT('Prism is your default browser.'):result.available?'':frT('Move Prism to Applications to make it your default.');make.disabled=!result.available||result.isDefault;if(result.isDefault)make.replaceChildren(icon('check'),frT('Default'));};
 make.onclick=async()=>{make.disabled=true;const result=await act('make-default-browser');if(status.isConnected){status.textContent=result.message||result.error||frT('Check System Settings to finish.');make.disabled=!!result.isDefault;}};refresh();}};}

function buildSteps(){const hasFavorites=(state?.bookmarks||[]).some(b=>b.favorite);return [stepHello(),stepImport(),stepLook(),...(hasFavorites?[]:[stepFavorites()]),stepDone()];}
function updateSetupProgress(next){const p=next.passwords?.progress;const busy=!!next.passwords?.importBusy;for(const id of ['setup-back','setup-next','setup-skip','setup-password-import','setup-open-passwords']){const el=$(id);if(el)el.disabled=busy;}const label=$('setup-password-status'),bar=$('setup-password-progress');if(!label)return;label.textContent=busy||(p?.stage&&p.stage!=='idle')?p?.message||'':'';if(bar){bar.hidden=!p||!['choosing','validating','saving','review'].includes(p.stage);if(['choosing','validating','saving'].includes(p?.stage))bar.removeAttribute('value');else bar.value=p?.stage==='review'?2:0;}}
function syncFooter(){const step=setupSteps[setupPage],last=setupPage===setupSteps.length-1;$('setup-back').hidden=setupPage===0;$('setup-skip').hidden=setupPage===0||last;$('setup-tour').hidden=!last;
 // On the favorites step Continue says what it will do.
 $('setup-next').textContent=step.id==='favorites'&&favoritePicks.size?frT(favoritePicks.size===1?'Add 1 Favorite':'Add {n} Favorites').replace('{n}',favoritePicks.size):frT(step.next||'Continue');}
function drawSetup(){const step=setupSteps[setupPage],content=$('setup-content');content.replaceChildren();setup.dataset.step=step.id;setupGlass?.destroy();setupGlass=null;
 let mark=null;if(step.title){const title=frEl('h1',{id:'setup-title',tabIndex:-1,textContent:frT(step.title)});content.append(title,frEl('p',{className:'fr-sub',textContent:frT(step.sub)}));}
 const body=frEl('div',{className:'fr-body'});content.append(body);mark=step.draw(body)||null;
 setup.querySelector('.setup-steps').replaceChildren(...setupSteps.map((_,i)=>{const dot=document.createElement('i');if(i===setupPage)dot.className='current';else if(i<setupPage)dot.className='done';return dot;}));
 $('setup-step').textContent=`${setupPage+1} / ${setupSteps.length}`;syncFooter();updateSetupProgress(state);window.prismGlassLogo?.apply();
 if(mark)setupGlass=window.PrismLive?.attach(mark,{frame:'large',light:true,drag:true,intro:true})||null;$('setup-title').focus({focusVisible:false});}
function showSetup(){if(toolMode)return act('show-welcome');if(panel)closePanel();if(suggestionsOpen)dismissSuggestions();setupShown=true;setupPage=0;arcMoved=false;favoritePicks.clear();setupSteps=buildSteps();onboardingOpen=true;setup.hidden=false;for(const el of [document.querySelector('main'),$('sidebar'),$('sidebar-resize')])el.inert=true;overlay();drawSetup();
 if(!reducedMotion())setup.querySelector('.setup-shell').animate([{opacity:0,transform:'scale(.985)'},{opacity:1,transform:'none'}],{duration:520,easing:'cubic-bezier(.2,.9,.3,1)'});}
async function finishSetup(tour=false){if(state?.passwords?.importBusy)return;const step=setupSteps[setupPage];if(step?.leave)await step.leave();const result=await act('finish-onboarding');if(result?.error)return;setupGlass?.destroy();setupGlass=null;setup.hidden=true;onboardingOpen=false;for(const el of [document.querySelector('main'),$('sidebar'),$('sidebar-resize')])el.inert=false;overlay();
 if(arcMoved)act('moving-from-arc');
 if(tour&&window.prismTour){window.prismTour.start();return;}$('address').focus();}
// Steps slide sideways: forward brings the next one in from the right, back from the left. Reduce Motion crossfades.
let setupMoving=false;
async function swipeSetup(delta){const next=setupPage+delta;if(setupMoving||next<0||next>=setupSteps.length)return;
 const leaving=setupSteps[setupPage];if(delta>0&&leaving.leave){setupMoving=true;try{await leaving.leave();}finally{setupMoving=false;}}
 const dir=Math.sign(delta),content=$('setup-content');for(const a of content.getAnimations())a.cancel();setupPage=next;drawSetup();
 content.animate(reducedMotion()?[{opacity:0},{opacity:1}]:[{opacity:0,transform:`translateX(${dir*36}px)`,filter:'blur(3px)'},{opacity:1,transform:'none',filter:'none'}],{duration:reducedMotion()?160:380,easing:'cubic-bezier(.2,.9,.3,1)'});}
$('setup-next').onclick=()=>{if(setupPage===setupSteps.length-1)finishSetup(false);else swipeSetup(1);};$('setup-back').onclick=()=>swipeSetup(-1);$('setup-skip').onclick=()=>finishSetup();$('setup-tour').onclick=()=>finishSetup(true);
// Two-finger trackpad swipes move between steps; Return continues and ← → move when no field has focus.
{let total=0,locked=false,idle=0;setup.addEventListener('wheel',event=>{if(Math.abs(event.deltaX)<Math.abs(event.deltaY)*1.2)return;event.preventDefault();clearTimeout(idle);idle=setTimeout(()=>{total=0;locked=false;},180);if(locked)return;total+=event.deltaX;if(Math.abs(total)>60){locked=true;swipeSetup(total<0?1:-1);}},{passive:false});}
setup.addEventListener('keydown',event=>{const field=event.target.closest?.('select,input,textarea');
 if(!field&&event.key==='Enter'&&!event.target.closest?.('button')){event.preventDefault();$('setup-next').click();return;}
 if(!field&&(event.key==='ArrowRight'||event.key==='ArrowLeft')&&!event.target.closest?.('.fr-modes,.fr-colors')){event.preventDefault();if(event.key==='ArrowRight'){if(setupPage<setupSteps.length-1)swipeSetup(1);}else swipeSetup(-1);return;}
 if(event.key==='Tab'){const elements=[...setup.querySelectorAll('button,select,a[href]')].filter(el=>!el.hidden&&!el.disabled&&el.getClientRects().length);const first=elements[0],last=elements.at(-1);if(event.shiftKey&&(document.activeElement===first||document.activeElement===$('setup-title'))){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}});
$('reopen-setup').onclick=showSetup;if($('show-tour'))$('show-tour').onclick=()=>act('tour');
window.prism.onState(next=>{$('setup-language').value=next.settings.language;if(!setupShown&&!next.settings.onboardingComplete)showSetup();if(onboardingOpen){updateSetupProgress(next);syncLook();syncFavoriteIcons();
 // A new language redraws the step, so the greeting and the words below it follow at once.
 if(setupLanguage!==next.settings.language){setupLanguage=next.settings.language;setTimeout(()=>{if(onboardingOpen)drawSetup();});}}else setupLanguage=next.settings.language;});
act('state');
window.addEventListener('focus',async()=>{const label=$('setup-default-status');if(!onboardingOpen||!label)return;const result=await act('default-browser-status');if(!label.isConnected)return;if(result.isDefault){label.textContent=frT('Prism is your default browser.');$('setup-make-default').disabled=true;}});
