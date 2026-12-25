// Password Checkup (0.70, Settings → Passwords): which saved passwords are leaked, reused or weak.
// Weak and reused are worked out on this Mac only. The leak check uses Have I Been Pwned's range API (k-anonymity):
// Prism sends the first 5 characters of the password's SHA-1 hash, gets back every hash suffix that starts with them
// (padded with decoys, so the reply size says nothing either) and compares on this Mac. The password, its full hash and
// the website never leave the Mac. It runs only when you press Check, never in the background.
const {createHash}=require('node:crypto');
const RANGE='https://api.pwnedpasswords.com/range/';
// The most used passwords from public breach lists (lower case). Anything here, or here plus a few digits or a
// symbol, is weak whatever its length.
const COMMON=new Set(('123456 password 12345678 qwerty 123456789 12345 1234 111111 1234567 dragon 123123 baseball abc123 football monkey '+
 'letmein 696969 shadow master 666666 qwertyuiop 123321 mustang 1234567890 michael 654321 superman 1qaz2wsx 7777777 121212 000000 '+
 'qazwsx 123qwe killer trustno1 jordan jennifer zxcvbnm asdfgh hunter buster soccer harley batman andrew tigger sunshine iloveyou '+
 '2000 charlie robert thomas hockey ranger daniel starwars klaster 112233 george computer michelle jessica pepper 1111 zxcvbn 555555 '+
 '11111111 131313 freedom 777777 pass maggie 159753 aaaaaa ginger princess joshua cheese amanda summer love ashley nicole chelsea '+
 'biteme matthew access yankees 987654321 dallas austin thunder taylor matrix admin welcome login passw0rd p@ssw0rd p@ssword '+
 'password1 qwerty123 iloveyou1 abc12345 football1 welcome1 admin123 root toor changeme secret letmein1 monkey1 dragon1 '+
 'asdf asdfasdf asdfghjkl qwer1234 1q2w3e4r 1q2w3e 1qazxsw2 zaq12wsx q1w2e3r4 azerty 123abc a123456 aa123456 '+
 'galatasaray fenerbahce besiktas trabzonspor sifre parola sifre123 parola123 turkiye istanbul ankara '+
 'samsung google apple facebook instagram whatsapp youtube netflix spotify microsoft').split(' '));
