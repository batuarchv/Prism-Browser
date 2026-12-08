// Quick conversions in Beam (0.55): "26,59 kr.", "$40", "100 eur to gbp", "5'10", "178 cm", "70f", "3 l", "100 km/h",
// "3pm est", "time in tokyo". The whole typed text has to read as a conversion, so "3 in 1 printer" stays a search.
// Rows give the answer as the title and what was understood as the detail; Return copies the answer as a bare number.
// Nothing typed leaves the Mac: exchange rates are fetched as one list (no query), cached, and a bundled snapshot
// answers when offline.
const fs=require('fs');

// ── Numbers ──────────────────────────────────────────────────────────────────────────────────────────────────────
// Both separators: the last one is the decimal ("1.234,56", "1,234.56"). One separator followed by exactly three
// digits groups thousands ("1.500 kr" = 1500, "1,500" = 1500) unless the whole part is 0. Anything else is a decimal
// ("26,59", "1,5"). Spaces only group thousands ("1 234"). The three-digit rule is for money only: "42.195 km" is a
// marathon, not 42 thousand kilometres.
const NUM=String.raw`[-+−]?\d(?:[\d.,   ]*\d)?`;
function parseNumber(text,money=true){let s=String(text).replace(/[  ]/g,' ').replace(/^−/,'-');
 if(/ /.test(s)){if(!/^[-+]?\d{1,3}(?: \d{3})+(?:[.,]\d+)?$/.test(s))return null;s=s.replace(/ /g,'');}
 const sign=/^-/.test(s)?-1:1;s=s.replace(/^[-+]/,'');const commas=(s.match(/,/g)||[]).length,dots=(s.match(/\./g)||[]).length;
 if(commas&&dots){const dec=s.lastIndexOf(',')>s.lastIndexOf('.')?',':'.',group=dec===','?'.':',';if((s.match(new RegExp('\\'+dec,'g'))||[]).length>1)return null;
  const [whole,frac]=s.split(dec);if(!/^\d{1,3}(?:[.,]\d{3})*$/.test(whole)||whole.includes(dec))return null;s=whole.split(group).join('')+'.'+frac;}
 else if(commas+dots>1){const sep=commas?',':'.',parts=s.split(sep);if(parts[0].length>3||parts.slice(1).some(p=>p.length!==3))return null;s=parts.join('');}
 else if(commas+dots===1){const [whole,frac]=s.split(/[.,]/);s=money&&frac.length===3&&whole!=='0'?whole+frac:whole+'.'+frac;}
 if(!/^\d*\.?\d+$/.test(s))return null;const v=sign*parseFloat(s);return Number.isFinite(v)?v:null;}

// ── Currencies ───────────────────────────────────────────────────────────────────────────────────────────────────
// Symbols and words that can mean more than one currency list every match (kr → Danish, Swedish, Norwegian and
// Icelandic krone; ¥ → yen and yuan). The region's own currency comes first when it is one of them.
const MONEY={'$':['USD'],'us$':['USD'],'€':['EUR'],'£':['GBP'],'¥':['JPY','CNY'],'￥':['JPY','CNY'],'円':['JPY'],'元':['CNY'],'rmb':['CNY'],
 '₺':['TRY'],'tl':['TRY'],'₹':['INR'],'rs':['INR','PKR'],'₽':['RUB'],'₩':['KRW'],'₪':['ILS'],'₫':['VND'],'₴':['UAH'],'₱':['PHP'],'฿':['THB'],
 'zł':['PLN'],'zl':['PLN'],'kč':['CZK'],'kc':['CZK'],'kr':['DKK','SEK','NOK','ISK'],'r$':['BRL'],'c$':['CAD'],'ca$':['CAD'],'a$':['AUD'],'au$':['AUD'],
 'nz$':['NZD'],'hk$':['HKD'],'s$':['SGD'],'mx$':['MXN'],'fr':['CHF'],'lei':['RON'],'ft':[],
 dollar:['USD'],dollars:['USD'],dolar:['USD'],euro:['EUR'],euros:['EUR'],avro:['EUR'],pound:['GBP'],pounds:['GBP'],sterling:['GBP'],sterlin:['GBP'],quid:['GBP'],
 yen:['JPY'],yuan:['CNY'],renminbi:['CNY'],lira:['TRY'],liras:['TRY'],lire:['TRY'],rupee:['INR'],rupees:['INR'],ruble:['RUB'],rubles:['RUB'],rouble:['RUB'],roubles:['RUB'],
 won:['KRW'],franc:['CHF'],francs:['CHF'],krone:['DKK','NOK'],kroner:['DKK','NOK'],krona:['SEK','ISK'],kronor:['SEK','ISK'],zloty:['PLN'],real:['BRL'],reais:['BRL'],
 peso:['MXN'],pesos:['MXN'],rand:['ZAR'],baht:['THB'],shekel:['ILS'],shekels:['ILS'],dirham:['AED'],dirhams:['AED'],riyal:['SAR'],riyals:['SAR'],forint:['HUF'],
 hryvnia:['UAH'],ringgit:['MYR'],rupiah:['IDR']};
