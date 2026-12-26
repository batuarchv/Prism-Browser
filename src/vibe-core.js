'use strict';
// Vibe (0.71): what a picture looks and feels like, in numbers Prism can compare without sending anything anywhere.
// Used by the board window (it reads the pixels of a picture it already shows) and by the browser (inspo.cjs: groups,
// "fits this board", pictures with the same vibe on open tabs). It runs in both places, so it has no dependencies.
//
// A picture's vibe is made of:
//  • its main colours with their share (palette) and a 15-bin hue/lightness histogram,
//  • its tone: how light, how colourful and how warm it is overall (CIE Lab),
//  • a 64-bit difference hash (shape at a glance),
//  • on a Mac, Apple Vision's labels ("plant", "poster"…) and feature print (a 768-number fingerprint of what is in it).
// vibeDistance() mixes them into one number from 0 (same vibe) to 1 (nothing alike). Groups come from average-linkage
// clustering of those distances (nearest-neighbour chain, so a few hundred pictures take milliseconds).
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.VibeCore=api;})(typeof self!=='undefined'?self:this,function(){

// ---- colour ---------------------------------------------------------------------------------------------------------
function rgbOf(hex){const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||''));if(!m)return null;const n=parseInt(m[1],16);return [n>>16&255,n>>8&255,n&255];}
const hexOf=c=>'#'+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
function lab(rgb){const lin=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);};const [r,g,b]=rgb.map(lin);
 const x=(r*.4124+g*.3576+b*.1805)/.95047,y=r*.2126+g*.7152+b*.0722,z=(r*.0193+g*.1192+b*.9505)/1.08883;
 const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;const fx=f(x),fy=f(y),fz=f(z);return [116*fy-16,500*(fx-fy),200*(fy-fz)];}
function labToHex([L,A,B]){const fy=(L+16)/116,fx=fy+A/500,fz=fy-B/200;const inv=t=>t*t*t>.008856?t*t*t:(t-16/116)/7.787;
 const x=inv(fx)*.95047,y=inv(fy),z=inv(fz)*1.08883;const gam=v=>255*(v<=.0031308?12.92*v:1.055*Math.pow(Math.max(0,v),1/2.4)-.055);
 return hexOf([gam(x*3.2406+y*-1.5372+z*-.4986),gam(x*-.9689+y*1.8758+z*.0415),gam(x*.0557+y*-.204+z*1.057)]);}
const deltaE=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

// ---- reading pixels -------------------------------------------------------------------------------------------------
// data: RGBA (or BGRA with bgra:true) pixels of the picture drawn at size×size; small: the same picture at 9×8 for the
// hash. Returns {colors:[{hex,w}], fp:{hist,hash}} — the shape references.cjs keeps.
function analysePixels(data,{small=null,bgra=false}={}){const R=bgra?2:0,B=bgra?0:2;
 const buckets=new Map(),hist=new Array(15).fill(0);let n=0;
 for(let p=0;p<data.length;p+=4){if(data[p+3]<128)continue;const r=data[p+R],g=data[p+1],b=data[p+B];n++;const k=(r>>4)<<8|(g>>4)<<4|(b>>4);const e=buckets.get(k)||[0,0,0,0];e[0]+=r;e[1]+=g;e[2]+=b;e[3]++;buckets.set(k,e);
  const max=Math.max(r,g,b)/255,min=Math.min(r,g,b)/255,l=(max+min)/2,s=max===min?0:(max-min)/(1-Math.abs(2*l-1));
  if(s<.2||l<.08||l>.95)hist[12+(l<.33?0:l<.7?1:2)]++;else{const Rr=r/255,G=g/255,Bb=b/255,dd=max-min;let h=max===Rr?((G-Bb)/dd)%6:max===G?(Bb-Rr)/dd+2:(Rr-G)/dd+4;h=(h*60+360)%360;hist[Math.floor(h/30)%12]++;}}
 const groups=[];for(const e of [...buckets.values()].sort((a,b)=>b[3]-a[3])){const col=[e[0]/e[3],e[1]/e[3],e[2]/e[3]];const g=groups.find(q=>Math.hypot(q.c[0]-col[0],q.c[1]-col[1],q.c[2]-col[2])<42);
  if(g){const t2=g.n+e[3];g.c=g.c.map((v,i)=>(v*g.n+col[i]*e[3])/t2);g.n=t2;}else groups.push({c:col,n:e[3]});}
 const colors=groups.sort((a,b)=>b.n-a.n).slice(0,5).map(q=>({hex:hexOf(q.c),w:+(q.n/(n||1)).toFixed(3)}));
 let hash='';if(small&&small.length>=9*8*4){let bits='';const lum=a=>small[a+R]*.3+small[a+1]*.59+small[a+B]*.11;
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){const a=(y*9+x)*4;bits+=lum(a)<lum(a+4)?'1':'0';}for(let k=0;k<64;k+=4)hash+=parseInt(bits.slice(k,k+4),2).toString(16);}
 return {colors,fp:{hist:hist.map(v=>+(v/(n||1)).toFixed(4)),hash}};}

