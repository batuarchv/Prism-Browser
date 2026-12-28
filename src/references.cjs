'use strict';
// Reference archive (0.70): every picture saved to a board or with "Save to References" is kept on this Mac with where
// it came from: the page, the site, the artist and the licence, so a credit line is ready to copy. The facts come from
// (best first) the page's structured data for that picture, the file's own XMP/IPTC/EXIF fields, Wikimedia Commons'
// file record, the page's meta tags and the text next to the picture, then what a site's licence always is (Unsplash,
// Pexels…). Nothing is uploaded; labels for search and "similar to this" are made on the device (vision.cjs).
// Files live in <userData>/References: one file per picture, a small preview (-t.jpg), index.json with the facts and
// features.json with the numbers "similar" compares.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const MAX_BYTES=40*1024*1024,LIMIT=5000;

// ---- Licences -------------------------------------------------------------------------------------------------------
// credit: does the licence ask for a credit; commercial / modify: allowed, 'no' or 'ask'.
const LICENSES={
 'cc0':{name:'CC0 1.0',url:'https://creativecommons.org/publicdomain/zero/1.0/',credit:false,commercial:true,modify:true},
 'pd':{name:'Public domain',url:'https://creativecommons.org/publicdomain/mark/1.0/',credit:false,commercial:true,modify:true},
 'cc-by':{name:'CC BY',credit:true,commercial:true,modify:true},
 'cc-by-sa':{name:'CC BY-SA',credit:true,commercial:true,modify:true,share:true},
 'cc-by-nd':{name:'CC BY-ND',credit:true,commercial:true,modify:false},
 'cc-by-nc':{name:'CC BY-NC',credit:true,commercial:false,modify:true},
 'cc-by-nc-sa':{name:'CC BY-NC-SA',credit:true,commercial:false,modify:true,share:true},
 'cc-by-nc-nd':{name:'CC BY-NC-ND',credit:true,commercial:false,modify:false},
 'unsplash':{name:'Unsplash License',url:'https://unsplash.com/license',credit:false,commercial:true,modify:true},
 'pexels':{name:'Pexels License',url:'https://www.pexels.com/license/',credit:false,commercial:true,modify:true},
 'pixabay':{name:'Pixabay Content License',url:'https://pixabay.com/service/license-summary/',credit:false,commercial:true,modify:true},
 'arr':{name:'All rights reserved',credit:true,commercial:'ask',modify:'ask'},
};
const CC_KINDS=['by','by-sa','by-nd','by-nc','by-nc-sa','by-nc-nd'];
function licenseById(id,version=''){const base=LICENSES[id];if(!base)return null;
 const v=/^\d(\.\d)?$/.test(version)?version:'';const cc=id.startsWith('cc-by');
 return {id,...base,name:cc&&v?base.name+' '+v:base.name,url:base.url||(cc?`https://creativecommons.org/licenses/${id.slice(3)}/${v||'4.0'}/`:''),version:v};}
// Reads a licence from an address or a line of text. Unknown → null (the archive then says "check before using").
function licenseFrom(value){const s=String(value||'').trim();if(!s)return null;const low=s.toLowerCase();
 let m=/creativecommons\.org\/licenses\/([a-z-]+)\/(\d(?:\.\d)?)/.exec(low);if(m&&CC_KINDS.includes(m[1]))return licenseById('cc-'+m[1],m[2]);
 if(/creativecommons\.org\/publicdomain\/zero/.test(low))return licenseById('cc0');
 if(/creativecommons\.org\/publicdomain\/mark/.test(low))return licenseById('pd');
 if(/unsplash\.com\/license/.test(low))return licenseById('unsplash');
 if(/pexels\.com\/(\w+\/)?license/.test(low))return licenseById('pexels');
 if(/pixabay\.com\/(\w+\/)?service\/(license|terms)/.test(low))return licenseById('pixabay');
 m=/\bcc[\s-]*(by(?:[\s-]*(?:nc|sa|nd)){0,2})(?:[\s-]*(\d(?:\.\d)?))?\b/.exec(low);
 if(m){const kind=m[1].replace(/[\s-]+/g,'-');if(CC_KINDS.includes(kind))return licenseById('cc-'+kind,m[2]||'');}
 if(/\bcc[\s-]*0\b|\bcc[\s-]*zero\b|public domain dedication/.test(low))return licenseById('cc0');
 if(/creative commons/.test(low)){const nc=/non-?commercial/.test(low),sa=/share-?alike/.test(low),nd=/no-?deriv/.test(low);if(/attribution/.test(low)){const kind=['by',nc&&'nc',sa&&'sa',nd&&!sa&&'nd'].filter(Boolean).join('-');if(CC_KINDS.includes(kind))return licenseById('cc-'+kind,(/(\d\.\d)/.exec(low)||[])[1]||'');}}
 if(/\bpublic[\s-]*domain\b|\bkamu malı\b|\bdomaine public\b|\bdominio público\b|\bdomínio público\b/.test(low))return licenseById('pd');
 if(/all rights reserved|tüm hakları saklıdır|todos los derechos reservados|tous droits réservés|todos os direitos reservados/.test(low))return licenseById('arr');
 return null;}
