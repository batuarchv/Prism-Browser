// 0.59: bookmark icons. Classic icons match their sites (most specific host wins), every icon is a valid SVG, the
// library keeps only known icon values, and the settings switch defaults to off.
const test=require('node:test'),assert=require('node:assert/strict');
const icons=require('../src/bookmark-icons.js'),{bookmark,bookmarkIcon}=require('../src/library.cjs'),{normalizeSettings}=require('../src/settings.cjs');
const {translate}=require('../src/locales.js');
test('x.com and twitter.com get the classic bird first',()=>{
 for(const url of ['https://x.com/home','https://twitter.com/','https://mobile.twitter.com/x','https://www.x.com/'])assert.equal(icons.forSite(url)[0]?.id,'bird',url);
 assert.deepEqual(icons.forSite('https://x.com').map(c=>c.id),['bird']);
 assert.deepEqual(icons.forSite('https://instagram.com/').map(c=>c.id),['instagram-2016','retro-camera']);
 assert.equal(icons.forSite('https://notx.com/').length,0);assert.equal(icons.forSite('https://box.com/').length,0);});
test('the most specific site wins and wildcards match country domains',()=>{
 assert.deepEqual(icons.forSite('https://mail.google.com/mail/u/0/').map(c=>c.id),['gmail-2013']);
 assert.deepEqual(icons.forSite('https://www.google.com/search?q=a').map(c=>c.id),['google-2010']);
 for(const h of ['amazon.com','www.amazon.de','amazon.com.tr','amazon.co.uk'])assert.equal(icons.forSite('https://'+h+'/')[0]?.id,'amazon',h);
 assert.equal(icons.forSite('https://amazonaws.com/').length,0);
 assert.equal(icons.forSite('https://en.wikipedia.org/wiki/Prism')[0]?.id,'wikipedia-w');
 assert.equal(icons.forSite('https://m.youtube.com/watch?v=1')[0]?.id,'youtube-2013');
 assert.deepEqual(icons.forSite('not a url'),[]);});
test('every classic icon is a bundled PNG original or a well-formed SVG drawing',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const ids=new Set();for(const c of icons.CLASSIC){assert.ok(!ids.has(c.id),c.id);ids.add(c.id);const url=icons.svgURL(c.id);
  if(c.file){assert.equal(url,'classic-icons/'+c.id+'.png');const buf=fs.readFileSync(path.join(__dirname,'../src',url));assert.equal(buf.readUInt32BE(0),0x89504e47,c.id);assert.ok(buf.length<60000,c.id);continue;}
  assert.match(url,/^data:image\/svg\+xml;charset=utf-8,/);const svg=decodeURIComponent(url.split(',')[1]);
  assert.equal((svg.match(/<(g|clipPath|defs|svg|text)\b/g)||[]).length,(svg.match(/<\/(g|clipPath|defs|svg|text)>/g)||[]).length,c.id);assert.ok(!/script|href/i.test(svg),c.id);
  for(const lang of ['tr','es','pt','fr','uk'])assert.ok(translate(lang,c.name),c.id);}
 assert.equal(icons.svgURL('nope'),null);});
test('resolve: own choice beats classic, site opts out, classic only when on',()=>{
 assert.equal(icons.resolve('','https://x.com/',false),null);
 assert.equal(icons.resolve('','https://x.com/',true).src,icons.svgURL('bird'));
 assert.equal(icons.resolve('site','https://x.com/',true),null);
 assert.equal(icons.resolve('alt:rainbow-apple','https://x.com/',false).src,icons.svgURL('rainbow-apple'));
 assert.equal(icons.resolve('alt:youtube-2013','https://example.com/',false).src,icons.svgURL('youtube-2013'));
 assert.deepEqual(icons.resolve('sym:rocket','https://example.com/',false),{kind:'symbol',name:'rocket'});
 assert.equal(icons.resolve('','https://example.com/',true),null);});
test('the library keeps only valid icons',()=>{
 const png='data:image/png;base64,iVBORw0KGgo=';
 assert.equal(bookmark({url:'https://x.com',icon:'alt:bird'}).icon,'alt:bird');
 assert.equal(bookmark({url:'https://x.com',icon:'sym:star'}).icon,'sym:star');
 assert.equal(bookmark({url:'https://x.com',icon:png}).icon,png);
 assert.equal(bookmark({url:'https://x.com',icon:'site'}).icon,'site');
 for(const bad of ['alt:unknown','javascript:alert(1)','data:image/svg+xml,<svg>','data:image/png;base64,'+'A'.repeat(130000),42,null])assert.equal(bookmark({url:'https://x.com',icon:bad}).icon,undefined,String(bad).slice(0,30));
 assert.equal('icon' in bookmark({url:'https://x.com'}),false);assert.equal(bookmarkIcon(''),false);});
test('Classic icons is off by default and saved as a boolean',()=>{
 assert.equal(normalizeSettings({}).classicIcons,false);assert.equal(normalizeSettings({classicIcons:true}).classicIcons,true);assert.equal(normalizeSettings({classicIcons:'yes'}).classicIcons,false);});
