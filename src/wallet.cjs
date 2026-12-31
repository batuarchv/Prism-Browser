const {randomUUID}=require('node:crypto');
// Payment cards and contact cards for AutoFill (0.56). Both live in Keychain-encrypted files (cards.enc and
// addresses.enc, see secure-file.cjs). Security codes are never stored. list() hands out masked metadata only; the full
// number leaves this module only through get(), which main.cjs calls after Touch ID.
const BRANDS=[['amex','American Express',/^3[47]/],['visa','Visa',/^4/],['mastercard','Mastercard',/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/],['troy','Troy',/^9792/],['mir','Mir',/^220[0-4]/],['discover','Discover',/^(6011|65|64[4-9])/],['unionpay','UnionPay',/^62/],['jcb','JCB',/^35(2[89]|[3-8])/],['diners','Diners Club',/^3(0[0-5]|[68])/],['maestro','Maestro',/^(5[06-8]|6)/]];
function brandOf(number){const n=String(number||'');const hit=BRANDS.find(([, ,re])=>re.test(n));return hit?{id:hit[0],name:hit[1]}:{id:'card',name:'Card'};}
function luhn(number){let sum=0,odd=false;for(let i=number.length-1;i>=0;i--){let n=Number(number[i]);if(odd){n*=2;if(n>9)n-=9;}sum+=n;odd=!odd;}return sum%10===0;}
const digits=value=>String(value??'').replace(/[\s\-.]/g,'');
const clean=(value,max)=>String(value??'').replace(/[\u0000-\u0009\u000b-\u001f\u007f‪-‮⁦-⁩]/g,' ').replace(/[ \t]+/g,' ').trim().slice(0,max);
const oneLine=(value,max)=>clean(value,max).replace(/\s*\n\s*/g,', ');
function expiry(month,year){month=Number(month);year=Number(year);if(year>=0&&year<100)year+=2000;return {month,year};}
const expired=c=>{const now=new Date();return c.year<now.getFullYear()||c.year===now.getFullYear()&&c.month<now.getMonth()+1;};
// Checks a card's fields. allowExpired is for imports, which keep the date and skip the card later.
function validCard(value,{allowExpired=false}={}){
 const number=digits(value?.number);
 if(!/^\d{12,19}$/.test(number))throw Error('Enter a valid card number.');
 if(!luhn(number))throw Error('Check the card number.');
 const {month,year}=expiry(value.month,value.year),now=new Date().getFullYear();
 if(!Number.isInteger(month)||month<1||month>12||!Number.isInteger(year)||year<now-(allowExpired?25:0)||year>now+30)throw Error('Enter a valid expiry month and year.');
 if(!allowExpired&&expired({month,year}))throw Error('This card has expired.');
 const name=oneLine(value.name,150);if(!name)throw Error('Enter the name on the card.');
 return {name,number,month,year,nickname:oneLine(value.nickname,60)};
}
// A new card record. Ids are minted here only; updates keep the old one.
function card(value,options){const v=validCard(value,options);return {id:randomUUID(),name:v.name,number:v.number,month:v.month,year:v.year,...(v.nickname?{nickname:v.nickname}:{}),addedAt:Date.now(),...(value?.source?{source:oneLine(value.source,60)}:{})};}
function masked(c){const brand=brandOf(c.number);return {id:c.id,name:c.name,last4:c.number.slice(-4),month:c.month,year:c.year,brand:brand.id,brandName:brand.name,nickname:c.nickname||'',expired:expired(c),usedAt:c.usedAt||0,source:c.source||''};}
// What menus show: "Visa •••• 4242", or the nickname when there is one. Never more than the last four digits.
function cardLabel(c){const m=c.last4?c:masked(c);return (m.nickname||m.brandName)+' •••• '+m.last4;}

// Contact cards, what Safari's AutoFill → Contact offers. Any one of name, email, phone or street is enough.
const ADDRESS_FIELDS={name:150,given:80,family:80,organization:150,email:254,phone:40,street:300,district:100,city:100,state:100,postalCode:20,country:60};
function address(value){
 const out={};for(const [key,max] of Object.entries(ADDRESS_FIELDS)){const v=key==='street'?clean(value?.[key],max).split('\n').map(s=>s.trim()).filter(Boolean).slice(0,3).join('\n'):oneLine(value?.[key],max);if(v)out[key]=v;}
 if(!out.name&&(out.given||out.family))out.name=[out.given,out.family].filter(Boolean).join(' ');
 if(out.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email))throw Error('Check the email address.');
 if(!out.name&&!out.email&&!out.street&&!out.phone)throw Error('Enter a name, email, phone or street address.');
 return out;
}
// A contact with only a phone number is known by that number.
const addressKey=a=>[a.name,a.email,a.street,a.postalCode].map(v=>String(v||'').toLowerCase().replace(/[\s,.]+/g,'')).join('|').replace(/^\|\|\|$/,()=>'tel:'+String(a.phone||'').replace(/\D/g,''));
const addressLabel=a=>a.name||a.email||a.phone||String(a.street||'').split('\n')[0]||'Contact';
const addressDetail=a=>[String(a.street||'').split('\n')[0],a.city,a.email].filter(v=>v&&v!==addressLabel(a)).join(', ').slice(0,80);

