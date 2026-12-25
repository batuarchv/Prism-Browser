// Color maths for Prism's design tools (0.70): HEX / RGB / OKLCH text, CSS color parsing, palettes from pixels and
// Adobe Swatch Exchange (.ase) files. Plain functions, no Electron, so they run in tests and in the main process.

const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const hex2=n=>clamp(Math.round(n),0,255).toString(16).padStart(2,'0');
function hex(rgb){return '#'+hex2(rgb[0])+hex2(rgb[1])+hex2(rgb[2]);}
function fromHex(value){const m=/^#?([0-9a-f]{3,8})$/i.exec(String(value||'').trim());if(!m)return null;let h=m[1];
 if(h.length===3||h.length===4)h=[...h].map(c=>c+c).join('');if(h.length!==6&&h.length!==8)return null;
 return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];}

// sRGB ↔ OKLab / OKLCH (Björn Ottosson's matrices, the ones CSS Color 4 uses).
const toLinear=c=>{c/=255;return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);};
const fromLinear=c=>255*(c<=0.0031308?12.92*c:1.055*Math.pow(c,1/2.4)-0.055);
function oklab(rgb){const r=toLinear(rgb[0]),g=toLinear(rgb[1]),b=toLinear(rgb[2]);
 const l=Math.cbrt(0.4122214708*r+0.5363325363*g+0.0514459929*b),m=Math.cbrt(0.2119034982*r+0.6806995451*g+0.1073969566*b),s=Math.cbrt(0.0883024619*r+0.2817188376*g+0.6299787005*b);
 return [0.2104542553*l+0.7936177850*m-0.0040720468*s,1.9779984951*l-2.4285922050*m+0.4505937099*s,0.0259040371*l+0.7827717662*m-0.8086757660*s];}
function fromOklab([L,a,b]){const l=Math.pow(L+0.3963377774*a+0.2158037573*b,3),m=Math.pow(L-0.1055613458*a-0.0638541728*b,3),s=Math.pow(L-0.0894841775*a-1.2914855480*b,3);
 return [fromLinear(4.0767416621*l-3.3077115913*m+0.2309699292*s),fromLinear(-1.2684380046*l+2.6097574011*m-0.3413193965*s),fromLinear(-0.0041960863*l-0.7034186147*m+1.7076147010*s)].map(v=>clamp(Math.round(v),0,255));}
function oklch(rgb){const [L,a,b]=oklab(rgb),C=Math.hypot(a,b);let H=Math.atan2(b,a)*180/Math.PI;if(H<0)H+=360;return [L,C,C<0.0005?0:H];}
function fromOklch([L,C,H]){const r=H*Math.PI/180;return fromOklab([L,C*Math.cos(r),C*Math.sin(r)]);}
const round=(v,d)=>{const f=10**d;return Math.round(v*f)/f;};
// The three ways designers copy a color, ready to paste into CSS, Figma or a design token file.
function formats(rgb){const [L,C,H]=oklch(rgb);
 return {hex:hex(rgb).toUpperCase(),rgb:`rgb(${rgb.map(v=>Math.round(v)).join(' ')})`,oklch:`oklch(${round(L*100,1)}% ${round(C,3)} ${round(H,1)})`};}

