// Discover Prism (0.1 Beta): one quiet page with the few things that set Prism apart, for someone who has just
// started. It opens in a tab at prism-notes://discover (Help → Discover Prism, Beam, the end of the tour) and needs no
// network. Each card is a title, one line and its keys, which follow the person's own shortcuts; a few cards have a
// Try button, a prism-notes://do/<command> link that Prism runs and answers with 204, so the page stays put.
// The cards walk the spectrum, red to violet, like light through the logo.
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Commands the page's Try buttons may run. All of them only open something, so a link from anywhere is harmless.
const COMMANDS=['beam','lens-window','board','privacy-report','tour'];
// [id, title, line, keys (shortcut ids or literal labels), Try command or '', glyph]
const HIGHLIGHTS=[
 ['beam','Beam','Open, find, ask or convert, all from one box.',['beam'],'beam','M4 7.5a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM8.5 10l3 2l-3 2M13.5 14h3'],
 ['lens','Lens','Peek at a link without leaving the page.',['⇧ click','lens-window'],'lens-window','M3 12s3.5-6.5 9-6.5S21 12 21 12s-3.5 6.5-9 6.5S3 12 3 12zM12 9.2a2.8 2.8 0 1 1 0 5.6a2.8 2.8 0 0 1 0-5.6z'],
 ['spaces','Spaces','Work and life apart, each with its own sign-ins.',['⌃ 1–9'],'','M4 6.5h11a2 2 0 0 1 2 2v9H6a2 2 0 0 1-2-2zM8 3.5h10a2 2 0 0 1 2 2v9'],
 ['media','Keep a song or video','From YouTube or SoundCloud, as MP3 or video.',['save-media'],'','M9 17.5V6l10-2v11.5M9 17.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0z'],
 ['reader','Read and translate','Articles as a calm book, in your language, on this Mac.',['reader','⌥⌘T'],'','M4 5.5c3-1 5.5-.6 8 1.2c2.5-1.8 5-2.2 8-1.2v13c-3-1-5.5-.6-8 1.2c-2.5-1.8-5-2.2-8-1.2zM12 6.7v13'],
 ['makers','For makers','Boards, a colour picker, fonts and every image on a page.',['board','pick-color','inspect-fonts'],'board','M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7c0-1.3-1.1-1.6-1.1-2.6c0-.9.7-1.5 1.7-1.5h2.1a4 4 0 0 0 4-4c0-4-3.8-7.2-8.5-7.2zM7.8 11.2h.01M10 7.6h.01M14.4 7.6h.01'],
 ['focus','Focus','Spectrum shows making and browsing. Focus keeps you making.',['focus'],'','M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M12 8.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 0 1 0-7z'],
 ['shield','Prism Shield','No ads or trackers, and passwords checked for leaks.',[],'privacy-report','M12 3.5l7 2.6v5.4c0 4.4-3 7.8-7 9c-4-1.2-7-4.6-7-9V6.1zM8.8 12l2.2 2.2l4.2-4.4']];
