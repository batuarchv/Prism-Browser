// HTTPS first, cookies from other sites (web-privacy.cjs) and Clear browsing data (clear-data.cjs).
const {test}=require('node:test');const assert=require('node:assert/strict');
const {createWebPrivacy,siteOf,sameSite,NO_COOKIES}=require('../src/web-privacy.cjs');const C=require('../src/clear-data.cjs');
const {normalizeSettings,setting}=require('../src/settings.cjs');

const make=(over={})=>{const s={httpsFirst:true,blockThirdPartyCookies:true,cookieSites:[],...over};return {s,p:createWebPrivacy({settings:()=>s})};};
const main=(url,id=1,method='GET')=>({resourceType:'mainFrame',url,webContentsId:id,method});

test('on by default, and the site list keeps bare domains',()=>{
 const d=normalizeSettings({});assert.equal(d.httpsFirst,true);assert.equal(d.blockThirdPartyCookies,true);assert.deepEqual(d.cookieSites,[]);
 assert.deepEqual(setting('cookieSites',['https://www.Example.com/x','bad value','example.com']),['example.com']);
});

test('an http:// page is asked for over https:// first; local and odd addresses are left alone',()=>{
 const {p,s}=make();
 assert.deepEqual(p.upgrade(main('http://example.com/a?b=1')),{redirectURL:'https://example.com/a?b=1'});
 for(const url of ['http://localhost:3000/','http://192.168.1.1/','http://router/','http://printer.local/','http://example.com:8080/','https://example.com/','http://dev.test/'])assert.equal(p.upgrade(main(url,2)),null,url);
 assert.equal(p.upgrade({...main('http://example.org/',3),resourceType:'subFrame'}),null);
 assert.equal(p.upgrade(main('http://example.org/',3,'POST')),null);
 s.httpsFirst=false;assert.equal(p.upgrade(main('http://example.net/',4)),null);
});

test('when HTTPS fails the plain page opens, and the site is left alone afterwards',()=>{
 const {p}=make();
 p.upgrade(main('http://old-site.com/page',7));
 assert.equal(p.failed(7,'https://old-site.com/page',-3),null,'an aborted load is not a failure');
 assert.equal(p.failed(7,'https://old-site.com/page',-200),'http://old-site.com/page');
 assert.equal(p.upgrade(main('http://old-site.com/other',7)),null,'remembered');
 assert.equal(p.failed(9,'https://never-site.com/',-105),null,'no upgrade on that tab');
});

test('a secure page that sends the visit back to http:// gets plain HTTP',()=>{
 const {p}=make();
 assert.ok(p.upgrade(main('http://loop-site.com/',5)).redirectURL);
 assert.equal(p.upgrade(main('http://loop-site.com/',5)),null);
 assert.equal(p.upgrade(main('http://loop-site.com/x',6)),null,'remembered for every tab');
});

test('after a successful upgrade, a later http:// link on the same site is upgraded again',()=>{
 const {p}=make();
 p.upgrade(main('http://fine-site.com/',8));p.loaded(8,'https://fine-site.com/');
 assert.ok(p.upgrade(main('http://fine-site.com/next',8))?.redirectURL);
});

test('one company’s sites count as one, sign-in and captcha frames keep cookies',()=>{
 const {p}=make();
 assert.equal(siteOf('a.b.example.co.uk'),'example.co.uk');
 assert.ok(sameSite('www.youtube.com','accounts.google.com'));assert.ok(sameSite('mail.google.com.tr','www.youtube.com'));
 assert.ok(sameSite('music.apple.com','idmsa.apple.com'));assert.ok(sameSite('www.icloud.com','appleid.apple.com'));
 assert.ok(sameSite('discord.com','cdn.discordapp.com'));assert.ok(!sameSite('example.com','tracker.example'));
 assert.equal(p.blocks('https://ads.tracker.example/px','https://news.example.com/'),true);
 assert.equal(p.blocks('https://static.news.example.com/a.js','https://www.news.example.com/'),false);
 assert.equal(p.blocks('https://accounts.google.com/gsi/iframe','https://medium.com/'),false,'Sign in with Google');
 assert.equal(p.blocks('https://newassets.hcaptcha.com/captcha/v1/x','https://discord.com/login'),false,'Discord’s captcha');
 assert.equal(p.blocks('https://challenges.cloudflare.com/turnstile','https://example.com/'),false);
 assert.equal(p.blocks('https://www.google.com/recaptcha/api2/anchor','https://shop.example/'),false);
 assert.equal(p.blocks('https://www.google.com/search','https://shop.example/'),true);
 assert.equal(p.blocks('https://js.stripe.com/v3/','https://shop.example/'),false);
 assert.equal(p.blocks('https://ads.tracker.example/','prism://start/'),false,'Prism’s own pages');
});