delete MONEY.ft;// "ft" is feet, never forint.
// Region → currency (only countries whose currency is not their own obvious code are needed, but a short table is
// simpler to read); the euro area is listed once.
const EURO='AT BE HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES AD MC SM VA ME XK';
const REGION_CURRENCY=Object.assign(Object.fromEntries(EURO.split(' ').map(c=>[c,'EUR'])),Object.fromEntries(('US:USD GB:GBP TR:TRY DK:DKK SE:SEK NO:NOK IS:ISK CH:CHF LI:CHF '+
 'PL:PLN CZ:CZK HU:HUF RO:RON BG:BGN RS:RSD UA:UAH RU:RUB GE:GEL AZ:AZN AM:AMD KZ:KZT IL:ILS AE:AED SA:SAR QA:QAR KW:KWD BH:BHD OM:OMR JO:JOD EG:EGP '+
 'MA:MAD TN:TND NG:NGN KE:KES ZA:ZAR IN:INR PK:PKR BD:BDT LK:LKR NP:NPR CN:CNY HK:HKD TW:TWD JP:JPY KR:KRW SG:SGD MY:MYR ID:IDR TH:THB VN:VND PH:PHP '+
 'AU:AUD NZ:NZD CA:CAD MX:MXN BR:BRL AR:ARS CL:CLP CO:COP PE:PEN UY:UYU').split(' ').map(p=>p.split(':'))));
// Many Macs keep the region at United States with English; the time zone says where the person really is, so it wins
// when the two disagree (a Mac in Istanbul set to en-US converts to lira).
const ZONE_COUNTRY=Object.fromEntries(('Europe/Istanbul:TR Europe/London:GB Europe/Dublin:IE Europe/Paris:FR Europe/Berlin:DE Europe/Madrid:ES Europe/Rome:IT '+
 'Europe/Amsterdam:NL Europe/Brussels:BE Europe/Vienna:AT Europe/Zurich:CH Europe/Stockholm:SE Europe/Oslo:NO Europe/Copenhagen:DK Europe/Helsinki:FI '+
 'Atlantic/Reykjavik:IS Europe/Lisbon:PT Europe/Athens:GR Europe/Warsaw:PL Europe/Prague:CZ Europe/Budapest:HU Europe/Bucharest:RO Europe/Sofia:BG '+
 'Europe/Kyiv:UA Europe/Kiev:UA Europe/Moscow:RU Asia/Tbilisi:GE Asia/Baku:AZ Asia/Dubai:AE Asia/Riyadh:SA Asia/Qatar:QA Asia/Jerusalem:IL Africa/Cairo:EG '+
 'Asia/Kolkata:IN Asia/Calcutta:IN Asia/Karachi:PK Asia/Shanghai:CN Asia/Hong_Kong:HK Asia/Taipei:TW Asia/Tokyo:JP Asia/Seoul:KR Asia/Singapore:SG '+
 'Asia/Bangkok:TH Asia/Jakarta:ID Asia/Manila:PH Asia/Kuala_Lumpur:MY Australia/Sydney:AU Australia/Melbourne:AU Pacific/Auckland:NZ '+
 'America/Toronto:CA America/Vancouver:CA America/Mexico_City:MX America/Sao_Paulo:BR America/Argentina/Buenos_Aires:AR Africa/Johannesburg:ZA').split(' ').map(p=>p.split(':')));
function regionOfPlace(country,timeZone){const byZone=ZONE_COUNTRY[timeZone];return byZone&&byZone!==String(country||'').toUpperCase()?byZone:country;}
const regionCurrency=country=>REGION_CURRENCY[String(country||'').toUpperCase()]||'USD';
// Currencies without minor units are shown and copied without decimals.
const digitsOf=code=>{try{return new Intl.NumberFormat('en',{style:'currency',currency:code}).resolvedOptions().maximumFractionDigits;}catch{return 2;}};
function currencyCodes(token,rates,region){const raw=String(token||'').trim(),t=raw.toLowerCase().replace(/\.$/,'');
 let list=MONEY[t]||(/^[a-z]{3}$/i.test(raw)&&(rates?rates[raw.toUpperCase()]:true)&&(raw===raw.toUpperCase()||COMMON.has(t))?[raw.toUpperCase()]:null);
 if(!list)return null;list=list.filter(c=>!rates||rates[c]);
 // A dollar or peso of the region comes first ("$" in Canada is CAD), then the usual reading.
 const own=regionCurrency(region);if(t==='$'&&/^(CAD|AUD|NZD|SGD|HKD|MXN)$/.test(own))list=[own,...list];
 if((t==='peso'||t==='pesos')&&/^(ARS|CLP|COP|PHP|UYU)$/.test(own))list=[own,...list];
 if(list.includes(own))list=[own,...list.filter(c=>c!==own)];return list.length?list:null;}
