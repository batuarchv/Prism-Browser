'use strict';
// A Mac for sync tests, without its windows: the app's own stores, boards, Spectrum and phone link over a temporary folder.
// The simulator's stand-in Mac (ios/Tests/link-mac.cjs) is one too.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {createIntegrations}=require('../src/integrations.cjs'),{createDirectStores}=require('../src/direct-stores.cjs'),{createPageNotes}=require('../src/page-tools.cjs'),{createSpectrum}=require('../src/spectrum.cjs'),M=require('../src/moodboard.cjs'),R=require('../src/references.cjs');
const png=(w=8,h=6,extra='')=>{const b=Buffer.alloc(33);b.writeUInt32BE(0x89504e47,0);b.writeUInt32BE(0x0d0a1a0a,4);b.writeUInt32BE(13,8);b.write('IHDR',12);b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);return Buffer.concat([b,Buffer.from(extra)]);};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,32),wait=ms=>new Promise(r=>setTimeout(r,ms));
async function createMac({history=[],vault=[],cards=[],contacts=[],passkeys=[],profiles=[],yes=true,linkOptions={},name='MacBook',tabs=[]}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prism-direct-')),userData=path.join(dir,'ud');fs.mkdirSync(userData);
 const m={dir,userData,lib:{bookmarks:[],folders:[],history,readingList:[]},vault,cards,contacts,passkeys,profiles,jars:{},reopened:[],erased:[],spaces:[{id:'personal',name:'Personal'},{id:'work',name:'Work'},{id:'secret',name:'Secret',locked:true},{id:'private',name:'Private'}],historyOff:false,asked:[],askedFor:[],yes,sent:[],files:new Map()};
 m.notes=createPageNotes({file:path.join(dir,'notes.json'),delay:0});m.references=R.createReferences({dir:path.join(dir,'References')});
 class FakeWindow{constructor(){this.webContents={on(){},isDestroyed:()=>false};}isDestroyed(){return false;}once(){}on(){}show(){}focus(){}loadFile(){return Promise.resolve();}close(){}}
 m.board=M.createMoodboard({dir:path.join(dir,'Moodboards'),BrowserWindow:FakeWindow,references:m.references,surfaces:{send:(wc,v)=>m.sent.push(v),register(){},preload:'',page:n=>n},spaces:()=>m.spaces,currentSpace:()=>'personal'});
 m.day=createSpectrum({spaceName:id=>m.spaces.find(s=>s.id===id)?.name||id});
 // Stands in for secure-file.cjs; keeps the text so a test can look for what must not be in the clear.
 const secure=(file,fallback=()=>[])=>{if(!m.files.has(file)){let data;m.files.set(file,{loaded:()=>data!==undefined,load:async()=>{data??=fallback();},read(){if(data===undefined)throw Error('locked');return structuredClone(data);},write:async v=>{data=structuredClone(v);}});}return m.files.get(file);};
 const stores=createDirectStores({library:()=>m.lib,saveLibrary(){},readVault(){if(!m.vault)throw Error('locked');return structuredClone(m.vault);},writeVault:async rows=>{m.vault=rows;},notes:()=>m.notes,boards:()=>m.board.synced,spectrum:()=>m.day,spaces:()=>m.spaces,historyOff:()=>m.historyOff,
  readCards:()=>structuredClone(m.cards),writeCards:async r=>{m.cards=r;},readContacts:()=>structuredClone(m.contacts),writeContacts:async r=>{m.contacts=r;},readPasskeys:()=>structuredClone(m.passkeys),writePasskeys:async r=>{m.passkeys=r;},
  places:{profiles:()=>m.profiles,write(next){m.spaces=next.spaces;m.profiles=next.profiles;m.erased.push(...next.erased);}},
  cookies:{read:async id=>structuredClone(m.jars[id]||[]),write:async(id,list)=>{const jar=m.jars[id]??=[];for(const {url,expirationDate,domain,...c} of list){const host=domain||new URL(url).hostname,i=jar.findIndex(o=>o.name===c.name&&o.domain===host&&o.path===c.path);jar.splice(i<0?jar.length:i,i<0?0:1,{...c,domain:host,hostOnly:!domain,session:!expirationDate,...(expirationDate?{expirationDate}:{})});}}}});
 const make=()=>createIntegrations({app:{},userData,settings:()=>({}),readLibrary:()=>structuredClone({bookmarks:m.lib.bookmarks,folders:m.lib.folders}),writeLibrary:next=>Object.assign(m.lib,next),tabs:()=>tabs,platform:'darwin',signing:{current:()=>({signed:false}),check:async()=>{}},syncRoot:path.join(dir,'drive','Prism','Sync'),name:async()=>name,
  linkOptions:{hostName:async()=>'MacBook',listAddresses:()=>['192.168.1.5'],...linkOptions},stores,secure,pictures:m.board.synced,approve:async(phone,kinds)=>{m.asked.push(phone.name);m.askedFor.push(kinds);return m.yes;}});
 m.restart=async()=>{m.sync.stop();await wait(20);m.sync=make();await m.sync.start();await wait(20);};m.sync=make();await m.sync.start();return m;}
module.exports={createMac,png,sha};