// ---- tone -----------------------------------------------------------------------------------------------------------
// Light (0–100), colourful (chroma, 0–~100) and warm (−1 cool … +1 warm) for a palette, weighted by share.
function tone(colors){let L=0,C=0,W=0,s=0;for(const c of colors||[]){const rgb=rgbOf(c.hex);if(!rgb)continue;const w=Number.isFinite(c.w)&&c.w>0?c.w:.2;const [l,a,b]=lab(rgb);const ch=Math.hypot(a,b);
  L+=l*w;C+=ch*w;W+=(ch>6?Math.cos((Math.atan2(b,a)-Math.PI/4)):0)*Math.min(1,ch/40)*w;s+=w;}
 return s?{l:L/s,c:C/s,warm:W/s}:null;}

// ---- distance -------------------------------------------------------------------------------------------------------
// The palette of one picture against another: how far each colour is from the nearest colour of the other, by share,
// both ways (a cheap stand-in for earth mover's distance). 0 = same colours, 1 = ΔE 60 or more apart.
const labPalette=list=>(list||[]).map(c=>({l:rgbOf(c.hex)&&lab(rgbOf(c.hex)),w:c.w>0?c.w:.2})).filter(c=>c.l);
function paletteDistance(a,b,pa=null,pb=null){const A=pa||labPalette(a),Bv=pb||labPalette(b);
 if(!A.length||!Bv.length)return null;const one=(x,y)=>{let s=0,w=0;for(const p of x){let m=Infinity;for(const q of y)m=Math.min(m,deltaE(p.l,q.l));s+=Math.min(1,m/60)*p.w;w+=p.w;}return w?s/w:1;};
 return (one(A,Bv)+one(Bv,A))/2;}
function histDistance(a,b){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return null;let s=0;for(let i=0;i<a.length;i++)s+=Math.min(a[i]||0,b[i]||0);return Math.max(0,1-s);}
function hamming(a,b){if(!/^[0-9a-f]{16}$/.test(a||'')||!/^[0-9a-f]{16}$/.test(b||''))return null;let n=0;for(let i=0;i<16;i++){let x=parseInt(a[i],16)^parseInt(b[i],16);while(x){n+=x&1;x>>=1;}}return n;}
// Labels Vision gives almost every photo; they say little about the vibe.
const PLAIN=new Set(['structure','material','adult','people','outdoor','indoor','sky','document','text','art','illustration','screenshot','wood_processed','textile','consumer_electronics','machine','container']);
function labelDistance(a,b){const ma=new Map(),mb=new Map();for(const l of a||[])if(!PLAIN.has(l.t))ma.set(l.t,Math.max(ma.get(l.t)||0,l.c||.5));for(const l of b||[])if(!PLAIN.has(l.t))mb.set(l.t,Math.max(mb.get(l.t)||0,l.c||.5));
 if(!ma.size||!mb.size)return null;let inter=0,uni=0;for(const [k,v] of ma){const w=mb.get(k)||0;inter+=Math.min(v,w);uni+=Math.max(v,w);}for(const [k,w] of mb)if(!ma.has(k))uni+=w;return uni?1-inter/uni:null;}
