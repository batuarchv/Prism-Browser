// Tempo and key (0.70): finds the BPM and the musical key of a few seconds of sound, entirely on this Mac. Prism hears
// the playing tab through tab audio capture (listen.html), so nothing is sent anywhere and the site is never touched.
// Tempo: an onset curve from the log-spectral flux, its autocorrelation weighed towards common tempos (a log-normal
// prior around 120 BPM) with half and double tempos compared, then refined between lags. Key: a chroma profile of the
// whole stretch (every spectrum bin from A1 to C7 folded into its pitch class) matched against the 24 major and minor
// key profiles of Temperley, Kostka and Payne. Both come with a confidence from 0 to 1, so a guess can say it is unsure.
// Works in Node (tests) and in a page (window.prismTempo).
(function(root){
 'use strict';
 const NAMES=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
 const MINOR_NAMES=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','B♭','B'];
 // Camelot wheel numbers (DJ notation): major keys are B, minor keys A.
 const CAMELOT_MAJOR=[8,3,10,5,12,7,2,9,4,11,6,1],CAMELOT_MINOR=[5,12,7,2,9,4,11,6,1,8,3,10];
 const MAJOR_PROFILE=[.748,.060,.488,.082,.670,.460,.096,.715,.104,.366,.057,.400];
 const MINOR_PROFILE=[.712,.084,.474,.618,.049,.460,.105,.747,.404,.067,.133,.330];

 // In-place radix-2 FFT on separate real and imaginary arrays (length a power of two).
 function fft(re,im){const n=re.length;
  for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  for(let len=2;len<=n;len<<=1){const ang=-2*Math.PI/len,wr=Math.cos(ang),wi=Math.sin(ang),half=len>>1;
   for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<half;k++){const a=i+k,b=a+half,xr=re[b]*cr-im[b]*ci,xi=re[b]*ci+im[b]*cr;re[b]=re[a]-xr;im[b]=im[a]-xi;re[a]+=xr;im[a]+=xi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;}}}}
 const hann=n=>{const w=new Float32Array(n);for(let i=0;i<n;i++)w[i]=.5-.5*Math.cos(2*Math.PI*i/n);return w;};
 // Magnitude spectra of frames of size n every hop samples; calls each(mags,frameIndex).
 function frames(samples,n,hop,each){const w=hann(n),re=new Float64Array(n),im=new Float64Array(n),mags=new Float32Array(n/2+1);let index=0;
  for(let start=0;start+n<=samples.length;start+=hop,index++){for(let i=0;i<n;i++){re[i]=samples[start+i]*w[i];im[i]=0;}fft(re,im);for(let k=0;k<=n/2;k++)mags[k]=Math.hypot(re[k],im[k]);each(mags,index);}
  return index;}
 // Averages blocks of samples down to about 11 kHz, which keeps everything tempo and key need.
 function downsample(samples,rate){const factor=Math.max(1,Math.floor(rate/11025));if(factor===1)return {samples:Float32Array.from(samples),rate};
  const out=new Float32Array(Math.floor(samples.length/factor));for(let i=0;i<out.length;i++){let s=0;for(let j=0;j<factor;j++)s+=samples[i*factor+j];out[i]=s/factor;}return {samples:out,rate:rate/factor};}
 const rms=samples=>{let s=0;for(let i=0;i<samples.length;i++)s+=samples[i]*samples[i];return Math.sqrt(s/Math.max(1,samples.length));};

 // Two onset curves from one pass: the whole spectrum (every attack) and the low end under 200 Hz (kick and bass).
 function onsets(samples,rate){const n=1024,hop=128,bins=Math.min(n/2,Math.ceil(5000/rate*n)),lowBins=Math.max(2,Math.ceil(200/rate*n));let prev=null;const full=[],low=[];
  frames(samples,n,hop,mags=>{const now=new Float32Array(bins);let flux=0,lowFlux=0;for(let k=1;k<bins;k++){now[k]=Math.log1p(100*mags[k]);if(prev){const d=now[k]-prev[k];if(d>0){flux+=d;if(k<lowBins)lowFlux+=d;}}}full.push(prev?flux:0);low.push(prev?lowFlux:0);prev=now;});
  // Take away the slowly moving level (half a second) so only the attacks are left.
  const fps=rate/hop,span=Math.max(1,Math.round(fps*.25));
  const clean=curve=>{const out=new Float32Array(curve.length);for(let i=0;i<curve.length;i++){let s=0,c=0;for(let j=Math.max(0,i-span);j<=Math.min(curve.length-1,i+span);j++){s+=curve[j];c++;}out[i]=Math.max(0,curve[i]-s/c);}return out;};
  return {curve:clean(full),low:clean(low),fps};}
 // Normalised autocorrelation (1 at lag 0) up to maxLag, read between whole lags too.
 function autocorrelation(curve,maxLag){const mean=curve.reduce((a,b)=>a+b,0)/curve.length,x=curve.map(v=>v-mean),acf=new Float32Array(maxLag+2);
  for(let lag=0;lag<=maxLag+1&&lag<x.length;lag++){let s=0;for(let i=lag;i<x.length;i++)s+=x[i]*x[i-lag];acf[lag]=s/(x.length-lag);}
  const zero=acf[0]||1;for(let i=0;i<acf.length;i++)acf[i]/=zero;
  const at=lag=>{const i=Math.floor(lag),f=lag-i;return i+1<acf.length?acf[i]*(1-f)+acf[i+1]*f:0;};return {acf,at,ok:curve.some(v=>v>0)};}
 function tempo(samples,rate){const {curve,low,fps}=onsets(samples,rate);if(curve.length<fps*4)return null;
  const lagFor=bpm=>60*fps/bpm,minLag=Math.floor(lagFor(240)),maxLag=Math.min(curve.length-1,Math.ceil(lagFor(30)));
  const full=autocorrelation(curve,maxLag),bass=autocorrelation(low,maxLag);if(!full.ok)return null;const {acf,at}=full;
  // Each lag scores its own beat, a little of its double and of its half (a steady beat repeats and divides), weighed
  // by how common the tempo is.
  const prior=bpm=>Math.exp(-.5*Math.pow(Math.log2(bpm/120)/.9,2));
  const score=(lag,bpm)=>(Math.max(0,acf[lag])+.3*Math.max(0,at(lag*2))+.3*Math.max(0,at(lag/2)))*prior(bpm);
  let best=-Infinity,bestLag=0;
  for(let lag=minLag;lag<=maxLag;lag++){const bpm=60*fps/lag;if(bpm<60||bpm>200)continue;const s=score(lag,bpm);if(s>best){best=s;bestLag=lag;}}
  if(!bestLag||best<=0)return null;
  // Half or double? The beat is the quickest pulse the kick and bass keep: they rarely land on the half beats.
  if(bass.ok){const level=lag=>Math.max(0,bass.at(lag)),here=level(bestLag),quick=bestLag/2,slow=bestLag*2;
   if(60*fps/quick<=200&&level(quick)>=Math.max(.35,here*.75))bestLag=Math.round(quick);
   else if(60*fps/slow>=60&&here<.2&&level(slow)>=Math.max(.35,here*2.5))bestLag=Math.round(slow);}
  // A longer look: the beat should line up across the whole stretch, which narrows the tempo to a tenth of a BPM.
  const rough=60*fps/bestLag;let bpm=rough,fineScore=-Infinity;
  for(let b=rough*.97;b<=rough*1.03;b+=.05){const lag=60*fps/b;let s=0,count=0;for(let k=1;k*lag<curve.length-1&&k<=16;k++){s+=at(k*lag);count++;}s/=count||1;if(s>fineScore){fineScore=s;bpm=b;}}
  // How sure: the beat's own correlation against what noise of this length would show by chance.
  const floor=3/Math.sqrt(curve.length),strength=Math.max(0,at(60*fps/bpm));if(strength<floor*1.3)return null;
  const confidence=Math.max(0,Math.min(1,(strength-floor)/.3));
  return {bpm:Math.round(bpm*10)/10,confidence:Math.round(confidence*100)/100};}

 function chroma(samples,rate){const n=4096,hop=2048,map=new Int8Array(n/2+1).fill(-1),weight=new Float32Array(n/2+1);
  for(let k=1;k<=n/2;k++){const f=k*rate/n;if(f<55||f>2100)continue;const midi=69+12*Math.log2(f/440),pc=((Math.round(midi)%12)+12)%12,off=Math.abs(midi-Math.round(midi));map[k]=pc;weight[k]=Math.max(0,1-2*off);}
  const total=new Float64Array(12);
  frames(samples,n,hop,mags=>{const c=new Float64Array(12);let peak=0;for(let k=1;k<=n/2;k++)if(map[k]>=0){const v=mags[k]*weight[k];c[map[k]]+=v*v;}for(let i=0;i<12;i++){c[i]=Math.sqrt(c[i]);if(c[i]>peak)peak=c[i];}if(peak>0)for(let i=0;i<12;i++)total[i]+=c[i]/peak;});
  return total;}
 const corr=(a,b)=>{const ma=a.reduce((s,v)=>s+v,0)/a.length,mb=b.reduce((s,v)=>s+v,0)/b.length;let n=0,da=0,db=0;for(let i=0;i<a.length;i++){n+=(a[i]-ma)*(b[i]-mb);da+=(a[i]-ma)**2;db+=(b[i]-mb)**2;}return da&&db?n/Math.sqrt(da*db):0;};
 function key(samples,rate){const c=chroma(samples,rate);if(!c.some(v=>v>0))return null;const scores=[];
  for(let tonic=0;tonic<12;tonic++){const rot=p=>p.map((_,i)=>p[(i-tonic+12)%12]);scores.push({tonic,mode:'major',r:corr(c,rot(MAJOR_PROFILE))},{tonic,mode:'minor',r:corr(c,rot(MINOR_PROFILE))});}
  scores.sort((a,b)=>b.r-a.r);const top=scores[0],next=scores[1];
  // How sure: a clear key stands out from its neighbours and the notes are far from even (noise has no key).
  const mean=c.reduce((x,y)=>x+y,0)/12,spread=Math.sqrt(c.reduce((x,y)=>x+(y-mean)**2,0)/12)/(mean||1);if(top.r<.3||spread<.12)return null;
  const name=top.mode==='major'?NAMES[top.tonic]:MINOR_NAMES[top.tonic],camelot=(top.mode==='major'?CAMELOT_MAJOR:CAMELOT_MINOR)[top.tonic]+(top.mode==='major'?'B':'A');
  return {tonic:top.tonic,mode:top.mode,name,camelot,confidence:Math.round(Math.max(0,Math.min(1,(top.r-.3)/.5))*Math.max(0,Math.min(1,(top.r-next.r)*8+.2))*Math.min(1,spread/.4)*100)/100};}

 // samples: mono Float32Array at any rate. Returns null for silence or too little sound.
 function analyse(input,rate){if(!input||input.length<rate*4)return null;const {samples,rate:r}=downsample(input,rate);if(rms(samples)<1e-4)return null;
  const peak=samples.reduce((m,v)=>Math.max(m,Math.abs(v)),0)||1;for(let i=0;i<samples.length;i++)samples[i]/=peak;
  return {tempo:tempo(samples,r),key:key(samples,r),seconds:Math.round(samples.length/r)};}
 const api={analyse,tempo,key,chroma,fft,downsample,NAMES,MINOR_NAMES};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.prismTempo=api;
})(typeof window!=='undefined'?window:globalThis);
