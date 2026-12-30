// Daily time for a site (0.71): a number of minutes a day, chosen in Spectrum. Spectrum already knows how long a site was
// in front today, in every space and on a linked iPhone; when it reaches the number while you are on the site, Prism
// says so once, in the corner, and that is all: nothing is blocked. "10 more minutes" moves today's line, not the limit.
const CHOICES=[15,30,45,60,90,120],MAX=50;
const HOST=/^(?=.{3,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
const cleanHost=value=>{const h=String(value||'').trim().toLowerCase().replace(/^www\./,'');return HOST.test(h)?h:'';};
function normalizeLimits(value){const out={};if(!value||typeof value!=='object')return out;for(const [k,v] of Object.entries(value).slice(0,MAX)){const h=cleanHost(k);if(h&&Number.isInteger(v)&&v>=5&&v<=720)out[h]=v;}return out;}
// The limit a site falls under: its own, else that of the site it is part of (m.youtube.com under youtube.com).
function limitFor(limits,host){let best='';for(const h of Object.keys(limits||{}))if((host===h||host.endsWith('.'+h))&&h.length>best.length)best=h;return best;}
function createSiteLimits({limits,time,day,notify}){
 const today={day:'',extra:{},told:{}};const roll=()=>{const d=day();if(today.day!==d){today.day=d;today.extra={};today.told={};}};
 const allowed=host=>((limits()[host]||0)+(today.extra[host]||0))*60000;
 // Asked every few seconds for the site in front; speaks at most once per limit reached.
 function check(host){roll();const h=host&&limitFor(limits(),host);if(!h||today.told[h])return null;const used=time(h);if(used<allowed(h))return null;today.told[h]=true;notify({host:h,minutes:Math.round(allowed(h)/60000),used});return h;}
 function more(host,minutes=10){roll();const h=limitFor(limits(),host);if(!h)return;today.extra[h]=Math.max(0,Math.ceil(time(h)/60000)-(limits()[h]||0))+minutes;delete today.told[h];}
 const reset=host=>{roll();delete today.extra[host];delete today.told[host];};
 const rows=()=>{roll();return Object.entries(limits()).map(([host,minutes])=>({host,minutes:minutes+(today.extra[host]||0),limit:minutes,used:time(host)}));};
 return {check,more,reset,rows};
}
module.exports={createSiteLimits,normalizeLimits,limitFor,cleanHost,CHOICES};
