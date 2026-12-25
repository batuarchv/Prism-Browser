// Translate this page (0.70): the button in the address field. It shows on pages in another language (main.cjs
// page-translate.cjs decides); one click shows the page in your language, another click brings the original back.
// Right-click (or Control-click) opens the menu: Always translate this language, Never translate this site, Settings.
(()=>{if(typeof toolMode!=='undefined'&&toolMode)return;
 const form=document.getElementById('address-form');if(!form)return;const T=k=>window.prismLocale?.t?.(k)||k;
 const button=document.createElement('button');button.id='translate-page';button.type='button';button.hidden=true;button.setAttribute('aria-pressed','false');
 // Two letters from two scripts, like the translate mark in Safari and Translate.
 button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 5.5h9M8 3.5v2M10.6 5.5c-.7 3.6-3.2 6.6-6.6 8.2M6.4 8.6c1 1.9 2.6 3.5 4.6 4.5"/><path d="M12.5 20.5l4-10 4 10M14 17h5"/></svg><span class="translate-busy" aria-hidden="true"></span>';
 const reader=document.getElementById('reader');(reader||form.querySelector('kbd'))?.before(button);
 let tab=null;
 const menuAt=()=>{const r=button.getBoundingClientRect();return {x:r.left,y:r.bottom+4};};
 button.addEventListener('click',e=>{if(e.ctrlKey){e.preventDefault();window.prism.action('translate-menu',menuAt());return;}act('translate-toggle');});
 button.addEventListener('contextmenu',e=>{e.preventDefault();window.prism.action('translate-menu',menuAt());});
 window.prism.onState(s=>{tab=s.tabs?.find(t=>t.id===s.activeId);const tr=tab?.translation,show=!!tr&&!tr.never&&!!tr.state;button.hidden=!show;if(!show)return;
  const on=tr.state==='on',busy=tr.state==='working',name=tr.targetName||'';button.classList.toggle('is-on',on);button.classList.toggle('is-busy',busy);button.setAttribute('aria-pressed',String(on));
  const title=tr.status==='supported'?T('Download {source} and {language}…').replace('{source}',tr.sourceName||'').replace('{language}',name):busy?T('Translating…'):on?T('Show Original'):T('Translate to {language}').replace('{language}',name);
  button.title=title+(tr.status==='supported'||busy?'':' (⌥⌘T)');button.setAttribute('aria-label',title);});
})();
