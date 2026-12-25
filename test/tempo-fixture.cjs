// mulberry32: small, even noise without the short cycles of a plain LCG.
function noiseFrom(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return (((t^(t>>>14))>>>0)/4294967296)*2-1;};}
// A small synthetic song: kick on every beat, snare on 2 and 4, hats on the off-beats, a bass note and a held chord
// that walk through a progression in one key. Deterministic noise so the test never flakes.
function song({bpm,chords,seconds=14,rate=48000,swing=0}){const out=new Float32Array(rate*seconds),beat=60/bpm;const noise=noiseFrom(7);
 const midiHz=m=>440*Math.pow(2,(m-69)/12);
 for(let i=0;i<out.length;i++){const t=i/rate,b=t/beat,inBeat=(b%1)*beat,bar=Math.floor(b/4),chord=chords[bar%chords.length];let v=0;
  v+=Math.sin(2*Math.PI*(50+80*Math.exp(-inBeat*30))*inBeat)*Math.exp(-inBeat*12)*.9;
  if(Math.floor(b)%2===1)v+=noise()*Math.exp(-inBeat*25)*.35;
  const off=((b+.5)%1)*beat;v+=noise()*Math.exp(-off*120)*.12*(1-swing);
  v+=Math.sin(2*Math.PI*midiHz(chord[0]-12)*t)*.25;for(const m of chord)v+=Math.sin(2*Math.PI*midiHz(m)*t)*.08+Math.sin(2*Math.PI*midiHz(m+12)*t)*.03;
  out[i]=v*.4;}
 return out;}
const A_MINOR=[[57,60,64],[50,53,57],[52,56,59],[57,60,64]];// Am Dm E Am
const E_FLAT_MAJOR=[[51,55,58],[56,60,63],[58,62,65],[51,55,58]];// E♭ A♭ B♭ E♭
module.exports={noiseFrom,song,A_MINOR,E_FLAT_MAJOR};
