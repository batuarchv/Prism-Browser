(()=>{
 // Gmail favorite preview (0.69): the inbox opens at once on hover, and a click on a message reads it right in the
 // preview, as text, without opening it in Gmail (it stays unread). gmail-preview.css styles it.
 {const link=document.createElement('link');link.rel='stylesheet';link.href='gmail-preview.css';document.head.append(link);}
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
 const pane=el('section');pane.dataset.pane='gmail';pane.hidden=true;
 const head=el('header','gm-head'),title=el('strong','gm-title','Inbox'),count=el('span','gm-count'),account=el('span','gm-account');head.append(title,count,account);
 const list=el('div','gm-list');list.id='gmail-messages';list.setAttribute('role','list');
 const reader=el('article','gm-reader');reader.hidden=true;
 const foot=el('footer','gm-foot'),openButton=el('button','gm-open','Open Gmail');openButton.id='gmail-open';const note=el('span','gm-updated');foot.append(note,openButton);
 pane.append(head,list,reader,foot);$('prefs-content').append(pane);
 let favoriteId=null,current=null,readingKey='',lastList=null;
 const hue=s=>{let h=0;for(const c of String(s||''))h=(h*31+c.codePointAt(0))%360;return h;};
 const initial=s=>(String(s||'?').trim().match(/[\p{L}\p{N}]/u)||['?'])[0].toUpperCase();
 const avatar=(name,email)=>{const a=el('span','gm-avatar',initial(name));a.style.setProperty('--h',hue(email||name));a.setAttribute('aria-hidden','true');return a;};
 const ago=at=>{const s=Math.round((Date.now()-at)/1000);return s<60?'Updated just now':s<3600?`Updated ${Math.round(s/60)} min ago`:`Updated ${Math.round(s/3600)} h ago`;};
 const key=m=>m.thread||m.legacy;
 function showList(data){lastList=data;reader.hidden=true;list.hidden=false;pane.dataset.view='list';readingKey='';
  count.textContent=data.unread?`${data.unread} unread`:'';account.textContent=data.account||'';title.textContent=data.label||'Inbox';
  note.textContent=data.waking?'Waking Gmail…':data.at?ago(data.at):'';list.replaceChildren();
  for(const m of data.messages||[]){const row=el('button','gm-row'+(m.unread?' unread':''));row.type='button';row.setAttribute('role','listitem');row.dataset.thread=key(m)||'';
   const body=el('span','gm-row-body'),top=el('span','gm-row-top'),who=el('span','gm-sender',m.sender),when=el('time','gm-time',m.time);if(m.date)when.title=m.date;top.append(who);if(m.attachment)top.append(el('span','gm-clip','📎'));top.append(when);
   body.append(top,el('span','gm-subject',m.subject),el('span','gm-snippet',m.snippet));row.append(avatar(m.sender,m.email),body);
   row.setAttribute('aria-label',`${m.unread?'Unread, ':''}${m.sender}, ${m.subject}`);if(key(m))row.onclick=()=>read(m);else row.disabled=true;list.append(row);}
  if(!data.messages?.length){const empty=el('div','gm-empty');empty.append(el('span','gm-empty-mark','✉︎'),el('p','',data.loading||data.waking?'Loading your inbox…':(data.message||'Your inbox is empty.')));list.append(empty);}fit(false);}
 const fit=full=>requestAnimationFrame(()=>{if(panel==='quick-gmail')act('panel-fit',full?460:head.offsetHeight+list.scrollHeight+foot.offsetHeight+2);});
 function read(m){current=m;readingKey=key(m);pane.dataset.view='reader';list.hidden=true;reader.hidden=false;
  fit(true);reader.replaceChildren(readerHead(m),el('h3','gm-r-subject',m.subject),meta(m.sender,m.email,m.date||m.time),el('div','gm-r-body gm-loading',m.snippet||''));
  act('gmail-read',{thread:m.thread,legacy:m.legacy}).then(r=>{if(r?.error&&readingKey===key(m))showError(r.error);});}
 function readerHead(m){const bar=el('div','gm-r-bar'),back=el('button','gm-back','‹ Inbox'),open=el('button','gm-r-open','Open in Gmail');back.type=open.type='button';
  back.onclick=()=>{act('gmail-back');if(lastList)showList(lastList);};open.onclick=()=>act('gmail-open',{id:favoriteId,legacy:m.legacy});bar.append(back,open);return bar;}
 function meta(name,email,date){const row=el('div','gm-r-meta'),who=el('span','gm-r-who');who.append(el('strong','',name||''),el('small','',email||''));row.append(avatar(name,email),who,el('time','gm-r-date',date||''));return row;}
 function showError(text){const body=reader.querySelector('.gm-r-body');if(body){body.classList.remove('gm-loading');body.append(el('p','gm-r-error',text));}}
 function showMessage(data){if(!current||!readingKey||(data.thread&&current.thread&&data.thread!==current.thread))return;
  if(data.error){showError(data.error);return;}
  const messages=data.messages||[],lastMsg=messages[messages.length-1];const parts=[readerHead(current),el('h3','gm-r-subject',data.subject||current.subject)];
  if(messages.length>1){const earlier=el('details','gm-r-earlier'),sum=el('summary','',`${messages.length-1} earlier message${messages.length>2?'s':''}`);earlier.append(sum);for(const m of messages.slice(0,-1)){earlier.append(meta(m.from,m.email,m.date),el('div','gm-r-body small',m.text));}parts.push(earlier);}
  if(lastMsg)parts.push(meta(lastMsg.from,lastMsg.email,lastMsg.date),el('div','gm-r-body',lastMsg.text||'(This message has no text.)'));
  if(data.stillUnread)parts.push(el('p','gm-r-note','Still unread in Gmail.'));else if(data.markedRead)parts.push(el('p','gm-r-note warn','Gmail marked this as read.'));
  const scroll=reader.scrollTop;reader.replaceChildren(...parts);reader.scrollTop=scroll;}
 window.prism.onGmail?.(data=>{if(!data||typeof data!=='object')return;if(data.id!=null)favoriteId=data.id;
  if(data.type==='message'){showMessage(data);return;}
  if(!data.type){current=null;readingKey='';lastList=null;list.replaceChildren();reader.hidden=true;list.hidden=false;return;}// panel closed
  if(readingKey){lastList=data;return;}showList(data);});
 openButton.onclick=()=>act('gmail-open',favoriteId);
 document.addEventListener('keydown',e=>{if(panel==='quick-gmail'&&e.key==='Escape'&&readingKey){e.preventDefault();e.stopPropagation();act('gmail-back');if(lastList)showList(lastList);}},true);
 const setting=document.createElement('label');setting.className='setting-row';setting.innerHTML='<span>Gmail favorite preview<small>Hover the Gmail favorite to see your inbox and read a message without opening it. Nothing is checked in the background.</small></span><input type="checkbox" id="gmail-enabled">';document.querySelector('[data-pane=appearance]').append(setting,makeButton('Add Gmail to Favorites',()=>act('gmail-add'),'mail'));$('gmail-enabled').onchange=e=>act('set-setting',{key:'gmailPreview',value:e.target.checked});window.prism.onState(s=>$('gmail-enabled').checked=s.settings.gmailPreview);
const keep=document.createElement('label');keep.className='setting-row';keep.innerHTML='<span>Keep previewed messages unread<small>If Gmail marks a message as read, Prism clicks Gmail’s own “Mark as unread” button for you.</small></span><input type="checkbox" id="gmail-keep-unread">';setting.after(keep);$('gmail-keep-unread').onchange=e=>act('set-setting',{key:'gmailKeepUnread',value:e.target.checked});window.prism.onState(s=>{$('gmail-keep-unread').checked=s.settings.gmailKeepUnread;$('gmail-keep-unread').disabled=!s.settings.gmailPreview;});
 if(toolMode){document.addEventListener('mouseenter',()=>{if(panel==='quick-gmail')act('gmail-hover-keep');});document.addEventListener('mouseleave',()=>{if(panel==='quick-gmail')act('gmail-hover-end');});}
 window.attachGmailHover=(button,b)=>{let timer;if(toolMode)return;button.addEventListener('mouseenter',()=>{if(!state?.settings.gmailPreview||state.space==='private')return;timer=setTimeout(()=>{const r=button.getBoundingClientRect();act('gmail-hover',{id:b.id,anchor:{x:r.right+8,y:r.top}});},320);});button.addEventListener('mouseleave',()=>{clearTimeout(timer);act('gmail-hover-end');});};
})();
