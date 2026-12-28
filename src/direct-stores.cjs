'use strict';
// Where direct-sync.cjs reads and writes on this Mac: the vault, library.json, page notes, boards and Spectrum. A read
// that answers null leaves that kind out for now (the vault still locked, history switched off).
const {credential,mergeCredentials}=require('./password-data.cjs'),{normalizeReadingList}=require('./reading-list.cjs'),{LIMIT}=require('./browsing.cjs'),{address,HISTORY,KINDS}=require('./direct-sync.cjs');
function createDirectStores({library,saveLibrary,readVault,writeVault,notes,boards,spectrum,spaces,historyOff=()=>false,emit=()=>{}}){
 // Pages opened only in locked spaces, and their minutes, stay behind this Mac's Touch ID.
 const locked=id=>!!spaces().find(s=>s.id===id)?.locked,hidden=row=>Array.isArray(row.spaces)&&row.spaces.length>0&&row.spaces.every(locked);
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
  dropped:device=>spectrum().setOther(device,null)};}
// The phone has one Mac, so the Mac's record needs no name of its own.
const MAC='00000000-0000-0000-0000-000000000000';
module.exports={createDirectStores,MAC};
