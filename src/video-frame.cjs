// A video's picture right now (0.71): Copy Video Frame, Save Video Frame and Save Frame to Board, from the right-click
// menu of a video or from Beam. The frame comes at the video's own size, without the player's buttons over it. A video
// whose picture the browser may not read (another site's file) is taken from the screen instead; protected video
// (Netflix, Apple TV) comes out black by design, so Prism says so and saves nothing.
const MAX=7680;
// Runs in the frame that holds the video: the one under the pointer, else the largest one on screen.
const GRAB=(x,y)=>`(async()=>{const all=[];const walk=root=>{for(const v of root.querySelectorAll('video'))all.push(v);for(const e of root.querySelectorAll('*'))if(e.shadowRoot)walk(e.shadowRoot);};walk(document);
 const seen=all.filter(v=>v.videoWidth&&v.readyState>1).map(v=>({v,r:v.getBoundingClientRect()})).filter(({r})=>r.width>40&&r.height>30&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth);
 const px=${Number.isFinite(x)?Math.round(x):-1},py=${Number.isFinite(y)?Math.round(y):-1};const at=seen.filter(({r})=>px>=r.left&&px<=r.right&&py>=r.top&&py<=r.bottom);
 const pick=(at.length?at:seen).sort((a,b)=>(!b.v.paused-!a.v.paused)||b.r.width*b.r.height-a.r.width*a.r.height)[0];if(!pick)return null;const {v,r}=pick;
 const out={time:v.currentTime,width:v.videoWidth,height:v.videoHeight,title:document.title,protected:!!v.mediaKeys,rect:{x:r.left,y:r.top,width:r.width,height:r.height},view:{width:innerWidth,height:innerHeight}};
 try{const k=Math.min(1,${MAX}/Math.max(v.videoWidth,v.videoHeight)),c=document.createElement('canvas');c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(v,0,0,c.width,c.height);out.data=c.toDataURL('image/png');}catch(e){}
 return out;})()`;
// Where the picture itself sits inside the video element (object-fit: contain leaves bars), cut to what is on screen.
function pictureRect({rect,view,width,height}){const k=Math.min(rect.width/width,rect.height/height),w=width*k,h=height*k,x=rect.x+(rect.width-w)/2,y=rect.y+(rect.height-h)/2,left=Math.max(0,x),top=Math.max(0,y);
 return {x:Math.round(left),y:Math.round(top),width:Math.round(Math.min(view.width,x+w)-left),height:Math.round(Math.min(view.height,y+h)-top)};}
// Only black: a protected video, or nothing drawn yet.
function isBlack(image){const small=image.resize({width:32,height:18,quality:'good'}).toBitmap();for(let i=0;i<small.length;i+=4)if(small[i]>6||small[i+1]>6||small[i+2]>6)return false;return true;}
const clock=s=>{const t=Math.max(0,Math.floor(s||0)),h=Math.floor(t/3600),m=Math.floor(t/60)%60,two=n=>String(n).padStart(2,'0');return (h?h+'.'+two(m):m)+'.'+two(t%60);};
const fileName=(title,time)=>(String(title||'').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,100)||'Video')+' '+clock(time)+'.png';
async function grabFrame({wc,frame=null,point=null,nativeImage}){
 const run=async f=>{try{return await f.executeJavaScript(GRAB(point?.x,point?.y),true);}catch{return null;}};
 let found=null,from=null;const frames=frame&&!frame.isDestroyed?.()?[frame]:[wc.mainFrame,...wc.mainFrame.framesInSubtree.filter(f=>f!==wc.mainFrame)].slice(0,20);
 for(const f of frames){const hit=await run(f);if(hit&&(!found||hit.rect.width*hit.rect.height>found.rect.width*found.rect.height)){found=hit;from=f;}}
 if(!found)throw Error('No video is showing on this page.');
 let image=found.data?nativeImage.createFromDataURL(found.data):null;
 if((!image||image.isEmpty())&&from===wc.mainFrame){const zoom=wc.getZoomFactor(),r=pictureRect(found);if(r.width>20&&r.height>20)image=await wc.capturePage({x:Math.round(r.x*zoom),y:Math.round(r.y*zoom),width:Math.round(r.width*zoom),height:Math.round(r.height*zoom)});}
 if(!image||image.isEmpty())throw Error('This video doesn’t let its picture be copied.');
 if(found.protected&&isBlack(image))throw Error('This video is protected, so its picture can’t be copied.');
 return {image,time:found.time,title:found.title,name:fileName(found.title,found.time)};}
module.exports={grabFrame,pictureRect,isBlack,fileName,clock,GRAB};
