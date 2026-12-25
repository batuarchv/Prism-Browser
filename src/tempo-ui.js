// Tempo and key (0.70, listen.cjs): a small card at the foot of the sidebar, in the media row's style, while Prism
// listens to the playing tab (about 12 seconds) and then with its BPM and key, the Camelot number DJs use and a quiet
// pulse at the song's tempo. Click to copy, × to put it away; it goes by itself after a while. It only ever appears
// when asked (Beam "bpm", the page's right-click menu, View → Find Tempo and Key, the media row's right-click).
(()=>{if(typeof toolMode!=='undefined'&&toolMode)return;
 const t=key=>window.prismLocale?.t?.(key)||key;
 const card=document.createElement('div');card.id='tempo-card';card.hidden=true;card.setAttribute('role','status');card.setAttribute('aria-live','polite');
 card.innerHTML='<button type="button" class="tempo-main"><span class="tempo-art"><i></i><i></i><i></i><i></i></span><span class="tempo-text"><strong></strong><small></small></span></button><button type="button" class="tempo-close"></button><span class="tempo-progress" aria-hidden="true"></span>';
 const bottom=document.querySelector('#sidebar .sidebar-bottom');const place=()=>{const media=document.getElementById('media-row');if(media&&media.parentElement===bottom)bottom.insertBefore(card,media);else bottom.prepend(card);};place();
 const main=card.querySelector('.tempo-main'),close=card.querySelector('.tempo-close');close.append(icon('close'));
 close.onclick=e=>{e.stopPropagation();act('tempo-dismiss');};main.onclick=()=>{if(card.dataset.phase==='done')act('tempo-copy');else if(card.dataset.phase==='listening'&&shown?.tabId!=null)act('select',shown.tabId);};
 card.addEventListener('pointerenter',()=>{hovering=true;});card.addEventListener('pointerleave',()=>{hovering=false;arm();});
 let shown=null,key='',hideTimer=null,hovering=false;
 const keyName=k=>k?t(k.mode==='major'?'{key} major':'{key} minor').replace('{key}',k.name):'';
 const unsure=c=>c!=null&&c<.35;
 function arm(){clearTimeout(hideTimer);if(!shown||shown.phase==='listening')return;hideTimer=setTimeout(()=>{if(hovering)return arm();act('tempo-dismiss');},shown.phase==='done'?45000:7000);}
 const REASONS={silent:'The tab went quiet',navigated:'The page changed while listening','no-tab':'The tab was closed','no-beat':'No steady beat heard',timeout:'Couldn’t hear the tab',failed:'Couldn’t hear the tab','no-audio':'Couldn’t hear the tab'};
 function render(s){const strong=card.querySelector('strong'),small=card.querySelector('small');card.dataset.phase=s.phase;card.style.removeProperty('--beat');
  if(s.phase==='listening'){strong.textContent=t('Listening…');small.textContent=s.title||s.host||'';card.style.setProperty('--listen',(s.seconds||12)+'s');const bar=card.querySelector('.tempo-progress');bar.style.animation='none';void bar.offsetWidth;bar.style.animation='';main.title=t('Show tab');}
  else if(s.phase==='done'){const bpm=s.tempo?Math.round(s.tempo.bpm):null;strong.textContent=[bpm?(unsure(s.tempo.confidence)?'≈ ':'')+bpm+' BPM':'',s.key?(unsure(s.key.confidence)&&!bpm?'≈ ':'')+keyName(s.key):''].filter(Boolean).join(' · ');
   small.textContent=[s.key?.camelot,s.title||s.host].filter(Boolean).join(' · ');if(bpm)card.style.setProperty('--beat',(60/s.tempo.bpm).toFixed(4)+'s');main.title=t('Copy');}
  else{strong.textContent=t(s.phase==='none'?'Nothing is playing':REASONS[s.reason]||'Couldn’t hear the tab');small.textContent=s.phase==='none'?t('Play a song, then try again'):s.title||s.host||'';main.title='';}
  close.title=t('Close');close.setAttribute('aria-label',t('Close'));
  // With the sidebar out of view (Clear view, or hidden), the answer also comes as a short note.
  if(s.phase!=='listening'&&!card.offsetParent&&typeof toast==='function')toast(strong.textContent+(small.textContent?' · '+small.textContent:''));}
 window.prism.onState(s=>{const next=s.tempo?.state||null;if(card.parentElement!==bottom||card.nextElementSibling?.id!=='media-row'&&document.getElementById('media-row')?.parentElement===bottom)place();
  const k=JSON.stringify([next,s.settings?.language]);if(k===key)return;key=k;shown=next;card.hidden=!next;if(!next){clearTimeout(hideTimer);return;}render(next);arm();});
 // The media row (a tab you left that is playing): right-click asks for its tempo and key, and once known they ride
 // along under the song's name.
 const attach=()=>{const row=document.getElementById('media-row');if(!row||row.dataset.tempo)return;row.dataset.tempo='1';row.addEventListener('contextmenu',e=>{e.preventDefault();act('tempo');});};
 attach();window.prism.onState(s=>{attach();const row=document.getElementById('media-row');if(!row||row.hidden)return;const known=s.tempo?.track,small=row.querySelector('.media-text small');if(!small)return;
  small.querySelector('.media-tempo')?.remove();if(!known)return;const tag=document.createElement('span');tag.className='media-tempo';tag.textContent=[known.tempo?Math.round(known.tempo.bpm)+' BPM':'',known.key?.camelot||''].filter(Boolean).join(' · ');if(tag.textContent)small.append(tag);});
})();
