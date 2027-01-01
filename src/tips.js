// Tips (0.1 Beta): Prism's most different features mostly live behind a shortcut or a right-click, so a new person
// rarely finds them. A tip shows up once, at the moment it is useful (a song on YouTube, an article, a moodboard site,
// a crowded sidebar), as a small card at the foot of the sidebar: what it is, its keys, and Try. Each tip shows once
// ever; after one, the next waits 20 minutes, and none come in the first two minutes or in Private. Settings →
// General → Tips turns them off. pick() decides and is pure, so test/tips.test.cjs checks the rules without a window.
(function(root){
const GAP=20*60*1000,SETTLE=2*60*1000,DAY=24*60*60*1000;
const MAKER_HOSTS=['pinterest.com','behance.net','dribbble.com','unsplash.com','are.na','artstation.com','savee.it','cosmos.so','fonts.google.com','coolors.co','mobbin.com','awwwards.com'];
const host=url=>{try{return new URL(url).hostname.replace(/^www\./,'').toLowerCase();}catch{return '';}};
const onHost=(h,list)=>list.some(d=>h===d||h.endsWith('.'+d));
const isSong=url=>/^https:\/\/(www\.|m\.|music\.)?youtube\.com\/watch\?/.test(url)||/^https:\/\/youtu\.be\/./.test(url)||/^https:\/\/(www\.|m\.)?soundcloud\.com\/[^/?#]+\/[^/?#]+/.test(url)&&!/soundcloud\.com\/(discover|you|search|upload|stream|settings|messages|notifications)\b/.test(url);
// [id, when(ctx), title, line, keys (shortcut ids or literal labels), Try command or '', the button's own words]
// The first two ask for something instead of showing it: once, on the third day Prism is used, when the person knows it.
// Such a card waits for an answer (its button or its close button) instead of leaving by itself.
const TIPS=[
 ['move-app',c=>c.days>=3&&c.browser==='move','Move Prism to Applications','It stays up to date there and can be your browser.',[],'move-app','Move'],
 ['default-browser',c=>c.days>=3&&c.browser==='default','Make Prism your browser','Links from other apps open in Prism.',[],'make-default','Make Default'],
 ['media',c=>c.saveMedia&&isSong(c.url),'Keep this song','Save it as MP3 or video.',['save-media'],'save-media'],
 ['reader',c=>c.readerable&&!c.reader,'Read it like a book','Just the story, calm and clean.',['reader'],'reader'],
 ['makers',c=>onHost(host(c.url),MAKER_HOSTS),'Collect what inspires you','Add images to a Board, or pick a colour.',['board','pick-color'],'board'],
 ['tidy',c=>c.tabCount>=12,'Lots of tabs?','Tidy puts the quiet ones away. ⌘Z brings them back.',['tidy'],'tidy'],
 ['lens',c=>c.pages>=12,'Peek at links','Shift-click a link to see it without leaving.',['⇧ click'],''],
 ['beam',c=>c.age>=DAY,'Ask Beam','It knows your tabs, does sums and converts money.',['beam'],'beam'],
 ['focus',c=>c.age>=3*DAY,'Making or browsing?','Spectrum shows your day. Focus keeps you making.',['focus'],'']];
// ctx: {on, privateMode, busy, now, start, lastAt, seen[], url, readerable, reader, saveMedia, tabCount, pages}
function pick(ctx){if(!ctx||!ctx.on||ctx.privateMode||ctx.busy||!ctx.start)return null;const now=ctx.now||Date.now();
 if(now-ctx.start<SETTLE||(ctx.lastAt&&now-ctx.lastAt<GAP))return null;const seen=new Set(ctx.seen||[]),c={...ctx,url:String(ctx.url||''),age:now-ctx.start};
 const tip=TIPS.find(([id,when])=>!seen.has(id)&&when(c));return tip?{id:tip[0],title:tip[2],line:tip[3],keys:tip[4],run:tip[5],...(tip[6]?{button:tip[6]}:{})}:null;}
const api={pick,TIPS,GAP,SETTLE,isSong};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
root.prismTips=api;
if(typeof toolMode!=='undefined'&&toolMode)return;
const t=k=>root.prismLocale?.t?.(k)||k,$id=id=>document.getElementById(id);
const card=document.createElement('div');card.className='tip-card';card.hidden=true;card.setAttribute('role','status');card.setAttribute('aria-live','polite');
card.innerHTML='<div class="tip-text"><strong></strong><span class="tip-line"></span><span class="tip-foot"><span class="tip-keys"></span><button type="button" class="tip-more"></button><button type="button" class="tip-try"></button></span></div><button type="button" class="tip-close"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg></button>';
($id('sidebar')?.querySelector('.sidebar-bottom')||document.body).append(card);
let browser=null,state=null,shown=null,timer=0,wait=0,lastKey='';const pages=new Set();
function hide(){clearTimeout(timer);if(card.hidden)return;card.classList.remove('show');card.hidden=true;shown=null;}
function chip(k){const keys=root.prismShortcutKeys;const known=keys?.COMMANDS?.some(c=>c.id===k);const accel=known?keys.accelerator(state?.settings?.shortcuts,k):'';const label=known?(accel?keys.display(accel,document.documentElement.dataset.platform!=='win'&&document.documentElement.dataset.platform!=='linux'):''):t(k);return label?Object.assign(document.createElement('kbd'),{textContent:label}):null;}
function show(tip){shown=tip;card.querySelector('strong').textContent=t(tip.title);card.querySelector('.tip-line').textContent=t(tip.line);
 card.querySelector('.tip-keys').replaceChildren(...tip.keys.map(chip).filter(Boolean));const tryButton=card.querySelector('.tip-try');tryButton.hidden=!tip.run;tryButton.textContent=t(tip.button||'Try');card.toggleAttribute('data-asks',!!tip.button);
 card.querySelector('.tip-more').textContent=t('See all');card.querySelector('.tip-close').setAttribute('aria-label',t('Close'));
 card.hidden=false;void card.offsetWidth;card.classList.add('show');act('tip-seen',tip.id).catch(()=>{});
 clearTimeout(timer);if(!tip.button)timer=setTimeout(()=>{if(!card.matches(':hover,:focus-within'))hide();else card.addEventListener('mouseleave',()=>{timer=setTimeout(hide,2500);},{once:true});},14000);}
card.querySelector('.tip-try').onclick=()=>{const run=shown?.run;hide();if(run)act('feature-run',run).catch(()=>{});};
card.querySelector('.tip-more').onclick=()=>{hide();act('discover').catch(()=>{});};
card.querySelector('.tip-close').onclick=hide;
card.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();hide();}});
// The sidebar has to be there to hold the card: a collapsed sidebar or Clear view waits for later.
const roomy=()=>{const bar=$id('sidebar');if(!bar||bar.hidden||state?.settings?.sidebarCollapsed||state?.settings?.compactMode)return false;return bar.getBoundingClientRect().width>=180;};
function consider(){wait=0;if(!state||shown)return;const s=state,days=s.settings?.usedDays?.length||0;
 // Whether Prism is the browser already is asked once, on the day it matters.
 if(days>=3&&browser===null){browser='';act('browser-offer').then(v=>{browser=typeof v==='string'?v:'';if(browser)consider();}).catch(()=>{});}
 const tab=s.tabs?.find(x=>x.id===s.activeId);
 const busy=(typeof onboardingOpen!=='undefined'&&onboardingOpen)||!!root.tourOpen||(typeof panel!=='undefined'&&!!panel)||!roomy();
 const tip=pick({on:s.settings?.tips!==false,privateMode:s.space==='private',busy,now:Date.now(),start:s.settings?.tipsStart,lastAt:s.settings?.tipsAt,seen:s.settings?.tipsSeen,days,browser,url:tab&&!tab.sleeping&&!tab.loading?tab.url:'',readerable:!!tab?.readerable,reader:!!tab?.reader,saveMedia:s.settings?.saveMedia!==false,tabCount:(s.tabs||[]).filter(x=>!x.pinned).length,pages:pages.size});
 if(tip)show(tip);}
root.prism?.onState?.(s=>{state=s;if(s.settings&&s.settings.onboardingComplete&&!s.settings.tipsStart)act('set-setting',{key:'tipsStart',value:Date.now()}).catch(()=>{});
 if(s.settings?.tips===false||s.space==='private')hide();
 const tab=s.tabs?.find(x=>x.id===s.activeId);if(tab?.url&&/^https?:/.test(tab.url))pages.add(tab.url.split('#')[0]);
 // Wait until the page has settled (same tab, same address, loaded) for a moment before offering anything.
 const key=[s.activeId,tab?.url,!!tab?.loading,!!tab?.readerable].join('|');if(key!==lastKey){lastKey=key;clearTimeout(wait);wait=setTimeout(consider,2500);}});
})(globalThis);