const HUES=['#ff5f6d','#ff9a3c','#f2c230','#43c97a','#2fb9c4','#3d8bff','#7d6bff','#d463d0'];
function render({logo='',t=k=>k,keys={},display=k=>k}={}){
 // A shortcut id shows the person's key for it (or nothing, if they cleared it); anything else is shown as written.
 const chip=k=>{const known=Object.prototype.hasOwnProperty.call(keys,k);const label=known?(keys[k]?display(keys[k]):''):t(k);return label?`<kbd>${esc(label)}</kbd>`:'';};
 const cards=HIGHLIGHTS.map(([id,title,line,ks,cmd,glyph],i)=>`<article class="card" id="${id}" style="--hue:${HUES[i]}"><span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyph}"/></svg></span><h2>${esc(t(title))}</h2><p>${esc(t(line))}</p><footer><span class="keys">${ks.map(chip).join('')}</span>${cmd?`<a class="try" href="prism-notes://do/${cmd}">${esc(t('Try'))}</a>`:''}</footer></article>`).join('');
 return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><title>${esc(t('Discover Prism'))}</title><style>
:root{color-scheme:light dark;--ink:#1d1f24;--muted:#646a76;--card:#ffffffcc;--line:#00000014;--bg:#f6f5f3}
@media(prefers-color-scheme:dark){:root{--ink:#eceef2;--muted:#9aa1ad;--card:#1e2127cc;--line:#ffffff17;--bg:#121417}}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;color:var(--ink);background:var(--bg);-webkit-font-smoothing:antialiased}
.hero{position:relative;padding:76px 24px 36px;text-align:center;overflow:hidden}
.hero:before{content:'';position:absolute;inset:-50% -10% auto;height:130%;background:conic-gradient(from 200deg at 50% 62%,${HUES.join(',')},${HUES[0]});filter:blur(90px);opacity:.26;-webkit-mask:linear-gradient(#000 50%,transparent)}
.hero img{position:relative;width:84px;height:84px;filter:drop-shadow(0 14px 22px #0000002a)}
.hero h1{position:relative;margin:14px 0 4px;font-size:38px;font-weight:700;letter-spacing:-.025em}.hero p{position:relative;margin:0;color:var(--muted);font-size:16px}
main{max-width:1120px;margin:0 auto;padding:6px 22px 40px;display:grid;grid-template-columns:repeat(4,1fr);gap:14px}@media(max-width:1000px){main{grid-template-columns:repeat(2,1fr);max-width:720px}}@media(max-width:560px){main{grid-template-columns:1fr}}
.card{position:relative;display:flex;flex-direction:column;padding:20px 20px 16px;border-radius:22px;background:var(--card);box-shadow:inset 0 1px 0 #ffffff70,0 0 0 .5px var(--line),0 10px 28px -12px #0000002e;overflow:hidden;animation:rise .6s cubic-bezier(.2,.9,.3,1) both}
.card:before{content:'';position:absolute;inset:auto -30% 62% 30%;height:140px;background:radial-gradient(closest-side,var(--hue),transparent);opacity:.16;pointer-events:none}
${HIGHLIGHTS.map((_,i)=>`.card:nth-child(${i+1}){animation-delay:${i*45}ms}`).join('')}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.card{animation:none}}
.glyph{display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:color-mix(in srgb,var(--hue) 16%,transparent);color:var(--hue)}
.glyph svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
h2{margin:14px 0 3px;font-size:17px;font-weight:650;letter-spacing:-.01em}p{margin:0;color:var(--muted);font-size:14px}
.card footer{display:flex;align-items:center;gap:8px;margin-top:auto;padding-top:14px;min-height:42px}.keys{display:flex;flex-wrap:wrap;gap:5px;flex:1}
kbd{display:inline-grid;place-items:center;min-width:30px;height:24px;padding:0 7px;border-radius:7px;background:color-mix(in srgb,var(--ink) 6%,transparent);box-shadow:inset 0 0 0 .5px var(--line);font:600 12px/1 -apple-system,BlinkMacSystemFont,system-ui;color:var(--ink)}
.try{padding:6px 13px;border-radius:999px;background:var(--hue);color:#fff;text-decoration:none;font-weight:600;font-size:13px;white-space:nowrap;box-shadow:0 6px 14px -8px var(--hue)}.try:active{transform:scale(.96)}
.more{display:flex;justify-content:center;gap:22px;padding:0 20px 64px;font-size:14px}.more a{color:var(--muted);text-decoration:none}.more a:hover{color:var(--ink)}
</style></head><body><div class="hero">${logo?`<img src="${logo}" alt="">`:''}<h1>${esc(t('Only in Prism'))}</h1><p>${esc(t('A few things worth knowing.'))}</p></div><main>${cards}</main>
<nav class="more"><a href="prism-notes://do/tour">${esc(t('Show me around'))}</a><a href="prism-notes://release">${esc(t('Release notes'))}</a></nav></body></html>`;}
module.exports={render,COMMANDS,HIGHLIGHTS,URL:'prism-notes://discover'};