// A CSS color as getComputedStyle (or a person) writes it → [r,g,b,alpha] or null. Covers #hex, rgb()/rgba() in both
// syntaxes, color(srgb …), oklch(), oklab(), hsl() and the few keywords computed styles still return.
function parseColor(value){const s=String(value||'').trim().toLowerCase();if(!s)return null;
 if(s==='transparent')return [0,0,0,0];if(s==='white')return [255,255,255,1];if(s==='black')return [0,0,0,1];
 if(s[0]==='#'){const rgb=fromHex(s);if(!rgb)return null;const h=s.slice(1);const a=h.length===8?parseInt(h.slice(6),16)/255:h.length===4?parseInt(h[3]+h[3],16)/255:1;return [...rgb,a];}
 const m=/^([a-z-]+)\((.*)\)$/.exec(s);if(!m)return null;
 const parts=m[2].replace(/[,/]/g,' ').split(/\s+/).filter(Boolean);
 const num=(p,scale=1)=>p==null?NaN:p.endsWith('%')?parseFloat(p)/100*scale:parseFloat(p);
 const alpha=p=>p==null?1:clamp(p.endsWith('%')?parseFloat(p)/100:parseFloat(p),0,1);
 if(m[1]==='rgb'||m[1]==='rgba'){const v=parts.slice(0,3).map(p=>num(p,255));if(v.some(Number.isNaN))return null;return [...v.map(x=>clamp(Math.round(x),0,255)),alpha(parts[3])];}
 if(m[1]==='color'&&(parts[0]==='srgb'||parts[0]==='display-p3')){const v=parts.slice(1,4).map(p=>num(p,1));if(v.some(Number.isNaN))return null;return [...v.map(x=>clamp(Math.round(x*255),0,255)),alpha(parts[4])];}
 if(m[1]==='oklch'){const L=num(parts[0],1),C=num(parts[1],0.4),H=parseFloat(parts[2])||0;if([L,C].some(Number.isNaN))return null;return [...fromOklch([L,C,H]),alpha(parts[3])];}
 if(m[1]==='oklab'){const L=num(parts[0],1),a=num(parts[1],0.4),b=num(parts[2],0.4);if([L,a,b].some(Number.isNaN))return null;return [...fromOklab([L,a,b]),alpha(parts[3])];}
 if(m[1]==='hsl'||m[1]==='hsla'){const h=((parseFloat(parts[0])%360)+360)%360,sat=num(parts[1],1),l=num(parts[2],1);if([h,sat,l].some(Number.isNaN))return null;
  const k=n=>(n+h/30)%12,a=sat*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));return [f(0),f(8),f(4)].map(v=>clamp(Math.round(v*255),0,255)).concat(alpha(parts[3]));}
 return null;}

// Distance in OKLab: about 0.02 is "just noticeable", 0.08 is clearly another color.
function distance(a,b){const p=oklab(a),q=oklab(b);return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);}

// The main colors of a picture. pixels: RGBA bytes (or BGRA with bgra:true, as Electron's toBitmap() gives on most
// platforms), width × height. Samples at most ~40,000 pixels, clusters them in OKLab (k-means seeded from a coarse
// histogram, so the same picture always gives the same palette) and returns up to `count` colors, most used first:
// [{hex, rgb, share}]. Near-identical colors are merged; almost-transparent pixels are skipped.
function palette(pixels,width,height,{count=6,bgra=false,step=0}={}){
 const total=width*height;if(!pixels||!total)return [];
 const stride=step||Math.max(1,Math.floor(Math.sqrt(total/40000)));const pts=[];
 for(let y=0;y<height;y+=stride)for(let x=0;x<width;x+=stride){const i=(y*width+x)*4;if(pixels[i+3]<128)continue;
  const r=bgra?pixels[i+2]:pixels[i],b=bgra?pixels[i]:pixels[i+2];pts.push([r,pixels[i+1],b]);}
 if(!pts.length)return [];
 // Coarse histogram (4 bits per channel) → the most common buckets seed the clusters.
 const buckets=new Map();for(const p of pts){const key=(p[0]>>4)<<8|(p[1]>>4)<<4|(p[2]>>4);const b=buckets.get(key);if(b){b.n++;b.r+=p[0];b.g+=p[1];b.b+=p[2];}else buckets.set(key,{n:1,r:p[0],g:p[1],b:p[2]});}
 const seeds=[];for(const b of [...buckets.values()].sort((x,y)=>y.n-x.n)){const c=[b.r/b.n,b.g/b.n,b.b/b.n];if(seeds.every(s=>distance(s,c)>0.07))seeds.push(c);if(seeds.length>=count*2)break;}
 let centers=seeds.map(oklab);const labs=pts.map(oklab),assign=new Int32Array(labs.length);
 for(let round=0;round<8;round++){const sums=centers.map(()=>[0,0,0,0]);
  for(let i=0;i<labs.length;i++){const p=labs[i];let best=0,bd=Infinity;for(let k=0;k<centers.length;k++){const c=centers[k],d=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2;if(d<bd){bd=d;best=k;}}assign[i]=best;const s=sums[best];s[0]+=p[0];s[1]+=p[1];s[2]+=p[2];s[3]++;}
  centers=centers.map((c,k)=>sums[k][3]?[sums[k][0]/sums[k][3],sums[k][1]/sums[k][3],sums[k][2]/sums[k][3]]:c);}
 const counts=new Array(centers.length).fill(0);for(const a of assign)counts[a]++;
 let out=centers.map((c,k)=>({rgb:fromOklab(c),n:counts[k]})).filter(c=>c.n>0).sort((a,b)=>b.n-a.n);
 const merged=[];for(const c of out){const near=merged.find(m=>distance(m.rgb,c.rgb)<0.045);if(near)near.n+=c.n;else merged.push({...c});}
 out=merged.sort((a,b)=>b.n-a.n).slice(0,count);
 return out.map(c=>({hex:hex(c.rgb).toUpperCase(),rgb:c.rgb,share:Math.round(c.n/labs.length*1000)/1000}));}

