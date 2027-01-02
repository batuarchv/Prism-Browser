// What lies behind Beam (2027-01-02). Beam's glass wears only as much wash as its text needs over the page behind it
// (beam-glass.cjs), so Beam has to know how light or dark that page is. Its own page cannot see through the window, so
// the browser looks for it: every page view of the Prism window that Beam covers (a tab, the pages of a split, Reader, a
// web panel), and the window's own page where no view is (the start page), is photographed just where Beam will lie
// and reduced to two numbers, the darkest and the lightest part. The pictures are not kept, shown or written down.
// The glass blurs what is behind it, so single small things (a white logo on a dark page) do not count: the area is
// read in cells of about 27 points, and each cell is taken together with its neighbours.
const COLS=24,ROWS=16,WAIT_MS=400,KEEP=48;
const LIN=new Float64Array(256);for(let i=0;i<256;i++){const v=i/255;LIN[i]=v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);}
// A colour's brightness as the grey that is just as bright (0 to 255).
function grey(r,g,b){const y=.2126*LIN[r]+.7152*LIN[g]+.0722*LIN[b];return 255*(y<=.0031308?12.92*y:1.055*Math.pow(y,1/2.4)-.055);}
const blank=()=>new Float32Array(COLS*ROWS).fill(NaN);
// The part of b that lies inside a, or null.
function cross(a,b){const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y),r=Math.min(a.x+a.width,b.x+b.width),t=Math.min(a.y+a.height,b.y+b.height);return r-x>=1&&t-y>=1?{x,y,width:r-x,height:t-y}:null;}
const inside=(a,b)=>b.x<=a.x&&b.y<=a.y&&b.x+b.width>=a.x+a.width&&b.y+b.height>=a.y+a.height;
// Lays a picture (BGRA, width × height pixels, showing `part` of the window) onto the cells of `area`. A cell takes
// the picture when the picture covers at least half of it and is not see-through there; otherwise it keeps what lay
// under it. Returns how many cells it took.
function paint(grid,area,part,bitmap,width,height){if(!bitmap||width<1||height<1||bitmap.length<width*height*4)return 0;
 const cw=area.width/COLS,ch=area.height/ROWS,sx=width/part.width,sy=height/part.height;let painted=0;
 for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
  const x0=Math.max(area.x+c*cw,part.x),x1=Math.min(area.x+(c+1)*cw,part.x+part.width),y0=Math.max(area.y+r*ch,part.y),y1=Math.min(area.y+(r+1)*ch,part.y+part.height);
  if(x1-x0<cw/2||y1-y0<ch/2)continue;
  const px0=Math.max(0,Math.floor((x0-part.x)*sx)),px1=Math.min(width,Math.ceil((x1-part.x)*sx)),py0=Math.max(0,Math.floor((y0-part.y)*sy)),py1=Math.min(height,Math.ceil((y1-part.y)*sy));
  const stepX=Math.max(1,Math.floor((px1-px0)/6)),stepY=Math.max(1,Math.floor((py1-py0)/6));let sum=0,n=0,clear=0;
  for(let y=py0;y<py1;y+=stepY)for(let x=px0;x<px1;x+=stepX){const i=(y*width+x)*4;if(bitmap[i+3]<250){clear++;continue;}sum+=grey(bitmap[i+2],bitmap[i+1],bitmap[i]);n++;}
  if(n&&n>=clear){grid[r*COLS+c]=sum/n;painted++;}}
 return painted;}
// The darkest and the lightest part of what was seen, each cell read together with its neighbours. Null when less
// than a third of the area could be seen at all.
function extremes(grid){let lo=Infinity,hi=-Infinity,known=0;
 for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){if(Number.isNaN(grid[r*COLS+c]))continue;known++;let sum=0,n=0;
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr=r+dr,cc=c+dc;if(rr<0||rr>=ROWS||cc<0||cc>=COLS)continue;const v=grid[rr*COLS+cc];if(!Number.isNaN(v)){sum+=v;n++;}}
  const v=sum/n;if(v<lo)lo=v;if(v>hi)hi=v;}
 return known<COLS*ROWS/3?null:{lo:Math.round(lo),hi:Math.round(hi),known:Math.round(known/(COLS*ROWS)*100)/100};}
