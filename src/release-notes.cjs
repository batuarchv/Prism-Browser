// Release notes (0.36): every Prism release since 0.24.1 (the version on GitHub before this one) as one page that
// opens in a tab, the way Arc shows its release notes. It is built from CHANGELOG.md, served by Prism itself at
// prism-notes://release, and needs no network.
const fs=require('node:fs'),path=require('node:path');
const BASE='0.24.1';
const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)>(y[i]||0);}return false;};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// "**Lead.** Rest" and `code` in a line of markdown, escaped.
const inline=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>');
function parse(markdown){const releases=[];let current=null,section=null;
 for(const line of String(markdown).split('\n')){
  const head=line.match(/^##\s+(\d+\.\d+(?:\.\d+)?)\s*(?:[—-]\s*(.*))?$/);if(head){current={version:head[1],title:(head[2]||'').trim(),sections:[]};releases.push(current);section=null;continue;}
  if(!current)continue;const sub=line.match(/^###\s+(.+)$/);if(sub){section={name:sub[1].trim(),items:[]};current.sections.push(section);continue;}
  const item=line.match(/^\s*-\s+(.+)$/);if(item){if(!section){section={name:'New',items:[]};current.sections.push(section);}section.items.push(item[1].trim());}}
 return releases;}
function render({markdown,logo,version,shown=version}){
 const releases=parse(markdown).filter(r=>newer(r.version.split('.').length<3?r.version+'.0':r.version,BASE)).map(r=>({...r,sections:r.sections.filter(s=>!/install/i.test(s.name)&&s.items.length)}));
 const cards=releases.map(r=>`<article class="release" id="v${esc(r.version)}"><header><span class="version">${esc(r.version===version?shown:r.version)}</span><h2>${inline(r.title)}</h2></header>${r.sections.map(s=>`<section><h3>${esc(s.name)}</h3><ul>${s.items.map(it=>`<li>${inline(it)}</li>`).join('')}</ul></section>`).join('')}</article>`).join('');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><title>Prism release notes</title><style>
:root{color-scheme:light dark;--ink:#1d1f24;--muted:#646a76;--line:#00000014;--chip:#0000000a;--bg:#f6f5f3}
@media(prefers-color-scheme:dark){:root{--ink:#eceef2;--muted:#9aa1ad;--line:#ffffff17;--chip:#ffffff12;--bg:#121417}}
*{box-sizing:border-box}html{scrollbar-width:thin;scrollbar-color:var(--line) transparent}body{margin:0;font:15px/1.6 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;color:var(--ink);background:var(--bg);-webkit-font-smoothing:antialiased}
body>*{width:min(880px,100% - 56px);margin-inline:auto}
.hero{padding:76px 0 44px}.hero img{display:block;width:64px;height:64px;margin:0 0 14px -8px}.hero h1{margin:0;font-size:38px;font-weight:700;letter-spacing:-.03em;line-height:1.1}.hero p{margin:8px 0 0;color:var(--muted)}
.release{display:grid;grid-template-columns:148px minmax(0,1fr);gap:0 28px;padding:30px 0 34px;border-top:1px solid var(--line)}
.release>*{grid-column:2}.release>header{display:contents}.version{grid-column:1;grid-row:1/99;align-self:start;position:sticky;top:26px;padding-top:4px;font-size:13px;font-weight:600;color:var(--muted);font-variant-numeric:tabular-nums}
h2{grid-column:2;margin:0;font-size:22px;font-weight:650;letter-spacing:-.018em;line-height:1.3;text-wrap:balance}h3{margin:20px 0 4px;font-size:13px;font-weight:600;color:var(--muted)}
ul{margin:0;padding:0;list-style:none}li{margin:10px 0;color:var(--muted);text-wrap:pretty}li strong{font-weight:600;color:var(--ink)}code{font:13px ui-monospace,Menlo,monospace;padding:1px 5px;border-radius:5px;background:var(--chip)}
footer{padding:26px 0 56px;border-top:1px solid var(--line);color:var(--muted);font-size:13px}
@media(max-width:680px){.release{grid-template-columns:minmax(0,1fr)}.release>*,h2{grid-column:1}.version{grid-row:auto;position:static;padding:0 0 6px}}
</style></head><body><div class="hero">${logo?`<img src="${logo}" alt="">`:''}<h1>What’s new in Prism</h1><p>You have Prism ${esc(shown)}.</p></div><main>${cards}</main><footer>Prism is free software under the GPL-3.0.</footer></body></html>`;}
// 0.50: prism-notes://arc is the Moving from Arc page; 0.1 Beta: prism-notes://discover is Discover Prism; prism-notes://do/<command> runs one of its buttons.
function register(session,{root,version,shown=version,run=()=>{},t=k=>k,discover=()=>({})}){
 session.protocol.handle('prism-notes',request=>{let host='';try{host=new URL(request.url).host;}catch{}
  if(host==='do'){const cmd=new URL(request.url).pathname.replace(/^\//,'');if(require('./arc-move.cjs').COMMANDS.includes(cmd)||require('./discover.cjs').COMMANDS.includes(cmd))setImmediate(()=>run(cmd));return new Response(null,{status:204});}
  if(host==='discover'){let logo='';try{logo='data:image/png;base64,'+fs.readFileSync(path.join(root,'assets','prism-glass-256.png')).toString('base64');}catch{}return new Response(require('./discover.cjs').render({logo,t,...discover()}),{headers:{'content-type':'text/html; charset=utf-8'}});}
  if(host==='arc'){let logo='';try{logo='data:image/png;base64,'+fs.readFileSync(path.join(root,'assets','prism-glass.png')).toString('base64');}catch{}return new Response(require('./arc-move.cjs').render({logo,t}),{headers:{'content-type':'text/html; charset=utf-8'}});}let markdown='',logo='';try{markdown=fs.readFileSync(path.join(root,'CHANGELOG.md'),'utf8');}catch{}try{logo='data:image/png;base64,'+fs.readFileSync(path.join(root,'assets','prism-glass.png')).toString('base64');}catch{}
  return new Response(render({markdown,logo,version,shown}),{headers:{'content-type':'text/html; charset=utf-8'}});});}
module.exports={register,render,parse,URL:'prism-notes://release'};