const SEQUENCES=['abcdefghijklmnopqrstuvwxyz','qwertyuiopasdfghjklzxcvbnm','01234567890','qwertzuiop','azertyuiop','1qaz2wsx3edc'];
const sha1=text=>createHash('sha1').update(text,'utf8').digest('hex').toUpperCase();
const entryId=e=>createHash('sha256').update(e.origin+'\0'+e.username).digest('hex');
const digest=e=>createHash('sha256').update(JSON.stringify([e.origin,e.username,e.password])).digest('hex');
function siteWords(origin){try{return new URL(origin).hostname.replace(/^www\./,'').split('.').slice(0,-1).filter(w=>w.length>=4);}catch{return [];}}
function sequential(lower){
 if(lower.length<4)return false;
 for(const run of SEQUENCES){for(const s of [run,[...run].reverse().join('')])if(s.includes(lower))return true;}
 return false;
}
// Rough guessing cost in bits: character pool × length, minus what a guesser gets for free (repeats, keyboard runs,
// dictionary words with digits stuck on, the username or the site's own name inside the password).
function strength(password,{username='',origin=''}={}){
 const p=String(password||''),lower=p.toLowerCase();
 if(!p)return {weak:true,reason:'short',bits:0};
 const core=lower.replace(/[\d\W_]+$/,'').replace(/^[\d\W_]+/,'');
 if(COMMON.has(lower)||(core.length>=3&&COMMON.has(core))||/^(.)\1+$/.test(p)||/^(\d{1,2}[\/.\-]?){2}(19|20)?\d{2}$/.test(p))return {weak:true,reason:'common',bits:0};
 if(p.length<8)return {weak:true,reason:'short',bits:p.length*4};
 if(sequential(lower)||(core.length>=5&&sequential(core))||/^(.{1,3})\1{2,}$/.test(p))return {weak:true,reason:'pattern',bits:20};
 const user=String(username).toLowerCase().split('@')[0];
 if((user.length>=4&&lower.includes(user))||siteWords(origin).some(w=>lower.includes(w)))return {weak:true,reason:'personal',bits:25};
 let pool=0;if(/[a-z]/.test(p))pool+=26;if(/[A-Z]/.test(p))pool+=26;if(/\d/.test(p))pool+=10;if(/[^a-zA-Z\d]/.test(p))pool+=33;
 const unique=new Set(p).size,len=Math.min(p.length,Math.max(unique*2,1));
 let bits=Math.round(len*Math.log2(Math.max(pool,2)));
 // A lone word with digits or a symbol at the end ("Sunshine2024!") is guessed as a word, not as random letters.
 if(/^[A-Za-z]+[\d\W_]{0,6}$/.test(p)&&/^[a-z]+$/i.test(core))bits=Math.min(bits,core.length*2+(p.length-core.length)*3.3+10);
 bits=Math.round(bits);return bits<48?{weak:true,reason:'simple',bits}:{weak:false,reason:null,bits};
}
// How many other saved logins use the very same password.
function reuseCounts(entries){
 const byPassword=new Map();for(const e of entries)byPassword.set(e.password,(byPassword.get(e.password)||0)+1);
 return entries.map(e=>byPassword.get(e.password)-1);
}
// One range request per distinct 5-character prefix; padded replies carry count 0 and are ignored.
async function leakCounts(passwords,{fetch,concurrency=6,timeout=8000}){
 const hashes=passwords.map(sha1),prefixes=[...new Set(hashes.map(h=>h.slice(0,5)))],tables=new Map();
 let next=0,failed=0;
 async function worker(){while(next<prefixes.length){const prefix=prefixes[next++];
  try{const res=await fetch(RANGE+prefix,{headers:{'Add-Padding':'true','User-Agent':'Prism-Browser'},credentials:'omit',signal:AbortSignal.timeout(timeout)});
   if(!res.ok)throw Error('HTTP '+res.status);const table=new Map();
   for(const line of (await res.text()).split(/\r?\n/)){const [suffix,count]=line.trim().split(':');const n=parseInt(count,10);if(suffix&&n>0)table.set(suffix.toUpperCase(),n);}
   tables.set(prefix,table);}catch{failed++;}}}
 await Promise.all(Array.from({length:Math.min(concurrency,prefixes.length)},worker));
 return {counts:hashes.map(h=>{const table=tables.get(h.slice(0,5));return table?table.get(h.slice(5))||0:null;}),failed};
}
// The report the Settings pane draws. No password, hash or prefix is in it, only ids and findings.
function report(entries,leaks=new Map()){
 const reuse=reuseCounts(entries);
 const items=entries.map((e,i)=>{const s=strength(e.password,e),known=leaks.get(entryId(e));const leaked=known&&known.digest===digest(e)?known.count:null;
  return {id:entryId(e),origin:e.origin,username:e.username,leaked,reused:reuse[i],weak:s.weak?s.reason:null};});
 const issues=items.filter(i=>i.leaked>0||i.reused>0||i.weak);
 const rank=i=>(i.leaked>0?4:0)+(i.reused>0?2:0)+(i.weak?1:0);
 issues.sort((a,b)=>rank(b)-rank(a)||(b.leaked||0)-(a.leaked||0)||a.origin.localeCompare(b.origin));
 return {total:items.length,counts:{leaked:items.filter(i=>i.leaked>0).length,reused:items.filter(i=>i.reused>0).length,weak:items.filter(i=>i.weak).length,unchecked:items.filter(i=>i.leaked===null).length},issues};
}
// Keeps leak results for this session only (never written to disk), keyed so that a changed password drops its result.
function createPasswordHealth({read,fetch,now=Date.now}){
 const leaks=new Map();let checkedAt=null,running=null,lastError=null;
 function summary(){return {...report(read(),leaks),checkedAt,checking:!!running,error:lastError};}
 async function check(){
  if(running)return running;
  running=(async()=>{const entries=read();lastError=null;
   const {counts,failed}=await leakCounts(entries.map(e=>e.password),{fetch});
   entries.forEach((e,i)=>{if(counts[i]!==null)leaks.set(entryId(e),{digest:digest(e),count:counts[i]});});
   if(failed)lastError=counts.every(c=>c===null)?'offline':'partial';else checkedAt=now();
   return summary();})();
  try{return await running;}finally{running=null;}
 }
 return {summary,check,clear(){leaks.clear();checkedAt=null;lastError=null;}};
}
// /.well-known/change-password (W3C): sites that support it send you straight to their change-password page.
function changePasswordURL(origin){try{const u=new URL(origin);return u.protocol==='https:'?u.origin+'/.well-known/change-password':null;}catch{return null;}}
module.exports={strength,reuseCounts,leakCounts,report,createPasswordHealth,changePasswordURL,sha1,entryId,RANGE};
