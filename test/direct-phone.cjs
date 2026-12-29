'use strict';
// A stand-in iPhone for direct-sync tests: the app's own JavaScript (ios/Prism/Continuity/direct.js) in a bare context,
// and in plain objects what MacDirect.swift does around it. say(message) → the Mac's reply.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),read=(...p)=>fs.readFileSync(path.join(root,...p),'utf8'),{KINDS}=require('../src/direct-sync.cjs');
function context(){const c=vm.createContext({__source:n=>{try{return read('src',n);}catch{return null;}}});vm.runInContext(read('ios/Prism/Support/runtime.js'),c);vm.runInContext(read('ios/Prism/Continuity/direct.js'),c);return c.PrismDirect;}
function createPhone(say,{device=crypto.randomUUID(),kinds=['history','reading','notes','boards','items','spectrum']}={}){
 const js=context(),run=(name,input)=>JSON.parse(js[name](JSON.stringify(input??null)));run('start',null);
 const p={device,kinds,token:null,secrets:{},gone:{},files:new Map(),data:Object.fromEntries(Object.keys(KINDS).map(k=>[k,[]])),last:null,rounds:0};
 const input=()=>({kinds:Object.fromEntries(p.kinds.map(k=>[k,{values:p.data[k],gone:p.gone[k]||[]}]))});
 p.remove=(kind,test)=>{const out=p.data[kind].filter(test);p.data[kind]=p.data[kind].filter(v=>!out.includes(v));p.gone[kind]=[...(p.gone[kind]||[]),...out];};
 p.sync=async({quiet=false}={})=>{for(let i=0;i<6;i++){p.rounds++;
   // Files first: a tile is only sent once the Mac has its picture.
   const pics=[...new Set(p.data.items.filter(t=>t.pic&&p.files.has(t.pic)).map(t=>t.pic))],hold=[];
   if(p.kinds.includes('items')&&pics.length){const {has}=await say({op:'picture',has:pics});for(const pic of pics)if(!has.includes(pic)){const r=await say({op:'picture',data:p.files.get(pic).toString('base64')});if(r.pic!==pic)hold.push(pic);}}
   const {more,next}=run('ask',{input:input(),quiet,hold});p.gone={};if(p.token)more.passwords=p.token;if(Object.keys(p.secrets).length)more.secrets=p.secrets;
   const reply=await say({op:'sync',have:'',more});p.last=reply.more;if(!reply.more)return;
   const taken=run('take',{input:input(),more:reply.more});
   for(const [kind,{put,gone,cleared}] of Object.entries(taken.changes)){const K=KINDS[kind],out=new Set([...gone,...put.map(v=>K.key(v))]);
    if(K.once){for(const v of put){const old=p.data[kind].find(o=>K.key(o)===K.key(v));if(old)old.cookies=[...old.cookies.filter(c=>!v.cookies.some(n=>n.name===c.name&&n.domain===c.domain&&n.path===c.path)),...v.cookies];else p.data[kind].push(v);}continue;}
    p.data[kind]=[...p.data[kind].filter(v=>!out.has(K.key(v))&&!(cleared&&v.at<=cleared)),...put.filter(v=>kind!=='spectrum'||v.device!==p.device)];}
   run('settle',{changes:taken.changes,input:input()});
   for(const t of p.data.items)if(t.pic&&!p.files.has(t.pic)){const r=await say({op:'picture',pic:t.pic});if(r.data)p.files.set(t.pic,Buffer.from(r.data,'base64'));}
   if(!next&&!taken.next)return;quiet=false;}};
 p.restart=()=>{const saved=JSON.parse(js.save());run('start',saved);};p.book=()=>JSON.parse(js.save());
 return p;}
module.exports={createPhone};