const COMMON=new Set('usd eur gbp jpy cny try inr rub krw chf dkk sek nok isk pln czk huf ron bgn brl mxn cad aud nzd hkd sgd zar thb ils aed sar uah idr myr php vnd egp kzt gel twd ars clp cop pen'.split(' '));

// ── Units ────────────────────────────────────────────────────────────────────────────────────────────────────────
// Each unit: dimension, size in the dimension's base unit (metre, kilogram, litre, metre per second) and system.
const UNITS={mm:['length',.001,'metric','mm'],cm:['length',.01,'metric','cm'],m:['length',1,'metric','m'],km:['length',1000,'metric','km'],
 in:['length',.0254,'imperial','in'],ft:['length',.3048,'imperial','ft'],yd:['length',.9144,'imperial','yd'],mi:['length',1609.344,'imperial','mi'],
 g:['weight',.001,'metric','g'],kg:['weight',1,'metric','kg'],oz:['weight',.028349523125,'imperial','oz'],lb:['weight',.45359237,'imperial','lb'],
 ml:['volume',.001,'metric','ml'],cl:['volume',.01,'metric','cl'],dl:['volume',.1,'metric','dl'],l:['volume',1,'metric','L'],
 floz:['volume',.0295735295625,'imperial','fl oz'],gal:['volume',3.785411784,'imperial','gal'],
 kmh:['speed',1/3.6,'metric','km/h'],mph:['speed',.44704,'imperial','mph'],
 c:['temperature',1,'metric','°C'],f:['temperature',1,'imperial','°F'],k:['temperature',1,'metric','K']};
const ALIAS={};
for(const [unit,names] of Object.entries({mm:'millimeter|millimeters|millimetre|millimetres',cm:'centimeter|centimeters|centimetre|centimetres|cms',
 m:'meter|meters|metre|metres',km:'kilometer|kilometers|kilometre|kilometres|kms',in:'inch|inches|"|″|”',ft:"foot|feet|'|′|’",yd:'yard|yards|yds',mi:'mile|miles',
 g:'gram|grams|gramme|grammes|gr',kg:'kilo|kilos|kilogram|kilograms|kgs',oz:'ounce|ounces',lb:'lbs|pound|pounds',ml:'milliliter|milliliters|millilitre|millilitres',
 l:'liter|liters|litre|litres|ltr|lt',floz:'fl oz|fl. oz|fl.oz|fluid ounce|fluid ounces',gal:'gallon|gallons',kmh:'km/h|kph|kmph|km/hr',mph:'mi/h',
 c:'°c|ºc|celsius|centigrade',f:'°f|ºf|fahrenheit',k:'kelvin'}))for(const n of [unit,...names.split('|')])ALIAS[n]=unit;
for(const unit of Object.keys(UNITS))ALIAS[unit]??=unit;
delete ALIAS.k;// a bare "k" is thousand, never kelvin ("to k" works as a target)
// "20 c", "20°c", "20 °C", "20 degrees c", "70 deg f"
const unitOf=token=>{const t=String(token||'').trim().toLowerCase().replace(/(?<!fl)\.$/,'').replace(/^deg(?:rees?)?\s*/,'°').replace(/\s+/g,' ');if(ALIAS[t])return ALIAS[t];
 const temp=ALIAS[t.replace(/^°\s*/,'')];return t.startsWith('°')&&(temp==='c'||temp==='f')?temp:null;};
const LABELS={length:'Length',weight:'Weight',volume:'Volume',speed:'Speed',temperature:'Temperature',height:'Height'};
const toC=(v,u)=>u==='f'?(v-32)*5/9:u==='k'?v-273.15:v,fromC=(v,u)=>u==='f'?v*9/5+32:u==='k'?v+273.15:v;
// The other system, at a size people use: 5'10 → cm, 178 cm → 5′ 10″, 5 km → mi, 2 kg → lb, 500 ml → fl oz.
function defaultTarget(unit,base){const [dim,,sys]=UNITS[unit];
 if(dim==='temperature')return unit==='c'?'f':'c';
 if(dim==='speed')return unit==='mph'?'kmh':'mph';
 if(sys==='metric'){if(dim==='length')return base<.5?'in':base<2.5?'ftin':base<1609.344?'ft':'mi';if(dim==='weight')return base<1?'oz':'lb';return base<3.785?'floz':'gal';}
 if(dim==='length')return base<2.5?'cm':base<1000?'m':'km';if(dim==='weight')return base<1?'g':'kg';return base<1?'ml':'l';}

