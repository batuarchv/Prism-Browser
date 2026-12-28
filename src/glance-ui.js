(()=>{
 // Glance (0.71, site-glance.cjs): pointing at a Google Calendar, Notion, Figma or GitHub favorite shows what that
 // site's tab lists (events, pages, recent files, issues and pull requests). A click opens the item in the favorite's
 // tab. It reuses the Gmail preview's rows and popover (gmail-preview.css).
 const t=key=>window.prismLocale?.t?.(key)||key;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
 const pane=el('section');pane.dataset.pane='glance';pane.hidden=true;
 const head=el('header','gm-head'),title=el('strong','gm-title'),count=el('span','gm-count'),account=el('span','gm-account');head.append(title,count,account);
 const list=el('div','gm-list');list.id='glance-items';list.setAttribute('role','list');
 const foot=el('footer','gm-foot'),openButton=el('button','gm-open');openButton.id='glance-open';const note=el('span','gm-updated');foot.append(note,openButton);
 pane.append(head,list,foot);$('prefs-content').append(pane);
 let favoriteId=null;
 const MARK={calendar:'◷',notion:'▤',figma:'◆',github:'●'};
 const ago=at=>{const s=Math.round((Date.now()-at)/1000);return s<60?t('Updated just now'):s<3600?t('Updated {n} min ago').replace('{n}',Math.round(s/60)):t('Updated {n} h ago').replace('{n}',Math.round(s/3600));};
 function show(data){favoriteId=data.id??favoriteId;pane.dataset.kind=data.kind||'';title.textContent=t(data.label||'');count.textContent=data.count?String(data.count):'';account.textContent=data.account||'';
  openButton.textContent=t(data.open||'Open');note.textContent=data.waking?t('Waking the tab…'):data.at?ago(data.at):'';list.replaceChildren();
  for(const item of data.items||[]){const row=el('button','gm-row glance-row'+(item.state?' is-'+item.state:''));row.type='button';row.setAttribute('role','listitem');
   const body=el('span','gm-row-body'),top=el('span','gm-row-top');top.append(el('span','gm-sender',item.title));if(item.time)top.append(el('time','gm-time',item.time));body.append(top);if(item.detail)body.append(el('span','gm-snippet glance-detail',item.detail));
   const dot=el('span','glance-mark',MARK[data.kind]||'•');dot.setAttribute('aria-hidden','true');row.append(dot,body);row.setAttribute('aria-label',[item.time,item.title,item.detail].filter(Boolean).join(', '));
   row.onclick=()=>act('glance-open',{id:favoriteId,url:item.url||''});list.append(row);}
  if(!data.items?.length){const empty=el('div','gm-empty');empty.append(el('span','gm-empty-mark',MARK[data.kind]||'•'),el('p','',t(data.loading||data.waking?'Loading…':data.message||'Nothing to show yet.')));list.append(empty);}
  requestAnimationFrame(()=>{if(panel==='quick-glance')act('panel-fit',head.offsetHeight+list.scrollHeight+foot.offsetHeight+2);});}
 window.prism.onGlance?.(data=>{if(data&&typeof data==='object')show(data);});
 new MutationObserver(async()=>{if(!pane.hidden){const data=await act('glance-current');if(data&&typeof data==='object'&&!pane.hidden)show(data);}}).observe(pane,{attributes:true,attributeFilter:['hidden']});
 openButton.onclick=()=>act('glance-open',{id:favoriteId});
 if(toolMode){document.addEventListener('mouseenter',()=>{if(panel==='quick-glance')act('glance-hover-keep');});document.addEventListener('mouseleave',()=>{if(panel==='quick-glance')act('glance-hover-end');});}
 window.attachGlanceHover=(button,b)=>{let timer;if(toolMode)return;button.addEventListener('mouseenter',()=>{if(state?.settings.glancePreview===false||state.space==='private')return;timer=setTimeout(()=>{const r=button.getBoundingClientRect();act('glance-hover',{id:b.id,anchor:{x:r.right+8,y:r.top}});},320);});button.addEventListener('mouseleave',()=>{clearTimeout(timer);act('glance-hover-end');});};
 // Settings → Appearance, under the Gmail preview's switch.
 const setting=document.createElement('label');setting.className='setting-row';setting.innerHTML='<span>Calendar, Notion, Figma and GitHub previews<small>Hover their favorites to see what their tab shows. Nothing is checked in the background.</small></span><input type="checkbox" id="glance-enabled" role="switch">';
 (document.getElementById('gmail-keep-unread')?.closest('.setting-row')||document.querySelector('[data-pane=appearance]').lastElementChild).after(setting);
 $('glance-enabled').onchange=e=>act('set-setting',{key:'glancePreview',value:e.target.checked});window.prism.onState(s=>{$('glance-enabled').checked=s.settings.glancePreview!==false;});
})();
