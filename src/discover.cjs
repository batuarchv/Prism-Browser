// Discover Prism (0.1 Beta): one quiet page with the few things that set Prism apart, for someone who has just
// started. It opens in a tab at prism-notes://discover (Help → Discover Prism, Beam, the end of the tour) and needs no
// network. Each row is a name, one line and its keys, which follow the person's own shortcuts. A row that can be tried
// is one big link to prism-notes://do/<command>, which Prism runs when the page follows it (release-notes.cjs), so the page stays put.
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Commands the page's links may run. All of them only open something, so a link from anywhere is harmless.
const COMMANDS=['beam','lens-window','board','privacy-report','tour'];
// [id, title, line, keys (shortcut ids or literal labels), command the row opens or '']
const HIGHLIGHTS=[
 ['beam','Beam','Open, find, ask or convert, all from one box.',['beam'],'beam'],
 ['lens','Lens','Peek at a link without leaving the page.',['⇧ click','lens-window'],'lens-window'],
 ['spaces','Spaces','Work and life apart, each with its own sign-ins.',['⌃ 1–9'],''],
 ['media','Keep a song or video','From YouTube or SoundCloud, as MP3 or video.',['save-media'],''],
 ['reader','Read and translate','Articles as a calm book, in your language, on this Mac.',['reader','⌥⌘T'],''],
 ['makers','For makers','Boards, a colour picker, fonts and every image on a page.',['board','pick-color','inspect-fonts'],'board'],
 ['focus','Focus','Spectrum shows making and browsing. Focus keeps you making.',['focus'],''],
 ['shield','Prism Shield','No ads or trackers, and passwords checked for leaks.',[],'privacy-report']];
function render({logo='',t=k=>k,keys={},display=k=>k}={}){
 // A shortcut id shows the person's key for it (or nothing, if they cleared it); anything else is shown as written.
 const chip=k=>{const known=Object.prototype.hasOwnProperty.call(keys,k);const label=known?(keys[k]?display(keys[k]):''):t(k);return label?`<kbd>${esc(label)}</kbd>`:'';};
 const rows=HIGHLIGHTS.map(([id,title,line,ks,cmd])=>{const inner=`<span class="text"><strong>${esc(t(title))}</strong><span>${esc(t(line))}</span></span><span class="keys">${ks.map(chip).join('')}</span>${cmd?'<svg viewBox="0 0 8 14" aria-hidden="true"><path d="M1.5 1.5L7 7l-5.5 5.5"/></svg>':''}`;
  return `<li id="${id}">${cmd?`<a class="row" href="prism-notes://do/${cmd}">${inner}</a>`:`<div class="row">${inner}</div>`}</li>`;}).join('');
 return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><title>${esc(t('Discover Prism'))}</title><style>
:root{color-scheme:light dark;--ink:#1d1f24;--muted:#646a76;--card:#fff;--line:#00000012;--hover:#00000009;--bg:#f6f5f3}
@media(prefers-color-scheme:dark){:root{--ink:#eceef2;--muted:#9aa1ad;--card:#1c1f24;--line:#ffffff14;--hover:#ffffff0c;--bg:#121417}}
*{box-sizing:border-box}body{margin:0;font:14px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;color:var(--ink);background:var(--bg);-webkit-font-smoothing:antialiased}
body>*{width:min(640px,100% - 40px);margin-inline:auto}
header{display:flex;align-items:center;gap:14px;padding:72px 20px 22px}header img{width:52px;height:52px}
h1{margin:0;font-size:30px;font-weight:700;letter-spacing:-.025em}
ul{margin-block:0;padding:0;list-style:none;border-radius:24px;background:var(--card);overflow:hidden}
li+li{border-top:1px solid var(--line)}
.row{display:flex;align-items:center;gap:14px;min-height:66px;padding:11px 20px;color:inherit;text-decoration:none}
a.row{cursor:default}a.row:hover{background:var(--hover)}a.row:active{background:var(--line)}a.row:focus-visible{outline:2px solid AccentColor;outline-offset:-3px;border-radius:20px}
.text{display:flex;flex:1;flex-direction:column;min-width:0}strong{font-size:15px;font-weight:600}.text span{color:var(--muted)}
.keys{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:5px}
kbd{display:inline-grid;place-items:center;min-width:28px;height:24px;padding:0 7px;border-radius:7px;background:var(--hover);font:500 12px/1 -apple-system,BlinkMacSystemFont,system-ui;color:var(--muted);white-space:nowrap}
.row svg{flex:none;width:7px;height:12px;fill:none;stroke:var(--muted);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.7}div.row{padding-right:41px}
nav{display:flex;gap:22px;padding:18px 20px 64px}nav a{color:var(--muted);text-decoration:none}nav a:hover{color:var(--ink)}
</style></head><body><header>${logo?`<img src="${logo}" alt="">`:''}<h1>${esc(t('Only in Prism'))}</h1></header><ul>${rows}</ul>
<nav><a href="prism-notes://do/tour">${esc(t('Show me around'))}</a><a href="prism-notes://release">${esc(t('Release notes'))}</a></nav></body></html>`;}
module.exports={render,COMMANDS,HIGHLIGHTS,URL:'prism-notes://discover'};
