// Focus (0.70): a timed stretch for making things. Start it from Beam ("focus 50"), the View menu (⌥⌘F) or the
// Spectrum panel; the band at the foot of the sidebar fills with light as the time passes, and when it ends Prism says
// how long you made things. Nothing else changes on screen. While it runs, time on the page in front counts as making
// unless the site is one of the usual distractions (social, video, news, shopping); the site you started on always
// counts, so a YouTube tutorial or a Pinterest board you chose stays making. A space can also be a making space (its
// editor): time there counts as making without a timer. Spectrum keeps making and browsing apart (spectrum.cjs).
// Only the running session is kept (focus.json): when it started, when it ends and the site it started on.
const {kindOf}=require('./spectrum.cjs');
const DISTRACTIONS=new Set(['social','video','news','shopping']);
const LENGTHS=[25,50,90],MIN_MINUTES=5,MAX_MINUTES=240;
const minutesOf=value=>{const n=Math.round(Number(value));return Number.isFinite(n)?Math.max(MIN_MINUTES,Math.min(MAX_MINUTES,n)):50;};
function normalize(raw,now){if(!raw||!Number.isFinite(raw.from)||!Number.isFinite(raw.until)||raw.until<=raw.from||raw.until-raw.from>MAX_MINUTES*60000+3600000||raw.until<=now)return null;
 return {from:raw.from,until:raw.until,host:typeof raw.host==='string'&&raw.host.length<=253?raw.host:'',space:typeof raw.space==='string'&&/^[\w-]{1,64}$/.test(raw.space)?raw.space:''};}
// "focus", "focus 50", "odak 25 dk", "focus 1h", "focus 1.5 h": the length in minutes, or null when it isn't a focus ask.
function parseAsk(text){const q=String(text||'').trim().toLocaleLowerCase();const m=/^(?:focus|odak|odaklan|focus mode|odak modu)(?:\s+(\d+(?:[.,]\d+)?)\s*(h|hr|hour|hours|saat|sa|m|min|mins|minutes|dk|dakika)?)?$/.exec(q);if(!m)return null;
 if(!m[1])return {minutes:null};const n=Number(m[1].replace(',','.'));return {minutes:minutesOf(/^(h|hr|hour|hours|saat|sa)$/.test(m[2]||'')||(!m[2]&&n<=4)?n*60:n)};}
function createFocus({load=()=>null,save=()=>{},now=Date.now,onEnd=()=>{},onChange=()=>{},setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let session=normalize(load(),now()),timer=null;
 const persist=()=>{try{save(session);}catch{}};
 function arm(){clearTimer(timer);timer=null;if(!session)return;timer=setTimer(finish,Math.max(0,session.until-now()));timer?.unref?.();}
 function finish(){if(!session)return;const done=session;session=null;clearTimer(timer);timer=null;persist();onChange();onEnd({minutes:Math.round((Math.min(now(),done.until)-done.from)/60000),host:done.host});}
 // Starting again while one runs sets a new length from now.
 function start(minutes,{host='',space=''}={}){const t=now(),length=minutesOf(minutes??50);session={from:session?.from??t,until:t+length*60000,host:String(host||'').replace(/^www\./,'').slice(0,253),space:/^[\w-]{1,64}$/.test(space)?space:''};persist();arm();onChange();return snapshot();}
 function extend(minutes=10){if(!session)return null;session.until=Math.min(session.from+MAX_MINUTES*60000,Math.max(now(),session.until)+minutesOf(minutes)*60000);persist();arm();onChange();return snapshot();}
 function stop(){if(!session)return null;const done=session;session=null;clearTimer(timer);timer=null;persist();onChange();return {minutes:Math.round((now()-done.from)/60000)};}
 function active(){if(session&&session.until<=now()){finish();return false;}return !!session;}
 function snapshot(){if(!active())return null;const t=now();return {from:session.from,until:session.until,left:Math.max(0,session.until-t),length:session.until-session.from,host:session.host};}
 // Is time on this site, in this space, making?
 function making(host,{spaceMaking=false}={}){if(!host)return false;if(spaceMaking)return true;if(!active())return false;const h=String(host).replace(/^www\./,'');return h===session.host||!DISTRACTIONS.has(kindOf(h));}
 function distraction(host){return !!host&&active()&&!making(host);}
 arm();
 return {start,extend,stop,active,snapshot,making,distraction,destroy:()=>{clearTimer(timer);timer=null;}};
}
module.exports={createFocus,parseAsk,normalize,DISTRACTIONS,LENGTHS,minutesOf};
