#!/usr/bin/env node
// Times Apple Intelligence in Prism's helper (prism-ai) for every use, on this Mac. Opens no windows: it runs the
// helper the way Prism does (prism-ai --serve, one JSON request per line) and the old one-shot way for comparison.
//   node scripts/ai-bench.cjs [path/to/prism-ai] [--runs 3] [--out file.json]
// Finds Prism's helper in /Applications/Prism.app by default. Writes the results to ~/Downloads/prism-ai-bench.json.
const {spawn,execFile}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const args=process.argv.slice(2),flag=(n,d)=>{const i=args.indexOf(n);return i>=0?args[i+1]:d;};
const candidates=[args.find(a=>!a.startsWith('--')&&fs.existsSync(a)),'/Applications/Prism.app/Contents/Resources/prism-ai',path.join(os.homedir(),'Applications/Prism.app/Contents/Resources/prism-ai'),path.join(os.homedir(),'Documents/Codex/2026-10-02/i-u/outputs/Prism/src/native/prism-ai'),path.join(__dirname,'../src/native/prism-ai')].filter(Boolean);
const helper=candidates.find(f=>fs.existsSync(f));if(!helper){console.error('prism-ai not found; pass its path.');process.exit(1);}
const runs=Number(flag('--runs',3)),gap=Number(flag('--gap',2000)),out=flag('--out',path.join(os.homedir(),'Downloads/prism-ai-bench.json'));
const now=new Date().toString().slice(0,21);
const article=('Prism is a web browser for the Mac. It keeps tabs asleep to save memory, has a command bar called Beam, and uses Apple Intelligence on the Mac for summaries, tab groups and download names. Nothing it reads leaves the Mac. ').repeat(20);
const tabs=[['1','Flights to Tokyo — Google Flights','google.com'],['2','Tokyo hotels near Shibuya','booking.com'],['3','Japan Rail Pass prices','japanrailpass.net'],['4','React useEffect docs','react.dev'],['5','Fix hydration error · Issue #4211','github.com'],['6','Next.js app router guide','nextjs.org'],['7','Lo-fi beats to study to','youtube.com'],['8','Ramen recipe, tonkotsu','seriouseats.com']].map(([id,title,site])=>({id,title,site}));
// One entry per use of Apple Intelligence in Prism: mode, input, and where Prism uses it.
const CASES=[
 ['beam','Beam: question, no sources',{request:'How many minutes are in a day?',items:[{id:'action:new-tab',kind:'action',title:'New tab'},{id:'tab:4',kind:'tab',title:'React useEffect docs'}]}],
 ['beam','Beam: open something',{request:'open the react docs',items:[{id:'tab:4',kind:'tab',title:'React useEffect docs',address:'https://react.dev/reference/react/useEffect'},{id:'action:new-tab',kind:'action',title:'New tab'}]}],
 ['ask','Beam: question about open tabs',{request:'How much is the hotel per night?',now,items:[],sources:[{id:'tab:2',kind:'tab',title:'Tokyo hotels near Shibuya',url:'https://booking.com/x',current:true,text:'Hotel Gracery Shibuya. Rooms from 18,000 yen a night, breakfast 2,000 yen. Free cancellation until 3 days before.'},{id:'history:https://a.com',kind:'history',title:'Japan Rail Pass prices',url:'https://a.com',visited:'2026-12-25 10:00'}]}],
 ['summary','Summarize page',{text:article,title:'About Prism',source:'example.com',language:'English'}],
 ['reader','Reader tidy-up',{title:'About Prism',site:'example.com',blocks:[{i:0,tag:'p',text:'Subscribe to our newsletter!'},{i:1,tag:'h1',text:'About Prism'},{i:2,tag:'p',text:article.slice(0,600)},{i:3,tag:'p',text:article.slice(600,1200)},{i:4,tag:'div',text:'Share on X · Facebook · Copy link'},{i:5,tag:'p',text:'Related: 10 browsers compared'}]}],
 ['topics','Organize tabs by topic',{tabs,language:'English'}],
 ['groupName','Name a tab group',{tabs:tabs.slice(0,3),language:'English'}],
 ['name','Download name',{filename:'IMG_20261224_120301.pdf',page:'Invoice December — Acme Cloud',site:'acme.com',date:'2026-12-24',type:'PDF document',size:'84 KB',language:'English'}],
 ['spectrum','Spectrum day titles',{language:'English',chapters:[{sites:['github.com','react.dev'],titles:['Fix hydration error','useEffect docs']},{sites:['youtube.com'],titles:['Lo-fi beats']},{sites:['booking.com','google.com'],titles:['Tokyo hotels','Flights to Tokyo']}]}],
 ['visionQuery','Board picture search words',{query:'kırmızı tipografi posterleri'}],
 ['boardNames','Board names',{language:'English',groups:[{key:'a',labels:['poster','typography','red'],colors:['#d33','#111'],mood:'bold'},{key:'b',labels:['landscape','mountain','fog'],colors:['#ccd','#556'],mood:'calm'}]}],
 ['detect','Detect page language',{text:'Bugün hava çok güzel, parka gidelim mi?',lang:'',target:'en'}],
 ['translate','Translate page (6 lines)',{texts:['Good morning','Where is the station?','The museum opens at nine.','Tickets are sold at the door.','Please keep your bag with you.','Thank you for visiting.'],target:'tr',source:'en'}],
];
function serveClient(){const proc=spawn(helper,['--serve'],{stdio:['pipe','pipe','ignore']});let buf='',id=0;const pending=new Map();let readyResolve;const ready=new Promise(r=>readyResolve=r);const t0=performance.now();
 proc.stdout.setEncoding('utf8');proc.stdout.on('data',c=>{buf+=c;let i;while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i);buf=buf.slice(i+1);let m;try{m=JSON.parse(line);}catch{continue;}
  if(m.ready){readyResolve({ms:Math.round(performance.now()-t0),available:m.available});continue;}const p=pending.get(m.id);if(!p)continue;
  if(m.partial&&!('result' in m)){if(!p.first)p.first=performance.now()-p.t0;p.pieces++;continue;}pending.delete(m.id);p.resolve({ms:Math.round(performance.now()-p.t0),firstMs:p.first?Math.round(p.first):null,pieces:p.pieces,result:m.result});}});
 setTimeout(()=>readyResolve({ms:null,available:null}),5000);
 return {ready,request(mode,input){return new Promise(resolve=>{const n=++id;pending.set(n,{resolve,t0:performance.now(),first:0,pieces:0});proc.stdin.write(JSON.stringify({id:n,mode,input})+'\n');setTimeout(()=>{if(pending.has(n)){pending.delete(n);resolve({ms:20000,timeout:true});}},20000);});},
  stop(){try{proc.stdin.end();}catch{}setTimeout(()=>{try{proc.kill();}catch{}},500);}};}
