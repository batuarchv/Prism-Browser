/* The handbook's easter egg in Settings. Three clicks on the little pyramid: each throws its light further down the
   column, and where the third one lands a pen-drawn book comes up as if light had developed the ink. It then stays.
   prismHandbookEgg(logo, footer, {found, onFound, onOpen, label, words}) returns {remove()}.
   footer must be positioned (it is: .prefs-footer is absolute). Nothing in the layout moves. While the footer is not
   shown (a small panel that is not Settings) the pyramid does nothing. */
function prismHandbookEgg(logo,footer,{found=false,onFound=()=>{},onOpen=()=>{},label='Open the Prism Handbook',words='Oh. You found me.'}={}){
 // [path, stroke width] of the egg-book doodle; written here by scripts/handbook-doodles/draw-doodles.cjs.
 const INK=/*ink*/[["M31.6 16.5q-7.3 16.1-7.8 17.1M24.2 32.9q9.8 1 18.1 1.6M41.3 33.7q-9.1-16.6-10.1-18.6M15.7 6q19.2-.6 35.4-1.5M50.1 5.1q.8 18.9 .6 28.2q-.1 9.3 0 12.8M51 44.6q-18.5 1.1-34.5 1.8M16.7 45.7q0-18.1-.2-27.5q-.1-9.3-.1-12.9M15.8 6.2q-4.5-.5-5.4 2.6q-.9 3.2-1.1 8.5q-.2 5.4 0 11q.2 5.7 .5 11.2q.3 5.5 .9 8.5q.6 2.9 2.2 3.6q1.6 .6 4.1 .3M16.7 52.4q18.7-.9 36.7-1.8M52.8 50.8q.1-3 .2-5",2.3],["M13.5 49.3q19.7-.7 37.7-1.5M21.2 7.4q.4 18.6 .3 37.4",1.5],["M29.5 28.0h.1M35.0 28.0h.1",3]]/*end*/;
 const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches,NS='http://www.w3.org/2000/svg';
 const box=document.createElement('div');box.className='handbook-egg';
 const light=document.createElement('i');light.className='egg-light';light.setAttribute('aria-hidden','true');
 const button=document.createElement('button');button.type='button';button.hidden=!found;button.setAttribute('aria-label',label);
 const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','4 0 58 56');svg.setAttribute('aria-hidden','true');
 for(const[d,w]of INK){const p=document.createElementNS(NS,'path');p.setAttribute('d',d);p.setAttribute('stroke-width',w);svg.append(p);}
 const text=document.createElement('span');text.textContent=words;text.setAttribute('aria-hidden','true');
 button.append(svg,text);box.append(light,button);footer.append(box);
 let count=0,running=[];const play=(e,frames,o)=>{const a=e.animate(frames,o);running.push(a);return a;};
 function shine(part){
  const f=footer.getBoundingClientRect(),l=logo.getBoundingClientRect(),x=l.left+l.width*.56-f.left,y=l.top+l.height*.62-f.top;
  // It lands on the book: a little above the version lines, over the drawing.
  const whole=Math.max(60,-y-4),W=92,left=Math.max(0,x-W*.42),reach=whole*part,len=Math.max(90,Math.min(380,reach*.96));
  Object.assign(light.style,{left:left+'px',top:y+'px',width:W+'px',height:whole+'px'});light.style.setProperty('--at',x-left+'px');light.style.setProperty('--len',len+'px');light.style.setProperty('--fan',Math.min(20,2*Math.atan(30/whole)*180/Math.PI+ (1-part)*5).toFixed(2)+'deg');
  if(calm()){light.style.webkitMaskPosition=light.style.maskPosition=`0 ${reach-len}px`;play(light,[{opacity:0},{opacity:.5,offset:.4},{opacity:0}],{duration:500});return;}
  light.style.webkitMaskPosition=light.style.maskPosition='';
  const at=v=>({maskPosition:`0 ${v}px`,webkitMaskPosition:`0 ${v}px`});
  play(light,[{...at(-len*.8),opacity:0},{opacity:.9,offset:.14},{...at(reach-len*.99),opacity:.9,offset:.66,easing:'ease-in'},{...at(reach-len*.95),opacity:0}],{duration:380+300*part,easing:'cubic-bezier(.3,.5,.3,1)'});
  play(logo,[{transform:'none'},{transform:`rotate(${8+part*9}deg)`,offset:.3,easing:'ease-in-out'},{transform:'rotate(-3deg)',offset:.68,easing:'ease-in-out'},{transform:'none'}],{duration:420,easing:'ease-out'});}
 function appear(){button.hidden=false;if(calm()){play(button,[{opacity:0},{opacity:1}],{duration:220});return;}
  const wait=330;for(const p of svg.children){const n=Math.max(1,p.getTotalLength());play(p,[{strokeDasharray:`0 ${n}`,stroke:'#7fb4ec',opacity:.2},{opacity:1,offset:.3},{strokeDasharray:`${n*.5} ${n}`,stroke:'#4f86c9',offset:.8},{strokeDasharray:`${n} 0`}],{duration:520,delay:wait,fill:'backwards',easing:'ease-out'});}
  play(text,[{opacity:0,clipPath:'inset(-20% 100% -20% 0)'},{opacity:1,clipPath:'inset(-20% 0 -20% 0)'}],{duration:360,delay:wait+380,fill:'backwards',easing:'ease-out'});}
 function click(){if(!footer.offsetParent)return;for(const a of running)a.cancel();running=[];
  if(found){shine(1);if(!calm())play(svg,[{transform:'none'},{transform:'translateY(-4px) rotate(-5deg)',offset:.4},{transform:'none'}],{duration:320,delay:360,easing:'ease-out'});return;}
  count++;shine([.3,.62,1][Math.min(count,3)-1]);if(count>=3){found=true;appear();onFound();}}
 const open=()=>onOpen();
 logo.addEventListener('click',click);button.addEventListener('click',open);
 return{remove(){for(const a of running)a.cancel();logo.removeEventListener('click',click);box.remove();}};
}
// In the Settings window the pyramid beside "Settings" is the way in. Found once, the book stays above the version
// lines (settings.handbookFound). The two lines it says come from the main process, in the person's language.
if(typeof window!=='undefined'&&window.prism?.onState&&new URLSearchParams(location.search).get('tool')==='panel'){let egg=null,lang=null,found=false,asked='';
 window.prism.onState(async s=>{const prefs=document.getElementById('preferences'),logo=prefs?.querySelector('.prefs-title .settings-logo'),footer=prefs?.querySelector('.prefs-footer');if(!logo||!footer||!s?.settings)return;
  found=found||!!s.settings.handbookFound;const language=s.settings.language||'en';if(language===lang||language===asked)return;asked=language;
  let say={};try{say=await window.prism.action('handbook-words')||{};}catch{}if(asked!==language)return;lang=language;egg?.remove();
  egg=prismHandbookEgg(logo,footer,{found,label:say.label,words:say.words,onFound:()=>{found=true;window.prism.action('set-setting',{key:'handbookFound',value:true}).catch(()=>{});},
   onOpen:()=>{window.prism.action('handbook').catch(()=>{});if(typeof closePanel==='function')closePanel();}});});}
if(typeof module!=='undefined')module.exports={prismHandbookEgg};
