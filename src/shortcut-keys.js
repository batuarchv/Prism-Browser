// Changeable keyboard shortcuts (0.70, Settings → General → Keyboard). One list of the menu commands a person can
// rebind, their default keys, and the helpers both sides need: main.cjs builds the menu and matches keys pressed in
// pages with it, the Settings pane turns a key press into an accelerator and shows it as ⌘⇧K. Saved as
// settings.shortcuts = {commandId: accelerator, or '' for no shortcut}; only changed commands are stored.
(function(root){
const COMMANDS=[
 // [id, label (as in the menu), menu, default accelerator]
 ['new-tab','New tab','File','CmdOrCtrl+K'],
 ['beam','Beam','View','CmdOrCtrl+T'],
 ['lens-window','New Lens Window','File','CmdOrCtrl+Alt+N'],
 ['board','Open Board','File','CmdOrCtrl+Alt+B'],
 ['close-tab','Close tab','File','CmdOrCtrl+W'],
 ['reopen-tab','Reopen closed tab','File','CmdOrCtrl+Shift+T'],
 ['tidy','Tidy Tabs','File','CmdOrCtrl+Alt+K'],
 ['keep-awake','Never Sleep This Tab','File','CmdOrCtrl+Alt+A'],
 ['save-page','Save Page As…','File','CmdOrCtrl+S'],
 ['screenshot-full','Full-Page Screenshot','File','CmdOrCtrl+Shift+S'],
 ['screenshot-visible','Screenshot of Visible Area','File',''],
 ['page-note','Page Note…','File','CmdOrCtrl+Shift+E'],
 ['save-media','Download Video or MP3…','File','CmdOrCtrl+Shift+M'],
 ['save-image','Save Image…','File','CmdOrCtrl+Shift+N'],
 ['print','Print…','File','CmdOrCtrl+P'],
 ['copy-link','Copy page link','Edit','Control+Shift+C'],
 ['bookmark','Bookmark this page','Bookmarks','CmdOrCtrl+D'],
 ['address','Address bar','View','CmdOrCtrl+L'],
 ['find','Find in page','View','CmdOrCtrl+F'],
 ['reload','Reload page','View','CmdOrCtrl+R'],
 ['hard-reload','Reload without cache','View','CmdOrCtrl+Shift+R'],
 ['reader','Show Reader','View','CmdOrCtrl+Alt+R'],
 ['clear-view','Clear view','View','CmdOrCtrl+Alt+S'],
 ['web-panel','Show or Hide Web Panel','View',''],
 ['focus','Focus','View','CmdOrCtrl+Alt+F'],
 ['tempo','Find Tempo and Key','View',''],
 ['inspect','Inspect page','View','CmdOrCtrl+Alt+I'],
 // Design tools (0.70, design-tools.cjs): ⌃⌘C, ⌃⌘T and ⌥⇧⌘N by default.
 ['pick-color','Pick Color','View','CmdOrCtrl+Control+C'],
 ['inspect-fonts','Inspect Fonts','View','CmdOrCtrl+Control+T'],
 ['all-images','All Images on This Page…','View','CmdOrCtrl+Alt+Shift+N'],
 ['mockup','Mockup Overlay','View',''],
 ['device-preview','Device Preview','View',''],
 ['design-kit','Colors & Fonts…','View',''],
 ['back','Back','History','CmdOrCtrl+['],
 ['forward','Forward','History','CmdOrCtrl+]'],
 ['history','Show All History','History','CmdOrCtrl+Y'],
 ['downloads','Show downloads','Downloads','CmdOrCtrl+J'],
 ['settings','Settings…','Prism','CmdOrCtrl+,']
].map(([id,label,menu,key])=>({id,label,menu,key}));
const byId=new Map(COMMANDS.map(c=>[c.id,c]));
// Keys Prism reserves and a person can't take: quitting, hiding, closing the window, the spaces (⌃1…⌃9), undo and the
// editing keys every text field needs.
const RESERVED=['CmdOrCtrl+Q','CmdOrCtrl+H','CmdOrCtrl+Alt+H','CmdOrCtrl+M','CmdOrCtrl+Shift+W','CmdOrCtrl+Z','CmdOrCtrl+Shift+Z','CmdOrCtrl+X','CmdOrCtrl+C','CmdOrCtrl+V','CmdOrCtrl+A','CmdOrCtrl+Alt+Shift+V','CmdOrCtrl+Plus','CmdOrCtrl+=','CmdOrCtrl+-','CmdOrCtrl+0','Control+Z',...Array.from({length:9},(_,i)=>'Control+'+(i+1))];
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
function normalize(saved){const out={};if(!saved||typeof saved!=='object')return out;for(const [id,v] of Object.entries(saved)){const c=byId.get(id);if(!c||typeof v!=='string')continue;const a=v===''?'':normalizeAccel(v);if(v!==''&&!a)continue;if(a&&RESERVED.includes(a))continue;if(a!==c.key)out[id]=a;}return out;}
// The key for a command now: the person's own, else the default ('' = none).
function accelerator(saved,id){const c=byId.get(id);if(!c)return '';return saved&&Object.prototype.hasOwnProperty.call(saved,id)?saved[id]:c.key;}
function current(saved){return Object.fromEntries(COMMANDS.map(c=>[c.id,accelerator(saved,c.id)]));}
// Which other command already uses this key, if any (the Settings pane offers to swap).
function conflict(saved,id,accel){const a=normalizeAccel(accel);if(!a)return null;if(RESERVED.includes(a))return 'reserved';for(const c of COMMANDS)if(c.id!==id&&accelerator(saved,c.id)===a)return c.id;return null;}
// Sets id to accel; a command that had the same key loses it, so two commands never share one.
function assign(saved,id,accel){if(!byId.has(id))return normalize(saved);const next={...(saved||{})},a=accel===''?'':normalizeAccel(accel);if(accel!==''&&!a)return normalize(saved);const other=conflict(saved,id,a);if(other==='reserved')return normalize(saved);if(other)next[other]='';next[id]=a;return normalize(next);}
function reset(saved,id){const next={...(saved||{})};if(id)delete next[id];else return {};return normalize(next);}
// A key press (KeyboardEvent or Electron's before-input-event) as an accelerator, on this platform.
function fromEvent(e,mac=true){const key=keyOfCode(e.code);if(!key)return '';const meta=e.metaKey??e.meta,ctrl=e.ctrlKey??e.control,alt=e.altKey??e.alt,shift=e.shiftKey??e.shift;const mods=[];
 if(mac?meta:ctrl)mods.push('CmdOrCtrl');if(mac&&ctrl)mods.push('Control');if(alt)mods.push('Alt');if(shift)mods.push('Shift');return normalizeAccel([...mods,key].join('+'));}
// Which command a key press in a page means, among the commands given (ids), or null.
function match(saved,input,ids,mac=true){const a=fromEvent(input,mac);if(!a)return null;for(const id of ids)if(accelerator(saved,id)===a)return id;return null;}
// ⌘⇧K as macOS writes it (and Ctrl+Shift+K elsewhere).
function display(accel,mac=true){const p=parse(accel);if(!p)return '';const names={Up:'↑',Down:'↓',Left:'←',Right:'→',Return:'↩',Tab:'⇥',Backspace:'⌫',Delete:'⌦',Space:'Space',Plus:'+'};const key=names[p.key]||p.key;
 if(mac)return (p.mods.has('Control')?'⌃':'')+(p.mods.has('Alt')?'⌥':'')+(p.mods.has('Shift')?'⇧':'')+(p.mods.has('CmdOrCtrl')?'⌘':'')+key;
 return [...(p.mods.has('CmdOrCtrl')||p.mods.has('Control')?['Ctrl']:[]),...(p.mods.has('Alt')?['Alt']:[]),...(p.mods.has('Shift')?['Shift']:[]),key].join('+');}
const api={COMMANDS,RESERVED,normalize,normalizeAccel,accelerator,current,conflict,assign,reset,fromEvent,match,display,keyOfCode};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.prismShortcutKeys=api;
})(globalThis);
