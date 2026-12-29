'use strict';
// Where direct-sync.cjs reads and writes on this Mac: the vault, cards and contacts, passkeys, spaces and profiles, the
// sites' cookies, library.json, page notes, boards and Spectrum. A read that answers null leaves that kind out for now
// (the vault still locked, history switched off).
const {credential,mergeCredentials}=require('./password-data.cjs'),{normalizeReadingList}=require('./reading-list.cjs'),{LIMIT}=require('./browsing.cjs'),{address,HISTORY,KINDS,site}=require('./direct-sync.cjs');
const {card,address:contact}=require('./wallet.cjs'),{normalizeSpaces}=require('./spaces.cjs'),{normalizeProfiles,cleanSpaces,MAX_PROFILES}=require('./profiles.cjs');
// Electron's cookies and the ones that travel (direct-sync.cjs).
const SAME={no_restriction:'none',lax:'lax',strict:'strict'};
const outward=c=>({name:c.name,value:c.value,domain:c.hostOnly?String(c.domain).replace(/^\./,''):'.'+String(c.domain).replace(/^\./,''),path:c.path||'/',expires:c.session||!c.expirationDate?0:c.expirationDate*1000,secure:!!c.secure,http:!!c.httpOnly,same:SAME[c.sameSite]});
const inward=c=>({url:(c.secure?'https://':'http://')+c.domain.replace(/^\./,'')+c.path,name:c.name,value:c.value,path:c.path,secure:!!c.secure,httpOnly:!!c.http,sameSite:{none:'no_restriction',lax:'lax',strict:'strict'}[c.same]||'unspecified',...(c.domain[0]==='.'?{domain:c.domain}:{}),...(c.expires?{expirationDate:c.expires/1000}:{})});
function createDirectStores({library,saveLibrary,readVault,writeVault,notes,boards,spectrum,spaces,historyOff=()=>false,emit=()=>{},
 readCards=()=>null,writeCards,readContacts=()=>null,writeContacts,readPasskeys=()=>null,writePasskeys,places=null,cookies=null}){
 // Pages opened only in locked spaces, and their minutes, stay behind this Mac's Touch ID.
 const locked=id=>!!spaces().find(s=>s.id===id)?.locked,hidden=row=>Array.isArray(row.spaces)&&row.spaces.length>0&&row.spaces.every(locked);
 const open=read=>()=>{try{return read();}catch{return null;}};
 // A profile only locked spaces use stays behind Touch ID with them.
 const profiles=()=>{const list=spaces(),behind=id=>{const users=list.filter(s=>s.profile===id);return users.length>0&&users.every(s=>s.locked);};return (places?.profiles()||[]).filter(p=>!behind(p.id));};
 let jar=null; // {at, rows}: reading every cookie each time a phone looks would be a lot of work for nothing
 return {
  passwords:{all:true,read(){try{return readVault();}catch{return null;}},
   async write({put,gone}){const out=new Set(gone);await writeVault(mergeCredentials(readVault().filter(e=>!out.has(KINDS.passwords.key(e))),put.map(credential).filter(Boolean)));emit();}},
  history:{read:()=>historyOff()?null:library().history.filter(h=>!hidden(h)).slice(0,HISTORY).map(h=>({url:h.url,title:h.title,at:h.visitedAt,visits:Number(h.visits)||1})),
   write({put,gone,cleared}){const lib=library(),out=new Set(gone),news=new Map(put.map(v=>[v.url,v]));
    const rows=lib.history.filter(h=>{const k=address(h.url);return !out.has(k)&&!(cleared&&h.visitedAt<=cleared);}).map(h=>{const v=news.get(address(h.url));if(!v)return h;news.delete(v.url);
     return {...h,title:v.at>=h.visitedAt&&v.title||h.title,visitedAt:Math.max(h.visitedAt,v.at),visits:Math.max(Number(h.visits)||1,v.visits)};});
    for(const v of news.values())rows.push({url:v.url,title:v.title||v.url,visitedAt:v.at,visits:v.visits});
    lib.history=rows.sort((a,b)=>b.visitedAt-a.visitedAt).slice(0,LIMIT);if(cleared)delete lib.beamPicks;saveLibrary();}},
  reading:{all:true,read:()=>normalizeReadingList(library().readingList),
   write({put,gone}){const lib=library(),drop=new Set([...gone,...put.map(v=>v.url)]),old=new Map(normalizeReadingList(lib.readingList).map(e=>[address(e.url),e]));
    lib.readingList=normalizeReadingList([...[...old].filter(([k])=>!drop.has(k)).map(([,e])=>e),...put.map(v=>({...v,id:old.get(v.url)?.id||v.at.toString(36)+'-'+Math.random().toString(36).slice(2,8)}))].sort((a,b)=>b.at-a.at));saveLibrary();emit();}},
  notes:{all:true,read:()=>notes().list(),write({put,gone}){for(const url of gone)notes().remove(url);for(const n of put)notes().put(n);emit();}},
  boards:{all:true,read:()=>boards()?.boards()||null,write:change=>boards().writeBoards(change)},
  items:{all:true,read:()=>boards()?.items()||null,write:change=>boards().writeItems(change)},
  // This Mac's own day and what its phones sent; a phone may only write its own.
  spectrum:{read:()=>[spectrum().own(MAC,locked),...Object.entries(spectrum().others()).map(([device,o])=>({device,...o}))],
   write({put},from){for(const v of put)if(v.device===from)spectrum().setOther(from,{day:v.day,segments:v.segments,days:v.days});emit();}},
  // Only a deletion the person made counts (integrations.forget): a space that was locked just now isn't read any more.
  profiles:{read:()=>places&&profiles(),write({put,gone}){let list=places.profiles(),all=spaces();for(const p of put)list=list.some(o=>o.id===p.id)?list.map(o=>o.id===p.id?{...o,name:p.name}:o):[...list,p].slice(0,MAX_PROFILES);
    const out=gone.filter(id=>profiles().some(p=>p.id===id));list=normalizeProfiles(list.filter(p=>!out.includes(p.id)));places.write({profiles:list,spaces:cleanSpaces(all,list),erased:out});}},
  spaces:{read:()=>places&&spaces().filter(s=>!s.locked&&s.id!=='private').map(({id,name,icon,color,profile,making})=>({id,name,icon,color,profile,making})),
   write({put,gone}){let list=spaces();for(const s of put){const old=list.find(o=>o.id===s.id);if(old?.locked)continue;list=old?list.map(o=>o===old?{...o,profile:undefined,making:undefined,...s}:o):[...list,s];}
    const out=gone.filter(id=>list.some(s=>s.id===id&&!s.locked)),left=list.filter(s=>!out.includes(s.id));
    if(left.length)list=left;places.write({profiles:places.profiles(),spaces:cleanSpaces(normalizeSpaces(list),places.profiles()),erased:[]});}},
  cards:{all:true,read:open(readCards),async write({put,gone}){const out=new Set(gone),rows=readCards().filter(c=>!out.has(c.number));
    for(const v of put){const i=rows.findIndex(c=>c.number===v.number);let made;try{made=card(v,{allowExpired:true});}catch{continue;}if(i<0){rows.push(made);continue;}
     const {nickname,...old}=rows[i];rows[i]={...old,name:made.name,month:made.month,year:made.year,...(made.nickname?{nickname:made.nickname}:{})};}
    await writeCards(rows);emit();}},
  contacts:{all:true,read:open(readContacts),async write({put,gone}){const key=KINDS.contacts.key,out=new Set(gone),rows=readContacts().filter(a=>!out.has(key(a)));
    for(const v of put){let made;try{made=contact(v);}catch{continue;}const i=rows.findIndex(a=>key(a)===key(made)),old=rows[i];
     if(old)rows[i]={...made,id:old.id,addedAt:old.addedAt,...(old.usedAt?{usedAt:old.usedAt}:{}),...(old.source?{source:old.source}:{})};else rows.push({id:require('node:crypto').randomUUID(),...made,addedAt:Date.now()});}
    await writeContacts(rows);emit();}},
  passkeys:{all:true,read:open(readPasskeys),async write({put,gone}){const out=new Set(gone),news=new Map(put.map(v=>[v.credentialId,v]));
    const rows=readPasskeys().filter(p=>!out.has(p.credentialId)).map(p=>{const v=news.get(p.credentialId);news.delete(p.credentialId);return v?{...p,...v}:p;});
    await writePasskeys([...rows,...[...news.values()].map(v=>({signCount:0,created:new Date().toISOString(),...v}))]);emit();}},
  // Only of sites the person has been to; a site that is only known from inside another page isn't somewhere they signed in.
  signins:{async read(){if(!cookies||historyOff())return null;if(jar&&Date.now()-jar.at<45000)return jar.rows;
    const lib=library(),been=new Set([...lib.history.filter(h=>!hidden(h)),...lib.bookmarks].map(e=>site(/^https?:\/\/([^/?#:]+)/i.exec(e.url||'')?.[1]))),rows=[];
    for(const profile of ['',...profiles().map(p=>p.id)]){const by=new Map();for(const c of await cookies.read(profile)){const home=site(c.domain);if(!been.has(home))continue;if(!by.has(home))by.set(home,[]);by.get(home).push(outward(c));}
     for(const [home,list] of by)rows.push({profile,site:home,cookies:list});}
    jar={at:Date.now(),rows};return rows;},
   async write({put}){jar=null;const known=new Set(['',...profiles().map(p=>p.id)]);for(const v of put)if(known.has(v.profile))await cookies.write(v.profile,v.cookies.map(inward));}},
  dropped:device=>spectrum().setOther(device,null)};}
// The phone has one Mac, so the Mac's record needs no name of its own.
const MAC='00000000-0000-0000-0000-000000000000';
module.exports={createDirectStores,MAC};
