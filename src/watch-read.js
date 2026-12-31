// Reads one place on a page for page-watch.cjs. pick(selection) decides what to watch: the words the person selected,
// else the product's own price and stock, else the page's text. read(spec) finds the same place again later.
(root=>{
 const tidy=t=>String(t||'').replace(/[\u200b\u00ad]/g,'').replace(/[ \t\u00a0]+/g,' ').trim();
 const words=el=>tidy(el.innerText??el.textContent).replace(/\s*\n\s*/g,' ').slice(0,2000);
 // Structured data most shops publish for search engines: it survives redesigns and hidden "was" prices.
 function offer(doc=document){const found=[];const visit=(n,depth=0)=>{if(!n||typeof n!=='object'||depth>6)return;if(Array.isArray(n)){n.slice(0,40).forEach(x=>visit(x,depth+1));return;}
   if(n.offers)for(const o of [].concat(n.offers).slice(0,20))if(o&&typeof o==='object')found.push({price:o.price??o.lowPrice??o.priceSpecification?.price??[].concat(o.priceSpecification||[])[0]?.price,currency:o.priceCurrency||[].concat(o.priceSpecification||[])[0]?.priceCurrency,stock:o.availability});
   if(n['@graph'])visit(n['@graph'],depth+1);if(n.mainEntity)visit(n.mainEntity,depth+1);if(n.hasVariant&&!found.length)visit(n.hasVariant,depth+1);};
  for(const s of doc.querySelectorAll('script[type="application/ld+json"]'))try{visit(JSON.parse(s.textContent));}catch{}
  const meta=(...names)=>{for(const n of names){const e=doc.querySelector(`meta[property="${n}"],meta[itemprop="${n}"],meta[name="${n}"],[itemprop="${n}"]`),v=e&&(e.getAttribute('content')||e.getAttribute('href')||tidy(e.textContent));if(v)return v;}return '';};
  const o=found.find(x=>x.price!=null&&x.price!=='')||found[0]||{},price=tidy(o.price??meta('product:price:amount','og:price:amount','price')),currency=tidy(o.currency||meta('product:price:currency','og:price:currency','priceCurrency')),stock=String(o.stock||meta('product:availability','og:availability','availability')).split('/').pop().toLowerCase().replace(/[^a-z]/g,'');
  const n=Number(String(price).replace(/,(?=\d{1,2}$)/,'.').replace(/[^\d.]/g,''));if(!price&&!stock)return '';
  const state={instock:'In stock',limitedavailability:'In stock',onlineonly:'In stock',outofstock:'Out of stock',soldout:'Sold out',preorder:'Pre-order',backorder:'Back order',discontinued:'Discontinued'}[stock]||'';
  let money=price?(currency?currency+' ':'')+price:'';if(Number.isFinite(n)&&n>0&&/^[A-Z]{3}$/.test(currency))try{money=new Intl.NumberFormat(document.documentElement.lang||undefined,{style:'currency',currency}).format(n);}catch{}
  return [money,state].filter(Boolean).join(' · ');}
 function page(doc=document){const main=doc.querySelector('main,[role=main],article')||doc.body;if(!main)return '';const seen=new Set();return String(main.innerText||'').split('\n').map(tidy).filter(l=>l.length>1&&!seen.has(l)&&seen.add(l)).join('\n').slice(0,20000);}
 // A path that holds when unrelated parts of the page come and go: ids and names a person gave win over counting.
 const steady=v=>v&&v.length<60&&!/\d{3,}|[a-f0-9]{8,}|^(css|sc|_|:r)|__/i.test(v);
 function path(el){const parts=[];for(let n=el;n&&n.nodeType===1&&n!==document.documentElement&&parts.length<12;n=n.parentElement){
   if(steady(n.id)&&document.querySelectorAll('#'+CSS.escape(n.id)).length===1){parts.unshift('#'+CSS.escape(n.id));break;}
   for(const a of ['data-testid','data-test','itemprop','data-qa']){const v=n.getAttribute(a),q=v&&`[${a}="${CSS.escape(v)}"]`;if(v&&document.querySelectorAll(q).length===1){parts.unshift(q);return parts.join('>');}}
   const tag=n.tagName.toLowerCase();if(tag==='body'){parts.unshift('body');break;}const same=[...n.parentElement?.children||[]].filter(x=>x.tagName===n.tagName);parts.unshift(tag+(same.length>1?`:nth-of-type(${same.indexOf(n)+1})`:''));}
  return parts.join('>');}
 function pick(){const s=getSelection(),chosen=s&&!s.isCollapsed&&s.rangeCount?tidy(s.toString()):'';
  if(chosen){let el=s.getRangeAt(0).commonAncestorContainer;if(el.nodeType!==1)el=el.parentElement;const value=el&&words(el);if(value&&value.length<2000)return {spec:{kind:'part',path:path(el),tag:el.tagName},value,title:document.title};}
  const o=offer();if(o)return {spec:{kind:'offer'},value:o,title:document.title};
  return {spec:{kind:'page'},value:page(),title:document.title};}
 function read(spec){let value='';try{if(spec.kind==='offer')value=offer();else if(spec.kind==='page')value=page();else{const el=document.querySelector(spec.path);value=el&&(!spec.tag||el.tagName===spec.tag)?words(el):'';}}catch{}return {value,title:document.title};}
 const api={pick,read,offer,page,path};if(typeof module!=='undefined'&&module?.exports)module.exports=api;else root.__prismWatch=api;
})(typeof globalThis!=='undefined'?globalThis:this);
