'use strict';
// A board or a collection as one web page (0.70): a single .html file with every picture inside it, the board laid out
// as it is in Prism, and a credits list with each picture's source, artist and licence. It has no scripts and loads
// nothing from the internet, so it opens the same anywhere: sent by AirDrop or mail, put on any web host, or printed.
// The same page, sized to the board, is what Prism prints to PDF.
const {creditLine,usage}=require('./references.cjs');
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const hex=v=>/^#[0-9a-f]{6}$/i.test(v||'')?v.toLowerCase():'#888888';
const web=v=>{try{const u=new URL(v);return /^https?:$/.test(u.protocol)?u.href:'';}catch{return '';}};
const num=(v,d=0)=>Number.isFinite(+v)?+v:d;
const TEXT={en:{credits:'Credits',made:'Made with Prism',items:n=>n===1?'1 item':n+' items',unknown:'Licence unknown: check with the source before using.',ask:'All rights reserved: ask the artist before using.'},
 tr:{credits:'Krediler',made:'Prism ile yapıldı',items:n=>n+' öğe',unknown:'Lisans bilinmiyor: kullanmadan önce kaynağa danış.',ask:'Tüm hakları saklı: kullanmadan önce sanatçıya sor.'},
 es:{credits:'Créditos',made:'Hecho con Prism',items:n=>n===1?'1 elemento':n+' elementos',unknown:'Licencia desconocida: consulta la fuente antes de usarla.',ask:'Todos los derechos reservados: pregunta al artista antes de usarla.'},
 pt:{credits:'Créditos',made:'Feito com Prism',items:n=>n===1?'1 item':n+' itens',unknown:'Licença desconhecida: confirme com a fonte antes de usar.',ask:'Todos os direitos reservados: pergunte ao artista antes de usar.'},
 fr:{credits:'Crédits',made:'Fait avec Prism',items:n=>n===1?'1 élément':n+' éléments',unknown:'Licence inconnue : vérifiez auprès de la source avant utilisation.',ask:'Tous droits réservés : demandez à l’artiste avant utilisation.'},
 uk:{credits:'Автори',made:'Зроблено в Prism',items:n=>'Елементів: '+n,unknown:'Ліцензія невідома: уточніть у джерела перед використанням.',ask:'Усі права захищено: запитайте автора перед використанням.'}};
// The area the items cover, with a margin.
function bounds(items,pad=40){if(!items.length)return {x:0,y:0,w:800,h:500};let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
 for(const i of items){a=Math.min(a,i.x);b=Math.min(b,i.y);c=Math.max(c,i.x+i.w);d=Math.max(d,i.y+i.h);}return {x:a-pad,y:b-pad,w:c-a+pad*2,h:d-b+pad*2};}
function itemHTML(i,box,images){const pct=(v,of)=>(v/of*100).toFixed(4)+'%';const cq=px=>(px/box.w*100).toFixed(4)+'cqw';
 const style=`left:${pct(i.x-box.x,box.w)};top:${pct(i.y-box.y,box.h)};width:${pct(i.w,box.w)};height:${pct(i.h,box.h)};z-index:${num(i.z)|0}`;
 if(i.kind==='image'){const img=images[i.ref];if(!img?.src)return '';return `<figure class="it img" style="${style}"><img src="${esc(img.src)}" alt="${esc(img.alt||img.title||'')}"></figure>`;}
 if(i.kind==='link'){const url=web(i.url);let host='';try{host=new URL(url).hostname.replace(/^www\./,'');}catch{}return `<a class="it link" style="${style};font-size:${cq(14)}" href="${esc(url)}" rel="noopener noreferrer"><b>${esc(i.title||host)}</b><span>${esc(host)}</span></a>`;}
 if(i.kind==='color')return `<div class="it color" style="${style};font-size:${cq(12)}"><i style="background:${hex(i.hex)}"></i><span>${esc(hex(i.hex).toUpperCase())}${i.name?' · '+esc(i.name):''}</span></div>`;
 if(i.kind==='palette')return `<div class="it palette" style="${style};font-size:${cq(11)}">${(i.colors||[]).slice(0,12).map(c=>`<i style="background:${hex(c)}"><span>${esc(hex(c).toUpperCase())}</span></i>`).join('')}</div>`;
 if(i.kind==='font'){const f=i.font||{};return `<div class="it font" style="${style}"><p style="font-family:${esc(JSON.stringify(String(f.family||'serif')))},serif;font-weight:${num(f.weight,400)|0};font-size:${cq(Math.min(64,Math.max(14,num(f.size,32))))}">${esc(f.sample||'Aa Bb Cc')}</p><span style="font-size:${cq(11)}">${esc([f.family,f.weight,f.size&&f.size+' px'].filter(Boolean).join(' · '))}</span></div>`;}
 if(i.kind==='note')return `<div class="it note" style="${style};font-size:${cq(15)};background:${hex(i.tint||'#fff4b8')}">${esc(i.text||'')}</div>`;
 return '';}