// ── Formatting ───────────────────────────────────────────────────────────────────────────────────────────────────
// Units: three significant digits (whole numbers from 1000). Copied values are bare numbers in the region's style.
function amount(v,locale,{group=true}={}){const abs=Math.abs(v),opts=abs>=1000?{maximumFractionDigits:0}:abs===0?{}:{maximumSignificantDigits:3};
 try{return new Intl.NumberFormat(locale,{...opts,useGrouping:group}).format(v);}catch{return String(+v.toPrecision(3));}}
function money(v,code,locale,{bare=false,whole=false,own=''}={}){let d=whole&&Number.isInteger(v)?0:digitsOf(code);if(v&&Math.abs(v)<.01)d=Math.min(8,Math.ceil(-Math.log10(Math.abs(v)))+1);
 try{return bare?new Intl.NumberFormat(locale,{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:false}).format(v):new Intl.NumberFormat(locale,{style:'currency',currency:code,currencyDisplay:code===own||code===regionOf(locale)?'narrowSymbol':'symbol',minimumFractionDigits:d,maximumFractionDigits:d}).format(v);}
 catch{return v.toFixed(d)+(bare?'':' '+code);}}
function feetInches(metres){let inches=Math.round(metres/.0254),ft=Math.floor(inches/12);inches-=ft*12;return {text:`${ft}′ ${inches}″`,copy:`${ft}′${inches}″`};}
// The locale's own currency may use its short sign (₺ in Turkey); others are spelled so they cannot be mistaken (US$ in
// Canada, DKK next to SEK).
const regionOf=locale=>{try{return REGION_CURRENCY[new Intl.Locale(locale).maximize().region]||'';}catch{return '';}};
const currencyName=(code,language)=>{try{return new Intl.DisplayNames([language||'en','en'],{type:'currency'}).of(code)||code;}catch{return code;}};

// ── Time zones ───────────────────────────────────────────────────────────────────────────────────────────────────
// Places come from the system's own zone list ("tokyo", "new york", "istanbul") plus a few well-known cities and
// the US/European abbreviations people type. An abbreviation means the zone, so "3pm est" in July is New York time.
const ZONE_ALIAS={utc:'UTC',gmt:'UTC',est:'America/New_York',edt:'America/New_York',et:'America/New_York',cst:'America/Chicago',cdt:'America/Chicago',ct:'America/Chicago',
 mst:'America/Denver',mdt:'America/Denver',pst:'America/Los_Angeles',pdt:'America/Los_Angeles',pt:'America/Los_Angeles',bst:'Europe/London',cet:'Europe/Paris',cest:'Europe/Paris',
 eet:'Europe/Athens',eest:'Europe/Athens',trt:'Europe/Istanbul',msk:'Europe/Moscow',jst:'Asia/Tokyo',kst:'Asia/Seoul',aest:'Australia/Sydney',aedt:'Australia/Sydney',
 'san francisco':'America/Los_Angeles',sf:'America/Los_Angeles',la:'America/Los_Angeles',seattle:'America/Los_Angeles',nyc:'America/New_York',boston:'America/New_York',
 washington:'America/New_York',miami:'America/New_York',atlanta:'America/New_York',dallas:'America/Chicago',houston:'America/Chicago',austin:'America/Chicago',
 montreal:'America/Toronto',ankara:'Europe/Istanbul',izmir:'Europe/Istanbul',munich:'Europe/Berlin',hamburg:'Europe/Berlin',barcelona:'Europe/Madrid',milan:'Europe/Rome',
 geneva:'Europe/Zurich',beijing:'Asia/Shanghai',delhi:'Asia/Kolkata','new delhi':'Asia/Kolkata',mumbai:'Asia/Kolkata',bangalore:'Asia/Kolkata',kiev:'Europe/Kyiv',
 osaka:'Asia/Tokyo',kyoto:'Asia/Tokyo','abu dhabi':'Asia/Dubai',doha:'Asia/Qatar',tel_aviv:'Asia/Jerusalem','tel aviv':'Asia/Jerusalem',
 uk:'Europe/London',england:'Europe/London',japan:'Asia/Tokyo',korea:'Asia/Seoul',china:'Asia/Shanghai',india:'Asia/Kolkata',germany:'Europe/Berlin',france:'Europe/Paris',
 spain:'Europe/Madrid',italy:'Europe/Rome',turkey:'Europe/Istanbul','türkiye':'Europe/Istanbul',netherlands:'Europe/Amsterdam',sweden:'Europe/Stockholm',denmark:'Europe/Copenhagen',norway:'Europe/Oslo'};