function vectorDistance(a,b){if(!a||!b||a.length!==b.length||!a.length)return null;let s=0;for(let i=0;i<a.length;i++){const d=a[i]-b[i];s+=d*d;}return Math.sqrt(s);}
function toneDistance(a,b){if(!a||!b)return null;return Math.min(1,(Math.abs(a.l-b.l)/50+Math.abs(a.c-b.c)/45+Math.abs(a.warm-b.warm)/1.2)/2.2);}
// x and y: {colors, fp:{hist,hash}, labels:[{t,c}], print:Float32Array|null, tone?}. Feature prints from Apple Vision
// (same revision, same length) carry most weight: they know a botanical drawing from a photo of a leaf. Without them,
// colour and tone lead, which is what "vibe" mostly is on a moodboard anyway.
function vibeDistance(x,y){const parts=[];const add=(d,w)=>{if(d!==null&&Number.isFinite(d))parts.push([Math.max(0,Math.min(1,d)),w]);};
 const v=vectorDistance(x.print,y.print);const deep=v!==null;if(deep)add(v/1.1,.42);
 add(paletteDistance(x.colors,y.colors,x.pal,y.pal),deep?.22:.34);add(toneDistance(x.tone||tone(x.colors),y.tone||tone(y.colors)),deep?.12:.2);
 add(labelDistance(x.labels,y.labels),deep?.14:.22);add(histDistance(x.fp?.hist,y.fp?.hist),deep?.06:.14);
 if(!deep){const h=hamming(x.fp?.hash,y.fp?.hash);if(h!==null)add(h/40,.06);}
 if(!parts.length)return 1;const w=parts.reduce((s,p)=>s+p[1],0);return parts.reduce((s,p)=>s+p[0]*p[1],0)/w;}
// Prepared copies keep the Lab maths out of the inner loops.
function prepare(r){return {id:r.id,colors:r.colors||[],pal:labPalette(r.colors),fp:r.fp||null,labels:r.labels||[],print:r.print||null,tone:tone(r.colors),utility:!!r.utility,at:r.at||0,aesthetic:Number.isFinite(r.aesthetic)?r.aesthetic:null};}

// ---- groups ---------------------------------------------------------------------------------------------------------
function matrix(list,dist=vibeDistance){const n=list.length,m=new Float32Array(n*n);for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const d=dist(list[i],list[j]);m[i*n+j]=d;m[j*n+i]=d;}return m;}
// Average linkage with the nearest-neighbour chain: returns every merge [a,b,height].
function linkage(m,n){const size=new Array(n).fill(1),alive=new Uint8Array(n).fill(1),merges=[],chain=[];let left=n;const d=(i,j)=>m[i*n+j];
 while(left>1){if(!chain.length){for(let i=0;i<n;i++)if(alive[i]){chain.push(i);break;}}
  const a=chain[chain.length-1],prev=chain.length>1?chain[chain.length-2]:-1;let b=-1,best=Infinity;
  for(let k=0;k<n;k++){if(!alive[k]||k===a)continue;const v=d(a,k);if(v<best||(v===best&&k===prev)){best=v;b=k;}}
  if(b===prev){chain.pop();chain.pop();merges.push([a,b,best]);const sa=size[a],sb=size[b];
   for(let k=0;k<n;k++){if(!alive[k]||k===a||k===b)continue;const v=(sa*d(a,k)+sb*d(b,k))/(sa+sb);m[a*n+k]=v;m[k*n+a]=v;}
   size[a]=sa+sb;alive[b]=0;left--;}
  else chain.push(b);}
 return merges.sort((x,y)=>x[2]-y[2]);}