function createWallet({read,write,readAddresses=()=>[],writeAddresses=async()=>{}}){
 return {
  list:()=>read().map(masked).sort((a,b)=>(b.usedAt-a.usedAt)||a.name.localeCompare(b.name)),
  // A number that is already saved is updated (name, expiry, nickname) rather than saved twice.
  save(value){const v=validCard(value);const rows=read(),prior=rows.find(c=>c.number===v.number);
   if(prior)return write(rows.map(c=>c===prior?{...prior,name:v.name,month:v.month,year:v.year,...(v.nickname?{nickname:v.nickname}:{})}:c));
   return write([...rows,card(value)]);},
  update(id,changes={}){const rows=read(),prior=rows.find(c=>c.id===id);if(!prior)throw Error('That card is no longer saved.');
   const pick=k=>changes[k]!==undefined?changes[k]:prior[k];const v=validCard({name:pick('name'),number:prior.number,month:pick('month'),year:pick('year'),nickname:pick('nickname')},{allowExpired:true});
   const next={...prior,name:v.name,month:v.month,year:v.year};if(v.nickname)next.nickname=v.nickname;else delete next.nickname;return write(rows.map(c=>c.id===id?next:c));},
  remove(id){return write(read().filter(c=>c.id!==id));},
  get:id=>read().find(c=>c.id===id),
  // For the save offer: 'same' (already saved as is), 'newer' (saved with another expiry) or null.
  known(value){const n=digits(value?.number),c=read().find(c=>c.number===n);if(!c)return null;const e=expiry(value.month,value.year);return c.month===e.month&&c.year===e.year?{state:'same',id:c.id}:{state:'newer',id:c.id};},
  touch(id){const rows=read();if(!rows.some(c=>c.id===id))return;return write(rows.map(c=>c.id===id?{...c,usedAt:Date.now(),uses:(c.uses||0)+1}:c));},
  // Imports keep what Prism already has: a saved number only takes a later expiry and a missing nickname. Expired cards
  // are counted and skipped.
  mergeCards(incoming,source){const next=read();let added=0,updated=0,skipped=0;
   for(const raw of incoming){let v;try{v=validCard(raw,{allowExpired:true});}catch{skipped++;continue;}if(expired(v)){skipped++;continue;}
    const i=next.findIndex(c=>c.number===v.number);
    if(i<0){next.push(card({...v,source}));added++;continue;}
    const prior=next[i],later=v.year*12+v.month>prior.year*12+prior.month,nick=!prior.nickname&&v.nickname;
    if(later||nick){next[i]={...prior,...(later?{month:v.month,year:v.year}:{}),...(nick?{nickname:v.nickname}:{})};updated++;}}
   return {next,added,updated,skipped};},
  addresses:()=>readAddresses().map(a=>({...a,label:addressLabel(a),detail:addressDetail(a)})).sort((a,b)=>(b.usedAt||0)-(a.usedAt||0)),
  getAddress:id=>readAddresses().find(a=>a.id===id),
  saveAddress(value){const v=address(value);const rows=readAddresses();const own=value?.id?rows.findIndex(a=>a.id===value.id):-1,i=own>=0?own:rows.findIndex(a=>addressKey(a)===addressKey(v));
   if(i>=0){const next=[...rows],old=rows[i],keep=old.name===v.name?{...(old.given&&!v.given?{given:old.given}:{}),...(old.family&&!v.family?{family:old.family}:{})}:{};next[i]={id:old.id,...keep,...v,addedAt:old.addedAt,...(rows[i].usedAt?{usedAt:rows[i].usedAt}:{}),...(rows[i].source?{source:rows[i].source}:{})};return writeAddresses(next);}
   return writeAddresses([...rows,{id:randomUUID(),...v,addedAt:Date.now(),...(value?.source?{source:oneLine(value.source,60)}:{})}]);},
  // For the save offer: 'same' (saved, nothing new in it), 'newer' (this name at this street, with a field that is new or
  // different; id and what the saved one already has are kept in value), or null.
  knownAddress(value){let v;try{v=address(value);}catch{return null;}const norm=x=>String(x||'').toLowerCase().replace(/[\s,.\-()]+/g,''),near=k=>rows.filter(a=>norm(a[k])===norm(v[k]));const rows=readAddresses();
   const hit=near('name').find(a=>norm(a.street)===norm(v.street)&&(!a.postalCode||!v.postalCode||norm(a.postalCode)===norm(v.postalCode)));if(!hit)return null;
   const changed=Object.keys(v).some(k=>k!=='given'&&k!=='family'&&norm(v[k])!==norm(hit[k]));return changed?{state:'newer',id:hit.id,value:{...hit,...v,id:hit.id}}:{state:'same',id:hit.id};},
  removeAddress(id){return writeAddresses(readAddresses().filter(a=>a.id!==id));},
  touchAddress(id){const rows=readAddresses();if(!rows.some(a=>a.id===id))return;return writeAddresses(rows.map(a=>a.id===id?{...a,usedAt:Date.now()}:a));},
  // Same address (name, email, street, postcode) → missing fields are filled in, nothing is overwritten.
  mergeAddresses(incoming,source){const next=readAddresses();let added=0,skipped=0;
   for(const raw of incoming){let v;try{v=address(raw);}catch{skipped++;continue;}const i=next.findIndex(a=>addressKey(a)===addressKey(v));
    if(i>=0){next[i]={...v,...next[i]};continue;}next.push({id:randomUUID(),...v,addedAt:Date.now(),...(source?{source}:{})});added++;}
   return {next,added,skipped};}
 };
}
module.exports={card,validCard,address,luhn,brandOf,masked,cardLabel,addressLabel,addressDetail,expired,createWallet,ADDRESS_FIELDS};
