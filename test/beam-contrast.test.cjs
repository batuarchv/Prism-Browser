// Readable over any page (batu, 2026-12-26): Beam's thin glass in dark mode turned mid-grey over a white page and its
// grey text could not be read. See-through like Spotlight (batu, 2027-01-02): the wash that fixed it was as strong over
// every page as the worst page needs, and Beam looked like a flat box. These checks hold both: the wash Beam wears over
// a page (src/beam-glass.cjs) keeps every text readable there, and there is none where the page agrees with the glass.
// What the glass makes of a page is beam-glass.cjs's THROUGH table, measured on the Mac (test/beam-glass-flow.cjs).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..','src',f),'utf8');
const G=require('../src/beam-glass.cjs');
// The save-password panel keeps its own fixed fill over the glass; its model is the one of 2026-12-26.
const glass={dark:p=>.27*p+82,light:p=>.6*p+100},PAGES=Array.from({length:18},(_,i)=>i*15),EVERY=Array.from({length:52},(_,i)=>i*5);
// Colours as grey levels (the checks only need luminance; the greys here are neutral) with their alpha.
function colour(v){v=v.trim();let m=/^#([0-9a-f]{6})$/i.exec(v);if(m){const n=parseInt(m[1],16);return {g:((n>>16&255)+(n>>8&255)+(n&255))/3,a:1};}
 m=/^rgba?\(([\d.]+),([\d.]+),([\d.]+)(?:,([\d.]+))?\)$/.exec(v.replace(/\s/g,''));if(m)return {g:(+m[1]+ +m[2]+ +m[3])/3,a:m[4]===undefined?1:+m[4]};throw Error('colour '+v);}
