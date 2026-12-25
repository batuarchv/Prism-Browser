'use strict';
// Credit scan (0.70): what a page says about one of its pictures, read when the picture is saved to a board or to
// References. Runs in an isolated world (page scripts can't see or change it), only reads, and answers with plain text
// that references.cjs mergeCredit() weighs: the picture's own structured data (schema.org ImageObject: creator,
// license, creditText, copyrightNotice), its alt text and caption, credit lines next to it ("Photo by … on Unsplash",
// "© …"), licence links near it, and the page's author, site name and licence link.
const WORLD=1066;
const SCRIPT=`((ARGS)=>{
 const T=(s,n=300)=>String(s||'').replace(/\\s+/g,' ').trim().slice(0,n);
 const meta=(...names)=>{for(const n of names){const el=document.querySelector('meta[property="'+n+'"],meta[name="'+n+'"]');if(el&&el.content&&el.content.trim())return T(el.content);}return '';};
 const abs=v=>{try{const u=new URL(v,location.href);return /^https?:$/.test(u.protocol)?u.href:'';}catch{return '';}};
 const base=u=>{try{return new URL(u,location.href).pathname.split('/').pop().replace(/\\.[a-z0-9]+$/i,'').toLowerCase();}catch{return '';}};
 const src=String(ARGS.src||''),key=base(src);
 // The picture: the one under the click, else one with the same address or file name.
 let img=null;
 if(Number.isFinite(ARGS.x)){for(const el of document.elementsFromPoint(ARGS.x,ARGS.y)){if(el instanceof HTMLImageElement||el instanceof HTMLVideoElement||el instanceof SVGImageElement){img=el;break;}const bg=getComputedStyle(el).backgroundImage;if(bg&&bg!=='none'){img=el;break;}}}
 if(!img&&src)for(const el of document.images){const s=el.currentSrc||el.src;if(s===src||(key&&key.length>3&&base(s)===key)){img=el;break;}}
 const image={};
 if(img){image.alt=T(img.getAttribute&&(img.getAttribute('alt')||img.getAttribute('aria-label')||img.getAttribute('title')));
  const fig=img.closest&&img.closest('figure');const cap=fig&&fig.querySelector('figcaption');if(cap)image.caption=T(cap.innerText||cap.textContent,400);}
 // schema.org data: an ImageObject for this picture wins; the page's own creator/licence is kept as page facts.
 const page={title:meta('og:title','twitter:title')||T(document.title,200),siteName:meta('og:site_name','application-name'),author:'',authorUrl:'',license:''};
 const name=v=>typeof v==='string'?v:Array.isArray(v)?name(v[0]):v&&typeof v==='object'?(v.name||v.alternateName||''):'';
 const url=v=>typeof v==='string'?abs(v):Array.isArray(v)?url(v[0]):v&&typeof v==='object'?abs(v.url||v.sameAs||v['@id']||''):'';
 const seen=new Set();let budget=4000;
 function walk(o){if(!o||typeof o!=='object'||seen.has(o)||budget--<0)return;seen.add(o);if(Array.isArray(o)){o.forEach(walk);return;}
  const type=[].concat(o['@type']||[]).join(' ');
  if(/ImageObject|Photograph|VisualArtwork|Painting|Drawing/.test(type)){const c=[o.contentUrl,o.url,o.thumbnailUrl].flat().filter(Boolean).map(String);
   if(c.some(u=>u===src||(key&&key.length>3&&base(u)===key))){image.creator=T(name(o.creator)||name(o.author)||name(o.copyrightHolder),120);image.creatorUrl=url(o.creator)||url(o.author);image.license=T(url(o.license)||name(o.license)||o.license||o.acquireLicensePage||'',300);
    if(o.creditText)image.credit=T(o.creditText);if(o.copyrightNotice)image.copyright=T(o.copyrightNotice);if(o.name)image.name=T(o.name,200);}}
  if(/Article|CreativeWork|WebPage|BlogPosting|NewsArticle|VisualArtwork|Photograph/.test(type)){if(!page.author)page.author=T(name(o.author)||name(o.creator),120);if(!page.authorUrl)page.authorUrl=url(o.author)||url(o.creator);if(!page.license&&o.license)page.license=T(url(o.license)||name(o.license)||o.license);}
  for(const v of Object.values(o))if(v&&typeof v==='object')walk(v);}
 for(const s of document.querySelectorAll('script[type="application/ld+json"]')){try{walk(JSON.parse(s.textContent));}catch{}}
 page.author=page.author||meta('author','article:author','dc.creator','DC.creator','twitter:creator','parsely-author','sailthru.author');
 const lic=document.querySelector('link[rel~="license"],a[rel~="license"]');if(lic&&!page.license)page.license=abs(lic.getAttribute('href'));
 if(!page.license)page.license=meta('dc.rights','DC.rights','copyright','dcterms.license');
 // Text next to the picture that reads like a credit, and licence links close to it.
 const CREDIT=/(photo|image|illustration|artwork|picture|credit|courtesy|©|\\(c\\)|copyright|by |fotoğraf|görsel|illüstrasyon|kredi|foto|crédit|crédito|licen[cs]e|lisans|creative commons|public domain|unsplash|pexels|getty|shutterstock)/i;
 const near=[];
 if(img){let el=img.parentElement;for(let depth=0;el&&depth<5;depth++,el=el.parentElement){
   for(const c of el.querySelectorAll('figcaption,small,cite,[class*=credit],[class*=caption],[class*=attribution],[class*=byline],[class*=author],[class*=photographer],[class*=copyright],[class*=license],[rel~=author],a[href*="creativecommons.org"]')){
    if(c.contains(img)||near.length>=6)continue;const text=T(c.innerText||c.textContent,240);if(text&&CREDIT.test(text+' '+(c.className||''))&&!near.includes(text))near.push(text);
    if(!image.license&&c.matches('a[href*="creativecommons.org"],a[rel~=license]'))image.license=abs(c.getAttribute('href'));
    if(!image.creatorUrl&&c.matches('[rel~=author],[class*=author] a,[class*=photographer] a'))image.creatorUrl=abs(c.getAttribute('href')||'');}
   if(near.length>=3)break;}}
 near.push(meta('og:title'),meta('og:description','description'));
 return {image,page,nearby:near.filter(Boolean).join(' · ').slice(0,1200),pageUrl:location.href};
})`;
module.exports={WORLD,SCRIPT};