const FLAG={beam:'--beam',ask:'--ask',summary:'--summary',reader:'--reader',topics:'--topics',groupName:'--group-name',name:'--name',spectrum:'--spectrum',visionQuery:'--vision-query',boardNames:'--board-names',detect:'--detect',translate:'--translate'};
function oneShot(mode,input){return new Promise(resolve=>{const t0=performance.now();const p=execFile(helper,[FLAG[mode]],{timeout:60000,maxBuffer:4e6},(e,o)=>{let r=null;try{r=JSON.parse(o);}catch{}resolve({ms:Math.round(performance.now()-t0),error:e?String(e.message).slice(0,80):r?.error||null});});p.stdin.end(JSON.stringify(input));});}
const med=a=>{const s=a.filter(x=>x!=null).sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:null;};
(async()=>{
 const report={gap,helper,when:new Date().toISOString(),macos:os.release(),cpu:os.cpus()[0]?.model,runs,cases:[]};
 const status=await new Promise(r=>{const t0=performance.now();execFile(helper,['--status'],{timeout:15000},(e,o)=>{let s=null;try{s=JSON.parse(o);}catch{}r({ms:Math.round(performance.now()-t0),...(s||{error:String(e?.message||'no answer')})});}).stdin?.end('');});
 report.status=status;console.log('helper',helper);console.log('status',JSON.stringify(status));
 if(status.available===false)console.log('Apple Intelligence is not available here; only translation and detection can run.');
 // A fresh --serve per use, so the first request shows the cold cost (start + model load) for that use.
 for(const [mode,label,input] of CASES){
  const c=serveClient();const ready=await c.ready;if(ready.ms===null){report.serve=false;c.stop();break;}
  // Beam warms up when it opens; a person takes a second or two to type, so the first question comes 1.5 s later.
  if(['beam','ask'].includes(mode)){await c.request('prewarm',{modes:['beam','ask']});await new Promise(r=>setTimeout(r,1500));}
  // Between repeats a short pause, like real use (requests seconds apart), unless --gap 0.
  const first=await c.request(mode,input);const warm=[];for(let i=0;i<runs;i++){await new Promise(r=>setTimeout(r,gap));warm.push(await c.request(mode,input));}c.stop();
  const row={mode,label,startMs:ready.ms,firstMs:first.ms,warmMs:warm.map(w=>w.ms),warmMedian:med(warm.map(w=>w.ms)),firstWordsMs:med(warm.map(w=>w.firstMs)),pieces:med(warm.map(w=>w.pieces)),error:first.result?.error||warm.find(w=>w.result?.error)?.result?.error||(first.timeout?'timeout':null)};
  report.cases.push(row);console.log(`${label.padEnd(34)} first ${String(row.firstMs).padStart(6)} ms   warm ${String(row.warmMedian).padStart(6)} ms${row.firstWordsMs!=null?`   first words ${row.firstWordsMs} ms`:''}${row.error?'   ! '+row.error:''}`);
 }
 // The old way (one process per request), for a few uses: what a request costs without the kept-running helper.
 report.oneShot=[];for(const [mode,label,input] of ['beam','summary','name'].map(m=>CASES.find(c=>c[0]===m))){const r=await oneShot(mode,input);report.oneShot.push({mode,label,...r});console.log(`one-shot ${label.padEnd(25)} ${r.ms} ms${r.error?'   ! '+r.error:''}`);}
 fs.writeFileSync(out,JSON.stringify(report,null,1));console.log('\nSaved '+out);
})();
