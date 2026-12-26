// Apple Intelligence speed on this Mac (PRISM_TEST_FLOW=ai-speed-flow.cjs; macOS 26 with Apple Intelligence on). Times
// Beam questions cold (helper not running) and warm (after Beam opened, which prewarms), first words and whole answer,
// then a page summary, a tab-group name and a translation. Prints AI_SPEED {...}; off the Mac it prints why it can't.
const wait=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,ai})=>{
 const done=r=>{console.log('AI_SPEED '+JSON.stringify(r));if(process.env.PRISM_TEST_FLOW?.includes('ai-speed'))app.exit(0);};
 if(process.platform!=='darwin')return done({skipped:'Apple Intelligence runs only on macOS'});
 const st=await ai.status().catch(e=>({local:{available:false,error:e.message}}));if(st?.local?.available===false)return done({skipped:st.local.error||'unavailable'});
 async function timed(fn){const t0=performance.now();let first=0;const r=await fn(()=>{if(!first)first=performance.now()-t0;}).catch(e=>({error:e.message}));return {firstMs:Math.round(first||performance.now()-t0),totalMs:Math.round(performance.now()-t0),chars:String(r?.answer||r?.summary||r?.name||'').length,...(r?.error?{error:r.error}:{})};}
 const ask=q=>timed(p=>ai.beam({request:q,items:[]},{onPartial:p}));
 const report={};
 ai.stop();await wait(1500);
 report.coldBeam=await ask('What is the capital of Australia?');
 report.warmBeam=[];for(const q of ['How many minutes are in a day?','Explain what a VPN does in two sentences.','Translate good morning into Japanese.']){ai.prewarm();await wait(1200);report.warmBeam.push(await ask(q));}
 report.groundedAsk=await timed(p=>ai.beamGrounded({request:'What does this page say about prices?',now:new Date().toString().slice(0,21),items:[],sources:[{id:'tab:1',kind:'tab',title:'Hotel Pera',url:'https://example.com',current:true,text:'Rooms at Hotel Pera cost 120 euro a night, breakfast included. Two nights cost 240 euro.'}]},{onPartial:p}));
 report.summary=await timed(()=>ai.summarize({text:'Prism is a web browser for the Mac. It keeps tabs asleep to save memory, has a command bar called Beam, and uses Apple Intelligence on the Mac for summaries, tab groups and download names. '.repeat(6),title:'Prism'}));
 report.groupName=await timed(()=>ai.groupName([{title:'Flights to Tokyo',url:'https://www.google.com/flights'},{title:'Tokyo hotels',url:'https://booking.com'},{title:'Japan rail pass',url:'https://japanrailpass.net'}]));
 report.translate=await timed(()=>ai.translate({texts:['Good morning','Where is the station?'],target:'tr'}));
 done(report);};
