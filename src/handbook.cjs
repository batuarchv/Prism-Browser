// The Prism Handbook (0.1 Beta): every feature and choice as a small flip-through field guide, served by Prism itself
// at prism-notes://handbook and found through an easter egg in Settings. The words are in handbook-content.js, the
// drawings in handbook-doodles.cjs, the look in handbook-book.css and the page turns in handbook-book.js.
// Every page of the book is a real <article>, in reading order, so without the script it is a plain list from top to
// bottom; the script only lays the pages in a book and turns them.
const fs=require('node:fs'),path=require('node:path'),doodles=require('./handbook-doodles.cjs'),marks=require('./handbook-marks.cjs'),content=require('./handbook-content.js'),shortcutKeys=require('./shortcut-keys.js');
const URL_=content.URL,LANGS=['en','tr','es','pt','fr','uk'];
let css='';const sheet=()=>css||(css=fs.readFileSync(path.join(__dirname,'handbook-book.css'),'utf8'));
const esc=s=>String(s??'').replace(/(\p{L})'(?=\p{L})/gu,'$1\u2019').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// A title with a very long word is set a little smaller, so the word never has to break.
const size=s=>{const w=Math.max(...String(s).split(/\s+/).map(x=>x.length)),n=String(s).length;return w>12||n>38?' small':w>9||n>27?' mid':'';};
// The column beside a photo is narrow: a button with a long word is set smaller and a long place moves above the photo.
// (The handwriting is fitted by the page's script, which can measure it.)
const longest=s=>Math.max(0,...String(s||'').split(/\s+/).map(x=>x.length));
const doodle=id=>`<div class="doodle d-${esc(id)}">${doodles[id]||''}</div>`;
function fonts(assetURL){
 const hand=(file,range)=>`@font-face{font-family:"Handbook Hand";src:url("${assetURL('fonts/ShantellSans-500-'+file+'.woff2')}") format("woff2");font-weight:500;font-display:block;unicode-range:${range}}`;
 return `@font-face{font-family:"Prism Sans";src:url("${assetURL('fonts/PrismSans-Variable.woff2')}") format("woff2");font-weight:100 900;font-stretch:75% 200%;font-display:block}`
  +hand('latin','U+0-FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+2000-206F,U+20AC,U+2122,U+2212')+hand('latin-ext','U+100-130,U+132-151,U+154-2BA')+hand('cyrillic','U+301,U+400-45F,U+490-491,U+4B0-4B1');}
// data: {lang,t,book,chapters:[{id,title}],rules:[{n,id,chapter,title,text,keys,where,note,shot,doodle,try}],shotURL,assetURL,tryURL},
// every string already in the reader's language. Pure: the same data gives the same page.
function render(data){
 const {lang='en',book,chapters=[],rules=[],shotURL,assetURL,tryURL}=data,t=data.t||(s=>s);
 const origin=u=>(/^([a-z][a-z0-9+.-]*):/i.exec(u)||[])[1],from=u=>origin(u)?origin(u)+':':"'self'";
 const csp=`default-src 'none'; script-src ${from(assetURL('book.js'))}; style-src 'unsafe-inline'; font-src ${from(assetURL('fonts/PrismSans-Variable.woff2'))}; img-src ${from(shotURL('x'))}; base-uri 'none'; form-action 'none'`;
 const first=c=>rules.find(r=>r.chapter===c.id),inUse=chapters.filter(first);
 const where=Object.fromEntries(chapters.map(c=>[c.id,c.title]));
 // Pages lie in the order they are bound: 0 is the cover (right), then left, right, left, right.
 const pages=[];const page=(id,cls,label,inner,{chapter='',folio=''}={})=>{const n=pages.length;
  pages.push(`<article class="page ${n%2?'left':'right'} ${cls}" id="${esc(id)}" data-label="${esc(label)}"${chapter?` data-chapter="${esc(chapter)}"`:''}>${inner}${folio===null?'':`<footer class="folio">${folio?`<span>${esc(folio)}</span>`:''}<b>${n}</b></footer>`}</article>`);};
 const kbd=k=>`<kbd>${esc(k)}</kbd>`;

 page('cover','cover',book.title,`<div class="art"><div class="ray">${marks.ray}</div>${doodle('cover')}</div><h1>${esc(book.title).replace(/\s+(?=\S+$)/,'<br>')}</h1><p class="edition hand">${esc(book.edition)}</p><p class="by hand">${esc(book.by)}</p>`,{folio:null});
 page('contents','endpaper',t('What’s inside'),`<h2 class="hand">${esc(t('What’s inside'))}</h2><ol class="contents">${inUse.map(c=>`<li><a href="#${esc(first(c).id)}"><span>${esc(c.title)}</span><b>${esc(first(c).n)}</b></a></li>`).join('')}</ol>`,{folio:null});
 page('title','front',book.titlePage,`<p class="edition hand">${esc(book.title)}</p>${doodle('title')}<h2 class="display${size(book.titlePage)}">${esc(book.titlePage)}</h2><p class="sub">${esc(book.titleSub)}</p>`,{folio:null});
 page('preface','letter',t('Preface'),`<h2 class="hand">${esc(t('Preface'))}</h2>${(book.preface||[]).map(p=>`<p>${esc(p)}</p>`).join('')}<div class="sign">${marks.sign}</div>${doodle('preface')}`);
 page('rule0','zero',book.rule0.title,`<p class="no hand">${esc(t('Rule'))} 0${marks.under}</p><h2 class="display">${esc(book.rule0.title)}</h2><p class="text">${esc(book.rule0.text)}</p><div class="art"><div class="ray">${marks.ray}</div>${doodle('rule0')}</div>`);
 for(const r of rules){
  const ks=(r.keys||[]).filter(Boolean),keysHTML=ks.map(kbd).join(''),whereHTML=r.where?`<p class="where">${esc(r.where).replace(/\s+→/g,'\u00a0→')}</p>`:'',noteHTML=r.note?`<p class="note hand">${esc(r.note)}</p>`:'',tryHTML=r.try?`<a class="try${t('Try it').length>8?' long':''}" href="${esc(tryURL(r.try))}">${esc(t('Try it'))}</a>`:'';
  // Notes live beside the photo. When there are too many for that column, all but the handwritten one move to a line above it.
  // A long word ("Téléchargements", "Налаштування", or a key spelled out as on Windows) does not fit the column either.
  const many=ks.some(k=>k.length>6)||longest(r.where)>10||ks.length*1.05+(r.where?r.where.length/8*.56+.3:0)+(r.note?r.note.length/7*.64+.3:0)+(r.try?.9:0)>5.6,row=many?`<div class="row">${keysHTML}${whereHTML}${tryHTML}</div>`:'',aside=many?noteHTML:keysHTML+whereHTML+noteHTML+tryHTML;
  page(r.id,'rule',r.title,`<header><div><p class="no hand">${esc(t('Rule'))} ${esc(r.n)}${marks.under}</p><h2 class="display${size(r.title)}">${esc(r.title)}</h2></div>${doodle(r.doodle||r.id)}</header><p class="text">${esc(r.text)}</p>${row}<div class="low">${r.shot?`<a class="photo" href="${esc(shotURL(r.shot))}" aria-label="${esc(t('See it larger'))}: ${esc(r.title)}"><img src="${esc(shotURL(r.shot))}" alt=""><i></i></a>`:''}<div class="aside">${aside}</div></div>`,{chapter:r.chapter,folio:where[r.chapter]});}
 page('keys','keys',book.keysTitle,`<header><h2 class="display">${esc(book.keysTitle)}</h2>${doodle('keys')}</header><dl>${(book.keys||[]).map(([n,k])=>`<div><dt>${esc(n)}</dt><dd>${kbd(k)}</dd></div>`).join('')}</dl>`);
 page('end','zero end',book.end.title,`<h2 class="display">${esc(book.end.title)}</h2><p class="text">${esc(book.end.text)}</p><p class="again"><span class="hand">${esc(t('Rule'))} 0</span><strong>${esc(book.rule0.title)}</strong></p><div class="art"><div class="ray">${marks.ray}</div>${doodle('end')}</div><a class="try" href="${esc(book.end.link[1])}" target="_blank" rel="noopener">${esc(book.end.link[0])}</a>`);
 // The last paper page before the back has to be a left one; when the count asks for it, it is a rule left open for the reader.
 if(pages.length%2)page('yours','yours',`${t('Rule')} ${rules.length+1}`,`<p class="no hand">${esc(t('Rule'))} ${rules.length+1}${marks.under}</p><p class="blank hand">${esc(t('This one is yours.'))}</p><div class="lines"></div>`);
 page('back-inside','endpaper last','',`<div class="sign">${marks.sign}</div><p class="hand">${esc(t('If found, please return to Settings.'))}</p>`,{folio:null});
 page('back','cover back',t('Back cover'),`<div class="sign">${marks.sign}</div>`,{folio:null});

 return `<!doctype html><html lang="${LANGS.includes(lang)?lang:'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>${esc(book.title)}</title><style>${fonts(assetURL)}${sheet()}</style><script src="${esc(assetURL('book.js'))}"></script></head>
<body><div class="stage"><nav class="tabs" aria-label="${esc(t('Chapters'))}">${inUse.map(c=>`<a href="#${esc(first(c).id)}" data-chapter="${esc(c.id)}"><span>${esc(c.title)}</span></a>`).join('')}</nav>
<main class="book" data-page="${esc(t('Page'))}" data-next="${esc(t('Next page'))}" data-prev="${esc(t('Previous page'))}" data-close="${esc(t('Close'))}">${pages.join('\n')}</main></div><p class="live" aria-live="polite"></p></body></html>`;}

// ---- the book Prism serves
// What may be asked for beside the page itself (its script and its photos), and where it lives. Nothing else under
// prism-notes://handbook/ exists.
const SHOT=/^shot\/([a-z0-9-]+)\.webp$/,shots=new Set(content.RULES.map(r=>r.shot).filter(Boolean));
const FILES={'book.js':['src','handbook-book.js','text/javascript; charset=utf-8']};
// The fonts ride in the page itself: a page at prism-notes: has no origin of its own, and Chromium will not fetch a font
// across origins from a scheme like ours.
const FONTS=new Set(['fonts/PrismSans-Variable.woff2','fonts/ShantellSans-500-latin.woff2','fonts/ShantellSans-500-latin-ext.woff2','fonts/ShantellSans-500-cyrillic.woff2']),inlined=new Map();
const font=name=>{if(!FONTS.has(name))return '';if(!inlined.has(name)){let uri='';try{uri='data:font/woff2;base64,'+fs.readFileSync(path.join(__dirname,...name.split('/'))).toString('base64');}catch{}inlined.set(name,uri);}return inlined.get(name);};
// {file,type} for one of the book's own files, null for anything else. `name` is the address after prism-notes://handbook/.
function asset(root,name){const shot=SHOT.exec(String(name));if(shot)return shots.has(shot[1])?{file:path.join(root,'assets','handbook',shot[1]+'.webp'),type:'image/webp'}:null;
 const known=Object.hasOwn(FILES,name)?FILES[name]:null;return known?{file:path.join(root,known[0],...known[1].split('/')),type:known[2]}:null;}
const hasShot=(root,id)=>{try{return fs.statSync(path.join(root,'assets','handbook',id+'.webp')).isFile();}catch{return false;}};
// The book's data in the reader's language, with their own keys. A key they cleared is left out; a photo that is not
// in this copy of Prism is left out too, and the page closes up around it. `secret` is the word release-notes.cjs
// serves the book's files under.
function data({t=k=>k,lang='en',shortcuts={},mac=true,has=()=>true,secret=''}={}){
 const B=content.BOOK,base=secret?`${URL_}/${secret}`:URL_,ids=new Set(shortcutKeys.COMMANDS.map(c=>c.id)),key=k=>ids.has(k)?shortcutKeys.label(shortcuts,k,mac):t(k);
 return {lang,t,
  book:{title:t(B.title),edition:t(B.edition),by:t(B.by),titlePage:t(B.titlePage),titleSub:t(B.titleSub),preface:B.preface.map(p=>t(p)),rule0:{title:t(B.rule0.title),text:t(B.rule0.text)},keysTitle:t(B.keysTitle),
   keys:B.keys.map(([n,k])=>[t(n),key(k)]).filter(([,k])=>k),end:{title:t(B.end.title),text:t(B.end.text),link:[t(B.end.link[0]),B.end.link[1]]}},
  chapters:content.CHAPTERS.map(([id,title])=>({id,title:t(title)})),
  rules:content.RULES.map((r,i)=>({n:i+1,id:r.id,chapter:r.chapter,title:t(r.title),text:t(r.text),keys:[...new Set((r.keys||[]).map(key).filter(Boolean))],where:r.where?t(r.where):'',note:r.note?t(r.note):'',shot:r.shot&&has(r.shot)?r.shot:'',doodle:r.doodle,try:content.TRY.includes(r.try)?r.try:''})),
  shotURL:id=>`${base}/shot/${id}.webp`,assetURL:name=>name.startsWith('fonts/')?font(name):`${base}/${name}`,tryURL:cmd=>`prism-notes://do/${cmd}`};}
const page=({root,...rest})=>render(data({has:id=>hasShot(root,id),...rest}));
module.exports={render,data,page,asset,URL:URL_};
