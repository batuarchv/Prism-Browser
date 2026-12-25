// Colors & Fonts panel (design-tools.cjs): the color you picked last in HEX / RGB / OKLCH, the page's or picture's
// palette, the colors the page's CSS uses, and everything you kept. Clicking a value copies it. Fonts lists the fonts
// you kept with Inspect Fonts; clicking one copies its CSS.
(()=>{const $=id=>document.getElementById(id);let s={};
 const t=key=>globalThis.PrismLanguages?PrismLanguages.translate(s.language||'en',key):key;
 const extra={drop:'M12 3s6 6.4 6 10.5A6 6 0 0 1 6 13.5C6 9.4 12 3 12 3Z',palette:'M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1-1.6-1-2.7 0-.9.8-1.6 1.7-1.6H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Z M7.5 11.5h.01 M10 7.5h.01 M14.5 7.5h.01',type:'M5 6V4h14v2 M12 4v16 M9 20h6',board:'M4 4h7v7H4Z M13 4h7v4h-7Z M13 10h7v10h-7Z M4 13h7v7H4Z'};
 const ico=name=>{if(typeof iconPaths!=='undefined'&&extra[name]&&!iconPaths[name])iconPaths[name]=extra[name];return icon(name);};
 const el=(tag,cls,parent,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;if(parent)parent.appendChild(e);return e;};
 const ink=hex=>{const n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;return (r*299+g*587+b*114)/1000>160?'#1d1d1f':'#ffffff';};
 let toastTimer;const toast=text=>{const b=$('dp-toast');b.textContent=text;b.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>b.classList.remove('show'),1300);};
 const copy=(text,shown)=>{surface.send('copy',text);toast(t('Copied')+(shown?' '+shown:''));};
 const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'');}catch{return '';}};
 for(const node of document.querySelectorAll('[data-icon]'))node.append(ico(node.dataset.icon));
 $('dp-close').append(icon('close'));$('dp-close').onclick=()=>surface.send('close');
 $('dp-current-board').append(ico('board'));
 for(const b of document.querySelectorAll('.dp-seg button'))b.onclick=()=>{surface.send('tab',b.dataset.tab);s.tab=b.dataset.tab;render();};
 $('dp-pick').onclick=()=>surface.send('pick');$('dp-page').onclick=()=>surface.send('page-palette');$('dp-inspect').onclick=()=>surface.send('inspect');
 $('dp-palette-save').onclick=()=>{surface.send('save-palette');};
 $('dp-palette-css').onclick=()=>{surface.send('copy-css',{colors:s.palette?.colors||[]});toast(t('CSS copied'));};
 $('dp-palette-ase').onclick=()=>surface.send('export',{colors:s.palette?.colors||[],name:host(s.palette?.source?.url)||'Palette'});
 $('dp-kept-ase').onclick=()=>surface.send('export',{colors:(s.colors||[]).map(c=>c.hex),name:'Prism colors'});
 $('dp-palette-board').onclick=()=>{if(s.palette)surface.send('board',{item:{kind:'palette',colors:s.palette.colors.map(c=>c.hex),from:s.palette.from,source:s.palette.source,at:Date.now()}});};
 $('dp-current-board').onclick=()=>{const c=s.current;if(c)surface.send('board',{item:{kind:'color',hex:c.hex,rgb:c.rgb,source:c.source||null,at:Date.now()}});};
 function dot(parent,hex,{remove,title}={}){const d=el('button','dp-dot',parent);d.style.setProperty('background',hex);d.title=title||hex;d.onclick=()=>surface.send('select',{hex});
  if(remove){const x=el('span','x',d,'✕');x.onclick=e=>{e.stopPropagation();remove();};}return d;}
 function strip(parent,colors){parent.replaceChildren();for(const c of colors){const b=el('button','',parent);b.style.setProperty('background',c.hex);const label=el('b','',b,c.hex);label.style.setProperty('color',ink(c.hex));b.title=c.hex;b.onclick=()=>surface.send('select',{hex:c.hex});}}
 function render(){applySurfaceTheme(s);const tab=s.tab==='fonts'?'fonts':'colors';
  $('dp-pick-key').textContent=s.keys?.pick||'';$('dp-inspect-key').textContent=s.keys?.inspect||'';
  for(const b of document.querySelectorAll('.dp-seg button'))b.setAttribute('aria-selected',String(b.dataset.tab===tab));
  $('dp-colors').hidden=tab!=='colors';$('dp-fonts').hidden=tab!=='fonts';
  const c=s.current;$('dp-current').hidden=!c;
  if(c){const sw=$('dp-swatch');sw.style.setProperty('background-color',c.hex);sw.style.setProperty('color',ink(c.hex));$('dp-swatch-hex').textContent=c.hex;$('dp-current-board').hidden=!s.board;
   const rows=$('dp-formats');rows.replaceChildren();for(const [k,v] of [['HEX',c.formats.hex],['RGB',c.formats.rgb],['OKLCH',c.formats.oklch]]){const r=el('button','dp-row',rows);el('span','',r,k);el('code','',r,v);r.append(icon('copy'));
    r.onclick=()=>{copy(v);r.classList.add('done');r.querySelector('.icon').replaceWith(icon('check'));setTimeout(()=>{r.classList.remove('done');r.querySelector('.icon').replaceWith(icon('copy'));},1100);};}}
  const p=s.palette;$('dp-palette').hidden=!p?.colors?.length;
  if(p?.colors?.length){$('dp-palette-title').textContent=t(p.from==='image'?'Image palette':'Page palette');strip($('dp-palette-row'),p.colors);$('dp-palette-source').textContent=host(p.source?.url)+(p.source?.title?' · '+p.source.title:'');$('dp-palette-board').hidden=!s.board;}
  $('dp-styles').hidden=!s.styles?.length;const st=$('dp-styles-row');st.replaceChildren();for(const c of s.styles||[])dot(st,c.hex,{title:(c.name?c.name+'  ':'')+c.hex});
  const kept=$('dp-kept-row');kept.replaceChildren();for(const c of (s.colors||[]).slice(0,63))dot(kept,c.hex,{title:c.hex+(c.source?.url?'  ·  '+host(c.source.url):''),remove:()=>surface.send('remove',{kind:'colors',id:c.id})});
  $('dp-kept-empty').hidden=!!s.colors?.length;$('dp-kept-ase').hidden=!s.colors?.length;
  const pals=$('dp-palettes');pals.replaceChildren();for(const pal of (s.palettes||[]).slice(0,8)){const row=el('div','dp-pal',pals),sp=el('div','dp-strip',row);strip(sp,pal.colors.map(hex=>({hex})));const x=el('button','x',row);x.append(icon('close'));x.title=t('Remove');x.onclick=()=>surface.send('remove',{kind:'palettes',id:pal.id});}
  const list=$('dp-font-list');list.replaceChildren();
  for(const f of s.fonts||[]){const card=el('button','dp-font',list),name=el('strong','',card,f.family);
   name.style.setProperty('font-family',`"${f.family.replace(/"/g,'')}", -apple-system, system-ui, sans-serif`);name.style.setProperty('font-weight',String(Math.min(900,Math.max(100,f.weight||400))));if(f.style==='italic')name.style.setProperty('font-style','italic');
   el('small','',card,[f.weight+(f.style==='italic'?' '+t('Italic'):''),f.size&&f.lineHeight?`${f.size}/${f.lineHeight}`:'',f.letterSpacing?`${f.letterSpacing} px`:'',f.color||'',host(f.source?.url)].filter(Boolean).join('  ·  '));
   if(f.sample)el('em','',card,f.sample);
   const tools=el('div','tools',card);if(s.board){const b=el('span','',tools);b.append(ico('board'));b.title=t('Add to Board');b.onclick=e=>{e.stopPropagation();surface.send('board',{item:{kind:'font',family:f.family,weight:f.weight,size:f.size,lineHeight:f.lineHeight,letterSpacing:f.letterSpacing,sample:f.sample,source:f.source||null,at:Date.now()}});};}
   const x=el('span','',tools);x.append(icon('close'));x.title=t('Remove');x.onclick=e=>{e.stopPropagation();surface.send('remove',{kind:'fonts',id:f.id});};
   card.onclick=()=>{surface.send('copy-font',{id:f.id});toast(t('CSS copied'));};}
  $('dp-fonts-empty').hidden=!!s.fonts?.length;}
 surface.on(v=>{s=v||{};render();});surface.send('ready');
})();
