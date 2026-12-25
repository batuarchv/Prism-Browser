// 0.1 Beta: features that work but carry risk are grouped as Experimental. Save video and music (song-download.cjs) is
// off for new installs (sites' terms and copyright), on for anyone who already used it; the censorship bypass is marked
// Experimental where it lives (Settings → Private network). Settings window only.
(()=>{if(!new URLSearchParams(location.search).has('tool'))return;const t=key=>window.prismLocale?.t?.(key)||key;
 const downloads=document.querySelector('[data-pane=downloads]');
 if(downloads){const card=document.createElement('div');card.className='settings-card';card.id='experimental-card';
  const head=document.createElement('h3');head.textContent=t('Experimental');
  const row=document.createElement('label');row.className='setting-row';const label=document.createElement('span');label.textContent=t('Save video and music');
  const small=document.createElement('small');small.textContent=t('Download a video or song from YouTube or SoundCloud with ⇧⌘M, Beam or the right-click menu. Only save what you have the right to keep.');label.append(small);
  const input=document.createElement('input');input.type='checkbox';input.setAttribute('role','switch');input.id='save-media';input.onchange=()=>window.prism.action('set-setting',{key:'saveMedia',value:input.checked});
  row.append(label,input);card.append(head,row);downloads.append(card);
  window.prism.onState(s=>{input.checked=!!s.settings?.saveMedia;});}
 const bypass=document.querySelector('[data-pane=private] h2');
 if(bypass&&!bypass.querySelector('.experimental-badge')){const b=document.createElement('span');b.className='experimental-badge';b.textContent=t('Experimental');bypass.append(' ',b);}
})();
