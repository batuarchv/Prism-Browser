// Compact mode (0.32, ⇧⌘L since 0.1 Beta, or Beam): the page fills the window. Moving the pointer to the window's left edge
// brings the sidebar (and the address bar in it) back; it leaves again shortly after the pointer does, unless you are
// typing in it or a menu or popover is open. ⌘L also brings it back, to the address field.
(()=>{if(toolMode)return;
 const root=document.documentElement,edge=document.createElement('div');edge.id='compact-edge';edge.setAttribute('aria-hidden','true');document.body.append(edge);
 let on=false,revealed=false,leaveTimer=null,focusOnReveal=false;
 const reveal=value=>{clearTimeout(leaveTimer);if(value!==revealed)act('compact-reveal',value);};
 // A keyboard user moving through the sidebar (Tab, F6) keeps it out as well.
 const busy=()=>$('sidebar').contains(document.activeElement)&&document.activeElement.matches('input,textarea,[contenteditable=true]')||!!$('sidebar').querySelector(':focus-visible')||!!state?.popover?.open||suggestionsOpen||!!document.querySelector('#spectrum.open,.tab.renaming,dialog[open]');
 function leaveSoon(){clearTimeout(leaveTimer);leaveTimer=setTimeout(()=>{if(!on||!revealed)return;if(busy()||$('sidebar').matches(':hover')){leaveSoon();return;}reveal(false);},450);}
 edge.addEventListener('pointerenter',()=>{if(on)reveal(true);});
 $('sidebar').addEventListener('pointerenter',()=>clearTimeout(leaveTimer));$('sidebar').addEventListener('pointerleave',()=>{if(on&&revealed)leaveSoon();});
 $('address').addEventListener('blur',()=>{if(on&&revealed&&!$('sidebar').matches(':hover'))leaveSoon();});
 // ⌘L or F6 while the sidebar is away: the field can take the keyboard only once the sidebar is shown again.
 window.prism.onFocus(()=>{if(on&&!window.prismStartField?.()){if(!revealed)focusOnReveal=true;reveal(true);}});
 window.prism.onState(s=>{on=!!s.settings.compactMode;revealed=on&&!!s.compactReveal;root.dataset.compact=on?(revealed?'revealed':'hidden'):'off';edge.hidden=!on||revealed;if(revealed&&focusOnReveal){focusOnReveal=false;requestAnimationFrame(()=>{$('address').focus();$('address').select?.();});}else if(!on)focusOnReveal=false;if(revealed&&!$('sidebar').matches(':hover'))leaveSoon();});
})();
