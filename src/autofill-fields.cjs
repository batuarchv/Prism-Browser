// AutoFill field finder and filler for cards and contact cards (0.56). pageFill runs inside the page (the main frame's
// isolated world, or a payment frame), so it is plain DOM code with no closures; it is turned into a script string with
// fillScript(). It fills only the form around the field the person picked, only visible fields, never security codes
// or passwords, and never submits anything.
function pageFill(payload){
 const RX={
  csc:/(cvv|cvc|csc|cvn|security.?code|güvenlik.?kod|card.?code|código de seguridad|code de sécurité|prüfnummer)/i,
  ccNumber:/(card.?(number|num|no\b|nr)|cc.?num|ccnumber|cardnum|kart.?(numara|no\b)|numara.*kart|n[uú]mero.*(tarjeta|cart[aã]o|carte)|num[eé]ro de carte|kartennummer|номер.*карт)/i,
  ccName:/(name.?on.?card|card.?holder|cardholder|holder.?name|ccname|cc.?name|card.?name|kart.?(sahib|üzerindeki)|titular|nom.*carte|karteninhaber|власник|имя.*карт)/i,
  ccMonth:/(exp\w*.?(month|mm)\b|cc.?month|card.?month|^(mm|month|ay)$|son kullanma.*ay|mes de|mois d)/i,
  ccYear:/(exp\w*.?(year|yy)|cc.?year|card.?year|^(yy|yyyy|year|yıl)$|son kullanma.*yıl|año de|année d)/i,
  ccExp:/(exp(iry|iration|\b)|son kullanma|\bskt\b|vencimiento|validade|caducidad|valid.?(thru|until)|date d.?expiration|ablauf|gültig|термін|mm.?\/.?(yy|aa))/i,
  email:/(e-?mail|e-?posta|correo|courriel)/i,
  tel:/(phone|mobile|\btel\b|telefon|gsm|teléfono|téléphone|celular|телефон)/i,
  given:/(first.?name|given.?name|fname|forename|^ad$|^isim$|^nombre$|prénom|vorname|^ім.я$)/i,
  family:/(last.?name|surname|family.?name|lname|soyad|apellido|nom de famille|nachname|прізвище|фамилия)/i,
  fullName:/(full.?name|^name$|your.?name|ad.?soyad|nombre completo|nom complet|^ad[ıi]n[ıi]z)/i,
  org:/(company|organi[sz]ation|business.?name|firma|şirket|empresa|société|unternehmen)/i,
  line2:/(address.?(line)?.?2|addr.?2|apartment|\bapt\b|suite|daire|unit\b|adres.?2|piso|appartement)/i,
  street:/(street|address|addr|adres|dirección|direccion|endereço|adresse|straße|strasse|вулиц|адрес)/i,
  district:/(district|ilçe|mahalle|neighbou?rhood|barrio|bairro|county|quartier)/i,
  city:/(city|town|şehir|^il$|ciudad|cidade|ville|stadt|місто|город)/i,
  state:/(state|province|region|eyalet|estado|provincia|bundesland|область)/i,
  zip:/(zip|postal|post.?code|posta.?kod|código postal|code postal|\bplz\b|індекс|индекс)/i,
  country:/(country|ülke|país|pays|^land$|країна|страна)/i
 };
 const AC={'cc-number':'ccNumber','cc-name':'ccName','cc-given-name':'ccName','cc-family-name':'ccName','cc-exp':'ccExp','cc-exp-month':'ccMonth','cc-exp-year':'ccYear','cc-csc':'csc',name:'fullName','given-name':'given','family-name':'family',organization:'org',email:'email',tel:'tel','tel-national':'tel','street-address':'street','address-line1':'street','address-line2':'line2','address-line3':'line2','address-level1':'state','address-level2':'city','address-level3':'district','postal-code':'zip',country:'country','country-name':'country',username:'skip','current-password':'skip','new-password':'skip','one-time-code':'skip',off:null,on:null};
 const CARD=new Set(['ccNumber','ccName','ccExp','ccMonth','ccYear']),CONTACT=new Set(['fullName','given','family','org','email','tel','street','line2','district','city','state','zip','country']);
 const fillable=el=>(el instanceof HTMLInputElement&&!['hidden','password','file','checkbox','radio','submit','button','image','reset','range','color','search'].includes(el.type))||el instanceof HTMLSelectElement||el instanceof HTMLTextAreaElement;
 // Visible and of a real size: no hidden, transparent, tiny or far off-screen "bait" fields.
 function visible(el){if(el.disabled||el.readOnly||!el.getClientRects().length)return false;const r=el.getBoundingClientRect();if(r.width<8||r.height<8||r.right<-50||r.bottom<-50-scrollY||r.left>innerWidth+50)return false;
  for(let n=el;n&&n.nodeType===1;n=n.parentElement){const s=getComputedStyle(n);if(s.visibility==='hidden'||s.display==='none'||Number(s.opacity)<0.1)return false;if(n!==el&&s.overflow==='hidden'){const p=n.getBoundingClientRect();if(p.width<4||p.height<4)return false;}}return true;}
 function words(el){const parts=[el.name,el.id,el.getAttribute('placeholder'),el.getAttribute('aria-label'),el.getAttribute('data-testid'),el.getAttribute('autocomplete')];
  for(const l of el.labels||[])parts.push(l.textContent);const by=el.getAttribute('aria-labelledby');if(by)for(const id of by.split(/\s+/))parts.push(document.getElementById(id)?.textContent);
  return parts.filter(Boolean).join(' ').replace(/\s+/g,' ').trim().slice(0,300);}
 function classify(el){
  const tokens=String(el.getAttribute('autocomplete')||'').toLowerCase().trim().split(/\s+/).filter(t=>!/^(section-|shipping$|billing$|home$|work$|mobile$)/.test(t));const ac=tokens.at(-1);
  if(ac&&ac in AC&&AC[ac])return AC[ac]==='skip'?null:AC[ac];
  if(el instanceof HTMLInputElement&&el.type==='email')return 'email';
  if(el instanceof HTMLInputElement&&el.type==='month')return RX.ccExp.test(words(el))?'ccExp':null;
  const w=words(el),plain=el.name||el.id||'';if(RX.csc.test(w))return 'csc';
  if(RX.ccNumber.test(w))return 'ccNumber';if(RX.ccName.test(w))return 'ccName';
  // "Expiry MM/YY" is one box for both, not the month.
  if(/mm ?\/ ?(yy|aa|jj)/i.test(w)||el.maxLength===5&&RX.ccExp.test(w))return 'ccExp';
  if(RX.ccMonth.test(w)||RX.ccMonth.test(plain))return 'ccMonth';if(RX.ccYear.test(w)||RX.ccYear.test(plain))return 'ccYear';if(RX.ccExp.test(w))return 'ccExp';
  for(const key of ['email','tel','family','given','fullName','org','line2','zip','district','city','state','country','street'])if(RX[key].test(w)||RX[key].test(plain))return key;
  // A phone-type box with no other words is a phone number.
  return el instanceof HTMLInputElement&&el.type==='tel'?'tel':null;}
 const want=payload.kind==='card'?CARD:CONTACT;
 const fieldsIn=root=>[...root.querySelectorAll('input,select,textarea')].filter(fillable);
 // 0.72 save contact: what a sent address form holds, read once by page-preload.cjs in its own isolated world. Contact
 // fields only: card fields, security codes and passwords are never part of it. The first field of a kind wins.
 if(payload.capture){const out={};for(const el of fieldsIn(payload.root)){if(!visible(el))continue;const kind=classify(el);if(!CONTACT.has(kind)||out[kind])continue;
   const o=el instanceof HTMLSelectElement?el.selectedOptions[0]:null,v=String(el instanceof HTMLSelectElement?(o&&o.value?o.textContent:''):el.value).trim().slice(0,300);if(v)out[kind]=v;}
  return {name:out.fullName||[out.given,out.family].filter(Boolean).join(' '),given:out.given,family:out.family,organization:out.org,email:out.email,phone:out.tel,street:[out.street,out.line2].filter(Boolean).join('\n'),district:out.district,city:out.city,state:out.state,postalCode:out.zip,country:out.country};}
 let target=document.activeElement;if(!fillable(target)){const at=Number.isFinite(payload.x)?document.elementFromPoint(payload.x,payload.y):null;target=at?.closest?.('input,select,textarea')||null;}
 // probe: what the focused field is, for the dropdown under it. Only a visible card field counts (never a security code).
 // 0.72: a contact field counts too (name, email, phone, address, company), outside sign-in forms. It needs an
 // autocomplete token that says so, or a form (or box) with another contact field, so a lone "name" box stays quiet.
 if(payload.probe){if(!(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement)||!visible(target))return null;const kind=classify(target),r=target.getBoundingClientRect(),rect={x:r.x,y:r.y,width:r.width,height:r.height};
  if(CARD.has(kind)&&target instanceof HTMLInputElement)return {kind:'card',field:kind,origin:location.origin,rect};
  if(!CONTACT.has(kind)||!payload.contacts||target.value&&!(target instanceof HTMLInputElement&&target.type==='email'))return null;
  let box=target.form;if(!box)for(let n=target.parentElement,depth=0;n&&depth<6&&n!==document.body;n=n.parentElement,depth++){if(fieldsIn(n).filter(visible).length>=2){box=n;break;}}
  if(box?.querySelector('input[type=password]'))return null;
  const tokens=String(target.getAttribute('autocomplete')||'').toLowerCase().trim().split(/\s+/),said=AC[tokens.at(-1)]&&AC[tokens.at(-1)]!=='skip';
  const others=box?new Set(fieldsIn(box).filter(el=>el!==target&&visible(el)).map(classify).filter(k=>CONTACT.has(k)&&k!==kind)).size:0;
  if(!said&&!others)return null;return {kind:'contact',field:kind,origin:location.origin,rect};}
 // The scope is the field's form, or the smallest box around it that holds a couple of fields of this kind.
 let scope=target?.form||null;
 if(!scope&&target){for(let n=target.parentElement,depth=0;n&&depth<10;n=n.parentElement,depth++){const kinds=fieldsIn(n).map(classify).filter(k=>want.has(k));if(new Set(kinds).size>=2){scope=n;break;}if(n===document.body)break;}}
 // A payment frame often holds one field only (the card number on its own page); then the frame is the scope.
 if(!scope)scope=fieldsIn(document).length<=6?document:target?.parentElement||null;
 if(!scope)return {filled:0};
 const d=payload.data,pad=n=>String(n).padStart(2,'0');
 const hint=el=>(el.getAttribute('placeholder')||'')+' '+(el.getAttribute('pattern')||'')+' '+words(el);
 function value(kind,el){
  if(kind==='ccNumber')return payload.allowNumber?d.number:undefined;
  if(kind==='ccName')return d.name;
  if(kind==='ccMonth')return pad(d.month);
  if(kind==='ccYear'){const h=hint(el);return el.maxLength===2||/\b(yy|aa)\b/i.test(h)&&!/(yyyy|aaaa)/i.test(h)?String(d.year).slice(-2):String(d.year);}
  if(kind==='ccExp'){if(el.type==='month')return d.year+'-'+pad(d.month);const h=hint(el),yy=String(d.year).slice(-2);if(/(yyyy|aaaa)/i.test(h)||el.maxLength>=7&&el.maxLength<=9&&!/yy/i.test(h))return pad(d.month)+'/'+d.year;if(el.maxLength===4||/mmyy\b/i.test(h))return pad(d.month)+yy;return /mm \/ yy/i.test(h)?pad(d.month)+' / '+yy:pad(d.month)+'/'+yy;}
  const lines=String(d.street||'').split('\n');
  return {fullName:d.name,given:d.given||String(d.name||'').split(' ').slice(0,-1).join(' ')||d.name,family:d.family||(String(d.name||'').includes(' ')?String(d.name).split(' ').at(-1):undefined),org:d.organization,email:d.email,tel:d.phone,
   street:el instanceof HTMLTextAreaElement||/street-address/.test(el.autocomplete)?lines.join('\n'):lines[0],line2:lines.slice(1).join(', ')||undefined,district:d.district,city:d.city,state:d.state,zip:d.postalCode,country:d.country}[kind];}
 const MONTHS=[['jan','oca','ene','janv','jän','січ'],['feb','şub','fév','fev','лют'],['mar','mär','бер'],['apr','nis','abr','avr','кві'],['may','mayıs','mai','mayo','тра'],['jun','haz','juin','чер'],['jul','tem','juil','лип'],['aug','ağu','ago','août','сер'],['sep','eyl','set','вер'],['oct','eki','okt','out','жов'],['nov','kas','лис'],['dec','ara','dic','dez','déc','гру']];
 function pickOption(el,kind,v){const opts=[...el.options],low=s=>String(s).trim().toLowerCase();
  const tries=kind==='ccMonth'?[v,String(Number(v)),...MONTHS[Number(v)-1]]:kind==='ccYear'?[String(payload.data.year),String(payload.data.year).slice(-2)]:[v];
  for(const t of tries){const o=opts.find(o=>low(o.value)===low(t)||low(o.textContent)===low(t)||(kind==='ccMonth'&&t.length>=3&&isNaN(t)&&low(o.textContent).startsWith(t))||(kind==='ccMonth'&&/^\d+$/.test(t)&&low(o.textContent).replace(/^0/,'').startsWith(String(Number(t))+' ')));if(o)return o;}
  return null;}
 function set(el,v){
  if(el instanceof HTMLSelectElement){const o=pickOption(el,el.__prismKind,v);if(!o||o.selected)return !!o;el.value=o.value;}
  else{const proto=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;const text=el.maxLength>0&&String(v).length>el.maxLength&&el.__prismKind==='ccNumber'?null:String(v);if(text===null)return false;el.focus({preventScroll:true});Object.getOwnPropertyDescriptor(proto,'value').set.call(el,text);el.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'insertText',data:text}));el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:text}));}
  el.dispatchEvent(new Event('change',{bubbles:true}));if(el!==target)el.dispatchEvent(new Event('blur'));return true;}
 // A form that posts to a plain HTTP address never gets the card number.
 try{if(target?.form&&new URL(target.form.action||location.href,location.href).protocol==='http:')payload.allowNumber=false;}catch{}
 let filled=0,number=false;const seen=new Set();
 for(const el of fieldsIn(scope)){if(!visible(el))continue;const kind=classify(el);if(!want.has(kind))continue;
  // A form with two name or street fields (billing and shipping) gets the first one only, unless it was the one picked.
  const key=kind+(el.closest('fieldset')?.id||'');if(seen.has(key)&&el!==target)continue;seen.add(key);
  if(payload.kind==='contact'&&el!==target&&el.value&&!(el instanceof HTMLSelectElement))continue;
  el.__prismKind=kind;const v=value(kind,el);if(v===undefined||v===null||v==='')continue;
  if(set(el,v)){filled++;if(kind==='ccNumber')number=true;}}
 if(target&&document.activeElement!==target)target.focus({preventScroll:true});
 if(filled)globalThis.__prismDirty=true;
 return {filled,number};
}
function fillScript(payload){return '('+pageFill.toString()+')('+JSON.stringify(payload)+')';}
const probeScript=fillScript({probe:true,contacts:true});
// Puts the reader above into the page's isolated world, for the moment a form is sent (page-preload.cjs, contacts).
const contactReaderScript='globalThis.__prismReadContact=root=>('+pageFill.toString()+')({capture:true,root});1';
module.exports={pageFill,fillScript,probeScript,contactReaderScript};
