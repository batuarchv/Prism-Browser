// Asks every address of the setup catalog (src/setup-catalog.cjs) whether it still answers, ten at a time with curl, and
// prints the ones that look gone or that now live somewhere else. A site behind a bot check (403 or 429 with a
// challenge) counts as alive. Run it before a release: node scripts/check-setup-sites.cjs [key …] [--all]
const {execFile}=require('node:child_process');
const C=require('../src/setup-catalog.cjs');
const args=process.argv.slice(2),all=args.includes('--all'),only=args.filter(a=>!a.startsWith('--'));
const keys=Object.keys(C.SITES).filter(k=>!only.length||only.includes(k));
const UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const ask=url=>new Promise(done=>execFile('curl',['-sS','-L','--max-redirs','8','--max-time','25','-o','/dev/null','-A',UA,'-H','Accept: text/html,application/xhtml+xml','-H','Accept-Language: en','-D','-','-w','\n%{http_code} %{url_effective}',url],{maxBuffer:4e6},(error,out,err)=>{
 const tail=/\n(\d{3}) (\S+)\s*$/.exec(out||''),code=tail?Number(tail[1]):0,guarded=/cf-mitigated|server:\s*(cloudflare|akamai|ddos-guard)|x-datadome|x-amzn-waf|captcha/i.test(out||'');
 done({code,final:tail?tail[2]:'',guarded,error:code?'':String(err||error?.message||'').trim().split('\n').pop().slice(0,90)});}));
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'');}catch{return '';}};
const root=h=>h.split('.').slice(-2).join('.');
(async()=>{const queue=[...keys],rows=[];
 await Promise.all(Array.from({length:10},async()=>{while(queue.length){const key=queue.shift(),url=C.SITES[key].url;let r=await ask(url);if(!r.code||r.code>=500)r=await ask(url);rows.push({key,url,...r});}}));
 rows.sort((a,b)=>keys.indexOf(a.key)-keys.indexOf(b.key));let bad=0,moved=0;
 for(const r of rows){const ok=r.code>=200&&r.code<400,held=[401,403,405,406,429].includes(r.code)||(r.code===503&&r.guarded),gone=!ok&&!held,elsewhere=ok&&root(host(r.final))!==root(host(r.url));
  if(gone){bad++;console.log('GONE  ',r.key.padEnd(20),r.code||'---',r.url,r.error);}else if(elsewhere){moved++;console.log('MOVED ',r.key.padEnd(20),r.code,r.url,'→',r.final);}else if(all)console.log(held?'HELD  ':'OK    ',r.key.padEnd(20),r.code,r.url);}
 console.log(`${rows.length} addresses: ${rows.length-bad} answer (${moved} from another address), ${bad} do not.`);process.exitCode=bad?1:0;})();