const over=(top,a,bottom)=>a*top+(1-a)*bottom;
const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
const ratio=(a,b)=>{const x=lin(a),y=lin(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
function vars(css,selector){const start=css.indexOf(selector+'{');assert.ok(start>=0,selector);const body=css.slice(start+selector.length+1,css.indexOf('}',start));const out={};for(const m of body.matchAll(/(--[\w-]+):([^;]+)/g))out[m[1]]=m[2].trim();return out;}
function beamColours(){const css=read('beam.css'),surface=read('surface.css');
 const ink={light:colour(/:root\{color-scheme:light dark;--ink:(#[0-9a-f]{6})/i.exec(surface)[1]).g,dark:colour(/\[data-theme=dark\]\{--ink:(#[0-9a-f]{6})/i.exec(surface)[1]).g};
 const modes={light:vars(css,'body.command'),dark:{...vars(css,'body.command'),...vars(css,':root[data-theme=dark] body.command')}};return {css,ink,modes};}
// Every text of Beam over a background of this grey.
function readable(mode,v,ink,bg,at){const muted=colour(v['--muted']).g,sel=colour(v['--b-sel']),mutedSel=colour(v['--b-muted-sel']).g,typed=Number(v['--b-typed']),onSel=over(sel.g,sel.a,bg);
 assert.ok(ratio(ink,bg)>=6,`${at}: titles ${ratio(ink,bg).toFixed(2)}`);
 assert.ok(ratio(muted,bg)>=4.5,`${at}: addresses and icons ${ratio(muted,bg).toFixed(2)}`);
 assert.ok(ratio(mutedSel,onSel)>=4.5,`${at}: address in the chosen row ${ratio(mutedSel,onSel).toFixed(2)}`);
 assert.ok(ratio(over(ink,typed,bg),bg)>=4.5,`${at}: typed letters in a suggestion ${ratio(over(ink,typed,bg),bg).toFixed(2)}`);}
test('Beam: the stylesheet and the glass sums agree on the wash',()=>{const {css,modes}=beamColours();
 for(const mode of ['light','dark']){const v=modes[mode],wash=colour(v['--b-wash-ink']);
  assert.ok(Math.abs(wash.g-G.WASH[mode].grey)<.5,mode+': the wash colour');assert.equal(Number(v['--b-wash-most']),G.WASH[mode].most,mode+': the most wash');assert.ok(G.WASH[mode].most<=.65,mode+': even the most wash leaves the glass see-through');}
 assert.match(css,/#beam-veil::before\{background:var\(--b-wash-ink\);opacity:var\(--b-wash-a,var\(--b-wash-most\)\)/,'the wash is --b-wash-a, and the most until that is known');});
test('Beam: titles, grey text, icons and typed letters stay readable over any page, with the wash that page asks for',()=>{const {ink,modes}=beamColours();
 for(const style of ['regular','clear'])for(const mode of ['light','dark']){const v=modes[mode],grey=G.WASH[mode].grey;
  for(const page of EVERY){const a=G.wash(mode,style,{lo:page,hi:page});assert.ok(a>=0&&a<=G.most(style,mode),`${style} ${mode}, page ${page}: wash ${a}`);
   readable(mode,v,ink[mode],over(grey,a,G.through(style,mode,page)),`${style} ${mode}, page ${page}, wash ${a}`);}}
 // A page with light and dark parts: dark glass is held to its lightest part, light glass to its darkest.
 for(const mode of ['light','dark'])for(const [lo,hi] of [[0,255],[20,200],[90,140]]){const a=G.wash(mode,'regular',{lo,hi}),v=modes[mode];
  for(const page of [lo,hi])readable(mode,v,ink[mode],over(G.WASH[mode].grey,a,G.through('regular',mode,page)),`${mode}, page from ${lo} to ${hi}, at ${page}`);}});
test('Beam: the page light in its corner never takes the text below what it needs',()=>{const {css,ink,modes}=beamColours();
 assert.match(css,/--b-level:min\(var\(--page-light-level,\.6\),var\(--b-light-most,1\)\)/,'the page light is held to --b-light-most');
 assert.match(css,/#beam-veil::after\{background:radial-gradient\([^;]*var\(--b-light\) calc\(var\(--b-level\)\*16%\)/,'at most 16% of the page light');assert.equal(G.LIGHT,.16);
 // Every page grey, every theme colour (as a grey), the page light turned all the way up in Settings.
 for(const style of ['regular','clear'])for(const mode of ['light','dark']){const v=modes[mode],grey=G.WASH[mode].grey;
  for(const page of PAGES)for(const colour of PAGES){const seen={lo:page,hi:page},a=G.wash(mode,style,seen),share=G.light(mode,style,seen,colour);assert.ok(share>=0&&share<=1,'a share');
   readable(mode,v,ink[mode],over(colour,G.LIGHT*share,over(grey,a,G.through(style,mode,page))),`${style} ${mode}, page ${page}, page light ${colour} at ${share}`);}}
 // A colour on the text's side of the limit keeps all of its light, and so does Beam while it wears the full wash.
 assert.equal(G.light('dark','regular',{lo:255,hi:255},40),1);assert.equal(G.light('light','regular',{lo:0,hi:0},240),1);assert.equal(G.light('dark','regular',null,255),1);assert.equal(G.light('dark','regular',{lo:0,hi:0},null),1);});
test('Beam: before it knows what is behind it, the full wash keeps it readable over any page',()=>{const {ink,modes}=beamColours();
 assert.equal(G.wash('dark','regular',null),null);assert.equal(G.wash('light','regular',{lo:NaN,hi:10}),null);
 for(const mode of ['light','dark'])for(const page of EVERY)readable(mode,modes[mode],ink[mode],over(G.WASH[mode].grey,G.WASH[mode].most,G.through('regular',mode,page)),`${mode}, page ${page}, full wash`);});
test('Beam is see-through like Spotlight: no wash where the page agrees with the glass, and never more than it takes',()=>{
 // Dark pages in dark mode (X, YouTube, GitHub and a #1e1e1e editor), light pages in light mode.
 for(const page of [0,14,15,26])assert.equal(G.wash('dark','regular',{lo:page,hi:page}),0,'dark mode over a dark page '+page);
 for(const page of [140,200,245,255])assert.equal(G.wash('light','regular',{lo:page,hi:page}),0,'light mode over a light page '+page);
 // It grows towards the opposite tone, without a jump, and stays below the old fixed wash until the very end.
 for(const [mode,from,to] of [['dark',0,255],['light',255,0]]){let last=0;const step=from<to?1:-1;
  for(let page=from;page!==to+step;page+=step){const a=G.wash(mode,'regular',{lo:page,hi:page});assert.ok(a>=last,`${mode}: more wash towards the other tone (${page})`);assert.ok(a-last<=.03,`${mode}: no jump at ${page} (${last} to ${a})`);last=a;}
  assert.ok(G.wash(mode,'regular',{lo:128,hi:128})<=G.WASH[mode].most-.15,mode+': a mid-grey page gets clearly less than the full wash');}
 // Dark glass stays glass, not the black box of before (#121212): lighter than that over a black page.
 assert.ok(G.through('regular','dark',0)>30,'not black over a black page');
 // What the Mac measured (2027-01-02): Apple's regular glass keeps the text readable nearly by itself. Beam adds no
 // wash at all in light mode and at most a tenth in dark mode, whatever the page, also one it has not looked at yet.
 for(const page of EVERY){assert.equal(G.wash('light','regular',{lo:page,hi:page}),0,'light mode, page '+page);assert.ok(G.wash('dark','regular',{lo:page,hi:page})<=.1,'dark mode, page '+page);}
 assert.equal(G.wash('light','regular',G.ANY),0);assert.ok(G.wash('dark','regular',G.ANY)<=.1);
 for(const mode of ['light','dark'])assert.ok(G.wash(mode,'clear',G.ANY)<=G.most('clear',mode)&&G.wash(mode,'clear',G.ANY)>=G.wash(mode,'clear',{lo:128,hi:128}),'clear glass, a page not seen yet: the most any page asks for');});
test('save-password panel on glass: text and grey text stay readable over any page',()=>{const css=read('password-save.css');
 const light=vars(css,':root'),dark=vars(css,'@media (prefers-color-scheme:dark){:root'),mix=Number(/html\.glass \.card\{background:color-mix\(in srgb,var\(--fill\) (\d+)%/.exec(css)[1])/100;
 const glassMuted={light:/html\.glass\{--muted:([^}]+)\}/.exec(css)[1],dark:/@media \(prefers-color-scheme:dark\)\{html\.glass\{--muted:([^}]+)\}\}/.exec(css)[1]};
 for(const [mode,v] of [['light',light],['dark',{...light,...dark}]]){const fill=colour(v['--fill']),text=colour(v['--text']).g,muted=colour(glassMuted[mode]);
  for(const page of PAGES){const bg=over(fill.g,fill.a*mix,glass[mode](page)),m=over(muted.g,muted.a,bg);
   assert.ok(ratio(text,bg)>=4.5,`${mode}, page ${page}: text ${ratio(text,bg).toFixed(2)}`);assert.ok(ratio(m,bg)>=4.5,`${mode}, page ${page}: grey text ${ratio(m,bg).toFixed(2)}`);}}});
