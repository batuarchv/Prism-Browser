'use strict';
// prism:// commands (0.1 Beta) for Shortcuts ("Open URLs"), Raycast, Alfred and scripts. They only open things, never
// read or change data, because any app or web page can open a prism:// link:
//   prism://open?url=https://example.com   new tab with that page (http and https only)
//   prism://search?q=words                  new tab searching for the words
//   prism://space?name=Work                 switch to the space with that name (or id)
//   prism://tab?id=12                       bring an open tab to the front (ids from AppleScript "list tabs")
//   prism://beam                            open Beam
// prism://new-tab, prism://downloads and prism://chatgpt stay in assistant-links.cjs.
const MAX=4096;
function parse(raw){
 let u;try{if(typeof raw!=='string'||raw.length>MAX)return null;u=new URL(raw);}catch{return null;}
 if(u.protocol!=='prism:'||u.username||u.password||u.port||u.hash||!['','/'].includes(u.pathname))return null;
 const q=k=>u.searchParams.get(k);
 if(u.hostname==='open'){try{const target=new URL(q('url')||'');return /^https?:$/.test(target.protocol)&&!target.username&&!target.password?{action:'open',url:target.href}:null;}catch{return null;}}
 if(u.hostname==='search'){const text=String(q('q')||'').trim().slice(0,500);return text?{action:'search',text}:null;}
 if(u.hostname==='space'){const name=String(q('name')||q('id')||'').trim().slice(0,100);return name?{action:'space',name}:null;}
 if(u.hostname==='tab'){const id=Number(q('id'));return Number.isSafeInteger(id)&&id>0?{action:'tab',id}:null;}
 if(u.hostname==='beam'&&!u.search)return {action:'beam'};
 return null;}
// A space by id, or by name ignoring case and accents.
function findSpace(spaces,name){const fold=s=>String(s||'').replace(/ı/g,'i').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('en');const want=fold(name);
 return (spaces||[]).find(s=>s.id===name)||(spaces||[]).find(s=>fold(s.name)===want)||null;}
module.exports={parse,findSpace};
