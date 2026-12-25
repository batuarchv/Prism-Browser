// Design kit (0.70): the colors, palettes and fonts you keep from pages with Prism's design tools. A small JSON file in
// the profile (design-kit.json), newest first, saved in the background. Images are files in Downloads, not kept here;
// boards and the reference archive live in moodboard.cjs, which design-tools.cjs also hands each saved item to.
const fs=require('node:fs'),path=require('node:path');
const LIMITS={colors:240,palettes:60,fonts:120};
const clean=(v,n=300)=>String(v??'').replace(/[\u0000-\u001f]/g,' ').slice(0,n);
function source(s){if(!s||typeof s!=='object')return null;const url=/^https?:\/\//i.test(String(s.url||''))?clean(s.url,2048):'';return url||s.title?{url,title:clean(s.title,200)}:null;}
const HEX=/^#[0-9A-F]{6}$/;
function normalColor(c){const hex=String(c?.hex||'').toUpperCase();if(!HEX.test(hex))return null;return {hex,name:c.name?clean(c.name,60):undefined,source:source(c.source)};}
function normalFont(f){const family=clean(f?.family,120).trim();if(!family)return null;
 const n=v=>Number.isFinite(Number(v))?Math.round(Number(v)*100)/100:null;
 return {family,stack:clean(f.stack,400),weight:n(f.weight)||400,style:/^(italic|oblique)/.test(String(f.style))?'italic':'normal',size:n(f.size),lineHeight:n(f.lineHeight),letterSpacing:n(f.letterSpacing)||0,color:HEX.test(String(f.color||'').toUpperCase())?String(f.color).toUpperCase():undefined,sample:clean(f.sample,90),source:source(f.source)};}
function createDesignKit({file,now=()=>Date.now()}){
 let data={colors:[],palettes:[],fonts:[]},timer=null,writing=Promise.resolve();const listeners=new Set();
 try{const raw=JSON.parse(fs.readFileSync(file,'utf8'));for(const k of Object.keys(LIMITS))if(Array.isArray(raw[k]))data[k]=raw[k].slice(0,LIMITS[k]);}catch{}
 const id=()=>now().toString(36)+Math.random().toString(36).slice(2,7);
 function save(){clearTimeout(timer);timer=setTimeout(()=>{const text=JSON.stringify(data);writing=writing.then(async()=>{await fs.promises.mkdir(path.dirname(file),{recursive:true});await fs.promises.writeFile(file+'.tmp',text);await fs.promises.rename(file+'.tmp',file);}).catch(e=>console.error('design kit',e));},250);}
 function changed(){save();for(const fn of listeners){try{fn(snapshot());}catch{}}}
 function snapshot(){return JSON.parse(JSON.stringify(data));}
 return {
  snapshot,
  onChange(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
  // A color already kept moves back to the top instead of appearing twice.
  addColor(c){const item=normalColor(c);if(!item)return null;const old=data.colors.find(x=>x.hex===item.hex);data.colors=data.colors.filter(x=>x.hex!==item.hex);
   const kept={...(old||{}),...Object.fromEntries(Object.entries(item).filter(([,v])=>v!=null)),id:old?.id||id(),at:now()};data.colors.unshift(kept);data.colors.length=Math.min(data.colors.length,LIMITS.colors);changed();return kept;},
  addPalette(p){const colors=(p?.colors||[]).map(c=>String(typeof c==='string'?c:c?.hex||'').toUpperCase()).filter(h=>HEX.test(h)).slice(0,16);if(!colors.length)return null;
   const key=colors.join();data.palettes=data.palettes.filter(x=>x.colors.join()!==key);const kept={id:id(),colors,name:clean(p.name||'',80),from:p.from==='image'?'image':'page',source:source(p.source),at:now()};
   data.palettes.unshift(kept);data.palettes.length=Math.min(data.palettes.length,LIMITS.palettes);changed();return kept;},
  // The same family, weight and size counts as the same font.
  addFont(f){const item=normalFont(f);if(!item)return null;const same=x=>x.family===item.family&&x.weight===item.weight&&x.style===item.style&&x.size===item.size;
   data.fonts=data.fonts.filter(x=>!same(x));const kept={...item,id:id(),at:now()};data.fonts.unshift(kept);data.fonts.length=Math.min(data.fonts.length,LIMITS.fonts);changed();return kept;},
  remove(kind,itemId){if(!LIMITS[kind])return false;const before=data[kind].length;data[kind]=data[kind].filter(x=>x.id!==itemId);if(data[kind].length===before)return false;changed();return true;},
  clear(kind){if(!LIMITS[kind]||!data[kind].length)return;data[kind]=[];changed();},
  flush(){clearTimeout(timer);try{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(data));}catch{}return writing;}
 };
}
module.exports={createDesignKit,normalColor,normalFont,LIMITS};
