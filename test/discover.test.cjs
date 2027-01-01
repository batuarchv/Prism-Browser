const test=require('node:test'),assert=require('node:assert/strict');
const discover=require('../src/discover.cjs'),tips=require('../src/tips.js'),keys=require('../src/shortcut-keys.js'),{normalizeSettings,setting}=require('../src/settings.cjs');
require('../src/discover-locales.js');const {translate}=require('../src/locales.js');

test('Discover Prism shows eight rows with the person’s own keys',()=>{
 const html=discover.render({keys:keys.current({beam:'CmdOrCtrl+Shift+B',board:''}),display:a=>keys.display(a,true)});
 assert.equal((html.match(/<li id=/g)||[]).length,8);
 assert.match(html,/<kbd>⇧⌘B<\/kbd>/,'a changed shortcut shows the new key');
 assert.doesNotMatch(html,/<kbd>⌥⌘B<\/kbd>/,'a cleared shortcut shows no key');
 assert.match(html,/<kbd>⇧⌘M<\/kbd>/,'defaults show as macOS writes them');
 assert.doesNotMatch(html,/<script/i,'the page has no script');
 for(const [,cmd] of html.matchAll(/prism-notes:\/\/do\/([a-z-]+)/g))assert.ok(discover.COMMANDS.includes(cmd),cmd);});

test('Discover Prism speaks the person’s language',()=>{
 const html=discover.render({t:k=>translate('tr',k)});assert.match(html,/Yalnızca Prism'de|Yalnızca Prism&#39;de|Yalnızca Prism/);assert.match(html,/>Prism Kalkanı</);});

test('every Discover Try and tip Try only opens something',()=>{
 for(const [id,,,,cmd] of discover.HIGHLIGHTS)if(cmd)assert.ok(discover.COMMANDS.includes(cmd),id);
 const allowed=['beam','lens-window','board','save-media','reader','tidy','tempo','pick-color','focus','privacy-report'];
 // Two tips ask for something instead, and say so on their own button.
 assert.deepEqual(tips.TIPS.filter(t=>t[6]).map(t=>t[5]),['move-app','make-default']);
 for(const tip of tips.TIPS)if(tip[5]&&!tip[6])assert.ok(allowed.includes(tip[5]),tip[0]);});

const base={on:true,privateMode:false,busy:false,start:1,lastAt:0,seen:[],now:10*60*1000,url:'https://example.com/',readerable:false,reader:false,saveMedia:true,tabCount:3,pages:1};
test('a tip shows when it helps, once',()=>{
 assert.equal(tips.pick({...base,url:'https://www.youtube.com/watch?v=abc'})?.id,'media');
 assert.equal(tips.pick({...base,url:'https://soundcloud.com/artist/track'})?.id,'media');
 assert.equal(tips.pick({...base,url:'https://soundcloud.com/discover/sets'}),null);
 assert.equal(tips.pick({...base,url:'https://www.youtube.com/watch?v=abc',seen:['media']}),null,'never twice');
 assert.equal(tips.pick({...base,url:'https://www.youtube.com/watch?v=abc',saveMedia:false}),null,'not when saving is off');
 assert.equal(tips.pick({...base,readerable:true})?.id,'reader');
 assert.equal(tips.pick({...base,readerable:true,reader:true}),null);
 assert.equal(tips.pick({...base,url:'https://www.pinterest.com/pin/1'})?.id,'makers');
 assert.equal(tips.pick({...base,url:'https://tr.pinterest.com/'})?.id,'makers');
 assert.equal(tips.pick({...base,tabCount:14})?.id,'tidy');
 assert.equal(tips.pick({...base,pages:12})?.id,'lens');
 assert.equal(tips.pick({...base,now:2*24*3600e3})?.id,'beam');});

test('tips stay quiet when they should',()=>{
 const yt={...base,url:'https://www.youtube.com/watch?v=abc'};
 assert.equal(tips.pick({...yt,on:false}),null,'turned off');
 assert.equal(tips.pick({...yt,privateMode:true}),null,'Private');
 assert.equal(tips.pick({...yt,busy:true}),null,'setup, tour or Settings open');
 assert.equal(tips.pick({...yt,start:0}),null,'before setup is done');
 assert.equal(tips.pick({...yt,now:base.start+60e3}),null,'first two minutes');
 assert.equal(tips.pick({...yt,lastAt:base.now-5*60e3}),null,'20 minutes after the last tip');
 assert.equal(tips.pick({...yt,lastAt:base.now-25*60e3})?.id,'media');});

test('tip settings validate',()=>{
 const s=normalizeSettings({});assert.equal(s.tips,true);assert.deepEqual(s.tipsSeen,[]);
 assert.deepEqual(setting('tipsSeen',['media','media','Bad Id',3,'reader']),['media','reader']);
 assert.equal(setting('tips','yes'),undefined);assert.equal(setting('tipsAt',-5),0);});
