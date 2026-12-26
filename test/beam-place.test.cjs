// Beam 0.70.2: centred in the Prism window (Beam at its fullest sits in the middle), the field stays put as it grows,
// it follows the window while open, and on the Mac it has no system shadow or corner mask (their rim was square).
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {createCommandBar,FIELD}=require('../src/command-bar.cjs');
function setup(){const made=[];let registered=null;
 class FakeWindow extends EventEmitter{constructor(o){super();this.options=o;this.b={x:o.x,y:o.y,width:o.width,height:o.height};this.webContents=new EventEmitter();this.webContents.isDestroyed=()=>false;this.webContents.focus=()=>{};made.push(this);}
  loadFile(){return Promise.resolve();}isDestroyed(){return false;}setBounds(b){this.b={...b};}getBounds(){return {...this.b};}show(){}focus(){}hide(){}isFocused(){return true;}destroy(){}}
 const parent=new EventEmitter();parent.box={x:100,y:50,width:1200,height:900};parent.isDestroyed=()=>false;parent.getContentBounds=()=>({...parent.box});
 const bar=createCommandBar({BrowserWindow:FakeWindow,parent:()=>parent,surfaces:{preload:'',page:x=>x,register:(wc,h)=>{registered=h;},send:()=>{}},entries:()=>[],run:()=>{},look:()=>({})});
 return {bar,made,parent,size:h=>registered.command('size',{height:h})};}
test('Beam opens centred across and placed so its fullest size is in the middle',async()=>{const {bar,made}=setup();await bar.open();const b=made[0].b;
 assert.equal(b.x,100+(1200-640)/2);assert.equal(b.height,FIELD);const full=FIELD+390;assert.equal(b.y,50+Math.round((900-full)/2));});
test('the field stays put while results grow, and Beam follows the window',async()=>{const {bar,made,parent,size}=setup();await bar.open();const top=made[0].b.y;
 size(420);assert.equal(made[0].b.y,top);assert.equal(made[0].b.height,420);
 parent.box={x:300,y:80,width:1000,height:700};parent.emit('move');assert.equal(made[0].b.x,300+(1000-640)/2);assert.equal(made[0].b.height,420,'keeps its size');
 bar.hide();parent.box={x:0,y:0,width:1400,height:900};parent.emit('resize');assert.equal(made[0].b.x,300+(1000-640)/2,'closed Beam does not move');});
test('on the Mac Beam has no system shadow or corner mask',()=>{const {made,bar}=setup();return bar.open().then(()=>{const o=made[0].options;
 if(process.platform==='darwin'){assert.equal(o.hasShadow,false);assert.equal(o.roundedCorners,false);}else{assert.equal(o.hasShadow,true);}});});
test('Beam clears its page canvas after load and at each open (batu\'s Mac: the canvas was painted black)',()=>{const src=require('node:fs').readFileSync(require.resolve('../src/command-bar.cjs'),'utf8');
 assert.match(src,/setBackgroundColor\('#00000000'\)/);assert.match(src,/contentView\?\.setBackgroundColor\?\.\('#00000000'\)/);assert.match(src,/loadFile\(surfaces\.page\('command-bar\.html'\)\)\.then\(clear\)/);assert.match(src,/record\.clear\?\.\(\)/);});
