// Changeable keyboard shortcuts (0.70, Settings → General → Keyboard). One list of the menu commands a person can
// rebind, their default keys, and the helpers both sides need: main.cjs builds the menu and matches keys pressed in
// pages with it, the Settings pane turns a key press into an accelerator and shows it as ⌘⇧K. Saved as
// settings.shortcuts = {commandId: accelerator, or '' for no shortcut}; only changed commands are stored.
// Defaults (0.1 Beta) follow Safari and Chrome on the Mac where people expect them: ⇧⌘N private, ⌘1–⌘9 and ⌃Tab between
// tabs, ⌥⌘L downloads, ⇧⌘L hide the sidebar. ⌘T is Beam and ⌘K a blank new tab (batu's choice: Beam is how Prism opens
// pages; ⌘N opens a blank tab too). Prism's own features sit on free keys: ⇧⌘I save image, ⇧⌘M save video or MP3.
// A command that opens a panel or window closes it when its key is pressed again (main.cjs).
(function(root){
const COMMANDS=[
 // [id, label (as in the menu), menu, default accelerator]
 ['new-tab','New Tab','File','CmdOrCtrl+K'],
 ['private-tab','New Private Tab','File','CmdOrCtrl+Shift+N'],
 // 0.1 Beta: a page or a PDF on this Mac (local-files.cjs).
 ['open-file','Open File…','File','CmdOrCtrl+O'],
 ['beam','Beam','View','CmdOrCtrl+T'],
 // New Window (0.1 Beta): Prism's second windows are Lens windows, which can now zoom and go full screen.
 ['lens-window','New Window','File','CmdOrCtrl+Alt+N'],
 // Works from any app (0.71): registered with the system, so it opens a Lens window while another app is in front.
 ['lens-anywhere','Lens from Any App','File','CmdOrCtrl+Control+Alt+N'],
 ['board','Open Board','File','CmdOrCtrl+Alt+B'],
 ['close-tab','Close Tab','File','CmdOrCtrl+W'],
 ['reopen-tab','Reopen Closed Tab','File','CmdOrCtrl+Shift+T'],
 ['tidy','Tidy Tabs','File','CmdOrCtrl+Alt+K'],
 ['keep-awake','Never Sleep This Tab','File','CmdOrCtrl+Alt+A'],
 ['save-page','Save Page As…','File','CmdOrCtrl+S'],
 ['screenshot-full','Full-Page Screenshot','File','CmdOrCtrl+Shift+S'],
 ['screenshot-visible','Screenshot of Visible Area','File',''],
 ['page-note','Page Note…','File','CmdOrCtrl+Shift+E'],
 ['save-media','Download Video or MP3…','File','CmdOrCtrl+Shift+M'],
 ['save-image','Save Image…','File','CmdOrCtrl+Shift+I'],
 ['print','Print…','File','CmdOrCtrl+P'],
 ['copy-link','Copy Page Link','Edit','Control+Shift+C'],
 ['bookmark','Bookmark This Page','Bookmarks','CmdOrCtrl+D'],
 ['bookmarks','Show All Bookmarks','Bookmarks',''],
 ['address','Address Bar','View','CmdOrCtrl+L'],
 ['find','Find in Page','View','CmdOrCtrl+F'],
 ['reload','Reload Page','View','CmdOrCtrl+R'],
 ['hard-reload','Reload Without Cache','View','CmdOrCtrl+Shift+R'],
 ['reader','Show Reader','View','CmdOrCtrl+Alt+R'],
 ['clear-view','Clear View','View','CmdOrCtrl+Shift+L'],
 ['web-panel','Show or Hide Web Panel','View',''],
 ['focus','Focus','View','CmdOrCtrl+Alt+F'],
 ['tempo','Find Tempo and Key','View',''],
 ['view-source','View Page Source','View','CmdOrCtrl+Alt+U'],
 ['inspect','Inspect Page','View','CmdOrCtrl+Alt+I'],
 // Design tools (0.70, design-tools.cjs): ⌃⌘C, ⌃⌘T and ⌥⇧⌘I by default.
 ['pick-color','Pick Color','View','CmdOrCtrl+Control+C'],
 ['inspect-fonts','Inspect Fonts','View','CmdOrCtrl+Control+T'],
 ['all-images','All Images on This Page…','View','CmdOrCtrl+Alt+Shift+I'],
 ['mockup','Mockup Overlay','View',''],
 ['device-preview','Device Preview','View',''],
 ['design-kit','Colors & Fonts…','View',''],
 ['back','Back','History','CmdOrCtrl+['],
 ['forward','Forward','History','CmdOrCtrl+]'],
 ['history','Show All History','History','CmdOrCtrl+Y'],
 ['clear-data','Clear Browsing Data…','History','CmdOrCtrl+Shift+Backspace'],
 ['next-tab','Next Tab','Window','Control+Tab'],
 ['previous-tab','Previous Tab','Window','Control+Shift+Tab'],
 ['downloads','Show Downloads','Downloads','CmdOrCtrl+Alt+L'],
 ['settings','Settings…','Prism','CmdOrCtrl+,']
].map(([id,label,menu,key])=>({id,label,menu,key}));
const byId=new Map(COMMANDS.map(c=>[c.id,c]));
// Safari's and Chrome's other keys for the next and previous tab, kept alongside ⌃Tab and ⌃⇧Tab.
const TAB_ALIASES=['CmdOrCtrl+Shift+]','CmdOrCtrl+Shift+['];
// Keys Prism reserves and a person can't take: quitting, hiding, closing the window, the spaces (⌃1…⌃9), the tabs (⌘1…⌘9
// as in Safari and Chrome, ⌘9 being the last), undo and the editing keys every text field needs.
const RESERVED=['CmdOrCtrl+Q','CmdOrCtrl+H','CmdOrCtrl+Alt+H','CmdOrCtrl+M','CmdOrCtrl+Shift+W','CmdOrCtrl+Z','CmdOrCtrl+Shift+Z','CmdOrCtrl+X','CmdOrCtrl+C','CmdOrCtrl+V','CmdOrCtrl+A','CmdOrCtrl+Alt+Shift+V','CmdOrCtrl+Plus','CmdOrCtrl+=','CmdOrCtrl+-','CmdOrCtrl+0','Control+Z',...Array.from({length:9},(_,i)=>'Control+'+(i+1)),...Array.from({length:9},(_,i)=>'CmdOrCtrl+'+(i+1)),...TAB_ALIASES];
// F6 and ⇧F6 move the keyboard between the page and Prism's controls (main.cjs), as in Chrome and Firefox.
RESERVED.push('F6','Shift+F6');
// KeyboardEvent.code → the key's name in an accelerator. code is the key's place on the keyboard, so ⌥ (which turns R into
// ®) and other layouts still give the right letter.
const CODES={BracketLeft:'[',BracketRight:']',Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:"'",Backquote:'`',Minus:'-',Equal:'=',Backslash:'\\',Space:'Space',Enter:'Return',Tab:'Tab',Backspace:'Backspace',Delete:'Delete',ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right',Home:'Home',End:'End',PageUp:'PageUp',PageDown:'PageDown'};
function keyOfCode(code){code=String(code||'');if(/^Key[A-Z]$/.test(code))return code.slice(3);if(/^Digit[0-9]$/.test(code))return code.slice(5);if(/^F([1-9]|1[0-9]|20)$/.test(code))return code;return CODES[code]||'';}
const KEYS=new Set([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',...Object.values(CODES),...Array.from({length:20},(_,i)=>'F'+(i+1)),'Plus']);
const MODS=['CmdOrCtrl','Control','Alt','Shift'];
// One spelling per shortcut: modifiers in a fixed order, then the key. Anything else is not a shortcut ('' back).
function parse(accel){const parts=String(accel||'').split('+');if(accel&&/\+\+$/.test(accel))parts.splice(-2,2,'Plus');const key=parts.pop(),mods=new Set();
 for(const p of parts){const m={Cmd:'CmdOrCtrl',Command:'CmdOrCtrl',CommandOrControl:'CmdOrCtrl',CmdOrCtrl:'CmdOrCtrl',Ctrl:'Control',Control:'Control',Alt:'Alt',Option:'Alt',Shift:'Shift'}[p];if(!m)return null;mods.add(m);}
 const k=key&&key.length===1?key.toUpperCase():key;if(!KEYS.has(k))return null;return {mods,key:k};}
function normalizeAccel(accel){const p=parse(accel);if(!p)return '';const out=MODS.filter(m=>p.mods.has(m));
 // A shortcut needs ⌘ or ⌃, unless it is a function key: a bare letter would fire while typing in a page.
 if(!p.mods.has('CmdOrCtrl')&&!p.mods.has('Control')&&!/^F\d+$/.test(p.key))return '';return [...out,p.key].join('+');}
function normalize(saved){const out={};if(!saved||typeof saved!=='object')return out;for(const [id,v] of Object.entries(saved)){const c=byId.get(id);if(!c||typeof v!=='string')continue;const a=v===''?'':normalizeAccel(v);if(v!==''&&!a)continue;if(a&&RESERVED.includes(a))continue;if(a!==c.key)out[id]=a;}
 // A key the person chose wins over a default that came later (0.1 Beta moved ⇧⌘N, ⌘J, ⌥⌘S…): the command whose new
 // default is that key starts with none, so two commands never share one and nobody's own key stops working.
 const own=new Set(Object.values(out).filter(Boolean));for(const c of COMMANDS)if(!Object.prototype.hasOwnProperty.call(out,c.id)&&c.key&&own.has(c.key))out[c.id]='';
 return out;}
// The key for a command now: the person's own, else the default ('' = none).
function accelerator(saved,id){const c=byId.get(id);if(!c)return '';return saved&&Object.prototype.hasOwnProperty.call(saved,id)?saved[id]:c.key;}
function current(saved){return Object.fromEntries(COMMANDS.map(c=>[c.id,accelerator(saved,c.id)]));}
// Which other command already uses this key, if any (the Settings pane offers to swap).
function conflict(saved,id,accel){const a=normalizeAccel(accel);if(!a)return null;if(RESERVED.includes(a))return 'reserved';for(const c of COMMANDS)if(c.id!==id&&accelerator(saved,c.id)===a)return c.id;return null;}
// Sets id to accel; a command that had the same key loses it, so two commands never share one.
function assign(saved,id,accel){if(!byId.has(id))return normalize(saved);const next={...(saved||{})},a=accel===''?'':normalizeAccel(accel);if(accel!==''&&!a)return normalize(saved);const other=conflict(saved,id,a);if(other==='reserved')return normalize(saved);if(other)next[other]='';next[id]=a;return normalize(next);}
// Back to the default; a command that had taken that key gives it up, as with assign.
function reset(saved,id){if(!id)return {};const next={...(saved||{})},c=byId.get(id);delete next[id];if(c?.key)for(const [other,v] of Object.entries(next))if(v===c.key)next[other]='';return normalize(next);}
// A key press (KeyboardEvent or Electron's before-input-event) as an accelerator, on this platform.
// Punctuation follows the character the layout types, as macOS menus do (0.1 Beta): on a Turkish Q keyboard the key
// marked "," sits where US keyboards have "\\", so ⌘, must be read from the character, not the key's place. A key that
// types a letter of its own (ğ, ü, ö on Turkish Q) counts as the US key in its place, the way macOS falls back for menu
// keys, so ⌘ğ ⌘ü go back and forward and ⇧⌘ğ ⇧⌘ü change tabs without ⌥. Letters and digits keep the key's place (⌥
// turns R into ®). Shifted US symbols count as their key (⇧⌘} is ⇧⌘]).
const PUNCT=new Set(['[',']',',','.','/',';',"'",'`','-','=','\\']),SHIFTED={'{':'[','}':']','<':',','>':'.','?':'/',':':';','"':"'",'~':'`','_':'-','+':'=','|':'\\'};
// True when a key typed a letter of its own where US keyboards have punctuation (ğ on Turkish Q, ü on German): no page or
// text field means ⌘ğ, so Prism can take it for the US key's command even where pages normally go first.
function layoutFallback(e){const placed=keyOfCode(e.code),typed=String(e.key||'');return typed.length===1&&PUNCT.has(placed)&&!PUNCT.has(typed)&&!SHIFTED[typed]&&/\p{L}/u.test(typed)&&!/^[a-z]$/i.test(typed);}
function keyOfEvent(e){const placed=keyOfCode(e.code),typed=String(e.key||'');if(typed.length!==1)return placed;
 const ch=PUNCT.has(typed)?typed:(e.shiftKey??e.shift)&&SHIFTED[typed]||'';if(ch)return ch;
 // Latin letters are the letter on the key (⌘Z is ⌘Z on German and French keyboards, where Z and Y or A and Q swap places).
 // ⌥ makes symbols (⌥R is ®) and other scripts type their own letters: those keep the key's place, as macOS does.
 return /^[a-z]$/i.test(typed)&&/^[A-Z]$/.test(placed)?typed.toUpperCase():placed;}
function fromEvent(e,mac=true){const key=keyOfEvent(e);if(!key)return '';const meta=e.metaKey??e.meta,ctrl=e.ctrlKey??e.control,alt=e.altKey??e.alt,shift=e.shiftKey??e.shift;const mods=[];
 if(mac?meta:ctrl)mods.push('CmdOrCtrl');if(mac&&ctrl)mods.push('Control');if(alt)mods.push('Alt');if(shift)mods.push('Shift');return normalizeAccel([...mods,key].join('+'));}
// Which command a key press in a page means, among the commands given (ids), or null.
// Off the Mac ⌃ is ⌘'s key, so a shortcut written with Control (⌃Tab, ⌃⇧C) is pressed the same way as CmdOrCtrl.
function onPlatform(accel,mac){return mac||!accel||/(^|\+)CmdOrCtrl\+/.test(accel)?accel:accel.replace(/(^|\+)Control\+/,'$1CmdOrCtrl+');}
function match(saved,input,ids,mac=true){const a=fromEvent(input,mac);if(!a)return null;for(const id of ids)if(onPlatform(accelerator(saved,id),mac)===a)return id;return null;}
// ⌘⇧K as macOS writes it (and Ctrl+Shift+K elsewhere).
// The keyboard's own layout (code → character, from navigator.keyboard.getLayoutMap()), so a key is shown as it is printed
// on this keyboard: ⌘[ is ⌘Ğ on Turkish Q and ⌘Ü on German, where "[" needs ⌥. Punctuation the layout types directly
// (⌘, everywhere) is shown as is. Set again whenever the layout changes; without one, US names are shown.
let layout=null;const US_CODE=Object.fromEntries(Object.entries(CODES).filter(([,v])=>PUNCT.has(v)).map(([c,v])=>[v,c]));
function setLayout(map){layout=map&&typeof map==='object'?Object.fromEntries(Object.entries(map).filter(([k,v])=>typeof k==='string'&&typeof v==='string'&&v.length===1)):null;return !!layout;}
function printed(key){if(!layout||!PUNCT.has(key))return key;const chars=new Set(Object.values(layout));if(chars.has(key))return key;const own=layout[US_CODE[key]];return own&&/\p{L}/u.test(own)&&!/^[a-z]$/i.test(own)?own.toLocaleUpperCase('tr'):key;}
function display(accel,mac=true){const p=parse(accel);if(!p)return '';const names={Up:'↑',Down:'↓',Left:'←',Right:'→',Return:'↩',Tab:'⇥',Backspace:'⌫',Delete:'⌦',Space:'Space',Plus:'+'};const key=names[p.key]||printed(p.key);
 if(mac)return (p.mods.has('Control')?'⌃':'')+(p.mods.has('Alt')?'⌥':'')+(p.mods.has('Shift')?'⇧':'')+(p.mods.has('CmdOrCtrl')?'⌘':'')+key;
 return [...(p.mods.has('CmdOrCtrl')||p.mods.has('Control')?['Ctrl']:[]),...(p.mods.has('Alt')?['Alt']:[]),...(p.mods.has('Shift')?['Shift']:[]),key].join('+');}
// What a key chip shows: a command id becomes the person's key for it ('' if they cleared it), anything else (⇧ click,
// ⌃ 1–9) is shown as written.
function label(saved,k,mac=true){return byId.has(k)?display(accelerator(saved,k),mac):k;}
const api={COMMANDS,RESERVED,TAB_ALIASES,label,keyOfEvent,layoutFallback,setLayout,normalize,normalizeAccel,accelerator,current,conflict,assign,reset,fromEvent,match,display,keyOfCode};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else{root.prismShortcutKeys=api;
 // In a window: read the keyboard's layout now and whenever Prism comes forward (the layout may have changed meanwhile),
 // and tell the page to redraw key chips when it did.
 const read=()=>root.navigator?.keyboard?.getLayoutMap?.().then(m=>{const next=JSON.stringify([...m]);if(next===read.last)return;read.last=next;setLayout(Object.fromEntries(m));root.dispatchEvent?.(new Event('prism-keyboard-layout'));}).catch(()=>{});
 read();root.addEventListener?.('focus',read);root.navigator?.keyboard?.addEventListener?.('layoutchange',read);}
})(globalThis);