function cut(merges,n,height){const parent=[...Array(n).keys()];const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 for(const [a,b,h] of merges){if(h>height)break;parent[find(b)]=find(a);}const out=new Map();for(let i=0;i<n;i++){const r=find(i);if(!out.has(r))out.set(r,[]);out.get(r).push(i);}return [...out.values()];}
// Groups among pictures: list of {id,…} → [{ids, cohesion}] best first. A group needs minSize pictures and must hang
// together (its average inner distance under the cut). The cut is chosen per collection: tight enough that no group
// swallows most of it, loose enough that most pictures find a group.
function groups(items,{minSize=4,max=8,dist=vibeDistance}={}){const list=items.map(prepare).filter(r=>!r.utility);const n=list.length;if(n<minSize)return [];
 const base=matrix(list,dist),m=Float32Array.from(base),merges=linkage(m,n);const heights=merges.map(x=>x[2]);
 const q=p=>heights[Math.min(heights.length-1,Math.floor(p*heights.length))]||0;let bestCut=null,bestScore=-Infinity;
 for(const h of [...new Set([.2,.24,.28,.32,.36,q(.5),q(.6),q(.7)].map(v=>+Math.max(.14,Math.min(.46,v)).toFixed(3)))]){const parts=cut(merges,n,h).filter(g=>g.length>=minSize);
  const covered=parts.reduce((s,g)=>s+g.length,0),biggest=parts.reduce((s,g)=>Math.max(s,g.length),0);if(!parts.length)continue;
  const score=covered/n*(parts.length>1?1:.55)-(biggest>n*.6&&n>=minSize*3?.6:0)-parts.length*.015;if(score>bestScore){bestScore=score;bestCut=parts;}}
 if(!bestCut)return [];
 const inner=g=>{if(g.length<2)return 0;let s=0,c=0;for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++){s+=base[g[i]*n+g[j]];c++;}return s/c;};
 // The centre of a group (smallest total distance) leads its cover.
 const centre=g=>g.map(i=>[i,g.reduce((s,j)=>s+base[i*n+j],0)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
 return bestCut.map(g=>({ids:centre(g).map(i=>list[i].id),cohesion:+inner(g).toFixed(3)})).filter(g=>g.cohesion<.5).sort((a,b)=>(b.ids.length*(1-b.cohesion))-(a.ids.length*(1-a.cohesion))).slice(0,max);}

// ---- fitting a board ------------------------------------------------------------------------------------------------
// How well a picture fits a set of pictures: the mean of its three closest distances, so a board with two moods (say,
// botanical drawings and sage-green interiors) still welcomes either. Lower is better.
function fit(candidate,members,{k=3,dist=vibeDistance}={}){const c=candidate.tone!==undefined&&'print' in candidate?candidate:prepare(candidate);if(!members.length)return 1;
 const ds=members.map(m=>dist(c,m)).sort((a,b)=>a-b);const take=ds.slice(0,Math.min(k,ds.length));return take.reduce((s,v)=>s+v,0)/take.length;}
// Candidates ranked for a board; keeps only real fits (under limit) and leaves pictures already on it out.
function fits(candidates,members,{limit=.34,max=24,dist=vibeDistance}={}){const mem=members.map(prepare),have=new Set(mem.map(m=>m.id));
 return candidates.filter(c=>!have.has(c.id)).map(c=>{const p=prepare(c);return {id:c.id,score:+fit(p,mem,{dist}).toFixed(3)};}).filter(x=>x.score<=limit).sort((a,b)=>a.score-b.score).slice(0,max);}

// ---- a board's spectrum ---------------------------------------------------------------------------------------------
// Its colours: every picture's palette pooled and clustered in Lab (weighted k-means), most present first, with
// near-duplicates merged. Notes and swatches count too when given as colours.
function palette(colorLists,k=6){const pts=[];for(const list of colorLists)for(const c of list||[]){const rgb=rgbOf(c.hex);if(rgb)pts.push({l:lab(rgb),w:c.w>0?c.w:.2});}
 if(!pts.length)return [];const K=Math.min(k,pts.length);pts.sort((a,b)=>b.w-a.w);
 // Farthest-point start: the heaviest colour, then each next one farthest from those taken.
 const cs=[pts[0].l.slice()];while(cs.length<K){let far=null,fd=-1;for(const p of pts){const d=Math.min(...cs.map(c=>deltaE(c,p.l)))*Math.sqrt(p.w);if(d>fd){fd=d;far=p;}}cs.push(far.l.slice());}
 let wsum=new Array(K).fill(0);for(let it=0;it<12;it++){const acc=cs.map(()=>[0,0,0]);wsum=new Array(K).fill(0);
  for(const p of pts){let bi=0,bd=Infinity;cs.forEach((c,i)=>{const d=deltaE(c,p.l);if(d<bd){bd=d;bi=i;}});acc[bi][0]+=p.l[0]*p.w;acc[bi][1]+=p.l[1]*p.w;acc[bi][2]+=p.l[2]*p.w;wsum[bi]+=p.w;}
  cs.forEach((c,i)=>{if(wsum[i]>0)cs[i]=acc[i].map(v=>v/wsum[i]);});}
 const total=wsum.reduce((s,v)=>s+v,0)||1;const out=[];for(const i of cs.map((_,i)=>i).sort((a,b)=>wsum[b]-wsum[a])){if(wsum[i]<=0)continue;if(out.some(o=>deltaE(o.l,cs[i])<10)){continue;}out.push({l:cs[i],w:wsum[i]/total});}
 return out.map(o=>({hex:labToHex(o.l),w:+o.w.toFixed(3)}));}

// ---- words ----------------------------------------------------------------------------------------------------------
// What a group is about, for naming it when Apple Intelligence isn't there (and as the facts it names from): the labels
// most of its pictures share, its main colour families and its tone.
function family(hex){const rgb=rgbOf(hex);if(!rgb)return '';const r=rgb[0]/255,g=rgb[1]/255,b=rgb[2]/255,max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2,d=max-min,s=d?d/(1-Math.abs(2*l-1)):0;
 let h=0;if(d){h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;}
 if(l<.13)return 'black';if(l>.92&&s<.5)return 'white';if(s<.12)return 'gray';if(l>.72&&s<.7&&h>=20&&h<70)return 'beige';
 if(h<15||h>=345)return l>.72?'pink':'red';if(h<40)return l<.38?'brown':'orange';if(h<68)return l<.35?'brown':'yellow';if(h<165)return 'green';if(h<195)return 'teal';if(h<255)return l<.3?'navy':'blue';if(h<290)return 'purple';return l<.45?'purple':'pink';}
function facts(items){const labels=new Map(),fams=new Map();let n=0;for(const r of items){n++;const seen=new Set();for(const l of r.labels||[]){if(PLAIN.has(l.t)||seen.has(l.t))continue;seen.add(l.t);labels.set(l.t,(labels.get(l.t)||0)+(l.c||.5));}
  for(const c of r.colors||[]){const f=family(c.hex);if(f)fams.set(f,(fams.get(f)||0)+(c.w||.2));}}
 const t=tone(items.flatMap(r=>r.colors||[]).map(c=>({hex:c.hex,w:c.w/(n||1)})));
 const mood=[];if(t){if(t.l>70)mood.push('light');else if(t.l<35)mood.push('dark');if(t.c<14)mood.push('muted');else if(t.c>40)mood.push('vivid');if(t.warm>.25)mood.push('warm');else if(t.warm<-.2)mood.push('cool');}
 return {labels:[...labels].sort((a,b)=>b[1]-a[1]).filter(([,v])=>v>=Math.max(.6,n*.18)).slice(0,6).map(([k])=>k.replace(/_/g,' ')),colors:[...fams].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k])=>k),mood,count:n};}

return {rgbOf,hexOf,lab,labToHex,deltaE,analysePixels,tone,paletteDistance,histDistance,hamming,labelDistance,vectorDistance,toneDistance,vibeDistance,prepare,matrix,linkage,cut,groups,fit,fits,palette,family,facts,PLAIN};
});