// "<place> time" only for these (and the aliases above), so "wake time" or "easter time" stay searches; "time in X"
// takes any city the system knows.
const CITIES=new Set('london|paris|berlin|madrid|rome|lisbon|amsterdam|brussels|vienna|zurich|stockholm|oslo|copenhagen|helsinki|reykjavik|dublin|athens|istanbul|moscow|kyiv|warsaw|prague|budapest|bucharest|sofia|belgrade|dubai|riyadh|tehran|karachi|kolkata|dhaka|bangkok|jakarta|singapore|kuala lumpur|manila|hong kong|shanghai|taipei|seoul|tokyo|sydney|melbourne|brisbane|perth|auckland|honolulu|anchorage|los angeles|denver|chicago|new york|toronto|vancouver|mexico city|bogota|lima|santiago|sao paulo|buenos aires|cairo|johannesburg|lagos|nairobi|casablanca|jerusalem|baku|tbilisi'.split('|'));
Object.assign(ZONE_ALIAS,{kolkata:'Asia/Kolkata',calcutta:'Asia/Kolkata','ho chi minh':'Asia/Ho_Chi_Minh',saigon:'Asia/Ho_Chi_Minh',kyiv:'Europe/Kyiv'});
const ABBREVIATION=/^(utc|gmt|e[sd]?t|c[sd]?t|m[sd]t|p[sd]?t|bst|cest?|eest?|trt|msk|jst|kst|aed?st)$/i;
let zoneNames=null;
function zoneOf(text,strict=false){const t=String(text||'').trim().toLowerCase().replace(/\s+/g,' ');if(!t)return null;if(ZONE_ALIAS[t])return ZONE_ALIAS[t];if(strict&&!CITIES.has(t))return null;
 if(!zoneNames){zoneNames=new Map();try{for(const z of Intl.supportedValuesOf('timeZone')){const city=z.split('/').pop().replace(/_/g,' ').toLowerCase();if(z.includes('/')&&!zoneNames.has(city))zoneNames.set(city,z);}}catch{}}
 return zoneNames.get(t)||null;}
// "EST" stays EST; anything else shows the zone's city ("sf" → Los Angeles).
const placeName=(zone,typed)=>ABBREVIATION.test(String(typed).trim())?String(typed).trim().toUpperCase():zone==='UTC'?'UTC':zone.split('/').pop().replace(/_/g,' ');
function zoneParts(zone,t){const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:zone,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(t).map(x=>[x.type,x.value]));
 return {y:+p.year,m:+p.month,d:+p.day,h:+p.hour%24,min:+p.minute};}