// The colors a page's styles use (from PAGE_STYLES in design-scripts.cjs: [{color, area, role}]), merged and ranked
// by how much of the page each one covers. Transparent and fully see-through colors are dropped.
function styleColors(list,{count=10}={}){const out=[];
 for(const item of list||[]){const c=parseColor(item?.color);if(!c||c[3]<0.5)continue;const rgb=c.slice(0,3),area=Math.max(1,Number(item.area)||1);
  const near=out.find(o=>distance(o.rgb,rgb)<0.02);if(near){near.area+=area;if(item.role&&!near.roles.includes(item.role))near.roles.push(item.role);}else out.push({rgb,area,roles:item.role?[item.role]:[]});}
 return out.sort((a,b)=>b.area-a.area).slice(0,count).map(c=>({hex:hex(c.rgb).toUpperCase(),rgb:c.rgb,roles:c.roles}));}

// Adobe Swatch Exchange 1.0: one group with an RGB swatch per color (Photoshop, Illustrator, InDesign, Affinity,
// Procreate and Figma plugins read it). colors: [{name?, rgb}] or hex strings.
function ase(colors,group='Prism'){const blocks=[];
 const name=s=>{const t=String(s||'').slice(0,60);const b=Buffer.alloc(2+(t.length+1)*2);b.writeUInt16BE(t.length+1,0);for(let i=0;i<t.length;i++)b.writeUInt16BE(t.charCodeAt(i),2+i*2);return b;};
 const block=(type,body)=>{const h=Buffer.alloc(6);h.writeUInt16BE(type,0);h.writeUInt32BE(body.length,2);blocks.push(h,body);};
 const list=(colors||[]).map(c=>typeof c==='string'?{rgb:fromHex(c),name:c.toUpperCase()}:{rgb:c.rgb||fromHex(c.hex),name:c.name||c.hex||hex(c.rgb).toUpperCase()}).filter(c=>c.rgb);
 block(0xC001,name(group));
 for(const c of list){const f=Buffer.alloc(4+12+2);f.write('RGB ',0,'ascii');c.rgb.forEach((v,i)=>f.writeFloatBE(clamp(v,0,255)/255,4+i*4));f.writeUInt16BE(2,16);block(0x0001,Buffer.concat([name(c.name),f]));}
 block(0xC002,Buffer.alloc(0));
 const head=Buffer.alloc(12);head.write('ASEF',0,'ascii');head.writeUInt16BE(1,4);head.writeUInt16BE(0,6);head.writeUInt32BE(list.length+2,8);
 return Buffer.concat([head,...blocks]);}

// Black or white text, whichever reads better on the color (for swatch labels).
function ink(rgb){return oklab(rgb)[0]>0.68?'#1d1d1f':'#ffffff';}

module.exports={hex,fromHex,oklab,fromOklab,oklch,fromOklch,formats,parseColor,distance,palette,styleColors,ase,ink};
