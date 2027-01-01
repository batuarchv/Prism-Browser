// The three things setup promised (first launch): the person chose what Prism is for, and setup named three features for
// it. They don't stay behind on the last page: one quiet row at the foot of the sidebar holds the next of them. Its ring
// starts a quarter full, because choosing was the first step, and moves on when the feature is really used, wherever that
// happens (a key, a menu, Beam, a right-click), or when it has done its work on its own. A press on the row runs it. The
// row leaves after the third, when it is closed, or after a week, and never comes back. No count, no badge, no praise.
// The list lives in settings (firstThings, firstDone, firstAt): main.cjs fills it when setup ends and ticks what it runs;
// this file ticks what shows in the window's state. next(), seenIn() and featureFor() are pure (test/first-things.test.cjs).
(function(root){
const WEEK=7*24*60*60*1000;
// Menu ids and Beam actions that mean a feature was used. Beam itself counts once it has run something (main.cjs).
const COMMANDS={board:'boards','pick-color':'pick-color','inspect-fonts':'inspect-fonts','all-images':'all-images','device-preview':'device-preview',inspect:'inspect','keep-awake':'never-sleep','never-sleep':'never-sleep','page-note':'page-notes','screenshot-full':'screenshot','web-panel':'web-panels',tidy:'tidy',sleep:'sleeping','privacy-report':'shield'};
const featureFor=id=>Object.hasOwn(COMMANDS,id)?COMMANDS[id]:'';
// What a press on the row runs: a command by its id. The rest have a place of their own in the window.
const RUN={boards:'board','pick-color':'pick-color','inspect-fonts':'inspect-fonts','all-images':'all-images','device-preview':'device-preview',inspect:'inspect','never-sleep':'keep-awake',lens:'lens-window',reader:'reader','page-notes':'page-note',screenshot:'screenshot-full',focus:'focus',tempo:'tempo','web-panels':'web-panel',beam:'beam',tidy:'tidy',sleeping:'sleep',shield:'privacy-report',passwords:'open-passwords'};
// {key, part} for the row, or null when there is nothing (left) to show. part is how full the ring is.
function next(s,now=Date.now()){const list=Array.isArray(s?.firstThings)?s.firstThings:[],done=new Set(s?.firstDone||[]);if(!list.length||now-(s.firstAt||0)>WEEK||now<(s.firstAt||0)-WEEK)return null;
 const left=list.filter(k=>!done.has(k));return {key:left[0]||'',part:(1+list.length-left.length)/(1+list.length)};}
// Features that show in the window's state once they have been used.
function seenIn(s,before){if(!s||s.space==='private')return [];const out=[],tabs=s.tabs||[],tab=tabs.find(t=>t.id===s.activeId),on=(yes,key)=>{if(yes)out.push(key);};
 on(s.blocking?.blocked>0,'shield');on(tabs.some(t=>t.sleeping),'sleeping');on(tabs.some(t=>t.keepAwake),'never-sleep');on(tab?.reader,'reader');on(tab?.translation?.state==='on','translate');on(s.reading?.total>0,'reading-list');on(!!s.focus,'focus');on(s.tempo?.phase==='done','tempo');
 on(before&&before!=='private'&&before!==s.space,'spaces');return out;}
const api={next,seenIn,featureFor,RUN,COMMANDS,WEEK};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
root.prismFirstThings=api;
if(typeof toolMode!=='undefined'&&toolMode)return;
const t=k=>root.prismLocale?.t?.(k)||k,foot=document.querySelector('#sidebar .sidebar-bottom');if(!foot)return;
const box=document.createElement('div');box.className='first-thing';box.hidden=true;
box.innerHTML='<div><button type="button" class="first-go"><svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="7"/><circle cx="9" cy="9" r="7" pathLength="1" transform="rotate(-90 9 9)"/></svg><span></span></button><button type="button" class="first-close"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg></button></div>';
foot.prepend(box);const go=box.querySelector('.first-go'),words=go.querySelector('span'),ring=go.querySelectorAll('circle')[1];
let state=null,space='',shown=null,leaving=0,told=new Set();
const still=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
const text=key=>{const f=root.PrismSetup?.FEATURES?.[key];return f?t(f.label):'';};
function leave(){if(leaving||box.hidden)return;box.classList.remove('on');leaving=setTimeout(()=>{leaving=0;box.hidden=true;shown=null;act('first-things-end').catch(()=>{});},still()?0:320);}
function say(line){if(words.textContent===line)return;if(!words.textContent||still()){words.textContent=line;return;}
 // The line that is done goes first; the next one comes into the empty place.
 words.animate([{opacity:1},{opacity:0}],{duration:140,delay:420,easing:'ease-in',fill:'both'}).finished.then(a=>{words.textContent=line;a.cancel();words.animate([{opacity:0},{opacity:1}],{duration:200,easing:'ease-out'});}).catch(()=>{});}
function render(){if(!state||leaving)return;const s=state.settings||{},now=next(s),tab=state.tabs?.find(x=>x.id===state.activeId);
 if(!now){if(!box.hidden)leave();else if(s.firstThings?.length)act('first-things-end').catch(()=>{});return;}
 // It waits for the first real page, so the start page is the only thing to look at when setup ends.
 if(box.hidden){if(typeof onboardingOpen!=='undefined'&&onboardingOpen||root.tourOpen||state.space==='private'||!now.key||!/^https?:/.test(tab?.url||'')||tab.loading||!text(now.key))return;box.hidden=false;void box.offsetWidth;box.classList.add('on');}
 box.classList.toggle('away',state.space==='private');ring.style.strokeDasharray=now.part+' 1';
 if(now.key){shown=now.key;say(text(now.key));}else if(shown){shown=null;setTimeout(leave,still()?600:1500);}}
go.onclick=()=>{if(!shown)return;
 if(shown==='spectrum'){const strip=document.querySelector('.sp-strip'),r=strip?.getBoundingClientRect();if(r?.width){strip.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.right-1,clientY:r.top+r.height/2}));return;}}
 if(shown==='spaces'){document.getElementById('space-button')?.click();return;}
 act('first-thing-run',shown).catch(()=>{});};
box.querySelector('.first-close').onclick=leave;
root.prism?.onState?.(s=>{const before=space;state=s;space=s.space;box.querySelector('.first-close').setAttribute('aria-label',t('Close'));
 if(s.settings?.firstThings?.length&&s.settings.onboardingComplete){const done=new Set(s.settings.firstDone||[]);for(const key of seenIn(s,before))if(s.settings.firstThings.includes(key)&&!done.has(key)&&!told.has(key)){told.add(key);act('first-thing-used',key).catch(()=>{});}}
 render();});
})(globalThis);
