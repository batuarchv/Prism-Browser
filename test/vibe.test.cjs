// Vibe (0.71): pixels → palette and hash, distance, groups, fits and a board's spectrum.
const test=require('node:test'),assert=require('node:assert/strict');
const V=require('../src/vibe-core.js');

// A fake picture: two colour areas in RGBA at 48×48 plus a 9×8 copy for the hash.
function pixels(a,b,share=.7,{bgra=false}={}){const N=48,d=new Uint8Array(N*N*4),A=V.rgbOf(a),B=V.rgbOf(b);
 for(let i=0;i<N*N;i++){const c=(i%N)/N<share?A:B;const p=i*4;if(bgra){d[p]=c[2];d[p+1]=c[1];d[p+2]=c[0];}else{d[p]=c[0];d[p+1]=c[1];d[p+2]=c[2];}d[p+3]=255;}
 const s=new Uint8Array(9*8*4);for(let i=0;i<72;i++){const c=(i%9)/9<share?A:B;s.set(bgra?[c[2],c[1],c[0],255]:[...c,255],i*4);}return {d,s};}
// Pictures in three moods, with a little jitter so no two are the same.
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const jitter=hex=>V.hexOf(V.rgbOf(hex).map(v=>v+(rnd()-.5)*28));
function pic(id,a,b,labels){const {d,s}=pixels(jitter(a),jitter(b),.55+rnd()*.3);return {id,...V.analysePixels(d,{small:s}),labels:labels.map(t=>({t,c:.6+rnd()*.3})),at:Date.now()};}
const warm=Array.from({length:7},(_,i)=>pic('warm'+i,'#d9774a','#f2d6a2',['sunset','desert']));
const green=Array.from({length:6},(_,i)=>pic('green'+i,'#2f6b3a','#dfe8d2',['plant','leaf']));
const night=Array.from({length:5},(_,i)=>pic('night'+i,'#141a33','#3d4f9a',['city','night_sky']));

test('pixels give the palette, histogram and hash the archive keeps, in RGBA and BGRA alike',()=>{
 const {d,s}=pixels('#ff0000','#0000ff',.75),a=V.analysePixels(d,{small:s});
 assert.equal(a.colors[0].hex,'#ff0000');assert.ok(Math.abs(a.colors[0].w-.75)<.03);assert.equal(a.fp.hist.length,15);assert.match(a.fp.hash,/^[0-9a-f]{16}$/);
 const b=pixels('#ff0000','#0000ff',.75,{bgra:true}),c=V.analysePixels(b.d,{small:b.s,bgra:true});assert.deepEqual(c,a);
});
test('tone reads light, colourful and warm',()=>{
 const t1=V.tone([{hex:'#f2d6a2',w:.6},{hex:'#d9774a',w:.4}]),t2=V.tone([{hex:'#141a33',w:.7},{hex:'#3d4f9a',w:.3}]);
 assert.ok(t1.l>t2.l);assert.ok(t1.warm>.2);assert.ok(t2.warm<0);
});
test('same vibe is close, different vibe is far',()=>{
 const same=V.vibeDistance(V.prepare(warm[0]),V.prepare(warm[1])),other=V.vibeDistance(V.prepare(warm[0]),V.prepare(night[0]));
 assert.ok(same<.2,'same '+same);assert.ok(other>.5,'other '+other);
 // A Vision feature print, when both have one, leads.
 const p=n=>Float32Array.from({length:8},(_,i)=>i===n?1:0);assert.ok(V.vibeDistance(V.prepare({...warm[0],print:p(1)}),V.prepare({...warm[1],print:p(2)}))>same);
});
test('groups find the three moods, centre first, and ignore screenshots',()=>{
 const shot={...pic('shot','#ffffff','#eeeeee',['screenshot']),utility:true};const gs=V.groups([...warm,...green,...night,shot].sort(()=>rnd()-.5));
 assert.equal(gs.length,3);const sets=gs.map(g=>g.ids.map(x=>x.replace(/\d+$/,'')));for(const s of sets)assert.equal(new Set(s).size,1,s.join());
 assert.deepEqual(gs.map(g=>g.ids.length).sort(),[5,6,7]);assert.ok(!gs.some(g=>g.ids.includes('shot')));
 assert.deepEqual(V.groups(warm.slice(0,3)),[],'too few for a group');
});
test('fits rank pictures for a board and keep the rest out',()=>{
 const f=V.fits([...green,...night,warm[6]],warm.slice(0,5));assert.deepEqual(f.map(x=>x.id),['warm6']);
 // A board with two moods welcomes either.
 const mixed=[...warm.slice(0,3),...green.slice(0,3)];assert.ok(V.fit(V.prepare(green[5]),mixed.map(V.prepare))<.2);
});
test('a board’s spectrum: main colours, most present first, no near-twins',()=>{
 const pal=V.palette([...warm,...green].map(r=>r.colors),6);assert.ok(pal.length>=3&&pal.length<=6);
 const fams=pal.map(c=>V.family(c.hex));assert.ok(fams.includes('green'));assert.ok(fams.some(f=>['orange','beige'].includes(f)));
 for(let i=0;i<pal.length;i++)for(let j=i+1;j<pal.length;j++)assert.ok(V.deltaE(V.lab(V.rgbOf(pal[i].hex)),V.lab(V.rgbOf(pal[j].hex)))>=10);
 assert.equal(V.labToHex(V.lab([18,52,86])),'#123456');
});
test('facts name what a group shares',()=>{
 const f=V.facts(green);assert.deepEqual(f.labels.slice(0,2).sort(),['leaf','plant']);assert.equal(f.colors[0],'green');assert.equal(f.count,6);
 assert.ok(V.facts(night).mood.includes('dark'));assert.ok(V.facts(warm).mood.includes('warm'));
});
