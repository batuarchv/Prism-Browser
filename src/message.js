// The message card over the page (message-window.cjs): shows the text it is sent and says how wide it came out.
(()=>{const $=id=>document.getElementById(id);
 surface.on(m=>{if(!m)return;document.documentElement.dataset.theme=m.dark?'dark':'light';$('message-text').textContent=m.text;$('message-button').hidden=!m.button;$('message-button').textContent=m.button||'';
  surface.send('fit',{width:$('message').getBoundingClientRect().width+1});});
 $('message-button').onclick=()=>surface.send('press');})();