// The pixels of a captured picture. Its size in pixels is not told outright on every screen (a Retina screen gives
// two pixels a point), so it is worked out from how many bytes came.
function pixels(image){try{if(!image||image.isEmpty?.())return null;const size=image.getSize(),factors=[...(image.getScaleFactors?.()||[]),1,2,3,1.5,1.25,1.75,2.5];
  for(const f of factors){let bitmap;try{bitmap=image.toBitmap({scaleFactor:f});}catch{continue;}
   for(const g of factors){const width=Math.round(size.width*g),height=Math.round(size.height*g);if(width>0&&height>0&&width*height*4===bitmap.length)return {bitmap,width,height};}}}catch{}return null;}
const round=r=>({x:Math.round(r.x),y:Math.round(r.y),width:Math.max(1,Math.round(r.width)),height:Math.max(1,Math.round(r.height))});
// window(): the Prism window. Returns see(rect): rect is where Beam will lie, on the screen; the answer is
// {now, look}: what was seen there the last time this page was behind Beam (or null), and look(), which photographs
// what is there now and promises what it saw. Looking is left to the caller's moment: the picture is taken by the same
// graphics process that has to draw Beam's first frame, so Beam only looks while opening when it has to.
function createBehind({window,timeout=WAIT_MS}){const last=new Map();
 function layers(rect){const win=window();if(!win||win.isDestroyed?.())return null;const o=win.getContentBounds(),area={x:rect.x-o.x,y:rect.y-o.y,width:rect.width,height:rect.height},list=[];
  for(const view of win.contentView?.children||[]){const wc=view.webContents;if(!wc||wc.isDestroyed?.())continue;if(view.getVisible?view.getVisible()===false:view._prismVisible===false)continue;
   let bounds;try{bounds=view.getBounds();}catch{continue;}const part=cross(area,bounds);if(part)list.push({wc,bounds,part});}
  // The page under the middle of Beam's field names what was seen, so the next opening over it starts from there.
  const point={x:area.x+area.width/2,y:area.y+28,width:1,height:1},top=[...list].reverse().find(l=>cross(point,l.bounds));
  return {win,area,list,key:top?'view:'+top.wc.id:'window'};}
 function shot(wc,rect){return Promise.race([Promise.resolve().then(()=>wc.capturePage(round(rect))).then(pixels).catch(()=>null),new Promise(done=>{const t=setTimeout(()=>done(null),timeout);t.unref?.();})]);}
 async function measure(L){const grid=blank(),jobs=[];
  // The window's own page is only asked where no view covers all of Beam.
  if(!L.list.some(l=>inside(L.area,l.bounds)))jobs.push({part:L.area,picture:shot(L.win.webContents,L.area)});
  for(const l of L.list)jobs.push({part:l.part,picture:shot(l.wc,{x:l.part.x-l.bounds.x,y:l.part.y-l.bounds.y,width:l.part.width,height:l.part.height})});
  for(const job of jobs){const p=await job.picture;if(p)paint(grid,L.area,job.part,p.bitmap,p.width,p.height);}
  return extremes(grid);}
 function see(rect){let L=null;try{L=layers(rect);}catch{}if(!L)return {now:null,look:()=>Promise.resolve(null)};let soon=null;
  const look=()=>soon||=measure(L).then(seen=>{if(seen){last.delete(L.key);last.set(L.key,seen);if(last.size>KEEP)last.delete(last.keys().next().value);}return seen;}).catch(()=>null);
  return {now:last.get(L.key)||null,look};}
 return {see,forget:()=>last.clear()};}
module.exports={COLS,ROWS,grey,cross,paint,extremes,pixels,createBehind};
