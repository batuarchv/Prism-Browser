// Pop-up blocker (0.1 Beta). A page may open a window or a tab only because of a click or a key press, as in Safari
// and Chrome. Electron hands every window.open to Prism without saying whether the person asked for it, so Prism
// remembers when each page was last clicked or typed in: an opening within a few seconds of that is the person's, and
// one with nothing behind it is blocked. One click pays for one opening, so a link that opens its page and an
// advertisement at the same time only gets the first.
// A site can be allowed for good from its site settings; the switch in Settings turns the blocker off everywhere.
const WINDOW_MS=5000;
function createPopupGuard({now=Date.now,windowMs=WINDOW_MS}={}){
 const last=new Map();
 return {
  gesture(id){last.set(id,now());},
  forget(id){last.delete(id);},
  has(id){const at=last.get(id);return at!==undefined&&now()-at<=windowMs;},
  // True when this opening follows a click or key press; that click is then used up.
  take(id){const at=last.get(id);if(at===undefined||now()-at>windowMs)return false;last.delete(id);return true;}
 };
}
// Whether an opening goes ahead. decision is the site's own choice ('allow', 'block' or 'ask' for none), on is the
// switch in Settings. A site that is blocked by name still opens what the person clicks: the blocker is about windows
// nobody asked for.
function mayOpen({on=true,decision='ask',gesture=false}){if(gesture)return true;if(decision==='allow')return true;if(decision==='block')return false;return !on;}
// Keys that count as asking: anything but the modifiers themselves and Escape.
const QUIET_KEYS=new Set(['Escape','Meta','Control','Alt','Shift','CapsLock','Dead','Unidentified']);
function isGesture(kind,event){if(kind==='mouse')return event?.type==='mouseDown';return event?.type==='keyDown'&&!QUIET_KEYS.has(String(event.key||''));}
// The size a page asked for, kept on the screen, with room for the address bar above it.
function popupBounds(asked={},work={x:0,y:0,width:1440,height:900},bar=46){
 const n=v=>Number.isFinite(v)?v:null,w=Math.round(Math.max(360,Math.min(n(asked.width)??520,work.width-16))),h=Math.round(Math.max(300,Math.min((n(asked.height)??640)+bar,work.height-16)));
 const x=n(asked.x),y=n(asked.y);
 return {width:w,height:h,x:Math.round(Math.max(work.x+8,Math.min(work.x+work.width-w-8,x??work.x+(work.width-w)/2))),y:Math.round(Math.max(work.y+8,Math.min(work.y+work.height-h-8,y??work.y+(work.height-h)/3)))};
}
// What the bar of a pop-up window shows: the host apart from the rest, so the part that says who you are talking to
// is the part you read first. The host stays as the network sees it (xn-- for names in other scripts that could pass
// for a known site).
function popupAddress(url){
 try{const u=new URL(url);if(!/^https?:$/.test(u.protocol))return {blank:true,host:'',path:'',secure:false};
  const path=(u.pathname+u.search).replace(/\/$/,'');let shown=path;try{shown=decodeURI(path);}catch{}
  return {blank:false,host:u.host,path:shown.length>1?shown.slice(0,160):'',secure:u.protocol==='https:'};}
 catch{return {blank:true,host:'',path:'',secure:false};}
}
module.exports={createPopupGuard,mayOpen,isGesture,popupBounds,popupAddress,WINDOW_MS};
