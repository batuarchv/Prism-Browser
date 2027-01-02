// The one small sound in Prism: glass seating in its rest, heard with the tick under the finger when the start page's
// prism is turned (prism-turn.js). It is worked out here from how a small piece of glass rings, not played from a file:
// a contact of a quarter of a millisecond wakes the glass's own few tones, which do not stand in any musical relation and
// are gone within 40 ms; the piece it sits in answers with one low, dull knock; and the glass touches once more, much
// softer, as real parts do. No chord, no echo, no tail. Six takes that differ a little, so turning never sounds like a loop.
(function(root){
 'use strict';
 // The tones of a small thick glass piece: pitch in Hz, how loud, how long until it has fallen to a third (s).
 const TONES=[[2310,.62,.0092],[3385,1,.0074],[4720,.55,.0049],[6140,.34,.0034],[8050,.16,.0021]],SEAT=[[365,.34,.0060],[690,.2,.0040]];
 const TAKES=6,LENGTH=.06;
 // A small random source that gives the same takes every time.
 const dice=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 function make(rate,take=0){const r=dice(take*7919+17),n=Math.round(rate*LENGTH),out=new Float32Array(n),near=(x,by)=>x*(1+(r()-.5)*2*by),size=near(1,.014);
  const touch=(at,loud,bright)=>{const wide=.00026/bright,from=Math.round(at*rate);
   for(const [list,own]of [[TONES,1],[SEAT,.9]])for(const [hz,a,t]of list){const f=hz*(own===1?size:1)*near(1,.003),amp=near(a,.13)*loud*own*(own===1&&hz>4000?bright:1),phase=(r()-.5)*.5,w=Math.PI*2*f/rate;
    // The contact has a width: tones much shorter than it are hardly woken, which keeps the top soft.
    const woken=Math.exp(-Math.pow(f*wide*.82,2));for(let i=from;i<n;i++){const s=(i-from)/rate,rise=s<wide?.5-.5*Math.cos(Math.PI*s/wide):1;out[i]+=amp*woken*rise*Math.exp(-s/t)*Math.sin(w*(i-from)+phase);}}
   // The contact itself: under 2 ms of very quiet, dulled noise.
   let low=0;for(let i=from;i<Math.min(n,from+rate*.0022);i++){const s=(i-from)/rate;low+=((r()*2-1)-low)*.42;out[i]+=low*.34*loud*Math.exp(-s/.00055)*Math.min(1,s/wide*2);}};
  touch(0,1,1);touch(near(.0078,.16),near(.17,.2),.8);
  let mean=0;for(const v of out)mean+=v;mean/=n;let top=0;const fade=Math.round(rate*.012);for(let i=0;i<n;i++){out[i]=(out[i]-mean)*Math.min(1,(n-1-i)/fade);top=Math.max(top,Math.abs(out[i]));}
  for(let i=0;i<n;i++)out[i]/=top||1;return out;}
 // How loud: a slow turn is barely there, a quick one a little clearer. Never more than a seventh of full.
 const level=speed=>.062+.07*Math.min(1,Math.max(0,(speed-1)/9));

 // ---- Playing
 const LAST=4000;let audio=null,takes=null,turn=0,off=0,allowed=true,lastAt=0;
 const wants=()=>allowed&&(typeof state==='undefined'||state?.settings?.tickSound!==false);
 // The sound card wakes when a hand takes the prism, so the first tick is on time, and goes back to sleep soon after.
 function ready(){clearTimeout(off);root.prism?.action?.('interface-sounds').then(on=>{allowed=on!==false;}).catch(()=>{});
  if(!wants()||!root.AudioContext)return;try{if(!audio){audio=new AudioContext({latencyHint:'interactive'});takes=Array.from({length:TAKES},(_,i)=>{const d=make(audio.sampleRate,i),b=audio.createBuffer(1,d.length,audio.sampleRate);b.copyToChannel(d,0);return b;});}
   if(audio.state!=='running')audio.resume().catch(()=>{});}catch{audio=null;}sleepLater();}
 // Opening the sound card stops the page for a moment the first time; done ahead of the first turn, nobody sees it.
 const warm=()=>{if(!audio)ready();};
 function sleepLater(){clearTimeout(off);off=setTimeout(()=>{if(audio?.state==='running')audio.suspend().catch(()=>{});},LAST);}
 // The tap and the sound are one thing: the tap waits for as long as the speakers are behind, if that is short enough to
 // matter. Wireless headphones are far behind; there the tap does not wait.
 const behind=()=>{const s=audio?.state==='running'?(audio.outputLatency||audio.baseLatency||0):0;return s>0&&s<.045?s*1000:0;};
 function play({speed=0}={}){const now=performance.now();if(now-lastAt<24)return;lastAt=now;const sound=wants()&&audio?.state==='running',late=sound?behind():0;
  if(sound){const s=audio.createBufferSource(),g=audio.createGain();let k=turn;turn=(turn+1+Math.floor(Math.random()*(TAKES-2)))%TAKES;s.buffer=takes[k];g.gain.value=level(speed);s.connect(g).connect(audio.destination);s.start();sleepLater();}
  const tap=()=>root.prism?.action?.('haptic').catch?.(()=>{});if(late>3)setTimeout(tap,late);else tap();}

 const api={make,level,TAKES,LENGTH,play,ready,warm,stats:()=>({state:audio?.state||'none',takes:takes?.length||0,turn,allowed})};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PrismTick=api;
})(typeof window!=='undefined'?window:globalThis);