// What a site's own pictures are always licensed under.
function siteLicense(url){let host='';try{host=new URL(url).hostname.replace(/^www\./,'');}catch{return null;}
 if(/(^|\.)unsplash\.com$/.test(host))return licenseById('unsplash');if(/(^|\.)pexels\.com$/.test(host))return licenseById('pexels');if(/(^|\.)pixabay\.com$/.test(host))return licenseById('pixabay');return null;}

// ---- Facts inside the file (XMP, IPTC, EXIF) ------------------------------------------------------------------------
const xmlText=s=>String(s||'').replace(/<[^>]+>/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
// The first value of a property, written either as an attribute (dc:creator="…"), as text, or as an rdf:Seq/Alt list.
function xmpValue(xmp,name){const esc=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const attr=new RegExp(esc+'\\s*=\\s*"([^"]*)"').exec(xmp);if(attr&&attr[1].trim())return xmlText(attr[1]);
 const res=new RegExp('<'+esc+'\\b[^>]*rdf:resource\\s*=\\s*"([^"]*)"').exec(xmp);if(res)return res[1].trim();
 const el=new RegExp('<'+esc+'\\b[^>]*>([\\s\\S]*?)</'+esc+'>').exec(xmp);if(!el)return '';
 const li=/<rdf:li\b[^>]*>([\s\S]*?)<\/rdf:li>/.exec(el[1]);return xmlText(li?li[1]:el[1]);}
function xmpOf(buf){const s=buf.toString('latin1');const a=s.indexOf('<x:xmpmeta');if(a<0)return '';const b=s.indexOf('</x:xmpmeta>',a);if(b<0)return '';return Buffer.from(s.slice(a,b+12),'latin1').toString('utf8');}
// EXIF IFD0 text tags: Artist (0x013B), Copyright (0x8298), ImageDescription (0x010E).
function exifOf(buf){const out={};const at=buf.indexOf(Buffer.from('Exif\0\0'));if(at<0||at>65536)return out;const t=at+6;if(t+8>buf.length)return out;
 const le=buf.toString('ascii',t,t+2)==='II';const u16=o=>le?buf.readUInt16LE(o):buf.readUInt16BE(o),u32=o=>le?buf.readUInt32LE(o):buf.readUInt32BE(o);
 try{const ifd=t+u32(t+4),n=u16(ifd);for(let i=0;i<n&&i<200;i++){const e=ifd+2+i*12;if(e+12>buf.length)break;const tag=u16(e),type=u16(e+2),count=u32(e+4);if(type!==2||count<2||count>4096)continue;
   const off=count<=4?e+8:t+u32(e+8);if(off+count>buf.length)continue;const text=buf.toString('utf8',off,off+count).replace(/\0+$/,'').trim();
   if(tag===0x013b)out.artist=text;else if(tag===0x8298)out.rights=text;else if(tag===0x010e)out.description=text;}}catch{}
 return out;}
// IPTC IIM in Photoshop's APP13: 2:80 By-line, 2:110 Credit, 2:116 Copyright notice, 2:05 Object name, 2:120 Caption.
function iptcOf(buf){const out={};const at=buf.indexOf(Buffer.from('8BIM\x04\x04','latin1'));if(at<0)return out;
 let i=at+6;const nameLen=buf[i]||0;i+=1+nameLen+((nameLen+1)%2);if(i+4>buf.length)return out;const size=buf.readUInt32BE(i);i+=4;const end=Math.min(buf.length,i+size);
 while(i+5<=end){if(buf[i]!==0x1c){i++;continue;}const rec=buf[i+1],ds=buf[i+2],len=buf.readUInt16BE(i+3);const v=buf.toString('utf8',i+5,i+5+len).trim();i+=5+len;
  if(rec!==2||!v)continue;if(ds===80&&!out.artist)out.artist=v;else if(ds===110)out.credit=v;else if(ds===116)out.rights=v;else if(ds===5)out.title=v;else if(ds===120)out.description=v;}
 return out;}
// Everything the picture says about itself. Empty fields are left out.
function fileMeta(input){const buf=Buffer.isBuffer(input)?input:Buffer.from(input||[]);const head=buf.subarray(0,Math.min(buf.length,2*1024*1024));
 const x=xmpOf(head),exif=exifOf(head),iptc=iptcOf(head);
 const xmp=x?{artist:xmpValue(x,'dc:creator'),rights:xmpValue(x,'dc:rights'),title:xmpValue(x,'dc:title'),description:xmpValue(x,'dc:description'),credit:xmpValue(x,'photoshop:Credit')||xmpValue(x,'Iptc4xmpCore:CreditLine'),
  license:xmpValue(x,'cc:license')||xmpValue(x,'xmpRights:WebStatement')||xmpValue(x,'plus:LicensorURL'),terms:xmpValue(x,'xmpRights:UsageTerms'),source:xmpValue(x,'photoshop:Source')}:{};
 const pick=(...v)=>v.find(s=>typeof s==='string'&&s.trim())?.trim().slice(0,300)||'';
 const out={artist:pick(xmp.artist,iptc.artist,exif.artist),rights:pick(xmp.rights,iptc.rights,exif.rights),title:pick(xmp.title,iptc.title),credit:pick(xmp.credit,iptc.credit),description:pick(xmp.description,iptc.description,exif.description)};
 const lic=licenseFrom(xmp.license)||licenseFrom(xmp.terms)||licenseFrom(out.rights);if(lic)out.license=lic;if(/^https?:\/\//.test(xmp.license||''))out.licenseUrl=xmp.license;
 for(const k of Object.keys(out))if(!out[k])delete out[k];return out;}

// ---- Wikimedia Commons -----------------------------------------------------------------------------------------------
// upload.wikimedia.org/wikipedia/commons/a/ab/Name.jpg (or /thumb/a/ab/Name.jpg/800px-Name.jpg) → "File:Name.jpg".
function commonsFile(url){try{const u=new URL(url);if(u.hostname==='upload.wikimedia.org'){const parts=u.pathname.split('/').filter(Boolean);const i=parts.indexOf('thumb');const name=i>=0?parts[i+3]:parts[parts.length-1];return name?'File:'+decodeURIComponent(name):'';}
  if(/(^|\.)wikimedia\.org$|(^|\.)wikipedia\.org$/.test(u.hostname)){const m=/\/wiki\/((?:File|Datei|Dosya|Fichier|Archivo|Ficheiro|Файл):[^?#]+)/.exec(u.pathname);if(m)return 'File:'+decodeURIComponent(m[1]).replace(/^[^:]+:/,'');}}catch{}return '';}
function commonsApi(file){return 'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata|url&titles='+encodeURIComponent(file);}
function commonsMeta(json){const page=Object.values(json?.query?.pages||{})[0];const ii=page?.imageinfo?.[0];const m=ii?.extmetadata;if(!m)return null;const v=k=>xmlText(m[k]?.value||'');
 const out={artist:v('Artist').slice(0,300),title:(v('ObjectName')||String(page.title||'').replace(/^File:/,'').replace(/\.[a-z0-9]+$/i,'')).slice(0,300),credit:v('Credit').slice(0,300),page:ii.descriptionurl||''};
 const lic=licenseFrom(m.LicenseUrl?.value)||licenseFrom(v('LicenseShortName'))||licenseFrom(v('UsageTerms'));if(lic)out.license=lic;out.site='Wikimedia Commons';
 for(const k of Object.keys(out))if(!out[k])delete out[k];return out;}

// ---- Putting the facts together -------------------------------------------------------------------------------------
const clean=(s,n=300)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
// "Photo by Jane Doe on Unsplash", "© 2024 Jane Doe", "Illustration: Jane Doe" → "Jane Doe".
function artistFromText(text){const s=clean(text,400);if(!s)return '';
 const pats=[/\b(?:photo(?:graph)?|image|picture|illustration|artwork|art|design|drawing|painting|render|fotoğraf|görsel|illüstrasyon|çizim|tasarım|foto|ilustración|ilustração|illustrazione)\s*(?:by|:|—|-|von|par|por|di)\s*([^,;|•·\n]{2,60}?)(?=\s+(?:on|via|for|from|at|için|üzerinden)\b|[,;|•·\n]|$)/i,
  /\b(?:by|von|par|por)\s+([A-Z\u00C0-\u024F\u0400-\u04FF@][^,;|•·\n]{1,50}?)(?=\s+(?:on|via|for|from|at)\b|[,;|•·\n.]|$)/,
  /©\s*(?:\d{4}(?:[-–]\d{2,4})?\s*)?([^,;|•·\n]{2,60}?)(?=[,;|•·\n.]|\s+all rights|$)/i,
  /\b(?:credit|kredi|crédit|crédito)\s*:\s*([^,;|•·\n]{2,60})/i];
 for(const p of pats){const m=p.exec(s);if(m){const name=m[1].replace(/\s+(?:on|via|for|from)\s*$/i,'').replace(/^@/,'').trim();if(name&&!/^(unsplash|pexels|getty|shutterstock|the|a|an)$/i.test(name))return name.slice(0,120);}}
 return '';}
function hostOf(url){try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}}
const SITE_NAMES={'unsplash.com':'Unsplash','pexels.com':'Pexels','pixabay.com':'Pixabay','behance.net':'Behance','dribbble.com':'Dribbble','artstation.com':'ArtStation','pinterest.com':'Pinterest','flickr.com':'Flickr','are.na':'Are.na','cosmos.so':'Cosmos','instagram.com':'Instagram','x.com':'X','twitter.com':'X','deviantart.com':'DeviantArt','commons.wikimedia.org':'Wikimedia Commons','savee.it':'Savee','tumblr.com':'Tumblr','reddit.com':'Reddit'};
function siteName(url,given=''){const host=hostOf(url);for(const [h,n] of Object.entries(SITE_NAMES))if(host===h||host.endsWith('.'+h))return n;return clean(given,80)||host;}
// page: what credit-scan.cjs read on the page (all optional). file: fileMeta(). commons: commonsMeta(). Explicit facts
// for the picture itself beat facts about the whole page; a site's fixed licence fills in when nothing else says.
function mergeCredit({page={},file={},commons=null,imageUrl='',pageUrl=''}={}){
 const img=page.image||{},doc=page.page||{};
 const first=(...v)=>v.map(x=>clean(x,300)).find(Boolean)||'';
 const artist=first(commons?.artist,img.creator,file.artist,artistFromText(img.credit),artistFromText(img.caption),artistFromText(file.credit),artistFromText(file.rights),doc.author,artistFromText(page.nearby));
 const license=commons?.license||licenseFrom(img.license)||file.license||licenseFrom(img.credit)||licenseFrom(img.caption)||licenseFrom(doc.license)||licenseFrom(page.nearby)||siteLicense(pageUrl)||siteLicense(imageUrl)||licenseFrom(file.rights)||(/©|\(c\)|copyright/i.test(first(file.rights,img.credit))?licenseById('arr'):null);
 const title=first(commons?.title,img.name,file.title,img.caption&&clean(img.caption,120),img.alt,doc.title);
 const source=commons?.page||(/^https?:/.test(pageUrl)?pageUrl:'');
 return {title:title.slice(0,200),artist:artist.slice(0,120),artistUrl:/^https?:\/\//.test(img.creatorUrl||'')?img.creatorUrl:/^https?:\/\//.test(doc.authorUrl||'')?doc.authorUrl:'',license:license||null,
  site:commons?.site||siteName(source||imageUrl,doc.siteName),page:source,rights:first(img.copyright,file.rights).slice(0,200),alt:clean(img.alt,300)};}

// ---- Credit lines ---------------------------------------------------------------------------------------------------
// The TASL form (Title, Author, Source, Licence) recommended for Creative Commons, in the board's language.
const WORDS={en:{by:'by',via:'via',untitled:'Untitled'},tr:{by:'',via:'',untitled:'Adsız'},es:{by:'de',via:'vía',untitled:'Sin título'},pt:{by:'de',via:'via',untitled:'Sem título'},fr:{by:'par',via:'via',untitled:'Sans titre'},uk:{by:'автор:',via:'з',untitled:'Без назви'}};
function creditLine(ref,{language='en',format='text'}={}){const w=WORDS[language]||WORDS.en;const r=ref||{};
 const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const md=s=>String(s).replace(/([\\[\]()*_`])/g,'\\$1');
 const link=(text,url)=>!url?(format==='html'?esc(text):format==='markdown'?md(text):text):format==='html'?`<a href="${esc(url)}">${esc(text)}</a>`:format==='markdown'?`[${md(text)}](${url})`:text;
 const plain=s=>format==='html'?esc(s):format==='markdown'?md(s):s;
 if(r.credit)return plain(r.credit);
 const title=r.title?`“${r.title}”`:'',artist=r.artist||'',site=r.site||hostOf(r.page||r.url||'');
 const lic=r.license?.name?link(r.license.name,r.license.url):'';
 let line;
 if(language==='tr')line=[title&&link(title,r.page),artist&&link(artist,r.artistUrl)].filter(Boolean).join(', ')+(site?(title||artist?', ':'')+link(site,!title?r.page:'')+' üzerinden':'');
 else line=[title?link(title,r.page):'',artist?(title?' '+(w.by?w.by+' ':''):'')+link(artist,r.artistUrl):'',site?((title||artist)?', ':'')+(w.via?w.via+' ':'')+link(site,!title?r.page:''):''].join('');
 if(!line.trim())line=link(w.untitled,r.page);
 return lic?line+' ('+lic+')':line;}
// Short words for how a picture may be used, for the badge next to the licence.
function usage(license){if(!license)return 'unknown';if(license.id==='arr')return 'ask';if(license.credit)return license.commercial===false?'credit-nc':'credit';return 'free';}

// ---- Colours --------------------------------------------------------------------------------------------------------
function rgbOf(hex){const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||''));if(!m)return null;const n=parseInt(m[1],16);return [n>>16&255,n>>8&255,n&255];}
function hsl([r,g,b]){r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2;let h=0,s=0;if(max!==min){const d=max-min;s=l>.5?d/(2-max-min):d/(max+min);h=max===r?(g-b)/d+(g<b?6:0):max===g?(b-r)/d+2:(r-g)/d+4;h*=60;}return [h,s,l];}
// The colour family of a swatch, in words people search for.
function colorFamily(hex){const rgb=rgbOf(hex);if(!rgb)return '';const [h,s,l]=hsl(rgb);
 if(l<.13)return 'black';if(l>.92&&s<.5)return 'white';if(s<.12)return 'gray';
 if(l>.72&&s<.7&&h>=20&&h<70)return 'beige';
 if(h<15||h>=345)return l>.72?'pink':'red';if(h<40)return l<.38?'brown':'orange';if(h<68)return l<.35?'brown':'yellow';if(h<165)return 'green';if(h<195)return 'teal';if(h<255)return l<.3?'navy':'blue';if(h<290)return 'purple';return l<.45?'purple':'pink';}

// ---- Search ---------------------------------------------------------------------------------------------------------
// Words people type (English and Turkish) and the Vision labels or colour families they stand for. Apple
// Intelligence, when it is on, turns any other query into labels too (ai.visionLabels in ai.cjs).
const CONCEPTS=[
 [['red','kirmizi','rojo','vermelho','rouge'],{color:'red'}],[['orange','turuncu','naranja','laranja'],{color:'orange'}],[['yellow','sari','amarillo','amarelo','jaune'],{color:'yellow'}],
 [['green','yesil','verde','vert'],{color:'green'}],[['teal','turkuaz','camgobegi','turquoise'],{color:'teal'}],[['blue','mavi','azul','bleu'],{color:'blue'}],[['navy','lacivert'],{color:'navy'}],
 [['purple','mor','violet','morado','roxo'],{color:'purple'}],[['pink','pembe','rosa','rose'],{color:'pink'}],[['brown','kahverengi','kahve','marron','marrom'],{color:'brown'}],
 [['black','siyah','kara','negro','preto','noir'],{color:'black'}],[['white','beyaz','blanco','branco','blanc'],{color:'white'}],[['gray','grey','gri','gris','cinza'],{color:'gray'}],[['beige','bej','krem','cream'],{color:'beige'}],
 [['poster','afis','posters','afisi','cartel','affiche'],{labels:['poster','signboard','printed_page','advertisement','text','document']}],
 [['typography','typographic','tipografi','tipografik','type','lettering','yazi','font','tipografia'],{labels:['text','printed_page','document','signboard','poster','handwriting','calligraphy'],text:true}],
 [['illustration','illustrations','illustrasyon','illustrasyonu','cizim','drawing','ilustracion'],{labels:['illustrations','drawing','cartoon','art','sketch','graphic_design']}],
 [['photo','photograph','fotograf','foto','photography'],{labels:['photograph','people','outdoor','landscape','portrait']}],[['portrait','portre','retrato'],{labels:['portrait','people','adult','face','selfie']}],
 [['landscape','manzara','paisaje'],{labels:['landscape','mountain','sky','outdoor','nature','hill']}],[['architecture','mimari','mimarlik','building','bina','arquitectura'],{labels:['structure','building','architecture','skyscraper','house','interior_room','bridge']}],
 [['interior','ic','mekan','icmekan','room','oda'],{labels:['interior_room','furniture','room','living_room','kitchen','bedroom']}],[['logo','logos','amblem'],{labels:['logo','symbol','graphic_design','text']}],
 [['pattern','desen','patterns','motif'],{labels:['pattern','textile','texture','ornament']}],[['texture','doku','textura'],{labels:['texture','material','pattern','wood','stone']}],
 [['nature','doga','naturaleza'],{labels:['nature','plant','tree','forest','outdoor','flower']}],[['flower','flowers','cicek','flor','fleur'],{labels:['flower','plant','blossom']}],
 [['animal','hayvan','animals'],{labels:['animal','mammal','bird','cat','dog']}],[['cat','kedi','gato','chat'],{labels:['cat','feline']}],[['dog','kopek','perro','chien'],{labels:['dog','canine']}],
 [['car','araba','otomobil','coche','carro'],{labels:['car','vehicle','automobile']}],[['food','yemek','comida','yiyecek'],{labels:['food','meal','dish','fruit','dessert']}],
 [['fashion','moda','clothing','giyim','kiyafet'],{labels:['clothing','fashion','apparel','shoe','dress']}],[['people','person','insan','kisi','gente'],{labels:['people','adult','person','crowd']}],
 [['sky','gokyuzu','cielo','ciel'],{labels:['sky','cloud','sunset']}],[['sea','deniz','ocean','okyanus','mar','mer'],{labels:['sea','ocean','water','beach','shore']}],[['city','sehir','ciudad','ville','cidade'],{labels:['city','cityscape','street','skyscraper','urban']}],
 [['night','gece','noche','nuit'],{labels:['night','dark','light','neon']}],[['painting','resim','tablo','pintura','peinture'],{labels:['painting','art','canvas']}],[['sculpture','heykel','escultura'],{labels:['sculpture','statue','art']}],
 [['packaging','ambalaj','paket','embalaje'],{labels:['packaging','box','bottle','container']}],[['book','kitap','libro','livre'],{labels:['book','printed_page','document']}],
 [['interface','arayuz','ui','website','web','screenshot','ekran'],{labels:['screenshot','document','text','website']}],[['abstract','soyut','abstracto'],{labels:['abstract','art','pattern']}],
 [['3d','render','cgi'],{labels:['3d','render','computer_graphics']}],[['vintage','retro','eski','nostalji'],{labels:['vintage','retro','antique']}],[['neon'],{labels:['neon','light','night']}],
];
const fold=s=>String(s||'').replace(/[İI]/g,'i').replace(/ı/g,'i').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ğ/g,'g').replace(/ş/g,'s').replace(/ç/g,'c');
const wordsOf=s=>fold(s).split(/[^a-z0-9\u0400-\u04ff]+/).filter(Boolean);
const CONCEPT_BY=new Map();for(const [keys,v] of CONCEPTS)for(const k of keys)CONCEPT_BY.set(k,v);
// Turkish has suffixes ("posterler", "kırmızılı"): a word matches a concept key it starts with when the key is 4+ letters.
function conceptFor(word){if(CONCEPT_BY.has(word))return CONCEPT_BY.get(word);for(const [k,v] of CONCEPT_BY)if(k.length>=4&&word.startsWith(k)&&word.length-k.length<=4)return v;return null;}
function haystack(r){return wordsOf([r.title,r.artist,r.site,r.alt,r.pageTitle,r.text,(r.tags||[]).join(' '),(r.labels||[]).map(l=>l.t.replace(/_/g,' ')).join(' '),r.license?.name,hostOf(r.page)].join(' '));}
function families(r){const out=new Map();for(const c of r.colors||[]){const f=colorFamily(c.hex||c);const w=Number.isFinite(c.w)?c.w:1/(r.colors.length||1);out.set(f,(out.get(f)||0)+w);}return out;}
// Each typed word has to match: as text in the picture's facts, as a concept (labels/colours) or, failing those, as a
// label Apple Intelligence gave for the whole query (extra). Results are ordered by how strongly they match.
function searchReferences(list,query,{extra=[]}={}){const q=wordsOf(query);if(!q.length)return [...list].sort((a,b)=>b.at-a.at);
 const ex=new Set((extra||[]).map(fold));const out=[];
 for(const r of list){const hay=haystack(r),labels=new Map((r.labels||[]).map(l=>[fold(l.t),l.c||.5])),fam=families(r),hasText=wordsOf(r.text).length>=2;let score=0,ok=true;
  for(const w of q){let best=0;
   if(hay.some(h=>h===w))best=3;else if(w.length>=3&&hay.some(h=>h.startsWith(w)))best=2;
   const c=conceptFor(w);if(c){if(c.color&&(fam.get(c.color)||0)>=.12)best=Math.max(best,2+fam.get(c.color)*2);
    if(c.labels)for(const l of c.labels){const v=labels.get(l);if(v)best=Math.max(best,1.5+v*2);}
    if(c.text&&hasText)best=Math.max(best,2);}
   if(!best&&ex.size)for(const [l,v] of labels)if(ex.has(l))best=Math.max(best,1+v);
   if(!best){ok=false;break;}score+=best;}
  if(ok)out.push({r,score});}
 return out.sort((a,b)=>b.score-a.score||b.r.at-a.r.at).map(x=>x.r);}

// ---- Similar to this ------------------------------------------------------------------------------------------------
// Vision feature prints (same length) are compared directly; otherwise the colour histogram, the 64-bit shape hash
// and shared labels made on this Mac stand in.
function decodeVector(b64){if(!b64)return null;try{const buf=Buffer.from(b64,'base64');return new Float32Array(buf.buffer,buf.byteOffset,Math.floor(buf.length/4));}catch{return null;}}
function vectorDistance(a,b){if(!a||!b||a.length!==b.length||!a.length)return null;let s=0;for(let i=0;i<a.length;i++){const d=a[i]-b[i];s+=d*d;}return Math.sqrt(s);}
function hamming(a,b){if(!/^[0-9a-f]{16}$/.test(a||'')||!/^[0-9a-f]{16}$/.test(b||''))return null;let x=BigInt('0x'+a)^BigInt('0x'+b),n=0;while(x){n+=Number(x&1n);x>>=1n;}return n;}
function histDistance(a,b){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return null;let s=0;for(let i=0;i<a.length;i++)s+=Math.min(a[i]||0,b[i]||0);return 1-s;}
function basicDistance(a,b){const parts=[];const h=histDistance(a.fp?.hist,b.fp?.hist);if(h!==null)parts.push([h,.5]);const d=hamming(a.fp?.hash,b.fp?.hash);if(d!==null)parts.push([d/64,.3]);
 const la=new Set((a.labels||[]).map(l=>l.t)),lb=new Set((b.labels||[]).map(l=>l.t));if(la.size&&lb.size){let inter=0;for(const l of la)if(lb.has(l))inter++;parts.push([1-inter/(la.size+lb.size-inter),.4]);}
 if(!parts.length)return null;const w=parts.reduce((s,p)=>s+p[1],0);return parts.reduce((s,p)=>s+p[0]*p[1],0)/w;}
function similarReferences(list,id,{features={},limit=12}={}){const me=list.find(r=>r.id===id);if(!me)return [];const mine=decodeVector(features[id]);
 const scored=[];for(const r of list){if(r.id===id)continue;let d=null;const v=vectorDistance(mine,decodeVector(features[r.id]));
  if(v!==null)d=v/2;else d=basicDistance(me,r);if(d!==null)scored.push({r,d});}
 return scored.sort((a,b)=>a.d-b.d).slice(0,limit).map(x=>x.r);}

// ---- Files ----------------------------------------------------------------------------------------------------------
function sniff(buf){const s=require('./image-pick.cjs').imageSize(buf);if(!s)return null;const ext={jpeg:'jpg',png:'png',gif:'gif',webp:'webp',avif:'avif',svg:'svg'}[s.type];if(!ext)return null;
 const mime={jpg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',avif:'image/avif',svg:'image/svg+xml'}[ext];return {ext,mime,width:s.type==='svg'?0:s.width,height:s.type==='svg'?0:s.height};}
// Fetches the biggest real picture among an address and the larger versions image hosts serve (image-pick.cjs), and
// keeps its bytes. fetch(url) → Response-like.
async function fetchBest(urls,{fetch,timeout=15000,limit=5}={}){const {upgrades,imageSize}=require('./image-pick.cjs');const seen=new Set(),list=[];
 for(const u of urls)for(const v of [...upgrades(u),u])if(/^https?:/.test(v)&&!seen.has(v)&&list.length<limit){seen.add(v);list.push(v);}
 const got=await Promise.all(list.map(async(url,order)=>{const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),timeout);
  try{const res=await fetch(url,{signal:ctl.signal});if(!res?.ok)return null;const len=Number(res.headers?.get?.('content-length')||0);if(len>MAX_BYTES)return null;const buf=Buffer.from(await res.arrayBuffer());if(buf.length>MAX_BYTES)return null;const size=imageSize(buf);if(!size)return null;return {url,order,buf,area:size.type==='svg'?1e10:size.width*size.height};}
  catch{return null;}finally{clearTimeout(timer);}}));
 const ok=got.filter(Boolean).sort((a,b)=>b.area-a.area||a.order-b.order);return ok[0]||null;}
const ID=/^[a-z0-9]{6,20}-[a-z0-9]{4,8}$/;
const newId=(now=Date.now())=>now.toString(36)+'-'+crypto.randomBytes(4).toString('hex').slice(0,6);
function normalizeRef(r){if(!r||!ID.test(r.id||'')||!/^[a-z0-9-]+\.(jpg|png|gif|webp|avif|svg)$/.test(r.file||''))return null;
 const lic=r.license&&LICENSES[r.license.id]?{...licenseById(r.license.id,r.license.version||''),...(r.license.custom?{name:clean(r.license.name,80),custom:true}:{})}:r.license?.custom?{id:'custom',name:clean(r.license.name,80),url:/^https?:\/\//.test(r.license.url||'')?r.license.url:'',credit:true,custom:true}:null;
 const url=v=>/^https?:\/\//i.test(v||'')&&String(v).length<=8192?String(v):'';
 return {id:r.id,file:r.file,thumb:/^[a-z0-9-]+-t\.(jpg|png)$/.test(r.thumb||'')?r.thumb:'',mime:clean(r.mime,40),width:Math.max(0,r.width|0),height:Math.max(0,r.height|0),bytes:Math.max(0,r.bytes|0),sha:/^[0-9a-f]{16,64}$/.test(r.sha||'')?r.sha:'',
  url:url(r.url),page:url(r.page),pageTitle:clean(r.pageTitle,200),site:clean(r.site,80),title:clean(r.title,200),artist:clean(r.artist,120),artistUrl:url(r.artistUrl),license:lic,rights:clean(r.rights,200),credit:clean(r.credit,400),alt:clean(r.alt,300),
  labels:Array.isArray(r.labels)?r.labels.filter(l=>l&&typeof l.t==='string').slice(0,24).map(l=>({t:clean(l.t,40).toLowerCase(),c:Math.max(0,Math.min(1,+l.c||0))})):[],text:clean(r.text,600),
  colors:Array.isArray(r.colors)?r.colors.filter(c=>rgbOf(c?.hex)).slice(0,6).map(c=>({hex:c.hex.toLowerCase(),w:Math.max(0,Math.min(1,+c.w||0))})):[],
  fp:r.fp&&Array.isArray(r.fp.hist)&&r.fp.hist.length<=64?{hist:r.fp.hist.map(n=>Math.max(0,Math.min(1,+n||0))),hash:/^[0-9a-f]{16}$/.test(r.fp.hash||'')?r.fp.hash:''}:null,
  tags:Array.isArray(r.tags)?[...new Set(r.tags.map(t=>clean(t,32)).filter(Boolean))].slice(0,16):[],vision:['vision','basic'].includes(r.vision)?r.vision:'',aesthetic:Number.isFinite(+r.aesthetic)&&r.aesthetic!==null&&r.aesthetic!==''?Math.max(-1,Math.min(1,+r.aesthetic)):null,utility:!!r.utility,focus:r.focus&&Number.isFinite(+r.focus.x)&&Number.isFinite(+r.focus.y)?{x:Math.max(0,Math.min(1,+r.focus.x)),y:Math.max(0,Math.min(1,+r.focus.y))}:null,space:/^[a-z0-9][a-z0-9-]{0,39}$/.test(r.space||'')?r.space:'',at:Number.isFinite(r.at)?r.at:Date.now()};}

// The store. thumb(buf) → JPEG Buffer or null (nativeImage in main.cjs); analyze(ref, filePath) runs on-device labels
// later (vision.cjs). Writes are atomic (tmp + rename) and grouped.
function createReferences({dir,thumb=()=>null,analyze=()=>{},onChange=()=>{}}={}){
 const indexFile=path.join(dir,'index.json'),featureFile=path.join(dir,'features.json');let list=null,features=null,timer=null;
 function load(){if(list)return list;try{list=JSON.parse(fs.readFileSync(indexFile,'utf8')).map(normalizeRef).filter(Boolean);}catch{list=[];}return list;}
 function loadFeatures(){if(features)return features;try{const v=JSON.parse(fs.readFileSync(featureFile,'utf8'));features=v&&typeof v==='object'?v:{};}catch{features={};}return features;}
 function write(file,value){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(value));fs.renameSync(file+'.tmp',file);}
 function save(now=false){clearTimeout(timer);const go=()=>{timer=null;try{write(indexFile,load());if(features)write(featureFile,features);}catch(e){console.error('references save',e.message);}};if(now)go();else{timer=setTimeout(go,300);timer.unref?.();}onChange();}
 const filePath=r=>path.join(dir,r.file),thumbPath=r=>r.thumb?path.join(dir,r.thumb):filePath(r);
 // buf: the picture; facts: what mergeCredit() found plus url/page/pageTitle/space. The same picture saved again
 // keeps one entry (newest facts fill only what was empty).
 function add(buf,facts={}){load();const b=Buffer.isBuffer(buf)?buf:Buffer.from(buf||[]);if(!b.length||b.length>MAX_BYTES)throw Error('This picture is too large to keep.');
  const kind=sniff(b);if(!kind)throw Error('This file isn’t a picture Prism can keep.');
  const sha=crypto.createHash('sha256').update(b).digest('hex').slice(0,32);const old=list.find(r=>r.sha===sha);
  if(old){for(const k of ['title','artist','artistUrl','site','page','pageTitle','url','rights','alt'])if(!old[k]&&facts[k])old[k]=clean(facts[k],k==='page'||k==='url'||k==='artistUrl'?8192:300);if(!old.license&&facts.license)old.license=facts.license;old.at=Date.now();list.splice(list.indexOf(old),1);list.unshift(old);save();return {ref:old,existed:true};}
  const id=newId();fs.mkdirSync(dir,{recursive:true});const file=id+'.'+kind.ext;fs.writeFileSync(path.join(dir,file),b);
  let thumbName='';try{const t=kind.ext==='svg'?null:thumb(b);if(t&&t.length){thumbName=id+'-t.jpg';fs.writeFileSync(path.join(dir,thumbName),t);}}catch{}
  const ref=normalizeRef({...facts,id,file,thumb:thumbName,mime:kind.mime,width:kind.width,height:kind.height,bytes:b.length,sha,at:Date.now()});
  list.unshift(ref);if(list.length>LIMIT)for(const gone of list.splice(LIMIT))removeFiles(gone);save();try{analyze(ref,filePath(ref));}catch{}return {ref,existed:false};}
 function removeFiles(r){for(const f of [r.file,r.thumb].filter(Boolean))try{fs.rmSync(path.join(dir,f),{force:true});}catch{}if(features&&features[r.id]){delete features[r.id];}}
 function get(id){return load().find(r=>r.id===id)||null;}
 const bySha=sha=>load().find(r=>r.sha===sha)||null;
 // What people can edit by hand, plus what the analysers fill in.
 const EDITABLE=['title','artist','artistUrl','site','page','credit','tags','license','alt'],ANALYSIS=['labels','text','colors','fp','vision','width','height','aesthetic','utility','focus'];
 function update(id,patch={},{analysis=false}={}){const r=get(id);if(!r)throw Error('This reference is gone.');const keys=analysis?ANALYSIS:EDITABLE;const next=normalizeRef({...r,...Object.fromEntries(Object.entries(patch).filter(([k])=>keys.includes(k)))});
  if(!next)throw Error('Couldn’t save this change.');Object.assign(r,next);save();return r;}
 function setThumb(id,jpeg){const r=get(id);if(!r||!jpeg?.length||jpeg.length>2*1024*1024)return null;const name=r.id+'-t.jpg';fs.writeFileSync(path.join(dir,name),Buffer.from(jpeg));r.thumb=name;save();return r;}
 function setFeatures(id,b64){if(!get(id)||typeof b64!=='string'||b64.length>65536)return;loadFeatures()[id]=b64;save();}
 function remove(ids){load();const set=new Set([].concat(ids));const gone=list.filter(r=>set.has(r.id));if(!gone.length)return 0;loadFeatures();for(const r of gone)removeFiles(r);list=list.filter(r=>!set.has(r.id));save();return gone.length;}
 function search(query,opts){return searchReferences(load(),query,opts);}
 // Apple Vision's feature print of a picture (Float32Array) or null.
 function print(id){return decodeVector(loadFeatures()[id]);}
 function similar(id,limit=12){return similarReferences(load(),id,{features:loadFeatures(),limit});}
 function read(r,kind='file'){try{return fs.readFileSync(kind==='thumb'?thumbPath(r):filePath(r));}catch{return null;}}
 return {load,get,bySha,add,update,remove,search,similar,print,setThumb,setFeatures,read,filePath,thumbPath,flush:()=>{if(timer)save(true);},dir};}

module.exports={LICENSES,licenseById,licenseFrom,siteLicense,fileMeta,xmpValue,commonsFile,commonsApi,commonsMeta,artistFromText,siteName,mergeCredit,creditLine,usage,colorFamily,rgbOf,
 searchReferences,similarReferences,conceptFor,fold,hamming,sniff,fetchBest,normalizeRef,createReferences,MAX_BYTES};
