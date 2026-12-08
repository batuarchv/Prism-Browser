// Refreshes src/rates-snapshot.json (0.55): the exchange rates Beam uses before it has fetched its own, e.g. on the
// first launch without a network. Run at build time; keeps the old snapshot when offline.
const fs=require('fs'),path=require('path');const {SOURCES,validRates}=require('../src/convert.cjs');
const file=path.join(__dirname,'..','src','rates-snapshot.json');
(async()=>{for(const s of SOURCES){try{const res=await fetch(s.url,{signal:AbortSignal.timeout(8000)});if(!res.ok)continue;const next=s.read(await res.json());
  if(validRates(next)){const rates=Object.fromEntries(Object.entries(next.rates).map(([k,v])=>[k,+v.toPrecision(6)]));
   fs.writeFileSync(file,JSON.stringify({date:next.date,source:new URL(s.url).host,rates})+'\n');console.log('rates snapshot',next.date,Object.keys(rates).length,'currencies from',new URL(s.url).host,'TRY',rates.TRY);return;}}catch(e){console.log('rates source failed',s.url,e.message);}}
 console.log('rates snapshot unchanged (offline)');})();
