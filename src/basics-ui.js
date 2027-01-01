// Settings basics (0.70): the default-browser row at the top of General, and Clear browsing data in History.
// Loaded after prefs-ui.js, which builds the General pane and the History toolbar.
(() => {
 const content=document.querySelector('#prefs-content');if(!content)return;
 const t=key=>window.prismLocale?.t?.(key)||key;
 const make=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};
 const paneOf=id=>content.querySelector(`:scope>section[data-pane="${id}"]`);

 // ---- Default browser: one row. Prism says so when it is the default; otherwise one button asks macOS.
 const general=paneOf('general');
 if(general){
  const value=make('strong'),make_=make('button',{type:'button',textContent:'Make default'});make_.style.display='none';
  const row=make('div',{className:'setting-row default-browser-row'},make('span',{textContent:'Default browser'}),value,make_);row.dataset.search='default browser';
  const group=make('div',{className:'settings-group'},row);
  const first=general.querySelector(':scope>.settings-group');if(first)first.after(group);else general.prepend(group);
  let asking=false;
  async function refresh(){let r;try{r=await window.prism.action('default-browser-status');}catch{return;}
   value.style.display=!r.isDefault&&r.available?'none':'';make_.style.display=r.isDefault||!r.available?'none':'';make_.disabled=asking;
   value.textContent=t(r.isDefault?'Prism':r.available?'':'Move Prism to Applications first');}
  make_.onclick=async()=>{asking=true;make_.disabled=true;try{await act('make-default-browser');}finally{asking=false;refresh();}};
  // macOS asks in its own window; coming back to Prism shows the answer.
  window.addEventListener('focus',()=>{if(!general.hidden)refresh();});
  new MutationObserver(()=>{if(!general.hidden)refresh();}).observe(general,{attributes:true,attributeFilter:['hidden']});refresh();
 }

 // ---- Clear browsing data: a row that opens in place with a time range, what to clear, and Clear.
 const past=paneOf('history');if(!past)return;
 // The old toolbar button cleared all history at once; this replaces it.
 for(const b of past.querySelectorAll('.history-toolbar>button'))if(b.textContent.trim()===t('Clear history')||b.textContent.trim()==='Clear history')b.remove();
 const range=make('select',{className:'clear-range'});range.setAttribute('aria-label','Time range');
 for(const [v,l] of [['hour','Last hour'],['day','Last 24 hours'],['week','Last 7 days'],['month','Last 4 weeks'],['all','All time']])range.append(make('option',{value:v,textContent:l}));
 const pick={history:true,cookies:true,cache:true};
 const choice=(key,label,help)=>{const box=make('input',{type:'checkbox',checked:true});box.setAttribute('role','switch');box.dataset.clear=key;box.onchange=()=>{pick[key]=box.checked;go.disabled=!Object.values(pick).some(Boolean);};
  return make('label',{className:'setting-row'},make('span',{},label,...(help?[make('small',{textContent:help})]:[])),box);};
 const go=make('button',{type:'button',className:'clear-go',textContent:'Clear…'});
 const card=make('details',{className:'clear-data'},make('summary',{textContent:'Clear browsing data'}),
  make('div',{className:'clear-data-rows'},make('label',{className:'setting-row'},make('span',{textContent:'Time range'}),range),
   choice('history','History'),choice('cookies','Cookies and site data','Signs you out of the sites you visited in that time. All time signs you out everywhere.'),choice('cache','Cached images and files')),
  make('div',{className:'manager-actions'},go));
 card.id='clear-data';
 const toolbar=past.querySelector('.history-toolbar');(toolbar||past.querySelector('h2'))?.after(card);
 go.onclick=async()=>{go.disabled=true;try{const r=await act('clear-browsing-data',{range:range.value,...pick});if(r&&!r.cancelled&&!r.error){card.open=false;window.refreshBrowsingPanel?.();}}finally{go.disabled=!Object.values(pick).some(Boolean);}};
 // History → Clear Browsing Data… (⇧⌘⌫) opens History with this card open.
 // In the browser window Settings is its own surface, so main opens it there first.
 window.prismClearData={open:async()=>{if(!document.documentElement.dataset.tool){act('clear-data-open');return;}if(past.hidden)await openPanel('history');card.open=true;range.focus();}};
})();
