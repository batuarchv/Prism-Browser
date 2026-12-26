// A stand-in for the on-device helper in test runs (PRISM_TEST_FAKE_AI=1, smoke profile only): answers Beam after a
// short "thinking" pause and streams the answer in pieces, the way prism-ai --serve does, so the streaming UI can be
// checked off the Mac. PRISM_TEST_FAKE_AI=slow waits longer (for pictures of the thinking glow).
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const ANSWER='Istanbul sits on both sides of the Bosphorus, so it is the only big city that spans Europe and Asia. Its old name was Constantinople.';
async function runner(value,status,args=[],{onPartial}={}){
 if(status)return {available:true,translation:true,serve:true};
 if(!args.includes('--beam')&&!args.includes('--ask'))return {};
 const slow=process.env.PRISM_TEST_FAKE_AI==='slow';await wait(slow?2500:300);
 const words=ANSWER.split(' ');for(let i=1;i<=words.length;i++){if(i%3===0||i===words.length){onPartial?.({answer:words.slice(0,i).join(' ')});await wait(slow?90:30);}}
 return {run:'',answer:ANSWER,sources:[]};}
module.exports={runner,ANSWER};
