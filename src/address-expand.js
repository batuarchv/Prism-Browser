// Expanding address bar (0.63, Settings → Appearance → Address bar → "Expanding, like Safari"), after Safari 27.3:
// above the page a short centred field shows only the site's name; clicking it opens the whole address in a larger
// field that grows downwards over the page and wraps, so a long link can be read and edited without scrolling
// sideways. Return opens it, Esc puts it back. The field is a textarea in the address form, so suggestions, the
// form's submit and Beam's shortcuts work on it as on the one-line field, whose value it keeps in step.
(()=>{if(typeof toolMode!=='undefined'&&toolMode)return;
 const input=document.getElementById('address'),area=document.getElementById('address-expanded'),form=document.getElementById('address-form'),root=document.documentElement;
 if(!input||!area||!form)return;
 let on=false,open=false,original='',sent=false,activeId,space;
 const lines=6;
 function fit(){area.style.height='auto';const line=parseFloat(getComputedStyle(area).lineHeight)||20,pad=18;area.style.height=Math.min(area.scrollHeight,line*lines+pad)+'px';}
 function place(){const r=form.getBoundingClientRect(),width=Math.max(r.width+80,Math.min(720,innerWidth-40)),left=Math.max(20,Math.min(innerWidth-width-20,r.left+r.width/2-width/2));
  area.style.left=left+'px';area.style.top=Math.max(4,r.top-4)+'px';area.style.width=width+'px';fit();}
 function show(){if(!on||open)return;open=true;sent=false;window.addressExpanded=true;original=input.value;area.value=input.value;area.hidden=false;input.tabIndex=-1;root.dataset.addressExpanded='';place();
  area.focus();area.select();if(typeof overlay==='function')(typeof stillReady==='undefined'?Promise.resolve():stillReady).then(overlay);}
 function hide(){if(!open)return;open=false;window.addressExpanded=false;area.hidden=true;input.removeAttribute('tabindex');delete root.dataset.addressExpanded;if(typeof overlay==='function')overlay();}
 // The one-line field can take focus back (a click selects its text, ⌘L selects it); while open, focus stays here,
 // and the field leaves the Tab order so ⇧Tab from the open field doesn't bounce straight back into it.
 input.addEventListener('focus',()=>{if(!on)return;if(open)area.focus();else show();});
 input.addEventListener('mouseup',()=>{if(open)requestAnimationFrame(()=>area.focus());});
 area.addEventListener('input',()=>{input.value=area.value.replace(/\s*\n\s*/g,'');fit();});
 area.addEventListener('keydown',event=>{if(event.isComposing)return;
  if(event.key==='Enter'){event.preventDefault();sent=true;input.value=area.value.replace(/\s*\n\s*/g,'').trim();form.requestSubmit();}
  else if(event.key==='Escape'){event.preventDefault();area.blur();}});
 area.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==area){hide();if(!sent)input.value=original;}},0));
 addEventListener('resize',()=>{if(open)place();});
 window.prism?.onState?.(s=>{if(activeId!==s.activeId||space!==s.space){activeId=s.activeId;space=s.space;
  if(open){original=area.value=input.value=PrismUI.addressText(s.tabs.find(t=>t.id===activeId)?.url,true);sent=false;fit();area.select();if(suggestionsOpen)dismissSuggestions();}}
  const want=s.settings?.addressBar==='expanding'&&!s.settings.compactMode;if(want!==on){on=want;if(on)root.dataset.addressStyle='expanding';else{delete root.dataset.addressStyle;if(open){area.blur();hide();}}}});
})();
