const test=require('node:test');const assert=require('node:assert/strict');
const {analyse,fft}=require('../src/tempo.js');
const {song,noiseFrom,A_MINOR,E_FLAT_MAJOR}=require('./tempo-fixture.cjs');
const near=(a,b,tol)=>Math.abs(a-b)<=tol;

test('fft finds a pure tone in its bin',()=>{const n=256,re=new Float64Array(n),im=new Float64Array(n);for(let i=0;i<n;i++)re[i]=Math.cos(2*Math.PI*8*i/n);fft(re,im);const mags=[...re].map((v,i)=>Math.hypot(v,im[i]));assert.equal(mags.indexOf(Math.max(...mags.slice(0,n/2))),8);});

for(const bpm of [75,92,120,128,140,150,174])test(`finds ${bpm} BPM and A minor`,()=>{const r=analyse(song({bpm,chords:A_MINOR}),48000);assert.ok(r&&r.tempo,'got a tempo');assert.ok(near(r.tempo.bpm,bpm,1),`tempo ${r.tempo.bpm} ≈ ${bpm}`);assert.equal(r.key.name+' '+r.key.mode,'A minor');assert.equal(r.key.camelot,'8A');});

test('finds a major key and its Camelot number',()=>{const r=analyse(song({bpm:104,chords:E_FLAT_MAJOR,rate:44100}),44100);assert.ok(near(r.tempo.bpm,104,1),String(r.tempo.bpm));assert.equal(r.key.name,'E♭');assert.equal(r.key.mode,'major');assert.equal(r.key.camelot,'5B');});

test('silence and very short sound give nothing',()=>{assert.equal(analyse(new Float32Array(48000*8),48000),null);assert.equal(analyse(new Float32Array(48000*2).fill(.1),48000),null);});

test('a clear beat is confident',()=>{const r=analyse(song({bpm:124,chords:A_MINOR}),48000);assert.ok(r.tempo.confidence>=.3,String(r.tempo.confidence));assert.ok(r.key.confidence>0,String(r.key.confidence));});

test('noise has no beat and no key',()=>{const noise=noiseFrom(11),n=new Float32Array(48000*12).map(()=>noise()*.3);const r=analyse(n,48000);assert.equal(r.tempo,null);assert.equal(r.key,null);});

test('a beat under heavy noise is found but unsure',()=>{const noise=noiseFrom(5),s=song({bpm:128,chords:A_MINOR});for(let i=0;i<s.length;i++)s[i]+=noise()*.25;const r=analyse(s,48000);assert.ok(Math.abs(r.tempo.bpm-128)<=1,String(r.tempo.bpm));assert.ok(r.tempo.confidence<.6,String(r.tempo.confidence));});

test('a held chord without drums still has its key',()=>{const rate=48000,out=new Float32Array(rate*12);for(let i=0;i<out.length;i++){const t=i/rate;out[i]=.2*(Math.sin(2*Math.PI*220*t)+Math.sin(2*Math.PI*261.63*t)+Math.sin(2*Math.PI*329.63*t));}const r=analyse(out,rate);assert.equal(r.key.name+' '+r.key.mode,'A minor');});