const zoneOffset=(zone,t)=>{const p=zoneParts(zone,t);return Date.UTC(p.y,p.m-1,p.d,p.h,p.min)-Math.floor(t/6e4)*6e4;};
// The moment that a wall-clock time today in a zone is.
function wallTime(zone,h,min,now){const p=zoneParts(zone,now),guess=Date.UTC(p.y,p.m-1,p.d,h,min);let t=guess-zoneOffset(zone,guess);const again=guess-zoneOffset(zone,t);return again!==t?again:t;}
// "3pm", "3:30 pm", "15:00", "9.30 am"; a dot only with am/pm, so "9.11 new york" is not a time.
function parseClock(text){const s=String(text).trim().toLowerCase();const m=/^(\d{1,2})(?:([:.])(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/.exec(s);if(!m)return null;let h=+m[1],min=+(m[3]||0);const ap=m[4]?.[0];
 if(!ap&&m[2]!==':')return null;// "15 tokyo" is not a time; "15:00 tokyo" and "3pm tokyo" are
 if(ap){if(h<1||h>12)return null;h=h%12+(ap==='p'?12:0);}if(h>23||min>59)return null;return [h,min];}
const dayName=(t,zone,language)=>new Intl.DateTimeFormat(language||'en',{weekday:'long',timeZone:zone}).format(t);
// 24-hour clocks read 06:44, 12-hour ones 6:44 AM.
const clock=(t,zone,locale)=>{const h24=new Intl.DateTimeFormat(locale,{hour:'numeric'}).resolvedOptions().hourCycle?.startsWith('h2');return new Intl.DateTimeFormat(locale,{hour:h24?'2-digit':'numeric',minute:'2-digit',timeZone:zone}).format(t);};
function hoursApart(zone,local,t,tr){const diff=(zoneOffset(zone,t)-zoneOffset(local,t))/36e5;if(!diff)return tr('Same time as you');
 const n=new Intl.NumberFormat('en',{maximumFractionDigits:2}).format(Math.abs(diff));return tr(diff>0?'{n} h ahead of you':'{n} h behind you').replace('{n}',n);}
function times(q,{locale,language,timeZone,now,t}){
 const local=timeZone||Intl.DateTimeFormat().resolvedOptions().timeZone,s=q.trim();
 // "time in tokyo", "what time is it in tokyo", "saat tokyo" (any place) and "tokyo time" (known places only)
 let m=/^(?:what(?:'s| is)?\s+)?(?:the\s+)?(?:current\s+)?time\s+(?:is\s+it\s+)?in\s+(.+?)\??$/i.exec(s)||/^saat\s+(.+)$/i.exec(s),zone=m&&zoneOf(m[1]);
 if(!m){m=/^(.+?)\s+time$/i.exec(s);zone=m&&zoneOf(m[1],true);}
 if(m){if(!zone)return [];const here=dayName(now,local,language)!==dayName(now,zone,language);
  return [{title:clock(now,zone,locale)+(here?' · '+dayName(now,zone,language):''),detail:placeName(zone,m[1])+' · '+hoursApart(zone,local,now,t),copy:clock(now,zone,locale),icon:'clock'}];}
 // "3pm est", "15:00 london", "9:30 am new york" → your time
 m=/^(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?)\s+(?:in\s+)?([\p{L} ._'-]+)$/iu.exec(s);
 if(m){const c=parseClock(m[1]);zone=zoneOf(m[2]);if(!c||!zone||zone===local)return [];const at=wallTime(zone,c[0],c[1],now);
  const shift=dayName(at,local,language)!==dayName(at,zone,language)?' · '+dayName(at,local,language):'';
  return [{title:clock(at,local,locale)+shift,detail:t('{time} in {place}').replace('{time}',clock(at,zone,locale)).replace('{place}',placeName(zone,m[2]))+' · '+t('your time'),copy:clock(at,local,locale),icon:'clock'}];}
 return [];}

// ── Reading the typed text ───────────────────────────────────────────────────────────────────────────────────────
// The target follows the LAST "to", "in", "=" or "→", so "5 ft 10 in to cm" and "10 in in cm" read right.
const TARGET=/^(.+)(?:\s(?:to|in|into|as|kaç|kac)\s|\s*(?:=|→|->)\s*)(.+?)\??$/i;
// Words that are also currency codes; as the first word of a bare pair they are English ("try php", "gel pen").
const WORDLIKE=new Set('try pen cop gel php ron ars all cup top mop bob mad sos lak'.split(' '));
// Units glued to the number ("5km", "70f", "-5c") but not one-letter g, m or l: "5g" and "3m" are searches.
const GLUE_OK=unit=>!['g','m','l'].includes(unit);
// "100 eur", "26,59 kr.", "$40", "kr 26,59", "5k usd", "€1.5m" → {raw number, token}; read as money or a unit later.
function readAmount(text){const s=text.trim();
 let m=new RegExp(`^(${NUM})(\\s*)([^\\d\\s].*)$`,'i').exec(s);
 if(m){const unit=unitOf(m[3]);if((unit&&(m[2]||GLUE_OK(unit)))||currencyCodes(m[3]))return {raw:m[1],token:m[3],glued:!m[2]};}
 m=new RegExp(`^(${NUM})\\s*(k|m|bn|mn)\\s*([^\\d\\s].*)$`,'i').exec(s);
 if(m&&currencyCodes(m[3]))return {raw:m[1],token:m[3],mult:m[2]};
 // Prefix: a sign or a code ("$40", "€5", "kr 26,59", "USD 100"), never a word like "rs6" or "fr 24".
 m=new RegExp(`^(\\D+?)\\s*(${NUM})\\s*(k|m|bn|mn)?$`,'i').exec(s);
 if(m){const p=m[1].trim(),lower=p.toLowerCase().replace(/\.$/,'');if((/[^a-z]/i.test(p)||lower==='kr'||lower==='tl'||/^[A-Z]{3}$/.test(p)||(/^[a-z]{3}$/.test(p)&&COMMON.has(p)&&!WORDLIKE.has(p)))&&currencyCodes(p))return {raw:m[2],token:m[1],mult:m[3],prefix:true};}
 return null;}
const MULT={k:1e3,m:1e6,mn:1e6,bn:1e9};
// 5'10, 5'10", 5′10″, 5ft10, 5 ft 10 in, 5 feet 10 (feet 1–8, inches 0–11)
const HEIGHT=/^([1-8])\s*(?:'|′|’|ft|feet|foot)\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:"|″|”|''|’’|in|inch|inches)?$/i;

function convert(query,options={}){const q=String(query||'').trim().replace(/\s+/g,' ');if(!q||q.length>60)return [];
 // While a target is still being typed ("100 usd to", "100 usd to e") the plain answer stays.
 let rows=read(q,options);if(!rows.length){const m=/^(.*\S)\s+(?:t|to|i|in|int|into|=|→|kaç|kac)$/i.exec(q);if(m&&!/\d\s+in$/i.test(q))rows=read(m[1],options);}
 return rows.slice(0,4).map((r,i)=>({id:'convert:'+i,kind:'convert',hint:'Copy',icon:r.icon||'convert',...r}));}
function read(q,{country:typed='US',locale='en-US',language='en',rates=null,timeZone,now=Date.now(),t=k=>k}={}){
 const country=regionOfPlace(typed,timeZone||Intl.DateTimeFormat().resolvedOptions().timeZone),out=[],table=rates?.rates||null,own=regionCurrency(country);
 if(!/\d|time|saat/i.test(q)&&!/^[a-z]{3}\s+(?:(?:to|in)\s+)?[a-z]{3}$/i.test(q))return out;
 const unitRow=(value,unit,target)=>{const [dim,size,,label]=UNITS[unit];let base=dim==='temperature'?toC(value,unit):value*size;target=target||defaultTarget(unit,base);
  const src=new Intl.NumberFormat(locale,{maximumFractionDigits:6}).format(value)+(/^°/.test(label)?'':' ')+label;// as typed: 42,195 km
  if(target==='ftin'){const f=feetInches(base);return {title:f.text,detail:`${src} · ${t(LABELS.height)}`,copy:f.copy};}
  const [tdim,tsize,,tlabel]=UNITS[target];if(tdim!==dim||target===unit)return null;const v=dim==='temperature'?fromC(base,target):base/tsize;
  return {title:amount(v,locale)+(/^°/.test(tlabel)?'':' ')+tlabel,detail:`${src} · ${t(LABELS[dim])}`,copy:amount(v,locale,{group:false})};};
 // Times first: they read words, not numbers.
 out.push(...times(q,{locale,language,timeZone,now,t}));if(out.length)return out;
 // A target after the last "to", "in", "=" or "→" ("100 eur to gbp", "178 cm in ft"); "100 eur gbp" and "10 in cm" work too.
 let source=q,target=null;const split=TARGET.exec(q);
 if(split&&(readAmount(split[1])||HEIGHT.test(split[1])||/^[a-z$€£¥₺]{1,4}$/i.test(split[1].trim()))){source=split[1].trim();target=split[2].trim();}
 else{const two=/^(.+\S)\s+([a-z$€£¥₺]{1,4})$/i.exec(q);if(two&&!readAmount(q)&&readAmount(two[1])&&(currencyCodes(two[2])||unitOf(two[2])))[source,target]=[two[1],two[2]];}
 const targetUnit=target?(target.toLowerCase()==='k'||target.toLowerCase()==='kelvin'?'k':unitOf(target)):null,targetMoney=target&&table?currencyCodes(target,table,country):null;
 if(target&&!targetUnit&&!targetMoney&&!/^(?:ft|feet|foot)$/i.test(target))target=null;// not a unit yet: answer without it
 // Height: 5'10 → cm
 const h=HEIGHT.exec(source);if(h){const ft=+h[1],inch=parseNumber(h[2],false);if(inch!==null&&inch<12){const metres=ft*.3048+inch*.0254,want=target?targetUnit:'cm';
  if(want&&UNITS[want]?.[0]==='length'){const v=metres/UNITS[want][1];out.push({title:amount(v,locale)+' '+UNITS[want][3],detail:`${ft}′ ${amount(inch,locale)}″ · ${t(LABELS.height)}`,copy:amount(v,locale,{group:false})});}}
  return out;}
 // Currency pair without an amount: "usd try", "eur to usd", "EUR GBP" → one unit
 let a=readAmount(source);
 if(!a&&table){const pair=/^([a-z$€£¥₺]{1,4})\s+([a-z$€£¥₺]{1,4})$/i.exec(q);
  if(target&&targetMoney&&currencyCodes(source,table,country))a={raw:'1',token:source};
  else if(pair&&!WORDLIKE.has(pair[1])&&currencyCodes(pair[1],table,country)&&currencyCodes(pair[2],table,country)){a={raw:'1',token:pair[1]};target=pair[2];}}
 if(!a)return out;
 // Currencies: one row per possible currency (at most four), each converted to the region's currency and dollars.
 const codes=table&&!targetUnit?currencyCodes(a.token,table,country):null,wanted=target?currencyCodes(target,table,country):null;
 if(codes&&(!target||wanted)&&String(a.token).trim().toLowerCase()!==String(target||'').trim().toLowerCase()){const value=parseNumber(a.raw,true)*(a.mult?MULT[a.mult.toLowerCase()]:1);let list=codes;
  if(Number.isFinite(value)){
   // Icelandic krónur have no decimals, so "26,59 kr" is not ISK; four is plenty.
   if(list.length>1&&!Number.isInteger(value))list=list.filter(c=>digitsOf(c)>0);list=list.slice(0,4);
   if(wanted)for(const from of list){for(const code of wanted.filter(c=>c!==from).slice(0,wanted.length>1?4:1))out.push(moneyRow(value,from,[code]));}
   else for(const from of list){let to=[own,'USD'].filter((c,i,all)=>c!==from&&all.indexOf(c)===i&&table[c]);if(!to.length)to=[from==='EUR'?'USD':'EUR'];out.push(moneyRow(value,from,to));}}}
 function moneyRow(value,from,to){const values=to.map(c=>value/table[from]*table[c]),approx=rates.stale?'≈ ':'',when=new Date(rates.date+'T12:00:00Z');
  const date=rates.date?new Intl.DateTimeFormat(language||'en',{day:'numeric',month:'short',...(when.getUTCFullYear()!==new Date(now).getUTCFullYear()?{year:'numeric'}:{})}).format(when):'';
  return {title:approx+values.map((v,i)=>money(v,to[i],locale,{own})).join(' · '),detail:`${money(value,from,locale,{whole:true,own})} · ${currencyName(from,language)}`+(date?' · '+t(rates.stale?'offline rates, {date}':'rates of {date}').replace('{date}',date):''),copy:money(values[0],to[0],locale,{bare:true}),icon:'convert',currency:true};}
 // Units ("pounds" is both money and weight, so both rows can appear unless a target picks one).
 if(!a.prefix&&!a.mult&&!targetMoney){const unit=unitOf(a.token),value=parseNumber(a.raw,false);if(unit&&value!==null&&(!a.glued||GLUE_OK(unit))){
  const want=target?(/^(?:ft|feet|foot)$/i.test(target)&&UNITS[unit][0]==='length'&&value*UNITS[unit][1]>=.3&&value*UNITS[unit][1]<2.5?'ftin':targetUnit):null;
  if(!target||want){const row=unitRow(value,unit,want);if(row)out.push(row);}}}
 return out;}

// ── Exchange rates ───────────────────────────────────────────────────────────────────────────────────────────────
// One list of rates against the dollar, fetched at most every 12 hours and only when Beam shows a currency row.
// open.er-api.com (keyless, about 160 currencies) first, the ECB's rates via Frankfurter as a fallback. No query or
// cookie goes with the request. Rates older than three days, and the bundled snapshot, are marked offline (≈).
const SOURCES=[
 {url:'https://open.er-api.com/v6/latest/USD',read:d=>d?.result==='success'&&d.rates?{date:new Date((d.time_last_update_unix||0)*1000).toISOString().slice(0,10),rates:d.rates}:null},
 {url:'https://api.frankfurter.dev/v1/latest?base=USD',read:d=>d?.rates?{date:d.date,rates:{...d.rates,USD:1}}:null}];
const DAY=864e5,REFRESH=12*36e5;
const validRates=d=>d&&typeof d.date==='string'&&d.rates&&d.rates.USD===1&&Object.values(d.rates).every(v=>typeof v==='number'&&v>0)&&Object.keys(d.rates).length>=20;
function createRates({file,snapshot,fetch,now=()=>Date.now(),changed=()=>{}}){
 let data=null,busy=null,tried=0;
 function load(){if(data)return data;try{const d=JSON.parse(fs.readFileSync(file,'utf8'));if(validRates(d))data=d;}catch{}
  if(!data||(validRates(snapshot)&&snapshot.date>data.date))data={...snapshot,fetchedAt:0};return data;}
 function get(){const d=load();return {date:d.date,rates:d.rates,stale:!d.fetchedAt||now()-d.fetchedAt>3*DAY};}
 function refresh(){const d=load();if(busy||now()-(d.fetchedAt||0)<REFRESH||now()-tried<30*60*1000)return busy;tried=now();
  busy=(async()=>{for(const s of SOURCES){try{const res=await fetch(s.url,{credentials:'omit',signal:AbortSignal.timeout(6000)});if(!res.ok)continue;const next=s.read(await res.json());
    if(validRates(next)){data={...next,fetchedAt:now()};try{fs.writeFileSync(file,JSON.stringify(data));}catch{}try{changed();}catch{}return true;}}catch{}}return false;})().finally(()=>{busy=null;});
  return busy;}
 return {get,refresh};}

module.exports={regionOfPlace,convert,createRates,parseNumber,currencyCodes,regionCurrency,unitOf,validRates,SOURCES};
