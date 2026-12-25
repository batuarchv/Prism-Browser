// Device Preview window (device-preview.cjs): which devices show, In sync, reload; a frame and a label under each
// device page with its size, Turn (phone and tablet) and Open as tab.
(()=>{const $=id=>document.getElementById(id);let s={};
 const t=key=>globalThis.PrismLanguages?PrismLanguages.translate(s.language||'en',key):key;
 const el=(tag,cls,parent,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;if(parent)parent.appendChild(e);return e;};
 $('dv-close').append(icon('close'));$('dv-reload').append(icon('reload'));$('dv-sync-icon').append(icon('convert'));
 $('dv-close').onclick=()=>surface.send('close');$('dv-reload').onclick=()=>surface.send('reload');$('dv-sync').onclick=()=>surface.send('sync');
 function render(){applySurfaceTheme(s);$('dv-host').textContent=s.host||'';$('dv-sync').setAttribute('aria-pressed',String(!!s.sync));
  const toggles=$('dv-toggles');if(toggles.childElementCount!==(s.devices||[]).length){toggles.replaceChildren();for(const d of s.devices||[]){const b=el('button','',toggles,t(d.name));b.dataset.id=d.id;b.onclick=()=>surface.send('toggle',d.id);}}
  for(const b of toggles.children){const d=(s.devices||[]).find(x=>x.id===b.dataset.id);b.setAttribute('aria-pressed',String(!!d&&!d.hidden));}
  const box=$('dv-frames');box.replaceChildren();
  for(const f of s.frames||[]){const d=(s.devices||[]).find(x=>x.id===f.id);if(!d)continue;const frame=el('div','dv-frame'+(d.loading?' dv-loading':''),box);
   frame.style.setProperty('left',f.x+'px');frame.style.setProperty('top',f.y+'px');frame.style.setProperty('width',f.width+'px');frame.style.setProperty('height',f.height+'px');frame.style.setProperty('--r',f.radius+'px');
   el('div','dv-glow',frame);const label=el('div','dv-label',frame);el('b','',label,t(d.name));el('span','',label,`${d.width} × ${d.height}`);
   if(d.id!=='desktop'){const turn=el('button','glass-icon',label);turn.append(icon('reload'));turn.title=t('Turn sideways');turn.setAttribute('aria-label',t('Turn sideways'));turn.onclick=()=>surface.send('turn',d.id);}
   const open=el('button','glass-icon',label);open.append(icon('external'));open.title=t('Open as tab');open.setAttribute('aria-label',t('Open as tab'));open.onclick=()=>surface.send('tab',d.id);}}
 surface.on(v=>{s=v||{};render();});surface.send('ready');
})();
