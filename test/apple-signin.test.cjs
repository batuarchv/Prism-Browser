// Apple Account sign-in: Apple's pages get no passkey shim and no automatic saved-account picker (repeated failed
// passkey / iPhone attempts locked the account). Runs page-preload.cjs in a stub page and records what it does.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','src','page-preload.cjs'),'utf8');
function run(href){
 const scripts=[],sent=[],listeners={};const on=(type,fn)=>{(listeners[type]||=[]).push(fn);};
 const electron={ipcRenderer:{send:(c)=>sent.push(c),invoke:async()=>null,on(){}},webFrame:{executeJavaScript:code=>{scripts.push(code);return Promise.resolve();}}};
 const field={disabled:false,readOnly:false,autocomplete:'current-password',getClientRects:()=>[1]};
 const document={visibilityState:'visible',documentElement:{},title:'Sign In',addEventListener:on,querySelectorAll:s=>/password/.test(s)?[field]:[],querySelector:()=>null};
 const timers=[];
 const sandbox={require:m=>{if(m==='electron')return electron;throw Error('unexpected '+m);},process:{isMainFrame:true,platform:'darwin'},location:new URL(href),document,navigator:{},
  addEventListener:on,dispatchEvent(){},CustomEvent:class{},MutationObserver:class{observe(){}disconnect(){}},getComputedStyle:()=>({visibility:'visible'}),
  setTimeout:(fn)=>{timers.push(fn);return timers.length;},clearTimeout(){},setInterval:()=>0,clearInterval(){},console,URL,HTMLInputElement:class{},HTMLFormElement:class{},HTMLAnchorElement:class{},Element:class{},Node:class{}};
 sandbox.window=sandbox;sandbox.globalThis=sandbox;
 vm.runInNewContext(source,sandbox,{filename:'page-preload.cjs'});
 for(const fn of listeners.DOMContentLoaded||[])fn();for(const fn of listeners.load||[])fn();for(const fn of timers.splice(0))try{fn();}catch{}
 return {scripts:scripts.length,listeners:Object.values(listeners).reduce((n,l)=>n+l.length,0),passkeyShim:scripts.some(c=>c.includes('isUserVerifyingPlatformAuthenticatorAvailable')),noWebAuthn:scripts.some(c=>c.includes('delete window.PublicKeyCredential')),picker:sent.includes('prism-autofill-login')};}

test('Apple sign-in pages get no passkey shim and no automatic account picker',()=>{
 for(const href of ['https://idmsa.apple.com/appleauth/auth/signin','https://appleid.apple.com/sign-in','https://account.apple.com/','https://music.apple.com/tr/login','https://www.icloud.com/']){
  const r=run(href);assert.equal(r.passkeyShim,false,href);assert.equal(r.noWebAuthn,true,href);assert.equal(r.picker,false,href);}});

test('other sites keep passkeys and the account picker',()=>{
 const r=run('https://www.example.com/login');assert.equal(r.passkeyShim,true);assert.equal(r.noWebAuthn,false);assert.equal(r.picker,true);
 assert.equal(run('https://notapple.com/login').passkeyShim,true,'only apple.com and its subdomains');});

test('Prism Shield never filters Apple\'s pages',()=>{
 const src=fs.readFileSync(path.join(__dirname,'..','src','blocker.cjs'),'utf8');const APPLE=eval(src.match(/const APPLE=(\/.*\/i);/)[1]);
 for(const h of ['apple.com','idmsa.apple.com','music.apple.com','www.icloud.com'])assert.ok(APPLE.test(h),h);
 for(const h of ['notapple.com','apple.com.evil.test','example.com'])assert.ok(!APPLE.test(h),h);
 assert.match(src,/active\(url,privateMode=false\)\{return this\.enabled&&!APPLE\.test\(site\(url\)\)/);});

test('Apple\'s sign-in frames get nothing from Prism but the removed PublicKeyCredential',()=>{
 for(const href of ['https://idmsa.apple.com/appleauth/auth/authorize/signin','https://appleid.apple.com/sign-in','https://authorize.music.apple.com/woa']){
  const r=run(href);assert.equal(r.scripts,1,href);assert.equal(r.listeners,0,href);}
 const page=run('https://music.apple.com/tr/browse');assert.ok(page.scripts>1);assert.ok(page.listeners>0);});
