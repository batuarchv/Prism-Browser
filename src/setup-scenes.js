// The moving pictures in setup's small Prism (onboarding.js): one short scene for every feature a setup can point out
// (setup-presets.js FEATURES), and one each for the pages after it. Plain shapes on a 264 x 200 stage, moved with
// transform and opacity by Web Animations, one timeline of LEN ms per scene. Nothing here is a control or says anything
// a screen reader needs: the feature's own line stands under the stage. With Reduce Motion each scene is a still.
(function(root){
 const LEN=4600,STILL=.66,EASE='cubic-bezier(.2,.85,.25,1)',W=264;
 // Six small pictures (hills, sun, arch, petals, waves, blocks), so boards and pages have something worth saving.
 const svg=body=>`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60' preserveAspectRatio='xMidYMid slice'>${body}</svg>`)}")`;
 const PICS=["<rect width='60' height='60' fill='#cfe3f3'/><circle cx='42' cy='19' r='8' fill='#fff6df'/><path d='M0 46 18 25l13 15 9-9 20 21v8H0z' fill='#4f7ea3'/><path d='M0 54q16-12 32-4t28-4v14H0z' fill='#2b4f70'/>",
  "<rect width='60' height='60' fill='#f6c9a0'/><circle cx='30' cy='34' r='15' fill='#e2603b'/><path d='M0 42h60v18H0z' fill='#8d3b3a'/><path d='M12 47h36M18 52h24' stroke='#e2603b' stroke-width='2'/>",
  "<rect width='60' height='60' fill='#efe7da'/><path d='M14 60V32a16 16 0 0 1 32 0v28z' fill='#b9674a'/><path d='M22 60V34a8 8 0 0 1 16 0v26z' fill='#5b2f27'/>",
  "<rect width='60' height='60' fill='#dcd3ee'/><g fill='#8462b5'><ellipse cx='30' cy='17' rx='7' ry='12'/><ellipse cx='30' cy='43' rx='7' ry='12'/><ellipse cx='17' cy='30' rx='12' ry='7'/><ellipse cx='43' cy='30' rx='12' ry='7'/></g><circle cx='30' cy='30' r='7' fill='#f3c65f'/>",
  "<rect width='60' height='60' fill='#174a57'/><g fill='none' stroke='#8fd0cc' stroke-width='3'><path d='M-4 18q9-9 17 0t17 0 17 0 17 0M-4 31q9-9 17 0t17 0 17 0 17 0M-4 44q9-9 17 0t17 0 17 0 17 0'/></g>",
  "<rect width='60' height='60' fill='#e6ebe0'/><path d='M8 8h20v44H8z' fill='#5e7d56'/><path d='M32 8h20v20H32z' fill='#d6a545'/><circle cx='42' cy='42' r='10' fill='#24382a'/>"].map(svg);
 const CURSOR="<svg viewBox='0 0 24 24'><path d='M5 2.5v17l4.6-4.3 3 6.6 3-1.4-3-6.4h6.2z' fill='#111' stroke='#fff' stroke-width='1.6' stroke-linejoin='round'/></svg>";
 // stage: the element to draw in. ctx: {t, icon, site(i) -> icon address, word, engine}.
 function board(stage,ctx){const anims=[];
  const el=(cls,box=[],text='',parent=stage)=>{const n=document.createElement('i');n.className=cls.split(' ').map(c=>'sc-'+c).join(' ');const [x,y,w,h]=box;if(x!=null)n.style.left=x+'px';if(y!=null)n.style.top=y+'px';if(w!=null)n.style.width=w+'px';if(h!=null)n.style.height=h+'px';if(text)n.textContent=text;parent.append(n);return n;};
  // go(node,[ms,props],...): the node's whole life in the scene, eased between the given moments.
  const go=(n,...frames)=>{const list=frames.map(([at,props])=>({...props,offset:Math.min(1,at/LEN),easing:EASE}));if(list[0].offset>0)list.unshift({...list[0],offset:0});if(list.at(-1).offset<1)list.push({...list.at(-1),offset:1});anims.push(n.animate(list,{duration:LEN,fill:'both'}));return n;};
  const rise=(n,at=0,dy=12)=>go(n,[at,{opacity:0,transform:`translateY(${dy}px)`}],[at+480,{opacity:1,transform:'none'}]);
  const pop=(n,at=0,from=.6)=>go(n,[at,{opacity:0,transform:`scale(${from})`}],[at+460,{opacity:1,transform:'none'}]);
  const pic=(i,box,parent)=>{const n=el('pic',box,'',parent);n.style.backgroundImage=PICS[i%PICS.length];return n;};
  const glyph=(name,box,parent,cls='glyph')=>{const n=el(cls,box,'',parent);n.append(ctx.icon(name));return n;};
  const cursor=(...frames)=>{const n=el('cursor',[0,0]);n.innerHTML=CURSOR;return go(n,...frames.map(([at,x,y,o=1,s=1])=>[at,{transform:`translate(${x}px,${y}px) scale(${s})`,opacity:o}]));};
  const page=(box=[32,18,200,164])=>el('card',box);
  const lines=(box,widths,parent,step=11,h=5)=>widths.map((w,i)=>el('line',[box[0],box[1]+i*step,w,h],'',parent));
  const type=(text,box,from,step=70,parent)=>{const n=el('type',box,'',parent);[...text].forEach((ch,i)=>{const c=document.createElement('span');c.textContent=ch;n.append(c);const at=from+i*step;anims.push(c.animate([{opacity:0,offset:0},{opacity:0,offset:at/LEN},{opacity:1,offset:Math.min(1,(at+30)/LEN)},{opacity:1,offset:1}],{duration:LEN,fill:'both'}));});return n;};
  return {el,go,rise,pop,pic,glyph,cursor,page,lines,type,anims,ctx};}
 const T=(x,y,r=0,s=1)=>`translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`;

 const SCENES={
  // Pictures, a colour and a letter fall onto one board.
  boards({el,go,pic}){const at=[[22,20,84,66,0,-4],[118,14,64,84,1,3],[192,30,54,54,3,-3],[34,98,60,80,2,3],[106,110,92,64,4,-2]];
   at.forEach(([x,y,w,h,p,r],i)=>go(pic(p,[x,y,w,h]),[i*170,{opacity:0,transform:T(0,-46,r*4,1.12)}],[i*170+620,{opacity:1,transform:T(0,0,r)}],[2700,{transform:T(0,0,r)}],[3300,{transform:T(0,0,0)}]));
   go(el('chip-color',[208,102,38,38]),[1000,{opacity:0,transform:'scale(.4)'}],[1480,{opacity:1,transform:'none'}]);go(el('glass type-card',[204,146,46,36],'Aa'),[1180,{opacity:0,transform:'scale(.4)'}],[1660,{opacity:1,transform:'none'}]);},
  // A loupe crosses a picture and hands over the colour under it.
  'pick-color'({el,go,pic,cursor}){pic(1,[30,20,204,124]);const loupe=el('loupe',[0,0,58,58]),inner=el('loupe-in',[0,0,58,58],'',loupe);
   const stops=[[200,176,22,'#f6c9a0'],[1100,150,30,'#f6c9a0'],[1700,104,62,'#e2603b'],[2500,104,62,'#e2603b']];go(loupe,...stops.map(([at,x,y])=>[at,{transform:T(x,y),opacity:1}]),[2900,{transform:T(104,62,0,.86),opacity:1}],[3200,{transform:T(104,62),opacity:1}]);go(inner,...stops.map(([at,,,c])=>[at,{backgroundColor:c}]));
   const chip=el('glass pill',[73,156,118,32]),dot=el('dot',[8,7,18,18],'',chip);dot.style.background='#e2603b';el('mono',[36,9],'#E2603B',chip);go(chip,[2700,{opacity:0,transform:'translateY(-22px) scale(.8)'}],[3200,{opacity:1,transform:'none'}]);},
  // Pointing at a heading names its typeface.
  'inspect-fonts'({el,go,cursor,page,lines,rise}){const p=page();const big=el('big',[18,16],'Aa',p);lines([18,102],[164,150,96],p);const box=el('mark',[10,14,104,72],'',p);go(box,[1100,{opacity:0,transform:'scale(1.12)'}],[1500,{opacity:1,transform:'none'}]);
   const tag=el('glass pill',[128,92,112,34]);el('word',[14,9],'Prism Sans',tag);go(tag,[1300,{opacity:0,transform:'translateY(10px) scale(.9)'}],[1800,{opacity:1,transform:'none'}]);go(big,[1900,{fontStretch:'100%',fontWeight:520}],[2700,{fontStretch:'200%',fontWeight:700}]);cursor([0,214,176,0],[300,206,170],[1200,112,72],[4000,112,72]);},
  // The pictures on a page leave it and line up.
  'all-images'({el,go,pic,page,lines}){const p=page([32,8,200,184]);const l=[...lines([14,74],[80,72,60],p),...lines([110,20],[76,66,70],p),...lines([14,160],[170],p)];for(const x of l)go(x,[900,{opacity:1}],[1400,{opacity:0}]);go(p,[900,{opacity:1}],[1500,{opacity:0}]);
   const from=[[46,20,80,54,0],[142,64,76,50,1],[46,118,66,44,3],[122,124,96,38,4],[178,20,40,38,2],[150,24,24,30,5]];from.forEach(([x,y,w,h,i],n)=>{const tx=30+(n%3)*70,ty=22+(n/3|0)*80,e=pic(i,[tx,ty,64,72]);go(e,[0,{opacity:n<4?1:0,transform:`translate(${x-tx}px,${y-ty}px) scale(${w/64},${h/72})`}],[1000+n*70,{opacity:n<4?1:0,transform:`translate(${x-tx}px,${y-ty}px) scale(${w/64},${h/72})`}],[1750+n*70,{opacity:1,transform:'none'}]);});},
  // One page, three screens.
  'device-preview'({el,go,pic}){[[16,30,142,104,0],[150,58,64,92,260],[212,92,36,72,480]].forEach(([x,y,w,h,at],i)=>{const d=el('card device',[x,y,w,h]);pic(0,[7,7,w-14,h*.44],d);[.8,.62,.7].slice(0,i<2?3:2).forEach((k,j)=>el('line',[7,h*.44+15+j*10,(w-14)*k,4],'',d));
    go(d,[at,{opacity:0,transform:i?`translateX(${-60*i}px) scale(.8)`:'translateY(16px)'}],[at+640,{opacity:1,transform:'none'}],[2500,{transform:'none'}],[3300,{transform:`translateY(-4px)`}]);});},
  // The outline of what the pointer is over, with its size.
  inspect({el,go,cursor,page,pic,lines}){const p=page();pic(4,[14,14,80,60],p);lines([106,20],[78,64,72],p);el('btn',[106,58,54,18],'',p);lines([14,92],[172,160,168,120],p);
   const box=el('mark',[0,0,100,60]),tag=el('glass pill small',[0,0,72,22]);el('mono',[10,5],'80 × 60',tag);const s=[[500,46,32,.8,1],[1700,46,32,.8,1],[2300,138,76,.54,.3],[4000,138,76,.54,.3]];go(box,[200,{opacity:0,transform:'translate(46px,32px) scale(.8,1)'}],...s.map(([at,x,y,a,b])=>[at,{opacity:1,transform:`translate(${x}px,${y}px) scale(${a},${b})`}]));
   go(tag,[500,{opacity:0,transform:'translate(46px,104px)'}],[900,{opacity:1,transform:'translate(46px,98px)'}],[1700,{opacity:1,transform:'translate(46px,98px)'}],[2300,{opacity:0,transform:'translate(138px,100px)'}]);cursor([0,214,170,0],[500,96,66],[1700,96,66],[2300,166,84],[4000,166,84]);},
  // Every tab dims; the one at work stays lit.
  'never-sleep'({el,go,glyph,ctx}){[0,1,2,3].map(i=>{const r=el('row'+(i===1?' lit':''),[42,24+i*39,180,32]);const s=el('site',[8,7,18,18],'',r);s.style.backgroundImage=`url("${ctx.site(i)}")`;el('line',[36,13,[86,96,70,78][i],6],'',r);if(i!==1)go(r,[700+i*160,{opacity:1}],[1500+i*160,{opacity:.34}]);else{const b=glyph('check',[152,7,18,18],r);go(b,[1500,{opacity:0,transform:'scale(.4)'}],[1950,{opacity:1,transform:'none'}]);const bar=el('bar',[36,24,96,2],'',r);go(bar,[200,{transform:'scaleX(0)'}],[4000,{transform:'scaleX(1)'}]);}return r;});},
  // A link opens above the page, and the page stays.
  lens({el,go,cursor,page,pic,lines}){const p=page([18,14,228,172]);lines([18,20],[190,176,184,120,188,170,182,150,186,110],p,14);const link=el('line link',[18,62,64,5],'',p);go(p,[1300,{opacity:1,transform:'none'}],[1900,{opacity:.45,transform:'scale(.96)'}]);
   const c=el('card float',[52,34,160,134]);pic(3,[8,8,144,70],c);lines([10,90],[120,132,84],c);go(c,[1200,{opacity:0,transform:'translate(-44px,-22px) scale(.2)'}],[1900,{opacity:1,transform:'none'}]);cursor([0,206,170,0],[1000,76,78],[1200,76,78,1,.86],[1350,76,78],[2200,120,176,0]);},
  // A page folds into a row of the list.
  'reading-list'({el,go,pic,glyph}){[0,1,2].forEach(i=>{const r=el('row',[36,18+i*56,192,48]);const im=pic([3,0,2][i],[7,7,44,34],r);el('line',[62,14,[96,84,104][i],6],'',r);el('line soft',[62,28,[60,72,48][i],5],'',r);const b=glyph('star',[164,14,18,18],r);go(r,[i*620,{opacity:0,transform:'translateY(-14px) scale(1.12,1.9)'}],[i*620+640,{opacity:1,transform:'none'}]);go(b,[i*620+500,{opacity:0,transform:'translateY(-10px)'}],[i*620+900,{opacity:1,transform:'none'}]);});},
  // Everything that is not the article goes away.
  reader({el,go,page,pic,lines}){const p=page([24,8,216,184]);const junk=[pic(1,[12,10,192,34],p),pic(5,[146,54,58,58],p),pic(0,[146,120,58,52],p)];junk.forEach((j,i)=>go(j,[900+i*140,{opacity:1,transform:'none'}],[1450+i*140,{opacity:0,transform:'scale(.9)'}]));
   go(el('head',[12,56,92,9],'',p),[1500,{transform:'none'}],[2200,{transform:T(40,-26,0,1.2)}]);[120,112,118,86,116,104,120,70].forEach((w,i)=>go(el('line',[12,76+i*12,w,5],'',p),[1500+i*40,{transform:'none'}],[2200+i*40,{transform:`translate(${28+w*.12}px,-22px) scaleX(1.24)`}]));},
  // Line by line, the page speaks your language.
  translate({el,go,page,ctx}){const p=page([32,20,200,160]);(ctx.words||[['Bonjour','Hello'],['le monde','world'],['Bienvenue','Welcome']]).forEach(([a,b],i)=>{const y=18+i*44,x=el('speech',[18,y],a,p),z=el('speech',[18,y],b,p);go(x,[900+i*420,{opacity:1,transform:'none'}],[1350+i*420,{opacity:0,transform:'translateY(-14px)'}]);go(z,[1050+i*420,{opacity:0,transform:'translateY(14px)'}],[1550+i*420,{opacity:1,transform:'none'}]);});
   const s=el('beam-line',[0,0,200,2],'',p);go(s,[700,{opacity:0,transform:'translateY(6px)'}],[950,{opacity:1,transform:'translateY(16px)'}],[2350,{opacity:1,transform:'translateY(150px)'}],[2600,{opacity:0,transform:'translateY(158px)'}]);},
  // A note lands beside the line it is about.
  'page-notes'({el,go,page,lines,type,ctx}){const p=page([18,14,190,172]);lines([18,22],[150,140,154,96,148,136,150,110,144],p,16);go(el('hilite',[14,66,104,14],'',p),[500,{opacity:0,transform:'scaleX(0)'}],[1200,{opacity:1,transform:'none'}]);const n=el('note',[142,62,104,84]);go(n,[1200,{opacity:0,transform:T(30,-40,16,.7)}],[1850,{opacity:1,transform:T(0,0,3)}]);[70,78,48].forEach((w,i)=>go(el('ink',[13,20+i*17,w,3],'',n),[1900+i*360,{transform:'scaleX(0)'}],[2300+i*360,{transform:'none'}]));},
  // The light runs down the whole page and leaves one picture of it.
  screenshot({el,go,page,pic,lines}){const p=el('card long',[72,10,120,250]);pic(0,[8,8,104,50],p);lines([8,68],[96,88,98],p);pic(3,[8,106,104,50],p);lines([8,166],[90,98,70],p);pic(5,[8,204,104,40],p);const s=el('beam-line',[58,20,148,2]);
   go(p,[300,{transform:'none'}],[2300,{transform:'translateY(-66px)'}],[2900,{transform:'translate(0,-26px) scale(.66)'}]);go(s,[200,{opacity:0,transform:'none'}],[450,{opacity:1,transform:'none'}],[2200,{opacity:1,transform:'translateY(160px)'}],[2450,{opacity:0,transform:'translateY(166px)'}]);const f=el('flash',[72,10,120,180]);go(f,[2300,{opacity:0}],[2420,{opacity:.7}],[2900,{opacity:0}]);},
  // One thing stays in the light.
  focus({el,go,glyph}){const pos=[[24,22],[104,22],[184,22],[24,112],[104,112],[184,112]];pos.forEach(([x,y],i)=>{const c=el('card',[x,y,58,70]);el('line',[8,46,38,5],'',c);el('line soft',[8,56,26,5],'',c);el('tint',[8,8,42,30],'',c);if(i!==1)go(c,[700+i*70,{opacity:1,transform:'none'}],[1500+i*70,{opacity:.16,transform:'scale(.9)'}]);else go(c,[900,{transform:'none'}],[1800,{transform:'translateY(34px) scale(1.5)'}]);});go(el('ring',[82,42,100,120]),[1500,{opacity:0,transform:'scale(.7)'}],[2200,{opacity:1,transform:'none'}]);},
  // The day as bands of colour.
  spectrum({el,go}){const h=[46,92,124,70,110,58,84],hue=['#5b8def','#7c6cf0','#b46be0','#e7688f','#ef9158','#e3bd4a','#5fb98a'];h.forEach((v,i)=>{const b=el('band',[34+i*29,176-v,21,v]);b.style.background=hue[i];go(b,[i*110,{transform:'scaleY(0)'}],[i*110+800,{transform:'none'}],[2600+i*60,{transform:'none'}],[3300+i*60,{transform:`scaleY(${[1.3,.8,.9,1.4,.7,1.5,1.1][i]})`}]);});},
  // The beat, found.
  tempo({el,go,glyph}){const n=25;for(let i=0;i<n;i++){const v=18+Math.abs(Math.sin(i*1.7)*Math.cos(i*.45))*74,b=el('band wave',[24+i*8.8,84-v/2,5,v]);const k=[];for(let j=0;j<=8;j++)k.push([j*570,{transform:`scaleY(${(.45+.55*Math.abs(Math.sin(i*.9+j*2.1))).toFixed(2)})`}]);go(b,...k);}const c=el('glass pill',[86,144,92,36]);el('num',[16,9],'124 BPM',c);go(c,[1700,{opacity:0,transform:'scale(.7)'}],[2200,{opacity:1,transform:'none'}],[2850,{opacity:1,transform:'scale(1.06)'}],[3400,{opacity:1,transform:'none'}],[3960,{opacity:1,transform:'scale(1.06)'}]);},
  // A site slides in beside the page and stays.
  'web-panels'({el,go,page,pic,lines,ctx}){const p=page([18,18,228,164]);pic(0,[12,12,204,64],p);lines([12,90],[190,176,186,120],p,13);const s=el('card float',[18,18,84,164]),ic=el('site',[10,10,24,24],'',s);ic.style.backgroundImage=`url("${ctx.site(4)}")`;lines([10,48],[62,52,60,40,58,50,62],s,14);go(s,[900,{opacity:0,transform:'translateX(-70px)'}],[1600,{opacity:1,transform:'none'}]);go(p,[900,{transform:'none'}],[1600,{transform:'translateX(48px) scale(.8,1)'}]);},
  // One box: type a little, press Return.
  beam({el,go,type,ctx}){const f=el('glass field',[26,30,212,40]);go(f,[0,{opacity:0,transform:'translateY(-10px) scale(.94)'}],[500,{opacity:1,transform:'none'}]);const word=(ctx.word||'youtube').toLowerCase().slice(0,14);type(word,[18,10],800,85,f);
   [0,1,2].forEach(i=>{const r=el('row'+(i?'':' lit'),[26,80+i*36,212,31]),s=el('site',[9,6,18,18],'',r);s.style.backgroundImage=`url("${ctx.site(i)}")`;el('line',[38,13,[112,86,98][i],6],'',r);go(r,[1100+i*130,{opacity:0,transform:'translateY(10px)'}],[1600+i*130,{opacity:1,transform:'none'}],...(i?[]:[[2900,{opacity:1,transform:'none'}],[3050,{opacity:1,transform:'scale(.97)'}],[3300,{opacity:1,transform:'none'}]]));});},
  // Two rooms, one swipe apart.
  spaces({el,go,pic}){const c=['var(--plan)','#d98a4b'];[0,1].forEach(i=>{const p=el('card',[32,30,200,146]);p.style.setProperty('--plan',c[i]);el('tint',[0,0,200,36],'',p);[0,1,2,3].forEach(j=>pic((j+i*3)%6,[14+j*45,50,36,36],p));[150,120,136].forEach((w,j)=>el('line',[14,102+j*13,w,5],'',p));const x=i?230:0;go(p,[1200,{transform:`translateX(${x}px)`,opacity:i?0:1}],[1900,{transform:i?'none':'translateX(-230px)',opacity:i?1:0}],[3400,{transform:i?'none':'translateX(-230px)',opacity:i?1:0}],[4100,{transform:`translateX(${x}px)`,opacity:i?0:1}]);});},
  // Loose tabs gather into two groups.
  tidy({el,go,ctx}){for(let i=0;i<8;i++){const g=i%2,k=i>>1,x=26+g*110,y=42+k*33,r=el('row small',[x,y,102,26]),s=el('site',[6,5,16,16],'',r);s.style.backgroundImage=`url("${ctx.site(i)}")`;el('line',[30,10,[54,42,60,48][k],5],'',r);const sx=(i*67)%150-x+20,sy=((i*41)%150)-y+12;go(r,[0,{transform:T(sx,sy,(i%5-2)*5)}],[900+i*60,{transform:T(sx,sy,(i%5-2)*5)}],[1650+i*60,{transform:'none'}]);}[0,1].forEach(g=>go(el('head tinted',[26+g*110,26,52,6]),[1900,{opacity:0}],[2300,{opacity:1}]));},
  // Tabs nobody looks at rest, and their memory comes back.
  sleeping({el,go,ctx}){[0,1,2,3].forEach(i=>{const r=el('row',[26,22+i*40,138,33]),s=el('site',[8,8,17,17],'',r);s.style.backgroundImage=`url("${ctx.site(i)}")`;el('line',[34,13,[72,60,80,54][i],6],'',r);if(i)go(r,[600+i*350,{opacity:1}],[1200+i*350,{opacity:.32}]);});const g=el('gauge',[196,24,30,152]),f=el('gauge-in',[0,0,30,152],'',g);go(f,[600,{transform:'translateY(22px)'}],[1500,{transform:'translateY(58px)'}],[2600,{transform:'translateY(108px)'}]);},
  // The ads leave the page; the page closes the gaps.
  shield({el,go,page,lines,glyph}){const p=page([24,8,216,184]);const ads=[el('ad',[12,12,192,32],'',p),el('ad',[140,54,64,60],'',p),el('ad',[12,136,192,34],'',p)];ads.forEach((a,i)=>go(a,[1000+i*260,{opacity:1,transform:'none'}],[1500+i*260,{opacity:0,transform:'scale(.8)'}]));
   const txt=el('group',[12,56,190,80],'',p);[112,104,116,96,110,84].forEach((w,i)=>go(el('line',[0,i*13,w,5],'',txt),[1900+i*30,{transform:'none'}],[2500+i*30,{transform:'scaleX(1.62)'}]));go(txt,[1900,{transform:'none'}],[2500,{transform:'translateY(-36px)'}]);const s=glyph('shield',[150,120,52,52],undefined,'badge');go(s,[600,{opacity:0,transform:'scale(.5)'}],[1050,{opacity:1,transform:'none'}],[2200,{opacity:1,transform:'none'}],[2400,{opacity:1,transform:'scale(1.12)'}],[2800,{opacity:1,transform:'none'}]);},
  // Each password is checked, one after another.
  passwords({el,go,glyph,ctx}){[0,1,2,3].forEach(i=>{const r=el('row',[36,18+i*42,192,35]),s=el('site',[9,8,18,18],'',r);s.style.backgroundImage=`url("${ctx.site(i)}")`;for(let d=0;d<8;d++)el('dot ink-dot',[40+d*11,15,5,5],'',r);const c=glyph('check',[162,8,19,19],r);go(c,[500+i*480,{opacity:0,transform:'scale(.3)'}],[900+i*480,{opacity:1,transform:'none'}]);});const s=el('beam-line',[36,18,192,2]);go(s,[200,{opacity:0,transform:'none'}],[450,{opacity:1,transform:'none'}],[2350,{opacity:1,transform:'translateY(160px)'}],[2600,{opacity:0,transform:'translateY(164px)'}]);},

  // -- The pages after the choice
  // Bookmarks, passwords and history pass through the glass into this Prism's sidebar.
  import({el,go,glyph}){const m=document.createElement('img');m.src='../assets/prism-current-mark.png';m.alt='';m.className='sc-mark-img';el('hold',[82,50,100,100]).append(m);
   ['star','key','history','globe','star','key'].forEach((name,i)=>{const y=[70,116,94,60,104,82][i],c=glyph(name,[0,0,34,34],undefined,'glass-chip'),at=i*560;go(c,[at,{opacity:0,transform:T(258,y,18,.8)}],[at+350,{opacity:1,transform:T(212,y,8)}],[at+850,{opacity:1,transform:T(115,84,0,.62)}],[at+1350,{opacity:1,transform:T(30,y-10,-8,.9)}],[at+1700,{opacity:0,transform:T(-40,y-20,-12,.6)}]);});},
  // The start page, in the colour being chosen.
  start({el,go}){const w=el('start-word',[0,58,W]);[...'prism.'].forEach((ch,i)=>{const s=document.createElement('span');s.textContent=ch;if(ch==='.')s.className='sc-accent';w.append(s);});go(w,[0,{opacity:0,transform:'translateY(10px)'}],[600,{opacity:1,transform:'none'}]);const f=el('glass field',[42,116,180,34]);go(f,[160,{opacity:0,transform:'translateY(10px)'}],[800,{opacity:1,transform:'none'}]);},
  // The chosen engine answers.
  search({el,go,type,ctx}){const f=el('glass field',[26,26,212,40]),s=el('site',[11,10,20,20],'',f);s.style.backgroundImage=`url("${ctx.engine()}")`;s.dataset.engine='';go(f,[0,{opacity:0,transform:'translateY(-8px)'}],[450,{opacity:1,transform:'none'}]);go(el('line typed',[42,17,132,6],'',f),[600,{transform:'scaleX(0)'}],[1700,{transform:'none'}]);
   [0,1,2].forEach(i=>{const r=el('group',[34,86+i*36,196,30]);el('line link',[0,0,[120,96,132][i],6],'',r);el('line soft',[0,13,[186,170,178][i],4],'',r);go(r,[1700+i*140,{opacity:0,transform:'translateY(12px)'}],[2250+i*140,{opacity:1,transform:'none'}]);});}};

 // Plays the scenes of the given keys in turn. Returns {stop, show(i)}; onScene(i) hears which one is on.
 function play(stage,keys,ctx,{onScene=()=>{},reduced=false}={}){keys=keys.filter(k=>SCENES[k]);let at=-1,timer=0,holder=null,stopped=false;
  function show(i){if(stopped||!keys.length)return;clearTimeout(timer);at=(i+keys.length)%keys.length;const old=holder;holder=document.createElement('div');holder.className='sc-stage';holder.dataset.scene=keys[at];stage.append(holder);const b=board(holder,ctx);SCENES[keys[at]](b);
   if(reduced){for(const a of b.anims){a.pause();a.currentTime=LEN*STILL;}old?.remove();}
   else{holder.animate([{opacity:0},{opacity:1}],{duration:260});if(old)old.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.97)'}],{duration:220,fill:'forwards'}).onfinish=()=>old.remove();if(keys.length>1||LOOPS.has(keys[at]))timer=setTimeout(()=>{if(document.visibilityState==='visible')show(at+1);else timer=setTimeout(()=>show(at+1),LEN);},LEN);}
   onScene(at);}
  show(0);return {show,stop(){stopped=true;clearTimeout(timer);holder?.remove();},keys};}
 const LOOPS=new Set(['import']);
 const api={play,KEYS:Object.keys(SCENES),LEN};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PrismScenes=api;
})(globalThis);
