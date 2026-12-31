// Short, quiet confirmations for quick actions: a chip by the address bar plus a small cue on the related control.
// Reduce Motion (macOS or Prism) keeps the chip but drops the sweep, spin and pop.
(() => {
 if(typeof toolMode!=='undefined'&&toolMode)return;
 const form=document.getElementById('address-form');if(!form||!window.prism?.onFeedback)return;
 const chip=document.createElement('span');chip.className='feedback-chip';chip.setAttribute('role','status');chip.setAttribute('aria-live','polite');chip.hidden=true;form.append(chip);
 const t=key=>window.prismLocale?.t?.(key)||key;
 const messages={'focus-started':['Focus · {n} min','focus'],'focus-done':['Focus done · {n} min of making','focus'],'focus-drift':['Still in focus · {n} min left','focus'],'never-sleep':['Never sleeps','sun'],'may-sleep':['Can sleep again','moon'],'link-copied':['Link copied','check'],copied:['Copied','check'],bookmarked:['Bookmarked','star'],'added-to-favorites':['Added to Favorites','star'],'bookmark-removed':['Bookmark removed','star'],reload:['Reloaded','reload'],'hard-reload':['Reloaded without cache','reload'],pinned:['Pinned','check'],unpinned:['Unpinned','check'],reopened:['Tab reopened','history'],'pinned-closed':['Closed · still pinned','check'],'pinned-removed':['Removed · ⌘Z brings it back','minus'],'background-tab':['Opened in background','plus'],'nothing-to-restore':['Nothing to bring back','history'],'chromium-update':['Chromium {n} is out · Prism will update','reload'],duplicated:['Tab duplicated','plus'],'password-copied':['Password copied','key'],'username-copied':['Username copied','copy'],'added-to-folder':['Added to {folder}','folder'],zoom:['Zoom {n}%','search'],'reading-added':['Added to Reading List','reader'],'reading-again':['Moved to the top of Reading List','reader']};
 let timer;
 // Restarting a CSS animation needs the class removed and a reflow before it is added again.
 // Animation events bubble, so only the element's own animation (or its ::after) may end the cue.
 function replay(el,cls){if(!el)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);const done=event=>{if(event.target!==el&&event.target.parentElement!==el)return;el.removeEventListener('animationend',done);el.classList.remove(cls);};el.addEventListener('animationend',done);}
 function show({kind,detail}){if(kind==='message-pressed'){undoButton.click();return;}if(kind==='undo')return offerUndo(detail);if(kind==='offer')return offerUndo(detail,true);
  // Longer notes (0.45: Add to Dock, menu errors) use the toast, which stays long enough to read.
  if(kind==='note'){const text=t(String(detail?.message||'')).replace('{name}',String(detail?.name||''));if(text&&typeof toast==='function')toast(text);return;}const entry=messages[kind];if(!entry)return;
  chip.replaceChildren(icon(entry[1]),Object.assign(document.createElement('span'),{textContent:t(entry[0]).replace('{n}',String(Number(detail)||100)).replace('{folder}',detail?String(detail):t('Pinned'))}));
  chip.hidden=false;replay(chip,'show');clearTimeout(timer);timer=setTimeout(()=>{chip.hidden=true;},kind.startsWith('focus-')?4200:1600);
  if(kind==='link-copied')replay(form,'feedback-sweep');
  if(kind==='bookmarked'||kind==='bookmark-removed')replay(document.getElementById('bookmark-current'),'feedback-pop');
  if(kind==='reload'||kind==='hard-reload')replay(document.getElementById('reload'),'feedback-spin');}
 // Undo toast for sidebar edits; the browser keeps only the latest undoable change.
 const undo=document.createElement('div');undo.className='undo-toast';undo.setAttribute('role','status');undo.hidden=true;
 const undoText=document.createElement('span'),undoButton=document.createElement('button');undoButton.type='button';undoButton.className='undo-button';
 let offer=null;undoButton.onclick=()=>{if(M)M.clear(undo);else undo.hidden=true;const o=offer;offer=null;act(o?o.action:'undo');};undo.append(undoText,undoButton);document.body.append(undo);const M=window.prismMessages,lapse=()=>{const o=offer;offer=null;if(o?.cancel)act(o.cancel);};M?.swipe(undo,dx=>{M.clear(undo,dx);lapse();});
 // An offer (0.71, tab clean-up) uses the same toast with its own button; letting it time out cancels it.
 function offerUndo(detail,isOffer=false){if(offer?.cancel)act(offer.cancel);offer=isOffer&&detail?.action?{action:String(detail.action),cancel:detail.cancel?String(detail.cancel):''}:null;undoText.textContent=t(String(detail?.message||'')).replace('{n}',String(Number(detail?.count)||''));undoButton.textContent=isOffer?t(String(detail?.button||'OK')):t('Undo');M?.show(undo,{ms:isOffer?12000:7000,text:undoText.textContent,button:undoButton.textContent,done:lapse});}
 window.prism.onFeedback(show);
 // The toolbar reload button reloads in the renderer, so it gets the same cue directly.
 document.getElementById('reload')?.addEventListener('click',()=>replay(document.getElementById('reload'),'feedback-spin'));
})();
