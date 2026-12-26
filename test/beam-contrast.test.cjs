// Readable over any page (batu, 2026-12-26): Beam's thin glass in dark mode turned mid-grey over a white page and its
// grey text could not be read. These checks keep the colours readable over the worst page behind the glass.
// The glass is modelled from batu's own screenshot (macOS 27, dark mode, Beam's glass): a white page came through as
// grey 151 and a dark brown page (48) as 95, so the glass gives about 0.27 × page + 82. Light mode has no capture yet; it
// is taken as 0.6 × page + 100 (a black page comes through as dark grey 100), which is on the hard side.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8');
const glass={dark:p=>.27*p+82,light:p=>.6*p+100},PAGES=Array.from({length:18},(_,i)=>i*15);
// Colours as grey levels (the checks only need luminance; the greys here are neutral) with their alpha.
function colour(v){v=v.trim();let m=/^#([0-9a-f]{6})$/i.exec(v);if(m){const n=parseInt(m[1],16);return {g:((n>>16&255)+(n>>8&255)+(n&255))/3,a:1};}
 m=/^rgba\(([\d.]+),([\d.]+),([\d.]+),([\d.]+)\)$/.exec(v.replace(/\s/g,''));if(m)return {g:(+m[1]+ +m[2]+ +m[3])/3,a:+m[4]};throw Error('colour '+v);}
const over=(top,a,bottom)=>a*top+(1-a)*bottom;
const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
const ratio=(a,b)=>{const x=lin(a),y=lin(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
function vars(css,selector){const start=css.indexOf(selector+'{');assert.ok(start>=0,selector);const body=css.slice(start+selector.length+1,css.indexOf('}',start));const out={};for(const m of body.matchAll(/(--[\w-]+):([^;]+)/g))out[m[1]]=m[2].trim();return out;}
test('Beam: grey text, icons and typed letters stay readable over any page, in dark and light mode',()=>{const css=read('beam.css'),surface=read('surface.css');
 const ink={light:colour(/:root\{color-scheme:light dark;--ink:(#[0-9a-f]{6})/i.exec(surface)[1]).g,dark:colour(/\[data-theme=dark\]\{--ink:(#[0-9a-f]{6})/i.exec(surface)[1]).g};
 const modes={light:vars(css,'body.command'),dark:{...vars(css,'body.command'),...vars(css,':root[data-theme=dark] body.command')}};
 for(const mode of ['light','dark']){const v=modes[mode],wash=colour(v['--b-wash']),muted=colour(v['--muted']).g,sel=colour(v['--b-sel']),mutedSel=colour(v['--b-muted-sel']).g,typed=Number(v['--b-typed']);
  assert.ok(wash.a<=.65,mode+': the wash leaves the glass see-through');
  for(const page of PAGES){const bg=over(wash.g,wash.a,glass[mode](page)),onSel=over(sel.g,sel.a,bg),at=`${mode}, page ${page}`;
   assert.ok(ratio(ink[mode],bg)>=7,`${at}: titles ${ratio(ink[mode],bg).toFixed(2)}`);
   assert.ok(ratio(muted,bg)>=4.5,`${at}: addresses and icons ${ratio(muted,bg).toFixed(2)}`);
   assert.ok(ratio(mutedSel,onSel)>=4.5,`${at}: address in the chosen row ${ratio(mutedSel,onSel).toFixed(2)}`);
   assert.ok(ratio(over(ink[mode],typed,bg),bg)>=4.5,`${at}: typed letters in a suggestion`);}}
 // Dark mode stays glass, not the black box of before (#121212): over a black page it is still lighter than that, and
 // over a white page dark enough for white text.
 const d=modes.dark,w=colour(d['--b-wash']);assert.ok(over(w.g,w.a,glass.dark(0))>30,'not black over a black page');assert.ok(over(w.g,w.a,glass.dark(255))<90,'dark over a white page');});
test('save-password panel on glass: text and grey text stay readable over any page',()=>{const css=read('password-save.css');
 const light=vars(css,':root'),dark=vars(css,'@media (prefers-color-scheme:dark){:root'),mix=Number(/html\.glass \.card\{background:color-mix\(in srgb,var\(--fill\) (\d+)%/.exec(css)[1])/100;
 const glassMuted={light:/html\.glass\{--muted:([^}]+)\}/.exec(css)[1],dark:/@media \(prefers-color-scheme:dark\)\{html\.glass\{--muted:([^}]+)\}\}/.exec(css)[1]};
 for(const [mode,v] of [['light',light],['dark',{...light,...dark}]]){const fill=colour(v['--fill']),text=colour(v['--text']).g,muted=colour(glassMuted[mode]);
  for(const page of PAGES){const bg=over(fill.g,fill.a*mix,glass[mode](page)),m=over(muted.g,muted.a,bg);
   assert.ok(ratio(text,bg)>=4.5,`${mode}, page ${page}: text ${ratio(text,bg).toFixed(2)}`);assert.ok(ratio(m,bg)>=4.5,`${mode}, page ${page}: grey text ${ratio(m,bg).toFixed(2)}`);}}});
