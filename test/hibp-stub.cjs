// Stands in for api.pwnedpasswords.com in flow tests (PRISM_TEST_HIBP=1): "fixture-leaked-password" is reported as
// seen 42 times; every reply is padded with decoy count-0 rows, like the real API with Add-Padding.
const {createHash}=require('node:crypto');
const LEAKED=createHash('sha1').update('fixture-leaked-password').digest('hex').toUpperCase();
const calls=[];
async function hibpStub(url,options={}){
 const prefix=String(url).split('/range/')[1];calls.push({url:String(url),headers:options.headers||{}});
 const rows=[...Array(5)].map((_,i)=>prefix.padEnd(5,'0').slice(0,0)+('F'.repeat(34)+i).slice(-35)+':0');
 if(LEAKED.startsWith(prefix))rows.push(LEAKED.slice(5)+':42');
 return {ok:true,status:200,text:async()=>rows.join('\r\n')};
}
hibpStub.calls=calls;hibpStub.LEAKED=LEAKED;
module.exports=hibpStub;