// board: {name, items}; images: {refId: {src (data: URL), alt, ...ref facts}}; mode 'page' | 'print'.
function renderCollection({board,images={},language='en',mode='page',date=new Date()}){const L=TEXT[language]||TEXT.en;const items=(board?.items||[]).filter(i=>Number.isFinite(i.x)&&Number.isFinite(i.y)&&i.w>0&&i.h>0);
 const box=bounds(items),title=String(board?.name||'Board').slice(0,120);
 const refs=[...new Set(items.filter(i=>i.kind==='image').map(i=>i.ref))].map(id=>images[id]).filter(r=>r?.src);
 const credits=refs.map(r=>{const u=usage(r.license);const note=u==='unknown'?L.unknown:u==='ask'?L.ask:'';
  return `<li><img src="${esc(r.src)}" alt=""><div><p>${creditLine(r,{language,format:'html'})}</p>${note?`<small>${esc(note)}</small>`:''}</div></li>`;}).join('');
 const print=mode==='print';
 return `<!doctype html><html lang="${esc(language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><meta name="generator" content="Prism">
<title>${esc(title)}</title><style>
:root{color-scheme:light;--ink:#1d1d1f;--muted:#6e6e73;--line:#0000001a;font:15px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased}
*{box-sizing:border-box}body{margin:0;background:#f5f5f7;color:var(--ink)}
header{max-width:1200px;margin:0 auto;padding:${print?'0 0 14px':'48px 24px 18px'}}h1{margin:0;font-size:${print?'22px':'34px'};letter-spacing:-.02em}header p{margin:4px 0 0;color:var(--muted)}
.board{position:relative;container-type:inline-size;width:100%;max-width:${print?'none':'1200px'};margin:0 auto;aspect-ratio:${box.w.toFixed(2)}/${box.h.toFixed(2)};background:#fbfbfd;border-radius:${print?'0':'20px'};box-shadow:${print?'none':'0 0 0 .5px var(--line),0 20px 60px #0000001a'};overflow:hidden}
.it{position:absolute;margin:0;overflow:hidden;border-radius:1.1cqw}
.img img{width:100%;height:100%;object-fit:cover;display:block}.img{box-shadow:0 .2cqw 1.2cqw #00000024}
.link{display:flex;flex-direction:column;justify-content:center;gap:.3em;padding:0 1.3em;background:#fff;color:inherit;text-decoration:none;box-shadow:0 0 0 1px var(--line),0 .2cqw 1cqw #00000014}.link b{font-weight:600;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.link span{color:var(--muted);font-size:.85em}
.color{display:flex;flex-direction:column;background:#fff;box-shadow:0 0 0 1px var(--line)}.color i{flex:1}.color span{padding:.6em .8em;font-weight:600;font-variant-numeric:tabular-nums}
.palette{display:flex;box-shadow:0 0 0 1px var(--line)}.palette i{flex:1;display:flex;align-items:flex-end}.palette i span{margin:.6em;padding:.2em .4em;border-radius:.4em;background:#ffffffd0;font-weight:600}
.font{display:flex;flex-direction:column;justify-content:center;padding:1.2cqw 1.6cqw;background:#fff;box-shadow:0 0 0 1px var(--line)}.font p{margin:0;line-height:1.1;overflow:hidden}.font span{color:var(--muted);margin-top:.6em}
.note{padding:1em 1.1em;white-space:pre-wrap;word-break:break-word;line-height:1.4;box-shadow:0 .2cqw 1cqw #0000001f}
section{max-width:1200px;margin:0 auto;padding:${print?'24px 0 0':'36px 24px 24px'}}${print?'section{break-before:page}':''}h2{font-size:18px;margin:0 0 12px}
ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}li{display:flex;gap:14px;align-items:center;padding:10px;border-radius:14px;background:#fff;box-shadow:0 0 0 .5px var(--line)}li img{width:64px;height:64px;object-fit:cover;border-radius:9px;flex:none}li p{margin:0}li small{color:#b25000}li a{color:#0066cc;text-decoration:none}
footer{text-align:center;color:var(--muted);font-size:13px;padding:${print?'18px 0 0':'28px 0 48px'}}
@media (prefers-color-scheme:dark){${print?'':':root{color-scheme:dark;--ink:#f5f5f7;--muted:#a1a1a6;--line:#ffffff24}body{background:#111113}.board{background:#1c1c1e}li{background:#1c1c1e}li a{color:#4da3ff}li small{color:#ffb35c}'}}
@page{margin:${print?'28px':'0'}}
</style></head><body><header><h1>${esc(title)}</h1><p>${esc(L.items(items.length))} · ${esc(date.toISOString().slice(0,10))}</p></header>
<main class="board">${items.sort((a,b)=>num(a.z)-num(b.z)).map(i=>itemHTML(i,box,images)).join('')}</main>
${credits?`<section><h2>${esc(L.credits)}</h2><ol>${credits}</ol></section>`:''}<footer>${esc(L.made)}</footer></body></html>`;}
// The PDF page for a board: as wide as A3 landscape is tall, as high as the board needs (inches, for printToPDF).
function printSize(board){const box=bounds((board?.items||[]).filter(i=>Number.isFinite(i.x)));const width=16.5,height=Math.max(4,Math.min(200,width*box.h/box.w+1.6));return {width,height};}
module.exports={renderCollection,bounds,printSize};