test('headers: Cookie goes, Set-Cookie is dropped, first-party requests and allowed sites are untouched',()=>{
 const {p,s}=make();const wc={isDestroyed:()=>false,getURL:()=>'https://news.example.com/story'};
 const third={resourceType:'xhr',url:'https://ads.tracker.example/px',webContents:wc,requestHeaders:{Accept:'*/*',Cookie:'id=1'},responseHeaders:{'set-cookie':['id=2'],'content-type':['text/plain']}};
 assert.deepEqual(p.requestHeaders(third),{Accept:'*/*'});assert.deepEqual(p.responseHeaders(third),{'content-type':['text/plain']});
 assert.equal(p.requestHeaders({...third,url:'https://news.example.com/api'}),null);
 assert.equal(p.requestHeaders({...third,resourceType:'mainFrame'}),null);
 assert.equal(p.requestHeaders({...third,webContents:null}),null,'service workers and the like');
 s.cookieSites=['example.com'];assert.equal(p.requestHeaders(third),null,'allowed from the site menu');
 s.cookieSites=[];s.blockThirdPartyCookies=false;assert.equal(p.responseHeaders(third),null);
 assert.match(NO_COOKIES,/Document\.prototype,'cookie'/);
});

test('clear browsing data: ranges, history split and sign-out hosts',()=>{
 assert.deepEqual(C.valid({}),{range:'hour',history:true,cookies:true,cache:true});assert.equal(C.valid({range:'nope'}).range,'hour');
 const now=Date.UTC(2026,11,31,12);assert.equal(C.startOf('all',now),0);assert.equal(C.startOf('hour',now),now-3600e3);
 const rows=[{url:'https://a.example/x',visitedAt:now-60e3},{url:'https://b.example/',visitedAt:now-2*86400e3}];
 const {keep,gone}=C.splitHistory(rows,C.startOf('day',now));assert.deepEqual(gone.map(r=>r.url),['https://a.example/x']);assert.deepEqual(keep.map(r=>r.url),['https://b.example/']);
 assert.deepEqual([...C.hostsOf(['https://www.a.example/x','prism://start','not a url','http://b.example'])],['www.a.example','b.example']);
});

test('clear browsing data removes only the range’s sites’ cookies and storage',async()=>{
 const removed=[],cleared=[];
 const ses={cookies:{get:async()=>[{domain:'.a.example',name:'sid',path:'/',secure:true},{domain:'keep.example',name:'k',path:'/',secure:false},{domain:'login.a.example',name:'t',path:'/p',secure:true}],remove:async(url,name)=>removed.push(url+' '+name)},
  clearStorageData:async o=>cleared.push(o?.origin||'all'),clearCache:async()=>cleared.push('cache'),clearCodeCaches:async()=>{},clearAuthCache:async()=>{}};
 await C.clearSite(ses,{all:false,hosts:new Set(['www.a.example'])});
 assert.deepEqual(removed,['https://a.example/ sid','https://login.a.example/p t']);assert.deepEqual(cleared,['https://www.a.example','http://www.a.example']);
 cleared.length=0;await C.clearSite(ses,{all:true,hosts:new Set()});await C.clearCache(ses);assert.deepEqual(cleared,['all','cache']);
});

test('new strings are translated into every language',()=>{
 require('../src/basics-locales.js');const {catalog}=require('../src/locales.js');const {add}=require('../src/basics-locales.js');
 for(const key of Object.keys(add))for(const code of ['tr','es','pt','fr','uk'])assert.ok(catalog[key]?.[code],key+' '+code);
 for(const [,label] of C.ITEMS)assert.ok(catalog[label]?.tr,label);for(const label of Object.values(C.LABELS))assert.ok(catalog[label]?.tr,label);
});
