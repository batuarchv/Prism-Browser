// The real sites in the pictures of the website and the README, shown as they really look. Only what is laid over a
// site is hidden: cookie and consent banners, sign-up and log-in dialogs with their dimming, app-install bars, region
// pickers, chat bubbles, promo toasts. Nothing is accepted or filled in: it is CSS, and it stays on, so a pop-up that
// arrives late is hidden as well. The one click is the close button of Apple's "another country or region" strip.
// code(name) returns the code for the page itself; running it again is harmless.
const HELP=`
const nap=ms=>new Promise(r=>setTimeout(r,ms));
const K=window.__prismKit=window.__prismKit||{hidden:[],css:new Set()};
const css=t=>{if(K.css.has(t))return;K.css.add(t);const c=new CSSStyleSheet();c.replaceSync(t);document.adoptedStyleSheets=[...document.adoptedStyleSheets,c];};
const until=async(f,ms=9000)=>{for(let t=0;t<ms;t+=200){const v=f();if(v)return v;await nap(200);}return f();};
/* 1. What the usual consent, chat and sign-up kits call themselves. */
css(\`#onetrust-consent-sdk,#onetrust-banner-sdk,.onetrust-pc-dark-filter,#CybotCookiebotDialog,#CybotCookiebotDialogBodyUnderlay,#cookiebanner,#cookie-banner,.cookie-banner,.cookie-consent,#cookie-consent,.cc-window,.cc-banner,#usercentrics-root,#usercentrics-cmp-ui,#didomi-host,#didomi-notice,.qc-cmp2-container,#qc-cmp2-container,[id^="sp_message_container"],#truste-consent-track,.truste_overlay,.truste_box_overlay,#trustarc-banner-overlay,.osano-cm-window,.osano-cm-dialog,#iubenda-cs-banner,.iubenda-cs-container,#termly-code-snippet-support,.termly-styles-root,#transcend-consent-manager,#transcend-consent,#ketch-consent-banner,#lanyard_root,.fc-consent-root,.evidon-banner,#_evidon_banner,#axeptio_overlay,.axeptio_mount,#gdpr-banner,#shopify-pc__banner,#shopify-pc__prefs,
#siteNotice,#centralNotice,.mw-dismissable-notice,#frb-inline,.frb,
#credential_picker_container,#credential_picker_iframe,iframe[src*="accounts.google.com/gsi"],#g_a11y_announcement,.intercom-lightweight-app,#intercom-container,#intercom-frame,.intercom-launcher,#drift-widget-container,#drift-frame-controller,#hubspot-messages-iframe-container,#launcher[title],iframe#webWidget,.zEWidget-launcher,#chat-widget-container,.klaviyo-form[role=dialog],.needsclick.kl-private-reset-css-Xuajs1,[id^="bx-campaign"],.bxc,.bx-base,[class*="fides-banner"],#fides-overlay,#fides-embed-container,smart-banner,.smartbanner,#branch-banner-iframe{display:none!important}\`);
/* 2. Whatever else lies over the page: a fixed layer (or a dialog) that speaks like a pop-up, and any sheet that dims. */
const OVER=/\\b(cookies?|consent|gdpr|we (and our partners|value your privacy)|your privacy|privacy (choices|preferences|settings))\\b/i;
const ASKS=/(sign up|sign in|log ?in|create (an )?account|continue with google|never miss|join (now|us|free)|subscribe|newsletter|get the app|open (in|the) app|download the app|use the app|install|turn on notifications|allow notifications|choose (your|a) (country|region|location|language)|select (your|a) (country|region|location|language)|shopping (from|in)|ship(ping)? to|your location|are you in|different (country|region)|% off|translation is on|total before|chat with|need help|take (a|our) survey|feedback)/i;
const hide=(e,why)=>{if(!e||e===document.body||e===document.documentElement||e.dataset.prismOff)return;e.dataset.prismOff=why;K.hidden.push(why+': '+e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+' '+String(e.innerText||'').trim().replace(/\\s+/g,' ').slice(0,60));};
css('[data-prism-off]{display:none!important}');
K.keep=K.keep||KEEP;
const isKept=e=>e.matches('header,nav,main,footer,[role=banner],[role=main]')||(K.keep&&(e.matches(K.keep)||e.querySelector(K.keep)||e.closest(K.keep)));
K.more=K.more||[];
K.sweep=()=>{const W=innerWidth,H=innerHeight;
 const seen=new Set();const add=e=>e&&!e.dataset.prismOff&&seen.add(e);
 document.querySelectorAll('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]').forEach(add);
 /* everything fixed that shows on the page, found by looking through a grid of points */
 for(const fx of [.03,.15,.3,.5,.7,.85,.97])for(const fy of [.04,.15,.3,.5,.7,.85,.96])for(const e of document.elementsFromPoint(W*fx,H*fy)){for(let n=e;n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){if(n.dataset&&!n.dataset.prismOff&&getComputedStyle(n).position==='fixed'){seen.add(n);break;}}}
 for(const e of seen){if(isKept(e))continue;const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(s.display==='none'||r.width<2||r.height<2)continue;
  const t=String(e.innerText||'').slice(0,1500),dialog=e.matches('dialog,[role=dialog],[role=alertdialog],[aria-modal=true]'),area=r.width*r.height/(W*H);
  let fixed=false;for(let n=e;n&&n!==document.body;n=n.parentElement)if(getComputedStyle(n).position==='fixed'){fixed=true;break;}
  if(!fixed&&!e.matches('dialog[open]'))continue;
  const box=(()=>{let n=e;while(n.parentElement&&n.parentElement!==document.body&&getComputedStyle(n.parentElement).position==='fixed')n=n.parentElement;return isKept(n)?e:n;})();
  if(dialog&&s.visibility!=='hidden'&&area>.01){hide(box,'dialog');continue;}
  if(OVER.test(t)&&t.length<1500){hide(box,'consent');continue;}
  if(ASKS.test(t)&&t.length<900&&r.top>H*.12){hide(box,'promo');continue;}
  if(!t.trim()&&area>.85&&!e.querySelector('img,video,canvas,svg,picture')){const m=(s.backgroundColor.match(/[\\d.]+/g)||[]).map(Number),a=m.length>3?m[3]:(m.length?1:0);if((a>.05&&a<1)||(s.backdropFilter&&s.backdropFilter!=='none'))hide(e,'dimming');}}
 K.more.forEach(f=>f());
 /* a dialog that locked the page's scrolling lets go of it */
 if(!LOCKED)for(const e of [document.documentElement,document.body]){if(!e)continue;const s=getComputedStyle(e);if(/hidden|clip/.test(s.overflowY)&&document.documentElement.scrollHeight>H*1.2&&(e===document.body||K.hidden.length))e.style.setProperty('overflow-y','visible','important');
  if(s.position==='fixed'&&e===document.body)e.style.setProperty('position','static','important');}
};
/* 3. Films on the page stand still: a playing one would bring up Prism's own mini player as soon as its tab is left. */
if(!K.still){K.still=true;const hold=m=>{try{m.muted=true;m.autoplay=false;if(!m.paused)m.pause();}catch{}};K.hold=()=>document.querySelectorAll('audio,video').forEach(hold);
 document.addEventListener('play',e=>hold(e.target),true);document.addEventListener('playing',e=>hold(e.target),true);
 HTMLMediaElement.prototype.play=function(){hold(this);return Promise.resolve();};}
/* A film that started before this code ran is already in Prism's sidebar list. Prism asks the page for its 'video,audio'
   again when it stops; an empty answer takes it off the list (src/media.cjs). Only that one question is answered so. */
if(!K.quiet){K.quiet=true;const ask=document.querySelectorAll.bind(document);document.querySelectorAll=q=>q==='video,audio'?[]:ask(q);const s=window[Symbol.for('prism.media')];if(s){s.forEach(m=>{try{m.pause();}catch{}});s.clear();}}
K.hold();
if(!K.eye){let due=0;const go=()=>{if(due)return;due=setTimeout(()=>{due=0;try{K.hold();K.sweep();}catch{}},120);};K.eye=new MutationObserver(go);K.eye.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','open','aria-hidden','hidden']});setInterval(go,1500);}
/* The pictures in view have arrived. */
const pictures=(ms=9000,min=1)=>until(()=>{const a=[...document.images].filter(i=>{const r=i.getBoundingClientRect();return r.width>60&&r.height>60&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;});return a.length>=min&&a.every(i=>i.complete&&i.naturalWidth);},ms);
/* A page's opening film, held on its last frame. */
const endFrame=async sel=>{const v=await until(()=>[...document.querySelectorAll(sel)].find(x=>x.duration>0&&x.readyState>=2&&x.getBoundingClientRect().width>300),12000);if(!v)return;v.pause();v.currentTime=Math.max(0,v.duration-.05);await until(()=>!v.seeking&&v.readyState>=2,5000);};
const done=async()=>{K.sweep();window.scrollTo({top:0,left:0,behavior:'instant'});await nap(300);K.sweep();return {ok:1,hid:K.hidden.length};/* counts only: the caller looks for certain words in the answer */};
`;
const P={
 apple:{url:'https://www.apple.com/airpods-max/',js:`/* the strip that asks for another country, by where the visitor is */if(!K.more.length)K.more.push(()=>{for(const e of document.querySelectorAll('body aside,body>*,body>*>*')){const r=e.getBoundingClientRect();if(r.top<=2&&r.top>-5&&r.height>20&&r.height<200&&!e.matches('header,nav,main,script,style')&&/(ülkeyi veya bölgeyi|another country or region)/.test(e.innerText||'')){const x=[...e.querySelectorAll('button')].at(-1);if(x&&!K.shut){K.shut=1;x.click();}else if(K.shut>40)hide(e,'region');else K.shut++;}}});K.sweep();await nap(700);await endFrame('#welcome-hero-airpods-max,video');`},
 yt:{url:'https://www.youtube.com/@redbull/videos',js:`await until(()=>document.querySelectorAll('ytd-rich-item-renderer img[src]').length>5,12000);await pictures(9000,4);`},
 leica:{url:'https://leica-camera.com/en-US'},
 wiki:{url:'https://en.wikipedia.org/wiki/The_Great_Wave_off_Kanagawa'},
 cosmos:{url:'https://www.cosmos.so/explore',js:`await pictures(9000,4);`},
 te:{url:'https://teenage.engineering/products'},
 op1:{url:'https://teenage.engineering/products/op-1'},
};
module.exports={P,code:n=>`(async()=>{${HELP.replace('KEEP;',()=>JSON.stringify(P[n].keep||'')+';').replace('LOCKED',()=>String(!!P[n].locked))}\n${P[n].js||''}\nreturn await done();})()`};
