// A stand-in for the on-device helper in test runs (PRISM_TEST_FAKE_AI=1, smoke profile only): answers Beam after a
// short "thinking" pause and streams the answer in pieces, the way prism-ai --serve does, so the streaming UI can be
// checked off the Mac. PRISM_TEST_FAKE_AI=slow waits longer (for pictures of the thinking glow).
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const ANSWER='Istanbul sits on both sides of the Bosphorus, so it is the only big city that spans Europe and Asia. Its old name was Constantinople.';
async function runner(value,status,args=[],{onPartial}={}){
 if(status)return {available:true,translation:true,serve:true};
 // Sorted downloads and tab clean-up (0.71): a folder whose name shares a word with the file, and tabs titled "done".
 if(args.includes('--file-folder')){const words=String(value?.file?.name||'').toLowerCase().split(/[^a-zçğıöşü0-9]+/).filter(w=>w.length>2);return {folder:(value?.folders||[]).find(f=>words.some(w=>f.toLowerCase().includes(w)))||''};}
 if(args.includes('--tabs-done'))return {done:(value?.tabs||[]).filter(t=>/done|bitti/i.test(t.title)).map(t=>({id:t.id,reason:'Looks finished'}))};
 // First launch (setup-plan.cjs): a setup for "something else". One icon, one site and one feature are made up on
 // purpose, the way a model can slip, so flows show that Prism drops what is not on its lists.
 // Which fields fit words that name none (setup-catalog.cjs): one real id, one made up, for "island" only.
 // The sites for a known field: the second and first it was offered, one made up, one by its name, and Gmail.
 if(args.includes('--setup-sites')){await wait(process.env.PRISM_TEST_FAKE_AI==='slow'?2500:200);const s=Array.isArray(value?.sites)?value.sites:[];return {sites:[s[1]?.key,s[0]?.key,'hospital-intranet',s[4]?.title,'gmail'].filter(Boolean)};}
 if(args.includes('--setup-fields')){await wait(50);return {fields:/island/i.test(String(value?.request||''))?['gamer','astronaut','streamer: Streamer']:[]};}
 if(args.includes('--setup')){await wait(process.env.PRISM_TEST_FAKE_AI==='slow'?2500:300);return {spaces:[{name:'Clinic',icon:'heart'},{name:'Learning',icon:'stethoscope'},{name:'Personal',icon:'person'}],sites:['gmail','calendar','hospital-intranet','pubmed','youtube','wikipedia'],features:['reading-list','translate','x-ray-vision','shield'],accent:'Aurora'};}
 if(!args.includes('--beam')&&!args.includes('--ask'))return {};
 const slow=process.env.PRISM_TEST_FAKE_AI==='slow';await wait(slow?2500:300);
 const words=ANSWER.split(' ');for(let i=1;i<=words.length;i++){if(i%3===0||i===words.length){onPartial?.({answer:words.slice(0,i).join(' ')});await wait(slow?90:30);}}
 return {run:'',answer:ANSWER,sources:[]};}
module.exports={runner,ANSWER};
