// Find in page: sends what is typed (after a short pause) and shows which match of how many is lit.
(()=>{const $=id=>document.getElementById(id),input=$('find-text');let pause=0;
 iconPaths['find-down']='M6 9.5l6 6 6-6';setIcon($('find-back'),'find-down');setIcon($('find-on'),'find-down');setIcon($('find-close'),'close');
 const search=(next=false,forward=true)=>{clearTimeout(pause);surface.send('find',{query:input.value,next,forward});},close=()=>{clearTimeout(pause);surface.send('close');};
 function count(c){const none=!!c&&!c.matches;$('find-count').textContent=!c?'':none?'0':`${c.active} / ${c.matches}`;document.body.classList.toggle('none',none);$('find-back').disabled=$('find-on').disabled=!c?.matches;}
 input.oninput=()=>{clearTimeout(pause);pause=setTimeout(search,100);};$('find').onsubmit=e=>{e.preventDefault();search(true);};$('find-back').onclick=()=>search(true,false);$('find-close').onclick=close;
 addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}else if(e.key==='Enter'&&e.shiftKey){e.preventDefault();search(true,false);}else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='g'){e.preventDefault();search(true,!e.shiftKey);}});
 surface.on(m=>{if(!m)return;if('count' in m)count(m.count);if(!m.open)return;
  const t=k=>globalThis.PrismLanguages?.translate(m.language||'en',k)||k;document.documentElement.lang=m.language||'en';document.documentElement.dataset.theme=m.dark?'dark':'light';
  input.placeholder=t('Find in page');input.setAttribute('aria-label',input.placeholder);for(const [id,label] of [['find-back','Previous match'],['find-on','Next match'],['find-close','Close find']]){$(id).title=t(label);$(id).setAttribute('aria-label',t(label));}
  if(m.fresh){input.value='';count(null);}input.focus();input.select();});
 count(null);})();
