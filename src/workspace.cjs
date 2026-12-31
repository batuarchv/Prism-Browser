const cleanTitle=value=>String(value||'').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,200);
function tidyOrder(tabs,space){const order=(a,b)=>host(a.url).localeCompare(host(b.url))||(a.customTitle||a.title||'').localeCompare(b.customTitle||b.title||''),open=tabs.filter(t=>(t.space||'personal')===space&&!t.pinned&&!t.favoriteId);
 // A group stays together, placed by its first site; only the tabs inside it are put in order.
 const rows=new Map();for(const t of open){const k=t.group||t;if(!rows.has(k))rows.set(k,[]);rows.get(k).push(t);}
 const selected=[...rows.values()].map(r=>r.sort(order)).sort((a,b)=>order(a[0],b[0])).flat();let i=0;return tabs.map(t=>(t.space||'personal')===space&&!t.pinned&&!t.favoriteId?selected[i++]:t);}
function host(url){try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}}
function splitBounds(area,mode='vertical',ratio=.5){ratio=Math.max(.25,Math.min(.75,Number.isFinite(ratio)?ratio:.5));const gap=8,horizontal=mode==='horizontal',length=(horizontal?area.height:area.width)-gap,first=Math.floor(length*ratio);return horizontal?[{...area,height:first},{...area,y:area.y+first+gap,height:length-first}]:[{...area,width:first},{...area,x:area.x+first+gap,width:length-first}];}
function normalizeProfile(value){if(!value||typeof value!=='object')throw Error('Enter a name and email.');const name=cleanTitle(value.name).slice(0,60),email=String(value.email||'').trim().slice(0,254),theme=String(value.theme||'Glacier');if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Enter a valid email address.');if(!['Glacier','Matcha','Dusk','Clay','Rose','Graphite'].includes(theme))throw Error('Choose a profile theme.');const createdAt=typeof value.createdAt==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(value.createdAt)&&Number.isFinite(Date.parse(value.createdAt))&&Date.parse(value.createdAt)<=Date.now()?new Date(value.createdAt).toISOString():null;return {name,email,theme,createdAt};}
const pipScript=`(async()=>{if(document.pictureInPictureElement){await document.exitPictureInPicture();return {message:'Video returned to the page.'};}const videos=[...document.querySelectorAll('video')].filter(v=>v.readyState>0&&!v.disablePictureInPicture).sort((a,b)=>Number(a.paused)-Number(b.paused)||b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight);if(!document.pictureInPictureEnabled||!videos.length)return {error:'No supported video here. Start a video, or right-click the video inside its player.'};await videos[0].requestPictureInPicture();return {message:'Picture-in-picture is on.'};})()`;
// The same two pages while the divider is dragged (0.1.1): under a quarter the second page slides over the first, over
// three quarters it goes out on its own side. Neither gets smaller than a quarter.
function splitPanes(area,mode,at,docked){const [first,second]=splitBounds(area,mode,at),axis=mode==='horizontal'?'y':'x',size=mode==='horizontal'?'height':'width',length=area[size]-8;
 if(at<.25){const start=area[axis]+Math.max(0,Math.floor(length*at))+8;return [first,{...second,[axis]:start,[size]:area[axis]+area[size]-start}];}
 if(at>.75&&!docked){const end=Math.floor(length*Math.min(1,at));return [{...first,[size]:end},{...second,[axis]:area[axis]+end+8}];}
 return [first,second];}
const AWAY=.13;
module.exports={splitPanes,AWAY,cleanTitle,tidyOrder,splitBounds,normalizeProfile,pipScript};
