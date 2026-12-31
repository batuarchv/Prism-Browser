// The page inside the tab switcher and the tab preview (tab-pictures.cjs).
(()=>{
 const row=document.getElementById('row'),lens=document.getElementById('lens'),preview=document.getElementById('preview');
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 function mark(tab,cls=''){const m=el('span','mark'+cls);const letter=()=>{m.textContent=(tab.host||tab.title||'P').slice(0,1).toUpperCase();};
  if(tab.icon){const img=el('img');img.alt='';img.draggable=false;img.onerror=letter;img.src=tab.icon;m.append(img);}else letter();return m;}
 function picture(tab){const box=el('div','picture');if(tab.picture){const img=el('img');img.alt='';img.draggable=false;img.src=tab.picture;box.append(img);}else box.append(mark(tab,' big'));return box;}
 let index=0,still=0,pointer=null;
 function move(to,quiet){index=to;const cards=[...row.querySelectorAll('.card')];cards.forEach((c,i)=>c.setAttribute('aria-selected',String(i===to)));lens.style.setProperty('--at',to);
  row.classList.toggle('still',!!quiet);const c=cards[to];if(!c)return;const left=c.offsetLeft-14,right=c.offsetLeft+c.offsetWidth+14;
  const target=left<row.scrollLeft?left:right>row.scrollLeft+row.clientWidth?right-row.clientWidth:row.scrollLeft;row.scrollTo({left:target,behavior:quiet||document.documentElement.dataset.motion==='reduced'?'auto':'smooth'});}
 function arrive(node){node.classList.remove('arrive');void node.offsetWidth;node.classList.add('arrive');}
 surface.on(s=>{if(!s)return;
  if(s.hidden){row.hidden=preview.hidden=true;for(const c of row.querySelectorAll('.card'))c.remove();preview.replaceChildren();return;}
  if(s.picture){const c=row.querySelector(`.card[data-id="${Number(s.picture.id)}"]`);if(c)c.querySelector('.picture').replaceWith(picture({picture:s.picture.src}));return;}
  if(s.language||s.dark!==undefined)applySurfaceTheme(s);
  if(s.kind==='switch'){preview.hidden=true;row.hidden=false;for(const c of row.querySelectorAll('.card'))c.remove();pointer=null;
   row.append(...s.tabs.map((tab,i)=>{const card=el('div','card'+(tab.sleeping?' sleeping':''));card.dataset.id=tab.id;card.setAttribute('role','option');card.setAttribute('aria-label',tab.title);const name=el('div','name');name.append(mark(tab),el('span','',tab.title));card.append(picture(tab),name);
    // The pointer chooses only once it really moves: the window may open right under it.
    card.addEventListener('mousemove',e=>{const at=e.screenX+','+e.screenY;if(pointer===null||pointer===at){pointer=at;return;}pointer=at;if(index!==i)surface.send('point',i);});card.addEventListener('mousedown',e=>{e.preventDefault();surface.send('pick',i);});return card;}));
   move(s.index,true);arrive(row);return;}
  if(s.kind==='preview'){row.hidden=true;preview.hidden=false;const words=el('div','words');words.append(el('strong','',s.tab.title),el('small','',s.tab.host));preview.classList.toggle('bare',!s.tab.picture);
   preview.replaceChildren(...(s.tab.picture?[picture(s.tab)]:[]),words);if(!s.moving)arrive(preview);return;}
  if(Number.isInteger(s.index))move(s.index);});
 surface.send('ready');
})();
