// 0.63: undecided permissions read as "ask", background tabs keep their notifications, browser icons in Imports.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createPermissions}=require('../src/site-permissions.cjs');
const site='https://discord.com';
const wc=(url=site+'/app')=>({isDestroyed:()=>false,getURL:()=>url});
test('a background tab is checked against its own decisions, not refused',()=>{
 const front=wc(),back=wc();const tabs=[{id:1,view:{webContents:front},space:'personal'},{id:2,view:{webContents:back},space:'personal'}];
 const p=createPermissions({load:[{origin:site,permission:'notifications',decision:'allow'}],save(){},tabFor:w=>tabs.find(t=>t.id===1&&t.view.webContents===w),tabOf:w=>tabs.find(t=>t.view.webContents===w),prompt:async()=>'ask'});
 assert.equal(p.check(back,'notifications',site,{isMainFrame:true}),true);
 assert.equal(p.check(front,'notifications',site,{isMainFrame:true}),true);
});
test('state() tells a page which permissions are blocked and which are undecided',()=>{
 const p=createPermissions({load:[{origin:site,permission:'geolocation',decision:'block'},{origin:site,permission:'notifications',decision:'allow'}],save(){},tabFor:()=>null,prompt:async()=>'ask'});
 assert.deepEqual(p.state(site),{notifications:'allow',geolocation:'block',clipboard:'ask',midi:'ask',camera:'ask',microphone:'ask'});
 assert.deepEqual(p.state('https://example.com'),{notifications:'ask',geolocation:'ask',clipboard:'ask',midi:'ask',camera:'ask',microphone:'ask'});
});
test('page preload installs the permission shim and always uses Prism’s share sheet',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../src/page-preload.cjs'),'utf8');
 assert.match(src,/prism-permission-state/);assert.doesNotMatch(src,/if\(navigator\.share\)return/);
});
test('Imports shows app icons (or a globe) for every supported browser',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../src/import-ui.js'),'utf8');
 assert.match(src,/appIcon\(source,'import-app'\)/);assert.match(src,/import-chip/);
 const main=fs.readFileSync(path.join(__dirname,'../src/main.cjs'),'utf8');assert.match(main,/BROWSER_BUNDLES=\{chrome:'com\.google\.Chrome'/);
});
test('the expanding address bar is a valid choice and Settings explanations move behind (i)',()=>{
 const {setting}=require('../src/settings.cjs');assert.equal(setting('addressBar','expanding'),'expanding');assert.equal(setting('addressBar','nowhere'),undefined);
 const html=fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8');
 assert.match(html,/<textarea id="address-expanded"/);assert.match(html,/settings-info\.js/);assert.match(html,/address-expand\.js/);assert.match(html,/value="expanding"/);
 const info=fs.readFileSync(path.join(__dirname,'../src/settings-info.js'),'utf8');assert.match(info,/small:not\(\[id\]\)/);
});
test('a browser that is not installed gets its icon from its own page',()=>{
 const main=fs.readFileSync(path.join(__dirname,'../src/main.cjs'),'utf8');assert.match(main,/if\(!file\)return webBrowserIcon\(id\)/);assert.match(main,/BROWSER_PAGES=\{chrome:'https:\/\/www\.google\.com\/chrome\/'/);
 assert.match(fs.readFileSync(path.join(__dirname,'../src/services.cjs'),'utf8'),/async function pageIcon\(pageUrl\)/);
});
