// Settings cards for the 0.1 Beta integrations (src/integrations.cjs). Settings window only.
// Imports → iCloud: sync bookmarks and open tabs through iCloud Drive (Experimental until Prism is signed), plus
// iPhone (scan a code once, then it syncs over the home network) and Handoff, which appears only on a Developer ID build. Passwords → Password apps: 1Password and Bitwarden desktop
// apps, each shown only when it is installed and this build can reach it. Nothing here shows in the browser window.
(()=>{if(!new URLSearchParams(location.search).has('tool'))return;
 const t=key=>window.prismLocale?.t?.(key)||key,el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids.filter(k=>k!==null&&k!==undefined));return n;};
 const act=(name,value)=>Promise.resolve(window.prism.action(name,value)).catch(()=>null);
 const row=(title,detail,control)=>el('div',{className:'setting-row'},el('span',{},title,detail?el('small',{},detail):null),control);
 const toggle=(key,label,detail)=>{const input=el('input',{type:'checkbox'});input.setAttribute('role','switch');input.dataset.integrationSetting=key;input.onchange=()=>act('set-setting',{key,value:input.checked});const r=el('label',{className:'setting-row'},el('span',{},label,detail?el('small',{},detail):null),input);return {row:r,input};};
 function ago(ms){if(!ms)return t('Not synced yet');const m=Math.round((Date.now()-ms)/60000);return m<1?t('Synced just now'):t('Synced {n} min ago').replace('{n}',String(m));}

 const imports=document.querySelector('[data-pane=imports]'),passwords=document.querySelector('[data-pane=passwords]');
 let icloud=null,apps=null,phone=null;
 if(imports){
  const badge=el('span',{className:'experimental-badge'},t('Experimental'));
  const sync=toggle('icloudSync',t('Sync with iCloud'),t('Bookmarks, folders and open tabs on your other Macs, through iCloud Drive. Saved passwords join once Prism is signed by Apple.'));
  const bookmarks=toggle('icloudSyncBookmarks',t('Bookmarks and folders'));const tabs=toggle('icloudSyncTabs',t('Open tabs'),t('Tabs open on your other Macs appear in Beam.'));
  const status=el('small',{className:'integration-status'}),now=el('button',{type:'button',textContent:t('Sync Now')}),forget=el('button',{type:'button',textContent:t('Stop Syncing This Mac')});
  now.onclick=async()=>{now.disabled=true;await act('integration-sync-now');now.disabled=false;};
  forget.onclick=async()=>{await act('set-setting',{key:'icloudSync',value:false});await act('integration-sync-forget');};
  const details=el('div',{className:'integration-details'},bookmarks.row,tabs.row,row(t('Status'),null,el('span',{className:'integration-actions'},now,forget)));details.querySelector('.setting-row:last-child > span').append(status);
  const missing=el('p',{className:'section-description',textContent:t('Turn on iCloud Drive in System Settings → Apple Account → iCloud to sync.')});
  const handoff=toggle('handoff',t('Handoff'),t('Continue the page you’re on in Safari on your iPhone, iPad or other Mac.'));
  const head=el('h3',{},t('iCloud'),' ',badge);
  icloud={card:el('div',{className:'settings-card',id:'icloud-card'},head,missing,sync.row,details,handoff.row),badge,sync,bookmarks,tabs,status,details,missing,handoff};
  imports.append(icloud.card);
  // iPhone: the code opens inside the card, and closes by itself once a phone has read it or its five minutes are up.
  const connect=el('button',{type:'button',textContent:t('Show Code')}),picture=el('img',{alt:t('Code for the iPhone’s camera'),draggable:false}),code=el('div',{className:'phone-code',hidden:true},picture,el('p',{},t('Point your iPhone’s camera at the code and open it in Prism. Both need to be on the same Wi-Fi.')));
  phone={card:el('div',{className:'settings-card',id:'phone-card'},el('h3',{},t('iPhone')),row(t('Connect iPhone'),t('Bookmarks, tabs, history, Reading List, notes, boards and Spectrum sync by themselves while both are on the same Wi-Fi, encrypted and with no server. On the iPhone you choose what syncs, passwords too. Private never does.'),connect),code),connect,code,picture,rows:el('div'),open:false};
  phone.show=open=>{phone.open=open;code.hidden=!open;connect.textContent=t(open?'Hide Code':'Show Code');if(!open)picture.removeAttribute('src');};
  connect.onclick=async()=>{if(phone.open){phone.show(false);return act('integration-phone-cancel');}connect.disabled=true;const r=await act('integration-phone-code');connect.disabled=false;if(r?.svg){picture.src='data:image/svg+xml,'+encodeURIComponent(r.svg);phone.show(true);}};
  phone.card.append(phone.rows);imports.append(phone.card);}
 if(passwords){apps={card:el('div',{className:'settings-card',id:'password-apps-card',hidden:true},el('h3',{},t('Password apps')),el('p',{className:'section-description',textContent:t('Let the 1Password or Bitwarden extension in Prism unlock with its desktop app.')})),rows:el('div')};apps.card.append(apps.rows);passwords.append(apps.card);}
 const words={'turn-on-in-app':'Turn on browser integration in the app first.','add-extension':'Add the app’s extension to Prism.','link':'Ready to link.','needs-signature':'Works with a signed Prism only.'};

 window.prism.onState(s=>{const i=s.integrations,set=s.settings||{};
  if(icloud){const mac=i?.platform==='darwin';icloud.card.hidden=phone.card.hidden=!i||!mac;if(i&&mac){
   icloud.badge.hidden=!!i.signed;icloud.missing.hidden=!!i.sync.available;icloud.sync.row.hidden=!i.sync.available;
   icloud.sync.input.checked=!!set.icloudSync;icloud.details.hidden=!set.icloudSync||!i.sync.available;
   icloud.bookmarks.input.checked=set.icloudSyncBookmarks!==false;icloud.tabs.input.checked=set.icloudSyncTabs!==false;
   const macs=(i.sync.devices||[]).map(d=>d.name).filter(Boolean);icloud.status.textContent=i.sync.error?t('iCloud Drive could not be reached.')+' '+i.sync.error:ago(i.sync.at)+(macs.length?' · '+macs.join(', '):'');
   const link=i.phone||{phones:[]};if(phone.open&&!link.showing)phone.show(false);
   phone.rows.replaceChildren(...link.phones.map(p=>{const off=el('button',{type:'button',textContent:t('Disconnect')});off.onclick=()=>act('integration-phone-unlink',p.device);return row(p.name,null,el('span',{className:'integration-actions'},el('small',{className:'integration-status'},ago(p.at)+(p.passwords?' · '+t('Passwords too'):'')),off));}));
   icloud.handoff.row.hidden=!i.handoff.available;icloud.handoff.input.checked=set.handoff!==false;}}
  if(apps){const list=i?.passwordApps||[];apps.card.hidden=!list.length;apps.rows.replaceChildren(...list.map(a=>{
   const button=el('button',{type:'button'});let detail=a.ready?t(a.linked?'Linked to Prism.':'Connected.'):t(words[a.next]||'');if(a.next==='turn-on-in-app')detail+=' '+a.where;
   if(a.linked){button.textContent=t('Unlink');button.onclick=()=>act('integration-unlink-app',a.id);}
   else if(a.next==='link'||a.next==='turn-on-in-app'){button.textContent=t('Link');button.onclick=async()=>{button.disabled=true;await act('integration-link-app',a.id);button.disabled=false;};}
   else if(a.next==='add-extension'){button.textContent=t('Get Extension');button.onclick=()=>act('integration-open-extension',a.extension);}
   else{button.textContent=t('Check Again');button.onclick=()=>act('integration-refresh');}
   if(a.ready&&!a.linked)button.hidden=true;return row(a.name,detail,button);}));}});
})();
